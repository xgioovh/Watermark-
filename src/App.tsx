import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  ArrowLeft,
  Bookmark,
  Download,
  Moon,
  Save,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react';
import { DatosTab } from './components/DatosTab';
import { EstilosTab, ToggleSwitch } from './components/EstilosTab';
import { ExportOutputMode, ExportSheet } from './components/ExportSheet';
import { HomeScreen } from './components/HomeScreen';
import { LogoTab } from './components/LogoTab';
import { PreviewCanvas } from './components/PreviewCanvas';
import {
  DynamicPalette,
  EquipmentProfile,
  ExportQuality,
  FavoritePreset,
  LoadedMedia,
  LogoConfig,
  MediaKind,
  SavedUserPreferences,
  WatermarkData,
  WatermarkStyleConfig,
} from './types/watermark';
import { decodeImageWithOrientation, parseJpegExif } from './utils/exif';
import { triggerHaptic } from './utils/haptics';
import {
  getProcessedPresetLogo,
  loadImageElement,
  PRESET_LOGOS,
  processCustomPngLogo,
} from './utils/logoTools';
import { parseMotionPhoto } from './utils/motionPhoto';
import { DEFAULT_PALETTE, extractPaletteFromCanvas } from './utils/palette';
import { buildModelLabel, getFontLabel, getStyleLabel } from './utils/renderer';
import {
  clearUserPreferences,
  loadEquipmentProfiles,
  loadFavorites,
  loadThemePreference,
  loadUserPreferences,
  saveEquipmentProfiles,
  saveFavorites,
  saveThemePreference,
  saveUserPreferences,
} from './utils/storage';
import {
  captureVideoFrameAt,
  exportMotionPhoto,
  exportWatermarkedImage,
  exportWatermarkedVideo,
  probeVideoFile,
} from './utils/videoProcessor';

type EditorTab = 'estilos' | 'datos' | 'logo';

const INITIAL_STYLE: WatermarkStyleConfig = {
  styleId: 'liquid_glass',
  labBarTone: 'white',
  showBottomScrim: true,
  motionWatermarkEndOnly: false,
  watermarkScale: 1.0,
  textScale: 1.0,
  watermarkOpacity: 1.0,
  watermarkColor: '#FFFFFF',
  fontFamily: 'modern_sans',
  accentColor: '#E53935',
  glassBlur: 7,
  glassRefraction: 0.78,
  glassOpacity: 0.14,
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
    model: 'Mi Cámara',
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
  const [palette, setPalette] = useState<DynamicPalette>(DEFAULT_PALETTE);
  const [media, setMedia] = useState<LoadedMedia | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [savedPrefs, setSavedPrefs] = useState<SavedUserPreferences | null>(() =>
    loadUserPreferences()
  );
  const [activeTab, setActiveTab] = useState<EditorTab>('estilos');
  const [style, setStyle] = useState<WatermarkStyleConfig>(() =>
    savedPrefs ? { ...INITIAL_STYLE, ...savedPrefs.style } : INITIAL_STYLE
  );
  const [logo, setLogo] = useState<LogoConfig>(() =>
    savedPrefs ? { ...INITIAL_LOGO, ...savedPrefs.logo } : INITIAL_LOGO
  );
  const [data, setData] = useState<WatermarkData>(() => {
    const def = makeDefaultData();
    if (!savedPrefs) return def;
    return {
      ...def,
      make: savedPrefs.deviceMake,
      model: savedPrefs.deviceModel || def.model,
      showMake: savedPrefs.showMake,
      showModel: savedPrefs.showModel,
    };
  });
  const [customLogoImg, setCustomLogoImg] = useState<HTMLImageElement | null>(null);

  const [favorites, setFavorites] = useState<FavoritePreset[]>(() => loadFavorites());
  const [activeFavoriteId, setActiveFavoriteId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<EquipmentProfile[]>(() => loadEquipmentProfiles());

  const [showSaveFavModal, setShowSaveFavModal] = useState(false);
  const [favNameInput, setFavNameInput] = useState('');
  const [showPrefsModal, setShowPrefsModal] = useState(false);
  const [overrideExifModel, setOverrideExifModel] = useState<boolean>(
    () => savedPrefs?.overrideExifModel ?? true
  );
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

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemePreference(theme);
  }, [theme]);

  // Sync dynamic Material You CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const accent = theme === 'dark' ? palette.darkAccent : palette.lightAccent;
    root.style.setProperty('--wm-accent', accent);
    root.style.setProperty('--wm-accent-soft', palette.softSurface);
    root.style.setProperty('--wm-accent-ink', theme === 'dark' ? '#111214' : '#FFFFFF');
  }, [palette, theme]);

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

  const handleCloseEditor = () => {
    triggerHaptic(8);
    cleanupMediaUrls(media);
    setMedia(null);
    setPalette(DEFAULT_PALETTE);
    setLoadError(null);
  };

  const applyFavoriteToCurrentState = useCallback(
    (fav: FavoritePreset, mergeOverData?: WatermarkData) => {
      setStyle({ ...INITIAL_STYLE, ...fav.style });
      setLogo({ ...INITIAL_LOGO, ...fav.logo });
      if (mergeOverData) {
        setData({
          ...mergeOverData,
          make: fav.dataSnapshot.make || mergeOverData.make,
          showMake: fav.dataSnapshot.showMake,
          model: fav.dataSnapshot.model || mergeOverData.model,
          showModel: fav.dataSnapshot.showModel,
          focalLength: fav.dataSnapshot.focalLength || mergeOverData.focalLength,
          showFocal: fav.dataSnapshot.showFocal,
          showAperture: fav.dataSnapshot.showAperture,
          showShutter: fav.dataSnapshot.showShutter,
          showIso: fav.dataSnapshot.showIso,
          tag: fav.dataSnapshot.tag,
          showTag: fav.dataSnapshot.showTag,
          phrase: fav.dataSnapshot.phrase,
          showPhrase: fav.dataSnapshot.showPhrase,
          dateFormat: fav.dataSnapshot.dateFormat,
          showDate: fav.dataSnapshot.showDate,
          showLocation: fav.dataSnapshot.showLocation,
          showGps: fav.dataSnapshot.showGps,
        });
      }
    },
    []
  );

  const mergeSavedPrefsIntoData = useCallback(
    (baseData: WatermarkData, prefs: SavedUserPreferences | null): WatermarkData => {
      if (!prefs) return baseData;
      return {
        ...baseData,
        make:
          prefs.overrideExifModel || (!baseData.make && !baseData.model)
            ? prefs.deviceMake
            : baseData.make,
        model:
          prefs.overrideExifModel || !baseData.model || baseData.model === 'Mi Cámara'
            ? prefs.deviceModel || baseData.model
            : baseData.model,
        showMake: prefs.showMake,
        showModel: prefs.showModel,
      };
    },
    []
  );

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

        const defaultEnd = Math.min(probe.durationSec, 4.0);
        const coverSec = Math.min(defaultEnd, Math.max(0, 0.25));

        const baseData: WatermarkData = {
          ...makeDefaultData(),
          dateTimeRaw: probe.dateTimeRaw,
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

        const activeFav = favorites.find((f) => f.id === activeFavoriteId);
        if (activeFav) {
          applyFavoriteToCurrentState(activeFav, baseData);
        } else {
          setData(mergeSavedPrefsIntoData(baseData, savedPrefs));
        }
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

        if (requestedMode === 'motion_photo' && !motionRes.isMotionPhoto) {
          setToastMsg('No se detectó video incrustado; abierto como foto fija.');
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

        const baseData: WatermarkData = {
          ...makeDefaultData(),
          ...exifRes.data,
          model: exifRes.data.model || exifRes.data.make ? exifRes.data.model || '' : 'Mi Cámara',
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

        const activeFav = favorites.find((f) => f.id === activeFavoriteId);
        if (activeFav) {
          applyFavoriteToCurrentState(activeFav, baseData);
        } else {
          setData(mergeSavedPrefsIntoData(baseData, savedPrefs));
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
    setData((prev) => ({
      ...makeDefaultData(),
      ...media.originalExifData,
      dateFormat: prev.dateFormat,
      showGps: false,
    }));
    setToastMsg('Metadatos originales restaurados');
  };

  const handleSelectCoverTime = async (timeSec: number) => {
    if (!media || !media.videoUrl) return;
    setMedia((prev) => (prev ? { ...prev, coverTimeSec: timeSec } : null));
    try {
      const newCover = await captureVideoFrameAt(media.videoUrl, timeSec);
      const newPalette = extractPaletteFromCanvas(newCover);
      setPalette(newPalette);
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

  const handleSaveFavorite = (name: string) => {
    const preset: FavoritePreset = {
      id: `fav_${Date.now()}`,
      name,
      createdAt: Date.now(),
      style: { ...style },
      logo: { ...logo },
      dataSnapshot: {
        make: data.make,
        showMake: data.showMake,
        model: data.model,
        showModel: data.showModel,
        focalLength: data.focalLength,
        showFocal: data.showFocal,
        showAperture: data.showAperture,
        showShutter: data.showShutter,
        showIso: data.showIso,
        tag: data.tag,
        showTag: data.showTag,
        phrase: data.phrase,
        showPhrase: data.showPhrase,
        dateFormat: data.dateFormat,
        showDate: data.showDate,
        showLocation: data.showLocation,
        showGps: data.showGps,
      },
    };
    const next = [preset, ...favorites];
    setFavorites(next);
    saveFavorites(next);
    setActiveFavoriteId(preset.id);
    setShowSaveFavModal(false);
    setFavNameInput('');
    triggerHaptic(12);
    setToastMsg(`Favorito "${name}" guardado`);
  };

  const handleSaveUserPreferences = () => {
    const prefs: SavedUserPreferences = {
      savedAt: Date.now(),
      deviceMake: data.make,
      deviceModel: data.model,
      showMake: data.showMake,
      showModel: data.showModel,
      overrideExifModel,
      style: { ...style },
      logo: { ...logo },
    };
    const ok = saveUserPreferences(prefs);
    if (ok) {
      setSavedPrefs(prefs);
      setShowPrefsModal(false);
      triggerHaptic(12);
      setToastMsg('Preferencias guardadas (dispositivo, logo, fuente y color)');
    } else {
      setToastMsg('No se pudieron guardar las preferencias');
    }
  };

  const handleClearUserPreferences = () => {
    clearUserPreferences();
    setSavedPrefs(null);
    setShowPrefsModal(false);
    triggerHaptic(8);
    setToastMsg('Preferencias predeterminadas restablecidas');
  };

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
        <HomeScreen
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onSelectFile={handleSelectFile}
          favorites={favorites}
          activeFavoriteId={activeFavoriteId}
          onApplyFavorite={(fav) => {
            setActiveFavoriteId(fav.id);
            applyFavoriteToCurrentState(fav);
            setToastMsg(`Favorito "${fav.name}" seleccionado para tu próxima foto`);
          }}
          onRenameFavorite={(id, name) => {
            const next = favorites.map((f) => (f.id === id ? { ...f, name } : f));
            setFavorites(next);
            saveFavorites(next);
          }}
          onDeleteFavorite={(id) => {
            const next = favorites.filter((f) => f.id !== id);
            setFavorites(next);
            saveFavorites(next);
            if (activeFavoriteId === id) setActiveFavoriteId(null);
          }}
          savedPrefs={savedPrefs}
          onClearPrefs={handleClearUserPreferences}
          isLoadingFile={isLoadingFile}
          errorMsg={loadError}
        />
        {toastMsg && <ToastBanner message={toastMsg} />}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#111214] text-[#17191C] dark:text-[#F3F4F6] transition-colors duration-200">
      {/* Editor Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/85 dark:bg-[#111214]/85 liquid-surface border-b border-black/[0.06] dark:border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleCloseEditor}
            aria-label="Volver al inicio"
            className="min-h-[44px] min-w-[44px] -ml-2 rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold tracking-tight truncate">
              Watermark
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quality / Motion indicator chip */}
            <button
              type="button"
              onClick={() => openExportSheet('save')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-black/[0.1] dark:border-white/[0.14] bg-white/80 dark:bg-white/[0.06] cursor-pointer"
            >
              {media.kind === 'motion_photo' || media.kind === 'video' ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--wm-accent)' }} />
                  <span>{media.kind === 'motion_photo' ? 'Movimiento' : 'Video'}</span>
                </>
              ) : (
                <span>
                  {exportQuality === 'original'
                    ? 'Original'
                    : exportQuality === 'high'
                    ? 'Alta'
                    : 'Ligera'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setShowPrefsModal(true);
              }}
              aria-label="Guardar preferencias"
              title="Guardar preferencias"
              className="min-h-[42px] min-w-[42px] rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer relative"
            >
              <SlidersHorizontal className="w-4.5 h-4.5" />
              {savedPrefs && (
                <span
                  className="absolute top-2 right-2 w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--wm-accent)' }}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setShowSaveFavModal(true);
              }}
              aria-label="Guardar en favoritos"
              className="min-h-[42px] min-w-[42px] rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
            >
              <Bookmark className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Cambiar tema"
              className="min-h-[42px] min-w-[42px] rounded-full flex items-center justify-center hover:bg-black/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4.5 h-4.5 text-amber-300" />
              ) : (
                <Moon className="w-4.5 h-4.5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Editor Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24 lg:pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Live Preview & Motion/Video Timeline */}
        <section className="lg:col-span-7 lg:sticky lg:top-20">
          <PreviewCanvas
            media={media}
            data={data}
            style={style}
            logo={logo}
            palette={palette}
            customLogoImg={customLogoImg}
            onUpdateTrim={(start, end) =>
              setMedia((prev) =>
                prev
                  ? {
                      ...prev,
                      trimStartSec: start,
                      trimEndSec: end,
                      coverTimeSec: Math.min(end, Math.max(start, prev.coverTimeSec)),
                    }
                  : null
              )
            }
            onSelectCoverTime={handleSelectCoverTime}
            onToggleAudio={() =>
              setMedia((prev) =>
                prev ? { ...prev, keepAudio: !prev.keepAudio } : null
              )
            }
            onToggleGps={() =>
              setData((prev) => ({ ...prev, showGps: !prev.showGps }))
            }
          />
        </section>

        {/* Right: Segmented Pill Tabs + Controls + Desktop Actions */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          {/* 3-Tab Segmented Pill */}
          <div className="p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07] grid grid-cols-3 gap-1">
            {(
              [
                { id: 'estilos', label: 'Estilos' },
                { id: 'datos', label: 'Datos' },
                { id: 'logo', label: 'Logo' },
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
                  className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? 'shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--wm-accent-soft)',
                          color: 'var(--wm-accent)',
                        }
                      : undefined
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Quick Save Preferences Bar */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setShowPrefsModal(true);
            }}
            className="w-full min-h-[42px] px-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.07] dark:border-white/[0.09] flex items-center justify-between gap-2.5 text-xs font-semibold hover:border-black/20 dark:hover:border-white/25 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Save className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--wm-accent)' }} />
              <span className="truncate">Guardar preferencias predeterminadas</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                savedPrefs
                  ? ''
                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-neutral-500 dark:text-neutral-400'
              }`}
              style={
                savedPrefs
                  ? {
                      backgroundColor: 'var(--wm-accent-soft)',
                      color: 'var(--wm-accent)',
                    }
                  : undefined
              }
            >
              {savedPrefs ? 'Guardadas' : 'Configurar'}
            </span>
          </button>

          {/* Tab Panel Content */}
          <div className="min-h-[340px]">
            {activeTab === 'estilos' && (
              <EstilosTab
                style={style}
                palette={palette}
                mediaKind={media.kind}
                logoSize={logo.size}
                onChange={setStyle}
                onChangeLogoSize={(size) => setLogo((prev) => ({ ...prev, size }))}
              />
            )}
            {activeTab === 'datos' && (
              <DatosTab
                data={data}
                isJpegSource={
                  media.kind === 'photo' || media.kind === 'motion_photo'
                }
                profiles={profiles}
                onChange={setData}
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
                onChange={setLogo}
                onUploadCustomPng={handleUploadCustomPng}
              />
            )}
          </div>

          {/* Desktop Fixed Action Buttons */}
          <div className="hidden lg:grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => openExportSheet('save')}
              className="min-h-[48px] rounded-full border border-black/15 dark:border-white/15 bg-white/80 dark:bg-white/[0.05] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-black/[0.04] dark:hover:bg-white/[0.09] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Guardar</span>
            </button>
            <button
              type="button"
              onClick={() => openExportSheet('share')}
              className="min-h-[48px] rounded-full text-sm font-semibold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
              style={{
                backgroundColor: 'var(--wm-accent)',
                color: 'var(--wm-accent-ink)',
              }}
            >
              <Share2 className="w-4 h-4" />
              <span>Compartir</span>
            </button>
          </div>
        </section>
      </main>

      {/* Mobile Fixed Bottom Action Bar (Guardar & Compartir) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FAF9F6]/90 dark:bg-[#111214]/90 liquid-surface border-t border-black/[0.06] dark:border-white/[0.08] px-4 py-3">
        <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openExportSheet('save')}
            className="min-h-[46px] rounded-full border border-black/15 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Guardar</span>
          </button>
          <button
            type="button"
            onClick={() => openExportSheet('share')}
            className="min-h-[46px] rounded-full text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            style={{
              backgroundColor: 'var(--wm-accent)',
              color: 'var(--wm-accent-ink)',
            }}
          >
            <Share2 className="w-4 h-4" />
            <span>Compartir</span>
          </button>
        </div>
      </div>

      {/* Save Favorite Modal */}
      {showSaveFavModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowSaveFavModal(false)}
        >
          <form
            className="w-full max-w-sm rounded-3xl bg-[#FAF9F6] dark:bg-[#191B1F] border border-black/10 dark:border-white/10 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveFavorite(favNameInput.trim() || 'Mi estilo');
            }}
          >
            <h3 className="text-base font-bold mb-1">Guardar en Favoritos</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-3">
              Guarda el estilo, parámetros visibles y sello actual en tu dispositivo.
            </p>
            <input
              type="text"
              autoFocus
              value={favNameInput}
              onChange={(e) => setFavNameInput(e.target.value)}
              placeholder="Ej. Glass nocturno"
              className="w-full px-3.5 py-2.5 text-sm rounded-2xl bg-black/[0.05] dark:bg-white/[0.07] outline-none mb-4"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowSaveFavModal(false)}
                className="min-h-[42px] rounded-full border border-black/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-full text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--wm-accent)',
                  color: 'var(--wm-accent-ink)',
                }}
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Save Preferences Modal */}
      {showPrefsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowPrefsModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#FAF9F6] dark:bg-[#191B1F] border border-black/10 dark:border-white/10 p-5 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold">Guardar preferencias</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Se recordará el nombre del dispositivo, logo, tipo de letra y colores al volver a abrir la app o elegir otra foto.
              </p>
            </div>

            <div className="rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] p-3.5 flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-neutral-500 dark:text-neutral-400">Dispositivo</span>
                <span className="font-semibold truncate max-w-[190px]">
                  {buildModelLabel(data) || 'Sin nombre'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-neutral-500 dark:text-neutral-400">Estilo y fuente</span>
                <span className="font-semibold truncate">
                  {getStyleLabel(style.styleId)} · {getFontLabel(style.fontFamily)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-neutral-500 dark:text-neutral-400">Logo</span>
                <span className="font-semibold truncate max-w-[190px]">
                  {logo.position === 'hidden'
                    ? 'Oculto'
                    : logo.sourceType === 'text_only'
                    ? logo.stampText || 'Texto'
                    : logo.sourceType === 'custom_png'
                    ? 'PNG importado'
                    : PRESET_LOGOS.find((p) => p.id === logo.presetId)?.label || 'Logo'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-neutral-500 dark:text-neutral-400">Colores</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25"
                    style={{ backgroundColor: style.watermarkColor || '#FFFFFF' }}
                    title="Color de marca de agua"
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25"
                    style={{ backgroundColor: style.accentColor }}
                    title="Color de acento"
                  />
                  {logo.monochromeCustomPng && (
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25"
                      style={{ backgroundColor: logo.color }}
                      title="Color del logo"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <div className="text-xs font-medium">Usar siempre este dispositivo</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Mantiene tu nombre aunque la foto tenga EXIF
                </div>
              </div>
              <ToggleSwitch
                checked={overrideExifModel}
                onChange={(v) => setOverrideExifModel(v)}
                ariaLabel="Usar siempre este nombre de dispositivo sobre el EXIF"
              />
            </div>

            <div className="flex items-center gap-2">
              {savedPrefs && (
                <button
                  type="button"
                  onClick={handleClearUserPreferences}
                  className="min-h-[42px] px-3.5 rounded-full border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-semibold cursor-pointer"
                >
                  Restablecer
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPrefsModal(false)}
                className="flex-1 min-h-[42px] rounded-full border border-black/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveUserPreferences}
                className="flex-1 min-h-[42px] rounded-full text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--wm-accent)',
                  color: 'var(--wm-accent-ink)',
                }}
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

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
        onChangeQuality={setExportQuality}
        onChangeOutputMode={setExportMode}
        onConfirm={runExport}
        onCancelProcess={() => abortRef.current?.abort()}
        onClose={() => setExportOpen(false)}
      />

      {toastMsg && <ToastBanner message={toastMsg} />}
    </div>
  );
}

const ToastBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-neutral-900/90 dark:bg-white/95 text-white dark:text-neutral-900 text-xs font-semibold shadow-lg backdrop-blur-md pointer-events-none">
    {message}
  </div>
);
