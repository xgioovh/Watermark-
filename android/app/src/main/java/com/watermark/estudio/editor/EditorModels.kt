package com.watermark.estudio.editor

import android.content.ContentResolver
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import org.json.JSONObject
import java.io.InputStream

enum class EditorTab(val label: String) {
    AUTO("Automático"),
    FILTERS("Filtros"),
    ADJUST("Ajustes"),
    OPTICS("Óptica"),
    CROP("Recorte")
}

enum class SkyPreset(val label: String) {
    VIVID("Vivid"),
    LUMINOUS("Luminous"),
    RADIANT("Radiant"),
    EMBER("Ember"),
    AIRY("Airy"),
    AFTERGLOW("Afterglow"),
    STORMY("Stormy")
}

enum class FilterCategory(val label: String) {
    ALL("Todos"),
    LEICA("Leica"),
    ZEISS("Zeiss"),
    HASSELBLAD("Hasselblad"),
    FILM("Película"),
    LUTS("Mis LUTs")
}

enum class FilterPreset(val label: String, val category: FilterCategory) {
    ORIGINAL("Original", FilterCategory.ALL),
    LEICA_AUTHENTIC("Leica Authentic", FilterCategory.LEICA),
    LEICA_VIBRANT("Leica Vibrant", FilterCategory.LEICA),
    LEICA_BW_NATURAL("Leica BW Natural", FilterCategory.LEICA),
    LEICA_BW_HC("Leica BW HC", FilterCategory.LEICA),
    LEICA_ETERNAL("Leica Eternal", FilterCategory.LEICA),
    ZEISS_NATURAL("Zeiss Natural", FilterCategory.ZEISS),
    ZEISS_TPOP("Zeiss T* Pop", FilterCategory.ZEISS),
    ZEISS_CLASSIC_BW("Zeiss Classic BW", FilterCategory.ZEISS),
    HASSELBLAD_NATURAL("Hasselblad Natural", FilterCategory.HASSELBLAD),
    HASSELBLAD_EDITORIAL("Hasselblad Editorial", FilterCategory.HASSELBLAD),
    CLASSIC_CHROME("Classic Chrome", FilterCategory.FILM),
    POSITIVE_FILM("Positive Film", FilterCategory.FILM),
    PORTRA_400("Portra 400", FilterCategory.FILM),
    CINE_800T("Cine 800T", FilterCategory.FILM)
}

enum class AspectPreset(val label: String, val ratio: Float?) {
    ORIGINAL("Original", null),
    R_1_1("1:1", 1f),
    R_4_5("4:5", 4f / 5f),
    R_3_2("3:2", 3f / 2f),
    R_4_3("4:3", 4f / 3f),
    R_16_9("16:9", 16f / 9f),
    R_9_16("9:16", 9f / 16f),
    R_239_1("2.39:1", 2.39f)
}

data class AutoState(
    val enhanceEnabled: Boolean = false,
    val enhanceAmount: Int = 50,
    val dynamicEnabled: Boolean = false,
    val dynamicAmount: Int = 50
) {
    fun isActive(): Boolean =
        (enhanceEnabled && enhanceAmount > 0) || (dynamicEnabled && dynamicAmount > 0)
}

data class SkyState(
    val enabled: Boolean = false,
    val preset: SkyPreset = SkyPreset.VIVID,
    val intensity: Int = 50,
    val reach: Int = 55,
    val invert: Boolean = false
) {
    fun isActive(): Boolean = enabled && intensity > 0
}

data class FilterState(
    val preset: FilterPreset = FilterPreset.ORIGINAL,
    val customLutId: String? = null,
    val intensity: Int = 100
) {
    fun isActive(): Boolean =
        intensity > 0 && (customLutId != null || preset != FilterPreset.ORIGINAL)
}

data class AdjustState(
    val exposure: Float = 0f,      // -2.0 .. +2.0 EV
    val contrast: Int = 0,         // -100 .. +100
    val highlights: Int = 0,       // -100 .. +100
    val shadows: Int = 0,          // -100 .. +100
    val saturation: Int = 0,       // -100 .. +100
    val vibrance: Int = 0,         // -100 .. +100
    val warmth: Int = 0,           // -100 .. +100
    val tint: Int = 0,             // -100 .. +100
    val blacks: Int = 0            // 0 .. 100 (fade)
) {
    fun isActive(): Boolean =
        kotlin.math.abs(exposure) > 0.01f ||
            contrast != 0 || highlights != 0 || shadows != 0 ||
            saturation != 0 || vibrance != 0 || warmth != 0 ||
            tint != 0 || blacks != 0
}

data class OpticsState(
    val vignetteIntensity: Int = 0,  // 0 .. 100
    val vignetteSoftness: Int = 60,  // 0 .. 100
    val grainIntensity: Int = 0,     // 0 .. 100
    val grainSize: Int = 0,          // 0 = Fino, 1 = Medio
    val sharpness: Int = 0           // 0 .. 100
) {
    fun isActive(): Boolean =
        vignetteIntensity > 0 || grainIntensity > 0 || sharpness > 0
}

data class CropState(
    val aspect: AspectPreset = AspectPreset.ORIGINAL,
    val rotationTurns: Int = 0,      // 0..3 (x90 deg clockwise)
    val flipH: Boolean = false,
    val horizonDeg: Float = 0f       // -15 .. +15
) {
    fun isActive(): Boolean =
        aspect != AspectPreset.ORIGINAL ||
            (rotationTurns % 4) != 0 ||
            flipH ||
            kotlin.math.abs(horizonDeg) > 0.05f
}

data class EditorState(
    val auto: AutoState = AutoState(),
    val sky: SkyState = SkyState(),
    val filter: FilterState = FilterState(),
    val adjust: AdjustState = AdjustState(),
    val optics: OpticsState = OpticsState(),
    val crop: CropState = CropState()
) {
    fun isPristine(): Boolean =
        !auto.isActive() &&
            !sky.isActive() &&
            !filter.isActive() &&
            !adjust.isActive() &&
            !optics.isActive() &&
            !crop.isActive()

    fun toRecipeJson(): String {
        val root = JSONObject()
        root.put("autoEnhanceEnabled", auto.enhanceEnabled)
        root.put("autoEnhanceAmount", auto.enhanceAmount)
        root.put("autoDynamicEnabled", auto.dynamicEnabled)
        root.put("autoDynamicAmount", auto.dynamicAmount)

        root.put("skyEnabled", sky.enabled)
        root.put("skyPreset", sky.preset.name)
        root.put("skyIntensity", sky.intensity)
        root.put("skyReach", sky.reach)
        root.put("skyInvert", sky.invert)

        root.put("filterPreset", filter.preset.name)
        root.put("filterLutId", filter.customLutId ?: JSONObject.NULL)
        root.put("filterIntensity", filter.intensity)

        root.put("exposure", adjust.exposure.toDouble())
        root.put("contrast", adjust.contrast)
        root.put("highlights", adjust.highlights)
        root.put("shadows", adjust.shadows)
        root.put("saturation", adjust.saturation)
        root.put("vibrance", adjust.vibrance)
        root.put("warmth", adjust.warmth)
        root.put("tint", adjust.tint)
        root.put("blacks", adjust.blacks)

        root.put("vignetteIntensity", optics.vignetteIntensity)
        root.put("vignetteSoftness", optics.vignetteSoftness)
        root.put("grainIntensity", optics.grainIntensity)
        root.put("grainSize", optics.grainSize)
        root.put("sharpness", optics.sharpness)
        return root.toString()
    }

    fun applyRecipeJson(json: String): EditorState {
        return try {
            val o = JSONObject(json)
            val skyPresetName = o.optString("skyPreset", SkyPreset.VIVID.name)
            val skyPreset = SkyPreset.entries.firstOrNull { it.name == skyPresetName } ?: SkyPreset.VIVID
            val filterName = o.optString("filterPreset", FilterPreset.ORIGINAL.name)
            val filterPreset = FilterPreset.entries.firstOrNull { it.name == filterName } ?: FilterPreset.ORIGINAL
            val lutId = if (o.isNull("filterLutId")) null else o.optString("filterLutId", "").ifEmpty { null }

            copy(
                auto = AutoState(
                    enhanceEnabled = o.optBoolean("autoEnhanceEnabled", false),
                    enhanceAmount = o.optInt("autoEnhanceAmount", 50),
                    dynamicEnabled = o.optBoolean("autoDynamicEnabled", false),
                    dynamicAmount = o.optInt("autoDynamicAmount", 50)
                ),
                sky = SkyState(
                    enabled = o.optBoolean("skyEnabled", false),
                    preset = skyPreset,
                    intensity = o.optInt("skyIntensity", 50),
                    reach = o.optInt("skyReach", 55),
                    invert = o.optBoolean("skyInvert", false)
                ),
                filter = FilterState(
                    preset = filterPreset,
                    customLutId = lutId,
                    intensity = o.optInt("filterIntensity", 100)
                ),
                adjust = AdjustState(
                    exposure = o.optDouble("exposure", 0.0).toFloat(),
                    contrast = o.optInt("contrast", 0),
                    highlights = o.optInt("highlights", 0),
                    shadows = o.optInt("shadows", 0),
                    saturation = o.optInt("saturation", 0),
                    vibrance = o.optInt("vibrance", 0),
                    warmth = o.optInt("warmth", 0),
                    tint = o.optInt("tint", 0),
                    blacks = o.optInt("blacks", 0)
                ),
                optics = OpticsState(
                    vignetteIntensity = o.optInt("vignetteIntensity", 0),
                    vignetteSoftness = o.optInt("vignetteSoftness", 60),
                    grainIntensity = o.optInt("grainIntensity", 0),
                    grainSize = o.optInt("grainSize", 0),
                    sharpness = o.optInt("sharpness", 0)
                )
            )
        } catch (_: Exception) {
            this
        }
    }
}

data class LutEntry(
    val id: String,
    val name: String,
    val filePath: String,
    val size: Int
)

data class QuickRecipe(
    val id: String,
    val name: String,
    val stateJson: String
)

data class ExifSnapshot(
    val orientation: Int = ExifInterface.ORIENTATION_NORMAL,
    val tags: Map<String, String> = emptyMap(),
    val rawApp1Payload: ByteArray? = null
) {
    fun applyToFile(filePath: String) {
        try {
            val exif = ExifInterface(filePath)
            for ((k, v) in tags) {
                if (k == ExifInterface.TAG_ORIENTATION) continue
                exif.setAttribute(k, v)
            }
            // Output bitmap is already physically upright after orientation decode + edits
            exif.setAttribute(
                ExifInterface.TAG_ORIENTATION,
                ExifInterface.ORIENTATION_NORMAL.toString()
            )
            exif.saveAttributes()
        } catch (_: Exception) {
            // Best-effort metadata preservation
        }
    }

    fun toJsonSummary(): JSONObject {
        val obj = JSONObject()
        tags[ExifInterface.TAG_MAKE]?.let { obj.put("make", it) }
        tags[ExifInterface.TAG_MODEL]?.let { obj.put("model", it) }
        tags[ExifInterface.TAG_FOCAL_LENGTH]?.let { obj.put("focalLength", it) }
        tags[ExifInterface.TAG_FOCAL_LENGTH_IN_35MM_FILM]?.let { obj.put("focal35mm", it) }
        tags[ExifInterface.TAG_F_NUMBER]?.let { obj.put("fNumber", it) }
        tags[ExifInterface.TAG_EXPOSURE_TIME]?.let { obj.put("exposureTime", it) }
        tags[ExifInterface.TAG_PHOTOGRAPHIC_SENSITIVITY]?.let { obj.put("iso", it) }
        tags[ExifInterface.TAG_DATETIME_ORIGINAL]?.let { obj.put("dateTimeOriginal", it) }
        tags[ExifInterface.TAG_DATETIME]?.let { obj.put("dateTime", it) }
        tags[ExifInterface.TAG_GPS_LATITUDE]?.let { obj.put("gpsLat", it) }
        tags[ExifInterface.TAG_GPS_LATITUDE_REF]?.let { obj.put("gpsLatRef", it) }
        tags[ExifInterface.TAG_GPS_LONGITUDE]?.let { obj.put("gpsLon", it) }
        tags[ExifInterface.TAG_GPS_LONGITUDE_REF]?.let { obj.put("gpsLonRef", it) }
        return obj
    }

    companion object {
        private val PRESERVED_TAGS = listOf(
            ExifInterface.TAG_MAKE,
            ExifInterface.TAG_MODEL,
            ExifInterface.TAG_LENS_MAKE,
            ExifInterface.TAG_LENS_MODEL,
            ExifInterface.TAG_FOCAL_LENGTH,
            ExifInterface.TAG_FOCAL_LENGTH_IN_35MM_FILM,
            ExifInterface.TAG_F_NUMBER,
            ExifInterface.TAG_APERTURE_VALUE,
            ExifInterface.TAG_EXPOSURE_TIME,
            ExifInterface.TAG_SHUTTER_SPEED_VALUE,
            ExifInterface.TAG_PHOTOGRAPHIC_SENSITIVITY,
            ExifInterface.TAG_DATETIME_ORIGINAL,
            ExifInterface.TAG_DATETIME_DIGITIZED,
            ExifInterface.TAG_DATETIME,
            ExifInterface.TAG_SUBSEC_TIME_ORIGINAL,
            ExifInterface.TAG_OFFSET_TIME_ORIGINAL,
            ExifInterface.TAG_WHITE_BALANCE,
            ExifInterface.TAG_EXPOSURE_BIAS_VALUE,
            ExifInterface.TAG_GPS_LATITUDE,
            ExifInterface.TAG_GPS_LATITUDE_REF,
            ExifInterface.TAG_GPS_LONGITUDE,
            ExifInterface.TAG_GPS_LONGITUDE_REF,
            ExifInterface.TAG_SOFTWARE
        )

        fun readFromUri(resolver: ContentResolver, uri: Uri): ExifSnapshot {
            val map = LinkedHashMap<String, String>()
            var orientation = ExifInterface.ORIENTATION_NORMAL
            try {
                val input: InputStream? = resolver.openInputStream(uri)
                input?.use { stream ->
                    val exif = ExifInterface(stream)
                    orientation = exif.getAttributeInt(
                        ExifInterface.TAG_ORIENTATION,
                        ExifInterface.ORIENTATION_NORMAL
                    )
                    for (tag in PRESERVED_TAGS) {
                        val value = exif.getAttribute(tag)
                        if (!value.isNullOrBlank()) {
                            map[tag] = value
                        }
                    }
                }
            } catch (_: Exception) {
                // Non-JPEG or unreadable EXIF
            }
            return ExifSnapshot(orientation = orientation, tags = map)
        }
    }
}
