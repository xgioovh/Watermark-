import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  ArrowLeft,
  BookmarkPlus,
  FlipHorizontal2,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { saveExportToNativeGallery } from '../utils/nativeGallery';
import {
  ASPECT_PRESETS,
  EditorState,
  EditorTab,
  FILTER_CATEGORIES,
  FILTER_PRESETS,
  FilterCategory,
  INITIAL_EDITOR_STATE,
  isEditorStatePristine,
  loadQuickRecipes,
  loadStoredLuts,
  parseCubeText,
  QuickRecipe,
  renderEditedCanvas,
  saveQuickRecipes,
  saveStoredLuts,
  SKY_PRESETS,
  StoredLut,
} from '../utils/photoEditorEngine';
import { PhotoBackdrop } from './PhotoBackdrop';

export interface PhotoEditorHandle {
  handleBack: () => boolean;
}

interface PhotoEditorScreenProps {
  sourceCanvas: HTMLCanvasElement;
  fileName: string;
  backdropUrl: string | null;
  onClose: () => void;
  onPickAnotherPhoto: () => void;
  onSendToWatermark: (editedCanvas: HTMLCanvasElement, fileName: string) => void;
}

type AutoSubPanel = 'none' | 'sky';

const TABS: { id: EditorTab; label: string }[] = [
  { id: 'auto', label: 'Automático' },
  { id: 'filters', label: 'Filtros' },
  { id: 'adjust', label: 'Ajustes' },
  { id: 'optics', label: 'Óptica' },
  { id: 'crop', label: 'Recorte' },
];

function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('No se pudo leer la imagen editada'));
    reader.readAsDataURL(blob);
  });
}

export const PhotoEditorScreen = React.forwardRef<PhotoEditorHandle, PhotoEditorScreenProps>(
  ({ sourceCanvas, fileName, backdropUrl, onClose, onPickAnotherPhoto, onSendToWatermark }, ref) => {
    const [state, setState] = useState<EditorState>(INITIAL_EDITOR_STATE);
    const [activeTab, setActiveTab] = useState<EditorTab>('auto');
    const [autoSubPanel, setAutoSubPanel] = useState<AutoSubPanel>('none');
    const [filterCat, setFilterCat] = useState<FilterCategory>('all');
    const [isComparing, setIsComparing] = useState(false);
    const [saveDialogOpen, setSaveDialogOpen] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [toast, setToast] = useState<string | null>(null);
    const [luts, setLuts] = useState<StoredLut[]>(() => loadStoredLuts());
    const [recipes, setRecipes] = useState<QuickRecipe[]>(() => loadQuickRecipes());
    const [recipeModalOpen, setRecipeModalOpen] = useState(false);
    const [recipeName, setRecipeName] = useState('');

    // Zoom state
    const [zoom, setZoom] = useState(1);
    const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
    const holdTimerRef = useRef<number | null>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const lutInputRef = useRef<HTMLInputElement>(null);

    const pristine = useMemo(() => isEditorStatePristine(state), [state]);

    useImperativeHandle(
      ref,
      () => ({
        handleBack: () => {
          if (saveDialogOpen) {
            setSaveDialogOpen(false);
            return true;
          }
          if (recipeModalOpen) {
            setRecipeModalOpen(false);
            return true;
          }
          if (activeTab === 'auto' && autoSubPanel !== 'none') {
            setAutoSubPanel('none');
            return true;
          }
          if (activeTab !== 'auto') {
            setActiveTab('auto');
            return true;
          }
          onClose();
          return true;
        },
      }),
      [saveDialogOpen, recipeModalOpen, activeTab, autoSubPanel, onClose]
    );

    useEffect(() => {
      setState(INITIAL_EDITOR_STATE);
      setActiveTab('auto');
      setAutoSubPanel('none');
      setZoom(1);
    }, [sourceCanvas]);

    useEffect(() => {
      if (!toast) return;
      const t = window.setTimeout(() => setToast(null), 2600);
      return () => window.clearTimeout(t);
    }, [toast]);

    // Real-time preview render (~960px long edge for smooth 60fps slider drags)
    useEffect(() => {
      const target = canvasRef.current;
      if (!target) return;
      const raf = requestAnimationFrame(() => {
        try {
          const out = isComparing
            ? sourceCanvas
            : renderEditedCanvas(sourceCanvas, state, true, 960);
          if (target.width !== out.width) target.width = out.width;
          if (target.height !== out.height) target.height = out.height;
          const ctx = target.getContext('2d');
          ctx?.drawImage(out, 0, 0);
        } catch {
          setToast('Error al renderizar la vista previa');
        }
      });
      return () => cancelAnimationFrame(raf);
    }, [sourceCanvas, state, isComparing]);

    // Thumbnail data URLs (real photo previews for Automático & Filtros)
    const thumbBase = useMemo(() => {
      const c = document.createElement('canvas');
      const ratio = 148 / Math.max(sourceCanvas.width, sourceCanvas.height);
      c.width = Math.max(1, Math.round(sourceCanvas.width * ratio));
      c.height = Math.max(1, Math.round(sourceCanvas.height * ratio));
      c.getContext('2d')?.drawImage(sourceCanvas, 0, 0, c.width, c.height);
      return c;
    }, [sourceCanvas]);

    const autoThumbs = useMemo(() => {
      const make = (partial: Partial<EditorState>) =>
        renderEditedCanvas(
          thumbBase,
          { ...INITIAL_EDITOR_STATE, ...partial },
          false
        ).toDataURL('image/jpeg', 0.78);
      return {
        enhance: make({ auto: { enhanceEnabled: true, enhanceAmount: 100, dynamicEnabled: false, dynamicAmount: 100 } }),
        dynamic: make({ auto: { enhanceEnabled: false, enhanceAmount: 100, dynamicEnabled: true, dynamicAmount: 100 } }),
        sky: make({ sky: { enabled: true, preset: 'vivid', intensity: 68, reach: 55, invert: false } }),
      };
    }, [thumbBase]);

    // Compute filter thumbnails asynchronously in small rAF chunks so opening the editor feels instant
    const [filterThumbs, setFilterThumbs] = useState<Record<string, string>>({});
    useEffect(() => {
      let cancelled = false;
      const tasks: { key: string; state: EditorState }[] = [
        ...FILTER_PRESETS.map((p) => ({
          key: p.id,
          state: { ...INITIAL_EDITOR_STATE, filter: { preset: p.id, customLutId: null, intensity: 100 } },
        })),
        ...luts.map((lut) => ({
          key: lut.id,
          state: { ...INITIAL_EDITOR_STATE, filter: { preset: 'original' as const, customLutId: lut.id, intensity: 100 } },
        })),
      ];
      setFilterThumbs({});
      let idx = 0;
      let rafId = 0;
      const stepChunk = () => {
        if (cancelled) return;
        const batch: Record<string, string> = {};
        const end = Math.min(tasks.length, idx + 3);
        while (idx < end) {
          const item = tasks[idx++];
          batch[item.key] = renderEditedCanvas(thumbBase, item.state, false).toDataURL('image/jpeg', 0.76);
        }
        setFilterThumbs((prev) => ({ ...prev, ...batch }));
        if (idx < tasks.length) {
          rafId = requestAnimationFrame(stepChunk);
        }
      };
      rafId = requestAnimationFrame(stepChunk);
      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
      };
    }, [thumbBase, luts]);

    const handleReset = useCallback(() => {
      if (pristine) return;
      triggerHaptic(8);
      setState(INITIAL_EDITOR_STATE);
      setAutoSubPanel('none');
      setToast('Foto restaurada al original');
    }, [pristine]);

    const handleImportLut = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const text = String(reader.result || '');
          const parsed = parseCubeText(text);
          const id = `lut_${Date.now()}`;
          const name = file.name.replace(/\.cube$/i, '').trim() || 'LUT';
          const next: StoredLut[] = [{ id, name, size: parsed.size, rawText: text }, ...luts];
          setLuts(next);
          saveStoredLuts(next);
          setState((prev) => ({
            ...prev,
            filter: { preset: 'original', customLutId: id, intensity: 100 },
          }));
          setFilterCat('luts');
          setToast(`LUT "${name}" importado`);
        } catch (err) {
          setToast(err instanceof Error ? err.message : 'Archivo .cube inválido');
        }
      };
      reader.readAsText(file);
    };

    const handleDeleteLut = (id: string) => {
      const next = luts.filter((l) => l.id !== id);
      setLuts(next);
      saveStoredLuts(next);
      if (state.filter.customLutId === id) {
        setState((prev) => ({ ...prev, filter: { preset: 'original', customLutId: null, intensity: 100 } }));
      }
    };

    const handleSaveRecipe = () => {
      const clean = recipeName.trim() || `Receta ${recipes.length + 1}`;
      const { crop: _c, ...rest } = state;
      const next: QuickRecipe[] = [{ id: `rec_${Date.now()}`, name: clean, state: rest }, ...recipes];
      setRecipes(next);
      saveQuickRecipes(next);
      setRecipeName('');
      setRecipeModalOpen(false);
      setToast(`Receta "${clean}" guardada`);
    };

    const handleExportSave = async (asPng: boolean) => {
      setSaveDialogOpen(false);
      setIsExporting(true);
      await new Promise((r) => setTimeout(r, 30));
      try {
        const full = renderEditedCanvas(sourceCanvas, state, true);
        const mime = asPng ? 'image/png' : 'image/jpeg';
        const ext = asPng ? 'png' : 'jpg';
        const base = fileName.replace(/\.[^.]+$/, '') || 'foto';
        const outName = `${base}_editada.${ext}`;
        const blob = await new Promise<Blob>((resolve, reject) =>
          full.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo codificar la foto'))), mime, asPng ? undefined : 1.0)
        );

        if (Capacitor.isNativePlatform()) {
          const base64Data = await blobToBase64Data(blob);
          try {
            const tempCacheName = `editor_export_${Date.now()}_${outName}`;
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
            const album = await saveExportToNativeGallery(uriRes.uri, outName, mime);
            await Filesystem.deleteFile({
              path: tempCacheName,
              directory: Directory.Cache,
            }).catch(() => {});
            triggerHaptic(14);
            setToast(`Guardada en Galería (${album || 'Pictures/Watermark'})`);
          } catch {
            await Filesystem.writeFile({
              path: `Watermark/${outName}`,
              data: base64Data,
              directory: Directory.Documents,
              recursive: true,
            });
            triggerHaptic(14);
            setToast('Guardada en Documentos/Watermark');
          }
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = outName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          triggerHaptic(12);
          setToast(`Guardada (${full.width} × ${full.height} px)`);
        }
      } catch (err) {
        setToast(err instanceof Error ? err.message : 'No se pudo guardar la foto');
      } finally {
        setIsExporting(false);
      }
    };

    const handleShare = async () => {
      setIsExporting(true);
      await new Promise((r) => setTimeout(r, 30));
      try {
        const full = renderEditedCanvas(sourceCanvas, state, true);
        const base = fileName.replace(/\.[^.]+$/, '') || 'foto';
        const outName = `${base}_editada.jpg`;
        const blob = await new Promise<Blob>((resolve, reject) =>
          full.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo preparar la foto'))), 'image/jpeg', 1.0)
        );

        if (Capacitor.isNativePlatform()) {
          const base64Data = await blobToBase64Data(blob);
          const tempCacheName = `editor_share_${Date.now()}_${outName}`;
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
          await Share.share({
            title: outName,
            files: [uriRes.uri],
          });
        } else {
          const file = new File([blob], outName, { type: 'image/jpeg' });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: file.name });
          } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = file.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            setToast('Imagen descargada para compartir');
          }
        }
      } catch (err) {
        if ((err as DOMException)?.name !== 'AbortError') {
          setToast(err instanceof Error ? err.message : 'No se pudo compartir la foto');
        }
      } finally {
        setIsExporting(false);
      }
    };

    const handleAddWatermark = async () => {
      setIsExporting(true);
      await new Promise((r) => setTimeout(r, 20));
      try {
        const full = renderEditedCanvas(sourceCanvas, state, true);
        onSendToWatermark(full, fileName);
      } catch (err) {
        setToast(err instanceof Error ? err.message : 'No se pudo enviar la foto a Watermark');
      } finally {
        setIsExporting(false);
      }
    };

    // Press-and-hold Antes / Después handlers
    const startHold = () => {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = window.setTimeout(() => {
        triggerHaptic(10);
        setIsComparing(true);
      }, 160);
    };
    const endHold = () => {
      if (holdTimerRef.current) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      setIsComparing(false);
    };

    const visibleFilters =
      filterCat === 'all'
        ? FILTER_PRESETS
        : [
            FILTER_PRESETS[0],
            ...FILTER_PRESETS.filter((p) => p.category === filterCat),
          ];

    return (
      <div className="min-h-screen flex flex-col ios-ambient-bg text-[var(--wm-fg)] select-none relative overflow-x-clip">
        <PhotoBackdrop src={backdropUrl} />
        <input
          ref={lutInputRef}
          type="file"
          accept=".cube,.CUBE"
          className="hidden"
          onChange={handleImportLut}
        />

        {/* Top Translucent Header */}
        <header className="sticky top-0 z-30 wm-header">
          <div className="max-w-5xl mx-auto px-3.5 h-14 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onClose();
              }}
              aria-label="Atrás"
              className="min-h-[38px] min-w-[38px] rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] active:scale-95 transition-transform cursor-pointer"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[15px] font-semibold tracking-tight truncate">
                Editor de fotos
              </span>
              {pristine && (
                <span className="px-2 py-0.5 rounded-full ios-glass-pill text-[10px] font-semibold text-[var(--wm-fg-muted)]">
                  Original
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onPickAnotherPhoto();
                }}
                aria-label="Cambiar foto"
                className="min-h-[38px] min-w-[38px] rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] active:scale-95 transition-transform cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={pristine}
                onClick={handleReset}
                aria-label="Restaurar original"
                className="min-h-[38px] min-w-[38px] rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] active:scale-95 transition-transform cursor-pointer disabled:opacity-35"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-3.5 pt-2.5 pb-24 flex flex-col gap-3">
          {/* Large Rounded Preview */}
          <div
            className="relative flex-1 min-h-[240px] max-h-[50vh] rounded-[28px] ios-glass p-1.5 flex items-center justify-center overflow-hidden touch-none"
            onPointerDown={startHold}
            onPointerUp={endHold}
            onPointerLeave={endHold}
            onPointerCancel={endHold}
            onDoubleClick={() => setZoom(1)}
            onTouchMove={(e) => {
              if (e.touches.length === 2) {
                endHold();
                const d = Math.hypot(
                  e.touches[0].clientX - e.touches[1].clientX,
                  e.touches[0].clientY - e.touches[1].clientY
                );
                if (!pinchRef.current) {
                  pinchRef.current = { startDist: d, startZoom: zoom };
                } else {
                  setZoom(Math.max(1, Math.min(3.5, (pinchRef.current.startZoom * d) / pinchRef.current.startDist)));
                }
              }
            }}
            onTouchEnd={() => {
              pinchRef.current = null;
            }}
          >
            <canvas
              ref={canvasRef}
              style={{ transform: `scale(${zoom})`, willChange: 'transform' }}
              className="max-w-full max-h-[47vh] w-auto h-auto object-contain rounded-[22px] block"
            />

            {activeTab === 'crop' && !isComparing && (
              <div className="pointer-events-none absolute inset-3 rounded-[20px] grid grid-cols-3 grid-rows-3 border border-white/50">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="border border-white/30" />
                ))}
              </div>
            )}

            {isComparing && (
              <div className="absolute top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full ios-glass-strong text-[11px] font-semibold">
                Original
              </div>
            )}
          </div>

          {/* Segmented Liquid Glass Tabs (Exact Order) */}
          <div className="p-1 rounded-full ios-glass grid grid-cols-5 gap-1">
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setActiveTab(t.id);
                    if (t.id !== 'auto') setAutoSubPanel('none');
                  }}
                  className={`min-h-[36px] rounded-full text-[11px] sm:text-xs font-semibold truncate px-1 transition-all cursor-pointer ${
                    active ? 'ios-glass-active text-[var(--wm-fg)]' : 'text-[var(--wm-fg-muted)]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Active Panel Content */}
          <div className="rounded-[28px] ios-glass p-3.5 min-h-[195px] max-h-[300px] overflow-y-auto no-scrollbar">
            {/* 1. AUTOMÁTICO (Mejorar & Dinámico son automáticos de 1 toque) */}
            {activeTab === 'auto' && autoSubPanel === 'none' && (
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'enhance' as const,
                    label: 'Mejorar',
                    badge: 'Auto',
                    img: autoThumbs.enhance,
                    active: state.auto.enhanceEnabled && state.auto.enhanceAmount > 0,
                    onClick: () => {
                      const nextOn = !state.auto.enhanceEnabled;
                      setState((p) => ({
                        ...p,
                        auto: { ...p.auto, enhanceEnabled: nextOn, enhanceAmount: 100 },
                      }));
                      setToast(nextOn ? 'Mejorar automático activado' : 'Mejorar desactivado');
                    },
                  },
                  {
                    id: 'dynamic' as const,
                    label: 'Dinámico',
                    badge: 'Auto',
                    img: autoThumbs.dynamic,
                    active: state.auto.dynamicEnabled && state.auto.dynamicAmount > 0,
                    onClick: () => {
                      const nextOn = !state.auto.dynamicEnabled;
                      setState((p) => ({
                        ...p,
                        auto: { ...p.auto, dynamicEnabled: nextOn, dynamicAmount: 100 },
                      }));
                      setToast(nextOn ? 'Dinámico automático activado' : 'Dinámico desactivado');
                    },
                  },
                  {
                    id: 'sky' as const,
                    label: 'Cielo',
                    badge: '',
                    img: autoThumbs.sky,
                    active: state.sky.enabled && state.sky.intensity > 0,
                    onClick: () => {
                      if (!state.sky.enabled) {
                        setState((p) => ({ ...p, sky: { ...p.sky, enabled: true, intensity: 58 } }));
                      }
                      setAutoSubPanel('sky');
                    },
                  },
                ].map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      card.onClick();
                    }}
                    className={`relative rounded-[20px] p-1.5 flex flex-col items-center gap-2 transition-transform active:scale-95 cursor-pointer ${
                      card.active ? 'ios-glass-active' : 'ios-glass-option'
                    }`}
                  >
                    <div className="relative w-full">
                      <img
                        src={card.img}
                        alt={card.label}
                        className="w-full aspect-square object-cover rounded-[14px]"
                      />
                      {card.badge && card.active && (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[var(--wm-accent)] text-white text-[9px] font-bold tracking-wide shadow-sm">
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <span className={`text-xs font-semibold pb-0.5 ${card.active ? 'text-[var(--wm-accent)]' : ''}`}>
                      {card.label}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Automático -> Cielo Panel */}
            {activeTab === 'auto' && autoSubPanel === 'sky' && (
              <div className="flex flex-col gap-3">
                <RulerSlider
                  value={state.sky.intensity}
                  onChange={(v) =>
                    setState((p) => ({ ...p, sky: { ...p.sky, enabled: v > 0, intensity: v } }))
                  }
                />
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-full ios-glass-option">
                  {SKY_PRESETS.map((sp) => {
                    const active = state.sky.preset === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(5);
                          setState((p) => ({ ...p, sky: { ...p.sky, enabled: true, preset: sp.id } }));
                        }}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          active ? 'ios-glass-active text-[var(--wm-accent)]' : 'text-[var(--wm-fg-muted)]'
                        }`}
                      >
                        {sp.label}
                      </button>
                    );
                  })}
                </div>
                <EditorSlider
                  label="Alcance"
                  min={0}
                  max={100}
                  step={1}
                  defaultVal={55}
                  value={state.sky.reach}
                  format={(v) => `${Math.round(v)}%`}
                  onChange={(v) => setState((p) => ({ ...p, sky: { ...p.sky, reach: Math.round(v) } }))}
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(5);
                      setState((p) => ({ ...p, sky: { ...p.sky, invert: !p.sky.invert } }));
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      state.sky.invert ? 'ios-glass-active text-[var(--wm-accent)]' : 'ios-glass-option text-[var(--wm-fg-muted)]'
                    }`}
                  >
                    Invertir: {state.sky.invert ? 'Sí' : 'No'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoSubPanel('none')}
                    className="px-7 min-h-[38px] rounded-full ios-glass-btn-primary text-xs font-semibold cursor-pointer"
                  >
                    Listo
                  </button>
                </div>
              </div>
            )}

            {/* 2. FILTROS */}
            {activeTab === 'filters' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {FILTER_CATEGORIES.map((c) => {
                    const active = filterCat === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(4);
                          setFilterCat(c.id);
                        }}
                        className={`shrink-0 px-3 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                          active ? 'ios-glass-active text-[var(--wm-accent)]' : 'ios-glass-option text-[var(--wm-fg-muted)]'
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {filterCat === 'luts' && (
                    <>
                      <button
                        type="button"
                        onClick={() => lutInputRef.current?.click()}
                        className="shrink-0 w-[72px] h-[90px] rounded-[16px] border-2 border-dashed border-[var(--wm-accent)]/70 ios-glass-option flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                      >
                        <span className="text-xs font-bold text-[var(--wm-accent)]">+ LUT</span>
                        <span className="text-[10px] text-[var(--wm-fg-muted)]">.cube</span>
                      </button>
                      {luts.map((lut) => {
                        const active = state.filter.customLutId === lut.id;
                        return (
                          <div key={lut.id} className="relative shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setState((p) => ({
                                  ...p,
                                  filter: { preset: 'original', customLutId: lut.id, intensity: p.filter.intensity || 100 },
                                }))
                              }
                              className={`w-[72px] h-[90px] rounded-[16px] p-1 flex flex-col items-center gap-1 cursor-pointer ${
                                active ? 'ios-glass-active' : 'ios-glass-option'
                              }`}
                            >
                              {filterThumbs[lut.id] ? (
                                <img src={filterThumbs[lut.id]} alt={lut.name} className="w-16 h-16 object-cover rounded-[12px]" />
                              ) : (
                                <div className="w-16 h-16 rounded-[12px] bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                              )}
                              <span className="text-[10px] truncate w-full text-center font-medium">{lut.name}</span>
                            </button>
                            <button
                              type="button"
                              aria-label="Eliminar LUT"
                              onClick={() => handleDeleteLut(lut.id)}
                              className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500/85 text-white flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </>
                  )}
                  {filterCat !== 'luts' &&
                    visibleFilters.map((fp) => {
                      const active = state.filter.customLutId === null && state.filter.preset === fp.id;
                      return (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic(5);
                            setState((p) => ({
                              ...p,
                              filter: { preset: fp.id, customLutId: null, intensity: p.filter.intensity || 100 },
                            }));
                          }}
                          className={`shrink-0 w-[72px] h-[92px] rounded-[16px] p-1 flex flex-col items-center gap-1 cursor-pointer ${
                            active ? 'ios-glass-active' : 'ios-glass-option'
                          }`}
                        >
                          {filterThumbs[fp.id] ? (
                            <img src={filterThumbs[fp.id]} alt={fp.label} className="w-16 h-16 object-cover rounded-[12px]" />
                          ) : (
                            <div className="w-16 h-16 rounded-[12px] bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                          )}
                          <span className={`text-[10px] truncate w-full text-center font-medium ${active ? 'text-[var(--wm-accent)] font-semibold' : ''}`}>
                            {fp.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                </div>

                <EditorSlider
                  label="Intensidad"
                  min={0}
                  max={100}
                  step={1}
                  defaultVal={100}
                  value={state.filter.intensity}
                  format={(v) => `${Math.round(v)}%`}
                  onChange={(v) => setState((p) => ({ ...p, filter: { ...p.filter, intensity: Math.round(v) } }))}
                />
              </div>
            )}

            {/* 3. AJUSTES (9 controles) */}
            {activeTab === 'adjust' && (
              <div className="flex flex-col gap-2.5 pb-4">
                <EditorSlider label="Exposición" min={-2} max={2} step={0.05} defaultVal={0} value={state.adjust.exposure} format={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)} EV`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, exposure: v } }))} />
                <EditorSlider label="Contraste" min={-100} max={100} step={1} defaultVal={0} value={state.adjust.contrast} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, contrast: Math.round(v) } }))} />
                <EditorSlider label="Altas luces" min={-100} max={100} step={1} defaultVal={0} value={state.adjust.highlights} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, highlights: Math.round(v) } }))} />
                <EditorSlider label="Sombras" min={-100} max={100} step={1} defaultVal={0} value={state.adjust.shadows} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, shadows: Math.round(v) } }))} />
                <EditorSlider label="Saturación" min={-100} max={100} step={1} defaultVal={0} value={state.adjust.saturation} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, saturation: Math.round(v) } }))} />
                <EditorSlider label="Vibrancia" min={-100} max={100} step={1} defaultVal={0} value={state.adjust.vibrance} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, vibrance: Math.round(v) } }))} />
                <EditorSlider label="Calidez" min={-100} max={100} step={1} defaultVal={0} value={state.adjust.warmth} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, warmth: Math.round(v) } }))} />
                <EditorSlider label="Tinte" min={-100} max={100} step={1} defaultVal={0} value={state.adjust.tint} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, tint: Math.round(v) } }))} />
                <EditorSlider label="Negros" min={0} max={100} step={1} defaultVal={0} value={state.adjust.blacks} format={(v) => `${Math.round(v)}%`} onChange={(v) => setState((p) => ({ ...p, adjust: { ...p.adjust, blacks: Math.round(v) } }))} />
              </div>
            )}

            {/* 4. ÓPTICA */}
            {activeTab === 'optics' && (
              <div className="flex flex-col gap-2.5 pb-4">
                <EditorSlider label="Viñeta" min={0} max={100} step={1} defaultVal={0} value={state.optics.vignetteIntensity} format={(v) => `${Math.round(v)}%`} onChange={(v) => setState((p) => ({ ...p, optics: { ...p.optics, vignetteIntensity: Math.round(v) } }))} />
                <EditorSlider label="Suavidad viñeta" min={0} max={100} step={1} defaultVal={60} value={state.optics.vignetteSoftness} format={(v) => `${Math.round(v)}%`} onChange={(v) => setState((p) => ({ ...p, optics: { ...p.optics, vignetteSoftness: Math.round(v) } }))} />
                <EditorSlider label="Grano de película" min={0} max={100} step={1} defaultVal={0} value={state.optics.grainIntensity} format={(v) => `${Math.round(v)}%`} onChange={(v) => setState((p) => ({ ...p, optics: { ...p.optics, grainIntensity: Math.round(v) } }))} />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--wm-fg-muted)]">Tamaño grano</span>
                  <div className="flex gap-1.5">
                    {([0, 1] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setState((p) => ({ ...p, optics: { ...p.optics, grainSize: sz } }))}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          state.optics.grainSize === sz ? 'ios-glass-active text-[var(--wm-accent)]' : 'ios-glass-option text-[var(--wm-fg-muted)]'
                        }`}
                      >
                        {sz === 0 ? 'Fino' : 'Medio'}
                      </button>
                    ))}
                  </div>
                </div>
                <EditorSlider label="Nitidez / Microcontraste" min={0} max={100} step={1} defaultVal={0} value={state.optics.sharpness} format={(v) => `${Math.round(v)}%`} onChange={(v) => setState((p) => ({ ...p, optics: { ...p.optics, sharpness: Math.round(v) } }))} />

                <div className="pt-2 border-t border-[var(--wm-divider)] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Recetas rápidas</span>
                    <button
                      type="button"
                      onClick={() => setRecipeModalOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ios-glass-option text-[11px] font-semibold text-[var(--wm-accent)] cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Guardar receta</span>
                    </button>
                  </div>
                  {recipes.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {recipes.map((r) => (
                        <div key={r.id} className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full ios-glass-option">
                          <button
                            type="button"
                            onClick={() => {
                              setState((p) => ({ ...r.state, crop: p.crop }));
                              setToast(`Receta "${r.name}" aplicada`);
                            }}
                            className="text-xs font-medium cursor-pointer"
                          >
                            {r.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = recipes.filter((x) => x.id !== r.id);
                              setRecipes(next);
                              saveQuickRecipes(next);
                            }}
                            aria-label="Eliminar receta"
                            className="text-[var(--wm-fg-muted)] hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 5. RECORTE */}
            {activeTab === 'crop' && (
              <div className="flex flex-col gap-3.5 justify-center py-1">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {ASPECT_PRESETS.map((a) => {
                    const active = state.crop.aspect === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic(4);
                          setState((p) => ({ ...p, crop: { ...p.crop, aspect: a.id } }));
                        }}
                        className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                          active ? 'ios-glass-active text-[var(--wm-accent)]' : 'ios-glass-option text-[var(--wm-fg-muted)]'
                        }`}
                      >
                        {a.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setState((p) => ({ ...p, crop: { ...p.crop, rotationTurns: (p.crop.rotationTurns + 1) % 4 } }));
                    }}
                    className="min-h-[42px] rounded-full ios-glass-pill text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform"
                  >
                    <RotateCw className="w-4 h-4" />
                    <span>Rotar 90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setState((p) => ({ ...p, crop: { ...p.crop, flipH: !p.crop.flipH } }));
                    }}
                    className={`min-h-[42px] rounded-full text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform ${
                      state.crop.flipH ? 'ios-glass-active text-[var(--wm-accent)]' : 'ios-glass-pill'
                    }`}
                  >
                    <FlipHorizontal2 className="w-4 h-4" />
                    <span>Voltear H</span>
                  </button>
                </div>

                <EditorSlider
                  label="Horizonte"
                  min={-15}
                  max={15}
                  step={0.25}
                  defaultVal={0}
                  value={state.crop.horizonDeg}
                  format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`}
                  onChange={(v) => setState((p) => ({ ...p, crop: { ...p.crop, horizonDeg: v } }))}
                />
              </div>
            )}
          </div>
        </main>

        {/* Floating Bottom Action Dock */}
        <div className="fixed bottom-3.5 left-4 right-4 z-30">
          <div className="max-w-md mx-auto p-1.5 rounded-full ios-glass-strong grid grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setSaveDialogOpen(true)}
              className="min-h-[44px] rounded-full ios-glass-pill text-xs font-semibold cursor-pointer active:scale-95 transition-transform disabled:opacity-50"
            >
              Guardar
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleShare()}
              className="min-h-[44px] rounded-full ios-glass-pill text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleAddWatermark()}
              className="min-h-[44px] rounded-full ios-glass-btn-primary text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Añadir marca</span>
            </button>
          </div>
        </div>

        {/* Save Format Dialog */}
        {saveDialogOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/20 dark:bg-black/40 backdrop-blur-md flex items-center justify-center p-6"
            onClick={() => setSaveDialogOpen(false)}
          >
            <div
              className="w-full max-w-[320px] rounded-[30px] ios-glass-strong p-5 flex flex-col gap-2.5 wm-sheet-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-[15px] font-semibold text-center mb-1">Guardar en calidad original</h3>
              <button
                type="button"
                onClick={() => void handleExportSave(false)}
                className="min-h-[46px] rounded-full ios-glass-btn-primary text-xs font-semibold cursor-pointer"
              >
                JPEG 100% (1:1 original)
              </button>
              <button
                type="button"
                onClick={() => void handleExportSave(true)}
                className="min-h-[46px] rounded-full ios-glass-pill text-xs font-semibold cursor-pointer"
              >
                PNG sin pérdida (1:1 original)
              </button>
              <button
                type="button"
                onClick={() => setSaveDialogOpen(false)}
                className="min-h-[40px] rounded-full text-xs text-[var(--wm-fg-muted)] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Save Recipe Dialog */}
        {recipeModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/20 dark:bg-black/40 backdrop-blur-md flex items-center justify-center p-6"
            onClick={() => setRecipeModalOpen(false)}
          >
            <div
              className="w-full max-w-[320px] rounded-[30px] ios-glass-strong p-5 flex flex-col gap-3 wm-sheet-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-[15px] font-semibold text-center">Guardar receta rápida</h3>
              <input
                type="text"
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Ej. Atardecer cálido"
                className="w-full px-4 py-2.5 rounded-full ios-glass-pill text-sm outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRecipeModalOpen(false)}
                  className="min-h-[42px] rounded-full ios-glass-pill text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveRecipe}
                  className="min-h-[42px] rounded-full ios-glass-btn-primary text-xs font-semibold cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full ios-glass-strong text-xs font-semibold whitespace-nowrap pointer-events-none">
            {toast}
          </div>
        )}
      </div>
    );
  }
);

const RulerSlider: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => {
  const dragRef = useRef<{ x: number; startVal: number } | null>(null);
  const ticks = useMemo(() => Array.from({ length: 51 }, (_, i) => i * 2), []);

  return (
    <div
      className="relative w-full h-[54px] rounded-full ios-glass-strong flex items-center px-4 overflow-hidden touch-none cursor-ew-resize"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { x: e.clientX, startVal: value };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.x;
        const next = Math.max(0, Math.min(100, Math.round(dragRef.current.startVal - dx / 3.6)));
        if (next !== value) {
          if (next % 5 === 0) triggerHaptic(3);
          onChange(next);
        }
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
    >
      <span className="text-[15px] font-bold font-mono-tabular w-9 text-center shrink-0">
        {value}
      </span>
      <div className="relative flex-1 h-full overflow-hidden flex items-center justify-center">
        <div
          className="flex items-center gap-[6px] transition-transform duration-75"
          style={{ transform: `translateX(${(50 - value) * 3.8}px)` }}
        >
          {ticks.map((t) => {
            const major = t % 10 === 0;
            const dist = Math.abs(t - value);
            const alpha = Math.max(0.18, 1 - dist / 42);
            return (
              <span
                key={t}
                className="w-[1.5px] rounded-full bg-current shrink-0"
                style={{ height: major ? 18 : 10, opacity: alpha }}
              />
            );
          })}
        </div>
        <span
          className="absolute left-1/2 -translate-x-1/2 w-[2.5px] h-7 rounded-full pointer-events-none"
          style={{ backgroundColor: 'var(--wm-accent)' }}
        />
      </div>
    </div>
  );
};

const EditorSlider: React.FC<{
  label: string;
  min: number;
  max: number;
  step: number;
  defaultVal: number;
  value: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, min, max, step, defaultVal, value, format, onChange }) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between text-xs">
      <span>{label}</span>
      <button
        type="button"
        onClick={() => {
          triggerHaptic(5);
          onChange(defaultVal);
        }}
        className="font-mono-tabular font-semibold text-[var(--wm-accent)] cursor-pointer"
      >
        {format(value)}
      </button>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onDoubleClick={() => onChange(defaultVal)}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="wm-slider w-full"
    />
  </div>
);
