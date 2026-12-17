import React, { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera, Clapperboard, Moon, Sparkles, Sun } from 'lucide-react';
import { MediaKind } from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { pickMediaFromNativeGallery } from '../utils/nativeGallery';

interface HomeScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectFile: (file: File, requestedMode: MediaKind) => void;
  isLoadingFile: boolean;
  errorMsg: string | null;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  theme,
  onToggleTheme,
  onSelectFile,
  isLoadingFile,
  errorMsg,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const motionInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  const busy = isLoadingFile || isPicking;
  const visibleError = pickError || errorMsg;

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
        if (msg.includes('PICK_LAUNCH_FAILED')) {
          if (mode === 'photo') photoInputRef.current?.click();
          else if (mode === 'motion_photo') motionInputRef.current?.click();
          else videoInputRef.current?.click();
          return;
        }
        setPickError('No se pudo abrir la foto seleccionada. Intenta con otra.');
        return;
      } finally {
        setIsPicking(false);
      }
    }
    if (mode === 'photo') photoInputRef.current?.click();
    else if (mode === 'motion_photo') motionInputRef.current?.click();
    else videoInputRef.current?.click();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#111214] text-[#17191C] dark:text-[#F3F4F6] transition-colors duration-200 select-none">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'photo')}
      />
      <input
        ref={motionInputRef}
        type="file"
        accept="image/jpeg,image/jpg,.jpg,.jpeg"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'motion_photo')}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'video')}
      />

      {/* Top Bar */}
      <header className="w-full max-w-4xl mx-auto px-6 pt-6 pb-2 flex items-center justify-between gap-8">
        <span className="text-base font-semibold tracking-tight whitespace-nowrap shrink-0">
          Watermark
        </span>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onToggleTheme();
          }}
          aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] active:scale-95 transition-transform cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4.5 h-4.5 text-amber-300" />
          ) : (
            <Moon className="w-4.5 h-4.5" />
          )}
        </button>
      </header>

      {/* Basic Minimalist Centered Studio Picker */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-6 pb-12 flex flex-col justify-center">
        <div className="w-full max-w-md md:max-w-3xl mx-auto">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-center md:text-left mb-8 text-balance">
            Elige un archivo
          </h1>

          {visibleError && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 rounded-xl bg-red-500/10 text-red-700 dark:text-red-300 text-xs"
            >
              {visibleError}
            </div>
          )}

          {busy && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] text-xs flex items-center gap-3">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>Abriendo archivo...</span>
            </div>
          )}

          {/* Clean Asymmetric Minimal Grid: Primary Foto + Compact Movimiento & Video */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleOpenPicker('photo')}
              className="col-span-2 md:col-span-1 min-h-[136px] md:min-h-[168px] rounded-2xl bg-white/80 dark:bg-white/[0.035] border border-black/[0.07] dark:border-white/[0.08] hover:border-black/20 dark:hover:border-white/20 active:scale-[0.985] transition-all flex flex-col items-center justify-center gap-3 p-6 cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-7 h-7 stroke-[1.6]" style={{ color: 'var(--wm-accent)' }} />
              <span className="text-base font-semibold tracking-tight">Foto</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleOpenPicker('motion_photo')}
              className="min-h-[116px] md:min-h-[168px] rounded-2xl bg-white/60 dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] hover:border-black/20 dark:hover:border-white/20 active:scale-[0.985] transition-all flex flex-col items-center justify-center gap-2.5 p-5 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-6 h-6 stroke-[1.6] text-neutral-600 dark:text-neutral-300" />
              <span className="text-sm font-medium tracking-tight">Movimiento</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleOpenPicker('video')}
              className="min-h-[116px] md:min-h-[168px] rounded-2xl bg-white/60 dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] hover:border-black/20 dark:hover:border-white/20 active:scale-[0.985] transition-all flex flex-col items-center justify-center gap-2.5 p-5 cursor-pointer disabled:opacity-60"
            >
              <Clapperboard className="w-6 h-6 stroke-[1.6] text-neutral-600 dark:text-neutral-300" />
              <span className="text-sm font-medium tracking-tight">Video</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
