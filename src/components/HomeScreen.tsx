import React, { useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  ChevronRight,
  Clapperboard,
  Moon,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { FavoritePreset, MediaKind, SavedUserPreferences } from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { PRESET_LOGOS } from '../utils/logoTools';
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

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#111214] text-[#17191C] dark:text-[#F3F4F6] transition-colors duration-200">
      {/* Hidden native pickers */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/*"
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
        accept="video/mp4,video/quicktime,video/webm,video/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'video')}
      />

      {/* Minimalist Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-8">
        <span className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
          Watermark
        </span>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onToggleTheme();
          }}
          aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center bg-black/[0.04] dark:bg-white/[0.07] border border-black/[0.07] dark:border-white/[0.09] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 text-amber-300" />
          ) : (
            <Moon className="w-5 h-5 text-neutral-700" />
          )}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-12 pt-2 lg:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left / Primary Column: App Lens Icon + 3 Stacked Picker Cards */}
        <section className="lg:col-span-7 flex flex-col items-center lg:items-stretch">
          {/* Translucent Circular Center Icon */}
          <div className="flex flex-col items-center lg:items-start text-center lg:text-left mb-7">
            <div className="relative w-20 h-20 rounded-full p-1.5 bg-white/70 dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/[0.12] shadow-lg shadow-black/[0.05] dark:shadow-black/40 liquid-surface mb-4">
              <img
                src={APP_LOGO_SRC}
                alt="Watermark"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Marcos y marcas de cámara
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 max-w-md leading-relaxed">
              Procesamiento 100% local en tu dispositivo. Selecciona una foto, foto en movimiento o video para comenzar.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="w-full mb-4 px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-sm"
            >
              {errorMsg}
            </div>
          )}

          {isLoadingFile && (
            <div className="w-full mb-4 px-4 py-3 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] text-sm flex items-center gap-3">
              <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>Analizando archivo y metadatos locales...</span>
            </div>
          )}

          {/* 3 Wide Stacked Cards */}
          <div className="w-full flex flex-col gap-3.5">
            <button
              type="button"
              disabled={isLoadingFile}
              onClick={() => {
                triggerHaptic(8);
                photoInputRef.current?.click();
              }}
              className="group w-full text-left p-5 rounded-3xl bg-white/85 dark:bg-[#191B1F]/90 border border-black/[0.07] dark:border-white/[0.08] shadow-sm hover:shadow-md hover:border-black/15 dark:hover:border-white/20 active:scale-[0.99] transition-all flex items-center gap-4 cursor-pointer min-h-[84px]"
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                style={{
                  backgroundColor: 'var(--wm-accent-soft)',
                  color: 'var(--wm-accent)',
                }}
              >
                <Camera className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-base font-semibold tracking-tight">Foto</div>
                <div className="text-sm text-neutral-500 dark:text-neutral-400 truncate">
                  JPEG, PNG o WebP con lectura automática EXIF
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-neutral-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            <button
              type="button"
              disabled={isLoadingFile}
              onClick={() => {
                triggerHaptic(8);
                motionInputRef.current?.click();
              }}
              className="group w-full text-left p-5 rounded-3xl bg-white/85 dark:bg-[#191B1F]/90 border border-black/[0.07] dark:border-white/[0.08] shadow-sm hover:shadow-md hover:border-black/15 dark:hover:border-white/20 active:scale-[0.99] transition-all flex items-center gap-4 cursor-pointer min-h-[84px]"
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                style={{
                  backgroundColor: 'var(--wm-accent-soft)',
                  color: 'var(--wm-accent)',
                }}
              >
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-base font-semibold tracking-tight">Movimiento</div>
                <div className="text-sm text-neutral-500 dark:text-neutral-400 truncate">
                  Motion Photo JPEG con clip MP4 incrustado y portada editable
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-neutral-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            <button
              type="button"
              disabled={isLoadingFile}
              onClick={() => {
                triggerHaptic(8);
                videoInputRef.current?.click();
              }}
              className="group w-full text-left p-5 rounded-3xl bg-white/85 dark:bg-[#191B1F]/90 border border-black/[0.07] dark:border-white/[0.08] shadow-sm hover:shadow-md hover:border-black/15 dark:hover:border-white/20 active:scale-[0.99] transition-all flex items-center gap-4 cursor-pointer min-h-[84px]"
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                style={{
                  backgroundColor: 'var(--wm-accent-soft)',
                  color: 'var(--wm-accent)',
                }}
              >
                <Clapperboard className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-base font-semibold tracking-tight">Video</div>
                <div className="text-sm text-neutral-500 dark:text-neutral-400 truncate">
                  Recorta un fragmento y conviértelo en Foto en Movimiento o clip
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-neutral-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>
          </div>
        </section>

        {/* Right / Bottom Section: Preferencias activas + Favoritos */}
        <section className="lg:col-span-5 w-full flex flex-col gap-5">
          {savedPrefs && (
            <div className="p-4 rounded-3xl bg-white/85 dark:bg-[#191B1F]/90 border border-black/[0.07] dark:border-white/[0.09] shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--wm-accent)' }}
                  />
                  <span className="text-xs font-semibold tracking-tight">
                    Preferencias guardadas
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onClearPrefs();
                  }}
                  aria-label="Restablecer preferencias guardadas"
                  className="text-[11px] font-medium text-neutral-500 hover:text-red-500 px-2 py-1 rounded-lg hover:bg-red-500/10 cursor-pointer"
                >
                  Restablecer
                </button>
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-300 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold">
                  {[savedPrefs.showMake ? savedPrefs.deviceMake : '', savedPrefs.showModel ? savedPrefs.deviceModel : '']
                    .filter(Boolean)
                    .join(' ') || 'Según foto'}
                </span>
                <span className="opacity-40">·</span>
                <span>{getStyleLabel(savedPrefs.style.styleId)}</span>
                <span className="opacity-40">·</span>
                <span>{getFontLabel(savedPrefs.style.fontFamily)}</span>
                <span className="opacity-40">·</span>
                <span>
                  {savedPrefs.logo.position === 'hidden'
                    ? 'Sin logo'
                    : savedPrefs.logo.sourceType === 'text_only'
                    ? savedPrefs.logo.stampText || 'Texto'
                    : savedPrefs.logo.sourceType === 'custom_png'
                    ? 'PNG propio'
                    : PRESET_LOGOS.find((p) => p.id === savedPrefs.logo.presetId)?.label || 'Logo'}
                </span>
                <span
                  className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25 inline-block"
                  style={{ backgroundColor: savedPrefs.style.watermarkColor || '#FFFFFF' }}
                  title="Color de marca"
                />
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-3.5 px-1">
              <h2 className="text-base font-semibold tracking-tight">Favoritos</h2>
            {favorites.length > 0 && (
              <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
                {favorites.length} {favorites.length === 1 ? 'estilo' : 'estilos'}
              </span>
            )}
          </div>

          {favorites.length === 0 ? (
            <div className="p-6 rounded-3xl bg-white/60 dark:bg-[#191B1F]/60 border border-dashed border-black/10 dark:border-white/10 text-center">
              <div className="w-11 h-11 rounded-2xl mx-auto mb-3 flex items-center justify-center bg-black/[0.04] dark:bg-white/[0.06] text-neutral-400">
                <Bookmark className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Sin estilos guardados
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Personaliza un marco, sello y parámetros en el editor y guárdalo como favorito para reutilizarlo con un toque.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {favorites.map((fav) => {
                const isSelected = activeFavoriteId === fav.id;
                const isEditing = editingFavId === fav.id;
                return (
                  <div
                    key={fav.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-white dark:bg-[#1D2025] border-black/25 dark:border-white/30 shadow-sm'
                        : 'bg-white/80 dark:bg-[#191B1F]/80 border-black/[0.06] dark:border-white/[0.08]'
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
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: fav.style.accentColor }}
                            />
                            <span className="text-sm font-semibold truncate">{fav.name}</span>
                          </div>
                          <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 truncate">
                            {getStyleLabel(fav.style.styleId)}
                            {fav.dataSnapshot.model ? ` · ${fav.dataSnapshot.model}` : ''}
                            {isSelected ? ' · Activo al abrir' : ''}
                          </div>
                        </button>
                      )}

                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFavId(fav.id);
                              setEditingFavName(fav.name);
                            }}
                            aria-label="Renombrar favorito"
                            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-neutral-500 hover:bg-black/[0.05] dark:hover:bg-white/[0.07] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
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
                            <Trash2 className="w-4 h-4" />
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
