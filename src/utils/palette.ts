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
  const hn = (((h % 360) + 360) % 360) / 360;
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
  lightAccent: '#4E7AD1',
  darkAccent: '#A6C4FF',
  accentInk: '#0A1324',
  softSurface: 'rgba(130, 170, 255, 0.2)',
  labAutoBg: '#F4F6FA',
  labAutoText: '#17191C',
  dominantHex: '#4E7AD1',
  bgBase: '#070A12',
  orb1: '78, 130, 224',
  orb2: '142, 110, 214',
  orb3: '62, 162, 174',
  glassTintRgb: '150, 185, 255',
  borderTintRgb: '206, 224, 255',
};

export function extractPaletteFromCanvas(canvas: HTMLCanvasElement): DynamicPalette {
  const sampleSize = 56;
  const temp = document.createElement('canvas');
  temp.width = sampleSize;
  temp.height = sampleSize;
  const ctx = temp.getContext('2d');
  if (!ctx) return DEFAULT_PALETTE;

  ctx.drawImage(canvas, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

  // Quantize into 18 hue buckets (17 chromatic + 1 neutral)
  const buckets = Array.from({ length: 18 }, (_, id) => ({
    id,
    count: 0,
    r: 0,
    g: 0,
    b: 0,
    satSum: 0,
    hueApprox: id * 21.2,
  }));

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
    if (l < 0.07 || l > 0.94) continue;

    // Weight chromatic pixels strongly so Material You picks expressive photo hues
    const weight = s > 0.16 ? 1 + s * 3.4 : 0.25;
    const idx = s < 0.12 ? 17 : Math.floor(h / 21.2) % 17;
    buckets[idx].count += weight;
    buckets[idx].r += r * weight;
    buckets[idx].g += g * weight;
    buckets[idx].b += b * weight;
    buckets[idx].satSum += s * weight;
  }

  if (total === 0) return DEFAULT_PALETTE;

  const sorted = [...buckets]
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);

  const primary = sorted[0];
  const domR = primary ? primary.r / primary.count : avgR / total;
  const domG = primary ? primary.g / primary.count : avgG / total;
  const domB = primary ? primary.b / primary.count : avgB / total;

  const [h1, s1, l1] = rgbToHsl(domR, domG, domB);

  // Pick a distinct secondary chromatic hue cluster if available in the photo
  let h2 = (h1 + 42) % 360;
  let s2 = Math.max(0.32, Math.min(0.68, s1));
  for (let i = 1; i < sorted.length; i++) {
    const cand = sorted[i];
    if (cand.id === 17) continue;
    const cr = cand.r / cand.count;
    const cg = cand.g / cand.count;
    const cb = cand.b / cand.count;
    const [ch, cs] = rgbToHsl(cr, cg, cb);
    const diff = Math.min(Math.abs(ch - h1), 360 - Math.abs(ch - h1));
    if (diff >= 28 && cand.count > (primary?.count || 1) * 0.16) {
      h2 = ch;
      s2 = Math.max(0.34, Math.min(0.72, cs * 1.1));
      break;
    }
  }

  const h3 = (h1 + 205) % 360;

  // Material You tonal ramp tuned specifically for Dark Obsidian Liquid Glass
  const tunedSat = Math.max(0.34, Math.min(0.68, s1 * 1.08));
  const [lr, lg, lb] = hslToRgb(h1, Math.min(0.55, tunedSat), 0.42);
  const [dr, dg, db] = hslToRgb(h1, Math.max(0.38, tunedSat), 0.78);
  const [inkR, inkG, inkB] = hslToRgb(h1, Math.min(0.45, tunedSat), 0.1);
  const [bgR, bgG, bgB] = hslToRgb(h1, Math.min(0.36, s1 * 0.75 + 0.1), 0.048);

  const [o1r, o1g, o1b] = hslToRgb(h1, Math.max(0.48, Math.min(0.78, s1 * 1.25)), 0.56);
  const [o2r, o2g, o2b] = hslToRgb(h2, Math.max(0.44, Math.min(0.72, s2)), 0.52);
  const [o3r, o3g, o3b] = hslToRgb(h3, Math.max(0.3, Math.min(0.52, tunedSat * 0.78)), 0.48);

  const [tintR, tintG, tintB] = hslToRgb(h1, Math.min(0.5, tunedSat * 0.9), 0.72);
  const [bdrR, bdrG, bdrB] = hslToRgb(h1, Math.min(0.45, tunedSat * 0.75), 0.86);

  const isPhotoDark = l1 < 0.45;
  const [barR, barG, barB] = isPhotoDark
    ? hslToRgb(h1, Math.min(0.24, s1 * 0.6), 0.11)
    : hslToRgb(h1, Math.min(0.18, s1 * 0.5), 0.95);

  return {
    lightAccent: rgbToHex(lr, lg, lb),
    darkAccent: rgbToHex(dr, dg, db),
    accentInk: rgbToHex(inkR, inkG, inkB),
    softSurface: `rgba(${dr}, ${dg}, ${db}, 0.22)`,
    labAutoBg: rgbToHex(barR, barG, barB),
    labAutoText: isPhotoDark ? '#F5F6F8' : '#17191C',
    dominantHex: rgbToHex(domR, domG, domB),
    bgBase: rgbToHex(bgR, bgG, bgB),
    orb1: `${o1r}, ${o1g}, ${o1b}`,
    orb2: `${o2r}, ${o2g}, ${o2b}`,
    orb3: `${o3r}, ${o3g}, ${o3b}`,
    glassTintRgb: `${tintR}, ${tintG}, ${tintB}`,
    borderTintRgb: `${bdrR}, ${bdrG}, ${bdrB}`,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length < 6) return [78, 122, 209];
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

export function applyDynamicPaletteToRoot(
  palette: DynamicPalette,
  theme: 'light' | 'dark' = 'dark'
): void {
  const root = document.documentElement;
  const isDark = theme === 'dark';

  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';

  if (isDark) {
    root.style.setProperty('--wm-accent', palette.darkAccent);
    root.style.setProperty('--wm-accent-soft', palette.softSurface);
    root.style.setProperty('--wm-accent-ink', palette.accentInk);
    root.style.setProperty('--wm-bg', palette.bgBase);
    root.style.setProperty('--wm-fg', '#F5F7FA');
    root.style.setProperty('--wm-fg-muted', 'rgba(245, 247, 250, 0.64)');
    root.style.setProperty('--wm-fg-subtle', 'rgba(245, 247, 250, 0.46)');
    root.style.setProperty('--wm-orb-1', palette.orb1);
    root.style.setProperty('--wm-orb-2', palette.orb2);
    root.style.setProperty('--wm-orb-3', palette.orb3);
    root.style.setProperty('--wm-glass-tint-rgb', palette.glassTintRgb);
    root.style.setProperty('--wm-border-tint-rgb', palette.borderTintRgb);
    root.style.backgroundColor = palette.bgBase;
  } else {
    const [dr, dg, db] = hexToRgb(palette.dominantHex);
    const [h, s] = rgbToHsl(dr, dg, db);
    const [bgR, bgG, bgB] = hslToRgb(h, Math.min(0.28, s * 0.42 + 0.08), 0.95);
    const lightBg = rgbToHex(bgR, bgG, bgB);
    const [lr, lg, lb] = hexToRgb(palette.lightAccent);
    const [tintR, tintG, tintB] = hslToRgb(h, Math.min(0.42, s * 0.62 + 0.12), 0.88);
    const [bdrR, bdrG, bdrB] = hslToRgb(h, Math.min(0.32, s * 0.4 + 0.08), 0.72);

    root.style.setProperty('--wm-accent', palette.lightAccent);
    root.style.setProperty('--wm-accent-soft', `rgba(${lr}, ${lg}, ${lb}, 0.14)`);
    root.style.setProperty('--wm-accent-ink', '#FFFFFF');
    root.style.setProperty('--wm-bg', lightBg);
    root.style.setProperty('--wm-fg', '#111622');
    root.style.setProperty('--wm-fg-muted', 'rgba(17, 22, 34, 0.64)');
    root.style.setProperty('--wm-fg-subtle', 'rgba(17, 22, 34, 0.46)');
    root.style.setProperty('--wm-orb-1', palette.orb1);
    root.style.setProperty('--wm-orb-2', palette.orb2);
    root.style.setProperty('--wm-orb-3', palette.orb3);
    root.style.setProperty('--wm-glass-tint-rgb', `${tintR}, ${tintG}, ${tintB}`);
    root.style.setProperty('--wm-border-tint-rgb', `${bdrR}, ${bdrG}, ${bdrB}`);
    root.style.backgroundColor = lightBg;
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', root.style.getPropertyValue('--wm-bg') || (isDark ? '#070A12' : '#F3F6FB'));
  }
}
