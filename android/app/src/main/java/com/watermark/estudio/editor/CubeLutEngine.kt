package com.watermark.estudio.editor

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import android.util.LruCache
import java.io.BufferedReader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStreamReader
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

class CubeLut(
    val size: Int,
    val domainMin: FloatArray,
    val domainMax: FloatArray,
    val data: FloatArray // size * size * size * 3 (r fastest, then g, then b)
)

object CubeLutEngine {

    private val parsedCache = LruCache<String, CubeLut>(8)

    fun importCubeLut(context: Context, uri: Uri): LutEntry {
        val resolver = context.contentResolver
        var displayName = "LUT"
        try {
            resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) {
                        displayName = c.getString(idx) ?: "LUT"
                    }
                }
            }
        } catch (_: Exception) {
            // Keep default name
        }

        val cleanName = displayName
            .removeSuffix(".cube")
            .removeSuffix(".CUBE")
            .trim()
            .ifEmpty { "LUT ${System.currentTimeMillis() % 1000}" }

        val dir = File(context.filesDir, "luts")
        if (!dir.exists()) dir.mkdirs()

        val id = "lut_${System.currentTimeMillis()}"
        val dest = File(dir, "$id.cube")

        resolver.openInputStream(uri)?.use { input ->
            FileOutputStream(dest).use { output ->
                input.copyTo(output, 16384)
            }
        } ?: throw IllegalArgumentException("No se pudo abrir el archivo .cube")

        val parsed = try {
            parseFile(dest)
        } catch (e: Exception) {
            dest.delete()
            throw e
        }

        parsedCache.put(id, parsed)
        val entry = LutEntry(id = id, name = cleanName, filePath = dest.absolutePath, size = parsed.size)
        EditorStore.addLut(context, entry)
        return entry
    }

    fun deleteLut(context: Context, entry: LutEntry) {
        parsedCache.remove(entry.id)
        try {
            File(entry.filePath).delete()
        } catch (_: Exception) {
            // Ignore
        }
        EditorStore.removeLut(context, entry.id)
    }

    fun loadLut(entry: LutEntry): CubeLut? {
        parsedCache.get(entry.id)?.let { return it }
        val file = File(entry.filePath)
        if (!file.exists()) return null
        return try {
            val lut = parseFile(file)
            parsedCache.put(entry.id, lut)
            lut
        } catch (_: Exception) {
            null
        }
    }

    private fun parseFile(file: File): CubeLut {
        var size = 0
        val domainMin = floatArrayOf(0f, 0f, 0f)
        val domainMax = floatArrayOf(1f, 1f, 1f)
        var values: FloatArray? = null
        var idx = 0

        BufferedReader(InputStreamReader(file.inputStream())).use { br ->
            while (true) {
                val rawLine = br.readLine() ?: break
                val line = rawLine.substringBefore('#').trim()
                if (line.isEmpty()) continue

                val parts = line.split(Regex("\\s+"))
                if (parts.isEmpty()) continue

                when (parts[0].uppercase()) {
                    "TITLE" -> continue
                    "LUT_1D_SIZE" -> throw IllegalArgumentException("Solo se admiten LUTs 3D (.cube)")
                    "LUT_3D_SIZE" -> {
                        if (parts.size < 2) throw IllegalArgumentException("Tamaño LUT inválido")
                        size = parts[1].toIntOrNull() ?: 0
                        if (size < 2 || size > 65) {
                            throw IllegalArgumentException("Tamaño LUT no soportado ($size)")
                        }
                        values = FloatArray(size * size * size * 3)
                    }
                    "DOMAIN_MIN" -> {
                        if (parts.size >= 4) {
                            domainMin[0] = parts[1].toFloatOrNull() ?: 0f
                            domainMin[1] = parts[2].toFloatOrNull() ?: 0f
                            domainMin[2] = parts[3].toFloatOrNull() ?: 0f
                        }
                    }
                    "DOMAIN_MAX" -> {
                        if (parts.size >= 4) {
                            domainMax[0] = parts[1].toFloatOrNull() ?: 1f
                            domainMax[1] = parts[2].toFloatOrNull() ?: 1f
                            domainMax[2] = parts[3].toFloatOrNull() ?: 1f
                        }
                    }
                    else -> {
                        val arr = values ?: continue
                        if (parts.size >= 3 && idx + 2 < arr.size) {
                            val r = parts[0].toFloatOrNull()
                            val g = parts[1].toFloatOrNull()
                            val b = parts[2].toFloatOrNull()
                            if (r != null && g != null && b != null) {
                                arr[idx++] = r
                                arr[idx++] = g
                                arr[idx++] = b
                            }
                        }
                    }
                }
            }
        }

        val finalData = values ?: throw IllegalArgumentException("El archivo .cube no contiene LUT_3D_SIZE")
        if (idx < finalData.size) {
            throw IllegalArgumentException("El archivo .cube está incompleto ($idx / ${finalData.size})")
        }
        return CubeLut(size = size, domainMin = domainMin, domainMax = domainMax, data = finalData)
    }

    /**
     * Applies a 3D LUT using exact trilinear interpolation blended by [strength] (0..1).
     */
    fun applyLut(pixels: IntArray, lut: CubeLut, strength: Float) {
        val mix = strength.coerceIn(0f, 1f)
        if (mix <= 0.001f) return

        val n = lut.size
        val n1 = n - 1
        val nSq = n * n
        val d = lut.data
        val minR = lut.domainMin[0]
        val minG = lut.domainMin[1]
        val minB = lut.domainMin[2]
        val spanR = max(0.0001f, lut.domainMax[0] - minR)
        val spanG = max(0.0001f, lut.domainMax[1] - minG)
        val spanB = max(0.0001f, lut.domainMax[2] - minB)
        val invMix = 1f - mix

        for (i in pixels.indices) {
            val c = pixels[i]
            val a = c and 0xFF000000.toInt()
            val ri = (c ushr 16) and 0xFF
            val gi = (c ushr 8) and 0xFF
            val bi = c and 0xFF

            val rf = (((ri / 255f) - minR) / spanR).coerceIn(0f, 1f) * n1
            val gf = (((gi / 255f) - minG) / spanG).coerceIn(0f, 1f) * n1
            val bf = (((bi / 255f) - minB) / spanB).coerceIn(0f, 1f) * n1

            val r0 = floor(rf).toInt().coerceIn(0, n1)
            val g0 = floor(gf).toInt().coerceIn(0, n1)
            val b0 = floor(bf).toInt().coerceIn(0, n1)
            val r1 = min(n1, r0 + 1)
            val g1 = min(n1, g0 + 1)
            val b1 = min(n1, b0 + 1)

            val dr = rf - r0
            val dg = gf - g0
            val db = bf - b0

            val o000 = (b0 * nSq + g0 * n + r0) * 3
            val o100 = (b0 * nSq + g0 * n + r1) * 3
            val o010 = (b0 * nSq + g1 * n + r0) * 3
            val o110 = (b0 * nSq + g1 * n + r1) * 3
            val o001 = (b1 * nSq + g0 * n + r0) * 3
            val o101 = (b1 * nSq + g0 * n + r1) * 3
            val o011 = (b1 * nSq + g1 * n + r0) * 3
            val o111 = (b1 * nSq + g1 * n + r1) * 3

            val w000 = (1f - dr) * (1f - dg) * (1f - db)
            val w100 = dr * (1f - dg) * (1f - db)
            val w010 = (1f - dr) * dg * (1f - db)
            val w110 = dr * dg * (1f - db)
            val w001 = (1f - dr) * (1f - dg) * db
            val w101 = dr * (1f - dg) * db
            val w011 = (1f - dr) * dg * db
            val w111 = dr * dg * db

            val outR = d[o000] * w000 + d[o100] * w100 + d[o010] * w010 + d[o110] * w110 +
                d[o001] * w001 + d[o101] * w101 + d[o011] * w011 + d[o111] * w111
            val outG = d[o000 + 1] * w000 + d[o100 + 1] * w100 + d[o010 + 1] * w010 + d[o110 + 1] * w110 +
                d[o001 + 1] * w001 + d[o101 + 1] * w101 + d[o011 + 1] * w011 + d[o111 + 1] * w111
            val outB = d[o000 + 2] * w000 + d[o100 + 2] * w100 + d[o010 + 2] * w010 + d[o110 + 2] * w110 +
                d[o001 + 2] * w001 + d[o101 + 2] * w101 + d[o011 + 2] * w011 + d[o111 + 2] * w111

            val nr = ((ri * invMix) + (outR.coerceIn(0f, 1f) * 255f * mix)).toInt().coerceIn(0, 255)
            val ng = ((gi * invMix) + (outG.coerceIn(0f, 1f) * 255f * mix)).toInt().coerceIn(0, 255)
            val nb = ((bi * invMix) + (outB.coerceIn(0f, 1f) * 255f * mix)).toInt().coerceIn(0, 255)
            pixels[i] = a or (nr shl 16) or (ng shl 8) or nb
        }
    }
}
