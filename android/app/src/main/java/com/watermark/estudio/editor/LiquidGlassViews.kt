package com.watermark.estudio.editor

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.GestureDetector
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

class GlassTheme(val isDark: Boolean) {
    val bgBase = if (isDark) Color.parseColor("#0B0E16") else Color.parseColor("#EEF2FA")
    val fg = if (isDark) Color.parseColor("#F5F7FC") else Color.parseColor("#182032")
    val fgMuted = if (isDark) Color.argb(185, 224, 232, 248) else Color.argb(175, 42, 54, 78)
    val fgSubtle = if (isDark) Color.argb(130, 210, 220, 240) else Color.argb(130, 58, 72, 98)
    val accent = if (isDark) Color.parseColor("#7AA8FF") else Color.parseColor("#4D79C7")
    val accentStrong = if (isDark) Color.parseColor("#5B8EF5") else Color.parseColor("#3F6BB8")

    val glassFill = if (isDark) Color.argb(58, 255, 255, 255) else Color.argb(122, 255, 255, 255)
    val glassStrong = if (isDark) Color.argb(92, 24, 30, 46) else Color.argb(178, 255, 255, 255)
    val glassPill = if (isDark) Color.argb(46, 255, 255, 255) else Color.argb(104, 255, 255, 255)
    val glassActive = if (isDark) Color.argb(115, 255, 255, 255) else Color.argb(232, 255, 255, 255)
    val glassStroke = if (isDark) Color.argb(95, 255, 255, 255) else Color.argb(190, 255, 255, 255)
    val glassStrokeSoft = if (isDark) Color.argb(52, 255, 255, 255) else Color.argb(120, 255, 255, 255)
    val divider = if (isDark) Color.argb(38, 255, 255, 255) else Color.argb(26, 20, 32, 56)

    fun dp(ctx: Context, value: Float): Int =
        (value * ctx.resources.displayMetrics.density).roundToInt()

    fun panelDrawable(ctx: Context, radiusDp: Float = 26f, strong: Boolean = false): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(ctx, radiusDp).toFloat()
            setColor(if (strong) glassStrong else glassFill)
            setStroke(max(1, dp(ctx, 1f)), glassStroke)
        }
    }

    fun pillDrawable(ctx: Context, active: Boolean = false, radiusDp: Float = 999f): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(ctx, radiusDp).toFloat()
            setColor(if (active) glassActive else glassPill)
            setStroke(max(1, dp(ctx, if (active) 1.2f else 0.9f)), if (active) glassStroke else glassStrokeSoft)
        }
    }

    fun primaryButtonDrawable(ctx: Context, radiusDp: Float = 999f): GradientDrawable {
        return GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(
                if (isDark) Color.parseColor("#6EA1FF") else Color.parseColor("#6B93D8"),
                if (isDark) Color.parseColor("#4C7CE0") else Color.parseColor("#4D75BE")
            )
        ).apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(ctx, radiusDp).toFloat()
            setStroke(max(1, dp(ctx, 1f)), Color.argb(165, 255, 255, 255))
        }
    }

    fun dashedLutDrawable(ctx: Context, radiusDp: Float = 18f): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(ctx, radiusDp).toFloat()
            setColor(glassPill)
            setStroke(dp(ctx, 1.4f), accent, dp(ctx, 5f).toFloat(), dp(ctx, 4f).toFloat())
        }
    }
}

/**
 * Reusable capsule ruler slider used for "Mejorar", "Dinámico" and "Cielo":
 * - Numeric value (0..100) on the left
 * - Fine vertical ticks that brighten/scale near the fixed center line
 * - Subtle haptic tick feedback while sliding
 */
class RulerSliderView(
    context: Context,
    private val theme: GlassTheme
) : View(context) {

    var value: Int = 50
        set(v) {
            val clamped = v.coerceIn(0, 100)
            if (field != clamped) {
                field = clamped
                invalidate()
            }
        }

    var onValueChanged: ((Int) -> Unit)? = null
    var onValueCommitted: ((Int) -> Unit)? = null

    private var lastHapticStep = 50
    private var lastTouchX = 0f
    private var dragging = false

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val tickPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }
    private val centerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
    }
    private val rect = RectF()
    private val density = context.resources.displayMetrics.density

    init {
        isClickable = true
        minimumHeight = (54f * density).roundToInt()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        val pad = 2f * density
        rect.set(pad, pad, w - pad, h - pad)
        val r = h * 0.5f

        // Frosted capsule background
        bgPaint.color = theme.glassStrong
        canvas.drawRoundRect(rect, r, r, bgPaint)

        // Luminous glass rim
        strokePaint.strokeWidth = 1.2f * density
        strokePaint.color = theme.glassStroke
        canvas.drawRoundRect(rect, r, r, strokePaint)

        // Numeric value on left
        val valueStr = value.toString()
        textPaint.color = theme.fg
        textPaint.textSize = 16.5f * density
        textPaint.textAlign = Paint.Align.CENTER
        val textX = 32f * density
        val textY = h * 0.5f - (textPaint.descent() + textPaint.ascent()) * 0.5f
        canvas.drawText(valueStr, textX, textY, textPaint)

        // Tick track bounds
        val trackLeft = 58f * density
        val trackRight = w - 20f * density
        val trackWidth = max(1f, trackRight - trackLeft)
        val centerX = (trackLeft + trackRight) * 0.5f
        val centerY = h * 0.5f
        val tickSpacing = 8f * density

        canvas.save()
        canvas.clipRect(trackLeft, 6f * density, trackRight, h - 6f * density)

        for (t in 0..100 step 2) {
            val x = centerX + (t - value) * (tickSpacing * 0.5f)
            if (x < trackLeft - tickSpacing || x > trackRight + tickSpacing) continue

            val dist = abs(x - centerX) / (trackWidth * 0.5f)
            if (dist > 1f) continue

            val proximity = (1f - dist).coerceIn(0f, 1f)
            val isMajor = (t % 10 == 0)
            val baseH = if (isMajor) 15f * density else 9.5f * density
            val tickH = baseH * (0.72f + 0.40f * proximity)
            val alpha = ((0.22f + 0.78f * proximity * proximity) * 255f).roundToInt().coerceIn(28, 255)

            tickPaint.color = if (isMajor) {
                Color.argb(alpha, Color.red(theme.fg), Color.green(theme.fg), Color.blue(theme.fg))
            } else {
                Color.argb((alpha * 0.72f).roundToInt(), Color.red(theme.fgMuted), Color.green(theme.fgMuted), Color.blue(theme.fgMuted))
            }
            tickPaint.strokeWidth = (if (isMajor) 1.9f else 1.3f) * density
            canvas.drawLine(x, centerY - tickH * 0.5f, x, centerY + tickH * 0.5f, tickPaint)
        }
        canvas.restore()

        // Fixed central luminous vertical indicator
        centerPaint.color = theme.accent
        centerPaint.strokeWidth = 2.6f * density
        canvas.drawLine(centerX, centerY - 14f * density, centerX, centerY + 14f * density, centerPaint)
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                dragging = true
                lastTouchX = event.x
                lastHapticStep = value
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                if (!dragging) return false
                val dx = event.x - lastTouchX
                val pxPerUnit = 4.0f * density
                if (abs(dx) >= pxPerUnit * 0.5f) {
                    val deltaUnits = -(dx / pxPerUnit).roundToInt()
                    if (deltaUnits != 0) {
                        val next = (value + deltaUnits).coerceIn(0, 100)
                        if (next != value) {
                            value = next
                            lastTouchX = event.x
                            if (abs(next - lastHapticStep) >= 2 || next == 0 || next == 50 || next == 100) {
                                performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                                lastHapticStep = next
                            }
                            onValueChanged?.invoke(next)
                        }
                    }
                }
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (dragging) {
                    dragging = false
                    parent?.requestDisallowInterceptTouchEvent(false)
                    onValueCommitted?.invoke(value)
                }
                return true
            }
        }
        return super.onTouchEvent(event)
    }
}

/**
 * Large rounded preview canvas supporting:
 * - Instant press-and-hold Antes / Después (Original vs Editada)
 * - Optional pinch-to-zoom + pan + double-tap reset
 * - Rule-of-thirds grid visible ONLY while adjusting Recorte
 */
class EditorPreviewView(
    context: Context,
    private val theme: GlassTheme
) : View(context) {

    var originalBitmap: Bitmap? = null
        set(v) {
            field = v
            invalidate()
        }

    var editedBitmap: Bitmap? = null
        set(v) {
            field = v
            invalidate()
        }

    var showGrid: Boolean = false
        set(v) {
            if (field != v) {
                field = v
                invalidate()
            }
        }

    var onComparingChanged: ((Boolean) -> Unit)? = null

    private var isComparing = false
    private var zoomScale = 1f
    private var panX = 0f
    private var panY = 0f
    private var isScaling = false
    private var pointerDownTime = 0L
    private var downX = 0f
    private var downY = 0f
    private var lastPanX = 0f
    private var lastPanY = 0f

    private val density = context.resources.displayMetrics.density
    private val imgPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val gridPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(175, 255, 255, 255)
        strokeWidth = 1f * density
        style = Paint.Style.STROKE
    }
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = theme.glassStroke
        strokeWidth = 1.1f * density
        style = Paint.Style.STROKE
    }
    private val clipPath = android.graphics.Path()
    private val drawRect = RectF()
    private val frameRect = RectF()
    private val holdRunnable = Runnable {
        if (!isScaling && !isComparing && originalBitmap != null) {
            isComparing = true
            performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
            onComparingChanged?.invoke(true)
            invalidate()
        }
    }

    private val scaleDetector = ScaleGestureDetector(
        context,
        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
                isScaling = true
                removeCallbacks(holdRunnable)
                if (isComparing) {
                    isComparing = false
                    onComparingChanged?.invoke(false)
                }
                return true
            }

            override fun onScale(detector: ScaleGestureDetector): Boolean {
                zoomScale = (zoomScale * detector.scaleFactor).coerceIn(1f, 4f)
                if (zoomScale <= 1.02f) {
                    zoomScale = 1f
                    panX = 0f
                    panY = 0f
                }
                invalidate()
                return true
            }

            override fun onScaleEnd(detector: ScaleGestureDetector) {
                isScaling = false
            }
        }
    )

    private val gestureDetector = GestureDetector(
        context,
        object : GestureDetector.SimpleOnGestureListener() {
            override fun onDoubleTap(e: MotionEvent): Boolean {
                zoomScale = 1f
                panX = 0f
                panY = 0f
                invalidate()
                return true
            }
        }
    )

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val bmp = if (isComparing) originalBitmap else (editedBitmap ?: originalBitmap)
        if (bmp == null || bmp.isRecycled) return

        val vw = width.toFloat()
        val vh = height.toFloat()
        if (vw <= 0f || vh <= 0f) return

        val bw = bmp.width.toFloat()
        val bh = bmp.height.toFloat()
        val scale = min(vw / bw, vh / bh)
        val dw = bw * scale
        val dh = bh * scale
        val left = (vw - dw) * 0.5f
        val top = (vh - dh) * 0.5f
        frameRect.set(left, top, left + dw, top + dh)

        val cornerR = min(22f * density, min(dw, dh) * 0.06f)
        clipPath.reset()
        clipPath.addRoundRect(frameRect, cornerR, cornerR, android.graphics.Path.Direction.CW)

        canvas.save()
        canvas.clipPath(clipPath)

        canvas.translate(vw * 0.5f + panX, vh * 0.5f + panY)
        canvas.scale(zoomScale, zoomScale)
        canvas.translate(-vw * 0.5f, -vh * 0.5f)

        drawRect.set(frameRect)
        canvas.drawBitmap(bmp, null, drawRect, imgPaint)
        canvas.restore()

        // Rule-of-thirds grid visible strictly while adjusting Recorte
        if (showGrid && !isComparing) {
            canvas.save()
            canvas.clipPath(clipPath)
            val x1 = frameRect.left + dw / 3f
            val x2 = frameRect.left + dw * 2f / 3f
            val y1 = frameRect.top + dh / 3f
            val y2 = frameRect.top + dh * 2f / 3f
            canvas.drawLine(x1, frameRect.top, x1, frameRect.bottom, gridPaint)
            canvas.drawLine(x2, frameRect.top, x2, frameRect.bottom, gridPaint)
            canvas.drawLine(frameRect.left, y1, frameRect.right, y1, gridPaint)
            canvas.drawLine(frameRect.left, y2, frameRect.right, y2, gridPaint)
            canvas.restore()
        }

        // Subtle glass border contour
        canvas.drawRoundRect(frameRect, cornerR, cornerR, borderPaint)
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        scaleDetector.onTouchEvent(event)
        gestureDetector.onTouchEvent(event)

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                pointerDownTime = event.eventTime
                downX = event.x
                downY = event.y
                lastPanX = event.x
                lastPanY = event.y
                if (event.pointerCount == 1 && zoomScale <= 1.05f) {
                    postDelayed(holdRunnable, 170L)
                }
                return true
            }
            MotionEvent.ACTION_POINTER_DOWN -> {
                removeCallbacks(holdRunnable)
                if (isComparing) {
                    isComparing = false
                    onComparingChanged?.invoke(false)
                    invalidate()
                }
                return true
            }
            MotionEvent.ACTION_MOVE -> {
                val moved = abs(event.x - downX) > 10f * density || abs(event.y - downY) > 10f * density
                if (moved && !isComparing) {
                    removeCallbacks(holdRunnable)
                }
                if (zoomScale > 1.02f && !isScaling && !isComparing) {
                    val maxPanX = width * (zoomScale - 1f) * 0.45f
                    val maxPanY = height * (zoomScale - 1f) * 0.45f
                    panX = (panX + (event.x - lastPanX)).coerceIn(-maxPanX, maxPanX)
                    panY = (panY + (event.y - lastPanY)).coerceIn(-maxPanY, maxPanY)
                    invalidate()
                }
                lastPanX = event.x
                lastPanY = event.y
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                removeCallbacks(holdRunnable)
                if (isComparing) {
                    isComparing = false
                    onComparingChanged?.invoke(false)
                    invalidate()
                }
                return true
            }
        }
        return true
    }
}

/**
 * Minimalist translucent slider for Ajustes / Óptica / Intensidad / Horizonte.
 */
class LiquidGlassSlider(
    context: Context,
    private val theme: GlassTheme,
    private val minValue: Float,
    private val maxValue: Float,
    private val defaultValue: Float,
    private val step: Float = 1f
) : View(context) {

    var value: Float = defaultValue
        set(v) {
            val clamped = snap(v.coerceIn(minValue, maxValue))
            if (field != clamped) {
                field = clamped
                invalidate()
            }
        }

    var onChanged: ((Float) -> Unit)? = null
    var onCommitted: ((Float) -> Unit)? = null

    private val density = context.resources.displayMetrics.density
    private val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val thumbPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val thumbBorderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val zeroMarkPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val gestureDetector = GestureDetector(
        context,
        object : GestureDetector.SimpleOnGestureListener() {
            override fun onDoubleTap(e: MotionEvent): Boolean {
                resetToDefault()
                return true
            }
        }
    )

    init {
        minimumHeight = (36f * density).roundToInt()
        isClickable = true
    }

    fun resetToDefault() {
        value = defaultValue
        performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
        onChanged?.invoke(value)
        onCommitted?.invoke(value)
    }

    private fun snap(v: Float): Float {
        if (step <= 0f) return v
        return (v / step).roundToInt() * step
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        val pad = 14f * density
        val trackW = max(1f, w - pad * 2f)
        val cy = h * 0.5f
        val trackH = 4.5f * density

        trackPaint.color = if (theme.isDark) Color.argb(58, 255, 255, 255) else Color.argb(38, 20, 32, 56)
        canvas.drawRoundRect(pad, cy - trackH * 0.5f, pad + trackW, cy + trackH * 0.5f, trackH, trackH, trackPaint)

        val norm = ((value - minValue) / max(0.0001f, maxValue - minValue)).coerceIn(0f, 1f)
        val defaultNorm = ((defaultValue - minValue) / max(0.0001f, maxValue - minValue)).coerceIn(0f, 1f)
        val xVal = pad + norm * trackW
        val xDef = pad + defaultNorm * trackW

        // Center/zero tick for bipolar sliders
        if (defaultValue > minValue && defaultValue < maxValue) {
            zeroMarkPaint.color = theme.fgSubtle
            zeroMarkPaint.strokeWidth = 1.6f * density
            canvas.drawLine(xDef, cy - 6f * density, xDef, cy + 6f * density, zeroMarkPaint)
        }

        fillPaint.color = theme.accent
        val fLeft = min(xDef, xVal)
        val fRight = max(xDef, xVal)
        if (fRight - fLeft > 1f) {
            canvas.drawRoundRect(fLeft, cy - trackH * 0.5f, fRight, cy + trackH * 0.5f, trackH, trackH, fillPaint)
        }

        val thumbR = 10f * density
        // Soft hardware-accelerated halo under thumb
        thumbPaint.color = Color.argb(if (theme.isDark) 52 else 34, 0, 0, 0)
        canvas.drawCircle(xVal, cy + 1.5f * density, thumbR + 1.8f * density, thumbPaint)
        thumbPaint.color = Color.WHITE
        canvas.drawCircle(xVal, cy, thumbR, thumbPaint)

        thumbBorderPaint.color = if (theme.isDark) Color.argb(120, 255, 255, 255) else theme.accent
        thumbBorderPaint.strokeWidth = 1.4f * density
        canvas.drawCircle(xVal, cy, thumbR, thumbBorderPaint)
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        gestureDetector.onTouchEvent(event)
        val pad = 14f * density
        val trackW = max(1f, width - pad * 2f)

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                val norm = ((event.x - pad) / trackW).coerceIn(0f, 1f)
                val raw = minValue + norm * (maxValue - minValue)
                val snapped = snap(raw)
                if (abs(snapped - value) >= max(0.001f, step * 0.49f)) {
                    value = snapped
                    if (abs(value - defaultValue) < step * 0.5f) {
                        performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    }
                    onChanged?.invoke(value)
                }
                return true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                parent?.requestDisallowInterceptTouchEvent(false)
                onCommitted?.invoke(value)
                return true
            }
        }
        return super.onTouchEvent(event)
    }
}
