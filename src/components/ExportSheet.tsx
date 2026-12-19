import React from 'react';
import { Check, X } from 'lucide-react';
import { ExportQuality, MediaKind } from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { UIStrings } from '../utils/i18n';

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
  t: UIStrings;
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
  t,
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
            hint: '100% EXIF',
          },
          {
            id: 'photo_png',
            label: 'PNG',
            hint: 'Lossless',
          },
        ]
      : mediaKind === 'motion_photo'
      ? [
          {
            id: 'motion_photo',
            label: 'Motion Photo',
            hint: 'JPEG + MP4',
          },
          {
            id: 'photo_jpeg',
            label: `${t.photo} (JPEG)`,
            hint: t.coverFrame,
          },
          {
            id: 'photo_png',
            label: `${t.photo} (PNG)`,
            hint: 'Lossless',
          },
        ]
      : [
          {
            id: 'motion_photo',
            label: 'Motion Photo',
            hint: 'JPEG + MP4',
          },
          {
            id: 'photo_jpeg',
            label: `${t.coverFrame} (JPEG)`,
            hint: 'JPEG',
          },
          {
            id: 'video_clip',
            label: t.video,
            hint: 'MP4 / WebM',
          },
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/20 dark:bg-black/40 backdrop-blur-md p-0 sm:p-4 select-none"
      onClick={() => {
        if (!isExporting) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-sm rounded-t-[32px] sm:rounded-[32px] ios-glass-strong p-5 sm:p-6 text-[var(--wm-fg)] wm-sheet-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-current opacity-20 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold tracking-tight">
            {actionMode === 'share' ? t.share : t.save}
          </h3>
          {!isExporting && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="min-h-[38px] min-w-[38px] -mr-1 rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {resultInfo ? (
          <div className="py-3 flex flex-col items-center text-center gap-2">
            <div className="w-12 h-12 rounded-full ios-glass-active flex items-center justify-center mb-1 text-[var(--wm-fg)]">
              <Check className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold">{t.ready}</div>
            <div className="text-xs text-[var(--wm-fg-muted)] font-mono-tabular">
              {resultInfo.typeLabel} · {resultInfo.resolution} · {resultInfo.sizeLabel}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full min-h-[48px] rounded-full ios-glass-btn-primary font-semibold text-sm cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        ) : isExporting ? (
          <div className="py-3 flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--wm-fg)]">
              <span>{t.processing}</span>
              <span className="font-mono-tabular">{progressPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--wm-accent)' }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onCancelProcess();
              }}
              className="w-full min-h-[44px] rounded-full ios-glass-pill text-xs font-semibold text-[var(--wm-fg)] cursor-pointer"
            >
              {t.cancel}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Quality Selector */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)] mb-2">
                {t.quality}
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl ios-glass-card">
                {(
                  [
                    { id: 'original', label: t.original, sub: '1:1' },
                    { id: 'high', label: t.high, sub: '2560 px' },
                    { id: 'light', label: t.lightQ, sub: '1440 px' },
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
                      className={`py-2 px-2 rounded-xl text-center transition-all cursor-pointer ${
                        active
                          ? 'ios-glass-active text-[var(--wm-fg)]'
                          : 'text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)]'
                      }`}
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
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)] mb-2">
                {t.format}
              </div>
              <div className="flex flex-col divide-y divide-[var(--wm-divider)] rounded-2xl ios-glass-card overflow-hidden">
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
                      className="px-4 py-3 text-start flex items-center justify-between gap-3 transition-colors cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
                    >
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold truncate ${active ? 'text-[var(--wm-fg)]' : 'text-[var(--wm-fg-muted)]'}`}>
                          {m.label}
                        </div>
                        <div className="text-[11px] text-[var(--wm-fg-subtle)] truncate">
                          {m.hint}
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 shrink-0 text-[var(--wm-accent)]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs text-red-700 dark:text-red-200 bg-red-500/15 border border-red-500/25 rounded-2xl px-3.5 py-2.5">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                onConfirm();
              }}
              className="w-full min-h-[48px] rounded-full ios-glass-btn-primary font-semibold text-sm cursor-pointer transition-transform active:scale-[0.98]"
            >
              {actionMode === 'share' ? t.share : t.save}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
