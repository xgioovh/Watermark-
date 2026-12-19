import React, { useState } from 'react';
import {
  DynamicPalette,
  MediaKind,
  WatermarkFontId,
  WatermarkStyleConfig,
  WatermarkStyleId,
} from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { UIStrings } from '../utils/i18n';
import { MOTION_END_ONLY_STYLES } from '../utils/renderer';

interface EstilosTabProps {
  style: WatermarkStyleConfig;
  palette: DynamicPalette;
  mediaKind: MediaKind;
  logoSize: number;
  t: UIStrings;
  onChange: (next: WatermarkStyleConfig) => void;
  onChangeLogoSize: (size: number) => void;
}

const STYLE_OPTIONS: {
  id: WatermarkStyleId;
  shortLabel: string;
}[] = [
  { id: 'classic_center', shortLabel: 'Clásica' },
  { id: 'compact_corner', shortLabel: 'Esquina' },
  { id: 'lab_bar', shortLabel: 'Barra' },
  { id: 'minimal_bar', shortLabel: 'Minimal' },
  { id: 'passepartout', shortLabel: 'Marco' },
  { id: 'live_moment', shortLabel: 'Live' },
  { id: 'liquid_glass', shortLabel: 'Glass' },
  { id: 'tech_cards', shortLabel: 'Fichas' },
  { id: 'side_rail', shortLabel: 'Lateral' },
  { id: 'gallery_frame', shortLabel: 'Galería' },
  { id: 'center_split', shortLabel: 'Horizonte' },
  { id: 'inline_pro', shortLabel: 'Firma' },
];

const FONT_OPTIONS: {
  id: WatermarkFontId;
  label: string;
  cssFamily: string;
}[] = [
  { id: 'modern_sans', label: 'Geométrica', cssFamily: '"Plus Jakarta Sans", sans-serif' },
  { id: 'editorial_serif', label: 'Editorial', cssFamily: '"Playfair Display", serif' },
  { id: 'condensed', label: 'Condensada', cssFamily: '"Barlow Condensed", sans-serif' },
  { id: 'mono', label: 'Técnica', cssFamily: '"JetBrains Mono", monospace' },
  { id: 'humanist', label: 'Clásica', cssFamily: '"DM Sans", sans-serif' },
];

const NAMED_COLORS: { label: string; hex: string }[] = [
  { label: 'Blanco puro', hex: '#FFFFFF' },
  { label: 'Crema marfil', hex: '#F5F0E6' },
  { label: 'Gris perla', hex: '#D8DCE3' },
  { label: 'Gris titanio', hex: '#5A606B' },
  { label: 'Negro carbón', hex: '#17191C' },
  { label: 'Azul zafiro', hex: '#1B4FD8' },
  { label: 'Cian océano', hex: '#0EA5E9' },
  { label: 'Verde esmeralda', hex: '#0F9D58' },
  { label: 'Verde salvia', hex: '#556B5B' },
  { label: 'Dorado champán', hex: '#D4AF37' },
  { label: 'Naranja ámbar', hex: '#F59E0B' },
  { label: 'Rojo carmesí', hex: '#DC2626' },
  { label: 'Rosa coral', hex: '#F43F5E' },
  { label: 'Morado lavanda', hex: '#8B5CF6' },
];

export const EstilosTab: React.FC<EstilosTabProps> = ({
  style,
  palette,
  mediaKind,
  logoSize,
  t,
  onChange,
  onChangeLogoSize,
}) => {
  const [colorTarget, setColorTarget] = useState<'text' | 'bg'>('text');

  const isBorderless =
    style.styleId === 'classic_center' ||
    style.styleId === 'compact_corner' ||
    style.styleId === 'live_moment' ||
    style.styleId === 'inline_pro';

  const quickColors = [
    { label: 'Rojo clásico', hex: '#E53935' },
    { label: 'Blanco', hex: '#FFFFFF' },
    { label: 'Oscuro', hex: '#17191C' },
    { label: 'Dorado', hex: '#D4AF37' },
    { label: 'Dinámico', hex: palette.lightAccent },
  ];

  const activeTextColor = (style.watermarkColor || '#FFFFFF').toUpperCase();
  const activeBgColor = (style.watermarkBgColor || '#FFFFFF').toUpperCase();
  const activeTargetHex = colorTarget === 'text' ? activeTextColor : activeBgColor;
  const activeIsAutoBg = colorTarget === 'bg' && Boolean(style.useAutoBgColor);
  const isCustomColor =
    !activeIsAutoBg &&
    !NAMED_COLORS.some((p) => p.hex.toUpperCase() === activeTargetHex);

  return (
    <div className="flex flex-col gap-5">
      {/* Horizontal Style Strip */}
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)] mb-2.5">
          {t.style}
        </div>
        <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
          {STYLE_OPTIONS.map((opt) => {
            const active = style.styleId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onChange({ ...style, styleId: opt.id });
                }}
                className={`shrink-0 flex flex-col items-center gap-1.5 px-2.5 py-2 rounded-2xl transition-all min-w-[72px] cursor-pointer border ${
                  active
                    ? 'ios-glass-active text-[var(--wm-fg)]'
                    : 'bg-[var(--wm-input-bg)] border-[var(--wm-glass-card-border)] text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)]'
                }`}
              >
                <StyleMiniGraphic id={opt.id} />
                <span className="text-[11px] font-semibold whitespace-nowrap">
                  {getLocalizedStyleLabel(opt.id, t)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Motion Photo End-Only Reveal */}
      {mediaKind === 'motion_photo' && (
        <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">{t.motionEndOnly}</div>
            <div className="text-xs text-[var(--wm-fg-muted)]">
              {MOTION_END_ONLY_STYLES.includes(style.styleId)
                ? 'Glass, Clásica, Barra, Minimal, Esquina'
                : 'Glass, Clásica, Barra, Minimal, Esquina'}
            </div>
          </div>
          <ToggleSwitch
            checked={
              MOTION_END_ONLY_STYLES.includes(style.styleId) &&
              Boolean(style.motionWatermarkEndOnly)
            }
            onChange={(v) => {
              if (!MOTION_END_ONLY_STYLES.includes(style.styleId)) return;
              triggerHaptic(8);
              onChange({ ...style, motionWatermarkEndOnly: v });
            }}
            ariaLabel={t.motionEndOnly}
          />
        </div>
      )}

      {/* Style 6: Liquid Glass Controls */}
      {style.styleId === 'liquid_glass' && (
        <div className="pt-4 border-t border-[var(--wm-divider)] flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)]">
              {t.glass}
            </span>
            <div className="flex items-center gap-1">
              {[
                { label: 'Suave', r: 24 },
                { label: 'Medio', r: 58 },
                { label: 'Cápsula', r: 100 },
              ].map((preset) => {
                const active = Math.abs(style.glassRadius - preset.r) <= 6;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      onChange({ ...style, glassRadius: preset.r });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      active
                        ? ''
                        : 'bg-black/[0.035] dark:bg-white/[0.05] text-neutral-500 dark:text-neutral-400'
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
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <SliderRow
            label={t.radius}
            valueLabel={`${Math.round(style.glassRadius)}%`}
            min={0}
            max={100}
            step={2}
            value={style.glassRadius}
            onChange={(v) => onChange({ ...style, glassRadius: v })}
          />
          <SliderRow
            label={t.blur}
            valueLabel={`${Math.round(style.glassBlur)} px`}
            min={0}
            max={36}
            step={1}
            value={style.glassBlur}
            onChange={(v) => onChange({ ...style, glassBlur: v })}
          />
          <SliderRow
            label={t.refraction}
            valueLabel={`${Math.round(style.glassRefraction * 100)}%`}
            min={0}
            max={1}
            step={0.05}
            value={style.glassRefraction}
            onChange={(v) => onChange({ ...style, glassRefraction: v })}
          />
          <div>
            <SliderRow
              label={t.glassOpacity}
              valueLabel={`${Math.round(style.glassOpacity * 100)}%`}
              min={0}
              max={1}
              step={0.02}
              value={style.glassOpacity}
              onChange={(v) => onChange({ ...style, glassOpacity: v })}
            />
            <div className="flex items-center gap-1.5 mt-2">
              {[
                { label: 'Transparente', v: 0.02 },
                { label: 'Cristal', v: 0.14 },
                { label: 'Translúcido', v: 0.45 },
                { label: 'Opaco', v: 0.86 },
              ].map((preset) => {
                const active = Math.abs(style.glassOpacity - preset.v) <= 0.05;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      onChange({ ...style, glassOpacity: preset.v });
                    }}
                    className={`flex-1 py-1.5 px-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? ''
                        : 'bg-black/[0.035] dark:bg-white/[0.05] text-neutral-500 dark:text-neutral-400'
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
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Typography & Watermark Color */}
      <div className="pt-4 border-t border-[var(--wm-divider)] flex flex-col gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)] mb-2">
            {t.font}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {FONT_OPTIONS.map((font) => {
              const active = (style.fontFamily || 'modern_sans') === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    onChange({ ...style, fontFamily: font.id });
                  }}
                  className={`min-h-[44px] px-1 py-1.5 rounded-xl text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                    active
                      ? ''
                      : 'bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.07]'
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
                  <span
                    className="text-xs font-bold leading-none"
                    style={{ fontFamily: font.cssFamily }}
                  >
                    Aa
                  </span>
                  <span className="text-[10px] font-medium opacity-80 truncate max-w-full">
                    {font.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)]">
              {t.colors}
            </span>
            <span className="text-[11px] font-mono-tabular text-[var(--wm-fg-subtle)]">
              {activeIsAutoBg ? 'AUTO' : activeTargetHex}
            </span>
          </div>

          {/* Switch between Text Color and Background/Frame Color */}
          <div className="p-1 rounded-2xl ios-glass-card grid grid-cols-2 gap-1 mb-3">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setColorTarget('text');
              }}
              className={`min-h-[36px] rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                colorTarget === 'text'
                  ? 'ios-glass-active text-[var(--wm-fg)]'
                  : 'text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/20 dark:border-white/30"
                style={{ backgroundColor: activeTextColor }}
              />
              <span>{t.textDetails}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setColorTarget('bg');
              }}
              className={`min-h-[36px] rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                colorTarget === 'bg'
                  ? 'ios-glass-active text-[var(--wm-fg)]'
                  : 'text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/20 dark:border-white/30"
                style={{
                  backgroundColor: style.useAutoBgColor
                    ? palette.labAutoBg
                    : activeBgColor,
                }}
              />
              <span>{t.bgFrame}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {colorTarget === 'bg' && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onChange({ ...style, useAutoBgColor: true });
                }}
                className={`min-h-[38px] px-2.5 rounded-xl flex items-center gap-2 text-xs font-medium text-left transition-all cursor-pointer ${
                  activeIsAutoBg
                    ? 'ring-2 ring-neutral-900 dark:ring-white bg-black/[0.04] dark:bg-white/[0.08]'
                    : 'bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.07]'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                  style={{ backgroundColor: palette.labAutoBg }}
                />
                <span className="truncate">{t.autoPhoto}</span>
              </button>
            )}

            {NAMED_COLORS.map((preset) => {
              const active =
                !activeIsAutoBg &&
                activeTargetHex === preset.hex.toUpperCase();
              return (
                <button
                  key={`${colorTarget}-${preset.hex}`}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    if (colorTarget === 'text') {
                      onChange({ ...style, watermarkColor: preset.hex });
                    } else {
                      onChange({
                        ...style,
                        watermarkBgColor: preset.hex,
                        useAutoBgColor: false,
                      });
                    }
                  }}
                  className={`min-h-[38px] px-2.5 rounded-xl flex items-center gap-2 text-xs font-medium text-left transition-all cursor-pointer ${
                    active
                      ? 'ring-2 ring-neutral-900 dark:ring-white bg-black/[0.04] dark:bg-white/[0.08]'
                      : 'bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.07]'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}

            <label
              className={`min-h-[38px] px-2.5 rounded-xl flex items-center gap-2 text-xs font-semibold cursor-pointer relative overflow-hidden transition-all ${
                isCustomColor
                  ? 'ring-2 ring-neutral-900 dark:ring-white bg-black/[0.04] dark:bg-white/[0.08]'
                  : 'border border-dashed border-black/20 dark:border-white/25 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
              }`}
            >
              <span
                className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0 flex items-center justify-center text-[10px] font-bold"
                style={
                  isCustomColor
                    ? { backgroundColor: activeTargetHex }
                    : undefined
                }
              >
                {!isCustomColor ? '+' : ''}
              </span>
              <span className="truncate">{t.createColor}</span>
              <input
                type="color"
                aria-label="Crear color personalizado"
                value={colorTarget === 'text' ? style.watermarkColor || '#FFFFFF' : style.watermarkBgColor || '#FFFFFF'}
                onChange={(e) => {
                  if (colorTarget === 'text') {
                    onChange({ ...style, watermarkColor: e.target.value });
                  } else {
                    onChange({
                      ...style,
                      watermarkBgColor: e.target.value,
                      useAutoBgColor: false,
                    });
                  }
                }}
                className="opacity-0 absolute inset-0 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Borderless Bottom Scrim */}
      {isBorderless && (
        <div className="pt-4 border-t border-[var(--wm-divider)] flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">{t.bottomScrim}</div>
            <div className="text-xs text-[var(--wm-fg-muted)]">
              {t.bottomScrimHint}
            </div>
          </div>
          <ToggleSwitch
            checked={style.showBottomScrim}
            onChange={(v) => {
              triggerHaptic(8);
              onChange({ ...style, showBottomScrim: v });
            }}
            ariaLabel={t.bottomScrim}
          />
        </div>
      )}

      {/* Proportions & Accent */}
      <div className="pt-4 border-t border-[var(--wm-divider)] flex flex-col gap-3.5">
        <SliderRow
          label={t.logoSize}
          valueLabel={`${Math.round(logoSize * 100)}%`}
          min={0.5}
          max={2.6}
          step={0.05}
          value={logoSize}
          onChange={onChangeLogoSize}
        />
        <SliderRow
          label={t.markSize}
          valueLabel={`${Math.round((style.watermarkScale ?? 1) * 100)}%`}
          min={0.65}
          max={1.45}
          step={0.02}
          value={style.watermarkScale ?? 1}
          onChange={(v) => onChange({ ...style, watermarkScale: v })}
        />
        <SliderRow
          label={t.textScale}
          valueLabel={`${Math.round(style.textScale * 100)}%`}
          min={0.75}
          max={1.35}
          step={0.02}
          value={style.textScale}
          onChange={(v) => onChange({ ...style, textScale: v })}
        />
        <SliderRow
          label={t.opacity}
          valueLabel={`${Math.round(style.watermarkOpacity * 100)}%`}
          min={0.35}
          max={1}
          step={0.02}
          value={style.watermarkOpacity}
          onChange={(v) => onChange({ ...style, watermarkOpacity: v })}
        />

        <div className="pt-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)]">
              {t.accentDividers}
            </span>
            <span className="text-[11px] font-mono-tabular text-[var(--wm-fg-subtle)]">
              {style.accentColor.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {quickColors.map((c) => {
              const active = style.accentColor.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    triggerHaptic(6);
                    onChange({ ...style, accentColor: c.hex });
                  }}
                  className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                    active
                      ? 'scale-110 ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-[#07080B]'
                      : 'border-black/15 dark:border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
            <label
              title="Selector de color libre"
              className="w-7 h-7 rounded-full border border-dashed border-black/25 dark:border-white/30 flex items-center justify-center text-xs font-bold cursor-pointer overflow-hidden relative"
            >
              <span>+</span>
              <input
                type="color"
                value={style.accentColor}
                onChange={(e) => onChange({ ...style, accentColor: e.target.value })}
                className="opacity-0 absolute inset-0 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

const StyleMiniGraphic: React.FC<{ id: WatermarkStyleId }> = ({ id }) => {
  const stroke = 'currentColor';
  return (
    <div className="w-11 h-7 rounded-lg bg-black/[0.045] dark:bg-white/[0.07] relative overflow-hidden flex items-end justify-center p-1">
      {id === 'classic_center' && (
        <div className="flex flex-col items-center gap-0.5 mb-0.5">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
          <div className="w-6 h-0.5 rounded-full opacity-75" style={{ backgroundColor: stroke }} />
          <div className="w-4 h-0.5 rounded-full opacity-45" style={{ backgroundColor: stroke }} />
        </div>
      )}
      {id === 'compact_corner' && (
        <div className="w-full flex items-end justify-between px-0.5 pb-0.5">
          <div className="flex flex-col gap-0.5">
            <div className="w-4 h-0.5 rounded-full opacity-80" style={{ backgroundColor: stroke }} />
            <div className="w-5 h-0.5 rounded-full opacity-45" style={{ backgroundColor: stroke }} />
          </div>
          <div className="w-2.5 h-0.5 rounded-full opacity-60" style={{ backgroundColor: stroke }} />
        </div>
      )}
      {id === 'lab_bar' && (
        <div className="w-full h-2.5 bg-white dark:bg-neutral-900 rounded-b-sm flex items-center justify-between px-1 border-t border-black/10 dark:border-white/10">
          <div className="w-3 h-0.5 bg-current opacity-80 rounded-full" />
          <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
          <div className="w-3 h-0.5 bg-current opacity-50 rounded-full" />
        </div>
      )}
      {id === 'minimal_bar' && (
        <div className="w-full h-3 bg-white dark:bg-neutral-900 rounded-b-sm flex items-center justify-between px-1 border-t border-black/10 dark:border-white/10">
          <div className="flex flex-col gap-0.5">
            <div className="w-4 h-[2.5px] bg-current opacity-90 rounded-full" />
            <div className="w-5 h-0.5 bg-current opacity-45 rounded-full" />
          </div>
          <div className="w-2 h-2 rounded-[2px] bg-blue-600 shrink-0" />
        </div>
      )}
      {id === 'passepartout' && (
        <div className="w-full h-full flex flex-col items-center justify-between p-0.5">
          <div className="w-7 h-3.5 rounded-[3px] bg-black/20 dark:bg-white/20" />
          <div className="w-5 h-0.5 rounded-full opacity-70" style={{ backgroundColor: stroke }} />
        </div>
      )}
      {id === 'live_moment' && (
        <div className="flex flex-col items-center gap-0.5 mb-0.5">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
          <div className="px-1 border-l border-t border-red-500 text-[6px] leading-none font-bold">
            Live
          </div>
          <div className="w-5 h-0.5 rounded-full opacity-60" style={{ backgroundColor: stroke }} />
        </div>
      )}
      {id === 'liquid_glass' && (
        <div className="w-full h-2.5 rounded-full bg-white/60 dark:bg-white/20 border border-white/80 flex items-center justify-between px-1 mb-0.5">
          <div className="w-2.5 h-0.5 rounded-full bg-current opacity-80" />
          <div className="w-3 h-0.5 rounded-full bg-current opacity-55" />
        </div>
      )}
      {id === 'tech_cards' && (
        <div className="w-full flex flex-col items-center gap-0.5 pb-0.5">
          <div className="w-5 h-0.5 rounded-full opacity-80" style={{ backgroundColor: stroke }} />
          <div className="flex items-center gap-0.5">
            <div className="w-1.5 h-1.5 rounded-[2px] border border-current opacity-70" />
            <div className="w-1.5 h-1.5 rounded-[2px] border border-current opacity-70" />
            <div className="w-1.5 h-1.5 rounded-[2px] border border-current opacity-70" />
          </div>
        </div>
      )}
      {id === 'side_rail' && (
        <div className="w-full h-full flex items-stretch gap-0.5">
          <div className="w-2 h-full bg-white dark:bg-neutral-900 rounded-l-[3px] flex flex-col items-center justify-between py-0.5 border-r border-black/10 dark:border-white/10">
            <div className="w-0.5 h-1.5 rounded-full opacity-55" style={{ backgroundColor: stroke }} />
            <div className="w-1 h-1 rounded-full bg-red-500" />
          </div>
          <div className="flex-1 rounded-r-[3px] bg-black/15 dark:bg-white/15" />
        </div>
      )}
      {id === 'gallery_frame' && (
        <div className="w-full h-full flex flex-col justify-between p-0.5 bg-white/75 dark:bg-neutral-900/75 rounded-[4px]">
          <div className="w-5 h-0.5 rounded-full opacity-80" style={{ backgroundColor: stroke }} />
          <div className="w-full h-2.5 rounded-[2px] bg-black/20 dark:bg-white/20" />
          <div className="flex items-center justify-between">
            <div className="w-3.5 h-0.5 rounded-full opacity-60" style={{ backgroundColor: stroke }} />
            <div className="w-2 h-0.5 rounded-full opacity-45" style={{ backgroundColor: stroke }} />
          </div>
        </div>
      )}
      {id === 'center_split' && (
        <div className="w-full h-full flex items-center justify-between px-0.5">
          <div className="w-3.5 h-0.5 rounded-full opacity-85" style={{ backgroundColor: stroke }} />
          <div className="w-3.5 h-0.5 rounded-full opacity-70" style={{ backgroundColor: stroke }} />
        </div>
      )}
      {id === 'inline_pro' && (
        <div className="flex flex-col items-center gap-0.5 mb-0.5">
          <div className="flex items-center gap-0.5">
            <div className="w-4 h-[2.5px] rounded-full opacity-90" style={{ backgroundColor: stroke }} />
            <div className="w-[1px] h-2 opacity-55" style={{ backgroundColor: stroke }} />
            <div className="w-2.5 h-1 rounded-[1px] opacity-80" style={{ backgroundColor: stroke }} />
          </div>
          <div className="w-6 h-0.5 rounded-full opacity-45" style={{ backgroundColor: stroke }} />
        </div>
      )}
    </div>
  );
};

function getLocalizedStyleLabel(id: WatermarkStyleId, t: UIStrings): string {
  switch (id) {
    case 'classic_center':
      return t.styleClassic;
    case 'compact_corner':
      return t.styleCorner;
    case 'lab_bar':
      return t.styleBar;
    case 'minimal_bar':
      return t.styleMinimal;
    case 'passepartout':
      return t.styleFrame;
    case 'live_moment':
      return t.styleLive;
    case 'liquid_glass':
      return t.styleGlass;
    case 'tech_cards':
      return t.styleCards;
    case 'side_rail':
      return t.styleRail;
    case 'gallery_frame':
      return t.styleGallery;
    case 'center_split':
      return t.styleSplit;
    case 'inline_pro':
      return t.styleInline;
  }
}

export const SliderRow: React.FC<{
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}> = ({ label, valueLabel, min, max, step, value, onChange }) => (
  <div>
    <div className="flex items-center justify-between mb-1">
      <span className="text-xs font-medium text-[var(--wm-fg-muted)]">
        {label}
      </span>
      <span className="text-xs font-mono-tabular text-[var(--wm-fg-subtle)]">
        {valueLabel}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="wm-slider w-full"
    />
  </div>
);

export const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors p-0.5 ${
      checked ? '' : 'bg-black/15 dark:bg-white/15'
    }`}
    style={checked ? { backgroundColor: 'var(--wm-accent)' } : undefined}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);
