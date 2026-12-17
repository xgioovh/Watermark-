import { DynamicPalette } from '../types/watermark';

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, hn) * 255),
    Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  ];
}

export const DEFAULT_PALETTE: DynamicPalette = {
  lightAccent: '#556B5B',
  darkAccent: '#8EA895',
  softSurface: 'rgba(85, 107, 91, 0.14)',
  labAutoBg: '#F4F3EF',
  labAutoText: '#17191C',
  dominantHex: '#556B5B',
};

export function extractPaletteFromCanvas(canvas: HTMLCanvasElement): DynamicPalette {
  const sampleSize = 48;
  const temp = document.createElement('canvas');
  temp.width = sampleSize;
  temp.height = sampleSize;
  const ctx = temp.getContext('2d');
  if (!ctx) return DEFAULT_PALETTE;

  ctx.drawImage(canvas, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

  // Quantize into 16 hue buckets + neutral accumulator
  const buckets: { count: number; r: number; g: number; b: number; satSum: number }[] = Array.from(
    { length: 18 },
    () => ({ count: 0, r: 0, g: 0, b: 0, satSum: 0 })
  );

  let avgR = 0;
  let avgG = 0;
  let avgB = 0;
  let total = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 128) continue;

    avgR += r;
    avgG += g;
    avgB += b;
    total++;

    const [h, s, l] = rgbToHsl(r, g, b);
    // Prefer colors that aren't clipped pure white or pitch black
    if (l < 0.08 || l > 0.94) continue;

    const weight = s > 0.14 ? 1 + s * 2 : 0.4;
    const idx = s < 0.12 ? 17 : Math.floor(h / 21.2) % 17;
    buckets[idx].count += weight;
    buckets[idx].r += r * weight;
    buckets[idx].g += g * weight;
    buckets[idx].b += b * weight;
    buckets[idx].satSum += s * weight;
  }

  if (total === 0) return DEFAULT_PALETTE;

  let best = buckets[0];
  for (const b of buckets) {
    if (b.count > best.count) best = b;
  }

  const domR = best.count > 0 ? best.r / best.count : avgR / total;
  const domG = best.count > 0 ? best.g / best.count : avgG / total;
  const domB = best.count > 0 ? best.b / best.count : avgB / total;

  const [h, s, l] = rgbToHsl(domR, domG, domB);
  // Material You tonal mapping: gentle saturation, readable contrast in light & dark
  const tunedSat = Math.max(0.18, Math.min(0.48, s));
  const [lr, lg, lb] = hslToRgb(h, tunedSat, 0.36);
  const [dr, dg, db] = hslToRgb(h, Math.max(0.22, tunedSat), 0.68);
  // Soft tinted lab bar based on photo's lightness
  const isPhotoDark = l < 0.45;
  const [barR, barG, barB] = isPhotoDark
    ? hslToRgb(h, Math.min(0.22, s * 0.6), 0.11)
    : hslToRgb(h, Math.min(0.18, s * 0.5), 0.95);

  return {
    lightAccent: rgbToHex(lr, lg, lb),
    darkAccent: rgbToHex(dr, dg, db),
    softSurface: `rgba(${lr}, ${lg}, ${lb}, 0.14)`,
    labAutoBg: rgbToHex(barR, barG, barB),
    labAutoText: isPhotoDark ? '#F5F6F8' : '#17191C',
    dominantHex: rgbToHex(domR, domG, domB),
  };
}
