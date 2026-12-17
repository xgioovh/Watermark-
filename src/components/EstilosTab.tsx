import React from 'react';
import {
  DynamicPalette,
  MediaKind,
  WatermarkFontId,
  WatermarkStyleConfig,
  WatermarkStyleId,
} from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { MOTION_END_ONLY_STYLES } from '../utils/renderer';

interface EstilosTabProps {
  style: WatermarkStyleConfig;
  palette: DynamicPalette;
  mediaKind: MediaKind;
  logoSize: number;
  onChange: (next: WatermarkStyleConfig) => void;
  onChangeLogoSize: (size: number) => void;
}

const STYLE_OPTIONS: {
  id: WatermarkStyleId;
  shortLabel: string;
  desc: string;
}[] = [
  { id: 'classic_center', shortLabel: 'Clásica', desc: 'Flotante central' },
  { id: 'compact_corner', shortLabel: 'Esquina', desc: 'Compacta inferior' },
  { id: 'lab_bar', shortLabel: 'Barra', desc: 'Franja inferior' },
  { id: 'passepartout', shortLabel: 'Marco', desc: 'Fondo difuminado' },
  { id: 'live_moment', shortLabel: 'Live', desc: 'Corchetes editorial' },
  { id: 'liquid_glass', shortLabel: 'Glass', desc: 'Cristal líquido' },
  { id: 'tech_cards', shortLabel: 'Fichas', desc: 'Tarjetas técnicas' },
  { id: 'side_rail', shortLabel: 'Lateral', desc: 'Barra vertical' },
  { id: 'gallery_frame', shortLabel: 'Galería', desc: 'Marco editorial' },
  { id: 'center_split', shortLabel: 'Horizonte', desc: 'Centro dividido' },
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

const WATERMARK_COLOR_PRESETS = [
  { label: 'Blanco', hex: '#FFFFFF' },
  { label: 'Gris oscuro', hex: '#24262B' },
];

export const EstilosTab: React.FC<EstilosTabProps> = ({
  style,
  palette,
  mediaKind,
  logoSize,
  onChange,
  onChangeLogoSize,
}) => {
  const isBorderless =
    style.styleId === 'classic_center' ||
    style.styleId === 'compact_corner' ||
    style.styleId === 'live_moment';

  const quickColors = [
    { label: 'Rojo clásico', hex: '#E53935' },
    { label: 'Blanco', hex: '#FFFFFF' },
    { label: 'Oscuro', hex: '#17191C' },
    { label: 'Dorado', hex: '#D4AF37' },
    { label: 'Dinámico', hex: palette.lightAccent },
  ];

  const activeWatermarkColor = (style.watermarkColor || '#FFFFFF').toUpperCase();
  const isCustomWatermarkColor = !WATERMARK_COLOR_PRESETS.some(
    (p) => p.hex.toUpperCase() === activeWatermarkColor
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Horizontal Style Selector */}
      <div>
        <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2.5 px-1">
          Estilo de marca
        </div>
        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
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
                className={`shrink-0 flex flex-col items-center gap-1.5 px-3 py-2.5 rounded-2xl border transition-all min-w-[78px] cursor-pointer ${
                  active
                    ? 'border-transparent shadow-sm scale-[1.02]'
                    : 'bg-white/75 dark:bg-white/[0.04] border-black/[0.07] dark:border-white/[0.08] hover:border-black/15 dark:hover:border-white/20'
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
                <StyleMiniGraphic id={opt.id} active={active} />
                <span className="text-xs font-semibold whitespace-nowrap">
                  {opt.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Motion Photo End-Only Reveal Mode (only for Motion Photos + Glass, Clásica, Barra, Esquina) */}
      {mediaKind === 'motion_photo' && (
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">
              Marca de agua al final del movimiento
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              {MOTION_END_ONLY_STYLES.includes(style.styleId)
                ? 'Oculta la marca durante el clip y la revela al final (Glass, Clásica, Barra y Esquina)'
                : 'Disponible en los estilos Glass, Clásica, Barra y Esquina'}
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
            ariaLabel="Mostrar marca de agua solo al final de la foto en movimiento"
          />
        </div>
      )}

      {/* Style 3: Lab Bar Tone Selector */}
      {style.styleId === 'lab_bar' && (
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08]">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2.5">
            Tono de la barra de laboratorio
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'white', label: 'Blanco' },
                { id: 'dark', label: 'Gris oscuro' },
                { id: 'auto', label: 'Auto paleta' },
              ] as const
            ).map((tone) => {
              const active = style.labBarTone === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    onChange({ ...style, labBarTone: tone.id });
                  }}
                  className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    active
                      ? 'border-transparent'
                      : 'border-black/[0.07] dark:border-white/[0.09] bg-black/[0.02] dark:bg-white/[0.03]'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--wm-accent)',
                          color: 'var(--wm-accent-ink)',
                        }
                      : undefined
                  }
                >
                  {tone.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Style 6: Dedicated Liquid Glass Controls */}
      {style.styleId === 'liquid_glass' && (
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Óptica de Cristal Líquido
            </span>
            <div className="flex items-center gap-1">
              {[
                { label: 'Suave', r: 24 },
                { label: 'Medio', r: 58 },
                { label: 'Cápsula', r: 100 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    onChange({ ...style, glassRadius: preset.r });
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                    Math.abs(style.glassRadius - preset.r) <= 6
                      ? ''
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-neutral-500 dark:text-neutral-400'
                  }`}
                  style={
                    Math.abs(style.glassRadius - preset.r) <= 6
                      ? {
                          backgroundColor: 'var(--wm-accent-soft)',
                          color: 'var(--wm-accent)',
                        }
                      : undefined
                  }
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <SliderRow
            label="Redondez de bordes"
            valueLabel={`${Math.round(style.glassRadius)}%`}
            min={0}
            max={100}
            step={2}
            value={style.glassRadius}
            onChange={(v) => onChange({ ...style, glassRadius: v })}
          />
          <SliderRow
            label="Desenfoque"
            valueLabel={`${Math.round(style.glassBlur)} px`}
            min={0}
            max={36}
            step={1}
            value={style.glassBlur}
            onChange={(v) => onChange({ ...style, glassBlur: v })}
          />
          <SliderRow
            label="Refracción de borde"
            valueLabel={`${Math.round(style.glassRefraction * 100)}%`}
            min={0}
            max={1}
            step={0.05}
            value={style.glassRefraction}
            onChange={(v) => onChange({ ...style, glassRefraction: v })}
          />
          <div>
            <SliderRow
              label="Opacidad del cristal"
              valueLabel={
                style.glassOpacity <= 0.05
                  ? `Transparente (${Math.round(style.glassOpacity * 100)}%)`
                  : style.glassOpacity >= 0.7
                  ? `Opaco (${Math.round(style.glassOpacity * 100)}%)`
                  : `${Math.round(style.glassOpacity * 100)}%`
              }
              min={0}
              max={1}
              step={0.02}
              value={style.glassOpacity}
              onChange={(v) => onChange({ ...style, glassOpacity: v })}
            />
            <div className="flex items-center justify-between gap-1.5 mt-2">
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
                    className={`flex-1 py-1.5 px-1.5 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? ''
                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-neutral-500 dark:text-neutral-400'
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

      {/* Typography & Watermark Colors */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-4">
        <div>
          <div className="text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-2">
            Tipo de fuente
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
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
                  className={`min-h-[42px] px-2 py-1.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                    active
                      ? 'border-transparent shadow-sm'
                      : 'border-black/[0.07] dark:border-white/[0.09] bg-black/[0.02] dark:bg-white/[0.03] hover:border-black/15 dark:hover:border-white/20'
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
                  <span className="text-[10px] font-medium opacity-85 truncate max-w-full">
                    {font.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Color de la marca de agua
            </span>
            <span className="text-xs font-mono-tabular text-neutral-400">
              {activeWatermarkColor}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {WATERMARK_COLOR_PRESETS.map((preset) => {
              const active = activeWatermarkColor === preset.hex.toUpperCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    onChange({ ...style, watermarkColor: preset.hex });
                  }}
                  className={`min-h-[38px] px-3 rounded-full border flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'ring-2 ring-offset-1 ring-neutral-900 dark:ring-white dark:ring-offset-[#191B1F] border-transparent'
                      : 'border-black/10 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}

            <label
              className={`min-h-[38px] px-3 rounded-full border flex items-center gap-2 text-xs font-semibold cursor-pointer relative overflow-hidden transition-all ${
                isCustomWatermarkColor
                  ? 'ring-2 ring-offset-1 ring-neutral-900 dark:ring-white dark:ring-offset-[#191B1F] border-transparent'
                  : 'border-dashed border-black/25 dark:border-white/30 bg-black/[0.02] dark:bg-white/[0.04]'
              }`}
            >
              <span
                className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0 flex items-center justify-center text-[10px] font-bold"
                style={
                  isCustomWatermarkColor
                    ? { backgroundColor: activeWatermarkColor }
                    : undefined
                }
              >
                {!isCustomWatermarkColor ? '+' : ''}
              </span>
              <span>Crear color</span>
              <input
                type="color"
                aria-label="Crear color personalizado para la marca de agua"
                value={style.watermarkColor || '#FFFFFF'}
                onChange={(e) =>
                  onChange({ ...style, watermarkColor: e.target.value })
                }
                className="opacity-0 absolute inset-0 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Borderless Styles (1, 2, 5): Bottom Gradient Scrim Toggle */}
      {isBorderless && (
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Sombra inferior sutil</div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              Mejora el contraste sobre fotos luminosas
            </div>
          </div>
          <ToggleSwitch
            checked={style.showBottomScrim}
            onChange={(v) => {
              triggerHaptic(8);
              onChange({ ...style, showBottomScrim: v });
            }}
            ariaLabel="Sombra inferior sutil"
          />
        </div>
      )}

      {/* General Quick Adjustments */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-3.5">
        <SliderRow
          label="Tamaño del logo"
          valueLabel={`${Math.round(logoSize * 100)}%`}
          min={0.5}
          max={2.6}
          step={0.05}
          value={logoSize}
          onChange={onChangeLogoSize}
        />
        <SliderRow
          label="Tamaño de marca"
          valueLabel={`${Math.round((style.watermarkScale ?? 1) * 100)}%`}
          min={0.65}
          max={1.45}
          step={0.02}
          value={style.watermarkScale ?? 1}
          onChange={(v) => onChange({ ...style, watermarkScale: v })}
        />
        <SliderRow
          label="Escala de texto"
          valueLabel={`${Math.round(style.textScale * 100)}%`}
          min={0.75}
          max={1.35}
          step={0.02}
          value={style.textScale}
          onChange={(v) => onChange({ ...style, textScale: v })}
        />
        <SliderRow
          label="Opacidad de marca"
          valueLabel={`${Math.round(style.watermarkOpacity * 100)}%`}
          min={0.35}
          max={1}
          step={0.02}
          value={style.watermarkOpacity}
          onChange={(v) => onChange({ ...style, watermarkOpacity: v })}
        />

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Color de corchetes y divisores
            </span>
            <span className="text-xs font-mono-tabular text-neutral-400">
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
                  className={`w-8 h-8 rounded-full border transition-transform cursor-pointer ${
                    active ? 'scale-110 ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-[#191B1F]' : 'border-black/15 dark:border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
            <label
              title="Selector de color libre"
              className="w-8 h-8 rounded-full border border-dashed border-black/25 dark:border-white/30 flex items-center justify-center text-xs font-bold cursor-pointer overflow-hidden relative"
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

const StyleMiniGraphic: React.FC<{ id: WatermarkStyleId; active: boolean }> = ({
  id,
  active,
}) => {
  const stroke = active ? 'currentColor' : 'currentColor';
  return (
    <div className="w-11 h-8 rounded-lg bg-black/[0.05] dark:bg-white/[0.08] relative overflow-hidden flex items-end justify-center p-1">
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
      {id === 'passepartout' && (
        <div className="w-full h-full flex flex-col items-center justify-between p-0.5">
          <div className="w-7 h-4 rounded-[3px] bg-black/20 dark:bg-white/20" />
          <div className="w-5 h-0.5 rounded-full opacity-70" style={{ backgroundColor: stroke }} />
        </div>
      )}
      {id === 'live_moment' && (
        <div className="flex flex-col items-center gap-0.5 mb-0.5">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
          <div className="px-1 border-l border-t border-r-0 border-b-0 border-red-500 text-[6px] leading-none font-bold">
            Live
          </div>
          <div className="w-5 h-0.5 rounded-full opacity-60" style={{ backgroundColor: stroke }} />
        </div>
      )}
      {id === 'liquid_glass' && (
        <div className="w-full h-3 rounded-full bg-white/60 dark:bg-white/20 border border-white/80 flex items-center justify-between px-1 mb-0.5">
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
            <div className="w-0.5 h-2 rounded-full opacity-55" style={{ backgroundColor: stroke }} />
            <div className="w-1 h-1 rounded-full bg-red-500" />
          </div>
          <div className="flex-1 rounded-r-[3px] bg-black/15 dark:bg-white/15" />
        </div>
      )}
      {id === 'gallery_frame' && (
        <div className="w-full h-full flex flex-col justify-between p-0.5 bg-white/75 dark:bg-neutral-900/75 rounded-[4px]">
          <div className="w-5 h-0.5 rounded-full opacity-80" style={{ backgroundColor: stroke }} />
          <div className="w-full h-3 rounded-[2px] bg-black/20 dark:bg-white/20" />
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
    </div>
  );
};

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
    <div className="flex items-center justify-between mb-1.5">
      <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
        {label}
      </span>
      <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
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
    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors p-0.5 ${
      checked ? '' : 'bg-black/15 dark:bg-white/15'
    }`}
    style={checked ? { backgroundColor: 'var(--wm-accent)' } : undefined}
  >
    <span
      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);
