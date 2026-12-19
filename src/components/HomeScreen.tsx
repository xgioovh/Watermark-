import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Clapperboard, Image as ImageIcon, Settings, SlidersHorizontal } from 'lucide-react';
import { MediaKind, WatermarkStyleId } from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { UIStrings } from '../utils/i18n';
import { pickMediaFromNativeGallery } from '../utils/nativeGallery';

interface HomeScreenProps {
  t: UIStrings;
  onOpenSettings: () => void;
  onSelectFile: (file: File, requestedMode: MediaKind) => void;
  isLoadingFile: boolean;
  errorMsg: string | null;
}

const SILHOUETTE_SEQUENCE: { id: WatermarkStyleId; labelKey: keyof UIStrings }[] = [
  { id: 'liquid_glass', labelKey: 'styleGlass' },
  { id: 'inline_pro', labelKey: 'styleInline' },
  { id: 'lab_bar', labelKey: 'styleBar' },
  { id: 'minimal_bar', labelKey: 'styleMinimal' },
  { id: 'classic_center', labelKey: 'styleClassic' },
  { id: 'compact_corner', labelKey: 'styleCorner' },
  { id: 'passepartout', labelKey: 'styleFrame' },
  { id: 'live_moment', labelKey: 'styleLive' },
];

export const HomeScreen: React.FC<HomeScreenProps> = React.memo(({
  t,
  onOpenSettings,
  onSelectFile,
  isLoadingFile,
  errorMsg,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const [showEditorComingSoon, setShowEditorComingSoon] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [cycleTick, setCycleTick] = useState(0);

  const busy = isLoadingFile || isPicking;
  const visibleError = pickError || errorMsg;
  const currentSilhouette = SILHOUETTE_SEQUENCE[activeIdx];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SILHOUETTE_SEQUENCE.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [cycleTick]);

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

  return (
    <div className="min-h-screen flex flex-col items-center justify-center ios-ambient-bg text-[var(--wm-fg)] select-none relative overflow-hidden px-5 py-10">
      {/* Subtle luminous Liquid Glass ambient light orbs */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden contain-strict"
        aria-hidden="true"
      >
        <div className="ios-orb ios-orb-1 absolute -top-24 -left-16 w-80 h-80 rounded-full blur-[60px] opacity-80" />
        <div
          className="ios-orb ios-orb-2 absolute top-1/3 -right-24 w-84 h-84 rounded-full blur-[64px] opacity-75"
          style={{ animationDelay: '-6s' }}
        />
        <div
          className="ios-orb ios-orb-3 absolute -bottom-24 left-1/4 w-80 h-80 rounded-full blur-[60px] opacity-70"
          style={{ animationDelay: '-12s' }}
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

      {/* Minimalist Centered Showcase Silhouettes + Liquid Glass Action Dock */}
      <main className="relative z-10 w-full max-w-[360px] flex flex-col items-center gap-5 wm-sheet-enter">
        {/* Compact Minimal Animated Watermark Silhouette Preview */}
        <div className="w-full flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(5);
              setActiveIdx((prev) => (prev + 1) % SILHOUETTE_SEQUENCE.length);
              setCycleTick((n) => n + 1);
            }}
            aria-label={String(t[currentSilhouette.labelKey])}
            className="w-full h-[108px] rounded-[28px] ios-glass px-5 py-4 flex items-center justify-center cursor-pointer active:scale-[0.985] transition-transform relative overflow-hidden"
          >
            <div key={currentSilhouette.id} className="w-full flex items-center justify-center wm-silhouette-enter">
              <WatermarkSilhouette id={currentSilhouette.id} />
            </div>
          </button>

          <div className="flex items-center justify-center gap-2.5">
            <span className="text-[11px] font-medium tracking-wide text-[var(--wm-fg-muted)] min-w-[54px] text-center">
              {t[currentSilhouette.labelKey]}
            </span>
            <div className="flex items-center gap-1" role="tablist" aria-label={t.style}>
              {SILHOUETTE_SEQUENCE.map((item, idx) => {
                const active = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={String(t[item.labelKey])}
                    onClick={() => {
                      triggerHaptic(4);
                      setActiveIdx(idx);
                      setCycleTick((n) => n + 1);
                    }}
                    className="py-1.5 px-0.5 flex items-center cursor-pointer"
                  >
                    <span
                      className={`h-1 rounded-full transition-all duration-300 block ${
                        active ? 'w-4' : 'w-1 bg-black/20 dark:bg-white/25'
                      }`}
                      style={active ? { backgroundColor: 'var(--wm-accent)' } : undefined}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Status / Error */}
        {visibleError && (
          <div
            role="alert"
            className="w-full px-4 py-3 rounded-2xl bg-red-500/12 border border-red-500/35 text-red-700 dark:text-red-200 text-xs text-center backdrop-blur-md"
          >
            {visibleError}
          </div>
        )}

        {busy && (
          <div className="w-full px-4 py-3 rounded-full ios-glass text-xs text-[var(--wm-fg)] flex items-center justify-center gap-2.5">
            <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
            <span>{t.openingFile}</span>
          </div>
        )}

        {/* Luminous Frosted Liquid Glass Action Dock */}
        <div className="w-full rounded-[32px] ios-glass p-3 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleOpenPicker('photo')}
            className="min-h-[60px] rounded-[24px] ios-glass-btn-primary active:scale-[0.98] transition-all flex items-center justify-center gap-3 px-6 cursor-pointer disabled:opacity-60"
          >
            <ImageIcon className="w-5 h-5 stroke-[2]" />
            <span className="text-[15px] font-semibold tracking-tight">{t.photo}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleOpenPicker('video')}
            className="min-h-[56px] rounded-[24px] ios-glass-pill hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-3 px-6 text-[var(--wm-fg)] cursor-pointer disabled:opacity-60"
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
            className="min-h-[54px] rounded-[24px] ios-glass-pill hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 px-6 text-[var(--wm-fg)] cursor-pointer"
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
            className="min-h-[48px] rounded-[22px] ios-glass-option hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 px-5 mt-0.5 text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] cursor-pointer"
          >
            <Settings className="w-[17px] h-[17px] stroke-[1.75]" />
            <span className="text-[14px] font-medium tracking-tight">{t.settings}</span>
          </button>
        </div>
      </main>

      {showEditorComingSoon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/18 dark:bg-black/38 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-editor-coming-soon-title"
          onClick={() => setShowEditorComingSoon(false)}
        >
          <div
            className="w-full max-w-[320px] rounded-[32px] ios-glass-strong p-6 flex flex-col items-center text-center gap-3 wm-sheet-enter"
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
});

const WatermarkSilhouette: React.FC<{ id: WatermarkStyleId }> = ({ id }) => {
  const line = 'bg-current';

  if (id === 'liquid_glass') {
    return (
      <div className="w-full max-w-[270px] h-11 rounded-full border border-white/85 dark:border-white/45 bg-white/18 dark:bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_14px_rgba(17,26,48,0.06)] px-4 flex items-center justify-between gap-3">
        <div className={`w-20 h-1.5 rounded-full opacity-70 ${line}`} />
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-[#E53935]/90 shrink-0" />
          <div className="w-px h-4 bg-current opacity-20" />
          <div className="flex flex-col items-end gap-1">
            <div className={`w-16 h-1 rounded-full opacity-60 ${line}`} />
            <div className={`w-11 h-1 rounded-full opacity-35 ${line}`} />
          </div>
        </div>
      </div>
    );
  }

  if (id === 'inline_pro') {
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-2.5">
          <div className={`w-24 h-1.5 rounded-full opacity-75 ${line}`} />
          <div className="w-px h-3.5 bg-current opacity-30" />
          <div className={`w-10 h-1.5 rounded-[2px] opacity-65 ${line}`} />
        </div>
        <div className={`w-28 h-1 rounded-full opacity-40 ${line}`} />
      </div>
    );
  }

  if (id === 'lab_bar') {
    return (
      <div className="w-full max-w-[270px] h-11 rounded-xl ios-glass-card px-4 flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <div className={`w-20 h-1.5 rounded-full opacity-75 ${line}`} />
          <div className={`w-12 h-1 rounded-full opacity-35 ${line}`} />
        </div>
        <div className="w-4 h-4 rounded-full bg-[#E53935]/90 shrink-0" />
        <div className="flex flex-col items-end gap-1">
          <div className={`w-16 h-1 rounded-full opacity-60 ${line}`} />
          <div className={`w-10 h-1 rounded-full opacity-35 ${line}`} />
        </div>
      </div>
    );
  }

  if (id === 'minimal_bar') {
    return (
      <div className="w-full max-w-[270px] h-11 rounded-xl ios-glass-card px-4 flex items-center justify-between">
        <div className="flex flex-col gap-1.5">
          <div className={`w-24 h-1.5 rounded-full opacity-80 ${line}`} />
          <div className={`w-32 h-1 rounded-full opacity-35 ${line}`} />
        </div>
        <div className="w-5 h-5 rounded-[5px]" style={{ backgroundColor: 'var(--wm-accent)' }} />
      </div>
    );
  }

  if (id === 'classic_center') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <div className="w-4 h-4 rounded-full bg-[#E53935]/90 mb-0.5" />
        <div className={`w-28 h-1.5 rounded-full opacity-75 ${line}`} />
        <div className={`w-20 h-1 rounded-full opacity-40 ${line}`} />
      </div>
    );
  }

  if (id === 'compact_corner') {
    return (
      <div className="w-full max-w-[260px] flex items-end justify-between px-2 pt-3">
        <div className="flex flex-col gap-1.5">
          <div className={`w-20 h-1.5 rounded-full opacity-75 ${line}`} />
          <div className={`w-28 h-1 rounded-full opacity-40 ${line}`} />
        </div>
        <div className={`w-10 h-1 rounded-full opacity-45 ${line}`} />
      </div>
    );
  }

  if (id === 'passepartout') {
    return (
      <div className="w-full max-w-[210px] h-[68px] rounded-xl ios-glass-card p-1.5 flex flex-col items-center justify-between">
        <div className="w-full flex-1 rounded-lg bg-current opacity-[0.09]" />
        <div className="pt-1.5 flex items-center gap-2">
          <div className={`w-14 h-1 rounded-full opacity-70 ${line}`} />
          <div className={`w-8 h-1 rounded-full opacity-35 ${line}`} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="w-3.5 h-3.5 rounded-full bg-[#E53935]/90" />
      <div className="px-2.5 py-0.5 border-l-2 border-t-2 border-[#E53935]/85 text-[10px] font-semibold tracking-wider text-[var(--wm-fg)] leading-none">
        Live
      </div>
      <div className={`w-24 h-1 rounded-full opacity-45 ${line}`} />
    </div>
  );
};
