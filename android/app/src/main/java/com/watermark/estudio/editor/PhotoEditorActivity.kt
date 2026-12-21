package com.watermark.estudio.editor

import android.app.Activity
import android.app.AlertDialog
import android.content.ContentValues
import android.content.Intent
import android.database.Cursor
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.util.Locale
import kotlin.math.roundToInt

class PhotoEditorActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_SEND_TO_WATERMARK = "send_to_watermark"
    }

    private enum class AutoSubPanel { NONE, ENHANCE, DYNAMIC, SKY }

    private lateinit var theme: GlassTheme
    private lateinit var rootFrame: FrameLayout
    private lateinit var backdropImage: ImageView
    private lateinit var previewView: EditorPreviewView
    private lateinit var originalChip: TextView
    private lateinit var compareBadge: TextView
    private lateinit var undoButton: TextView
    private lateinit var panelHost: FrameLayout
    private lateinit var tabStrip: LinearLayout
    private lateinit var progressOverlay: FrameLayout
    private lateinit var progressText: TextView
    private lateinit var progressBar: ProgressBar
    private lateinit var bottomDock: LinearLayout

    private var sourceUri: Uri? = null
    private var sourceFileName: String = "foto.jpg"
    private var exifSnapshot: ExifSnapshot = ExifSnapshot()

    private var previewBaseBitmap: Bitmap? = null
    private var previewEditedBitmap: Bitmap? = null
    private var thumbBaseBitmap: Bitmap? = null
    private var backdropBitmap: Bitmap? = null

    private var editorState: EditorState = EditorState()
    private var activeTab: EditorTab = EditorTab.AUTO
    private var autoSubPanel: AutoSubPanel = AutoSubPanel.NONE
    private var selectedFilterCategory: FilterCategory = FilterCategory.ALL

    private var renderJob: Job? = null
    private var thumbJob: Job? = null
    private var isExporting = false
    private val tabButtons = LinkedHashMap<EditorTab, TextView>()
    private val autoThumbCache = HashMap<String, Bitmap>()
    private val filterThumbCache = HashMap<String, Bitmap>()

    // Native system photo selector (no preloaded sample photos)
    private val pickVisualMediaLauncher = registerForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            loadPhotoFromUri(uri)
        } else if (sourceUri == null) {
            setResult(Activity.RESULT_CANCELED)
            finish()
        }
    }

    private val openDocumentPhotoLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            loadPhotoFromUri(uri)
        } else if (sourceUri == null) {
            setResult(Activity.RESULT_CANCELED)
            finish()
        }
    }

    private val openLutLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            importLutUri(uri)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val savedTheme = getSharedPreferences("wm_prefs", MODE_PRIVATE).getString("theme", "light")
        val isDark = savedTheme == "dark"
        theme = GlassTheme(isDark)

        window?.apply {
            setBackgroundDrawable(ColorDrawable(theme.bgBase))
            statusBarColor = theme.bgBase
            navigationBarColor = theme.bgBase
            val decor = decorView
            decor.setBackgroundColor(theme.bgBase)
            var flags = decor.systemUiVisibility
            flags = if (isDark) {
                flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv() and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
            } else {
                flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            }
            decor.systemUiVisibility = flags
        }

        buildUi()
        setContentView(rootFrame)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (isExporting) return
                if (activeTab == EditorTab.AUTO && autoSubPanel != AutoSubPanel.NONE) {
                    autoSubPanel = AutoSubPanel.NONE
                    rebuildActivePanel()
                    return
                }
                if (activeTab != EditorTab.AUTO) {
                    selectTab(EditorTab.AUTO)
                    return
                }
                setResult(Activity.RESULT_CANCELED)
                finish()
            }
        })

        // Launch native system photo selector immediately (no preloaded sample photo)
        launchPhotoPicker()
    }

    override fun onDestroy() {
        renderJob?.cancel()
        thumbJob?.cancel()
        super.onDestroy()
        recycleBitmaps()
    }

    private fun recycleBitmaps() {
        previewView.originalBitmap = null
        previewView.editedBitmap = null
        backdropImage.setImageDrawable(null)

        autoThumbCache.values.forEach { if (!it.isRecycled) it.recycle() }
        autoThumbCache.clear()
        filterThumbCache.values.forEach { if (!it.isRecycled) it.recycle() }
        filterThumbCache.clear()

        listOf(previewBaseBitmap, previewEditedBitmap, thumbBaseBitmap, backdropBitmap).forEach {
            if (it != null && !it.isRecycled) it.recycle()
        }
        previewBaseBitmap = null
        previewEditedBitmap = null
        thumbBaseBitmap = null
        backdropBitmap = null
    }

    private fun launchPhotoPicker() {
        try {
            pickVisualMediaLauncher.launch(
                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
            )
        } catch (_: Exception) {
            try {
                openDocumentPhotoLauncher.launch(arrayOf("image/*"))
            } catch (_: Exception) {
                Toast.makeText(this, "No se pudo abrir el selector de fotos", Toast.LENGTH_SHORT).show()
                finish()
            }
        }
    }

    private fun loadPhotoFromUri(uri: Uri) {
        showProgress("Cargando foto...")
        lifecycleScope.launch {
            try {
                val result = withContext(Dispatchers.Default) {
                    val resolver = contentResolver
                    val name = queryFileName(uri) ?: "foto.jpg"
                    val exif = ExifSnapshot.readFromUri(resolver, uri)
                    val basePreview = PhotoProcessingEngine.decodeUprightBitmap(
                        resolver = resolver,
                        uri = uri,
                        orientation = exif.orientation,
                        maxLongEdge = 1280
                    )
                    val thumbBase = PhotoProcessingEngine.decodeUprightBitmap(
                        resolver = resolver,
                        uri = uri,
                        orientation = exif.orientation,
                        maxLongEdge = 220
                    )
                    val backdrop = PhotoProcessingEngine.buildBlurredBackdrop(basePreview, theme.isDark)
                    Triple(Pair(name, exif), Pair(basePreview, thumbBase), backdrop)
                }

                recycleBitmaps()
                sourceUri = uri
                sourceFileName = result.first.first
                exifSnapshot = result.first.second
                previewBaseBitmap = result.second.first
                thumbBaseBitmap = result.second.second
                backdropBitmap = result.third
                editorState = EditorState()
                activeTab = EditorTab.AUTO
                autoSubPanel = AutoSubPanel.NONE

                backdropImage.setImageBitmap(backdropBitmap)
                previewView.originalBitmap = previewBaseBitmap
                previewView.editedBitmap = previewBaseBitmap
                updateTopBarState()
                selectTab(EditorTab.AUTO)
                generateAutoThumbnails()
                generateFilterThumbnails()
                hideProgress()
            } catch (e: Exception) {
                hideProgress()
                Toast.makeText(
                    this@PhotoEditorActivity,
                    e.message ?: "No se pudo cargar la foto",
                    Toast.LENGTH_LONG
                ).show()
                if (sourceUri == null) finish()
            }
        }
    }

    private fun queryFileName(uri: Uri): String? {
        return try {
            val cursor: Cursor? = contentResolver.query(
                uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null
            )
            cursor?.use {
                if (it.moveToFirst()) {
                    val idx = it.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) it.getString(idx) else null
                } else null
            }
        } catch (_: Exception) {
            null
        }
    }

    // =========================================================================
    // UI Layout Construction (Pure Kotlin, Liquid Glass)
    // =========================================================================

    private fun dp(value: Float): Int = theme.dp(this, value)

    private fun buildUi() {
        rootFrame = FrameLayout(this).apply {
            setBackgroundColor(theme.bgBase)
        }

        // Dynamic seamless blurred backdrop matching opened photo
        backdropImage = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
        }
        rootFrame.addView(
            backdropImage,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )

        val mainCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        rootFrame.addView(
            mainCol,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )

        // Apply system bar insets cleanly
        ViewCompat.setOnApplyWindowInsetsListener(mainCol) { v, insets ->
            val sys = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(sys.left, sys.top, sys.right, sys.bottom)
            insets
        }

        // 1. Top Translucent Liquid Glass Header
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14f), dp(10f), dp(14f), dp(8f))
            background = ColorDrawable(
                if (theme.isDark) Color.argb(122, 10, 14, 24) else Color.argb(150, 244, 247, 253)
            )
        }

        val backBtn = makeCircleIconButton("←") { onBackPressedDispatcher.onBackPressed() }
        header.addView(backBtn, LinearLayout.LayoutParams(dp(40f), dp(40f)))

        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(8f), 0, dp(8f), 0)
        }
        val titleTxt = TextView(this).apply {
            text = "Editor de fotos"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.fg)
            gravity = Gravity.CENTER
        }
        titleCol.addView(titleTxt)
        header.addView(titleCol, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

        originalChip = TextView(this).apply {
            text = "Original"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.fgMuted)
            setPadding(dp(9f), dp(4f), dp(9f), dp(4f))
            background = theme.pillDrawable(this@PhotoEditorActivity, active = false)
            visibility = View.VISIBLE
        }
        header.addView(
            originalChip,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginEnd = dp(8f)
            }
        )

        undoButton = makeCircleIconButton("↺") { confirmOrResetOriginal() }
        header.addView(undoButton, LinearLayout.LayoutParams(dp(40f), dp(40f)))

        mainCol.addView(
            header,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )

        // 2. Large Rounded Preview Area
        val previewContainer = FrameLayout(this).apply {
            setPadding(dp(14f), dp(10f), dp(14f), dp(8f))
        }
        previewView = EditorPreviewView(this, theme).apply {
            onComparingChanged = { comparing ->
                compareBadge.visibility = if (comparing) View.VISIBLE else View.GONE
            }
        }
        previewContainer.addView(
            previewView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )

        compareBadge = TextView(this).apply {
            text = "Original"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.fg)
            setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
            background = theme.panelDrawable(this@PhotoEditorActivity, 999f, strong = true)
            visibility = View.GONE
        }
        previewContainer.addView(
            compareBadge,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP or Gravity.CENTER_HORIZONTAL
            ).apply { topMargin = dp(12f) }
        )

        mainCol.addView(
            previewContainer,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
        )

        // 3. Segmented Liquid Glass Tab Bar (exact order)
        val tabWrapper = FrameLayout(this).apply {
            setPadding(dp(12f), dp(2f), dp(12f), dp(6f))
        }
        val tabScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            isFillViewport = true
        }
        tabStrip = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            background = theme.panelDrawable(this@PhotoEditorActivity, 999f, strong = false)
            setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
        }
        tabButtons.clear()
        for (tab in EditorTab.entries) {
            val btn = TextView(this).apply {
                text = tab.label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                gravity = Gravity.CENTER
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                setPadding(dp(10f), dp(8f), dp(10f), dp(8f))
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    selectTab(tab)
                }
            }
            tabButtons[tab] = btn
            tabStrip.addView(
                btn,
                LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginStart = dp(1f)
                    marginEnd = dp(1f)
                }
            )
        }
        tabScroll.addView(
            tabStrip,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )
        tabWrapper.addView(
            tabScroll,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )
        mainCol.addView(
            tabWrapper,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )

        // 4. Scrollable Panel Host inside Liquid Glass card
        panelHost = FrameLayout(this).apply {
            setPadding(dp(12f), 0, dp(12f), 0)
        }
        mainCol.addView(
            panelHost,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(238f))
        )

        // 5. Floating Liquid Glass Bottom Action Bar (Guardar · Compartir · Añadir marca)
        val dockOuter = FrameLayout(this).apply {
            setPadding(dp(14f), dp(8f), dp(14f), dp(12f))
        }
        bottomDock = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = theme.panelDrawable(this@PhotoEditorActivity, 999f, strong = true)
            setPadding(dp(6f), dp(6f), dp(6f), dp(6f))
        }

        val saveBtn = makeDockButton("Guardar", primary = false) { showSaveFormatDialog() }
        val shareBtn = makeDockButton("Compartir", primary = false) { exportAndShare() }
        val addWmBtn = makeDockButton("Añadir marca", primary = true) { exportToWatermark() }

        bottomDock.addView(
            saveBtn,
            LinearLayout.LayoutParams(0, dp(42f), 1f).apply { marginEnd = dp(4f) }
        )
        bottomDock.addView(
            shareBtn,
            LinearLayout.LayoutParams(0, dp(42f), 1f).apply { marginEnd = dp(4f) }
        )
        bottomDock.addView(
            addWmBtn,
            LinearLayout.LayoutParams(0, dp(42f), 1.32f)
        )

        dockOuter.addView(
            bottomDock,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )
        mainCol.addView(
            dockOuter,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )

        // 6. Progress Overlay (discrete frosted indicator for loading/1:1 export)
        progressOverlay = FrameLayout(this).apply {
            setBackgroundColor(if (theme.isDark) Color.argb(120, 8, 10, 16) else Color.argb(110, 232, 238, 248))
            isClickable = true
            visibility = View.GONE
        }
        val progCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            background = theme.panelDrawable(this@PhotoEditorActivity, 26f, strong = true)
            setPadding(dp(26f), dp(20f), dp(26f), dp(20f))
        }
        progressBar = ProgressBar(this).apply {
            isIndeterminate = true
        }
        progressText = TextView(this).apply {
            text = "Procesando..."
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.fg)
            setPadding(0, dp(10f), 0, 0)
        }
        progCard.addView(progressBar)
        progCard.addView(progressText)
        progressOverlay.addView(
            progCard,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
            )
        )
        rootFrame.addView(
            progressOverlay,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
    }

    private fun makeCircleIconButton(symbol: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = symbol
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            setTextColor(theme.fg)
            gravity = Gravity.CENTER
            background = theme.pillDrawable(this@PhotoEditorActivity, active = false)
            setOnClickListener {
                it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                onClick()
            }
        }
    }

    private fun makeDockButton(label: String, primary: Boolean, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (primary) 12.5f else 12f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            gravity = Gravity.CENTER
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            setTextColor(if (primary) Color.WHITE else theme.fg)
            background = if (primary) {
                theme.primaryButtonDrawable(this@PhotoEditorActivity)
            } else {
                theme.pillDrawable(this@PhotoEditorActivity, active = false)
            }
            setOnClickListener {
                it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                onClick()
            }
        }
    }

    private fun selectTab(tab: EditorTab) {
        activeTab = tab
        if (tab != EditorTab.AUTO) autoSubPanel = AutoSubPanel.NONE
        previewView.showGrid = (tab == EditorTab.CROP)

        for ((t, btn) in tabButtons) {
            val active = (t == tab)
            btn.background = if (active) theme.pillDrawable(this, active = true) else null
            btn.setTextColor(if (active) theme.fg else theme.fgMuted)
        }
        rebuildActivePanel()
    }

    private fun updateTopBarState() {
        val pristine = editorState.isPristine()
        originalChip.visibility = if (pristine) View.VISIBLE else View.GONE
        undoButton.alpha = if (pristine) 0.42f else 1f
        undoButton.isEnabled = !pristine
    }

    private fun confirmOrResetOriginal() {
        if (editorState.isPristine()) return
        editorState = EditorState()
        autoSubPanel = AutoSubPanel.NONE
        updateTopBarState()
        schedulePreviewRender(immediate = true)
        rebuildActivePanel()
        Toast.makeText(this, "Foto restaurada al original", Toast.LENGTH_SHORT).show()
    }

    // =========================================================================
    // Live Preview Rendering (60fps ~1280px Copy on Dispatchers.Default)
    // =========================================================================

    private fun schedulePreviewRender(immediate: Boolean = false) {
        updateTopBarState()
        val base = previewBaseBitmap ?: return
        val snapshot = editorState
        renderJob?.cancel()
        renderJob = lifecycleScope.launch {
            if (!immediate) delay(28L)
            try {
                val out = withContext(Dispatchers.Default) {
                    PhotoProcessingEngine.applyPipeline(
                        context = this@PhotoEditorActivity,
                        source = base,
                        state = snapshot,
                        applyCropStage = true
                    )
                }
                val prev = previewEditedBitmap
                previewEditedBitmap = out
                previewView.editedBitmap = out
                if (prev != null && prev !== base && prev !== out && !prev.isRecycled) {
                    prev.recycle()
                }
            } catch (_: CancellationException) {
                // Superseded by newer slider drag
            } catch (_: Exception) {
                // Ignore transient error
            }
        }
    }

    // =========================================================================
    // Panel Builders (Automático, Cielo, Filtros, Ajustes, Óptica, Recorte)
    // =========================================================================

    private fun rebuildActivePanel() {
        panelHost.removeAllViews()
        val card = FrameLayout(this).apply {
            background = theme.panelDrawable(this@PhotoEditorActivity, 26f, strong = false)
            setPadding(dp(12f), dp(12f), dp(12f), dp(12f))
        }
        val content: View = when (activeTab) {
            EditorTab.AUTO -> when (autoSubPanel) {
                AutoSubPanel.NONE -> buildAutoCardsPanel()
                AutoSubPanel.ENHANCE -> buildRulerSubPanel(
                    title = "Mejorar",
                    initialValue = editorState.auto.enhanceAmount,
                    onChange = { v ->
                        editorState = editorState.copy(
                            auto = editorState.auto.copy(enhanceEnabled = v > 0, enhanceAmount = v)
                        )
                        schedulePreviewRender()
                    }
                )
                AutoSubPanel.DYNAMIC -> buildRulerSubPanel(
                    title = "Dinámico",
                    initialValue = editorState.auto.dynamicAmount,
                    onChange = { v ->
                        editorState = editorState.copy(
                            auto = editorState.auto.copy(dynamicEnabled = v > 0, dynamicAmount = v)
                        )
                        schedulePreviewRender()
                    }
                )
                AutoSubPanel.SKY -> buildSkyPanel()
            }
            EditorTab.FILTERS -> buildFiltersPanel()
            EditorTab.ADJUST -> buildAdjustPanel()
            EditorTab.OPTICS -> buildOpticsPanel()
            EditorTab.CROP -> buildCropPanel()
        }
        card.addView(
            content,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        panelHost.addView(
            card,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
    }

    private fun buildAutoCardsPanel(): View {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }

        val items = listOf(
            Triple("Mejorar", "enhance", editorState.auto.enhanceEnabled && editorState.auto.enhanceAmount > 0),
            Triple("Dinámico", "dynamic", editorState.auto.dynamicEnabled && editorState.auto.dynamicAmount > 0),
            Triple("Cielo", "sky", editorState.sky.isActive())
        )

        items.forEachIndexed { idx, (label, key, active) ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER_HORIZONTAL
                background = theme.pillDrawable(this@PhotoEditorActivity, active = active, radiusDp = 20f)
                setPadding(dp(7f), dp(7f), dp(7f), dp(8f))
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    when (key) {
                        "enhance" -> {
                            if (!editorState.auto.enhanceEnabled) {
                                editorState = editorState.copy(
                                    auto = editorState.auto.copy(enhanceEnabled = true, enhanceAmount = 50)
                                )
                                schedulePreviewRender(immediate = true)
                            }
                            autoSubPanel = AutoSubPanel.ENHANCE
                        }
                        "dynamic" -> {
                            if (!editorState.auto.dynamicEnabled) {
                                editorState = editorState.copy(
                                    auto = editorState.auto.copy(dynamicEnabled = true, dynamicAmount = 50)
                                )
                                schedulePreviewRender(immediate = true)
                            }
                            autoSubPanel = AutoSubPanel.DYNAMIC
                        }
                        "sky" -> {
                            if (!editorState.sky.enabled) {
                                editorState = editorState.copy(
                                    sky = editorState.sky.copy(enabled = true, intensity = 50)
                                )
                                schedulePreviewRender(immediate = true)
                            }
                            autoSubPanel = AutoSubPanel.SKY
                        }
                    }
                    rebuildActivePanel()
                }
            }

            val imgHolder = FrameLayout(this)
            val thumbView = ImageView(this).apply {
                scaleType = ImageView.ScaleType.CENTER_CROP
                setImageBitmap(autoThumbCache[key] ?: thumbBaseBitmap)
                clipToOutline = true
                outlineProvider = roundedOutline(dp(14f).toFloat())
            }
            imgHolder.addView(
                thumbView,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    dp(98f)
                )
            )
            card.addView(
                imgHolder,
                LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    dp(98f)
                )
            )

            val title = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                setTextColor(if (active) theme.accent else theme.fg)
                gravity = Gravity.CENTER
                setPadding(0, dp(8f), 0, 0)
            }
            card.addView(title)

            row.addView(
                card,
                LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    if (idx < 2) marginEnd = dp(8f)
                }
            )
        }

        col.addView(
            row,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )
        return col
    }

    private fun buildRulerSubPanel(
        title: String,
        initialValue: Int,
        onChange: (Int) -> Unit
    ): View {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(6f), dp(4f), dp(6f), dp(4f))
        }

        val label = TextView(this).apply {
            text = title
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.fg)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, dp(12f))
        }
        col.addView(label)

        val ruler = RulerSliderView(this, theme).apply {
            value = initialValue
            onValueChanged = { v -> onChange(v) }
        }
        col.addView(
            ruler,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(58f)).apply {
                bottomMargin = dp(18f)
            }
        )

        val doneBtn = makeDoneButton {
            autoSubPanel = AutoSubPanel.NONE
            rebuildActivePanel()
        }
        col.addView(
            doneBtn,
            LinearLayout.LayoutParams(dp(132f), dp(42f))
        )
        return col
    }

    private fun buildSkyPanel(): View {
        val scroll = ScrollView(this).apply {
            isVerticalScrollBarEnabled = false
        }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(2f), 0, dp(2f), dp(14f))
        }

        // Ruler Slider (0..100, starts at 50)
        val ruler = RulerSliderView(this, theme).apply {
            value = editorState.sky.intensity
            onValueChanged = { v ->
                editorState = editorState.copy(
                    sky = editorState.sky.copy(enabled = v > 0, intensity = v)
                )
                schedulePreviewRender()
            }
        }
        col.addView(
            ruler,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52f)).apply {
                bottomMargin = dp(10f)
            }
        )

        // Horizontal capsule with the 7 exact Sky presets
        val presetScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
        }
        val presetRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            background = theme.pillDrawable(this@PhotoEditorActivity, active = false)
            setPadding(dp(4f), dp(4f), dp(4f), dp(4f))
        }
        for (preset in SkyPreset.entries) {
            val active = editorState.sky.preset == preset
            val chip = TextView(this).apply {
                text = preset.label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                setTextColor(if (active) theme.accent else theme.fgMuted)
                background = if (active) theme.pillDrawable(this@PhotoEditorActivity, active = true) else null
                setPadding(dp(13f), dp(7f), dp(13f), dp(7f))
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    editorState = editorState.copy(
                        sky = editorState.sky.copy(enabled = true, preset = preset)
                    )
                    schedulePreviewRender(immediate = true)
                    rebuildActivePanel()
                }
            }
            presetRow.addView(chip)
        }
        presetScroll.addView(presetRow)
        col.addView(
            presetScroll,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        )

        // Compact Alcance + Invertir + Listo row
        val reachRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val reachLabel = TextView(this).apply {
            text = "Alcance"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(theme.fgMuted)
        }
        val reachSlider = LiquidGlassSlider(
            this, theme, 0f, 100f, 55f, 1f
        ).apply {
            value = editorState.sky.reach.toFloat()
            onChanged = { v ->
                editorState = editorState.copy(
                    sky = editorState.sky.copy(reach = v.roundToInt())
                )
                schedulePreviewRender()
            }
        }
        reachRow.addView(reachLabel)
        reachRow.addView(
            reachSlider,
            LinearLayout.LayoutParams(0, dp(34f), 1f).apply {
                marginStart = dp(6f)
                marginEnd = dp(8f)
            }
        )
        col.addView(reachRow)

        val bottomRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(4f), 0, 0)
        }
        val invertLabel = TextView(this).apply {
            text = "Invertir"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(theme.fgMuted)
        }
        val invertSwitch = Switch(this).apply {
            isChecked = editorState.sky.invert
            setOnCheckedChangeListener { _, checked ->
                performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                editorState = editorState.copy(sky = editorState.sky.copy(invert = checked))
                schedulePreviewRender(immediate = true)
            }
        }
        bottomRow.addView(invertLabel)
        bottomRow.addView(invertSwitch, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            marginStart = dp(6f)
        })
        bottomRow.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f))
        bottomRow.addView(
            makeDoneButton {
                autoSubPanel = AutoSubPanel.NONE
                rebuildActivePanel()
            },
            LinearLayout.LayoutParams(dp(110f), dp(38f))
        )
        col.addView(bottomRow)

        scroll.addView(col)
        return scroll
    }

    private fun makeDoneButton(onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = "Listo"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            background = theme.primaryButtonDrawable(this@PhotoEditorActivity)
            setOnClickListener {
                it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                onClick()
            }
        }
    }

    private fun buildFiltersPanel(): View {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        // Category Chips
        val catScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val catRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for (cat in FilterCategory.entries) {
            val active = selectedFilterCategory == cat
            val chip = TextView(this).apply {
                text = cat.label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                setTextColor(if (active) theme.accent else theme.fgMuted)
                background = theme.pillDrawable(this@PhotoEditorActivity, active = active)
                setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    selectedFilterCategory = cat
                    rebuildActivePanel()
                }
            }
            catRow.addView(
                chip,
                LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(6f)
                }
            )
        }
        catScroll.addView(catRow)
        col.addView(
            catScroll,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(10f)
            }
        )

        // Thumbnails Carousel
        val thumbScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val thumbRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }

        if (selectedFilterCategory == FilterCategory.LUTS) {
            // Dashed "+ LUT" button
            val addCard = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                background = theme.dashedLutDrawable(this@PhotoEditorActivity)
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    try {
                        openLutLauncher.launch(arrayOf("*/*"))
                    } catch (_: Exception) {
                        Toast.makeText(this@PhotoEditorActivity, "No se pudo abrir el selector .cube", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            val plus = TextView(this).apply {
                text = "+ LUT"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                setTextColor(theme.accent)
            }
            val sub = TextView(this).apply {
                text = ".cube"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                setTextColor(theme.fgMuted)
            }
            addCard.addView(plus)
            addCard.addView(sub)
            thumbRow.addView(
                addCard,
                LinearLayout.LayoutParams(dp(76f), dp(96f)).apply { marginEnd = dp(8f) }
            )

            val luts = EditorStore.loadLuts(this)
            for (lut in luts) {
                val active = editorState.filter.customLutId == lut.id
                val itemCard = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    gravity = Gravity.CENTER_HORIZONTAL
                    background = theme.pillDrawable(this@PhotoEditorActivity, active = active, radiusDp = 16f)
                    setPadding(dp(5f), dp(5f), dp(5f), dp(6f))
                    setOnClickListener {
                        it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                        editorState = editorState.copy(
                            filter = editorState.filter.copy(
                                preset = FilterPreset.ORIGINAL,
                                customLutId = lut.id,
                                intensity = if (editorState.filter.intensity == 0) 100 else editorState.filter.intensity
                            )
                        )
                        schedulePreviewRender(immediate = true)
                        rebuildActivePanel()
                    }
                    setOnLongClickListener {
                        showLutOptionsDialog(lut)
                        true
                    }
                }
                val img = ImageView(this).apply {
                    scaleType = ImageView.ScaleType.CENTER_CROP
                    setImageBitmap(filterThumbCache[lut.id] ?: thumbBaseBitmap)
                    clipToOutline = true
                    outlineProvider = roundedOutline(dp(12f).toFloat())
                }
                val nameTxt = TextView(this).apply {
                    text = lut.name
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                    setTextColor(if (active) theme.accent else theme.fg)
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    gravity = Gravity.CENTER
                    setPadding(dp(2f), dp(4f), dp(2f), 0)
                }
                itemCard.addView(img, LinearLayout.LayoutParams(dp(66f), dp(64f)))
                itemCard.addView(nameTxt, LinearLayout.LayoutParams(dp(66f), ViewGroup.LayoutParams.WRAP_CONTENT))
                thumbRow.addView(
                    itemCard,
                    LinearLayout.LayoutParams(dp(76f), dp(96f)).apply { marginEnd = dp(8f) }
                )
            }
        } else {
            val profiles = if (selectedFilterCategory == FilterCategory.ALL) {
                FilterPreset.entries
            } else {
                listOf(FilterPreset.ORIGINAL) + FilterPreset.entries.filter { it.category == selectedFilterCategory }
            }
            for (preset in profiles) {
                val active = editorState.filter.customLutId == null && editorState.filter.preset == preset
                val itemCard = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    gravity = Gravity.CENTER_HORIZONTAL
                    background = theme.pillDrawable(this@PhotoEditorActivity, active = active, radiusDp = 16f)
                    setPadding(dp(5f), dp(5f), dp(5f), dp(6f))
                    setOnClickListener {
                        it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                        editorState = editorState.copy(
                            filter = editorState.filter.copy(
                                preset = preset,
                                customLutId = null,
                                intensity = if (editorState.filter.intensity == 0) 100 else editorState.filter.intensity
                            )
                        )
                        schedulePreviewRender(immediate = true)
                        rebuildActivePanel()
                    }
                }
                val img = ImageView(this).apply {
                    scaleType = ImageView.ScaleType.CENTER_CROP
                    setImageBitmap(filterThumbCache[preset.name] ?: thumbBaseBitmap)
                    clipToOutline = true
                    outlineProvider = roundedOutline(dp(12f).toFloat())
                }
                val nameTxt = TextView(this).apply {
                    text = preset.label.replace("Leica ", "").replace("Zeiss ", "").replace("Hasselblad ", "")
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                    typeface = Typeface.create("sans-serif-medium", if (active) Typeface.BOLD else Typeface.NORMAL)
                    setTextColor(if (active) theme.accent else theme.fg)
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    gravity = Gravity.CENTER
                    setPadding(dp(2f), dp(4f), dp(2f), 0)
                }
                itemCard.addView(img, LinearLayout.LayoutParams(dp(66f), dp(64f)))
                itemCard.addView(nameTxt, LinearLayout.LayoutParams(dp(66f), ViewGroup.LayoutParams.WRAP_CONTENT))
                thumbRow.addView(
                    itemCard,
                    LinearLayout.LayoutParams(dp(76f), dp(96f)).apply { marginEnd = dp(8f) }
                )
            }
        }

        thumbScroll.addView(thumbRow)
        col.addView(
            thumbScroll,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(100f)).apply {
                bottomMargin = dp(8f)
            }
        )

        // Intensity slider (0..100%)
        val sliderRow = buildLabeledSlider(
            label = "Intensidad",
            min = 0f,
            max = 100f,
            defaultVal = 100f,
            currentVal = editorState.filter.intensity.toFloat(),
            step = 1f,
            format = { "${it.roundToInt()}%" }
        ) { v ->
            editorState = editorState.copy(filter = editorState.filter.copy(intensity = v.roundToInt()))
            schedulePreviewRender()
        }
        col.addView(sliderRow)

        return col
    }

    private fun buildAdjustPanel(): View {
        val scroll = ScrollView(this).apply { isVerticalScrollBarEnabled = false }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(2f), 0, dp(2f), dp(24f))
        }
        val adj = editorState.adjust

        col.addView(
            buildLabeledSlider("Exposición", -2f, 2f, 0f, adj.exposure, 0.05f,
                { String.format(Locale.US, "%+.2f EV", it) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(exposure = v))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Contraste", -100f, 100f, 0f, adj.contrast.toFloat(), 1f,
                { String.format(Locale.US, "%+d", it.roundToInt()) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(contrast = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Altas luces", -100f, 100f, 0f, adj.highlights.toFloat(), 1f,
                { String.format(Locale.US, "%+d", it.roundToInt()) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(highlights = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Sombras", -100f, 100f, 0f, adj.shadows.toFloat(), 1f,
                { String.format(Locale.US, "%+d", it.roundToInt()) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(shadows = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Saturación", -100f, 100f, 0f, adj.saturation.toFloat(), 1f,
                { String.format(Locale.US, "%+d", it.roundToInt()) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(saturation = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Vibrancia", -100f, 100f, 0f, adj.vibrance.toFloat(), 1f,
                { String.format(Locale.US, "%+d", it.roundToInt()) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(vibrance = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Calidez", -100f, 100f, 0f, adj.warmth.toFloat(), 1f,
                { String.format(Locale.US, "%+d", it.roundToInt()) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(warmth = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Tinte", -100f, 100f, 0f, adj.tint.toFloat(), 1f,
                { String.format(Locale.US, "%+d", it.roundToInt()) }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(tint = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Negros (desvanecer)", 0f, 100f, 0f, adj.blacks.toFloat(), 1f,
                { "${it.roundToInt()}%" }
            ) { v ->
                editorState = editorState.copy(adjust = editorState.adjust.copy(blacks = v.roundToInt()))
                schedulePreviewRender()
            }
        )

        scroll.addView(col)
        return scroll
    }

    private fun buildOpticsPanel(): View {
        val scroll = ScrollView(this).apply { isVerticalScrollBarEnabled = false }
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(2f), 0, dp(2f), dp(24f))
        }
        val opt = editorState.optics

        col.addView(
            buildLabeledSlider("Viñeta", 0f, 100f, 0f, opt.vignetteIntensity.toFloat(), 1f,
                { "${it.roundToInt()}%" }
            ) { v ->
                editorState = editorState.copy(optics = editorState.optics.copy(vignetteIntensity = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Suavidad viñeta", 0f, 100f, 60f, opt.vignetteSoftness.toFloat(), 1f,
                { "${it.roundToInt()}%" }
            ) { v ->
                editorState = editorState.copy(optics = editorState.optics.copy(vignetteSoftness = v.roundToInt()))
                schedulePreviewRender()
            }
        )
        col.addView(
            buildLabeledSlider("Grano de película", 0f, 100f, 0f, opt.grainIntensity.toFloat(), 1f,
                { "${it.roundToInt()}%" }
            ) { v ->
                editorState = editorState.copy(optics = editorState.optics.copy(grainIntensity = v.roundToInt()))
                schedulePreviewRender()
            }
        )

        // Grain size toggle (Fino / Medio)
        val grainSizeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(2f), 0, dp(8f))
        }
        val gsLabel = TextView(this).apply {
            text = "Tamaño grano"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(theme.fgMuted)
        }
        grainSizeRow.addView(gsLabel, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        listOf(0 to "Fino", 1 to "Medio").forEach { (id, label) ->
            val active = opt.grainSize == id
            val chip = TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                setTextColor(if (active) theme.accent else theme.fgMuted)
                background = theme.pillDrawable(this@PhotoEditorActivity, active = active)
                setPadding(dp(14f), dp(6f), dp(14f), dp(6f))
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    editorState = editorState.copy(optics = editorState.optics.copy(grainSize = id))
                    schedulePreviewRender(immediate = true)
                    rebuildActivePanel()
                }
            }
            grainSizeRow.addView(
                chip,
                LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginStart = dp(6f)
                }
            )
        }
        col.addView(grainSizeRow)

        col.addView(
            buildLabeledSlider("Nitidez / Microcontraste", 0f, 100f, 0f, opt.sharpness.toFloat(), 1f,
                { "${it.roundToInt()}%" }
            ) { v ->
                editorState = editorState.copy(optics = editorState.optics.copy(sharpness = v.roundToInt()))
                schedulePreviewRender()
            }
        )

        // Receta rápida
        val recHeader = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(12f), 0, dp(6f))
        }
        val recTitle = TextView(this).apply {
            text = "Recetas rápidas"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.fg)
        }
        val saveRecBtn = TextView(this).apply {
            text = "+ Guardar receta"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.accent)
            background = theme.pillDrawable(this@PhotoEditorActivity, active = false)
            setPadding(dp(12f), dp(6f), dp(12f), dp(6f))
            setOnClickListener { showSaveRecipeDialog() }
        }
        recHeader.addView(recTitle, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        recHeader.addView(saveRecBtn)
        col.addView(recHeader)

        val recipes = EditorStore.loadRecipes(this)
        if (recipes.isEmpty()) {
            val emptyTxt = TextView(this).apply {
                text = "Guarda tu combinación actual para aplicarla en un toque."
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                setTextColor(theme.fgMuted)
            }
            col.addView(emptyTxt)
        } else {
            val recScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
            val recRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            for (rec in recipes) {
                val chip = TextView(this).apply {
                    text = rec.name
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                    setTextColor(theme.fg)
                    background = theme.pillDrawable(this@PhotoEditorActivity, active = false)
                    setPadding(dp(14f), dp(8f), dp(14f), dp(8f))
                    setOnClickListener {
                        it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                        editorState = editorState.applyRecipeJson(rec.stateJson)
                        schedulePreviewRender(immediate = true)
                        Toast.makeText(this@PhotoEditorActivity, "Receta \"${rec.name}\" aplicada", Toast.LENGTH_SHORT).show()
                    }
                    setOnLongClickListener {
                        AlertDialog.Builder(this@PhotoEditorActivity)
                            .setTitle("Eliminar receta")
                            .setMessage("¿Eliminar \"${rec.name}\"?")
                            .setPositiveButton("Eliminar") { _, _ ->
                                EditorStore.deleteRecipe(this@PhotoEditorActivity, rec.id)
                                rebuildActivePanel()
                            }
                            .setNegativeButton("Cancelar", null)
                            .show()
                        true
                    }
                }
                recRow.addView(
                    chip,
                    LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        marginEnd = dp(6f)
                    }
                )
            }
            recScroll.addView(recRow)
            col.addView(recScroll)
        }

        scroll.addView(col)
        return scroll
    }

    private fun buildCropPanel(): View {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(2f), dp(2f), dp(2f), dp(4f))
        }

        // Aspect Ratio Pills
        val ratioScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val ratioRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        for (aspect in AspectPreset.entries) {
            val active = editorState.crop.aspect == aspect
            val chip = TextView(this).apply {
                text = aspect.label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
                setTextColor(if (active) theme.accent else theme.fgMuted)
                background = theme.pillDrawable(this@PhotoEditorActivity, active = active)
                setPadding(dp(14f), dp(8f), dp(14f), dp(8f))
                setOnClickListener {
                    it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                    editorState = editorState.copy(crop = editorState.crop.copy(aspect = aspect))
                    schedulePreviewRender(immediate = true)
                    rebuildActivePanel()
                }
            }
            ratioRow.addView(
                chip,
                LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(6f)
                }
            )
        }
        ratioScroll.addView(ratioRow)
        col.addView(
            ratioScroll,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(14f)
            }
        )

        // Compact Rotate 90° & Flip H buttons
        val actionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        val rotateBtn = TextView(this).apply {
            text = "↻ Rotar 90°"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(theme.fg)
            gravity = Gravity.CENTER
            background = theme.pillDrawable(this@PhotoEditorActivity, active = false)
            setOnClickListener {
                it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                editorState = editorState.copy(
                    crop = editorState.crop.copy(rotationTurns = (editorState.crop.rotationTurns + 1) % 4)
                )
                schedulePreviewRender(immediate = true)
            }
        }
        val flipBtn = TextView(this).apply {
            text = "⇄ Voltear H"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(if (editorState.crop.flipH) theme.accent else theme.fg)
            gravity = Gravity.CENTER
            background = theme.pillDrawable(this@PhotoEditorActivity, active = editorState.crop.flipH)
            setOnClickListener {
                it.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                editorState = editorState.copy(
                    crop = editorState.crop.copy(flipH = !editorState.crop.flipH)
                )
                schedulePreviewRender(immediate = true)
                rebuildActivePanel()
            }
        }
        actionRow.addView(rotateBtn, LinearLayout.LayoutParams(0, dp(42f), 1f).apply { marginEnd = dp(8f) })
        actionRow.addView(flipBtn, LinearLayout.LayoutParams(0, dp(42f), 1f))
        col.addView(
            actionRow,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(14f)
            }
        )

        // Fine Horizon Straighten slider (-15° to +15°)
        col.addView(
            buildLabeledSlider("Horizonte", -15f, 15f, 0f, editorState.crop.horizonDeg, 0.25f,
                { String.format(Locale.US, "%+.1f°", it) }
            ) { v ->
                editorState = editorState.copy(crop = editorState.crop.copy(horizonDeg = v))
                schedulePreviewRender()
            }
        )

        return col
    }

    private fun buildLabeledSlider(
        label: String,
        min: Float,
        max: Float,
        defaultVal: Float,
        currentVal: Float,
        step: Float,
        format: (Float) -> String,
        onChange: (Float) -> Unit
    ): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(2f), 0, dp(4f))
        }
        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val nameTxt = TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(theme.fg)
        }
        val valTxt = TextView(this).apply {
            text = format(currentVal)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            typeface = Typeface.create("monospace", Typeface.BOLD)
            setTextColor(theme.accent)
            setPadding(dp(8f), dp(2f), dp(2f), dp(2f))
        }
        val slider = LiquidGlassSlider(this, theme, min, max, defaultVal, step).apply {
            value = currentVal
            onChanged = { v ->
                valTxt.text = format(v)
                onChange(v)
            }
        }
        // Tap value to reset cleanly
        valTxt.setOnClickListener { slider.resetToDefault() }

        top.addView(nameTxt, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        top.addView(valTxt)
        box.addView(top)
        box.addView(slider, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(34f)))
        return box
    }

    private fun roundedOutline(radiusPx: Float): android.view.ViewOutlineProvider {
        return object : android.view.ViewOutlineProvider() {
            override fun getOutline(view: View, outline: android.graphics.Outline) {
                outline.setRoundRect(0, 0, view.width, view.height, radiusPx)
            }
        }
    }

    // =========================================================================
    // Real-Photo Thumbnail Generators (Automático & Filtros)
    // =========================================================================

    private fun generateAutoThumbnails() {
        val base = thumbBaseBitmap ?: return
        lifecycleScope.launch {
            val map = withContext(Dispatchers.Default) {
                val out = HashMap<String, Bitmap>()
                out["enhance"] = PhotoProcessingEngine.applyPipeline(
                    this@PhotoEditorActivity, base,
                    EditorState(auto = AutoState(enhanceEnabled = true, enhanceAmount = 60)),
                    applyCropStage = false
                )
                out["dynamic"] = PhotoProcessingEngine.applyPipeline(
                    this@PhotoEditorActivity, base,
                    EditorState(auto = AutoState(dynamicEnabled = true, dynamicAmount = 60)),
                    applyCropStage = false
                )
                out["sky"] = PhotoProcessingEngine.applyPipeline(
                    this@PhotoEditorActivity, base,
                    EditorState(sky = SkyState(enabled = true, preset = SkyPreset.VIVID, intensity = 68)),
                    applyCropStage = false
                )
                out
            }
            autoThumbCache.values.forEach { if (!it.isRecycled) it.recycle() }
            autoThumbCache.clear()
            autoThumbCache.putAll(map)
            if (activeTab == EditorTab.AUTO && autoSubPanel == AutoSubPanel.NONE) {
                rebuildActivePanel()
            }
        }
    }

    private fun generateFilterThumbnails() {
        val base = thumbBaseBitmap ?: return
        thumbJob?.cancel()
        thumbJob = lifecycleScope.launch {
            val map = withContext(Dispatchers.Default) {
                val out = HashMap<String, Bitmap>()
                for (preset in FilterPreset.entries) {
                    out[preset.name] = PhotoProcessingEngine.applyPipeline(
                        this@PhotoEditorActivity, base,
                        EditorState(filter = FilterState(preset = preset, intensity = 100)),
                        applyCropStage = false
                    )
                }
                for (lut in EditorStore.loadLuts(this@PhotoEditorActivity)) {
                    out[lut.id] = PhotoProcessingEngine.applyPipeline(
                        this@PhotoEditorActivity, base,
                        EditorState(filter = FilterState(customLutId = lut.id, intensity = 100)),
                        applyCropStage = false
                    )
                }
                out
            }
            filterThumbCache.values.forEach { if (!it.isRecycled) it.recycle() }
            filterThumbCache.clear()
            filterThumbCache.putAll(map)
            if (activeTab == EditorTab.FILTERS) {
                rebuildActivePanel()
            }
        }
    }

    // =========================================================================
    // LUTs (.cube) & Quick Recipes Dialogs
    // =========================================================================

    private fun importLutUri(uri: Uri) {
        showProgress("Importando LUT .cube...")
        lifecycleScope.launch {
            try {
                val entry = withContext(Dispatchers.Default) {
                    CubeLutEngine.importCubeLut(this@PhotoEditorActivity, uri)
                }
                editorState = editorState.copy(
                    filter = FilterState(preset = FilterPreset.ORIGINAL, customLutId = entry.id, intensity = 100)
                )
                selectedFilterCategory = FilterCategory.LUTS
                generateFilterThumbnails()
                schedulePreviewRender(immediate = true)
                rebuildActivePanel()
                Toast.makeText(this@PhotoEditorActivity, "LUT \"${entry.name}\" importado", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(
                    this@PhotoEditorActivity,
                    e.message ?: "Error al importar archivo .cube",
                    Toast.LENGTH_LONG
                ).show()
            } finally {
                hideProgress()
            }
        }
    }

    private fun showLutOptionsDialog(entry: LutEntry) {
        val options = arrayOf("Renombrar", "Eliminar")
        AlertDialog.Builder(this)
            .setTitle(entry.name)
            .setItems(options) { _, which ->
                if (which == 0) {
                    val input = EditText(this).apply { setText(entry.name) }
                    AlertDialog.Builder(this)
                        .setTitle("Renombrar LUT")
                        .setView(input)
                        .setPositiveButton("Guardar") { _, _ ->
                            EditorStore.renameLut(this, entry.id, input.text.toString())
                            rebuildActivePanel()
                        }
                        .setNegativeButton("Cancelar", null)
                        .show()
                } else {
                    CubeLutEngine.deleteLut(this, entry)
                    if (editorState.filter.customLutId == entry.id) {
                        editorState = editorState.copy(filter = FilterState())
                        schedulePreviewRender(immediate = true)
                    }
                    rebuildActivePanel()
                }
            }
            .show()
    }

    private fun showSaveRecipeDialog() {
        val input = EditText(this).apply {
            hint = "Ej. Atardecer cálido"
            setPadding(dp(18f), dp(12f), dp(18f), dp(12f))
        }
        AlertDialog.Builder(this)
            .setTitle("Guardar receta rápida")
            .setView(input)
            .setPositiveButton("Guardar") { _, _ ->
                val name = input.text.toString().trim().ifEmpty { "Receta ${System.currentTimeMillis() % 100}" }
                EditorStore.addRecipe(
                    this,
                    QuickRecipe(
                        id = "rec_${System.currentTimeMillis()}",
                        name = name,
                        stateJson = editorState.toRecipeJson()
                    )
                )
                rebuildActivePanel()
                Toast.makeText(this, "Receta \"$name\" guardada", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    // =========================================================================
    // Exact 1:1 Export: Guardar / Compartir / Añadir marca
    // =========================================================================

    private fun showSaveFormatDialog() {
        if (sourceUri == null || isExporting) return
        val options = arrayOf("JPEG 100% (Calidad original + EXIF)", "PNG sin pérdida (Resolución 1:1)")
        AlertDialog.Builder(this)
            .setTitle("Guardar en galería")
            .setItems(options) { _, which ->
                exportAndSave(asPng = which == 1)
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private suspend fun renderFullResolutionBitmap(onProg: (Int) -> Unit): Bitmap {
        val uri = sourceUri ?: throw IllegalStateException("No hay foto abierta")
        val fullBase = PhotoProcessingEngine.decodeUprightBitmap(
            resolver = contentResolver,
            uri = uri,
            orientation = exifSnapshot.orientation,
            maxLongEdge = 0 // 1:1 original resolution
        )
        return try {
            val edited = PhotoProcessingEngine.applyPipeline(
                context = this@PhotoEditorActivity,
                source = fullBase,
                state = editorState,
                applyCropStage = true,
                onProgress = onProg
            )
            if (edited !== fullBase && !fullBase.isRecycled) {
                fullBase.recycle()
            }
            edited
        } catch (e: Exception) {
            if (!fullBase.isRecycled) fullBase.recycle()
            throw e
        }
    }

    private fun exportAndSave(asPng: Boolean) {
        if (isExporting) return
        isExporting = true
        showProgress("Guardando en resolución 1:1...")

        lifecycleScope.launch {
            var fullBmp: Bitmap? = null
            var tempFile: File? = null
            try {
                val baseName = sourceFileName.substringBeforeLast('.').ifEmpty { "foto" }
                val ext = if (asPng) "png" else "jpg"
                val mime = if (asPng) "image/png" else "image/jpeg"
                val outName = "${baseName}_editada.$ext"

                val savedPath = withContext(Dispatchers.Default) {
                    fullBmp = renderFullResolutionBitmap { pct ->
                        runOnUiThread { progressText.text = "Procesando... $pct%" }
                    }
                    val bmp = fullBmp!!
                    val tmp = File(cacheDir, "editor_export_${System.currentTimeMillis()}.$ext")
                    tempFile = tmp
                    FileOutputStream(tmp).use { fos ->
                        bmp.compress(
                            if (asPng) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG,
                            100,
                            fos
                        )
                        fos.flush()
                    }
                    if (!asPng) {
                        exifSnapshot.applyToFile(tmp.absolutePath)
                    }
                    writeToMediaStore(tmp, outName, mime)
                    outName
                }

                Toast.makeText(
                    this@PhotoEditorActivity,
                    "Guardada en Pictures/Watermark ($savedPath)",
                    Toast.LENGTH_LONG
                ).show()
            } catch (e: Exception) {
                Toast.makeText(
                    this@PhotoEditorActivity,
                    "Error al guardar: ${e.message}",
                    Toast.LENGTH_LONG
                ).show()
            } finally {
                if (fullBmp != null && !fullBmp!!.isRecycled) fullBmp!!.recycle()
                tempFile?.delete()
                isExporting = false
                hideProgress()
            }
        }
    }

    private fun writeToMediaStore(srcFile: File, fileName: String, mimeType: String) {
        val resolver = contentResolver
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
                put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Watermark")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
            val uri = resolver.insert(collection, values)
                ?: throw IllegalStateException("No se pudo crear archivo en MediaStore")
            resolver.openOutputStream(uri)?.use { out ->
                srcFile.inputStream().use { inp -> inp.copyTo(out, 32768) }
            } ?: throw IllegalStateException("No se pudo escribir en MediaStore")
            values.clear()
            values.put(MediaStore.MediaColumns.IS_PENDING, 0)
            resolver.update(uri, values, null, null)
        } else {
            val dir = File(
                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                "Watermark"
            )
            if (!dir.exists()) dir.mkdirs()
            val dest = File(dir, fileName)
            srcFile.inputStream().use { inp ->
                FileOutputStream(dest).use { out -> inp.copyTo(out, 32768) }
            }
            android.media.MediaScannerConnection.scanFile(
                this, arrayOf(dest.absolutePath), arrayOf(mimeType), null
            )
        }
    }

    private fun exportAndShare() {
        if (sourceUri == null || isExporting) return
        isExporting = true
        showProgress("Preparando para compartir...")

        lifecycleScope.launch {
            var fullBmp: Bitmap? = null
            try {
                val baseName = sourceFileName.substringBeforeLast('.').ifEmpty { "foto" }
                val shareFile = withContext(Dispatchers.Default) {
                    fullBmp = renderFullResolutionBitmap { pct ->
                        runOnUiThread { progressText.text = "Procesando... $pct%" }
                    }
                    val bmp = fullBmp!!
                    val out = File(cacheDir, "${baseName}_editada.jpg")
                    FileOutputStream(out).use { fos ->
                        bmp.compress(Bitmap.CompressFormat.JPEG, 100, fos)
                        fos.flush()
                    }
                    exifSnapshot.applyToFile(out.absolutePath)
                    out
                }

                val contentUri = FileProvider.getUriForFile(
                    this@PhotoEditorActivity,
                    "$packageName.fileprovider",
                    shareFile
                )
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "image/jpeg"
                    putExtra(Intent.EXTRA_STREAM, contentUri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(Intent.createChooser(shareIntent, "Compartir foto editada"))
            } catch (e: Exception) {
                Toast.makeText(
                    this@PhotoEditorActivity,
                    "Error al compartir: ${e.message}",
                    Toast.LENGTH_LONG
                ).show()
            } finally {
                if (fullBmp != null && !fullBmp!!.isRecycled) fullBmp!!.recycle()
                isExporting = false
                hideProgress()
            }
        }
    }

    /**
     * Hands the full-resolution edited ARGB_8888 Bitmap and original EXIF snapshot
     * directly in memory to the existing Watermark screen (zero double-save / zero recompression).
     */
    private fun exportToWatermark() {
        if (sourceUri == null || isExporting) return
        isExporting = true
        showProgress("Enviando a Watermark...")

        lifecycleScope.launch {
            try {
                val fullBmp = withContext(Dispatchers.Default) {
                    renderFullResolutionBitmap { pct ->
                        runOnUiThread { progressText.text = "Procesando... $pct%" }
                    }
                }
                val baseName = sourceFileName.substringBeforeLast('.').ifEmpty { "foto" }
                EditorWatermarkHandoff.put(
                    bitmap = fullBmp,
                    exif = exifSnapshot,
                    fileName = "${baseName}_editada.png"
                )
                val data = Intent().apply {
                    putExtra(EXTRA_SEND_TO_WATERMARK, true)
                }
                setResult(Activity.RESULT_OK, data)
                finish()
            } catch (e: Exception) {
                Toast.makeText(
                    this@PhotoEditorActivity,
                    "Error al preparar marca de agua: ${e.message}",
                    Toast.LENGTH_LONG
                ).show()
            } finally {
                isExporting = false
                hideProgress()
            }
        }
    }

    private fun showProgress(msg: String) {
        progressText.text = msg
        progressOverlay.visibility = View.VISIBLE
    }

    private fun hideProgress() {
        progressOverlay.visibility = View.GONE
    }
}
