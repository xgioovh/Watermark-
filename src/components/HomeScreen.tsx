import React, { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Camera,
  ChevronRight,
  Clapperboard,
  Moon,
  Pencil,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { FavoritePreset, MediaKind, SavedUserPreferences } from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { PRESET_LOGOS } from '../utils/logoTools';
import { pickMediaFromNativeGallery } from '../utils/nativeGallery';
import { getFontLabel, getStyleLabel } from '../utils/renderer';

interface HomeScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectFile: (file: File, requestedMode: MediaKind) => void;
  favorites: FavoritePreset[];
  activeFavoriteId: string | null;
  onApplyFavorite: (fav: FavoritePreset) => void;
  onRenameFavorite: (id: string, name: string) => void;
  onDeleteFavorite: (id: string) => void;
  savedPrefs: SavedUserPreferences | null;
  onClearPrefs: () => void;
  isLoadingFile: boolean;
  errorMsg: string | null;
}

const APP_LOGO_SRC = '/assets/aistudio/28e90664610648146508a9bbaca66111_6876ec07.jpg';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  theme,
  onToggleTheme,
  onSelectFile,
  favorites,
  activeFavoriteId,
  onApplyFavorite,
  onRenameFavorite,
  onDeleteFavorite,
  savedPrefs,
  onClearPrefs,
  isLoadingFile,
  errorMsg,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const motionInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const [editingFavId, setEditingFavId] = useState<string | null>(null);
  const [editingFavName, setEditingFavName] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, mode: MediaKind) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      triggerHaptic(12);
      onSelectFile(file, mode);
    }
  };

  const handleOpenPicker = async (mode: MediaKind) => {
    triggerHaptic(8);
    if (Capacitor.isNativePlatform()) {
      try {
        const picked = await pickMediaFromNativeGallery(mode);
        if (picked) {
          onSelectFile(picked, mode);
        }
        return;
      } catch {
        // Fallback to standard picker if native chooser fails
      }
    }
    if (mode === 'photo') photoInputRef.current?.click();
    else if (mode === 'motion_photo') motionInputRef.current?.click();
    else videoInputRef.current?.click();
  };

  const pickerCards: {
    mode: MediaKind;
    title: string;
    subtitle: string;
    Icon: typeof Camera;
  }[] = [
    { mode: 'photo', title: 'Foto', subtitle: 'JPEG, PNG, WebP', Icon: Camera },
    { mode: 'motion_photo', title: 'Movimiento', subtitle: 'Motion Photo', Icon: Sparkles },
    { mode: 'video', title: 'Video', subtitle: 'Clip o portada', Icon: Clapperboard },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#111214] text-[#17191C] dark:text-[#F3F4F6] transition-colors duration-200">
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

      {/* Minimalist Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-8">
        <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          Watermark
        </span>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onToggleTheme();
          }}
          aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.07] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4.5 h-4.5 text-amber-300" />
          ) : (
            <Moon className="w-4.5 h-4.5 text-neutral-700" />
          )}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-10 pt-4 lg:pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left / Primary Column */}
        <section className="lg:col-span-7 flex flex-col items-center lg:items-stretch">
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left mb-7">
            <div className="w-14 h-14 rounded-full p-1 bg-white/80 dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.1] mb-3.5">
              <img
                src={APP_LOGO_SRC}
                alt="Watermark"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Marcos de cámara
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
              100% local en tu dispositivo
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="w-full mb-4 px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-300 text-xs"
            >
              {errorMsg}
            </div>
          )}

          {isLoadingFile && (
            <div className="w-full mb-4 px-4 py-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] text-xs flex items-center gap-3">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>Abriendo desde galería...</span>
            </div>
          )}

          {/* 3 Minimalist Stacked Picker Cards */}
          <div className="w-full flex flex-col gap-2.5">
            {pickerCards.map(({ mode, title, subtitle, Icon }) => (
              <button
                key={mode}
                type="button"
                disabled={isLoadingFile}
                onClick={() => handleOpenPicker(mode)}
                className="group w-full text-left px-4 py-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.035] border border-black/[0.06] dark:border-white/[0.07] hover:border-black/15 dark:hover:border-white/15 active:scale-[0.99] transition-all flex items-center gap-3.5 cursor-pointer min-h-[64px]"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                  style={{
                    backgroundColor: 'var(--wm-accent-soft)',
                    color: 'var(--wm-accent)',
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm sm:text-base font-semibold tracking-tight leading-tight">
                    {title}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {subtitle}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            ))}
          </div>
        </section>

        {/* Right / Bottom Section: Preferencias activas + Favoritos */}
        <section className="lg:col-span-5 w-full flex flex-col gap-5">
          {savedPrefs && (
            <div className="px-4 py-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07]">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold tracking-tight text-neutral-700 dark:text-neutral-200">
                  Preferencias activas
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onClearPrefs();
                  }}
                  aria-label="Restablecer preferencias guardadas"
                  className="text-[11px] font-medium text-neutral-500 hover:text-red-500 px-2 py-0.5 rounded-lg hover:bg-red-500/10 cursor-pointer"
                >
                  Restablecer
                </button>
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {[
                    savedPrefs.showMake ? savedPrefs.deviceMake : '',
                    savedPrefs.showModel ? savedPrefs.deviceModel : '',
                  ]
                    .filter(Boolean)
                    .join(' ') || 'Según foto'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getStyleLabel(savedPrefs.style.styleId)}</span>
                <span aria-hidden="true">·</span>
                <span>{getFontLabel(savedPrefs.style.fontFamily)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {savedPrefs.logo.position === 'hidden'
                    ? 'Sin logo'
                    : savedPrefs.logo.sourceType === 'text_only'
                    ? savedPrefs.logo.stampText || 'Texto'
                    : savedPrefs.logo.sourceType === 'custom_png'
                    ? 'PNG propio'
                    : PRESET_LOGOS.find((p) => p.id === savedPrefs.logo.presetId)?.label ||
                      'Logo'}
                </span>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2.5 px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Favoritos
              </h2>
              {favorites.length > 0 && (
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono-tabular">
                  {favorites.length}
                </span>
              )}
            </div>

            {favorites.length === 0 ? (
              <div className="px-4 py-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.04] dark:border-white/[0.05] text-xs text-neutral-500 dark:text-neutral-400">
                Sin estilos guardados
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {favorites.map((fav) => {
                  const isSelected = activeFavoriteId === fav.id;
                  const isEditing = editingFavId === fav.id;
                  return (
                    <div
                      key={fav.id}
                      className={`px-4 py-3 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-white dark:bg-white/[0.06] border-black/20 dark:border-white/25'
                          : 'bg-white/70 dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        {isEditing ? (
                          <form
                            className="flex-1 flex items-center gap-2"
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (editingFavName.trim()) {
                                onRenameFavorite(fav.id, editingFavName.trim());
                              }
                              setEditingFavId(null);
                            }}
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editingFavName}
                              onChange={(e) => setEditingFavName(e.target.value)}
                              className="flex-1 px-3 py-1.5 text-sm rounded-xl bg-black/[0.04] dark:bg-white/[0.08] outline-none"
                            />
                            <button
                              type="submit"
                              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 cursor-pointer"
                            >
                              Guardar
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic(8);
                              onApplyFavorite(fav);
                            }}
                            className="flex-1 text-left min-w-0 cursor-pointer"
                          >
                            <div className="text-sm font-semibold truncate">{fav.name}</div>
                            <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 truncate">
                              {getStyleLabel(fav.style.styleId)}
                              {fav.dataSnapshot.model ? ` · ${fav.dataSnapshot.model}` : ''}
                              {isSelected ? ' · Activo' : ''}
                            </div>
                          </button>
                        )}

                        {!isEditing && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingFavId(fav.id);
                                setEditingFavName(fav.name);
                              }}
                              aria-label="Renombrar favorito"
                              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-black/[0.05] dark:hover:bg-white/[0.07] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic(10);
                                onDeleteFavorite(fav.id);
                              }}
                              aria-label="Eliminar favorito"
                              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-neutral-500 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
