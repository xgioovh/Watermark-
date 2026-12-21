import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ArrowLeft, LogOut } from 'lucide-react';
import { DatosTab } from './components/DatosTab';
import { EstilosTab } from './components/EstilosTab';
import { ExportOutputMode, ExportSheet } from './components/ExportSheet';
import { HomeScreen } from './components/HomeScreen';
import { InAppGalleryHandle, InAppGalleryModal } from './components/InAppGalleryModal';
import { LogoTab } from './components/LogoTab';
import { buildBlurredBackdropDataUrl, PhotoBackdrop } from './components/PhotoBackdrop';
import { PhotoEditorHandle, PhotoEditorScreen } from './components/PhotoEditorScreen';
import { PreviewCanvas } from './components/PreviewCanvas';
import { SettingsSheet } from './components/SettingsSheet';
import {
  DynamicPalette,
  EquipmentProfile,
  ExportQuality,
  LoadedMedia,
  LogoConfig,
  MediaKind,
  WatermarkData,
  WatermarkStyleConfig,
} from './types/watermark';
import { resolveMarketingDeviceName } from './utils/deviceModels';
import { decodeImageWithOrientation, parseJpegExif } from './utils/exif';
import { triggerHaptic } from './utils/haptics';
import { LanguageSetting, resolveLanguage } from './utils/i18n';
import {
  getProcessedPresetLogo,
  loadImageElement,
  PRESET_LOGOS,
  processCustomPngLogo,
} from './utils/logoTools';
import { parseMotionPhoto } from './utils/motionPhoto';
import {
  EditedPhotoHandoff,
  GalleryItem,
  getNativeDeviceName,
  openNativePhotoEditor,
  saveExportToNativeGallery,
} from './utils/nativeGallery';
import {
  applyDynamicPaletteToRoot,
  DEFAULT_PALETTE,
  extractPaletteFromCanvas,
} from './utils/palette';
import {
  loadEquipmentProfiles,
  loadLanguagePreference,
  loadSavedDeviceName,
  loadThemePreference,
  saveEquipmentProfiles,
  saveLanguagePreference,
  saveSavedDeviceName,
  saveThemePreference,
} from './utils/storage';
import {
  captureVideoFrameAt,
  exportMotionPhoto,
  exportWatermarkedImage,
  exportWatermarkedVideo,
  probeVideoFile,
} from './utils/videoProcessor';

type EditorTab = 'estilos' | 'datos' | 'logo';

interface WebEditorMedia {
  canvas: HTMLCanvasElement;
  fileName: string;
  backdropUrl: string | null;
  originalExifSegment: Uint8Array | null;
  originalExifData: Partial<WatermarkData>;
}

const INITIAL_STYLE: WatermarkStyleConfig = {
  styleId: 'liquid_glass',
  labBarTone: 'white',
  showBottomScrim: true,
  motionWatermarkEndOnly: true,
  watermarkScale: 1.0,
  textScale: 1.0,
  watermarkOpacity: 1.0,
  watermarkColor: '#FFFFFF',
  watermarkBgColor: '#FFFFFF',
  useAutoBgColor: false,
  fontFamily: 'modern_sans',
  accentColor: '#E53935',
  glassBlur: 3,
  glassRefraction: 0.65,
  glassOpacity: 0.08,
  glassRadius: 100,
};

const INITIAL_LOGO: LogoConfig = {
  sourceType: 'preset',
  presetId: 'leica_red',
  customPngDataUrl: null,
  customPngOriginalDataUrl: null,
  removeBackground: false,
  bgTolerance: 32,
  monochromeCustomPng: false,
  color: '#E53935',
  stampText: 'LEICA',
  showStampText: false,
  stampFont: 'inherit',
  showDivider: true,
  stampWeight: 'medium',
  size: 1.0,
  opacity: 1.0,
  position: 'auto',
};

function makeDefaultData(): WatermarkData {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const nowStr = `${now.getFullYear()}:${pad(now.getMonth() + 1)}:${pad(now.getDate())} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  return {
    make: '',
    showMake: true,
    model: 'Mi Dispositivo',
    showModel: true,
    focalLength: '',
    showFocal: true,
    aperture: '',
    showAperture: true,
    shutterSpeed: '',
    showShutter: true,
    iso: '',
    showIso: true,
    tag: '',
    showTag: true,
    phrase: 'Live Moment',
    showPhrase: true,
    dateTimeRaw: nowStr,
    dateFormat: 'yyyy.mm.dd_hms',
    showDate: true,
    location: '',
    showLocation: false,
    gpsCoords: '',
    showGps: false, // Privacy: OFF by default
    embedEditedExif: false,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Error leyendo archivo para exportar'));
    reader.readAsDataURL(blob);
  });
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [language, setLanguage] = useState<LanguageSetting>(() => loadLanguagePreference());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryMode, setGalleryMode] = useState<MediaKind>('photo');
  const [galleryTarget, setGalleryTarget] = useState<'watermark' | 'editor'>('watermark');
  const [webEditorMedia, setWebEditorMedia] = useState<WebEditorMedia | null>(null);
  const galleryRef = useRef<InAppGalleryHandle>(null);
  const webEditorRef = useRef<PhotoEditorHandle>(null);
  const webEditorInputRef = useRef<HTMLInputElement>(null);
  const fallbackWebPickerRef = useRef<((mode: MediaKind) => void) | null>(null);

  const { code: langCode, dir: textDir, t } = resolveLanguage(language);

  const [palette, setPalette] = useState<DynamicPalette>(DEFAULT_PALETTE);
  const [media, setMedia] = useState<LoadedMedia | null>(null);
  const [backdropUrl, setBackdropUrl] = useState<string | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<EditorTab>('estilos');
  const [style, setStyle] = useState<WatermarkStyleConfig>(INITIAL_STYLE);
  const [logo, setLogo] = useState<LogoConfig>(INITIAL_LOGO);
  const [data, setData] = useState<WatermarkData>(() => {
    const savedName = loadSavedDeviceName();
    const base = makeDefaultData();
    return savedName !== null ? { ...base, model: savedName } : base;
  });
  const [customLogoImg, setCustomLogoImg] = useState<HTMLImageElement | null>(null);

  const savedDeviceNameRef = useRef<string | null>(loadSavedDeviceName());
  const nativeDeviceNameRef = useRef<string | null>(null);

  const [profiles, setProfiles] = useState<EquipmentProfile[]>(() => loadEquipmentProfiles());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Export state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportAction, setExportAction] = useState<'save' | 'share'>('save');
  const [exportQuality, setExportQuality] = useState<ExportQuality>('original');
  const [exportMode, setExportMode] = useState<ExportOutputMode>('photo_jpeg');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportResult, setExportResult] = useState<{
    typeLabel: string;
    resolution: string;
    sizeLabel: string;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Block accidental long-press copy / context menu outside text inputs
  useEffect(() => {
    const preventNonInputContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
    };
    document.addEventListener('contextmenu', preventNonInputContextMenu);
    return () => document.removeEventListener('contextmenu', preventNonInputContextMenu);
  }, []);

  // Load real Android device name (resolved to marketing name) when user hasn't saved a custom name yet
  useEffect(() => {
    if (savedDeviceNameRef.current !== null) return;
    let cancelled = false;
    (async () => {
      const rawDevName = await getNativeDeviceName();
      if (cancelled || !rawDevName) return;
      const friendlyName = resolveMarketingDeviceName('', rawDevName) || rawDevName;
      nativeDeviceNameRef.current = friendlyName;
      if (savedDeviceNameRef.current === null) {
        setData((prev) => ({ ...prev, model: friendlyName, make: '' }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply detected/chosen language & reading direction (including RTL support)
  useEffect(() => {
    document.documentElement.lang = langCode;
    document.documentElement.dir = textDir;
  }, [langCode, textDir]);

  // Sync dynamic Material You + Liquid Glass CSS variables + Light/Dark theme
  useEffect(() => {
    applyDynamicPaletteToRoot(palette, theme);
  }, [palette, theme]);

  const handleChangeTheme = (next: 'light' | 'dark') => {
    setTheme(next);
    saveThemePreference(next);
  };

  const handleChangeLanguage = (next: LanguageSetting) => {
    setLanguage(next);
    saveLanguagePreference(next);
  };

  // Auto-hide toast
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Load active logo image (either processed preset brand logo or custom uploaded PNG)
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        if (logo.sourceType === 'custom_png' && logo.customPngOriginalDataUrl) {
          const processed = await processCustomPngLogo(
            logo.customPngOriginalDataUrl,
            logo.removeBackground,
            logo.bgTolerance
          );
          if (cancelled) return;
          const img = await loadImageElement(processed);
          if (cancelled) return;
          setCustomLogoImg(img);
          setLogo((prev) =>
            prev.customPngDataUrl === processed
              ? prev
              : { ...prev, customPngDataUrl: processed }
          );
        } else {
          const preset =
            PRESET_LOGOS.find((p) => p.id === logo.presetId) || PRESET_LOGOS[0];
          const res = await getProcessedPresetLogo(preset);
          if (cancelled) return;
          setCustomLogoImg(res.img);
        }
      } catch {
        // Ignore broken logo decode
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    logo.sourceType,
    logo.presetId,
    logo.customPngOriginalDataUrl,
    logo.removeBackground,
    logo.bgTolerance,
  ]);

  const cleanupMediaUrls = useCallback((m: LoadedMedia | null) => {
    if (m?.videoUrl) {
      URL.revokeObjectURL(m.videoUrl);
    }
  }, []);

  const loadEditedHandoffIntoWatermark = useCallback(
    async (handoff: EditedPhotoHandoff) => {
      const { file, exif } = handoff;
      const parseRational = (raw?: string): number | null => {
        if (!raw) return null;
        if (raw.includes('/')) {
          const [n, d] = raw.split('/').map(Number);
          return d && Number.isFinite(n / d) ? n / d : null;
        }
        const v = Number(raw);
        return Number.isFinite(v) ? v : null;
      };

      const focalNum = parseRational(exif.focal35mm) ?? parseRational(exif.focalLength);
      const fNum = parseRational(exif.fNumber);
      const expNum = parseRational(exif.exposureTime);

      const mappedExif: Partial<WatermarkData> = {
        make: exif.make || undefined,
        model: exif.model || undefined,
        focalLength: focalNum ? `${Math.round(focalNum)}mm` : undefined,
        aperture: fNum ? `f/${fNum % 1 === 0 ? fNum.toFixed(0) : fNum.toFixed(1)}` : undefined,
        shutterSpeed: expNum
          ? expNum >= 1
            ? `${expNum.toFixed(1)}s`
            : `1/${Math.max(1, Math.round(1 / expNum))}s`
          : undefined,
        iso: exif.iso ? `ISO ${exif.iso.replace(/[^0-9]/g, '')}` : undefined,
        dateTimeRaw: exif.dateTimeOriginal || exif.dateTime || undefined,
      };

      setIsLoadingFile(true);
      setLoadError(null);

      try {
        const coverCanvas = await decodeImageWithOrientation(file, 1);
        const extracted = extractPaletteFromCanvas(coverCanvas);
        setPalette(extracted);
        setBackdropUrl(buildBlurredBackdropDataUrl(coverCanvas));

        const exifMarketingName = resolveMarketingDeviceName(
          mappedExif.make,
          mappedExif.model
        );
        const resolvedDeviceName =
          savedDeviceNameRef.current !== null
            ? savedDeviceNameRef.current
            : exifMarketingName || nativeDeviceNameRef.current || 'Mi Dispositivo';

        const baseData: WatermarkData = {
          ...makeDefaultData(),
          ...Object.fromEntries(
            Object.entries(mappedExif).filter(([, v]) => v !== undefined)
          ),
          model: resolvedDeviceName,
          make: '',
          showGps: false,
        };

        const loaded: LoadedMedia = {
          kind: 'photo',
          fileName: file.name,
          fileSize: file.size,
          mimeType: 'image/png',
          width: coverCanvas.width,
          height: coverCanvas.height,
          coverCanvas,
          originalExifSegment: null,
          originalExifData: mappedExif,
          videoBlob: null,
          videoUrl: null,
          durationSec: 0,
          fpsEstimate: 30,
          hasAudio: false,
          presentationTimestampUs: 0,
          trimStartSec: 0,
          trimEndSec: 0,
          coverTimeSec: 0,
          keepAudio: false,
        };

        cleanupMediaUrls(media);
        setWebEditorMedia(null);
        setMedia(loaded);
        setExportMode('photo_png');
        setExportQuality('original');
        setData(baseData);
        setActiveTab('estilos');
        setToastMsg('Foto editada lista para añadir marca');
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : 'No se pudo cargar la foto editada.'
        );
      } finally {
        setIsLoadingFile(false);
      }
    },
    [cleanupMediaUrls, media]
  );

  const openWebEditorFromFile = useCallback(async (file: File) => {
    setIsLoadingFile(true);
    setLoadError(null);
    try {
      const buf = await file.arrayBuffer();
      const isJpeg =
        file.type === 'image/jpeg' ||
        /\.jpe?g$/i.test(file.name) ||
        (new Uint8Array(buf)[0] === 0xff && new Uint8Array(buf)[1] === 0xd8);

      const exifRes = isJpeg
        ? parseJpegExif(buf)
        : { data: {}, orientation: 1, rawExifSegment: null };

      const canvas = await decodeImageWithOrientation(file, exifRes.orientation);
      const extracted = extractPaletteFromCanvas(canvas);
      const blurUrl = buildBlurredBackdropDataUrl(canvas);
      setPalette(extracted);
      setWebEditorMedia({
        canvas,
        fileName: file.name,
        backdropUrl: blurUrl,
        originalExifSegment: exifRes.rawExifSegment,
        originalExifData: exifRes.data,
      });
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'No se pudo abrir la foto en el editor.'
      );
    } finally {
      setIsLoadingFile(false);
    }
  }, []);

  const handleOpenPhotoEditor = useCallback(() => {
    setLoadError(null);
    if (Capacitor.isNativePlatform()) {
      setGalleryMode('photo');
      setGalleryTarget('editor');
      setGalleryOpen(true);
      return;
    }
    webEditorInputRef.current?.click();
  }, []);

  const handleSelectNativeItemForEditor = useCallback(
    async (item: GalleryItem) => {
      try {
        const handoff = await openNativePhotoEditor(item.id, item.name);
        if (!handoff) return;
        await loadEditedHandoffIntoWatermark(handoff);
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : 'No se pudo abrir el editor de fotos.'
        );
      }
    },
    [loadEditedHandoffIntoWatermark]
  );

  const handleSendWebEditorToWatermark = useCallback(
    (editedCanvas: HTMLCanvasElement, fileName: string) => {
      const origin = webEditorMedia;
      const extracted = extractPaletteFromCanvas(editedCanvas);
      setPalette(extracted);
      setBackdropUrl(buildBlurredBackdropDataUrl(editedCanvas));

      const exifData = origin?.originalExifData ?? {};
      const exifMarketingName = resolveMarketingDeviceName(exifData.make, exifData.model);
      const resolvedDeviceName =
        savedDeviceNameRef.current !== null
          ? savedDeviceNameRef.current
          : exifMarketingName || nativeDeviceNameRef.current || 'Mi Dispositivo';

      const baseData: WatermarkData = {
        ...makeDefaultData(),
        ...exifData,
        model: resolvedDeviceName,
        make: '',
        showGps: false,
      };

      const loaded: LoadedMedia = {
        kind: 'photo',
        fileName,
        fileSize: 0,
        mimeType: 'image/png',
        width: editedCanvas.width,
        height: editedCanvas.height,
        coverCanvas: editedCanvas,
        originalExifSegment: origin?.originalExifSegment ?? null,
        originalExifData: exifData,
        videoBlob: null,
        videoUrl: null,
        durationSec: 0,
        fpsEstimate: 30,
        hasAudio: false,
        presentationTimestampUs: 0,
        trimStartSec: 0,
        trimEndSec: 0,
        coverTimeSec: 0,
        keepAudio: false,
      };

      cleanupMediaUrls(media);
      setWebEditorMedia(null);
      setMedia(loaded);
      setExportMode('photo_png');
      setExportQuality('original');
      setData(baseData);
      setActiveTab('estilos');
      setToastMsg('Foto editada lista para añadir marca');
    },
    [cleanupMediaUrls, media, webEditorMedia]
  );

  const handleCloseEditor = useCallback(() => {
    triggerHaptic(8);
    cleanupMediaUrls(media);
    setMedia(null);
    setBackdropUrl(null);
    setPalette(DEFAULT_PALETTE);
    setLoadError(null);
  }, [cleanupMediaUrls, media]);

  // Step-by-step back unwinding for Android back gesture / 3-button back / browser back
  const handleBackStepRef = useRef<() => boolean>(() => false);
  handleBackStepRef.current = () => {
    if (exitConfirmOpen) {
      triggerHaptic(5);
      setExitConfirmOpen(false);
      return true;
    }
    if (exportOpen) {
      triggerHaptic(6);
      if (isExporting) {
        abortRef.current?.abort();
      }
      setExportOpen(false);
      return true;
    }
    if (settingsOpen) {
      triggerHaptic(6);
      setSettingsOpen(false);
      return true;
    }
    if (galleryOpen && galleryRef.current?.handleBack()) {
      return true;
    }
    if (webEditorMedia && webEditorRef.current?.handleBack()) {
      return true;
    }
    if (media) {
      if (activeTab === 'logo') {
        triggerHaptic(6);
        setActiveTab('datos');
        return true;
      }
      if (activeTab === 'datos') {
        triggerHaptic(6);
        setActiveTab('estilos');
        return true;
      }
      handleCloseEditor();
      return true;
    }
    // On HomeScreen: ask before exiting the app
    triggerHaptic(8);
    setExitConfirmOpen(true);
    return true;
  };

  useEffect(() => {
    const win = window as Window & { __wmHandleBack?: () => boolean };
    win.__wmHandleBack = () => handleBackStepRef.current();

    // Gentle browser history guard so back gestures in mobile web preview also step back smoothly
    const isNative = Capacitor.isNativePlatform();
    if (!isNative && typeof window.history?.pushState === 'function') {
      try {
        window.history.pushState({ wmGuard: true }, '');
      } catch {
        // Ignore restricted history environments
      }
    }
    const onPopState = () => {
      const handled = handleBackStepRef.current();
      if (handled && !isNative && typeof window.history?.pushState === 'function') {
        try {
          window.history.pushState({ wmGuard: true }, '');
        } catch {
          // Ignore
        }
      }
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      delete win.__wmHandleBack;
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const handleConfirmExit = useCallback(() => {
    triggerHaptic(10);
    setExitConfirmOpen(false);
    const bridge = (window as Window & { AppBridge?: { exitApp?: () => void } }).AppBridge;
    if (bridge?.exitApp) {
      bridge.exitApp();
    }
  }, []);

  const handleSelectFile = async (file: File, requestedMode: MediaKind) => {
    setIsLoadingFile(true);
    setLoadError(null);

    try {
      const isVideoFile =
        requestedMode === 'video' || file.type.startsWith('video/');

      if (isVideoFile) {
        const videoUrl = URL.createObjectURL(file);
        const probe = await probeVideoFile(videoUrl, file.lastModified);
        const extracted = extractPaletteFromCanvas(probe.coverCanvas);
        setPalette(extracted);
        setBackdropUrl(buildBlurredBackdropDataUrl(probe.coverCanvas));

        const defaultEnd = Math.min(probe.durationSec, 4.0);
        const coverSec = Math.min(defaultEnd, Math.max(0, 0.25));

        const resolvedDeviceName =
          savedDeviceNameRef.current !== null
            ? savedDeviceNameRef.current
            : nativeDeviceNameRef.current || 'Mi Dispositivo';

        const baseData: WatermarkData = {
          ...makeDefaultData(),
          dateTimeRaw: probe.dateTimeRaw,
          model: resolvedDeviceName,
          make: '',
        };

        const loaded: LoadedMedia = {
          kind: 'video',
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || 'video/mp4',
          width: probe.width,
          height: probe.height,
          coverCanvas: probe.coverCanvas,
          originalExifSegment: null,
          originalExifData: { dateTimeRaw: probe.dateTimeRaw },
          videoBlob: file,
          videoUrl,
          durationSec: probe.durationSec,
          fpsEstimate: 30,
          hasAudio: probe.hasAudio,
          presentationTimestampUs: Math.round(coverSec * 1_000_000),
          trimStartSec: 0,
          trimEndSec: defaultEnd,
          coverTimeSec: coverSec,
          keepAudio: probe.hasAudio,
        };

        cleanupMediaUrls(media);
        setMedia(loaded);
        setExportMode('motion_photo');
        setExportQuality('original');
        setData(baseData);
      } else {
        // Photo or Motion Photo
        const buf = await file.arrayBuffer();
        const isJpeg =
          file.type === 'image/jpeg' ||
          /\.jpe?g$/i.test(file.name) ||
          (new Uint8Array(buf)[0] === 0xff && new Uint8Array(buf)[1] === 0xd8);

        const exifRes = isJpeg
          ? parseJpegExif(buf)
          : { data: {}, orientation: 1, rawExifSegment: null };

        const motionRes = isJpeg
          ? parseMotionPhoto(buf)
          : {
              isMotionPhoto: false,
              presentationTimestampUs: 0,
              videoBytes: null,
              videoMime: 'video/mp4',
              coverJpegBytes: new Uint8Array(buf),
            };

        if (motionRes.isMotionPhoto) {
          setToastMsg(t.motionDetected);
        }

        const coverBlob = new Blob([motionRes.coverJpegBytes.buffer as ArrayBuffer], {
          type: file.type || 'image/jpeg',
        });
        const coverCanvas = await decodeImageWithOrientation(
          coverBlob,
          exifRes.orientation
        );

        const extracted = extractPaletteFromCanvas(coverCanvas);
        setPalette(extracted);
        setBackdropUrl(buildBlurredBackdropDataUrl(coverCanvas));

        let videoUrl: string | null = null;
        let videoBlob: Blob | null = null;
        let durationSec = 0;
        let hasAudio = false;
        let coverSec = 0;

        if (motionRes.isMotionPhoto && motionRes.videoBytes) {
          videoBlob = new Blob([motionRes.videoBytes.buffer as ArrayBuffer], {
            type: motionRes.videoMime || 'video/mp4',
          });
          videoUrl = URL.createObjectURL(videoBlob);
          try {
            const vProbe = await probeVideoFile(
              videoUrl,
              file.lastModified,
              motionRes.presentationTimestampUs / 1_000_000
            );
            durationSec = vProbe.durationSec;
            hasAudio = vProbe.hasAudio;
            coverSec = Math.min(
              durationSec,
              Math.max(0, motionRes.presentationTimestampUs / 1_000_000)
            );
          } catch {
            durationSec = 2.0;
          }
        }

        const exifMarketingName = resolveMarketingDeviceName(
          exifRes.data.make,
          exifRes.data.model
        );
        const resolvedDeviceName =
          savedDeviceNameRef.current !== null
            ? savedDeviceNameRef.current
            : exifMarketingName || nativeDeviceNameRef.current || 'Mi Dispositivo';

        const baseData: WatermarkData = {
          ...makeDefaultData(),
          ...exifRes.data,
          model: resolvedDeviceName,
          make: '',
          showGps: false, // always OFF by default for privacy
        };

        const kind: MediaKind =
          motionRes.isMotionPhoto && videoUrl ? 'motion_photo' : 'photo';

        const loaded: LoadedMedia = {
          kind,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || 'image/jpeg',
          width: coverCanvas.width,
          height: coverCanvas.height,
          coverCanvas,
          originalExifSegment: exifRes.rawExifSegment,
          originalExifData: exifRes.data,
          videoBlob,
          videoUrl,
          durationSec,
          fpsEstimate: 30,
          hasAudio,
          presentationTimestampUs: motionRes.presentationTimestampUs,
          trimStartSec: 0,
          trimEndSec: durationSec,
          coverTimeSec: coverSec,
          keepAudio: hasAudio,
        };

        cleanupMediaUrls(media);
        setMedia(loaded);
        setExportMode(kind === 'motion_photo' ? 'motion_photo' : 'photo_jpeg');
        setExportQuality('original');
        setData(baseData);
        if (kind === 'motion_photo') {
          setStyle((prev) => ({ ...prev, motionWatermarkEndOnly: true }));
        }
      }
      setActiveTab('estilos');
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudo abrir el archivo seleccionado.'
      );
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleUploadCustomPng = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setLogo((prev) => ({
        ...prev,
        sourceType: 'custom_png',
        customPngOriginalDataUrl: result,
        customPngDataUrl: result,
        position: prev.position === 'hidden' ? 'left_of_model' : prev.position,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleRestoreOriginals = () => {
    if (!media) return;
    const exifMarketingName = resolveMarketingDeviceName(
      media.originalExifData.make,
      media.originalExifData.model
    );
    const resolvedDeviceName =
      exifMarketingName ||
      nativeDeviceNameRef.current ||
      savedDeviceNameRef.current ||
      'Mi Dispositivo';
    savedDeviceNameRef.current = null;
    saveSavedDeviceName(resolvedDeviceName);
    setData((prev) => ({
      ...makeDefaultData(),
      ...media.originalExifData,
      model: resolvedDeviceName,
      make: '',
      dateFormat: prev.dateFormat,
      showGps: false,
    }));
    setToastMsg(t.restoredToast);
  };

  const handleSelectCoverTime = async (timeSec: number) => {
    if (!media || !media.videoUrl) return;
    setMedia((prev) => (prev ? { ...prev, coverTimeSec: timeSec } : null));
    try {
      const newCover = await captureVideoFrameAt(media.videoUrl, timeSec);
      const newPalette = extractPaletteFromCanvas(newCover);
      setPalette(newPalette);
      setBackdropUrl(buildBlurredBackdropDataUrl(newCover));
      setMedia((prev) =>
        prev
          ? {
              ...prev,
              coverCanvas: newCover,
              coverTimeSec: timeSec,
              presentationTimestampUs: Math.round(
                (timeSec - prev.trimStartSec) * 1_000_000
              ),
            }
          : null
      );
    } catch {
      // Ignore rapid scrub failure
    }
  };

  const handleChangeLogoSize = useCallback((size: number) => {
    setLogo((prev) => ({ ...prev, size }));
  }, []);

  const handleUpdateTrim = useCallback((start: number, end: number) => {
    setMedia((prev) =>
      prev
        ? {
            ...prev,
            trimStartSec: start,
            trimEndSec: end,
            coverTimeSec: Math.min(end, Math.max(start, prev.coverTimeSec)),
          }
        : null
    );
  }, []);

  const handleToggleAudio = useCallback(() => {
    setMedia((prev) =>
      prev ? { ...prev, keepAudio: !prev.keepAudio } : null
    );
  }, []);

  const handleToggleGps = useCallback(() => {
    setData((prev) => ({ ...prev, showGps: !prev.showGps }));
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const openExportSheet = (action: 'save' | 'share') => {
    triggerHaptic(8);
    setExportAction(action);
    setExportResult(null);
    setExportError(null);
    setExportProgress(0);
    setExportOpen(true);
  };

  const runExport = async () => {
    if (!media) return;
    setIsExporting(true);
    setExportError(null);
    setExportProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let outBlob: Blob;
      let outName: string;
      let typeLabel: string;
      let outW: number;
      let outH: number;

      const baseName = media.fileName.replace(/\.[^.]+$/, '') || 'watermark';

      if (exportMode === 'motion_photo' && media.videoUrl) {
        const res = await exportMotionPhoto({
          coverCanvas: media.coverCanvas,
          videoUrl: media.videoUrl,
          trimStartSec: media.trimStartSec,
          trimEndSec: media.trimEndSec,
          coverTimeSec: media.coverTimeSec,
          keepAudio: media.keepAudio,
          data,
          style,
          logo,
          palette,
          customLogoImg,
          quality: exportQuality,
          originalExifSegment: media.originalExifSegment,
          onProgress: setExportProgress,
          signal: controller.signal,
        });
        outBlob = res.blob;
        outW = res.width;
        outH = res.height;
        outName = `${baseName}_motion.jpg`;
        typeLabel = 'Foto en movimiento (JPEG + MP4)';
      } else if (exportMode === 'video_clip' && media.videoUrl) {
        const res = await exportWatermarkedVideo({
          videoUrl: media.videoUrl,
          trimStartSec: media.trimStartSec,
          trimEndSec: media.trimEndSec,
          keepAudio: media.keepAudio,
          data,
          style,
          logo,
          palette,
          customLogoImg,
          quality: exportQuality,
          onProgress: setExportProgress,
          signal: controller.signal,
        });
        outBlob = res.blob;
        outW = res.width;
        outH = res.height;
        outName = `${baseName}_watermark.${res.ext}`;
        typeLabel = `Video (${res.ext.toUpperCase()})`;
      } else {
        const isPng = exportMode === 'photo_png';
        const res = await exportWatermarkedImage({
          coverCanvas: media.coverCanvas,
          data,
          style,
          logo,
          palette,
          customLogoImg,
          quality: exportQuality,
          format: isPng ? 'image/png' : 'image/jpeg',
          originalExifSegment: media.originalExifSegment,
        });
        outBlob = res.blob;
        outW = res.width;
        outH = res.height;
        outName = `${baseName}_watermark.${isPng ? 'png' : 'jpg'}`;
        typeLabel = isPng ? 'Imagen PNG' : 'Imagen JPEG';
      }

      const fileObj = new File([outBlob], outName, { type: outBlob.type });

      if (Capacitor.isNativePlatform()) {
        const base64Data = await blobToBase64Data(outBlob);
        if (exportAction === 'share') {
          await Filesystem.writeFile({
            path: outName,
            data: base64Data,
            directory: Directory.Cache,
            recursive: true,
          });
          const uriRes = await Filesystem.getUri({
            path: outName,
            directory: Directory.Cache,
          });
          await Share.share({
            title: outName,
            files: [uriRes.uri],
          });
        } else {
          try {
            const tempCacheName = `export_${Date.now()}_${outName}`;
            await Filesystem.writeFile({
              path: tempCacheName,
              data: base64Data,
              directory: Directory.Cache,
              recursive: true,
            });
            const uriRes = await Filesystem.getUri({
              path: tempCacheName,
              directory: Directory.Cache,
            });
            const album = await saveExportToNativeGallery(
              uriRes.uri,
              outName,
              outBlob.type || 'image/jpeg'
            );
            await Filesystem.deleteFile({
              path: tempCacheName,
              directory: Directory.Cache,
            }).catch(() => {});
            typeLabel = `${typeLabel} · Guardado en Galería (${album || 'Pictures/Watermark'})`;
          } catch {
            try {
              await Filesystem.requestPermissions();
              await Filesystem.writeFile({
                path: `Watermark/${outName}`,
                data: base64Data,
                directory: Directory.Documents,
                recursive: true,
              });
              typeLabel = `${typeLabel} · Guardado en Documentos/Watermark`;
            } catch {
              await Filesystem.writeFile({
                path: outName,
                data: base64Data,
                directory: Directory.Cache,
                recursive: true,
              });
              const uriRes = await Filesystem.getUri({
                path: outName,
                directory: Directory.Cache,
              });
              await Share.share({
                title: outName,
                files: [uriRes.uri],
              });
            }
          }
        }
      } else if (
        exportAction === 'share' &&
        typeof navigator !== 'undefined' &&
        navigator.canShare?.({ files: [fileObj] })
      ) {
        await navigator.share({
          files: [fileObj],
          title: outName,
        });
      } else {
        const dlUrl = URL.createObjectURL(outBlob);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = outName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
      }

      triggerHaptic(16);
      setExportResult({
        typeLabel,
        resolution: `${outW} × ${outH} px`,
        sizeLabel: formatBytes(outBlob.size),
      });
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') {
        setExportError('Exportación cancelada.');
      } else {
        setExportError(
          err instanceof Error ? err.message : 'Error al exportar el archivo.'
        );
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  if (!media) {
    return (
      <>
        <input
          ref={webEditorInputRef}
          type="file"
          accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) {
              triggerHaptic(10);
              void openWebEditorFromFile(file);
            }
          }}
        />
        {webEditorMedia ? (
          <PhotoEditorScreen
            ref={webEditorRef}
            sourceCanvas={webEditorMedia.canvas}
            fileName={webEditorMedia.fileName}
            backdropUrl={webEditorMedia.backdropUrl}
            onClose={() => {
              setWebEditorMedia(null);
              setPalette(DEFAULT_PALETTE);
            }}
            onPickAnotherPhoto={() => {
              if (Capacitor.isNativePlatform()) {
                setGalleryMode('photo');
                setGalleryTarget('editor');
                setGalleryOpen(true);
              } else {
                webEditorInputRef.current?.click();
              }
            }}
            onSendToWatermark={handleSendWebEditorToWatermark}
          />
        ) : (
          <HomeScreen
            t={t}
            onOpenSettings={handleOpenSettings}
            onSelectFile={handleSelectFile}
            onOpenGallery={(mode) => {
              setGalleryTarget('watermark');
              setGalleryMode(mode);
              setGalleryOpen(true);
            }}
            onOpenPhotoEditor={handleOpenPhotoEditor}
            onRegisterFallbackPicker={(fn) => {
              fallbackWebPickerRef.current = fn;
            }}
            isLoadingFile={isLoadingFile}
            errorMsg={loadError}
          />
        )}
        <InAppGalleryModal
          ref={galleryRef}
          open={galleryOpen}
          mode={galleryMode}
          langCode={langCode}
          onClose={() => setGalleryOpen(false)}
          onSelectFile={(file, mode) => {
            if (galleryTarget === 'editor') {
              void openWebEditorFromFile(file);
            } else {
              void handleSelectFile(file, mode);
            }
          }}
          onSelectNativeItem={
            galleryTarget === 'editor' ? handleSelectNativeItemForEditor : undefined
          }
          onFallbackWebPicker={(mode) => {
            if (galleryTarget === 'editor') {
              webEditorInputRef.current?.click();
            } else {
              fallbackWebPickerRef.current?.(mode);
            }
          }}
        />
        <SettingsSheet
          open={settingsOpen}
          theme={theme}
          language={language}
          t={t}
          onChangeTheme={handleChangeTheme}
          onChangeLanguage={handleChangeLanguage}
          onClose={() => setSettingsOpen(false)}
        />
        {exitConfirmOpen && (
          <ExitConfirmModal
            langCode={langCode}
            cancelLabel={t.cancel}
            onCancel={() => {
              triggerHaptic(5);
              setExitConfirmOpen(false);
            }}
            onConfirm={handleConfirmExit}
          />
        )}
        {toastMsg && <ToastBanner message={toastMsg} />}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col ios-ambient-bg text-[var(--wm-fg)] select-none relative overflow-x-clip">
      {/* Full-bleed heavily blurred photo atmosphere mirroring the loaded image */}
      <PhotoBackdrop src={backdropUrl} />

      {/* Liquid Glass Top Bar */}
      <header className="sticky top-0 z-30 wm-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleCloseEditor}
            aria-label={t.back}
            className="min-h-[40px] min-w-[40px] rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] active:scale-95 transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>

          <span className="text-[15px] font-semibold tracking-tight truncate text-[var(--wm-fg)]">
            Watermark
          </span>

          <div className="min-h-[40px] min-w-[40px]" aria-hidden="true" />
        </div>
      </header>

      {/* Main Editor Workspace */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-28 lg:pb-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Live Preview & Motion/Video Timeline */}
        <section className="lg:col-span-7 lg:sticky lg:top-20">
          <PreviewCanvas
            media={media}
            data={data}
            style={style}
            logo={logo}
            palette={palette}
            customLogoImg={customLogoImg}
            t={t}
            onUpdateTrim={handleUpdateTrim}
            onSelectCoverTime={handleSelectCoverTime}
            onToggleAudio={handleToggleAudio}
            onToggleGps={handleToggleGps}
          />
        </section>

        {/* Right: Liquid Glass Segmented Tabs + Controls + Desktop Actions */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          {/* 3-Tab Liquid Glass Segmented Pill */}
          <div className="p-1.5 rounded-full ios-glass grid grid-cols-3 gap-1">
            {(
              [
                { id: 'estilos', label: t.tabStyles },
                { id: 'datos', label: t.tabData },
                { id: 'logo', label: t.tabLogo },
              ] as { id: EditorTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-[38px] rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? 'ios-glass-active text-[var(--wm-fg)]'
                      : 'text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content inside frosted Liquid Glass card */}
          <div
            key={activeTab}
            className="min-h-[340px] rounded-[30px] ios-glass p-4 sm:p-5 wm-panel-enter"
          >
            {activeTab === 'estilos' && (
              <EstilosTab
                style={style}
                palette={palette}
                mediaKind={media.kind}
                logoSize={logo.size}
                t={t}
                onChange={setStyle}
                onChangeLogoSize={handleChangeLogoSize}
              />
            )}
            {activeTab === 'datos' && (
              <DatosTab
                data={data}
                isJpegSource={
                  media.kind === 'photo' || media.kind === 'motion_photo'
                }
                profiles={profiles}
                t={t}
                onChange={(next) => {
                  if (next.model !== data.model) {
                    savedDeviceNameRef.current = next.model;
                    saveSavedDeviceName(next.model);
                  }
                  setData(next);
                }}
                onRestoreOriginals={handleRestoreOriginals}
                onSaveProfile={(name) => {
                  const prof: EquipmentProfile = {
                    id: `prof_${Date.now()}`,
                    name,
                    make: data.make,
                    model: data.model,
                    focalLength: data.focalLength,
                    tag: data.tag,
                  };
                  const next = [prof, ...profiles];
                  setProfiles(next);
                  saveEquipmentProfiles(next);
                  setToastMsg(`Perfil "${name}" guardado`);
                }}
                onApplyProfile={(prof) => {
                  setData((prev) => ({
                    ...prev,
                    make: prof.make,
                    model: prof.model,
                    focalLength: prof.focalLength || prev.focalLength,
                    tag: prof.tag,
                  }));
                  setToastMsg(`Perfil "${prof.name}" aplicado`);
                }}
                onDeleteProfile={(id) => {
                  const next = profiles.filter((p) => p.id !== id);
                  setProfiles(next);
                  saveEquipmentProfiles(next);
                }}
              />
            )}
            {activeTab === 'logo' && (
              <LogoTab
                logo={logo}
                palette={palette}
                t={t}
                onChange={setLogo}
                onUploadCustomPng={handleUploadCustomPng}
              />
            )}
          </div>

          {/* Desktop Liquid Glass Action Buttons */}
          <div className="hidden lg:grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => openExportSheet('share')}
              className="min-h-[48px] rounded-full ios-glass text-sm font-medium text-[var(--wm-fg)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
            >
              {t.share}
            </button>
            <button
              type="button"
              onClick={() => openExportSheet('save')}
              className="min-h-[48px] rounded-full ios-glass-btn-primary text-sm font-semibold active:scale-[0.98] transition-all cursor-pointer"
            >
              {t.save}
            </button>
          </div>
        </section>
      </main>

      {/* Mobile Floating Liquid Glass Dock */}
      <div className="lg:hidden fixed bottom-3.5 left-4 right-4 z-30">
        <div className="max-w-md mx-auto p-1.5 rounded-full ios-glass-strong grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => openExportSheet('share')}
            className="min-h-[44px] rounded-full ios-glass-pill text-sm font-medium text-[var(--wm-fg)] flex items-center justify-center cursor-pointer active:scale-[0.97] transition-transform"
          >
            {t.share}
          </button>
          <button
            type="button"
            onClick={() => openExportSheet('save')}
            className="min-h-[44px] rounded-full ios-glass-btn-primary text-sm font-semibold flex items-center justify-center cursor-pointer active:scale-[0.97] transition-transform"
          >
            {t.save}
          </button>
        </div>
      </div>

      {/* Export Sheet */}
      <ExportSheet
        open={exportOpen}
        actionMode={exportAction}
        mediaKind={media.kind}
        quality={exportQuality}
        outputMode={exportMode}
        isExporting={isExporting}
        progressPct={exportProgress}
        resultInfo={exportResult}
        errorMsg={exportError}
        t={t}
        onChangeQuality={setExportQuality}
        onChangeOutputMode={setExportMode}
        onConfirm={runExport}
        onCancelProcess={() => abortRef.current?.abort()}
        onClose={() => setExportOpen(false)}
      />

      <SettingsSheet
        open={settingsOpen}
        theme={theme}
        language={language}
        t={t}
        onChangeTheme={handleChangeTheme}
        onChangeLanguage={handleChangeLanguage}
        onClose={() => setSettingsOpen(false)}
      />

      {toastMsg && <ToastBanner message={toastMsg} />}
    </div>
  );
}

const ToastBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full ios-glass-strong text-[var(--wm-fg)] text-xs font-semibold pointer-events-none whitespace-nowrap">
    {message}
  </div>
);

const EXIT_COPY: Record<string, { title: string; desc: string; exit: string }> = {
  es: {
    title: '¿Salir de Watermark?',
    desc: 'Puedes volver a abrirla en cualquier momento.',
    exit: 'Salir',
  },
  en: {
    title: 'Exit Watermark?',
    desc: 'You can open it again anytime.',
    exit: 'Exit',
  },
  pt: {
    title: 'Sair do Watermark?',
    desc: 'Você pode abrir novamente a qualquer momento.',
    exit: 'Sair',
  },
  fr: {
    title: 'Quitter Watermark ?',
    desc: 'Vous pourrez la rouvrir à tout moment.',
    exit: 'Quitter',
  },
  de: {
    title: 'Watermark beenden?',
    desc: 'Du kannst die App jederzeit wieder öffnen.',
    exit: 'Beenden',
  },
  it: {
    title: 'Uscire da Watermark?',
    desc: 'Puoi riaprirla in qualsiasi momento.',
    exit: 'Esci',
  },
};

const ExitConfirmModal: React.FC<{
  langCode: string;
  cancelLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ langCode, cancelLabel, onCancel, onConfirm }) => {
  const copy = EXIT_COPY[langCode] || EXIT_COPY.es;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/18 dark:bg-black/38 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-confirm-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[320px] rounded-[32px] ios-glass-strong p-6 flex flex-col items-center text-center gap-3 wm-sheet-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-12 rounded-2xl ios-glass-pill flex items-center justify-center text-[var(--wm-accent)]">
          <LogOut className="w-5 h-5 stroke-[1.8]" />
        </div>
        <div className="flex flex-col gap-1">
          <h2
            id="exit-confirm-title"
            className="text-[18px] font-semibold tracking-tight text-[var(--wm-fg)]"
          >
            {copy.title}
          </h2>
          <p className="text-xs text-[var(--wm-fg-muted)] leading-relaxed">
            {copy.desc}
          </p>
        </div>
        <div className="mt-2 w-full grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-full ios-glass-pill text-sm font-medium text-[var(--wm-fg)] active:scale-[0.98] transition-transform cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] rounded-full ios-glass-btn-primary text-sm font-semibold active:scale-[0.98] transition-transform cursor-pointer"
          >
            {copy.exit}
          </button>
        </div>
      </div>
    </div>
  );
};
