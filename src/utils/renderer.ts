import {
  DynamicPalette,
  LogoConfig,
  MediaKind,
  WatermarkData,
  WatermarkFontId,
  WatermarkStyleConfig,
  WatermarkStyleId,
} from '../types/watermark';
import { formatExifDate } from './exif';
import { isColorLight, roundRectPath } from './logoTools';

export const MOTION_END_ONLY_STYLES: WatermarkStyleId[] = [
  'liquid_glass',
  'classic_center',
  'lab_bar',
  'compact_corner',
];

export function getStyleLabel(id: WatermarkStyleId): string {
  switch (id) {
    case 'classic_center':
      return 'Clásica';
    case 'compact_corner':
      return 'Esquina';
    case 'lab_bar':
      return 'Barra';
    case 'passepartout':
      return 'Marco';
    case 'live_moment':
      return 'Live Moment';
    case 'liquid_glass':
      return 'Liquid Glass';
    case 'tech_cards':
      return 'Fichas';
    case 'side_rail':
      return 'Lateral';
    case 'gallery_frame':
      return 'Galería';
    case 'center_split':
      return 'Horizonte';
  }
}

export function getFontLabel(id: WatermarkFontId | 'inherit'): string {
  switch (id) {
    case 'editorial_serif':
      return 'Editorial';
    case 'condensed':
      return 'Condensada';
    case 'mono':
      return 'Técnica';
    case 'humanist':
      return 'Clásica';
    case 'inherit':
      return 'Igual al estilo';
    case 'modern_sans':
    default:
      return 'Geométrica';
  }
}

export function computeMotionWatermarkAlpha(
  style: WatermarkStyleConfig,
  mediaKind: MediaKind,
  currentSec: number,
  trimStartSec: number,
  trimEndSec: number
): number {
  if (
    mediaKind !== 'motion_photo' ||
    !style.motionWatermarkEndOnly ||
    !MOTION_END_ONLY_STYLES.includes(style.styleId)
  ) {
    return 1;
  }
  const dur = Math.max(0.2, trimEndSec - trimStartSec);
  const progress = Math.max(0, Math.min(1, (currentSec - trimStartSec) / dur));
  if (progress < 0.6) return 0;
  if (progress < 0.8) {
    const t = (progress - 0.6) / 0.2;
    return t * t * (3 - 2 * t);
  }
  return 1;
}

export interface RenderOptions {
  sourceCanvas: HTMLCanvasElement;
  targetCanvas: HTMLCanvasElement;
  data: WatermarkData;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  palette: DynamicPalette;
  customLogoImg: HTMLImageElement | null;
  maxDimension?: number; // undefined = 1:1 original dimensions
  overlayOpacityMultiplier?: number; // 0..1 (used by Motion Photo end-reveal mode)
}

function buildExifParts(data: WatermarkData): string[] {
  const parts: string[] = [];
  if (data.showFocal && data.focalLength.trim()) parts.push(data.focalLength.trim());
  if (data.showAperture && data.aperture.trim()) parts.push(data.aperture.trim());
  if (data.showShutter && data.shutterSpeed.trim()) parts.push(data.shutterSpeed.trim());
  if (data.showIso && data.iso.trim()) {
    const rawIso = data.iso.trim();
    const isoText = rawIso.toUpperCase().startsWith('ISO') ? rawIso : `ISO ${rawIso}`;
    parts.push(isoText);
  }
  return parts;
}

export function buildModelLabel(data: WatermarkData): string {
  const make = data.showMake ? data.make.trim() : '';
  const model = data.showModel ? data.model.trim() : '';
  if (make && model) {
    if (model.toLowerCase().startsWith(make.toLowerCase())) return model;
    return `${make} ${model}`;
  }
  return model || make;
}

function buildSubMetaLine(data: WatermarkData): string {
  const bits: string[] = [];
  if (data.showLocation && data.location.trim()) bits.push(data.location.trim());
  if (data.showGps && data.gpsCoords.trim()) bits.push(data.gpsCoords.trim());
  if (data.showDate && data.dateTimeRaw.trim()) {
    bits.push(formatExifDate(data.dateTimeRaw, data.dateFormat));
  }
  return bits.join('  ');
}

function shouldShowLogoForStyle(logo: LogoConfig, logoImg: HTMLImageElement | null): boolean {
  if (logo.position === 'hidden') return false;
  if (logo.sourceType === 'text_only') return Boolean(logo.stampText.trim());
  const hasImg = Boolean(logoImg && logoImg.naturalWidth > 0);
  const hasExtraText = logo.showStampText && Boolean(logo.stampText.trim());
  return hasImg || hasExtraText;
}

function getWatermarkFontFamily(fontId: WatermarkFontId): string {
  switch (fontId) {
    case 'editorial_serif':
      return '"Playfair Display", Georgia, serif';
    case 'condensed':
      return '"Barlow Condensed", "Plus Jakarta Sans", sans-serif';
    case 'mono':
      return '"JetBrains Mono", ui-monospace, monospace';
    case 'humanist':
      return '"DM Sans", "Plus Jakarta Sans", sans-serif';
    case 'modern_sans':
    default:
      return '"Plus Jakarta Sans", "DM Sans", sans-serif';
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#FFFFFF').replace('#', '');
  if (clean.length < 6) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getLogoDrawDimensions(
  logoImg: HTMLImageElement | null,
  size: number
): { dw: number; dh: number } {
  if (!logoImg || logoImg.naturalWidth === 0) return { dw: size, dh: size };
  const aspect = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
  let dw = size;
  let dh = size;
  if (aspect > 1.35) {
    dh = Math.max(size * 0.56, Math.min(size * 0.92, (size * 2.2) / aspect));
    dw = dh * aspect;
  } else if (aspect > 1) {
    dh = size / aspect;
  } else {
    dw = size * aspect;
  }
  return { dw, dh };
}

interface LogoUnitMetrics {
  hasImg: boolean;
  imgW: number;
  imgH: number;
  textStr: string;
  textW: number;
  textPx: number;
  textFont: string;
  gap: number;
  dw: number;
  dh: number;
}

function measureLogoUnit(
  ctx: CanvasRenderingContext2D,
  logo: LogoConfig,
  logoImg: HTMLImageElement | null,
  size: number,
  fallbackFont: string
): LogoUnitMetrics {
  if (logo.position === 'hidden') {
    return {
      hasImg: false,
      imgW: 0,
      imgH: 0,
      textStr: '',
      textW: 0,
      textPx: 0,
      textFont: fallbackFont,
      gap: 0,
      dw: 0,
      dh: 0,
    };
  }

  const hasImg =
    logo.sourceType !== 'text_only' && Boolean(logoImg && logoImg.naturalWidth > 0);
  const imgDims = hasImg ? getLogoDrawDimensions(logoImg, size) : { dw: 0, dh: 0 };

  const textStr =
    logo.sourceType === 'text_only' || logo.showStampText ? logo.stampText.trim() : '';

  let textW = 0;
  let textPx = 0;
  let textFont = fallbackFont;

  if (textStr) {
    const fam =
      logo.stampFont && logo.stampFont !== 'inherit'
        ? getWatermarkFontFamily(logo.stampFont)
        : fallbackFont;
    const weight =
      logo.stampWeight === 'light' ? '400' : logo.stampWeight === 'bold' ? '800' : '600';
    textPx = Math.max(9, Math.round(size * (hasImg ? 0.56 : 0.72)));
    textFont = `${weight} ${textPx}px ${fam}`;
    ctx.save();
    ctx.font = textFont;
    textW = ctx.measureText(textStr).width;
    ctx.restore();
  }

  const gap = hasImg && textStr ? Math.max(6, size * 0.28) : 0;
  const dw = imgDims.dw + gap + textW;
  const dh = Math.max(imgDims.dh, textPx);

  return {
    hasImg,
    imgW: imgDims.dw,
    imgH: imgDims.dh,
    textStr,
    textW,
    textPx,
    textFont,
    gap,
    dw,
    dh,
  };
}

function drawLogoUnit(
  ctx: CanvasRenderingContext2D,
  logo: LogoConfig,
  logoImg: HTMLImageElement | null,
  cx: number,
  cy: number,
  size: number,
  fallbackFont: string,
  fallbackTextColor: string
): void {
  const m = measureLogoUnit(ctx, logo, logoImg, size, fallbackFont);
  if (m.dw <= 0) return;

  ctx.save();
  ctx.globalAlpha *= logo.opacity;

  let cursorX = cx - m.dw / 2;

  if (m.hasImg && logoImg) {
    const imgCx = cursorX + m.imgW / 2;
    if (logo.monochromeCustomPng) {
      const off = document.createElement('canvas');
      off.width = Math.max(2, Math.round(m.imgW));
      off.height = Math.max(2, Math.round(m.imgH));
      const octx = off.getContext('2d');
      if (octx) {
        octx.drawImage(logoImg, 0, 0, off.width, off.height);
        octx.globalCompositeOperation = 'source-in';
        octx.fillStyle = logo.color;
        octx.fillRect(0, 0, off.width, off.height);
        ctx.drawImage(off, imgCx - m.imgW / 2, cy - m.imgH / 2, m.imgW, m.imgH);
      }
    } else {
      ctx.drawImage(logoImg, imgCx - m.imgW / 2, cy - m.imgH / 2, m.imgW, m.imgH);
    }
    cursorX += m.imgW;
  }

  if (m.hasImg && m.textStr) {
    if (logo.showDivider && logo.position !== 'no_divider') {
      const divX = cursorX + m.gap / 2;
      ctx.strokeStyle = hexToRgba(fallbackTextColor, 0.35);
      ctx.lineWidth = Math.max(1, m.textPx * 0.08);
      ctx.beginPath();
      ctx.moveTo(divX, cy - m.textPx * 0.45);
      ctx.lineTo(divX, cy + m.textPx * 0.45);
      ctx.stroke();
    }
    cursorX += m.gap;
  }

  if (m.textStr) {
    ctx.font = m.textFont;
    ctx.fillStyle = logo.monochromeCustomPng ? logo.color : fallbackTextColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.textStr, cursorX, cy);
  }

  ctx.restore();
}

/**
 * Draws realistic Liquid Glass capsule onto target ctx:
 * - Adjustable corner roundness from rectangular (0%) up to full stadium pill (100%)
 * - Crystal-clear/lightly frosted center + optical curved-edge meniscus refraction & chromatic dispersion
 * - Translucent specular glass tint + inner rim glow + crisp thin translucent white outline
 */
function renderLiquidGlassCapsule(
  ctx: CanvasRenderingContext2D,
  bgCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  blurPx: number,
  refractionStrength: number,
  glassOpacity: number,
  isLightText = true
): void {
  const r = Math.max(4, Math.min(radius, h / 2, w / 2));
  const ix = Math.max(0, Math.floor(x));
  const iy = Math.max(0, Math.floor(y));
  const iw = Math.min(bgCanvas.width - ix, Math.ceil(w));
  const ih = Math.min(bgCanvas.height - iy, Math.ceil(h));
  if (iw <= 4 || ih <= 4) return;

  const pad = Math.ceil(Math.max(blurPx * 1.6, ih * 0.28, 28));
  const sx = Math.max(0, ix - pad);
  const sy = Math.max(0, iy - pad);
  const sw = Math.min(bgCanvas.width - sx, iw + pad * 2);
  const sh = Math.min(bgCanvas.height - sy, ih + pad * 2);

  const sharpPatch = document.createElement('canvas');
  sharpPatch.width = sw;
  sharpPatch.height = sh;
  const sharpCtx = sharpPatch.getContext('2d');
  if (!sharpCtx) return;
  sharpCtx.drawImage(bgCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

  const blurPatch = document.createElement('canvas');
  blurPatch.width = sw;
  blurPatch.height = sh;
  const blurCtx = blurPatch.getContext('2d');
  if (!blurCtx) return;

  const filterSupported = typeof (blurCtx as { filter?: string }).filter === 'string';
  if (blurPx <= 0.5) {
    blurCtx.drawImage(sharpPatch, 0, 0);
  } else if (filterSupported) {
    blurCtx.filter = `blur(${blurPx}px)`;
    blurCtx.drawImage(sharpPatch, 0, 0);
    blurCtx.filter = 'none';
  } else {
    const factor = Math.max(2, Math.round(blurPx / 2));
    const tiny = document.createElement('canvas');
    tiny.width = Math.max(4, Math.round(sw / factor));
    tiny.height = Math.max(4, Math.round(sh / factor));
    const tctx = tiny.getContext('2d');
    if (tctx) {
      tctx.drawImage(sharpPatch, 0, 0, tiny.width, tiny.height);
      blurCtx.drawImage(tiny, 0, 0, sw, sh);
    }
  }

  const sharpData = sharpCtx.getImageData(0, 0, sw, sh).data;
  const blurData = blurCtx.getImageData(0, 0, sw, sh).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = iw;
  outCanvas.height = ih;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return;

  const outImg = outCtx.createImageData(iw, ih);
  const out = outImg.data;

  const ox = ix - sx;
  const oy = iy - sy;
  const halfW = iw / 2;
  const halfH = ih / 2;
  const innerHalfW = Math.max(0, halfW - r);
  const innerHalfH = Math.max(0, halfH - r);
  const rimWidth = Math.max(8, Math.min(ih * 0.34, r * 0.95));
  const maxShift = refractionStrength * Math.max(8, ih * 0.2);

  const sampleBilinear = (src: Uint8ClampedArray, fx: number, fy: number, ch: number): number => {
    const cx = Math.max(0, Math.min(sw - 1.001, fx));
    const cy = Math.max(0, Math.min(sh - 1.001, fy));
    const x0 = cx | 0;
    const y0 = cy | 0;
    const tx = cx - x0;
    const ty = cy - y0;
    const i00 = (y0 * sw + x0) * 4 + ch;
    const i10 = (y0 * sw + x0 + 1) * 4 + ch;
    const i01 = ((y0 + 1) * sw + x0) * 4 + ch;
    const i11 = ((y0 + 1) * sw + x0 + 1) * 4 + ch;
    const top = src[i00] * (1 - tx) + src[i10] * tx;
    const bot = src[i01] * (1 - tx) + src[i11] * tx;
    return top * (1 - ty) + bot * ty;
  };

  for (let py = 0; py < ih; py++) {
    const dy = py + 0.5 - halfH;
    const qy = Math.abs(dy) - innerHalfH;
    for (let px = 0; px < iw; px++) {
      const dx = px + 0.5 - halfW;
      const qx = Math.abs(dx) - innerHalfW;

      const mx = Math.max(qx, 0);
      const my = Math.max(qy, 0);
      const outside = Math.hypot(mx, my);
      const inside = Math.min(Math.max(qx, qy), 0);
      const sd = outside + inside - r;

      const outIdx = (py * iw + px) * 4;
      if (sd > 0.75) {
        out[outIdx + 3] = 0;
        continue;
      }

      const distFromEdge = -sd;
      const baseX = ox + px;
      const baseY = oy + py;

      if (distFromEdge < rimWidth && maxShift > 0.2) {
        let nx = 0;
        let ny = 0;
        if (qx > 0 && qy > 0) {
          const len = Math.hypot(qx, qy) || 1;
          nx = (dx >= 0 ? -qx : qx) / len;
          ny = (dy >= 0 ? -qy : qy) / len;
        } else if (qx > qy) {
          nx = dx >= 0 ? -1 : 1;
        } else {
          ny = dy >= 0 ? -1 : 1;
        }

        const t = Math.max(0, Math.min(1, 1 - distFromEdge / rimWidth));
        // Meniscus power curve matching liquid glass lens edge distortion
        const curve = Math.pow(t, 1.75);
        const disp = curve * maxShift;
        const sharpMix = Math.min(0.85, curve * 0.85);

        const rSample =
          sampleBilinear(blurData, baseX + nx * disp * 1.16, baseY + ny * disp * 1.16, 0) * (1 - sharpMix) +
          sampleBilinear(sharpData, baseX + nx * disp * 1.16, baseY + ny * disp * 1.16, 0) * sharpMix;
        const gSample =
          sampleBilinear(blurData, baseX + nx * disp, baseY + ny * disp, 1) * (1 - sharpMix) +
          sampleBilinear(sharpData, baseX + nx * disp, baseY + ny * disp, 1) * sharpMix;
        const bSample =
          sampleBilinear(blurData, baseX + nx * disp * 0.8, baseY + ny * disp * 0.8, 2) * (1 - sharpMix) +
          sampleBilinear(sharpData, baseX + nx * disp * 0.8, baseY + ny * disp * 0.8, 2) * sharpMix;

        out[outIdx] = rSample;
        out[outIdx + 1] = gSample;
        out[outIdx + 2] = bSample;
      } else {
        const bIdx = ((oy + py) * sw + (ox + px)) * 4;
        out[outIdx] = blurData[bIdx];
        out[outIdx + 1] = blurData[bIdx + 1];
        out[outIdx + 2] = blurData[bIdx + 2];
      }

      const alpha = sd > -0.75 ? Math.max(0, Math.min(1, 0.75 - sd)) : 1;
      out[outIdx + 3] = Math.round(alpha * 255);
    }
  }

  outCtx.putImageData(outImg, 0, 0);

  const clampedOp = Math.max(0, Math.min(1, glassOpacity));

  ctx.save();
  ctx.shadowColor = `rgba(0, 0, 0, ${0.08 + clampedOp * 0.24})`;
  ctx.shadowBlur = Math.max(10, ih * 0.24);
  ctx.shadowOffsetY = Math.max(2, ih * 0.06);
  roundRectPath(ctx, ix, iy, iw, ih, r);
  ctx.fillStyle = 'rgba(0,0,0,0.01)';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, ix, iy, iw, ih, r);
  ctx.clip();
  ctx.drawImage(outCanvas, ix, iy);

  // Full-range glass opacity:
  // 0.0 -> ultra clear transparent glass
  // 0.14 -> classic Apple Liquid Glass
  // 0.40 .. 1.0 -> progressively frosted / opaque body while preserving edge legibility
  if (clampedOp > 0.2) {
    const bodyAlpha = Math.min(0.92, Math.pow((clampedOp - 0.2) / 0.8, 0.92) * 0.92);
    ctx.fillStyle = isLightText
      ? `rgba(20, 23, 28, ${bodyAlpha})`
      : `rgba(248, 249, 251, ${bodyAlpha})`;
    ctx.fillRect(ix, iy, iw, ih);
  }

  // Subtle translucent glass sheen + specular top highlight
  const sheenScale = Math.min(1, clampedOp / 0.14);
  const sheen = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  sheen.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.45, 0.04 + clampedOp * 0.42)})`);
  sheen.addColorStop(0.24, `rgba(255, 255, 255, ${Math.min(0.22, clampedOp * 0.28) * sheenScale})`);
  sheen.addColorStop(0.76, `rgba(18, 22, 24, ${Math.min(0.26, clampedOp * 0.34) * sheenScale})`);
  sheen.addColorStop(1, `rgba(255, 255, 255, ${Math.min(0.35, 0.03 + clampedOp * 0.32)})`);
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, iw, ih);

  // Thin luminous glass outline
  const edgeAlpha = 0.32 + Math.min(0.48, clampedOp * 0.65);
  const borderGrad = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  borderGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.85, edgeAlpha + 0.15)})`);
  borderGrad.addColorStop(0.5, `rgba(255, 255, 255, ${edgeAlpha * 0.42})`);
  borderGrad.addColorStop(1, `rgba(255, 255, 255, ${Math.min(0.78, edgeAlpha + 0.08)})`);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = Math.max(1.2, ih * 0.015);
  roundRectPath(ctx, ix + 0.5, iy + 0.5, iw - 1, ih - 1, r);
  ctx.stroke();

  ctx.restore();
}

export function renderWatermark({
  sourceCanvas,
  targetCanvas,
  data,
  style,
  logo,
  palette,
  customLogoImg,
  maxDimension,
  overlayOpacityMultiplier = 1,
}: RenderOptions): void {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  if (srcW === 0 || srcH === 0) return;

  let imgW = srcW;
  let imgH = srcH;
  if (maxDimension && Math.max(srcW, srcH) > maxDimension) {
    const ratio = maxDimension / Math.max(srcW, srcH);
    imgW = Math.round(srcW * ratio);
    imgH = Math.round(srcH * ratio);
  }

  const wmScale = style.watermarkScale ?? 1.0;
  const baseScale = (Math.min(imgW, imgH) / 1000) * wmScale;
  const txtScale = style.textScale;
  const overlayMul = Math.max(0, Math.min(1, overlayOpacityMultiplier));

  let outW = imgW;
  let outH = imgH;
  let imgX = 0;
  let imgY = 0;
  let labBarH = 0;
  let railW = 0;
  let padSide = 0;
  let padTop = 0;
  let padBottom = 0;

  if (style.styleId === 'lab_bar') {
    labBarH = Math.round(
      Math.max(64, Math.min(imgW, imgH) * 0.118 * wmScale) * Math.min(1.2, txtScale)
    );
    outW = imgW;
    outH = imgH + labBarH;
  } else if (style.styleId === 'passepartout') {
    padSide = Math.round(imgW * 0.088);
    padTop = Math.round(imgW * 0.056);
    padBottom = Math.round(
      Math.max(imgW * 0.145, Math.min(imgW, imgH) * 0.158) * Math.max(0.85, wmScale)
    );
    outW = imgW + padSide * 2;
    outH = imgH + padTop + padBottom;
    imgX = padSide;
    imgY = padTop;
  } else if (style.styleId === 'tech_cards') {
    padSide = Math.round(imgW * 0.036);
    padTop = Math.round(imgW * 0.036);
    padBottom = Math.round(
      Math.max(imgW * 0.21, Math.min(imgW, imgH) * 0.235) * Math.max(0.88, wmScale)
    );
    outW = imgW + padSide * 2;
    outH = imgH + padTop + padBottom;
    imgX = padSide;
    imgY = padTop;
  } else if (style.styleId === 'side_rail') {
    railW = Math.round(
      Math.max(66, Math.min(imgW, imgH) * 0.098 * wmScale) * Math.min(1.2, txtScale)
    );
    outW = imgW + railW;
    outH = imgH;
    imgX = railW;
    imgY = 0;
  } else if (style.styleId === 'gallery_frame') {
    padSide = Math.round(imgW * 0.062);
    padTop = Math.round(Math.max(46, imgH * 0.078) * Math.max(0.88, wmScale));
    padBottom = Math.round(Math.max(64, imgH * 0.125) * Math.max(0.88, wmScale));
    outW = imgW + padSide * 2;
    outH = imgH + padTop + padBottom;
    imgX = padSide;
    imgY = padTop;
  }

  if (targetCanvas.width !== outW) targetCanvas.width = outW;
  if (targetCanvas.height !== outH) targetCanvas.height = outH;

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, outW, outH);

  let workingImgCanvas: HTMLCanvasElement = sourceCanvas;
  if (imgW !== srcW || imgH !== srcH) {
    workingImgCanvas = document.createElement('canvas');
    workingImgCanvas.width = imgW;
    workingImgCanvas.height = imgH;
    const wctx = workingImgCanvas.getContext('2d');
    if (wctx) {
      wctx.imageSmoothingEnabled = true;
      wctx.imageSmoothingQuality = 'high';
      wctx.drawImage(sourceCanvas, 0, 0, imgW, imgH);
    }
  }

  // Base image / frame backdrop
  if (style.styleId === 'passepartout') {
    ctx.save();
    const coverScale = Math.max(outW / imgW, outH / imgH) * 1.18;
    const bw = imgW * coverScale;
    const bh = imgH * coverScale;
    const bx = (outW - bw) / 2;
    const by = (outH - bh) / 2;
    const blurAmt = Math.max(26, Math.round(outW * 0.048));
    const ctxHasFilter = typeof (ctx as { filter?: string }).filter === 'string';
    if (ctxHasFilter) {
      ctx.filter = `blur(${blurAmt}px) brightness(0.74) saturate(1.1)`;
      ctx.drawImage(workingImgCanvas, bx, by, bw, bh);
      ctx.filter = 'none';
    } else {
      ctx.drawImage(workingImgCanvas, bx, by, bw, bh);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(0, 0, outW, outH);
    }
    const vig = ctx.createLinearGradient(0, outH - padBottom * 1.15, 0, outH);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, outW, outH);

    ctx.shadowColor = 'rgba(0,0,0,0.24)';
    ctx.shadowBlur = Math.max(8, outW * 0.015);
    ctx.shadowOffsetY = Math.max(2, outW * 0.004);
    ctx.drawImage(workingImgCanvas, imgX, imgY, imgW, imgH);
    ctx.restore();
  } else if (
    style.styleId === 'tech_cards' ||
    style.styleId === 'side_rail' ||
    style.styleId === 'gallery_frame'
  ) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(workingImgCanvas, imgX, imgY, imgW, imgH);
  } else {
    ctx.drawImage(workingImgCanvas, imgX, imgY, imgW, imgH);
  }

  // Subtle bottom gradient scrim for borderless overlay styles (1, 2, 5)
  if (
    overlayMul > 0.01 &&
    style.showBottomScrim &&
    (style.styleId === 'classic_center' ||
      style.styleId === 'compact_corner' ||
      style.styleId === 'live_moment')
  ) {
    ctx.save();
    ctx.globalAlpha = overlayMul;
    const scrimH = imgH * 0.25;
    const grad = ctx.createLinearGradient(0, imgH - scrimH, 0, imgH);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, imgH - scrimH, imgW, scrimH);
    ctx.restore();
  }

  const modelLabel = buildModelLabel(data);
  const tagLabel = data.showTag ? data.tag.trim() : '';
  const exifParts = buildExifParts(data);
  const subMeta = buildSubMetaLine(data);
  const fontPrimary = getWatermarkFontFamily(style.fontFamily || 'modern_sans');
  const showLogo = shouldShowLogoForStyle(logo, customLogoImg);
  const wmColorHex = style.watermarkColor || '#FFFFFF';
  const wmTextPrimary = hexToRgba(wmColorHex, 1);
  const wmTextSecondary = hexToRgba(wmColorHex, 0.9);
  const wmTextMuted = hexToRgba(wmColorHex, 0.84);

  ctx.save();
  ctx.globalAlpha = style.watermarkOpacity * overlayMul;

  // ============================================================================
  // STYLE 1: Flotante central clásica
  // ============================================================================
  if (style.styleId === 'classic_center') {
    if (overlayMul > 0.01) {
      const unit = baseScale * txtScale;
      const badgeSize = Math.max(22, 48 * unit * logo.size);
      const titlePx = Math.max(12, 27 * unit);
      const subPx = Math.max(9, 21 * unit);
      const bottomPad = Math.max(20, imgH * 0.036);

      ctx.save();
      ctx.shadowColor = isColorLight(wmColorHex) ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.22)';
      ctx.shadowBlur = Math.max(3, 6 * unit);
      ctx.shadowOffsetY = Math.max(1, 1.5 * unit);

      const cx = imgW / 2;
      let cursorY = imgH - bottomPad;

      if (subMeta) {
        ctx.font = `400 ${Math.round(subPx * 0.8)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(subMeta, cx, cursorY);
        cursorY -= subPx * 1.25;
      }

      if (exifParts.length > 0) {
        ctx.font = `500 ${Math.round(subPx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextSecondary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(exifParts.join('  '), cx, cursorY);
        cursorY -= subPx * 1.5;
      }

      if (modelLabel || tagLabel) {
        ctx.textBaseline = 'alphabetic';
        const boldFont = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
        const regFont = `400 ${Math.round(titlePx * 0.94)}px ${fontPrimary}`;
        ctx.font = boldFont;
        const wModel = modelLabel ? ctx.measureText(modelLabel).width : 0;
        ctx.font = regFont;
        const gap = modelLabel && tagLabel ? titlePx * 0.42 : 0;
        const wTag = tagLabel ? ctx.measureText(tagLabel).width : 0;
        const totalW = wModel + gap + wTag;
        let startX = cx - totalW / 2;

        if (showLogo && logo.position === 'left_of_model') {
          const inlineMetrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize * 0.78, fontPrimary);
          const inlineGap = titlePx * 0.45;
          startX += (inlineMetrics.dw + inlineGap) / 2;
          drawLogoUnit(
            ctx,
            logo,
            customLogoImg,
            startX - inlineMetrics.dw / 2 - inlineGap,
            cursorY - titlePx * 0.34,
            badgeSize * 0.78,
            fontPrimary,
            wmTextPrimary
          );
        }

        if (modelLabel) {
          ctx.font = boldFont;
          ctx.fillStyle = wmTextPrimary;
          ctx.textAlign = 'left';
          ctx.fillText(modelLabel, startX, cursorY);
          startX += wModel + gap;
        }
        if (tagLabel) {
          ctx.font = regFont;
          ctx.fillStyle = wmTextSecondary;
          ctx.textAlign = 'left';
          ctx.fillText(tagLabel, startX, cursorY);
        }
        cursorY -= titlePx * 1.48;
      }

      if (showLogo && logo.position !== 'left_of_model') {
        const metrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary);
        drawLogoUnit(
          ctx,
          logo,
          customLogoImg,
          cx,
          cursorY - metrics.dh * 0.45,
          badgeSize,
          fontPrimary,
          wmTextPrimary
        );
      }
      ctx.restore();
    }
  }

  // ============================================================================
  // STYLE 2: Esquina compacta sin borde (logo después del nombre del dispositivo)
  // ============================================================================
  else if (style.styleId === 'compact_corner') {
    if (overlayMul > 0.01) {
      const unit = baseScale * txtScale;
      const padX = Math.max(18, imgW * 0.044);
      const padY = Math.max(18, imgH * 0.036);
      const titlePx = Math.max(11, 26 * unit);
      const subPx = Math.max(9, 22 * unit);
      const logoSize = Math.max(18, 30 * unit * logo.size);

      ctx.save();
      ctx.shadowColor = isColorLight(wmColorHex) ? 'rgba(0,0,0,0.36)' : 'rgba(255,255,255,0.2)';
      ctx.shadowBlur = Math.max(3, 5 * unit);
      ctx.shadowOffsetY = Math.max(1, 1.5 * unit);

      const baseBottom = imgH - padY;
      const lineGap = titlePx * 1.38;

      if (exifParts.length > 0) {
        ctx.font = `600 ${Math.round(subPx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextPrimary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(exifParts.join(' '), padX, baseBottom);
      }

      let lx = padX;
      const topLineY = exifParts.length > 0 ? baseBottom - lineGap : baseBottom;

      if (showLogo && logo.position === 'top_center') {
        const metrics = measureLogoUnit(ctx, logo, customLogoImg, logoSize, fontPrimary);
        drawLogoUnit(
          ctx,
          logo,
          customLogoImg,
          padX + metrics.dw * 0.5,
          topLineY - titlePx * 0.9 - metrics.dh * 0.5,
          logoSize,
          fontPrimary,
          wmTextPrimary
        );
      }

      // 1. Device model first
      if (modelLabel) {
        ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextPrimary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(modelLabel, lx, topLineY);
        lx += ctx.measureText(modelLabel).width;
      }

      // 2. Logo right AFTER the device name (for auto, no_divider, left_of_model)
      if (showLogo && logo.position !== 'top_center') {
        const logoMetrics = measureLogoUnit(ctx, logo, customLogoImg, logoSize, fontPrimary);
        if (logoMetrics.dw > 0) {
          if (modelLabel && logo.showDivider && logo.position !== 'no_divider') {
            const divX = lx + titlePx * 0.44;
            ctx.strokeStyle = hexToRgba(wmColorHex, 0.72);
            ctx.lineWidth = Math.max(1.2, 1.6 * unit);
            ctx.beginPath();
            ctx.moveTo(divX, topLineY - titlePx * 0.76);
            ctx.lineTo(divX, topLineY + titlePx * 0.06);
            ctx.stroke();
            lx = divX + titlePx * 0.44;
          } else if (modelLabel) {
            lx += titlePx * 0.42;
          }

          drawLogoUnit(
            ctx,
            logo,
            customLogoImg,
            lx + logoMetrics.dw * 0.5,
            topLineY - titlePx * 0.35,
            logoSize,
            fontPrimary,
            wmTextPrimary
          );
          lx += logoMetrics.dw;
        }
      }

      // 3. Optional tag after model/logo
      if (tagLabel) {
        if ((modelLabel || (showLogo && logo.position !== 'top_center')) && logo.showDivider && logo.position !== 'no_divider') {
          const divX = lx + titlePx * 0.44;
          ctx.strokeStyle = hexToRgba(wmColorHex, 0.72);
          ctx.lineWidth = Math.max(1.2, 1.6 * unit);
          ctx.beginPath();
          ctx.moveTo(divX, topLineY - titlePx * 0.76);
          ctx.lineTo(divX, topLineY + titlePx * 0.06);
          ctx.stroke();
          lx = divX + titlePx * 0.44;
        } else if (modelLabel || (showLogo && logo.position !== 'top_center')) {
          lx += titlePx * 0.42;
        }
        ctx.font = `600 ${Math.round(titlePx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextSecondary;
        ctx.textAlign = 'left';
        ctx.fillText(tagLabel, lx, topLineY);
      }

      const dateStr = data.showDate && data.dateTimeRaw ? formatExifDate(data.dateTimeRaw, data.dateFormat) : '';
      const locStr = data.showLocation && data.location.trim() ? data.location.trim() : '';
      const gpsStr = data.showGps && data.gpsCoords.trim() ? data.gpsCoords.trim() : '';
      const rightTop = [locStr, gpsStr].filter(Boolean).join(' · ');

      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      if (dateStr) {
        ctx.font = `600 ${Math.round(subPx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextPrimary;
        ctx.fillText(dateStr, imgW - padX, baseBottom);
      }
      if (rightTop) {
        ctx.font = `500 ${Math.round(subPx * 0.85)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextSecondary;
        ctx.fillText(rightTop, imgW - padX, dateStr ? baseBottom - lineGap : baseBottom);
      }
      ctx.restore();
    }
  }

  // ============================================================================
  // STYLE 3: Barra de laboratorio
  // ============================================================================
  else if (style.styleId === 'lab_bar') {
    const barY = imgH;
    let barBg = '#FFFFFF';
    let textPrimary = '#121316';
    let textSecondary = '#52565E';
    let dividerColor = '#C8CCD4';

    if (style.labBarTone === 'dark') {
      barBg = '#141518';
      textPrimary = wmTextPrimary;
      textSecondary = wmTextMuted;
      dividerColor = 'rgba(255,255,255,0.24)';
    } else if (style.labBarTone === 'auto') {
      barBg = palette.labAutoBg;
      const isDefaultWhite = wmColorHex.toUpperCase() === '#FFFFFF';
      textPrimary = isDefaultWhite ? palette.labAutoText : wmTextPrimary;
      textSecondary = isDefaultWhite
        ? isColorLight(barBg)
          ? 'rgba(20,22,26,0.72)'
          : 'rgba(255,255,255,0.76)'
        : wmTextMuted;
      dividerColor = isColorLight(barBg) ? 'rgba(20,22,26,0.22)' : 'rgba(255,255,255,0.24)';
    } else {
      const isPureWhite = wmColorHex.toUpperCase() === '#FFFFFF';
      textPrimary = isPureWhite ? '#121316' : wmTextPrimary;
      textSecondary = isPureWhite ? '#52565E' : wmTextMuted;
    }

    // Draw full bar background cleanly even if watermark fades in at end of Motion Photo
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = barBg;
    ctx.fillRect(0, barY, outW, labBarH);
    ctx.restore();

    if (overlayMul > 0.01) {
      const unit = baseScale * txtScale;
      const padX = Math.max(20, outW * 0.052);
      const centerY = barY + labBarH / 2;
      const titlePx = Math.max(11, Math.min(labBarH * 0.3, 27 * unit));
      const exifPx = Math.max(10, Math.min(labBarH * 0.27, 24.5 * unit));
      const badgeSize = Math.max(20, Math.min(labBarH * 0.9, 44 * unit * logo.size));

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      if (modelLabel) {
        ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
        ctx.fillStyle = textPrimary;
        if (tagLabel) {
          ctx.fillText(modelLabel, padX, centerY - titlePx * 0.44);
          ctx.font = `500 ${Math.round(titlePx * 0.72)}px ${fontPrimary}`;
          ctx.fillStyle = textSecondary;
          ctx.fillText(tagLabel, padX, centerY + titlePx * 0.54);
        } else {
          ctx.fillText(modelLabel, padX, centerY);
        }
      }

      const exifStr = exifParts.join(' ');
      ctx.font = `600 ${Math.round(exifPx)}px ${fontPrimary}`;
      const exifW = exifStr ? ctx.measureText(exifStr).width : 0;
      ctx.font = `400 ${Math.round(exifPx * 0.74)}px ${fontPrimary}`;
      const subW = subMeta ? ctx.measureText(subMeta).width : 0;
      const rightBlockW = Math.max(exifW, subW);

      const rightX = outW - padX - rightBlockW;
      ctx.textAlign = 'left';
      if (exifStr && subMeta) {
        ctx.font = `600 ${Math.round(exifPx)}px ${fontPrimary}`;
        ctx.fillStyle = textPrimary;
        ctx.fillText(exifStr, rightX, centerY - exifPx * 0.46);

        ctx.font = `400 ${Math.round(exifPx * 0.74)}px ${fontPrimary}`;
        ctx.fillStyle = textSecondary;
        ctx.fillText(subMeta, rightX, centerY + exifPx * 0.56);
      } else if (exifStr) {
        ctx.font = `600 ${Math.round(exifPx)}px ${fontPrimary}`;
        ctx.fillStyle = textPrimary;
        ctx.fillText(exifStr, rightX, centerY);
      } else if (subMeta) {
        ctx.font = `500 ${Math.round(exifPx * 0.85)}px ${fontPrimary}`;
        ctx.fillStyle = textSecondary;
        ctx.fillText(subMeta, rightX, centerY);
      }

      const hasRightText = rightBlockW > 0;
      const gapToDiv = Math.max(12, 20 * unit);
      const divX = hasRightText ? rightX - gapToDiv : outW / 2;

      if (logo.showDivider && logo.position !== 'no_divider' && hasRightText) {
        ctx.strokeStyle = style.accentColor !== '#E53935' ? style.accentColor : dividerColor;
        ctx.lineWidth = Math.max(1, 1.5 * unit);
        ctx.beginPath();
        ctx.moveTo(divX, centerY - labBarH * 0.24);
        ctx.lineTo(divX, centerY + labBarH * 0.24);
        ctx.stroke();
      }

      if (showLogo) {
        const metrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary);
        const logoX =
          logo.position === 'top_center'
            ? outW / 2
            : divX - gapToDiv - metrics.dw * 0.5;
        drawLogoUnit(ctx, logo, customLogoImg, logoX, centerY, badgeSize, fontPrimary, textPrimary);
      }
    }
  }

  // ============================================================================
  // STYLE 4: Marco passepartout con fondo difuminado
  // ============================================================================
  else if (style.styleId === 'passepartout') {
    const unit = (outW / 1000) * wmScale * txtScale;
    const cx = outW / 2;
    const centerY = imgY + imgH + padBottom / 2;
    const titlePx = Math.max(11, 26 * unit);
    const subPx = Math.max(9, 21 * unit);
    const badgeSize = Math.max(18, 30 * unit * logo.size);

    ctx.save();
    ctx.shadowColor = isColorLight(wmColorHex) ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.2)';
    ctx.shadowBlur = Math.max(2, 4 * unit);

    ctx.textBaseline = 'middle';
    const hasSub = Boolean(subMeta || exifParts.length > 0);
    const topY = hasSub ? centerY - titlePx * 0.65 : centerY;
    const botY = centerY + titlePx * 0.72;

    ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
    const wModel = modelLabel ? ctx.measureText(modelLabel).width : 0;
    ctx.font = `600 ${Math.round(titlePx)}px ${fontPrimary}`;
    const wTag = tagLabel ? ctx.measureText(tagLabel).width : 0;
    const hasDiv = Boolean(modelLabel && tagLabel && logo.showDivider && logo.position !== 'no_divider');
    const divSpace = modelLabel && tagLabel ? titlePx * 0.92 : 0;
    const logoMetrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary);
    const logoSpace =
      showLogo && logo.position !== 'top_center' && logoMetrics.dw > 0
        ? logoMetrics.dw + titlePx * 0.5
        : 0;
    const totalLine1 = logoSpace + wModel + divSpace + wTag;

    let lx = cx - totalLine1 / 2;

    if (showLogo && logo.position === 'top_center') {
      drawLogoUnit(
        ctx,
        logo,
        customLogoImg,
        cx,
        imgY + imgH + padBottom * 0.2,
        badgeSize * 0.9,
        fontPrimary,
        wmTextPrimary
      );
    } else if (showLogo && logoMetrics.dw > 0) {
      drawLogoUnit(
        ctx,
        logo,
        customLogoImg,
        lx + logoMetrics.dw / 2,
        topY,
        badgeSize,
        fontPrimary,
        wmTextPrimary
      );
      lx += logoSpace;
    }

    ctx.textAlign = 'left';
    if (modelLabel) {
      ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextPrimary;
      ctx.fillText(modelLabel, lx, topY);
      lx += wModel;
    }

    if (modelLabel && tagLabel) {
      if (hasDiv) {
        const dx = lx + divSpace / 2;
        ctx.strokeStyle = hexToRgba(wmColorHex, 0.65);
        ctx.lineWidth = Math.max(1, 1.5 * unit);
        ctx.beginPath();
        ctx.moveTo(dx, topY - titlePx * 0.4);
        ctx.lineTo(dx, topY + titlePx * 0.4);
        ctx.stroke();
      }
      lx += divSpace;
    }

    if (tagLabel) {
      ctx.font = `600 ${Math.round(titlePx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextPrimary;
      ctx.fillText(tagLabel, lx, topY);
    }

    const botLine = subMeta || exifParts.join(' · ');
    if (botLine) {
      ctx.font = `500 ${Math.round(subPx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextSecondary;
      ctx.textAlign = 'center';
      ctx.fillText(botLine, cx, botY);
    }
    ctx.restore();
  }

  // ============================================================================
  // STYLE 5: Flotante editorial con corchetes ("Live Moment")
  // ============================================================================
  else if (style.styleId === 'live_moment') {
    const unit = baseScale * txtScale;
    const cx = imgW / 2;
    const bottomPad = Math.max(20, imgH * 0.036);

    const badgeSize = Math.max(22, 48 * unit * logo.size);
    const phrasePx = Math.max(13, 28 * unit);
    const exifPx = Math.max(9, 20.5 * unit);
    const modelPx = Math.max(9, 19.5 * unit);

    ctx.save();
    ctx.shadowColor = isColorLight(wmColorHex) ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.22)';
    ctx.shadowBlur = Math.max(3, 6 * unit);
    ctx.shadowOffsetY = Math.max(1, 1.5 * unit);

    let cursorY = imgH - bottomPad;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    if (modelLabel) {
      ctx.font = `700 ${Math.round(modelPx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextPrimary;
      ctx.fillText(modelLabel, cx, cursorY);
      cursorY -= modelPx * 1.55;
    }

    if (exifParts.length > 0) {
      ctx.font = `500 ${Math.round(exifPx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextSecondary;
      ctx.fillText(exifParts.join('  '), cx, cursorY);
      cursorY -= exifPx * 1.9;
    }

    const phraseText = data.showPhrase && data.phrase.trim() ? data.phrase.trim() : 'Live Moment';
    ctx.font = `600 ${Math.round(phrasePx)}px ${fontPrimary}`;
    const pw = ctx.measureText(phraseText).width;
    ctx.fillStyle = wmTextPrimary;
    ctx.fillText(phraseText, cx, cursorY);

    const padB = phrasePx * 0.42;
    const armLen = Math.max(6, phrasePx * 0.34);
    const bx1 = cx - pw / 2 - padB;
    const by1 = cursorY - phrasePx * 0.88;
    const bx2 = cx + pw / 2 + padB;
    const by2 = cursorY + phrasePx * 0.22;

    ctx.strokeStyle = style.accentColor || '#E53935';
    ctx.lineWidth = Math.max(1.6, 2.8 * unit);
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(bx1, by1 + armLen);
    ctx.lineTo(bx1, by1);
    ctx.lineTo(bx1 + armLen, by1);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bx2 - armLen, by2);
    ctx.lineTo(bx2, by2);
    ctx.lineTo(bx2, by2 - armLen);
    ctx.stroke();

    cursorY -= phrasePx * 1.85;

    if (showLogo) {
      const metrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary);
      drawLogoUnit(
        ctx,
        logo,
        customLogoImg,
        cx,
        cursorY - metrics.dh * 0.42,
        badgeSize,
        fontPrimary,
        wmTextPrimary
      );
    }
    ctx.restore();
  }

  // ============================================================================
  // STYLE 6: Cápsula Liquid Glass (acomodo del logo estilo Barra)
  // ============================================================================
  else if (style.styleId === 'liquid_glass') {
    if (overlayMul > 0.01) {
      const unit = baseScale * txtScale;
      const marginX = Math.max(16, imgW * 0.056);
      const marginBottom = Math.max(18, imgH * 0.044);
      const pillW = imgW - marginX * 2;
      const pillH = Math.max(56, Math.min(imgH * 0.26, 128 * unit));
      const pillX = marginX;
      const pillY = imgH - marginBottom - pillH;
      const minR = Math.max(4, 6 * baseScale);
      const maxR = pillH / 2;
      const roundPct = Math.max(0, Math.min(1, style.glassRadius / 100));
      const radius = minR + (maxR - minR) * roundPct;
      const lightText = isColorLight(wmColorHex);

      renderLiquidGlassCapsule(
        ctx,
        workingImgCanvas,
        pillX,
        pillY,
        pillW,
        pillH,
        radius,
        style.glassBlur * Math.max(0.65, baseScale),
        style.glassRefraction,
        style.glassOpacity,
        lightText
      );

      const innerPadX = Math.max(18, pillH * 0.36);
      const cy = pillY + pillH / 2;
      const modelPx = Math.max(12, Math.min(pillH * 0.29, 28 * unit));
      const metaPx = Math.max(9, Math.min(pillH * 0.21, 20.5 * unit));
      const logoSize = Math.max(20, Math.min(pillH * 0.88, 42 * unit * logo.size));

      ctx.save();
      ctx.shadowColor = lightText ? 'rgba(0,0,0,0.34)' : 'rgba(255,255,255,0.18)';
      ctx.shadowBlur = Math.max(3, 6 * unit);
      ctx.shadowOffsetY = Math.max(1, 1.5 * unit);

      let lx = pillX + innerPadX;
      if (showLogo && logo.position === 'left_of_model') {
        const metrics = measureLogoUnit(ctx, logo, customLogoImg, logoSize, fontPrimary);
        drawLogoUnit(
          ctx,
          logo,
          customLogoImg,
          lx + metrics.dw / 2,
          cy,
          logoSize,
          fontPrimary,
          wmTextPrimary
        );
        lx += metrics.dw + innerPadX * 0.45;
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (modelLabel) {
        ctx.font = `700 ${Math.round(modelPx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextPrimary;
        if (tagLabel) {
          ctx.fillText(modelLabel, lx, cy - modelPx * 0.38);
          ctx.font = `500 ${Math.round(metaPx * 0.9)}px ${fontPrimary}`;
          ctx.fillStyle = wmTextSecondary;
          ctx.fillText(tagLabel, lx, cy + modelPx * 0.54);
        } else {
          ctx.fillText(modelLabel, lx, cy);
        }
      }

      const exifDots = exifParts.join(' · ');
      const dateFull =
        data.showDate && data.dateTimeRaw
          ? formatExifDate(data.dateTimeRaw, data.dateFormat)
          : '';
      const extraLoc =
        data.showLocation && data.location.trim()
          ? `${data.location.trim()}${dateFull ? ' · ' + dateFull : ''}`
          : data.showGps && data.gpsCoords.trim()
          ? `${data.gpsCoords.trim()}${dateFull ? ' · ' + dateFull : ''}`
          : dateFull;

      ctx.font = `600 ${Math.round(metaPx)}px ${fontPrimary}`;
      const exifW = exifDots ? ctx.measureText(exifDots).width : 0;
      ctx.font = `500 ${Math.round(metaPx * 0.95)}px ${fontPrimary}`;
      const subW = extraLoc ? ctx.measureText(extraLoc).width : 0;
      const rightBlockW = Math.max(exifW, subW);

      const rx = pillX + pillW - innerPadX;
      const rightStartX = rx - rightBlockW;

      ctx.textAlign = 'right';
      if (exifDots && extraLoc) {
        ctx.font = `600 ${Math.round(metaPx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextPrimary;
        ctx.fillText(exifDots, rx, cy - metaPx * 0.66);

        ctx.font = `500 ${Math.round(metaPx * 0.95)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextSecondary;
        ctx.fillText(extraLoc, rx, cy + metaPx * 0.72);
      } else if (exifDots) {
        ctx.font = `600 ${Math.round(metaPx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextPrimary;
        ctx.fillText(exifDots, rx, cy);
      } else if (extraLoc) {
        ctx.font = `500 ${Math.round(metaPx)}px ${fontPrimary}`;
        ctx.fillStyle = wmTextPrimary;
        ctx.fillText(extraLoc, rx, cy);
      }

      const hasRightText = rightBlockW > 0;
      const gapToDiv = Math.max(10, 18 * unit);
      const divX = hasRightText ? rightStartX - gapToDiv : pillX + pillW / 2;

      if (logo.showDivider && logo.position !== 'no_divider' && hasRightText) {
        ctx.strokeStyle =
          style.accentColor !== '#E53935'
            ? style.accentColor
            : hexToRgba(wmColorHex, 0.34);
        ctx.lineWidth = Math.max(1, 1.5 * unit);
        ctx.beginPath();
        ctx.moveTo(divX, cy - pillH * 0.25);
        ctx.lineTo(divX, cy + pillH * 0.25);
        ctx.stroke();
      }

      if (showLogo && logo.position !== 'left_of_model') {
        const metrics = measureLogoUnit(ctx, logo, customLogoImg, logoSize, fontPrimary);
        const logoX =
          logo.position === 'top_center'
            ? pillX + pillW / 2
            : hasRightText
            ? divX - gapToDiv - metrics.dw * 0.5
            : rx - metrics.dw * 0.5;
        drawLogoUnit(
          ctx,
          logo,
          customLogoImg,
          logoX,
          cy,
          logoSize,
          fontPrimary,
          wmTextPrimary
        );
      }

      ctx.restore();
    }
  }

  // ============================================================================
  // STYLE 7: Fichas técnicas en tarjetas (Imagen 1)
  // ============================================================================
  else if (style.styleId === 'tech_cards') {
    const unit = (outW / 1000) * wmScale * txtScale;
    const isPureWhite = wmColorHex.toUpperCase() === '#FFFFFF';
    const textPrimary = isPureWhite ? '#121316' : wmTextPrimary;
    const textSecondary = isPureWhite ? '#7A7E87' : wmTextMuted;
    const borderCol = isPureWhite ? 'rgba(18,19,22,0.22)' : hexToRgba(wmColorHex, 0.35);

    const cx = outW / 2;
    const topLineY = imgY + imgH + padBottom * 0.28;
    const titlePx = Math.max(12, Math.min(padBottom * 0.17, 29 * unit));
    const badgeSize = Math.max(20, Math.min(padBottom * 0.32, 38 * unit * logo.size));

    // Top centered row: Model | Logo (+ optional tag)
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
    const wModel = modelLabel ? ctx.measureText(modelLabel).width : 0;
    const logoMetrics = showLogo
      ? measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary)
      : { dw: 0, dh: 0 };
    const divGap = titlePx * 0.52;
    const hasDiv =
      Boolean(modelLabel && logoMetrics.dw > 0 && logo.showDivider && logo.position !== 'no_divider');
    const totalTopW =
      wModel +
      (modelLabel && logoMetrics.dw > 0 ? divGap * 2 : 0) +
      logoMetrics.dw;

    let tx = cx - totalTopW / 2;
    if (modelLabel) {
      ctx.fillStyle = textPrimary;
      ctx.textAlign = 'left';
      ctx.fillText(modelLabel, tx, topLineY);
      tx += wModel;
    }

    if (logoMetrics.dw > 0) {
      if (modelLabel) {
        if (hasDiv) {
          const divX = tx + divGap;
          ctx.strokeStyle =
            style.accentColor !== '#E53935' ? style.accentColor : borderCol;
          ctx.lineWidth = Math.max(1, 1.4 * unit);
          ctx.beginPath();
          ctx.moveTo(divX, topLineY - titlePx * 0.44);
          ctx.lineTo(divX, topLineY + titlePx * 0.44);
          ctx.stroke();
        }
        tx += divGap * 2;
      }
      drawLogoUnit(
        ctx,
        logo,
        customLogoImg,
        tx + logoMetrics.dw / 2,
        topLineY,
        badgeSize,
        fontPrimary,
        textPrimary
      );
    }

    // Bottom row: 4 rounded rectangular spec cards (S, ISO, mm, F)
    const cards: { val: string; label: string }[] = [];
    if (data.showShutter && data.shutterSpeed.trim()) {
      cards.push({ val: data.shutterSpeed.trim().replace(/s$/i, ''), label: 'S' });
    }
    if (data.showIso && data.iso.trim()) {
      cards.push({ val: data.iso.trim().replace(/^iso\s*/i, ''), label: 'ISO' });
    }
    if (data.showFocal && data.focalLength.trim()) {
      cards.push({ val: data.focalLength.trim().replace(/mm$/i, ''), label: 'mm' });
    }
    if (data.showAperture && data.aperture.trim()) {
      cards.push({ val: data.aperture.trim().replace(/^f\/?/i, ''), label: 'F' });
    }

    if (cards.length > 0) {
      const cardH = Math.max(24, Math.min(padBottom * 0.21, 38 * unit));
      const cardW = Math.max(52, Math.min(outW * 0.16, 86 * unit));
      const cardGap = Math.max(12, Math.min(outW * 0.04, 28 * unit));
      const totalCardsW = cards.length * cardW + (cards.length - 1) * cardGap;
      const cardTop = imgY + imgH + padBottom * 0.49;
      const valPx = Math.max(10, cardH * 0.44);
      const lblPx = Math.max(9, cardH * 0.4);

      let cardX = cx - totalCardsW / 2;
      for (const c of cards) {
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = Math.max(1, 1.3 * unit);
        roundRectPath(ctx, cardX, cardTop, cardW, cardH, cardH * 0.22);
        ctx.stroke();

        ctx.font = `600 ${Math.round(valPx)}px ${fontPrimary}`;
        ctx.fillStyle = textPrimary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.val, cardX + cardW / 2, cardTop + cardH / 2 + 0.5);

        ctx.font = `500 ${Math.round(lblPx)}px ${fontPrimary}`;
        ctx.fillStyle = textSecondary;
        ctx.textBaseline = 'top';
        ctx.fillText(c.label, cardX + cardW / 2, cardTop + cardH + cardH * 0.34);

        cardX += cardW + cardGap;
      }
    }
    ctx.restore();
  }

  // ============================================================================
  // STYLE 8: Barra lateral vertical izquierda (Imagen 2)
  // ============================================================================
  else if (style.styleId === 'side_rail') {
    const unit = baseScale * txtScale;
    const isPureWhite = wmColorHex.toUpperCase() === '#FFFFFF';
    const textPrimary = isPureWhite ? '#121316' : wmTextPrimary;
    const textSecondary = isPureWhite ? '#52565E' : wmTextMuted;
    const divCol = isPureWhite ? 'rgba(18,19,22,0.28)' : hexToRgba(wmColorHex, 0.35);

    const padEdge = Math.max(22, outH * 0.032);
    const exifPx = Math.max(10, Math.min(railW * 0.24, 21 * unit));
    const titlePx = Math.max(11, Math.min(railW * 0.28, 25 * unit));
    const badgeSize = Math.max(18, Math.min(railW * 0.78, 36 * unit * logo.size));
    const axisX = railW / 2;

    ctx.save();
    ctx.translate(axisX, 0);
    ctx.rotate(Math.PI / 2);

    // Top of vertical strip: EXIF parameters reading downwards
    const exifLine = exifParts.join('  ');
    if (exifLine) {
      ctx.font = `500 ${Math.round(exifPx)}px ${fontPrimary}`;
      ctx.fillStyle = textSecondary;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(exifLine, padEdge, 0);
    }

    // Bottom of vertical strip: [Model] | [Logo] reading downwards to the bottom corner
    let rxCursor = outH - padEdge;
    const logoMetrics = showLogo
      ? measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary)
      : { dw: 0, dh: 0 };

    if (showLogo && logoMetrics.dw > 0) {
      drawLogoUnit(
        ctx,
        logo,
        customLogoImg,
        rxCursor - logoMetrics.dw / 2,
        0,
        badgeSize,
        fontPrimary,
        textPrimary
      );
      rxCursor -= logoMetrics.dw;
    }

    if (modelLabel) {
      if (showLogo && logoMetrics.dw > 0) {
        const divGap = titlePx * 0.52;
        if (logo.showDivider && logo.position !== 'no_divider') {
          const divPos = rxCursor - divGap;
          ctx.strokeStyle =
            style.accentColor !== '#E53935' ? style.accentColor : divCol;
          ctx.lineWidth = Math.max(1, 1.4 * unit);
          ctx.beginPath();
          ctx.moveTo(divPos, -titlePx * 0.48);
          ctx.lineTo(divPos, titlePx * 0.48);
          ctx.stroke();
        }
        rxCursor -= divGap * 2;
      }

      ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
      ctx.fillStyle = textPrimary;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(modelLabel, rxCursor, 0);
    }

    ctx.restore();
  }

  // ============================================================================
  // STYLE 9: Galería editorial con título superior (Imagen 3)
  // ============================================================================
  else if (style.styleId === 'gallery_frame') {
    const unit = (outW / 1000) * wmScale * txtScale;
    const isPureWhite = wmColorHex.toUpperCase() === '#FFFFFF';
    const textPrimary = isPureWhite ? '#121316' : wmTextPrimary;
    const textSecondary = isPureWhite ? '#6E737D' : wmTextMuted;
    const divCol = isPureWhite ? 'rgba(18,19,22,0.45)' : hexToRgba(wmColorHex, 0.45);

    const topY = padTop * 0.56;
    const titlePx = Math.max(11, Math.min(padTop * 0.34, 24 * unit));
    const exifPx = Math.max(9, Math.min(padBottom * 0.21, 19.5 * unit));
    const subPx = Math.max(8, exifPx * 0.88);
    const badgeSize = Math.max(16, Math.min(padTop * 0.58, 28 * unit * logo.size));

    ctx.save();
    // Top-left aligned with photo edge: [Model] | [Logo / Tag]
    let tx = imgX;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    if (modelLabel) {
      ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
      ctx.fillStyle = textPrimary;
      ctx.fillText(modelLabel, tx, topY);
      tx += ctx.measureText(modelLabel).width;
    }

    const logoMetrics = showLogo
      ? measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary)
      : { dw: 0, dh: 0 };

    if (showLogo && logoMetrics.dw > 0) {
      if (modelLabel) {
        const divGap = titlePx * 0.48;
        if (logo.showDivider && logo.position !== 'no_divider') {
          const divX = tx + divGap;
          ctx.strokeStyle =
            style.accentColor !== '#E53935' ? style.accentColor : divCol;
          ctx.lineWidth = Math.max(1, 1.4 * unit);
          ctx.beginPath();
          ctx.moveTo(divX, topY - titlePx * 0.38);
          ctx.lineTo(divX, topY + titlePx * 0.38);
          ctx.stroke();
        }
        tx += divGap * 2;
      }
      drawLogoUnit(
        ctx,
        logo,
        customLogoImg,
        tx + logoMetrics.dw / 2,
        topY,
        badgeSize,
        fontPrimary,
        textPrimary
      );
      tx += logoMetrics.dw;
    } else if (tagLabel) {
      if (modelLabel) {
        const divGap = titlePx * 0.48;
        if (logo.showDivider && logo.position !== 'no_divider') {
          const divX = tx + divGap;
          ctx.strokeStyle = divCol;
          ctx.lineWidth = Math.max(1, 1.4 * unit);
          ctx.beginPath();
          ctx.moveTo(divX, topY - titlePx * 0.38);
          ctx.lineTo(divX, topY + titlePx * 0.38);
          ctx.stroke();
        }
        tx += divGap * 2;
      }
      ctx.font = `500 ${Math.round(titlePx * 0.9)}px ${fontPrimary}`;
      ctx.fillStyle = textPrimary;
      ctx.fillText(tagLabel, tx, topY);
    }

    // Bottom-left: Line 1 EXIF, Line 2 Date/time
    const botY1 = imgY + imgH + padBottom * 0.37;
    const botY2 = imgY + imgH + padBottom * 0.63;
    const exifLine = exifParts.join('  ');
    const dateLine =
      data.showDate && data.dateTimeRaw
        ? formatExifDate(data.dateTimeRaw, data.dateFormat)
        : '';

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    if (exifLine) {
      ctx.font = `600 ${Math.round(exifPx)}px ${fontPrimary}`;
      ctx.fillStyle = textPrimary;
      ctx.fillText(exifLine, imgX, botY1);
    }
    if (dateLine) {
      ctx.font = `500 ${Math.round(subPx)}px ${fontPrimary}`;
      ctx.fillStyle = textSecondary;
      ctx.fillText(dateLine, imgX, exifLine ? botY2 : botY1);
    }

    // Bottom-right: GPS coordinates or Location
    const rightInfo =
      data.showGps && data.gpsCoords.trim()
        ? data.gpsCoords.trim()
        : data.showLocation && data.location.trim()
        ? data.location.trim()
        : '';

    if (rightInfo) {
      ctx.font = `500 ${Math.round(subPx)}px ${fontPrimary}`;
      ctx.fillStyle = textSecondary;
      ctx.textAlign = 'right';
      ctx.fillText(rightInfo, imgX + imgW, botY1);
    }

    ctx.restore();
  }

  // ============================================================================
  // STYLE 10: Horizonte central dividido (Modelo izquierda · Fecha derecha)
  // ============================================================================
  else if (style.styleId === 'center_split') {
    const unit = baseScale * txtScale;
    const padX = Math.max(20, imgW * 0.044);
    const centerY = imgH * 0.5;
    const titlePx = Math.max(12, 23 * unit);
    const datePx = Math.max(11, 22 * unit);
    const subPx = Math.max(9, 17 * unit);
    const badgeSize = Math.max(18, 28 * unit * logo.size);

    ctx.save();
    ctx.shadowColor = isColorLight(wmColorHex)
      ? 'rgba(0,0,0,0.44)'
      : 'rgba(255,255,255,0.22)';
    ctx.shadowBlur = Math.max(3, 6 * unit);
    ctx.shadowOffsetY = Math.max(1, 1.5 * unit);

    // Optional top-centered logo above horizon line
    if (showLogo && logo.position === 'top_center') {
      const metrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary);
      drawLogoUnit(
        ctx,
        logo,
        customLogoImg,
        imgW / 2,
        centerY - titlePx * 1.4 - metrics.dh * 0.4,
        badgeSize,
        fontPrimary,
        wmTextPrimary
      );
    }

    // Left side: [Model] (+ optional Logo / Tag)
    let lx = padX;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    if (showLogo && logo.position === 'left_of_model') {
      const logoMetrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary);
      if (logoMetrics.dw > 0) {
        drawLogoUnit(
          ctx,
          logo,
          customLogoImg,
          lx + logoMetrics.dw * 0.5,
          centerY,
          badgeSize,
          fontPrimary,
          wmTextPrimary
        );
        lx += logoMetrics.dw + titlePx * 0.44;
      }
    }

    if (modelLabel) {
      ctx.font = `700 ${Math.round(titlePx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextPrimary;
      ctx.fillText(modelLabel, lx, centerY);
      lx += ctx.measureText(modelLabel).width;
    }

    if (showLogo && logo.position !== 'left_of_model' && logo.position !== 'top_center') {
      const logoMetrics = measureLogoUnit(ctx, logo, customLogoImg, badgeSize, fontPrimary);
      if (logoMetrics.dw > 0) {
        if (modelLabel) {
          if (logo.showDivider && logo.position !== 'no_divider') {
            const divX = lx + titlePx * 0.42;
            ctx.strokeStyle = hexToRgba(wmColorHex, 0.72);
            ctx.lineWidth = Math.max(1.2, 1.5 * unit);
            ctx.beginPath();
            ctx.moveTo(divX, centerY - titlePx * 0.46);
            ctx.lineTo(divX, centerY + titlePx * 0.46);
            ctx.stroke();
            lx = divX + titlePx * 0.42;
          } else {
            lx += titlePx * 0.42;
          }
        }
        drawLogoUnit(
          ctx,
          logo,
          customLogoImg,
          lx + logoMetrics.dw * 0.5,
          centerY,
          badgeSize,
          fontPrimary,
          wmTextPrimary
        );
        lx += logoMetrics.dw;
      }
    }

    if (tagLabel) {
      if (lx > padX) {
        lx += titlePx * 0.42;
      }
      ctx.font = `500 ${Math.round(titlePx * 0.92)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextSecondary;
      ctx.fillText(tagLabel, lx, centerY);
    }

    // Right side: Date/Time (+ optional Location / GPS below if toggled ON)
    const dateStr =
      data.showDate && data.dateTimeRaw
        ? formatExifDate(data.dateTimeRaw, data.dateFormat)
        : '';
    const locStr = data.showLocation && data.location.trim() ? data.location.trim() : '';
    const gpsStr = data.showGps && data.gpsCoords.trim() ? data.gpsCoords.trim() : '';
    const extraRight = [locStr, gpsStr].filter(Boolean).join(' · ');

    const rx = imgW - padX;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    if (dateStr) {
      ctx.font = `600 ${Math.round(datePx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextPrimary;
      ctx.fillText(dateStr, rx, extraRight ? centerY - datePx * 0.52 : centerY);
    }
    if (extraRight) {
      ctx.font = `500 ${Math.round(subPx)}px ${fontPrimary}`;
      ctx.fillStyle = wmTextSecondary;
      ctx.fillText(extraRight, rx, dateStr ? centerY + subPx * 0.78 : centerY);
    }

    ctx.restore();
  }

  ctx.restore();
}
