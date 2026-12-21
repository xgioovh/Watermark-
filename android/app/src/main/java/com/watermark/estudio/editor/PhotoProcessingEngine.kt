package com.watermark.estudio.editor

import android.content.ContentResolver
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.ensureActive
import kotlin.coroutines.coroutineContext
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

object PhotoProcessingEngine {

    /**
     * Decodes a photo from [uri] into an upright ARGB_8888 Bitmap.
     * For [maxLongEdge] > 0, subsamples during decode to stay fast and memory-safe.
     */
    fun decodeUprightBitmap(
        resolver: ContentResolver,
        uri: Uri,
        orientation: Int,
        maxLongEdge: Int = 0
    ): Bitmap {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, bounds)
        } ?: throw IllegalArgumentException("No se pudo abrir la imagen")

        val rawW = bounds.outWidth
        val rawH = bounds.outHeight
        if (rawW <= 0 || rawH <= 0) {
            throw IllegalArgumentException("Imagen inválida o formato no soportado")
        }

        var sample = 1
        if (maxLongEdge > 0) {
            val longEdge = max(rawW, rawH)
            while (longEdge / (sample * 2) >= maxLongEdge) {
                sample *= 2
            }
        }

        val decodeOpts = BitmapFactory.Options().apply {
            inSampleSize = sample
            inPreferredConfig = Bitmap.Config.ARGB_8888
            inMutable = false
        }

        val decoded = resolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOpts)
        } ?: throw IllegalArgumentException("No se pudo decodificar la imagen")

        var upright = decoded
        try {
            val matrix = orientationMatrix(orientation)
            if (matrix != null) {
                val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
                if (rotated !== decoded) {
                    decoded.recycle()
                }
                upright = rotated
            }

            if (maxLongEdge > 0) {
                val longEdge = max(upright.width, upright.height)
                if (longEdge > maxLongEdge) {
                    val scale = maxLongEdge.toFloat() / longEdge.toFloat()
                    val tw = max(1, (upright.width * scale).roundToInt())
                    val th = max(1, (upright.height * scale).roundToInt())
                    val scaled = Bitmap.createScaledBitmap(upright, tw, th, true)
                    if (scaled !== upright) {
                        upright.recycle()
                    }
                    upright = scaled
                }
            }

            if (upright.config != Bitmap.Config.ARGB_8888) {
                val argb = upright.copy(Bitmap.Config.ARGB_8888, false)
                upright.recycle()
                upright = argb
            }

            return upright
        } catch (e: Exception) {
            if (!upright.isRecycled) upright.recycle()
            throw e
        }
    }

    private fun orientationMatrix(orientation: Int): Matrix? {
        val m = Matrix()
        when (orientation) {
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> m.postScale(-1f, 1f)
            ExifInterface.ORIENTATION_ROTATE_180 -> m.postRotate(180f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> m.postScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> {
                m.postRotate(90f)
                m.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_ROTATE_90 -> m.postRotate(90f)
            ExifInterface.ORIENTATION_TRANSVERSE -> {
                m.postRotate(-90f)
                m.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_ROTATE_270 -> m.postRotate(270f)
            else -> return null
        }
        return m
    }

    /**
     * Generates a seamless, edge-free blurred Liquid Glass backdrop from the photo
     * using 3-pass progressive bilinear downsampling (matching app v2.8 style).
     */
    fun buildBlurredBackdrop(source: Bitmap, isDark: Boolean): Bitmap {
        var pass1: Bitmap? = null
        var pass2: Bitmap? = null
        return try {
            pass1 = Bitmap.createScaledBitmap(source, 48, 48, true)
            pass2 = Bitmap.createScaledBitmap(pass1, 14, 14, true)
            val pass3 = Bitmap.createScaledBitmap(pass2, 72, 72, true)
            val out = Bitmap.createBitmap(72, 72, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            val cm = ColorMatrix().apply { setSaturation(if (isDark) 1.25f else 0.92f) }
            val paint = Paint(Paint.FILTER_BITMAP_FLAG).apply {
                colorFilter = ColorMatrixColorFilter(cm)
            }
            canvas.drawBitmap(pass3, 0f, 0f, paint)
            pass3.recycle()
            // Soft luminous veil matching app Liquid Glass palette
            val veil = Paint().apply {
                color = if (isDark) {
                    Color.argb(122, 12, 16, 26)
                } else {
                    Color.argb(148, 244, 247, 253)
                }
            }
            canvas.drawRect(0f, 0f, 72f, 72f, veil)
            out
        } finally {
            if (pass1 != null && !pass1.isRecycled) pass1.recycle()
            if (pass2 != null && !pass2.isRecycled) pass2.recycle()
        }
    }

    /**
     * Executes the exact ordered editing pipeline:
     *   Automático -> Cielo -> Filtros -> Ajustes -> Óptica -> Recorte
     * Identical math runs for ~1280px preview and 1:1 full-resolution export.
     */
    suspend fun applyPipeline(
        context: Context,
        source: Bitmap,
        state: EditorState,
        applyCropStage: Boolean = true,
        onProgress: ((Int) -> Unit)? = null
    ): Bitmap {
        val w = source.width
        val h = source.height
        val count = w * h
        val pixels = IntArray(count)
        source.getPixels(pixels, 0, w, 0, 0, w, h)

        onProgress?.invoke(10)
        coroutineContext.ensureActive()

        // 1. AUTOMÁTICO (Mejorar + Dinámico)
        if (state.auto.isActive()) {
            if (state.auto.enhanceEnabled && state.auto.enhanceAmount > 0) {
                applyAutoEnhance(pixels, state.auto.enhanceAmount / 100f)
            }
            coroutineContext.ensureActive()
            if (state.auto.dynamicEnabled && state.auto.dynamicAmount > 0) {
                applyDynamicHdr(pixels, w, h, state.auto.dynamicAmount / 100f)
            }
        }
        onProgress?.invoke(30)
        coroutineContext.ensureActive()

        // 2. CIELO (Local feathered sky mask + 7 presets)
        if (state.sky.isActive()) {
            applySkyPreset(pixels, w, h, state.sky)
        }
        onProgress?.invoke(50)
        coroutineContext.ensureActive()

        // 3. FILTROS (15 optical profiles + custom .cube 3D LUTs)
        if (state.filter.isActive()) {
            val strength = state.filter.intensity / 100f
            val customLutId = state.filter.customLutId
            if (customLutId != null) {
                val entry = EditorStore.loadLuts(context).firstOrNull { it.id == customLutId }
                val lut = entry?.let { CubeLutEngine.loadLut(it) }
                if (lut != null) {
                    CubeLutEngine.applyLut(pixels, lut, strength)
                }
            } else {
                applyOpticalProfile(pixels, w, h, state.filter.preset, strength)
            }
        }
        onProgress?.invoke(68)
        coroutineContext.ensureActive()

        // 4. AJUSTES (9 light & color controls)
        if (state.adjust.isActive()) {
            applyAdjustments(pixels, state.adjust)
        }
        onProgress?.invoke(80)
        coroutineContext.ensureActive()

        // 5. ÓPTICA (Nitidez -> Viñeta -> Grano reproducible)
        if (state.optics.isActive()) {
            if (state.optics.sharpness > 0) {
                applyUnsharpMask(pixels, w, h, state.optics.sharpness / 100f)
            }
            coroutineContext.ensureActive()
            if (state.optics.vignetteIntensity > 0) {
                applyRadialVignette(
                    pixels,
                    w,
                    h,
                    state.optics.vignetteIntensity / 100f,
                    state.optics.vignetteSoftness / 100f
                )
            }
            if (state.optics.grainIntensity > 0) {
                applyOrganicGrain(
                    pixels,
                    w,
                    h,
                    state.optics.grainIntensity / 100f,
                    state.optics.grainSize
                )
            }
        }
        onProgress?.invoke(90)
        coroutineContext.ensureActive()

        val processed = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        processed.setPixels(pixels, 0, w, 0, 0, w, h)

        // 6. RECORTE (Rotation, Flip, Horizon, Aspect ratio)
        if (!applyCropStage || !state.crop.isActive()) {
            onProgress?.invoke(100)
            return processed
        }

        return try {
            val cropped = applyCropTransform(processed, state.crop)
            if (cropped !== processed) {
                processed.recycle()
            }
            onProgress?.invoke(100)
            cropped
        } catch (e: Exception) {
            if (!processed.isRecycled) processed.recycle()
            throw e
        }
    }

    // =========================================================================
    // 1. AUTOMÁTICO — Mejorar & Dinámico
    // =========================================================================

    // Precomputed power LUTs eliminate millions of Math.pow calls per frame
    private val SH_MASK_LUT = FloatArray(256) { i ->
        (1f - ((i / 255f) / 0.56f)).coerceIn(0f, 1f).pow(1.4f)
    }
    private val HI_MASK_LUT = FloatArray(256) { i ->
        (((i / 255f) - 0.50f) / 0.50f).coerceIn(0f, 1f).pow(1.3f)
    }

    private fun applyAutoEnhance(pixels: IntArray, amount: Float) {
        val userScale = amount.coerceIn(0f, 1f)
        if (userScale <= 0.001f) return

        val hist = IntArray(256)
        var sumR = 0.0
        var sumG = 0.0
        var sumB = 0.0
        var sumSat = 0.0
        val step = max(1, pixels.size / 60000)
        var samples = 0

        var i = 0
        while (i < pixels.size) {
            val c = pixels[i]
            val r = (c ushr 16) and 0xFF
            val g = (c ushr 8) and 0xFF
            val b = c and 0xFF
            val luma = (0.299f * r + 0.587f * g + 0.114f * b).toInt().coerceIn(0, 255)
            hist[luma]++
            sumR += r
            sumG += g
            sumB += b
            val mx = max(r, max(g, b))
            val mn = min(r, min(g, b))
            sumSat += (mx - mn) / 255.0
            samples++
            i += step
        }
        if (samples == 0) return

        val avgR = sumR / samples
        val avgG = sumG / samples
        val avgB = sumB / samples
        val avgAll = (avgR + avgG + avgB) / 3.0
        val avgSat = (sumSat / samples).toFloat()

        // Histogram 1% / 99% to adapt automatically to each photo
        val lowTarget = (samples * 0.01f).toInt()
        val highTarget = (samples * 0.99f).toInt()
        var acc = 0
        var p1 = 0
        var p99 = 255
        for (bin in 0..255) {
            acc += hist[bin]
            if (acc >= lowTarget) {
                p1 = bin
                break
            }
        }
        acc = 0
        for (bin in 0..255) {
            acc += hist[bin]
            if (acc >= highTarget) {
                p99 = bin
                break
            }
        }

        val rangeDeficit = ((235f - (p99 - p1)) / 120f).coerceIn(0f, 1f)
        val expDeficit = (abs(126f - avgAll.toFloat()) / 90f).coerceIn(0f, 1f)
        val castDiff = max(abs(avgR - avgAll), max(abs(avgG - avgAll), abs(avgB - avgAll))).toFloat() / 255f
        val autoMix = ((0.46f + 0.34f * max(rangeDeficit, expDeficit) + 0.20f * (castDiff * 4f).coerceIn(0f, 1f)) * userScale).coerceIn(0f, 1f)

        // Clamped Gray World white balance (damped automatically for warm sunset/golden light)
        val warmthRatio = if (avgB > 1.0) (avgR / avgB) else 1.0
        val sunsetGuard = if (warmthRatio > 1.18) {
            (1.0 - ((warmthRatio - 1.18) / 0.55).coerceIn(0.0, 0.72)).toFloat()
        } else 1f

        val wbStrength = 0.46f * autoMix * sunsetGuard
        val rawGainR = if (avgR > 10.0) (avgAll / avgR).toFloat().coerceIn(0.90f, 1.10f) else 1f
        val rawGainG = if (avgG > 10.0) (avgAll / avgG).toFloat().coerceIn(0.93f, 1.07f) else 1f
        val rawGainB = if (avgB > 10.0) (avgAll / avgB).toFloat().coerceIn(0.90f, 1.10f) else 1f

        val gainR = 1f + (rawGainR - 1f) * wbStrength
        val gainG = 1f + (rawGainG - 1f) * wbStrength
        val gainB = 1f + (rawGainB - 1f) * wbStrength

        val effLow = (p1 * 0.62f * autoMix).coerceAtMost(38f)
        val effHigh = 255f - ((255 - p99) * 0.62f * autoMix).coerceAtMost(38f)
        val span = max(132f, effHigh - effLow)

        // Adaptive midtone exposure nudge + gentle micro-contrast S-curve for flat photos
        val midNudge = ((126f - avgAll.toFloat()) / 255f).coerceIn(-0.09f, 0.16f) * autoMix
        val microContrast = 0.12f * rangeDeficit * autoMix

        val lutR = IntArray(256)
        val lutG = IntArray(256)
        val lutB = IntArray(256)
        for (v in 0..255) {
            lutR[v] = mapAutoChannel(v, gainR, effLow, span, midNudge, microContrast)
            lutG[v] = mapAutoChannel(v, gainG, effLow, span, midNudge, microContrast)
            lutB[v] = mapAutoChannel(v, gainB, effLow, span, midNudge, microContrast)
        }

        val vibBoost = if (avgSat < 0.28f) {
            ((0.28f - avgSat) / 0.20f).coerceIn(0f, 1f) * 0.22f * autoMix
        } else {
            0.04f * autoMix
        }

        if (vibBoost <= 0.005f) {
            for (p in pixels.indices) {
                val c = pixels[p]
                val a = c and 0xFF000000.toInt()
                val nr = lutR[(c ushr 16) and 0xFF]
                val ng = lutG[(c ushr 8) and 0xFF]
                val nb = lutB[c and 0xFF]
                pixels[p] = a or (nr shl 16) or (ng shl 8) or nb
            }
            return
        }

        for (p in pixels.indices) {
            val c = pixels[p]
            val a = c and 0xFF000000.toInt()
            val r = lutR[(c ushr 16) and 0xFF]
            val g = lutG[(c ushr 8) and 0xFF]
            val b = lutB[c and 0xFF]
            val l = 0.299f * r + 0.587f * g + 0.114f * b
            val mx = max(r, max(g, b))
            val mn = min(r, min(g, b))
            val curSat = (mx - mn) / 255f
            val skinGuard = if (r > g && g > b && r - b > 20) 0.45f else 1f
            val mul = 1f + vibBoost * (1f - curSat) * skinGuard
            val nr = (l + (r - l) * mul).roundToInt().coerceIn(0, 255)
            val ng = (l + (g - l) * mul).roundToInt().coerceIn(0, 255)
            val nb = (l + (b - l) * mul).roundToInt().coerceIn(0, 255)
            pixels[p] = a or (nr shl 16) or (ng shl 8) or nb
        }
    }

    private fun mapAutoChannel(
        v: Int,
        gain: Float,
        effLow: Float,
        span: Float,
        midNudge: Float,
        microContrast: Float
    ): Int {
        var x = ((v * gain - effLow) / span).coerceIn(0f, 1f)
        if (abs(midNudge) > 0.001f) {
            x = (x + midNudge * x * (1f - x) * 3.8f).coerceIn(0f, 1f)
        }
        if (microContrast > 0.001f) {
            x = ((x - 0.5f) * (1f + microContrast) + 0.5f).coerceIn(0f, 1f)
        }
        return (x * 255f).roundToInt().coerceIn(0, 255)
    }

    /**
     * Adaptive local HDR that auto-calibrates shadow lift & highlight recovery per image.
     */
    private fun applyDynamicHdr(pixels: IntArray, w: Int, h: Int, amount: Float) {
        val userScale = amount.coerceIn(0f, 1f)
        if (userScale <= 0.001f) return

        // Analyze shadow & highlight distribution to auto-calibrate HDR strength
        val step = max(1, pixels.size / 30000)
        var darkCount = 0
        var brightCount = 0
        var total = 0
        var idx = 0
        while (idx < pixels.size) {
            val c = pixels[idx]
            val r = (c ushr 16) and 0xFF
            val g = (c ushr 8) and 0xFF
            val b = c and 0xFF
            val l = 0.299f * r + 0.587f * g + 0.114f * b
            if (l < 68f) darkCount++ else if (l > 192f) brightCount++
            total++
            idx += step
        }
        val darkFrac = if (total > 0) darkCount.toFloat() / total else 0.2f
        val brightFrac = if (total > 0) brightCount.toFloat() / total else 0.2f
        val autoMix = ((0.48f + 0.36f * (darkFrac * 2.2f).coerceIn(0f, 1f) + 0.28f * (brightFrac * 2.2f).coerceIn(0f, 1f)) * userScale).coerceIn(0f, 1f)

        // Downsampled luminance base map for fast halo-free local adaptation
        val maxBaseDim = 180
        val scale = min(1f, maxBaseDim.toFloat() / max(w, h).toFloat())
        val bw = max(8, (w * scale).roundToInt())
        val bh = max(8, (h * scale).roundToInt())
        val base = FloatArray(bw * bh)

        for (by in 0 until bh) {
            val sy = (by * h / bh).coerceIn(0, h - 1)
            val row = sy * w
            val bRow = by * bw
            for (bx in 0 until bw) {
                val sx = (bx * w / bw).coerceIn(0, w - 1)
                val c = pixels[row + sx]
                val r = (c ushr 16) and 0xFF
                val g = (c ushr 8) and 0xFF
                val b = c and 0xFF
                base[bRow + bx] = (0.299f * r + 0.587f * g + 0.114f * b) / 255f
            }
        }

        // Two separable box blur passes emulate a smooth Gaussian envelope
        val radius = max(3, min(bw, bh) / 18)
        boxBlurFloat(base, bw, bh, radius)
        boxBlurFloat(base, bw, bh, radius)

        val shadowLiftPower = (0.50f + 0.34f * (darkFrac * 2.4f).coerceIn(0f, 1f)) * autoMix
        val highlightRecoverPower = (0.36f + 0.26f * (brightFrac * 2.4f).coerceIn(0f, 1f)) * autoMix
        val satScale = 0.14f * autoMix

        for (y in 0 until h) {
            val fy = (y.toFloat() / h) * (bh - 1)
            val y0 = fy.toInt().coerceIn(0, bh - 1)
            val y1 = min(bh - 1, y0 + 1)
            val wy = fy - y0
            val row = y * w
            val bRow0 = y0 * bw
            val bRow1 = y1 * bw

            for (x in 0 until w) {
                val fx = (x.toFloat() / w) * (bw - 1)
                val x0 = fx.toInt().coerceIn(0, bw - 1)
                val x1 = min(bw - 1, x0 + 1)
                val wx = fx - x0

                val top = base[bRow0 + x0] * (1f - wx) + base[bRow0 + x1] * wx
                val bot = base[bRow1 + x0] * (1f - wx) + base[bRow1 + x1] * wx
                val localL = top * (1f - wy) + bot * wy
                val li = (localL * 255f).toInt().coerceIn(0, 255)

                val c = pixels[row + x]
                val a = c and 0xFF000000.toInt()
                val r = ((c ushr 16) and 0xFF).toFloat()
                val g = ((c ushr 8) and 0xFF).toFloat()
                val b = (c and 0xFF).toFloat()

                val shMask = SH_MASK_LUT[li]
                val hiMask = HI_MASK_LUT[li]

                val gain = 1f + shMask * shadowLiftPower - hiMask * highlightRecoverPower
                var nr = min(255f, r * gain)
                var ng = min(255f, g * gain)
                var nb = min(255f, b * gain)

                val luma = 0.299f * nr + 0.587f * ng + 0.114f * nb
                val satBoost = 1f + satScale * (shMask * 0.5f + hiMask * 0.6f)
                nr = (luma + (nr - luma) * satBoost).coerceIn(0f, 255f)
                ng = (luma + (ng - luma) * satBoost).coerceIn(0f, 255f)
                nb = (luma + (nb - luma) * satBoost).coerceIn(0f, 255f)

                pixels[row + x] = a or
                    (nr.roundToInt() shl 16) or
                    (ng.roundToInt() shl 8) or
                    nb.roundToInt()
            }
        }
    }

    private fun boxBlurFloat(data: FloatArray, w: Int, h: Int, radius: Int) {
        if (radius <= 0) return
        val tmp = FloatArray(w * h)
        val win = radius * 2 + 1

        // Horizontal pass
        for (y in 0 until h) {
            val row = y * w
            var sum = 0f
            for (k in -radius..radius) {
                sum += data[row + k.coerceIn(0, w - 1)]
            }
            for (x in 0 until w) {
                tmp[row + x] = sum / win
                val addIdx = min(w - 1, x + radius + 1)
                val subIdx = max(0, x - radius)
                sum += data[row + addIdx] - data[row + subIdx]
            }
        }

        // Vertical pass
        for (x in 0 until w) {
            var sum = 0f
            for (k in -radius..radius) {
                sum += tmp[k.coerceIn(0, h - 1) * w + x]
            }
            for (y in 0 until h) {
                data[y * w + x] = sum / win
                val addIdx = min(h - 1, y + radius + 1)
                val subIdx = max(0, y - radius)
                sum += tmp[addIdx * w + x] - tmp[subIdx * w + x]
            }
        }
    }

    // =========================================================================
    // 2. CIELO — Local feathered sky mask + 7 exact presets
    // =========================================================================

    private fun applySkyPreset(pixels: IntArray, w: Int, h: Int, sky: SkyState) {
        val intensity = (sky.intensity / 100f).coerceIn(0f, 1f)
        if (intensity <= 0.001f) return
        val reachFrac = 0.25f + (sky.reach / 100f) * 0.65f // vertical reach toward horizon

        // Compute compact sky mask on downsampled grid for speed + smooth feathering
        val maxMaskDim = 240
        val scale = min(1f, maxMaskDim.toFloat() / max(w, h).toFloat())
        val mw = max(12, (w * scale).roundToInt())
        val mh = max(12, (h * scale).roundToInt())
        val mask = FloatArray(mw * mh)
        val lumaSmall = FloatArray(mw * mh)

        for (my in 0 until mh) {
            val sy = (my * h / mh).coerceIn(0, h - 1)
            val row = sy * w
            val yNorm = my.toFloat() / max(1, mh - 1)
            val vertWeight = smoothStep(reachFrac + 0.16f, reachFrac * 0.35f, yNorm)

            for (mx in 0 until mw) {
                val sx = (mx * w / mw).coerceIn(0, w - 1)
                val c = pixels[row + sx]
                val r = ((c ushr 16) and 0xFF) / 255f
                val g = ((c ushr 8) and 0xFF) / 255f
                val b = (c and 0xFF) / 255f
                val luma = 0.299f * r + 0.587f * g + 0.114f * b
                lumaSmall[my * mw + mx] = luma

                val maxC = max(r, max(g, b))
                val minC = min(r, min(g, b))
                val sat = if (maxC > 0.001f) (maxC - minC) / maxC else 0f

                // Strong dark silhouette protection (trees, leaves, buildings)
                val lumWeight = smoothStep(0.18f, 0.44f, luma)

                // Sky hue/color affinity: blue/cyan, bright neutral clouds, sunset pink/orange/violet
                val isBlueCyan = (b >= g - 0.03f && b >= r - 0.02f)
                val isCloudNeutral = (sat < 0.24f && luma > 0.48f)
                val isSunsetWarm = (r > g + 0.02f && (r > b + 0.03f || b > g + 0.01f) && luma > 0.32f)
                val isFoliageGreen = (g > r + 0.05f && g > b + 0.06f && sat > 0.18f)

                var colorAffinity = when {
                    isBlueCyan -> 1.0f
                    isCloudNeutral -> 0.88f
                    isSunsetWarm -> 0.82f
                    else -> 0.36f
                }
                if (isFoliageGreen) colorAffinity *= 0.12f

                mask[my * mw + mx] = (vertWeight * lumWeight * colorAffinity).coerceIn(0f, 1f)
            }
        }

        // Edge-aware feathering: dampen mask on strong dark/foreground transitions
        val feathered = mask.copyOf()
        val grad = FloatArray(mw * mh)
        for (my in 1 until mh - 1) {
            for (mx in 1 until mw - 1) {
                val i = my * mw + mx
                val dx = abs(lumaSmall[i + 1] - lumaSmall[i - 1])
                val dy = abs(lumaSmall[i + mw] - lumaSmall[i - mw])
                grad[i] = (dx + dy).coerceIn(0f, 1f)
                if (grad[i] > 0.16f && lumaSmall[i] < 0.45f) {
                    feathered[i] *= 0.35f
                }
            }
        }
        boxBlurFloat(feathered, mw, mh, max(2, min(mw, mh) / 48))

        // Cloud microcontrast helper for Stormy preset
        val stormBase = if (sky.preset == SkyPreset.STORMY) {
            val copy = lumaSmall.copyOf()
            boxBlurFloat(copy, mw, mh, max(3, min(mw, mh) / 26))
            copy
        } else null

        for (y in 0 until h) {
            val fy = (y.toFloat() / h) * (mh - 1)
            val y0 = fy.toInt().coerceIn(0, mh - 1)
            val y1 = min(mh - 1, y0 + 1)
            val wy = fy - y0
            val row = y * w
            val mRow0 = y0 * mw
            val mRow1 = y1 * mw

            for (x in 0 until w) {
                val fx = (x.toFloat() / w) * (mw - 1)
                val x0 = fx.toInt().coerceIn(0, mw - 1)
                val x1 = min(mw - 1, x0 + 1)
                val wx = fx - x0

                val top = feathered[mRow0 + x0] * (1f - wx) + feathered[mRow0 + x1] * wx
                val bot = feathered[mRow1 + x0] * (1f - wx) + feathered[mRow1 + x1] * wx
                var m = (top * (1f - wy) + bot * wy).coerceIn(0f, 1f)
                if (sky.invert) m = 1f - m
                val eff = m * intensity
                if (eff <= 0.004f) continue

                val c = pixels[row + x]
                val a = c and 0xFF000000.toInt()
                val sr = ((c ushr 16) and 0xFF) / 255f
                val sg = ((c ushr 8) and 0xFF) / 255f
                val sb = (c and 0xFF) / 255f
                val luma = 0.299f * sr + 0.587f * sg + 0.114f * sb

                var tr = sr
                var tg = sg
                var tb = sb

                when (sky.preset) {
                    SkyPreset.VIVID -> {
                        // Deeper saturated blues, crisp clean clouds, higher atmospheric contrast
                        tr = applyContrast(sr, 1.18f) * 0.90f
                        tg = applyContrast(sg, 1.14f) * 0.97f
                        tb = applyContrast(sb, 1.20f) * 1.14f
                        val l2 = 0.299f * tr + 0.587f * tg + 0.114f * tb
                        tr = l2 + (tr - l2) * 1.38f
                        tg = l2 + (tg - l2) * 1.32f
                        tb = l2 + (tb - l2) * 1.48f
                    }
                    SkyPreset.LUMINOUS -> {
                        // Brighter airy sky with soft rolled-off highlights
                        tr = softHighlightRoll(sr * 1.13f + 0.03f)
                        tg = softHighlightRoll(sg * 1.14f + 0.03f)
                        tb = softHighlightRoll(sb * 1.16f + 0.04f)
                    }
                    SkyPreset.RADIANT -> {
                        // Golden hour warm glow
                        tr = sr * 1.18f + 0.06f
                        tg = sg * 1.07f + 0.02f
                        tb = sb * 0.84f
                        val l2 = 0.299f * tr + 0.587f * tg + 0.114f * tb
                        tr = l2 + (tr - l2) * 1.25f
                        tg = l2 + (tg - l2) * 1.15f
                        tb = l2 + (tb - l2) * 1.08f
                    }
                    SkyPreset.EMBER -> {
                        // Intense sunset orange, red & amber
                        tr = sr * 1.26f + 0.09f
                        tg = sg * 0.95f + 0.01f
                        tb = sb * 0.72f
                        tr = applyContrast(tr, 1.16f)
                        tg = applyContrast(tg, 1.10f)
                        tb = applyContrast(tb, 1.08f)
                    }
                    SkyPreset.AIRY -> {
                        // Soft pastel fresh low-contrast sky
                        tr = (sr - 0.5f) * 0.82f + 0.55f
                        tg = (sg - 0.5f) * 0.84f + 0.56f
                        tb = (sb - 0.5f) * 0.86f + 0.59f
                        val l2 = 0.299f * tr + 0.587f * tg + 0.114f * tb
                        tr = l2 + (tr - l2) * 0.82f
                        tg = l2 + (tg - l2) * 0.84f
                        tb = l2 + (tb - l2) * 0.92f
                    }
                    SkyPreset.AFTERGLOW -> {
                        // Soft pink, magenta & violet twilight hues
                        tr = sr * 1.14f + 0.07f * (1f - luma * 0.4f)
                        tg = sg * 0.90f
                        tb = sb * 1.16f + 0.06f * (1f - luma * 0.3f)
                    }
                    SkyPreset.STORMY -> {
                        // Dramatic cloudy sky: lower exposure, cool blue-slate shadows, cloud microcontrast
                        val bTop = stormBase!![mRow0 + x0] * (1f - wx) + stormBase[mRow0 + x1] * wx
                        val bBot = stormBase[mRow1 + x0] * (1f - wx) + stormBase[mRow1 + x1] * wx
                        val bLuma = bTop * (1f - wy) + bBot * wy
                        val detail = (luma - bLuma) * 1.45f
                        val baseCool = 0.84f
                        tr = (sr * baseCool + detail - 0.03f)
                        tg = (sg * (baseCool + 0.04f) + detail)
                        tb = (sb * (baseCool + 0.12f) + detail + 0.04f)
                        val l2 = 0.299f * tr + 0.587f * tg + 0.114f * tb
                        tr = l2 + (tr - l2) * 0.68f
                        tg = l2 + (tg - l2) * 0.72f
                        tb = l2 + (tb - l2) * 0.82f
                        tr = applyContrast(tr, 1.28f)
                        tg = applyContrast(tg, 1.28f)
                        tb = applyContrast(tb, 1.24f)
                    }
                }

                val inv = 1f - eff
                val nr = (sr * inv + tr.coerceIn(0f, 1f) * eff)
                val ng = (sg * inv + tg.coerceIn(0f, 1f) * eff)
                val nb = (sb * inv + tb.coerceIn(0f, 1f) * eff)

                pixels[row + x] = a or
                    ((nr * 255f).roundToInt().coerceIn(0, 255) shl 16) or
                    ((ng * 255f).roundToInt().coerceIn(0, 255) shl 8) or
                    (nb * 255f).roundToInt().coerceIn(0, 255)
            }
        }
    }

    // =========================================================================
    // 3. FILTROS — 15 genuine optical profiles with 1D RGB LUT curves & split-tone
    // =========================================================================

    private data class ProfileSpec(
        val rCurve: FloatArray,
        val gCurve: FloatArray,
        val bCurve: FloatArray,
        val sat: Float = 1f,
        val isBw: Boolean = false,
        val bwR: Float = 0.30f,
        val bwG: Float = 0.59f,
        val bwB: Float = 0.11f,
        val shTintR: Float = 0f,
        val shTintG: Float = 0f,
        val shTintB: Float = 0f,
        val hiTintR: Float = 0f,
        val hiTintG: Float = 0f,
        val hiTintB: Float = 0f,
        val redBoost: Float = 0f,
        val blueGreenDarken: Float = 0f,
        val vignette: Float = 0f,
        val grain: Float = 0f,
        val microContrast: Float = 0f
    )

    private fun buildCurve(vararg points: Pair<Float, Float>): FloatArray {
        val lut = FloatArray(256)
        val pts = points.sortedBy { it.first }
        for (i in 0..255) {
            val x = i / 255f
            if (x <= pts.first().first) {
                lut[i] = pts.first().second.coerceIn(0f, 1f)
            } else if (x >= pts.last().first) {
                lut[i] = pts.last().second.coerceIn(0f, 1f)
            } else {
                var p0 = pts[0]
                var p1 = pts[1]
                for (k in 0 until pts.size - 1) {
                    if (x >= pts[k].first && x <= pts[k + 1].first) {
                        p0 = pts[k]
                        p1 = pts[k + 1]
                        break
                    }
                }
                val span = max(0.0001f, p1.first - p0.first)
                val t = ((x - p0.first) / span).coerceIn(0f, 1f)
                // Smoothstep blend gives organic analog film curve shoulders
                val s = t * t * (3f - 2f * t)
                lut[i] = (p0.second + (p1.second - p0.second) * s).coerceIn(0f, 1f)
            }
        }
        return lut
    }

    private fun profileFor(preset: FilterPreset): ProfileSpec? {
        return when (preset) {
            FilterPreset.ORIGINAL -> null
            FilterPreset.LEICA_AUTHENTIC -> {
                val sCurve = buildCurve(0f to 0f, 0.16f to 0.085f, 0.50f to 0.49f, 0.84f to 0.875f, 1f to 0.99f)
                ProfileSpec(
                    rCurve = sCurve,
                    gCurve = sCurve,
                    bCurve = buildCurve(0f to 0f, 0.16f to 0.085f, 0.50f to 0.485f, 0.84f to 0.86f, 1f to 0.975f),
                    sat = 0.88f,
                    shTintR = 0.015f,
                    shTintG = 0.005f,
                    shTintB = -0.012f,
                    hiTintR = 0.022f,
                    hiTintG = 0.010f,
                    hiTintB = -0.015f,
                    blueGreenDarken = 0.09f,
                    vignette = 0.12f
                )
            }
            FilterPreset.LEICA_VIBRANT -> {
                val c = buildCurve(0f to 0f, 0.22f to 0.19f, 0.50f to 0.52f, 0.80f to 0.84f, 1f to 0.99f)
                ProfileSpec(
                    rCurve = c,
                    gCurve = c,
                    bCurve = c,
                    sat = 1.14f,
                    redBoost = 0.10f,
                    hiTintR = 0.015f,
                    hiTintG = 0.008f,
                    hiTintB = -0.005f
                )
            }
            FilterPreset.LEICA_BW_NATURAL -> {
                val c = buildCurve(0f to 0.01f, 0.24f to 0.22f, 0.52f to 0.52f, 0.80f to 0.82f, 1f to 0.985f)
                ProfileSpec(rCurve = c, gCurve = c, bCurve = c, isBw = true, bwR = 0.30f, bwG = 0.59f, bwB = 0.11f)
            }
            FilterPreset.LEICA_BW_HC -> {
                val c = buildCurve(0f to 0f, 0.18f to 0.07f, 0.48f to 0.47f, 0.78f to 0.89f, 1f to 1f)
                ProfileSpec(rCurve = c, gCurve = c, bCurve = c, isBw = true, bwR = 0.33f, bwG = 0.57f, bwB = 0.10f)
            }
            FilterPreset.LEICA_ETERNAL -> {
                val rC = buildCurve(0f to 0.055f, 0.25f to 0.24f, 0.55f to 0.54f, 0.85f to 0.85f, 1f to 0.97f)
                val gC = buildCurve(0f to 0.048f, 0.25f to 0.235f, 0.55f to 0.535f, 0.85f to 0.845f, 1f to 0.965f)
                val bC = buildCurve(0f to 0.040f, 0.25f to 0.22f, 0.55f to 0.515f, 0.85f to 0.82f, 1f to 0.945f)
                ProfileSpec(
                    rCurve = rC, gCurve = gC, bCurve = bC,
                    sat = 0.76f,
                    shTintR = 0.032f, shTintG = 0.015f, shTintB = -0.02f,
                    hiTintR = 0.018f, hiTintG = 0.008f, hiTintB = -0.01f
                )
            }
            FilterPreset.ZEISS_NATURAL -> {
                val c = buildCurve(0f to 0f, 0.25f to 0.24f, 0.50f to 0.505f, 0.75f to 0.765f, 1f to 1f)
                ProfileSpec(rCurve = c, gCurve = c, bCurve = c, sat = 1.02f)
            }
            FilterPreset.ZEISS_TPOP -> {
                val c = buildCurve(0f to 0f, 0.20f to 0.17f, 0.50f to 0.51f, 0.82f to 0.86f, 1f to 1f)
                ProfileSpec(
                    rCurve = c, gCurve = c,
                    bCurve = buildCurve(0f to 0f, 0.20f to 0.175f, 0.50f to 0.525f, 0.82f to 0.875f, 1f to 1f),
                    sat = 1.16f,
                    microContrast = 0.28f
                )
            }
            FilterPreset.ZEISS_CLASSIC_BW -> {
                val c = buildCurve(0f to 0.005f, 0.22f to 0.19f, 0.50f to 0.51f, 0.78f to 0.83f, 1f to 0.995f)
                ProfileSpec(
                    rCurve = c, gCurve = c, bCurve = c,
                    isBw = true, bwR = 0.27f, bwG = 0.61f, bwB = 0.12f,
                    microContrast = 0.20f
                )
            }
            FilterPreset.HASSELBLAD_NATURAL -> {
                val c = buildCurve(0f to 0.012f, 0.25f to 0.24f, 0.55f to 0.56f, 0.82f to 0.835f, 1f to 0.96f)
                ProfileSpec(
                    rCurve = c,
                    gCurve = buildCurve(0f to 0.010f, 0.25f to 0.238f, 0.55f to 0.555f, 0.82f to 0.83f, 1f to 0.955f),
                    bCurve = buildCurve(0f to 0.008f, 0.25f to 0.232f, 0.55f to 0.545f, 0.82f to 0.82f, 1f to 0.945f),
                    sat = 0.98f,
                    hiTintR = 0.025f, hiTintG = 0.014f, hiTintB = -0.014f
                )
            }
            FilterPreset.HASSELBLAD_EDITORIAL -> {
                val c = buildCurve(0f to 0.032f, 0.20f to 0.175f, 0.50f to 0.495f, 0.82f to 0.835f, 1f to 0.95f)
                ProfileSpec(
                    rCurve = c, gCurve = c, bCurve = c,
                    sat = 0.80f,
                    shTintR = 0.008f, shTintG = 0.008f, shTintB = 0.012f,
                    hiTintR = 0.016f, hiTintG = 0.010f, hiTintB = -0.008f,
                    blueGreenDarken = 0.08f
                )
            }
            FilterPreset.CLASSIC_CHROME -> {
                val c = buildCurve(0f to 0.015f, 0.20f to 0.155f, 0.50f to 0.495f, 0.82f to 0.845f, 1f to 0.975f)
                ProfileSpec(
                    rCurve = c, gCurve = c,
                    bCurve = buildCurve(0f to 0.02f, 0.20f to 0.165f, 0.50f to 0.50f, 0.82f to 0.84f, 1f to 0.96f),
                    sat = 0.82f,
                    shTintR = -0.015f, shTintG = 0.010f, shTintB = 0.024f,
                    hiTintR = 0.016f, hiTintG = 0.008f, hiTintB = -0.014f,
                    redBoost = 0.12f
                )
            }
            FilterPreset.POSITIVE_FILM -> {
                val c = buildCurve(0f to 0f, 0.18f to 0.105f, 0.50f to 0.51f, 0.82f to 0.885f, 1f to 1f)
                ProfileSpec(
                    rCurve = c, gCurve = c, bCurve = c,
                    sat = 1.24f,
                    shTintR = -0.028f, shTintG = 0.018f, shTintB = 0.036f,
                    hiTintR = 0.018f, hiTintG = 0.006f, hiTintB = -0.01f
                )
            }
            FilterPreset.PORTRA_400 -> {
                val rC = buildCurve(0f to 0.048f, 0.22f to 0.245f, 0.55f to 0.575f, 0.85f to 0.865f, 1f to 0.97f)
                val gC = buildCurve(0f to 0.042f, 0.22f to 0.238f, 0.55f to 0.562f, 0.85f to 0.855f, 1f to 0.96f)
                val bC = buildCurve(0f to 0.046f, 0.22f to 0.230f, 0.55f to 0.545f, 0.85f to 0.835f, 1f to 0.945f)
                ProfileSpec(
                    rCurve = rC, gCurve = gC, bCurve = bC,
                    sat = 0.92f,
                    shTintR = 0.022f, shTintG = 0.014f, shTintB = -0.008f,
                    hiTintR = 0.032f, hiTintG = 0.020f, hiTintB = -0.018f,
                    grain = 0.14f
                )
            }
            FilterPreset.CINE_800T -> {
                val rC = buildCurve(0f to 0.022f, 0.22f to 0.165f, 0.52f to 0.505f, 0.84f to 0.885f, 1f to 0.99f)
                val gC = buildCurve(0f to 0.032f, 0.22f to 0.195f, 0.52f to 0.515f, 0.84f to 0.865f, 1f to 0.975f)
                val bC = buildCurve(0f to 0.055f, 0.22f to 0.245f, 0.52f to 0.52f, 0.84f to 0.82f, 1f to 0.935f)
                ProfileSpec(
                    rCurve = rC, gCurve = gC, bCurve = bC,
                    sat = 1.06f,
                    shTintR = -0.042f, shTintG = 0.026f, shTintB = 0.068f,
                    hiTintR = 0.065f, hiTintG = 0.026f, hiTintB = -0.045f
                )
            }
        }
    }

    private fun applyOpticalProfile(
        pixels: IntArray,
        w: Int,
        h: Int,
        preset: FilterPreset,
        strength: Float
    ) {
        val spec = profileFor(preset) ?: return
        val mix = strength.coerceIn(0f, 1f)
        if (mix <= 0.001f) return
        val inv = 1f - mix

        for (i in pixels.indices) {
            val c = pixels[i]
            val a = c and 0xFF000000.toInt()
            val sr = ((c ushr 16) and 0xFF) / 255f
            val sg = ((c ushr 8) and 0xFF) / 255f
            val sb = (c and 0xFF) / 255f

            var r: Float
            var g: Float
            var b: Float

            if (spec.isBw) {
                val gray = (spec.bwR * sr + spec.bwG * sg + spec.bwB * sb).coerceIn(0f, 1f)
                val mapped = spec.rCurve[(gray * 255f).roundToInt().coerceIn(0, 255)]
                r = mapped
                g = mapped
                b = mapped
            } else {
                r = spec.rCurve[(sr * 255f).roundToInt().coerceIn(0, 255)]
                g = spec.gCurve[(sg * 255f).roundToInt().coerceIn(0, 255)]
                b = spec.bCurve[(sb * 255f).roundToInt().coerceIn(0, 255)]

                val luma = 0.299f * r + 0.587f * g + 0.114f * b

                // Subtle saturation adjustment
                if (abs(spec.sat - 1f) > 0.001f) {
                    r = luma + (r - luma) * spec.sat
                    g = luma + (g - luma) * spec.sat
                    b = luma + (b - luma) * spec.sat
                }

                // Red character boost (Leica Vibrant / Classic Chrome)
                if (spec.redBoost > 0.001f && r > g && r > b) {
                    val redW = ((r - max(g, b)) * 2f).coerceIn(0f, 1f) * spec.redBoost
                    r += redW * 0.18f
                    g += redW * 0.03f
                }

                // Deepen blues & greens subtly (Leica Authentic / Hasselblad Editorial)
                if (spec.blueGreenDarken > 0.001f && (b > r || g > r)) {
                    val bgW = ((max(b, g) - r) * 1.5f).coerceIn(0f, 1f) * spec.blueGreenDarken
                    r *= (1f - bgW * 0.5f)
                    g *= (1f - bgW * 0.8f)
                    b *= (1f - bgW * 0.8f)
                }

                // Split-toning shadows & highlights
                val shW = (1f - luma).pow(1.6f)
                val hiW = luma.pow(1.6f)
                r += spec.shTintR * shW + spec.hiTintR * hiW
                g += spec.shTintG * shW + spec.hiTintG * hiW
                b += spec.shTintB * shW + spec.hiTintB * hiW
            }

            val nr = (sr * inv + r.coerceIn(0f, 1f) * mix)
            val ng = (sg * inv + g.coerceIn(0f, 1f) * mix)
            val nb = (sb * inv + b.coerceIn(0f, 1f) * mix)

            pixels[i] = a or
                ((nr * 255f).roundToInt().coerceIn(0, 255) shl 16) or
                ((ng * 255f).roundToInt().coerceIn(0, 255) shl 8) or
                (nb * 255f).roundToInt().coerceIn(0, 255)
        }

        if (spec.microContrast > 0.001f) {
            applyUnsharpMask(pixels, w, h, spec.microContrast * mix)
        }
        if (spec.vignette > 0.001f) {
            applyRadialVignette(pixels, w, h, spec.vignette * mix, 0.72f)
        }
        if (spec.grain > 0.001f) {
            applyOrganicGrain(pixels, w, h, spec.grain * mix, 0)
        }
    }

    // =========================================================================
    // 4. AJUSTES — 9 light & color controls
    // =========================================================================

    private fun applyAdjustments(pixels: IntArray, adj: AdjustState) {
        val expMul = 2f.pow(adj.exposure * 0.85f)
        val contrastFactor = 1f + (adj.contrast / 100f) * 0.65f
        val hiShift = (adj.highlights / 100f) * 0.34f
        val shShift = (adj.shadows / 100f) * 0.38f
        val satMul = 1f + (adj.saturation / 100f) * 0.90f
        val vibAmt = (adj.vibrance / 100f) * 0.85f
        val warmShift = (adj.warmth / 100f) * 0.14f
        val tintShift = (adj.tint / 100f) * 0.11f
        val blackLift = (adj.blacks / 100f) * 0.18f

        // Precompute fast 1D tone LUT (exposure -> highlights/shadows -> contrast -> blacks fade)
        val toneLut = FloatArray(256)
        for (i in 0..255) {
            var v = (i / 255f) * expMul
            v = v.coerceIn(0f, 1f)
            if (abs(shShift) > 0.001f) {
                val sw = (1f - v).pow(1.9f)
                v += shShift * sw * 0.75f
            }
            if (abs(hiShift) > 0.001f) {
                val hw = v.pow(1.9f)
                v += hiShift * hw * 0.75f
            }
            v = ((v - 0.5f) * contrastFactor) + 0.5f
            if (blackLift > 0.001f) {
                v = blackLift + v * (1f - blackLift * 0.45f)
            }
            toneLut[i] = v.coerceIn(0f, 1f)
        }

        val hasColorShift = abs(warmShift) > 0.0005f || abs(tintShift) > 0.0005f
        val hasSat = abs(satMul - 1f) > 0.001f
        val hasVib = abs(vibAmt) > 0.001f

        for (i in pixels.indices) {
            val c = pixels[i]
            val a = c and 0xFF000000.toInt()
            var r = toneLut[(c ushr 16) and 0xFF]
            var g = toneLut[(c ushr 8) and 0xFF]
            var b = toneLut[c and 0xFF]

            if (hasColorShift) {
                r += warmShift + tintShift * 0.45f
                g -= tintShift * 0.65f
                b -= warmShift - tintShift * 0.45f
            }

            if (hasSat || hasVib) {
                val luma = 0.299f * r + 0.587f * g + 0.114f * b
                var mul = satMul
                if (hasVib) {
                    val mx = max(r, max(g, b))
                    val mn = min(r, min(g, b))
                    val curSat = (mx - mn).coerceIn(0f, 1f)
                    // Protect warm skin tones from over-saturating under vibrance
                    val isSkin = r > g && g > b && (r - b) > 0.08f
                    val skinGuard = if (isSkin) 0.42f else 1f
                    mul += vibAmt * (1f - curSat) * skinGuard
                }
                r = luma + (r - luma) * mul
                g = luma + (g - luma) * mul
                b = luma + (b - luma) * mul
            }

            pixels[i] = a or
                ((r.coerceIn(0f, 1f) * 255f).roundToInt().coerceIn(0, 255) shl 16) or
                ((g.coerceIn(0f, 1f) * 255f).roundToInt().coerceIn(0, 255) shl 8) or
                (b.coerceIn(0f, 1f) * 255f).roundToInt().coerceIn(0, 255)
        }
    }

    // =========================================================================
    // 5. ÓPTICA — Nitidez, Viñeta radial y Grano orgánico reproducible
    // =========================================================================

    private fun applyUnsharpMask(pixels: IntArray, w: Int, h: Int, amount: Float) {
        val k = amount.coerceIn(0f, 1f) * 0.72f
        if (k <= 0.005f || w < 4 || h < 4) return

        // Compact luminance blur subtracted from pixel luminance (clean, zero color fringing)
        val luma = FloatArray(w * h)
        for (i in pixels.indices) {
            val c = pixels[i]
            luma[i] = 0.299f * ((c ushr 16) and 0xFF) +
                0.587f * ((c ushr 8) and 0xFF) +
                0.114f * (c and 0xFF)
        }
        val blurred = luma.copyOf()
        boxBlurFloat(blurred, w, h, 1)

        for (i in pixels.indices) {
            val diff = (luma[i] - blurred[i]) * k
            // Light coring suppresses flat-area noise amplification
            if (abs(diff) < 1.0f) continue
            val c = pixels[i]
            val a = c and 0xFF000000.toInt()
            val nr = (((c ushr 16) and 0xFF) + diff).roundToInt().coerceIn(0, 255)
            val ng = (((c ushr 8) and 0xFF) + diff).roundToInt().coerceIn(0, 255)
            val nb = ((c and 0xFF) + diff).roundToInt().coerceIn(0, 255)
            pixels[i] = a or (nr shl 16) or (ng shl 8) or nb
        }
    }

    private fun applyRadialVignette(
        pixels: IntArray,
        w: Int,
        h: Int,
        intensity: Float,
        softness: Float
    ) {
        val amt = intensity.coerceIn(0f, 1f) * 0.85f
        if (amt <= 0.001f) return
        val inner = 0.22f + (1f - softness.coerceIn(0f, 1f)) * 0.45f
        val outer = 1.08f + softness.coerceIn(0f, 1f) * 0.24f
        val cx = w * 0.5f
        val cy = h * 0.5f
        val invRx = 1f / max(1f, cx)
        val invRy = 1f / max(1f, cy)

        for (y in 0 until h) {
            val dy = (y - cy) * invRy
            val dy2 = dy * dy
            val row = y * w
            for (x in 0 until w) {
                val dx = (x - cx) * invRx
                val dist = sqrt(dx * dx + dy2)
                if (dist <= inner) continue
                val falloff = smoothStep(inner, outer, dist)
                val mul = 1f - falloff * amt
                val c = pixels[row + x]
                val a = c and 0xFF000000.toInt()
                val nr = (((c ushr 16) and 0xFF) * mul).roundToInt().coerceIn(0, 255)
                val ng = (((c ushr 8) and 0xFF) * mul).roundToInt().coerceIn(0, 255)
                val nb = ((c and 0xFF) * mul).roundToInt().coerceIn(0, 255)
                pixels[row + x] = a or (nr shl 16) or (ng shl 8) or nb
            }
        }
    }

    /**
     * Deterministic organic film grain keyed by normalized image coordinates
     * so preview and full-resolution export stay consistent with zero jumping.
     */
    private fun applyOrganicGrain(
        pixels: IntArray,
        w: Int,
        h: Int,
        intensity: Float,
        sizeMode: Int // 0 = Fino, 1 = Medio
    ) {
        val amp = intensity.coerceIn(0f, 1f) * 28f
        if (amp <= 0.1f) return
        val grid = if (sizeMode == 1) 420 else 760

        for (y in 0 until h) {
            val gy = (y * grid) / max(1, h)
            val row = y * w
            for (x in 0 until w) {
                val gx = (x * grid) / max(1, w)
                val hash = grainHash(gx, gy)
                val noise = (hash - 0.5f) * 2f // -1 .. +1
                val c = pixels[row + x]
                val a = c and 0xFF000000.toInt()
                val r = (c ushr 16) and 0xFF
                val g = (c ushr 8) and 0xFF
                val b = c and 0xFF
                // Film grain peaks in midtones and tapers gently in pure black/white
                val luma = (0.299f * r + 0.587f * g + 0.114f * b) / 255f
                val midWeight = 0.35f + 0.65f * (1f - abs(luma - 0.5f) * 1.9f).coerceIn(0f, 1f)
                val delta = (noise * amp * midWeight).roundToInt()
                pixels[row + x] = a or
                    ((r + delta).coerceIn(0, 255) shl 16) or
                    ((g + delta).coerceIn(0, 255) shl 8) or
                    (b + delta).coerceIn(0, 255)
            }
        }
    }

    private fun grainHash(x: Int, y: Int): Float {
        var n = x * 374761393 + y * 668265263
        n = (n xor (n ushr 13)) * 1274126177
        n = n xor (n ushr 16)
        return ((n and 0xFFFF).toFloat()) / 65535f
    }

    // =========================================================================
    // 6. RECORTE — Rotate 90°, Flip H, Horizon (-15..+15°), Aspect Ratio
    // =========================================================================

    fun applyCropTransform(source: Bitmap, crop: CropState): Bitmap {
        var current = source
        var ownsCurrent = false
        try {
            val turns = ((crop.rotationTurns % 4) + 4) % 4
            if (turns != 0 || crop.flipH) {
                val m = Matrix()
                if (crop.flipH) m.postScale(-1f, 1f)
                if (turns != 0) m.postRotate(turns * 90f)
                val transformed = Bitmap.createBitmap(
                    current, 0, 0, current.width, current.height, m, true
                )
                if (ownsCurrent && transformed !== current) current.recycle()
                current = transformed
                ownsCurrent = transformed !== source
            }

            // Horizon straighten with inscribed safe zoom so zero black corners appear
            val deg = crop.horizonDeg
            if (abs(deg) > 0.05f) {
                val w = current.width.toFloat()
                val h = current.height.toFloat()
                val rad = abs(deg) * PI.toFloat() / 180f
                val cosA = cos(rad)
                val sinA = sin(rad)
                val zoomW = (w * cosA + h * sinA) / w
                val zoomH = (h * cosA + w * sinA) / h
                val zoom = max(zoomW, zoomH)

                val out = Bitmap.createBitmap(current.width, current.height, Bitmap.Config.ARGB_8888)
                val canvas = Canvas(out)
                val m = Matrix().apply {
                    postTranslate(-w / 2f, -h / 2f)
                    postRotate(deg)
                    postScale(zoom, zoom)
                    postTranslate(w / 2f, h / 2f)
                }
                canvas.drawBitmap(current, m, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG))
                if (ownsCurrent && out !== current) current.recycle()
                current = out
                ownsCurrent = true
            }

            // Exact aspect ratio center crop
            val targetRatio = crop.aspect.ratio
            if (targetRatio != null && targetRatio > 0f) {
                val w = current.width
                val h = current.height
                val curRatio = w.toFloat() / h.toFloat()
                var cw = w
                var ch = h
                var cx = 0
                var cy = 0
                if (curRatio > targetRatio) {
                    cw = (h * targetRatio).roundToInt().coerceIn(1, w)
                    cx = (w - cw) / 2
                } else {
                    ch = (w / targetRatio).roundToInt().coerceIn(1, h)
                    cy = (h - ch) / 2
                }
                if (cw != w || ch != h) {
                    val cropped = Bitmap.createBitmap(current, cx, cy, cw, ch)
                    if (ownsCurrent && cropped !== current) current.recycle()
                    current = cropped
                }
            }

            return current
        } catch (e: Exception) {
            if (ownsCurrent && !current.isRecycled) current.recycle()
            throw e
        }
    }

    // =========================================================================
    // Math helpers
    // =========================================================================

    private fun smoothStep(edge0: Float, edge1: Float, x: Float): Float {
        if (edge0 == edge1) return if (x < edge0) 0f else 1f
        val t = ((x - edge0) / (edge1 - edge0)).coerceIn(0f, 1f)
        return t * t * (3f - 2f * t)
    }

    private fun applyContrast(v: Float, factor: Float): Float =
        ((v - 0.5f) * factor) + 0.5f

    private fun softHighlightRoll(v: Float): Float {
        val c = max(0f, v)
        return if (c <= 0.72f) c else 0.72f + (c - 0.72f) / (1f + (c - 0.72f) * 2.2f)
    }
}
