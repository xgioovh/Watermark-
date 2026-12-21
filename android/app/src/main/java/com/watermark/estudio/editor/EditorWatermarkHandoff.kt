package com.watermark.estudio.editor

import android.graphics.Bitmap

/**
 * In-memory handoff passing the full-resolution edited ARGB_8888 Bitmap and
 * preserved EXIF metadata straight from PhotoEditorActivity to the Watermark screen
 * without double-saving or JPEG recompression.
 */
object EditorWatermarkHandoff {
    @Volatile
    var pendingBitmap: Bitmap? = null

    @Volatile
    var pendingExif: ExifSnapshot? = null

    @Volatile
    var pendingFileName: String? = null

    fun put(bitmap: Bitmap, exif: ExifSnapshot, fileName: String) {
        val prev = pendingBitmap
        pendingBitmap = bitmap
        pendingExif = exif
        pendingFileName = fileName
        if (prev != null && prev !== bitmap && !prev.isRecycled) {
            prev.recycle()
        }
    }

    fun consume(): Triple<Bitmap, ExifSnapshot, String>? {
        val bmp = pendingBitmap ?: return null
        val exif = pendingExif ?: ExifSnapshot()
        val name = pendingFileName ?: "editada.png"
        pendingBitmap = null
        pendingExif = null
        pendingFileName = null
        return Triple(bmp, exif, name)
    }
}
