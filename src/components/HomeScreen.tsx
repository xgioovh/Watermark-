import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Clapperboard, Image as ImageIcon, Settings, SlidersHorizontal } from 'lucide-react';
import huaweiXmageImg from '../assets/images/showcase_huawei_xmage_1797708897361.jpg';
import iphoneLiquidImg from '../assets/images/showcase_iphone_liquid_1797708898821.jpg';
import oppoHasselbladImg from '../assets/images/showcase_oppo_hasselblad_1797708898583.jpg';
import vivoZeissImg from '../assets/images/showcase_vivo_zeiss_1797708897656.jpg';
import xiaomiLeicaImg from '../assets/images/showcase_xiaomi_leica_1797708898813.jpg';
import {
  DynamicPalette,
  LogoConfig,
  MediaKind,
  PresetLogoId,
  WatermarkData,
  WatermarkStyleConfig,
} from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { UIStrings } from '../utils/i18n';
import { getProcessedPresetLogo, loadImageElement, PRESET_LOGOS } from '../utils/logoTools';
import { pickMediaFromNativeGallery } from '../utils/nativeGallery';
import { DEFAULT_PALETTE, extractPaletteFromCanvas } from '../utils/palette';
import { getStyleLabel, renderWatermark } from '../utils/renderer';

interface HomeScreenProps {
  t: UIStrings;
  onOpenSettings: () => void;
  onSelectFile: (file: File, requestedMode: MediaKind) => void;
  onPaletteChange: (palette: DynamicPalette) => void;
  isLoadingFile: boolean;
  errorMsg: string | null;
}

interface ShowcaseSlide {
  id: string;
  src: string;
  brandBadge: string;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  data: WatermarkData;
}

const BASE_LOGO: LogoConfig = {
  sourceType: 'preset',
  presetId: 'leica_red',
  customPngDataUrl: null,
  customPngOriginalDataUrl: null,
  removeBackground: false,
  bgTolerance: 32,
  monochromeCustomPng: false,
  color: '#FFFFFF',
  stampText: '',
  showStampText: false,
  stampFont: 'inherit',
  showDivider: true,
  stampWeight: 'medium',
  size: 1.0,
  opacity: 1.0,
  position: 'auto',
};

const BASE_STYLE: WatermarkStyleConfig = {
  styleId: 'liquid_glass',
  labBarTone: 'white',
  showBottomScrim: true,
  motionWatermarkEndOnly: false,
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

const BASE_DATA: WatermarkData = {
  make: '',
  showMake: false,
  model: '',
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
  showTag: false,
  phrase: 'Live Moment',
  showPhrase: true,
  dateTimeRaw: '2026:08:28 18:14:00',
  dateFormat: 'yyyy.mm.dd_hm',
  showDate: false,
  location: '',
  showLocation: false,
  gpsCoords: '',
  showGps: false,
  embedEditedExif: false,
};

const SHOWCASE_SLIDES: ShowcaseSlide[] = [
  {
    id: 'huawei_xmage',
    src: huaweiXmageImg,
    brandBadge: 'XMAGE',
    style: {
      ...BASE_STYLE,
      styleId: 'liquid_glass',
      watermarkColor: '#FFFFFF',
      watermarkBgColor: '#FFFFFF',
      glassBlur: 3,
      glassRefraction: 0.65,
      glassOpacity: 0.08,
      glassRadius: 100,
      watermarkScale: 0.96,
    },
    logo: {
      ...BASE_LOGO,
      presetId: 'xmage' as PresetLogoId,
      size: 1.08,
    },
    data: {
      ...BASE_DATA,
      model: 'HUAWEI Pura 90s Pro Max',
      focalLength: '50mm',
      aperture: 'f/1.4',
      shutterSpeed: '1/1250s',
      iso: '50',
      location: 'Costa Amalfitana',
      showLocation: true,
      dateTimeRaw: '2026:08:28 18:14:00',
      showDate: true,
    },
  },
  {
    id: 'vivo_zeiss',
    src: vivoZeissImg,
    brandBadge: 'ZEISS',
    style: {
      ...BASE_STYLE,
      styleId: 'minimal_bar',
      watermarkColor: '#17191C',
      watermarkBgColor: '#FFFFFF',
    },
    logo: {
      ...BASE_LOGO,
      presetId: 'zeiss' as PresetLogoId,
      size: 1.0,
    },
    data: {
      ...BASE_DATA,
      model: 'vivo X300 Ultra',
      focalLength: '85mm',
      aperture: 'f/2.67',
      shutterSpeed: '1/755s',
      iso: '125',
      showDate: false,
      showLocation: false,
    },
  },
  {
    id: 'xiaomi_leica',
    src: xiaomiLeicaImg,
    brandBadge: 'Leica',
    style: {
      ...BASE_STYLE,
      styleId: 'classic_center',
      watermarkColor: '#FFFFFF',
      showBottomScrim: true,
      watermarkScale: 1.0,
    },
    logo: {
      ...BASE_LOGO,
      presetId: 'leica_red' as PresetLogoId,
      size: 1.02,
    },
    data: {
      ...BASE_DATA,
      model: 'Xiaomi 17 Ultra',
      focalLength: '35mm',
      aperture: 'f/1.6',
      shutterSpeed: '1/120s',
      iso: '400',
      location: 'Praga',
      showLocation: true,
      dateTimeRaw: '2026:11:04 19:42:00',
      showDate: true,
    },
  },
  {
    id: 'oppo_hasselblad',
    src: oppoHasselbladImg,
    brandBadge: 'Hasselblad',
    style: {
      ...BASE_STYLE,
      styleId: 'lab_bar',
      watermarkColor: '#FFFFFF',
      watermarkBgColor: '#11141B',
    },
    logo: {
      ...BASE_LOGO,
      presetId: 'hasselblad' as PresetLogoId,
      size: 1.05,
    },
    data: {
      ...BASE_DATA,
      model: 'OPPO Find X9 Ultra',
      focalLength: '23mm',
      aperture: 'f/1.8',
      shutterSpeed: '1/640s',
      iso: '64',
      location: 'Dolomitas',
      showLocation: true,
      showDate: false,
    },
  },
  {
    id: 'iphone_passepartout',
    src: iphoneLiquidImg,
    brandBadge: 'Apple',
    style: {
      ...BASE_STYLE,
      styleId: 'passepartout',
      watermarkColor: '#FFFFFF',
      useAutoBgColor: false,
      watermarkScale: 0.96,
    },
    logo: {
      ...BASE_LOGO,
      presetId: 'apple' as PresetLogoId,
      monochromeCustomPng: true,
      color: '#FFFFFF',
      size: 0.96,
    },
    data: {
      ...BASE_DATA,
      model: 'iPhone 17 Pro Max',
      focalLength: '24mm',
      aperture: 'f/1.78',
      shutterSpeed: '1/320s',
      iso: '100',
      location: 'Bahía Azul',
      showLocation: true,
      showDate: false,
    },
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  t,
  onOpenSettings,
  onSelectFile,
  onPaletteChange,
  isLoadingFile,
  errorMsg,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const touchStartXRef = useRef<number | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [renderedUrls, setRenderedUrls] = useState<Record<string, string>>({});
  const [palettesById, setPalettesById] = useState<Record<string, DynamicPalette>>({});
  const [showEditorComingSoon, setShowEditorComingSoon] = useState(false);

  const busy = isLoadingFile || isPicking;
  const visibleError = pickError || errorMsg;
  const activeSlide = SHOWCASE_SLIDES[activeIdx];
  const activeImgUrl = renderedUrls[activeSlide.id] || activeSlide.src;

  // Render each flagship showcase image with the real watermark engine once offline
  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];

    const renderSlide = async (slide: ShowcaseSlide) => {
      try {
        const photoImg = await loadImageElement(slide.src);
        if (cancelled) return;

        const maxW = 920;
        const scale = Math.min(1, maxW / Math.max(photoImg.naturalWidth || 1, 1));
        const sw = Math.max(10, Math.round(photoImg.naturalWidth * scale));
        const sh = Math.max(10, Math.round(photoImg.naturalHeight * scale));

        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = sw;
        srcCanvas.height = sh;
        const sctx = srcCanvas.getContext('2d');
        if (!sctx) return;
        sctx.drawImage(photoImg, 0, 0, sw, sh);

        let logoImg: HTMLImageElement | null = null;
        const preset = PRESET_LOGOS.find((p) => p.id === slide.logo.presetId);
        if (preset) {
          try {
            const res = await getProcessedPresetLogo(preset);
            logoImg = res.img;
          } catch {
            logoImg = null;
          }
        }
        if (cancelled) return;

        const outCanvas = document.createElement('canvas');
        const palette = extractPaletteFromCanvas(srcCanvas) || DEFAULT_PALETTE;
        if (!cancelled) {
          setPalettesById((prev) => ({ ...prev, [slide.id]: palette }));
        }
        renderWatermark({
          sourceCanvas: srcCanvas,
          targetCanvas: outCanvas,
          data: slide.data,
          style: slide.style,
          logo: slide.logo,
          palette,
          customLogoImg: logoImg,
          maxDimension: 920,
        });

        await new Promise<void>((resolve) => {
          outCanvas.toBlob(
            (blob) => {
              if (!cancelled && blob) {
                const url = URL.createObjectURL(blob);
                createdUrls.push(url);
                setRenderedUrls((prev) => ({ ...prev, [slide.id]: url }));
              }
              resolve();
            },
            'image/jpeg',
            0.9
          );
        });
      } catch {
        // Fallback smoothly to raw showcase photo if rendering fails
      }
    };

    (async () => {
      // Render first visible slide right away for instant Liquid Glass showcase
      await renderSlide(SHOWCASE_SLIDES[0]);
      // Render remaining slides sequentially to keep frame rate silky smooth
      for (let i = 1; i < SHOWCASE_SLIDES.length; i++) {
        if (cancelled) break;
        await renderSlide(SHOWCASE_SLIDES[i]);
      }
    })();

    return () => {
      cancelled = true;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Sync Material You + Liquid Glass palette whenever the displayed showcase photo changes
  useEffect(() => {
    const p = palettesById[activeSlide.id];
    if (p) {
      onPaletteChange(p);
    }
  }, [activeSlide.id, palettesById, onPaletteChange]);

  // Auto-cycle flagship watermarked gallery
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, mode: MediaKind) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      setPickError(null);
      triggerHaptic(12);
      onSelectFile(file, mode);
    }
  };

  const handleOpenPicker = async (mode: MediaKind) => {
    if (busy) return;
    setPickError(null);
    triggerHaptic(8);
    if (Capacitor.isNativePlatform()) {
      setIsPicking(true);
      try {
        const picked = await pickMediaFromNativeGallery(mode);
        if (picked) {
          onSelectFile(picked, mode);
        }
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('NO_GALLERY_APP')) {
          setPickError(t.noGalleryApp);
        } else {
          setPickError(t.openFileError);
        }
        return;
      } finally {
        setIsPicking(false);
      }
    }
    if (mode === 'video') videoInputRef.current?.click();
    else photoInputRef.current?.click();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null) return;
    const endX = e.changedTouches[0]?.clientX ?? startX;
    const dx = endX - startX;
    if (Math.abs(dx) < 36) return;
    triggerHaptic(6);
    setActiveIdx((prev) =>
      dx < 0
        ? (prev + 1) % SHOWCASE_SLIDES.length
        : (prev - 1 + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length
    );
  };

  return (
    <div className="min-h-screen flex flex-col ios-ambient-bg text-[var(--wm-fg)] select-none relative overflow-x-clip">
      {/* Soft floating optical orbs shifting dynamically to each photo's Material You palette */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <div className="ios-orb ios-orb-1 absolute -top-24 -left-16 w-84 h-84 rounded-full blur-[98px]" />
        <div
          className="ios-orb ios-orb-2 absolute top-1/4 -right-24 w-88 h-88 rounded-full blur-[110px]"
          style={{ animationDelay: '-4s' }}
        />
        <div
          className="ios-orb ios-orb-3 absolute -bottom-24 left-1/3 w-84 h-84 rounded-full blur-[98px]"
          style={{ animationDelay: '-8s' }}
        />
      </div>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'photo')}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'video')}
      />

      {/* Minimalist Professional Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 pt-6 pb-2 flex items-center justify-center lg:justify-start">
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/app_icon.jpg"
            alt=""
            aria-hidden="true"
            className="w-7 h-7 rounded-[9px] object-cover shadow-sm border border-black/10 dark:border-white/15 shrink-0"
          />
          <span className="text-[16px] font-semibold tracking-tight text-[var(--wm-fg)] whitespace-nowrap shrink-0">
            Watermark
          </span>
        </div>
      </header>

      {/* Centerpiece: Live Watermarked Flagship Gallery + Liquid Glass Picker */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-6 pb-10 pt-2 flex flex-col lg:grid lg:grid-cols-12 items-center justify-center gap-8 lg:gap-12">
        {/* Flagship Watermarked Photography Showcase */}
        <div className="w-full max-w-[440px] lg:max-w-none lg:col-span-7 flex flex-col items-center gap-3.5">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onClick={() => {
              triggerHaptic(6);
              setActiveIdx((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
            }}
            role="button"
            tabIndex={0}
            aria-label={activeSlide.data.model}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveIdx((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
              }
            }}
            className="w-full rounded-[32px] ios-glass p-2.5 sm:p-3 relative overflow-hidden cursor-pointer active:scale-[0.99] transition-transform"
          >
            {/* Delicate diagonal glass sheen */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.14] via-transparent to-white/[0.04]" />

            <div className="w-full relative rounded-[22px] overflow-hidden bg-black/10 dark:bg-black/35 flex items-center justify-center min-h-[220px] sm:min-h-[290px]">
              <img
                key={activeSlide.id}
                src={activeImgUrl}
                alt={`${activeSlide.data.model} ${activeSlide.brandBadge}`}
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[52vh] lg:max-h-[62vh] object-contain block wm-silhouette-enter"
              />
            </div>
          </div>

          {/* Quiet Unboxed Caption */}
          <div className="flex items-center justify-center gap-2 text-xs text-[var(--wm-fg-muted)] text-center px-2">
            <span className="font-medium text-[var(--wm-fg)]">{activeSlide.data.model}</span>
            <span aria-hidden="true">·</span>
            <span>{activeSlide.brandBadge}</span>
            <span aria-hidden="true">·</span>
            <span>{getStyleLabel(activeSlide.style.styleId)}</span>
          </div>

          {/* Interactive Slide Indicators */}
          <div className="flex items-center gap-2" role="tablist" aria-label="Showcase">
            {SHOWCASE_SLIDES.map((slide, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={slide.data.model}
                  onClick={() => {
                    triggerHaptic(5);
                    setActiveIdx(idx);
                  }}
                  className="py-2 px-0.5 cursor-pointer flex items-center"
                >
                  <span
                    className={`h-1 rounded-full transition-all duration-300 block ${
                      active ? 'w-6' : 'w-1.5 bg-black/20 dark:bg-white/25 hover:bg-black/40 dark:hover:bg-white/45'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--wm-accent)',
                            boxShadow: '0 0 12px var(--wm-accent)',
                          }
                        : undefined
                    }
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Liquid Glass Action Controls */}
        <div className="w-full max-w-[380px] lg:max-w-none lg:col-span-5 flex flex-col gap-4">
          <div className="hidden lg:flex flex-col gap-2 mb-2">
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--wm-fg)] text-balance">
              {t.heroTitle}
            </h1>
            <p className="text-sm text-[var(--wm-fg-muted)] leading-relaxed">
              {t.heroSubtitle}
            </p>
          </div>

          {visibleError && (
            <div
              role="alert"
              className="px-4 py-3 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-700 dark:text-red-200 text-xs text-center backdrop-blur-2xl"
            >
              {visibleError}
            </div>
          )}

          {busy && (
            <div className="px-4 py-3 rounded-2xl ios-glass text-xs text-[var(--wm-fg)] flex items-center justify-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>{t.openingFile}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleOpenPicker('photo')}
              className="min-h-[66px] rounded-[26px] ios-glass-btn-primary active:scale-[0.98] transition-all flex items-center justify-center gap-3 px-6 cursor-pointer disabled:opacity-60"
            >
              <ImageIcon className="w-5 h-5 stroke-[2]" />
              <span className="text-[15px] font-semibold tracking-tight">{t.photo}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleOpenPicker('video')}
              className="min-h-[60px] rounded-[26px] ios-glass hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-3 px-6 text-[var(--wm-fg)] cursor-pointer disabled:opacity-60"
            >
              <Clapperboard className="w-5 h-5 stroke-[1.7] text-[var(--wm-fg-muted)]" />
              <span className="text-[15px] font-medium tracking-tight">{t.video}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setShowEditorComingSoon(true);
              }}
              className="min-h-[56px] rounded-[24px] ios-glass hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 px-6 text-[var(--wm-fg)] cursor-pointer"
            >
              <SlidersHorizontal className="w-[18px] h-[18px] stroke-[1.75] text-[var(--wm-fg-muted)]" />
              <span className="text-[14.5px] font-medium tracking-tight">{t.photoEditor}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onOpenSettings();
              }}
              className="min-h-[50px] rounded-[22px] ios-glass-pill hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 px-5 mt-0.5 text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] cursor-pointer"
            >
              <Settings className="w-[17px] h-[17px] stroke-[1.75]" />
              <span className="text-[14px] font-medium tracking-tight">{t.settings}</span>
            </button>
          </div>
        </div>
      </main>

      {showEditorComingSoon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/35 dark:bg-black/60 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-editor-coming-soon-title"
          onClick={() => setShowEditorComingSoon(false)}
        >
          <div
            className="w-full max-w-[320px] rounded-[30px] ios-glass-strong p-6 flex flex-col items-center text-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl ios-glass-pill flex items-center justify-center text-[var(--wm-accent)]">
              <SlidersHorizontal className="w-5 h-5 stroke-[1.8]" />
            </div>
            <div className="flex flex-col gap-1">
              <h2
                id="photo-editor-coming-soon-title"
                className="text-[16px] font-semibold tracking-tight text-[var(--wm-fg)]"
              >
                {t.photoEditor}
              </h2>
              <p className="text-[20px] font-bold tracking-tight text-[var(--wm-fg)]">
                {t.comingSoon}
              </p>
              <p className="text-xs text-[var(--wm-fg-muted)] leading-relaxed mt-0.5">
                {t.comingSoonDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setShowEditorComingSoon(false);
              }}
              className="mt-2 w-full min-h-[44px] rounded-full ios-glass-btn-primary text-sm font-semibold active:scale-[0.98] transition-transform cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
