import React from 'react';
import { Check, X } from 'lucide-react';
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
            label: 'JPEG',
            hint: '100% con metadatos EXIF',
          },
          {
            id: 'photo_png',
            label: 'PNG',
            hint: 'Sin pérdida de compresión',
          },
        ]
      : mediaKind === 'motion_photo'
      ? [
          {
            id: 'motion_photo',
            label: 'Foto en movimiento',
            hint: 'JPEG con clip MP4 integrado',
          },
          {
            id: 'photo_jpeg',
            label: 'Solo foto (JPEG)',
            hint: 'Portada seleccionada',
          },
          {
            id: 'photo_png',
            label: 'Solo foto (PNG)',
            hint: 'Portada sin pérdida',
          },
        ]
      : [
          {
            id: 'motion_photo',
            label: 'Foto en movimiento',
            hint: 'Portada JPEG + clip integrado',
          },
          {
            id: 'photo_jpeg',
            label: 'Solo portada (JPEG)',
            hint: 'Fotograma elegido',
          },
          {
            id: 'video_clip',
            label: 'Video con marca',
            hint: 'Clip recortado completo',
          },
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4 select-none"
      onClick={() => {
        if (!isExporting) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#FAF9F6] dark:bg-[#191B1F] p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/15 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold tracking-tight">
            {actionMode === 'share' ? 'Compartir' : 'Guardar'}
          </h3>
          {!isExporting && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="min-h-[40px] min-w-[40px] -mr-2 rounded-full flex items-center justify-center text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          )}
        </div>

        {resultInfo ? (
          <div className="py-3 flex flex-col items-center text-center gap-2">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center mb-1"
              style={{
                backgroundColor: 'var(--wm-accent-soft)',
                color: 'var(--wm-accent)',
              }}
            >
              <Check className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold">Listo</div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular">
              {resultInfo.typeLabel} · {resultInfo.resolution} · {resultInfo.sizeLabel}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full min-h-[44px] rounded-xl font-medium text-sm cursor-pointer"
              style={{
                backgroundColor: 'var(--wm-accent)',
                color: 'var(--wm-accent-ink)',
              }}
            >
              Cerrar
            </button>
          </div>
        ) : isExporting ? (
          <div className="py-3 flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Procesando...</span>
              <span className="font-mono-tabular">{progressPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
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
              className="w-full min-h-[44px] rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Quality Selector */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2">
                Calidad
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'original', label: 'Original', sub: '1:1' },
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
                      className={`py-2 px-2 rounded-xl text-center transition-colors cursor-pointer ${
                        active
                          ? ''
                          : 'bg-black/[0.035] dark:bg-white/[0.05] text-neutral-600 dark:text-neutral-300'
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
                      <div className="text-xs font-semibold">{q.label}</div>
                      <div className="text-[10px] opacity-70">{q.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Output Format */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2">
                Formato
              </div>
              <div className="flex flex-col divide-y divide-black/[0.05] dark:divide-white/[0.06] rounded-xl bg-black/[0.025] dark:bg-white/[0.035] overflow-hidden">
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
                      className="px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0">
                        <div
                          className="text-xs font-semibold truncate"
                          style={active ? { color: 'var(--wm-accent)' } : undefined}
                        >
                          {m.label}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {m.hint}
                        </div>
                      </div>
                      {active && (
                        <Check
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--wm-accent)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 rounded-xl px-3 py-2">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                onConfirm();
              }}
              className="w-full min-h-[46px] rounded-xl font-semibold text-sm cursor-pointer transition-opacity active:opacity-90"
              style={{
                backgroundColor: 'var(--wm-accent)',
                color: 'var(--wm-accent-ink)',
              }}
            >
              {actionMode === 'share' ? 'Compartir' : 'Guardar'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
