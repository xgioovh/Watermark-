import React from 'react';
import { CheckCircle2, Download, Share2, X } from 'lucide-react';
import { ExportQuality, MediaKind } from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';

export type ExportOutputMode =
  | 'photo_jpeg'
  | 'photo_png'
  | 'motion_photo'
  | 'video_clip';

interface ExportSheetProps {
  open: boolean;
  actionMode: 'save' | 'share';
  mediaKind: MediaKind;
  quality: ExportQuality;
  outputMode: ExportOutputMode;
  isExporting: boolean;
  progressPct: number;
  resultInfo: {
    typeLabel: string;
    resolution: string;
    sizeLabel: string;
  } | null;
  errorMsg: string | null;
  onChangeQuality: (q: ExportQuality) => void;
  onChangeOutputMode: (m: ExportOutputMode) => void;
  onConfirm: () => void;
  onCancelProcess: () => void;
  onClose: () => void;
}

export const ExportSheet: React.FC<ExportSheetProps> = ({
  open,
  actionMode,
  mediaKind,
  quality,
  outputMode,
  isExporting,
  progressPct,
  resultInfo,
  errorMsg,
  onChangeQuality,
  onChangeOutputMode,
  onConfirm,
  onCancelProcess,
  onClose,
}) => {
  if (!open) return null;

  const modes: { id: ExportOutputMode; label: string; hint: string }[] =
    mediaKind === 'photo'
      ? [
          {
            id: 'photo_jpeg',
            label: 'JPEG (100% / EXIF)',
            hint: 'Ideal para galería y conservar metadatos',
          },
          {
            id: 'photo_png',
            label: 'PNG (Sin pérdida)',
            hint: 'Máxima fidelidad sin compresión',
          },
        ]
      : mediaKind === 'motion_photo'
      ? [
          {
            id: 'motion_photo',
            label: 'Guardar como foto en movimiento',
            hint: 'JPEG con XMP y clip MP4 procesado al final',
          },
          {
            id: 'photo_jpeg',
            label: 'Guardar solo foto fija (JPEG)',
            hint: 'Portada seleccionada en máxima nitidez',
          },
          {
            id: 'photo_png',
            label: 'Guardar solo foto fija (PNG)',
            hint: 'Portada sin pérdida',
          },
        ]
      : [
          {
            id: 'motion_photo',
            label: 'Guardar como Foto en Movimiento',
            hint: 'Portada JPEG + clip recortado incrustado',
          },
          {
            id: 'photo_jpeg',
            label: 'Guardar solo portada (Foto)',
            hint: 'Fotograma elegido en calidad completa',
          },
          {
            id: 'video_clip',
            label: 'Guardar solo clip con marca (Video)',
            hint: 'Fragmento recortado con marca en cada fotograma',
          },
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => {
        if (!isExporting) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FAF9F6] dark:bg-[#191B1F] border border-black/10 dark:border-white/10 p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/15 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold tracking-tight">
            {actionMode === 'share' ? 'Compartir resultado' : 'Guardar en dispositivo'}
          </h3>
          {!isExporting && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Result Summary if finished */}
        {resultInfo ? (
          <div className="py-4 flex flex-col items-center text-center gap-2">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center mb-1"
              style={{
                backgroundColor: 'var(--wm-accent-soft)',
                color: 'var(--wm-accent)',
              }}
            >
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="text-base font-semibold">Archivo listo</div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
              {resultInfo.typeLabel} · {resultInfo.resolution} · {resultInfo.sizeLabel}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full min-h-[46px] rounded-full font-semibold text-sm cursor-pointer"
              style={{
                backgroundColor: 'var(--wm-accent)',
                color: 'var(--wm-accent-ink)',
              }}
            >
              Listo
            </button>
          </div>
        ) : isExporting ? (
          <div className="py-4 flex flex-col gap-4">
            <div className="flex items-center justify-between text-sm font-medium">
              <span>Renderizando fotogramas...</span>
              <span className="font-mono-tabular">{progressPct}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: 'var(--wm-accent)',
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onCancelProcess();
              }}
              className="w-full min-h-[44px] rounded-full border border-black/15 dark:border-white/15 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Quality Selector */}
            <div>
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                Calidad de salida
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'original', label: 'Original', sub: '1:1 real' },
                    { id: 'high', label: 'Alta', sub: '2560 px' },
                    { id: 'light', label: 'Ligera', sub: '1440 px' },
                  ] as { id: ExportQuality; label: string; sub: string }[]
                ).map((q) => {
                  const active = quality === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        onChangeQuality(q.id);
                      }}
                      className={`py-2.5 px-2 rounded-2xl border text-center transition-all cursor-pointer ${
                        active
                          ? 'border-transparent'
                          : 'border-black/[0.08] dark:border-white/[0.1] bg-white/60 dark:bg-white/[0.03]'
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--wm-accent-soft)',
                              color: 'var(--wm-accent)',
                              boxShadow: 'inset 0 0 0 1.5px var(--wm-accent)',
                            }
                          : undefined
                      }
                    >
                      <div className="text-xs font-bold">{q.label}</div>
                      <div className="text-[10px] opacity-75">{q.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Output Format / Mode */}
            <div>
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                Formato de exportación
              </div>
              <div className="flex flex-col gap-2">
                {modes.map((m) => {
                  const active = outputMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        onChangeOutputMode(m.id);
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-transparent'
                          : 'border-black/[0.07] dark:border-white/[0.08] bg-white/60 dark:bg-white/[0.03]'
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--wm-accent-soft)',
                              color: 'var(--wm-accent)',
                              boxShadow: 'inset 0 0 0 1.5px var(--wm-accent)',
                            }
                          : undefined
                      }
                    >
                      <div className="text-xs font-bold">{m.label}</div>
                      <div className="text-[11px] opacity-75 mt-0.5">{m.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                onConfirm();
              }}
              className="w-full min-h-[48px] rounded-full font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              style={{
                backgroundColor: 'var(--wm-accent)',
                color: 'var(--wm-accent-ink)',
              }}
            >
              {actionMode === 'share' ? (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Compartir ahora</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Guardar archivo</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
