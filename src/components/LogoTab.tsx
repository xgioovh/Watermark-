import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Plus, Type } from 'lucide-react';
import {
  DynamicPalette,
  LogoConfig,
  LogoPosition,
  PresetLogoId,
  StampWeight,
  WatermarkFontId,
} from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { getProcessedPresetLogo, PRESET_LOGOS } from '../utils/logoTools';
import { SliderRow, ToggleSwitch } from './EstilosTab';

interface LogoTabProps {
  logo: LogoConfig;
  palette: DynamicPalette;
  onChange: (next: LogoConfig) => void;
  onUploadCustomPng: (file: File) => void;
}

export const LogoTab: React.FC<LogoTabProps> = ({
  logo,
  palette,
  onChange,
  onUploadCustomPng,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewDarkBg, setPreviewDarkBg] = useState(true);
  const [presetThumbs, setPresetThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entries: Record<string, string> = {};
      await Promise.all(
        PRESET_LOGOS.map(async (item) => {
          try {
            const res = await getProcessedPresetLogo(item);
            entries[item.id] = res.dataUrl;
          } catch {
            entries[item.id] = item.src;
          }
        })
      );
      if (!cancelled) setPresetThumbs(entries);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeLogoUrl =
    logo.sourceType === 'custom_png' && logo.customPngDataUrl
      ? logo.customPngDataUrl
      : presetThumbs[logo.presetId] ||
        PRESET_LOGOS.find((p) => p.id === logo.presetId)?.src ||
        PRESET_LOGOS[0].src;

  const colorSwatches = [
    { label: 'Rojo clásico', hex: '#E53935' },
    { label: 'Blanco', hex: '#FFFFFF' },
    { label: 'Negro', hex: '#141416' },
    { label: 'Dorado', hex: '#D4AF37' },
    { label: 'Dinámico', hex: palette.lightAccent },
  ];

  const stampFontCss: Record<WatermarkFontId | 'inherit', string> = {
    inherit: 'inherit',
    modern_sans: '"Plus Jakarta Sans", sans-serif',
    editorial_serif: '"Playfair Display", serif',
    condensed: '"Barlow Condensed", sans-serif',
    mono: '"JetBrains Mono", monospace',
    humanist: '"DM Sans", sans-serif',
  };

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) {
            triggerHaptic(10);
            onUploadCustomPng(f);
          }
        }}
      />

      {/* Compact Fixed Preview Box with Light/Dark Contrast Switch */}
      <div
        className={`sticky top-0 z-10 rounded-2xl p-4 border transition-colors flex items-center justify-between gap-3 shadow-sm ${
          previewDarkBg
            ? 'bg-[#1B1D21] text-white border-white/10'
            : 'bg-white text-[#17191C] border-black/10'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {logo.position !== 'hidden' ? (
            <>
              {logo.sourceType !== 'text_only' && (
                <div
                  className="flex items-center justify-center shrink-0"
                  style={{ opacity: logo.opacity }}
                >
                  <TintedLogoPreview
                    src={activeLogoUrl}
                    monochrome={logo.monochromeCustomPng}
                    color={logo.color}
                    heightPx={Math.min(64, Math.round(24 * logo.size))}
                  />
                </div>
              )}
              {logo.sourceType !== 'text_only' &&
                logo.showStampText &&
                logo.stampText.trim() &&
                logo.showDivider &&
                logo.position !== 'no_divider' && (
                  <div
                    className={`h-7 w-px ${
                      previewDarkBg ? 'bg-white/25' : 'bg-black/20'
                    }`}
                  />
                )}
              {(logo.sourceType === 'text_only' || logo.showStampText) && (
                <span
                  className={`text-base tracking-wide truncate ${
                    logo.stampWeight === 'light'
                      ? 'font-normal'
                      : logo.stampWeight === 'bold'
                      ? 'font-bold'
                      : 'font-semibold'
                  }`}
                  style={{
                    fontFamily: stampFontCss[logo.stampFont || 'inherit'],
                    color: logo.monochromeCustomPng ? logo.color : undefined,
                  }}
                >
                  {logo.stampText || 'PRO'}
                </span>
              )}
            </>
          ) : (
            <span className="text-xs opacity-60">Logo oculto</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setPreviewDarkBg((v) => !v)}
          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold shrink-0 border cursor-pointer ${
            previewDarkBg
              ? 'bg-white/10 border-white/15 text-white'
              : 'bg-black/5 border-black/10 text-neutral-800'
          }`}
        >
          {previewDarkBg ? 'Fondo oscuro' : 'Fondo claro'}
        </button>
      </div>

      {/* Logos Grid + Dotted "+ PNG" Button */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08]">
        <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-3">
          logos
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
          {PRESET_LOGOS.map((item) => {
            const active =
              logo.sourceType === 'preset' && logo.presetId === item.id;
            const thumbSrc = presetThumbs[item.id] || item.src;
            const needsDarkCell =
              item.id === 'leica_white' ||
              item.id === 'hasselblad' ||
              item.id === 'sony';
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  triggerHaptic(6);
                  onChange({
                    ...logo,
                    sourceType: 'preset',
                    presetId: item.id as PresetLogoId,
                    monochromeCustomPng: false,
                    position: logo.position === 'hidden' ? 'auto' : logo.position,
                  });
                }}
                className={`h-14 rounded-2xl flex flex-col items-center justify-center p-2 border transition-all cursor-pointer ${
                  needsDarkCell
                    ? 'bg-[#1D1F24] border-white/10'
                    : 'bg-black/[0.03] dark:bg-white/[0.07] border-black/[0.07] dark:border-white/[0.1]'
                } ${
                  active
                    ? 'ring-2 ring-offset-2 dark:ring-offset-[#191B1F] border-transparent scale-[1.03]'
                    : 'hover:scale-[1.02]'
                }`}
                style={
                  active
                    ? { outlineColor: 'var(--wm-accent)' }
                    : undefined
                }
              >
                <img
                  src={thumbSrc}
                  alt={item.label}
                  className="max-w-full max-h-full object-contain"
                />
              </button>
            );
          })}

          {logo.customPngDataUrl && (
            <button
              type="button"
              title="PNG importado"
              onClick={() =>
                onChange({
                  ...logo,
                  sourceType: 'custom_png',
                  position: logo.position === 'hidden' ? 'auto' : logo.position,
                })
              }
              className={`h-14 rounded-2xl flex items-center justify-center p-2 border overflow-hidden cursor-pointer bg-black/[0.03] dark:bg-white/[0.07] ${
                logo.sourceType === 'custom_png'
                  ? 'ring-2 ring-offset-2 border-transparent dark:ring-offset-[#191B1F]'
                  : 'border-black/15 dark:border-white/15'
              }`}
            >
              <img
                src={logo.customPngDataUrl}
                alt="PNG propio"
                className="max-w-full max-h-full object-contain"
              />
            </button>
          )}

          <button
            type="button"
            title="Escribir nombre como logo"
            onClick={() => {
              triggerHaptic(6);
              onChange({
                ...logo,
                sourceType: 'text_only',
                showStampText: true,
                position: logo.position === 'hidden' ? 'auto' : logo.position,
              });
            }}
            className={`h-14 rounded-2xl border flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
              logo.sourceType === 'text_only'
                ? 'ring-2 ring-offset-2 border-transparent dark:ring-offset-[#191B1F] bg-black/[0.04] dark:bg-white/[0.08]'
                : 'border-black/15 dark:border-white/20 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
            }`}
          >
            <Type className="w-4 h-4" />
            <span>Texto</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-14 rounded-2xl border border-dashed border-black/25 dark:border-white/25 flex items-center justify-center gap-1 text-xs font-semibold hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>PNG</span>
          </button>
        </div>

        {/* Monochrome tint & Local Background Removal */}
        <div className="mt-4 pt-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium">Recolorear en un solo tono</span>
            <ToggleSwitch
              checked={logo.monochromeCustomPng}
              onChange={(v) => onChange({ ...logo, monochromeCustomPng: v })}
              ariaLabel="Recolorear logo en un solo tono"
            />
          </div>

          {logo.sourceType === 'custom_png' && logo.customPngDataUrl && (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Eraser className="w-4 h-4 text-neutral-500" />
                  <div>
                    <div className="text-xs font-medium">Quitar fondo sólido</div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Respeta PNGs que ya tienen transparencia
                    </div>
                  </div>
                </div>
                <ToggleSwitch
                  checked={logo.removeBackground}
                  onChange={(v) => {
                    triggerHaptic(8);
                    onChange({ ...logo, removeBackground: v });
                  }}
                  ariaLabel="Quitar fondo sólido"
                />
              </div>

              {logo.removeBackground && (
                <SliderRow
                  label="Tolerancia de fondo"
                  valueLabel={`${logo.bgTolerance}`}
                  min={5}
                  max={90}
                  step={1}
                  value={logo.bgTolerance}
                  onChange={(v) => onChange({ ...logo, bgTolerance: v })}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Color Palette */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Color del logo (tinte)
          </span>
          <span className="text-xs font-mono-tabular text-neutral-400">
            {logo.monochromeCustomPng ? logo.color.toUpperCase() : 'ORIGINAL'}
          </span>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              onChange({ ...logo, monochromeCustomPng: false });
            }}
            className={`px-3 h-8 rounded-full text-[11px] font-semibold border cursor-pointer ${
              !logo.monochromeCustomPng
                ? 'border-transparent'
                : 'border-black/15 dark:border-white/20'
            }`}
            style={
              !logo.monochromeCustomPng
                ? {
                    backgroundColor: 'var(--wm-accent-soft)',
                    color: 'var(--wm-accent)',
                  }
                : undefined
            }
          >
            Original
          </button>

          {colorSwatches.map((s) => {
            const active =
              logo.monochromeCustomPng &&
              logo.color.toLowerCase() === s.hex.toLowerCase();
            return (
              <button
                key={s.label}
                type="button"
                title={s.label}
                onClick={() => {
                  triggerHaptic(6);
                  onChange({
                    ...logo,
                    monochromeCustomPng: true,
                    color: s.hex,
                  });
                }}
                className={`w-8 h-8 rounded-full border transition-transform cursor-pointer ${
                  active
                    ? 'scale-110 ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-[#191B1F]'
                    : 'border-black/15 dark:border-white/20 hover:scale-105'
                }`}
                style={{ backgroundColor: s.hex }}
              />
            );
          })}
          <label className="w-8 h-8 rounded-full border border-dashed border-black/25 dark:border-white/30 flex items-center justify-center text-xs font-bold cursor-pointer overflow-hidden relative">
            <span>+</span>
            <input
              type="color"
              value={logo.color}
              onChange={(e) =>
                onChange({
                  ...logo,
                  monochromeCustomPng: true,
                  color: e.target.value,
                })
              }
              className="opacity-0 absolute inset-0 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Written Logo Name & Independent Font Builder */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-3">
        <div>
          <label
            htmlFor="logo-written-name"
            className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1"
          >
            Nombre escrito del logo (separado del dispositivo)
          </label>
          <input
            id="logo-written-name"
            type="text"
            maxLength={24}
            value={logo.stampText}
            placeholder="Ej. LEICA, STUDIO, Mi Marca"
            onChange={(e) => onChange({ ...logo, stampText: e.target.value })}
            className="w-full px-3 py-2 text-sm font-semibold rounded-xl bg-black/[0.04] dark:bg-white/[0.06] outline-none"
          />
        </div>

        {logo.sourceType !== 'text_only' && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium">Mostrar texto junto al logo</span>
            <ToggleSwitch
              checked={Boolean(logo.showStampText)}
              onChange={(v) => onChange({ ...logo, showStampText: v })}
              ariaLabel="Mostrar texto escrito junto al logo"
            />
          </div>
        )}

        <div>
          <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
            Fuente del nombre del logo (independiente)
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'inherit', label: 'Igual al estilo' },
                { id: 'modern_sans', label: 'Geométrica' },
                { id: 'editorial_serif', label: 'Editorial' },
                { id: 'condensed', label: 'Condensada' },
                { id: 'mono', label: 'Técnica' },
                { id: 'humanist', label: 'Clásica' },
              ] as { id: WatermarkFontId | 'inherit'; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onChange({ ...logo, stampFont: f.id });
                }}
                className={`py-2 px-1.5 rounded-xl text-[11px] font-medium border cursor-pointer truncate ${
                  (logo.stampFont || 'inherit') === f.id
                    ? 'border-transparent'
                    : 'border-black/[0.06] dark:border-white/[0.08]'
                }`}
                style={
                  (logo.stampFont || 'inherit') === f.id
                    ? {
                        backgroundColor: 'var(--wm-accent-soft)',
                        color: 'var(--wm-accent)',
                      }
                    : undefined
                }
              >
                <span style={{ fontFamily: stampFontCss[f.id] }}>{f.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium">Línea divisoria vertical</span>
          <ToggleSwitch
            checked={logo.showDivider}
            onChange={(v) => onChange({ ...logo, showDivider: v })}
            ariaLabel="Mostrar línea divisoria"
          />
        </div>

        <div>
          <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
            Peso tipográfico
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'light', label: 'Ligero' },
                { id: 'medium', label: 'Medio' },
                { id: 'bold', label: 'Negrita' },
              ] as { id: StampWeight; label: string }[]
            ).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onChange({ ...logo, stampWeight: w.id })}
                className={`py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                  logo.stampWeight === w.id
                    ? 'border-transparent'
                    : 'border-black/[0.06] dark:border-white/[0.08]'
                }`}
                style={
                  logo.stampWeight === w.id
                    ? {
                        backgroundColor: 'var(--wm-accent-soft)',
                        color: 'var(--wm-accent)',
                      }
                    : undefined
                }
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Size, Opacity & Position */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-3.5">
        <SliderRow
          label="Tamaño"
          valueLabel={`${Math.round(logo.size * 100)}%`}
          min={0.5}
          max={2.6}
          step={0.05}
          value={logo.size}
          onChange={(v) => onChange({ ...logo, size: v })}
        />
        <SliderRow
          label="Opacidad"
          valueLabel={`${Math.round(logo.opacity * 100)}%`}
          min={0.2}
          max={1}
          step={0.02}
          value={logo.opacity}
          onChange={(v) => onChange({ ...logo, opacity: v })}
        />

        <div>
          <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
            Posición y visibilidad
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {(
              [
                { id: 'auto', label: 'Según estilo' },
                { id: 'left_of_model', label: 'Junto al modelo' },
                { id: 'top_center', label: 'Centrado superior' },
                { id: 'no_divider', label: 'Sin divisor' },
                { id: 'hidden', label: 'Oculto' },
              ] as { id: LogoPosition; label: string }[]
            ).map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onChange({ ...logo, position: pos.id });
                }}
                className={`py-2 px-2.5 rounded-xl text-xs font-medium border cursor-pointer ${
                  logo.position === pos.id
                    ? 'border-transparent'
                    : 'border-black/[0.06] dark:border-white/[0.08]'
                }`}
                style={
                  logo.position === pos.id
                    ? {
                        backgroundColor: 'var(--wm-accent-soft)',
                        color: 'var(--wm-accent)',
                      }
                    : undefined
                }
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const TintedLogoPreview: React.FC<{
  src: string;
  monochrome: boolean;
  color: string;
  heightPx: number;
}> = ({ src, monochrome, color, heightPx }) => {
  if (!monochrome) {
    return (
      <img
        src={src}
        alt="Logo"
        style={{ height: `${heightPx}px` }}
        className="w-auto max-w-[160px] object-contain"
      />
    );
  }
  return (
    <div className="relative inline-flex items-center" style={{ height: `${heightPx}px` }}>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        style={{ height: `${heightPx}px` }}
        className="w-auto max-w-[160px] object-contain opacity-0 pointer-events-none select-none"
      />
      <div
        aria-label="Logo"
        className="absolute inset-0"
        style={{
          backgroundColor: color,
          WebkitMaskImage: `url(${src})`,
          maskImage: `url(${src})`,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
        }}
      />
    </div>
  );
};
