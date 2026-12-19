import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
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
import { UIStrings } from '../utils/i18n';
import { getProcessedPresetLogo, PRESET_LOGOS } from '../utils/logoTools';
import { pickMediaFromNativeGallery } from '../utils/nativeGallery';
import { SliderRow, ToggleSwitch } from './EstilosTab';

interface LogoTabProps {
  logo: LogoConfig;
  palette: DynamicPalette;
  t: UIStrings;
  onChange: (next: LogoConfig) => void;
  onUploadCustomPng: (file: File) => void;
}

export const LogoTab: React.FC<LogoTabProps> = ({
  logo,
  palette,
  t,
  onChange,
  onUploadCustomPng,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const handleOpenPngPicker = async () => {
    triggerHaptic(8);
    if (Capacitor.isNativePlatform()) {
      try {
        const picked = await pickMediaFromNativeGallery('photo');
        if (picked) {
          onUploadCustomPng(picked);
        }
      } catch {
        // Ignore if cancelled or unavailable
      }
      return;
    }
    fileInputRef.current?.click();
  };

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
    <div className="flex flex-col gap-5">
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

      {/* Logos Grid */}
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)] mb-2.5">
          {t.logos}
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
          {PRESET_LOGOS.map((item) => {
            const active =
              logo.sourceType === 'preset' && logo.presetId === item.id;
            const thumbSrc = presetThumbs[item.id] || item.src;
            const needsDarkCell =
              item.id === 'leica_white' || item.id === 'hasselblad';
            const needsLightCell =
              item.id === 'apple' ||
              item.id === 'canon_black' ||
              item.id === 'poco' ||
              item.id === 'google_pixel' ||
              item.id === 'samsung' ||
              item.id === 'huawei' ||
              item.id === 'sony' ||
              item.id === 'nothing' ||
              item.id === 'asus' ||
              item.id === 'nokia' ||
              item.id === 'oppo' ||
              item.id === 'vivo';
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
                className={`h-13 rounded-2xl flex items-center justify-center p-2 transition-all cursor-pointer border ${
                  needsDarkCell
                    ? 'bg-neutral-900/90 border-white/15'
                    : needsLightCell
                    ? 'bg-white/92 dark:bg-white/88 border-black/10 dark:border-white/30'
                    : 'bg-black/[0.045] dark:bg-white/[0.09] border-[var(--wm-glass-card-border)]'
                } ${
                  active
                    ? 'scale-[1.03]'
                    : 'hover:scale-[1.02]'
                }`}
                style={
                  active
                    ? { boxShadow: '0 0 0 2px var(--wm-accent), 0 6px 18px rgba(var(--wm-orb-1), 0.25)' }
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
              className={`h-13 rounded-2xl flex items-center justify-center p-2 overflow-hidden cursor-pointer bg-black/[0.035] dark:bg-white/[0.06] ${
                logo.sourceType === 'custom_png'
                  ? 'ring-2 ring-offset-2 dark:ring-offset-[#07080B]'
                  : ''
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
            className={`h-13 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer bg-black/[0.035] dark:bg-white/[0.05] ${
              logo.sourceType === 'text_only'
                ? 'ring-2 ring-offset-2 dark:ring-offset-[#07080B]'
                : ''
            }`}
          >
            <Type className="w-4 h-4" />
            <span>{t.text}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenPngPicker}
            className="h-13 rounded-2xl border border-dashed border-black/20 dark:border-white/20 flex items-center justify-center gap-1 text-xs font-semibold hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Color & Transparency */}
      <div className="pt-4 border-t border-[var(--wm-divider)] flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium">{t.recolorMono}</span>
          <ToggleSwitch
            checked={logo.monochromeCustomPng}
            onChange={(v) => onChange({ ...logo, monochromeCustomPng: v })}
            ariaLabel={t.recolorMono}
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              onChange({ ...logo, monochromeCustomPng: false });
            }}
            className={`px-3 h-7 rounded-full text-[11px] font-semibold cursor-pointer ${
              !logo.monochromeCustomPng
                ? ''
                : 'bg-black/[0.05] dark:bg-white/[0.06] text-[var(--wm-fg-muted)]'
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
            {t.original}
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
                className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                  active
                    ? 'scale-110 ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-[#07080B]'
                    : 'border-black/15 dark:border-white/20 hover:scale-105'
                }`}
                style={{ backgroundColor: s.hex }}
              />
            );
          })}
          <label className="w-7 h-7 rounded-full border border-dashed border-black/25 dark:border-white/30 flex items-center justify-center text-xs font-bold cursor-pointer overflow-hidden relative">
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

        {logo.sourceType === 'custom_png' && logo.customPngDataUrl && (
          <div className="pt-2 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Eraser className="w-4 h-4 text-neutral-500" />
                <span className="text-xs font-medium">{t.removeSolidBg}</span>
              </div>
              <ToggleSwitch
                checked={logo.removeBackground}
                onChange={(v) => {
                  triggerHaptic(8);
                  onChange({ ...logo, removeBackground: v });
                }}
                ariaLabel={t.removeSolidBg}
              />
            </div>

            {logo.removeBackground && (
              <SliderRow
                label={t.tolerance}
                valueLabel={`${logo.bgTolerance}`}
                min={5}
                max={90}
                step={1}
                value={logo.bgTolerance}
                onChange={(v) => onChange({ ...logo, bgTolerance: v })}
              />
            )}
          </div>
        )}
      </div>

      {/* Written Logo Name */}
      <div className="pt-4 border-t border-[var(--wm-divider)] flex flex-col gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)]">
          {t.logoName}
        </div>

        <input
          id="logo-written-name"
          type="text"
          maxLength={24}
          value={logo.stampText}
          placeholder="Ej. LEICA, STUDIO"
          onChange={(e) => onChange({ ...logo, stampText: e.target.value })}
          className="w-full px-3 py-2 text-sm font-semibold rounded-xl bg-[var(--wm-input-bg)] outline-none"
        />

        {logo.sourceType !== 'text_only' && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium">{t.showTextWithLogo}</span>
            <ToggleSwitch
              checked={Boolean(logo.showStampText)}
              onChange={(v) => onChange({ ...logo, showStampText: v })}
              ariaLabel={t.showTextWithLogo}
            />
          </div>
        )}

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
              className={`py-2 px-1.5 rounded-xl text-[11px] font-medium cursor-pointer truncate ${
                (logo.stampFont || 'inherit') === f.id
                  ? ''
                  : 'bg-black/[0.03] dark:bg-white/[0.04]'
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

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium">{t.dividerLine}</span>
          <ToggleSwitch
            checked={logo.showDivider}
            onChange={(v) => onChange({ ...logo, showDivider: v })}
            ariaLabel={t.dividerLine}
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'light', label: 'Light' },
              { id: 'medium', label: 'Medium' },
              { id: 'bold', label: 'Bold' },
            ] as { id: StampWeight; label: string }[]
          ).map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onChange({ ...logo, stampWeight: w.id })}
              className={`py-2 rounded-xl text-xs font-medium cursor-pointer ${
                logo.stampWeight === w.id
                  ? ''
                  : 'bg-[var(--wm-input-bg)]'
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

      {/* Size, Opacity & Position */}
      <div className="pt-4 border-t border-[var(--wm-divider)] flex flex-col gap-3.5">
        <SliderRow
          label={t.size}
          valueLabel={`${Math.round(logo.size * 100)}%`}
          min={0.5}
          max={2.6}
          step={0.05}
          value={logo.size}
          onChange={(v) => onChange({ ...logo, size: v })}
        />
        <SliderRow
          label={t.opacity}
          valueLabel={`${Math.round(logo.opacity * 100)}%`}
          min={0.2}
          max={1}
          step={0.02}
          value={logo.opacity}
          onChange={(v) => onChange({ ...logo, opacity: v })}
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {(
            [
              { id: 'auto', label: 'Según estilo' },
              { id: 'left_of_model', label: 'Junto al modelo' },
              { id: 'top_center', label: 'Superior' },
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
              className={`py-2 px-2.5 rounded-xl text-xs font-medium cursor-pointer ${
                logo.position === pos.id
                  ? ''
                  : 'bg-black/[0.03] dark:bg-white/[0.04]'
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
  );
};
