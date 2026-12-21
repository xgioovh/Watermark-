export type EditorTab = 'auto' | 'filters' | 'adjust' | 'optics' | 'crop';
export type SkyPreset = 'vivid' | 'luminous' | 'radiant' | 'ember' | 'airy' | 'afterglow' | 'stormy';
export type FilterCategory = 'all' | 'leica' | 'zeiss' | 'hasselblad' | 'film' | 'luts';
export type FilterPreset =
  | 'original'
  | 'leica_authentic'
  | 'leica_vibrant'
  | 'leica_bw_natural'
  | 'leica_bw_hc'
  | 'leica_eternal'
  | 'zeiss_natural'
  | 'zeiss_tpop'
  | 'zeiss_classic_bw'
  | 'hasselblad_natural'
  | 'hasselblad_editorial'
  | 'classic_chrome'
  | 'positive_film'
  | 'portra_400'
  | 'cine_800t';
export type AspectPreset = 'original' | '1:1' | '4:5' | '3:2' | '4:3' | '16:9' | '9:16' | '2.39:1';

export interface EditorState {
  auto: {
    enhanceEnabled: boolean;
    enhanceAmount: number;
    dynamicEnabled: boolean;
    dynamicAmount: number;
  };
  sky: {
    enabled: boolean;
    preset: SkyPreset;
    intensity: number;
    reach: number;
    invert: boolean;
  };
  filter: {
    preset: FilterPreset;
    customLutId: string | null;
    intensity: number;
  };
  adjust: {
    exposure: number;
    contrast: number;
    highlights: number;
    shadows: number;
    saturation: number;
    vibrance: number;
    warmth: number;
    tint: number;
    blacks: number;
  };
  optics: {
    vignetteIntensity: number;
    vignetteSoftness: number;
    grainIntensity: number;
    grainSize: 0 | 1;
    sharpness: number;
  };
  crop: {
    aspect: AspectPreset;
    rotationTurns: number;
    flipH: boolean;
    horizonDeg: number;
  };
}

export interface StoredLut {
  id: string;
  name: string;
  size: number;
  rawText: string;
}

export interface ParsedCubeLut {
  size: number;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  data: Float32Array;
}

export interface QuickRecipe {
  id: string;
  name: string;
  state: Omit<EditorState, 'crop'>;
}

export const INITIAL_EDITOR_STATE: EditorState = {
  auto: { enhanceEnabled: false, enhanceAmount: 50, dynamicEnabled: false, dynamicAmount: 50 },
  sky: { enabled: false, preset: 'vivid', intensity: 50, reach: 55, invert: false },
  filter: { preset: 'original', customLutId: null, intensity: 100 },
  adjust: {
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    saturation: 0,
    vibrance: 0,
    warmth: 0,
    tint: 0,
    blacks: 0,
  },
  optics: {
    vignetteIntensity: 0,
    vignetteSoftness: 60,
    grainIntensity: 0,
    grainSize: 0,
    sharpness: 0,
  },
  crop: {
    aspect: 'original',
    rotationTurns: 0,
    flipH: false,
    horizonDeg: 0,
  },
};

export const SKY_PRESETS: { id: SkyPreset; label: string }[] = [
  { id: 'vivid', label: 'Vivid' },
  { id: 'luminous', label: 'Luminous' },
  { id: 'radiant', label: 'Radiant' },
  { id: 'ember', label: 'Ember' },
  { id: 'airy', label: 'Airy' },
  { id: 'afterglow', label: 'Afterglow' },
  { id: 'stormy', label: 'Stormy' },
];

export const FILTER_CATEGORIES: { id: FilterCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'leica', label: 'Leica' },
  { id: 'zeiss', label: 'Zeiss' },
  { id: 'hasselblad', label: 'Hasselblad' },
  { id: 'film', label: 'Película' },
  { id: 'luts', label: 'Mis LUTs' },
];

export const FILTER_PRESETS: { id: FilterPreset; label: string; shortLabel: string; category: FilterCategory }[] = [
  { id: 'original', label: 'Original', shortLabel: 'Original', category: 'all' },
  { id: 'leica_authentic', label: 'Leica Authentic', shortLabel: 'Authentic', category: 'leica' },
  { id: 'leica_vibrant', label: 'Leica Vibrant', shortLabel: 'Vibrant', category: 'leica' },
  { id: 'leica_bw_natural', label: 'Leica BW Natural', shortLabel: 'BW Natural', category: 'leica' },
  { id: 'leica_bw_hc', label: 'Leica BW HC', shortLabel: 'BW HC', category: 'leica' },
  { id: 'leica_eternal', label: 'Leica Eternal', shortLabel: 'Eternal', category: 'leica' },
  { id: 'zeiss_natural', label: 'Zeiss Natural', shortLabel: 'Natural', category: 'zeiss' },
  { id: 'zeiss_tpop', label: 'Zeiss T* Pop', shortLabel: 'T* Pop', category: 'zeiss' },
  { id: 'zeiss_classic_bw', label: 'Zeiss Classic BW', shortLabel: 'Classic BW', category: 'zeiss' },
  { id: 'hasselblad_natural', label: 'Hasselblad Natural', shortLabel: 'Natural', category: 'hasselblad' },
  { id: 'hasselblad_editorial', label: 'Hasselblad Editorial', shortLabel: 'Editorial', category: 'hasselblad' },
  { id: 'classic_chrome', label: 'Classic Chrome', shortLabel: 'Chrome', category: 'film' },
  { id: 'positive_film', label: 'Positive Film', shortLabel: 'Positive', category: 'film' },
  { id: 'portra_400', label: 'Portra 400', shortLabel: 'Portra 400', category: 'film' },
  { id: 'cine_800t', label: 'Cine 800T', shortLabel: 'Cine 800T', category: 'film' },
];

export const ASPECT_PRESETS: { id: AspectPreset; label: string; ratio: number | null }[] = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '2.39:1', label: '2.39:1', ratio: 2.39 },
];

const LUTS_KEY = 'wm_editor_luts_v1';
const RECIPES_KEY = 'wm_editor_recipes_v1';
const parsedLutCache = new Map<string, ParsedCubeLut>();

export function isEditorStatePristine(s: EditorState): boolean {
  const autoActive =
    (s.auto.enhanceEnabled && s.auto.enhanceAmount > 0) ||
    (s.auto.dynamicEnabled && s.auto.dynamicAmount > 0);
  const skyActive = s.sky.enabled && s.sky.intensity > 0;
  const filterActive =
    s.filter.intensity > 0 && (s.filter.customLutId !== null || s.filter.preset !== 'original');
  const a = s.adjust;
  const adjActive =
    Math.abs(a.exposure) > 0.01 ||
    a.contrast !== 0 ||
    a.highlights !== 0 ||
    a.shadows !== 0 ||
    a.saturation !== 0 ||
    a.vibrance !== 0 ||
    a.warmth !== 0 ||
    a.tint !== 0 ||
    a.blacks !== 0;
  const optActive =
    s.optics.vignetteIntensity > 0 || s.optics.grainIntensity > 0 || s.optics.sharpness > 0;
  const cropActive =
    s.crop.aspect !== 'original' ||
    s.crop.rotationTurns % 4 !== 0 ||
    s.crop.flipH ||
    Math.abs(s.crop.horizonDeg) > 0.05;
  return !autoActive && !skyActive && !filterActive && !adjActive && !optActive && !cropActive;
}

export function loadStoredLuts(): StoredLut[] {
  try {
    const raw = localStorage.getItem(LUTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredLuts(list: StoredLut[]): void {
  try {
    localStorage.setItem(LUTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

export function loadQuickRecipes(): QuickRecipe[] {
  try {
    const raw = localStorage.getItem(RECIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuickRecipes(list: QuickRecipe[]): void {
  try {
    localStorage.setItem(RECIPES_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
}

export function parseCubeText(text: string): ParsedCubeLut {
  let size = 0;
  const domainMin: [number, number, number] = [0, 0, 0];
  const domainMax: [number, number, number] = [1, 1, 1];
  let values: Float32Array | null = null;
  let idx = 0;

  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    const head = parts[0].toUpperCase();
    if (head === 'TITLE') continue;
    if (head === 'LUT_1D_SIZE') throw new Error('Solo se admiten LUTs 3D (.cube)');
    if (head === 'LUT_3D_SIZE') {
      size = parseInt(parts[1], 10);
      if (!Number.isFinite(size) || size < 2 || size > 65) {
        throw new Error('Tamaño LUT no válido');
      }
      values = new Float32Array(size * size * size * 3);
      continue;
    }
    if (head === 'DOMAIN_MIN' && parts.length >= 4) {
      domainMin[0] = parseFloat(parts[1]) || 0;
      domainMin[1] = parseFloat(parts[2]) || 0;
      domainMin[2] = parseFloat(parts[3]) || 0;
      continue;
    }
    if (head === 'DOMAIN_MAX' && parts.length >= 4) {
      domainMax[0] = parseFloat(parts[1]) || 1;
      domainMax[1] = parseFloat(parts[2]) || 1;
      domainMax[2] = parseFloat(parts[3]) || 1;
      continue;
    }
    if (values && parts.length >= 3 && idx + 2 < values.length) {
      const r = parseFloat(parts[0]);
      const g = parseFloat(parts[1]);
      const b = parseFloat(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        values[idx++] = r;
        values[idx++] = g;
        values[idx++] = b;
      }
    }
  }
  if (!values || idx < values.length) {
    throw new Error('Archivo .cube incompleto o inválido');
  }
  return { size, domainMin, domainMax, data: values };
}

function getParsedLut(id: string): ParsedCubeLut | null {
  const cached = parsedLutCache.get(id);
  if (cached) return cached;
  const entry = loadStoredLuts().find((l) => l.id === id);
  if (!entry) return null;
  try {
    const parsed = parseCubeText(entry.rawText);
    parsedLutCache.set(id, parsed);
    return parsed;
  } catch {
    return null;
  }
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clampByte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

function smoothStep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function buildCurve(points: [number, number][]): Float32Array {
  const lut = new Float32Array(256);
  const pts = [...points].sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    if (x <= pts[0][0]) {
      lut[i] = clamp01(pts[0][1]);
    } else if (x >= pts[pts.length - 1][0]) {
      lut[i] = clamp01(pts[pts.length - 1][1]);
    } else {
      let p0 = pts[0];
      let p1 = pts[1];
      for (let k = 0; k < pts.length - 1; k++) {
        if (x >= pts[k][0] && x <= pts[k + 1][0]) {
          p0 = pts[k];
          p1 = pts[k + 1];
          break;
        }
      }
      const span = Math.max(0.0001, p1[0] - p0[0]);
      const t = clamp01((x - p0[0]) / span);
      const s = t * t * (3 - 2 * t);
      lut[i] = clamp01(p0[1] + (p1[1] - p0[1]) * s);
    }
  }
  return lut;
}

function boxBlurFloat(data: Float32Array, w: number, h: number, radius: number): void {
  if (radius <= 0) return;
  const tmp = new Float32Array(w * h);
  const win = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += data[row + Math.max(0, Math.min(w - 1, k))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      sum +=
        data[row + Math.min(w - 1, x + radius + 1)] -
        data[row + Math.max(0, x - radius)];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += tmp[Math.max(0, Math.min(h - 1, k)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      data[y * w + x] = sum / win;
      sum +=
        tmp[Math.min(h - 1, y + radius + 1) * w + x] -
        tmp[Math.max(0, y - radius) * w + x];
    }
  }
}

// Precomputed power LUTs eliminate millions of Math.pow calls per frame
const SH_MASK_LUT = new Float32Array(256);
const HI_MASK_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const l = i / 255;
  SH_MASK_LUT[i] = Math.pow(clamp01(1 - l / 0.56), 1.4);
  HI_MASK_LUT[i] = Math.pow(clamp01((l - 0.5) / 0.5), 1.3);
}

function applyAutoEnhance(d: Uint8ClampedArray, amount: number): void {
  const userScale = clamp01(amount);
  if (userScale <= 0.001) return;
  const pxCount = d.length / 4;
  const step = Math.max(1, Math.floor(pxCount / 40000));
  const hist = new Int32Array(256);
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumSat = 0;
  let samples = 0;

  for (let i = 0; i < pxCount; i += step) {
    const o = i * 4;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    const l = Math.min(255, Math.max(0, Math.floor(0.299 * r + 0.587 * g + 0.114 * b)));
    hist[l]++;
    sumR += r;
    sumG += g;
    sumB += b;
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
    const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
    sumSat += (mx - mn) / 255;
    samples++;
  }
  if (samples === 0) return;

  const avgR = sumR / samples;
  const avgG = sumG / samples;
  const avgB = sumB / samples;
  const avgAll = (avgR + avgG + avgB) / 3;
  const avgSat = sumSat / samples;

  // Compute histogram percentiles to adapt automatically to how flat/dark/bright the photo is
  const lowTarget = samples * 0.01;
  const highTarget = samples * 0.99;
  let acc = 0;
  let p1 = 0;
  let p99 = 255;
  for (let b = 0; b < 256; b++) {
    acc += hist[b];
    if (acc >= lowTarget) {
      p1 = b;
      break;
    }
  }
  acc = 0;
  for (let b = 0; b < 256; b++) {
    acc += hist[b];
    if (acc >= highTarget) {
      p99 = b;
      break;
    }
  }

  // Adaptive auto strength: stronger when photo is flat/underexposed, gentle when already well balanced
  const rangeDeficit = clamp01((235 - (p99 - p1)) / 120);
  const expDeficit = clamp01(Math.abs(126 - avgAll) / 90);
  const castDiff = Math.max(Math.abs(avgR - avgAll), Math.abs(avgG - avgAll), Math.abs(avgB - avgAll)) / 255;
  const autoMix = clamp01((0.46 + 0.34 * Math.max(rangeDeficit, expDeficit) + 0.20 * clamp01(castDiff * 4)) * userScale);

  const warmthRatio = avgB > 1 ? avgR / avgB : 1;
  const sunsetGuard =
    warmthRatio > 1.18 ? 1 - clamp01((warmthRatio - 1.18) / 0.55) * 0.72 : 1;
  const wbStrength = 0.46 * autoMix * sunsetGuard;

  const clampVal = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const gainR = 1 + ((avgR > 10 ? clampVal(avgAll / avgR, 0.9, 1.1) : 1) - 1) * wbStrength;
  const gainG = 1 + ((avgG > 10 ? clampVal(avgAll / avgG, 0.93, 1.07) : 1) - 1) * wbStrength;
  const gainB = 1 + ((avgB > 10 ? clampVal(avgAll / avgB, 0.9, 1.1) : 1) - 1) * wbStrength;

  const effLow = Math.min(38, p1 * 0.62 * autoMix);
  const effHigh = 255 - Math.min(38, (255 - p99) * 0.62 * autoMix);
  const span = Math.max(132, effHigh - effLow);
  const midNudge = clampVal((126 - avgAll) / 255, -0.09, 0.16) * autoMix;

  const mapChannel = (gain: number) => {
    const lut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) {
      let x = clamp01((v * gain - effLow) / span);
      x = clamp01(x + midNudge * x * (1 - x) * 3.8);
      // Gentle S-curve micro-contrast when image is flat
      const sLift = (x - 0.5) * (1 + 0.12 * rangeDeficit * autoMix) + 0.5;
      lut[v] = clampByte(clamp01(sLift) * 255);
    }
    return lut;
  };
  const lutR = mapChannel(gainR);
  const lutG = mapChannel(gainG);
  const lutB = mapChannel(gainB);

  // Subtle adaptive vibrance boost only when photo lacks natural color depth
  const vibBoost = avgSat < 0.28 ? clamp01((0.28 - avgSat) / 0.20) * 0.22 * autoMix : 0.04 * autoMix;

  if (vibBoost <= 0.005) {
    for (let o = 0; o < d.length; o += 4) {
      d[o] = lutR[d[o]];
      d[o + 1] = lutG[d[o + 1]];
      d[o + 2] = lutB[d[o + 2]];
    }
    return;
  }

  for (let o = 0; o < d.length; o += 4) {
    let r = lutR[d[o]];
    let g = lutG[d[o + 1]];
    let b = lutB[d[o + 2]];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
    const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
    const curSat = (mx - mn) / 255;
    const skinGuard = r > g && g > b && r - b > 20 ? 0.45 : 1;
    const mul = 1 + vibBoost * (1 - curSat) * skinGuard;
    d[o] = clampByte(l + (r - l) * mul);
    d[o + 1] = clampByte(l + (g - l) * mul);
    d[o + 2] = clampByte(l + (b - l) * mul);
  }
}

function applyDynamicHdr(d: Uint8ClampedArray, w: number, h: number, amount: number): void {
  const userScale = clamp01(amount);
  if (userScale <= 0.001) return;

  // Analyze shadow/highlight fractions to auto-calibrate HDR recovery per image
  const pxCount = d.length / 4;
  const step = Math.max(1, Math.floor(pxCount / 30000));
  let darkCount = 0;
  let brightCount = 0;
  let total = 0;
  for (let i = 0; i < pxCount; i += step) {
    const o = i * 4;
    const l = 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2];
    if (l < 68) darkCount++;
    else if (l > 192) brightCount++;
    total++;
  }
  const darkFrac = total > 0 ? darkCount / total : 0.2;
  const brightFrac = total > 0 ? brightCount / total : 0.2;
  const autoMix = clamp01((0.48 + 0.36 * clamp01(darkFrac * 2.2) + 0.28 * clamp01(brightFrac * 2.2)) * userScale);

  const scale = Math.min(1, 160 / Math.max(w, h));
  const bw = Math.max(8, Math.round(w * scale));
  const bh = Math.max(8, Math.round(h * scale));
  const base = new Float32Array(bw * bh);

  for (let by = 0; by < bh; by++) {
    const sy = Math.min(h - 1, Math.floor((by * h) / bh));
    const sRow = sy * w;
    const bRow = by * bw;
    for (let bx = 0; bx < bw; bx++) {
      const sx = Math.min(w - 1, Math.floor((bx * w) / bw));
      const o = (sRow + sx) * 4;
      base[bRow + bx] = (0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]) / 255;
    }
  }
  const rad = Math.max(3, Math.floor(Math.min(bw, bh) / 18));
  boxBlurFloat(base, bw, bh, rad);
  boxBlurFloat(base, bw, bh, rad);

  const shPow = (0.50 + 0.34 * clamp01(darkFrac * 2.4)) * autoMix;
  const hiPow = (0.36 + 0.26 * clamp01(brightFrac * 2.4)) * autoMix;
  const satScale = 0.14 * autoMix;

  for (let y = 0; y < h; y++) {
    const fy = (y / h) * (bh - 1);
    const y0 = Math.floor(fy);
    const y1 = Math.min(bh - 1, y0 + 1);
    const wy = fy - y0;
    const row = y * w;
    const bRow0 = y0 * bw;
    const bRow1 = y1 * bw;
    for (let x = 0; x < w; x++) {
      const fx = (x / w) * (bw - 1);
      const x0 = Math.floor(fx);
      const x1 = Math.min(bw - 1, x0 + 1);
      const wx = fx - x0;
      const top = base[bRow0 + x0] * (1 - wx) + base[bRow0 + x1] * wx;
      const bot = base[bRow1 + x0] * (1 - wx) + base[bRow1 + x1] * wx;
      const localL = top * (1 - wy) + bot * wy;
      const li = clampByte(localL * 255);

      const shM = SH_MASK_LUT[li];
      const hiM = HI_MASK_LUT[li];
      const gain = 1 + shM * shPow - hiM * hiPow;

      const o = (row + x) * 4;
      let r = d[o] * gain;
      let g = d[o + 1] * gain;
      let b = d[o + 2] * gain;
      if (r > 255) r = 255;
      if (g > 255) g = 255;
      if (b > 255) b = 255;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const satBoost = 1 + satScale * (shM * 0.5 + hiM * 0.6);
      d[o] = clampByte(luma + (r - luma) * satBoost);
      d[o + 1] = clampByte(luma + (g - luma) * satBoost);
      d[o + 2] = clampByte(luma + (b - luma) * satBoost);
    }
  }
}

function applySky(d: Uint8ClampedArray, w: number, h: number, sky: EditorState['sky']): void {
  const intensity = clamp01(sky.intensity / 100);
  if (!sky.enabled || intensity <= 0.001) return;
  const reachFrac = 0.25 + (sky.reach / 100) * 0.65;
  const scale = Math.min(1, 200 / Math.max(w, h));
  const mw = Math.max(12, Math.round(w * scale));
  const mh = Math.max(12, Math.round(h * scale));
  const mask = new Float32Array(mw * mh);
  const lumaSmall = new Float32Array(mw * mh);

  for (let my = 0; my < mh; my++) {
    const sy = Math.min(h - 1, Math.floor((my * h) / mh));
    const yNorm = my / Math.max(1, mh - 1);
    const vertW = smoothStep(reachFrac + 0.16, reachFrac * 0.35, yNorm);
    for (let mx = 0; mx < mw; mx++) {
      const sx = Math.min(w - 1, Math.floor((mx * w) / mw));
      const o = (sy * w + sx) * 4;
      const r = d[o] / 255;
      const g = d[o + 1] / 255;
      const b = d[o + 2] / 255;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      lumaSmall[my * mw + mx] = luma;
      const mxC = Math.max(r, g, b);
      const mnC = Math.min(r, g, b);
      const sat = mxC > 0.001 ? (mxC - mnC) / mxC : 0;
      const lumW = smoothStep(0.18, 0.44, luma);
      const isBlue = b >= g - 0.03 && b >= r - 0.02;
      const isCloud = sat < 0.24 && luma > 0.48;
      const isSunset = r > g + 0.02 && (r > b + 0.03 || b > g + 0.01) && luma > 0.32;
      const isFoliage = g > r + 0.05 && g > b + 0.06 && sat > 0.18;
      let aff = isBlue ? 1 : isCloud ? 0.88 : isSunset ? 0.82 : 0.36;
      if (isFoliage) aff *= 0.12;
      mask[my * mw + mx] = clamp01(vertW * lumW * aff);
    }
  }

  for (let my = 1; my < mh - 1; my++) {
    for (let mx = 1; mx < mw - 1; mx++) {
      const i = my * mw + mx;
      const grad =
        Math.abs(lumaSmall[i + 1] - lumaSmall[i - 1]) +
        Math.abs(lumaSmall[i + mw] - lumaSmall[i - mw]);
      if (grad > 0.16 && lumaSmall[i] < 0.45) mask[i] *= 0.35;
    }
  }
  boxBlurFloat(mask, mw, mh, Math.max(2, Math.floor(Math.min(mw, mh) / 48)));

  let stormBase: Float32Array | null = null;
  if (sky.preset === 'stormy') {
    stormBase = lumaSmall.slice();
    boxBlurFloat(stormBase, mw, mh, Math.max(3, Math.floor(Math.min(mw, mh) / 26)));
  }

  const softRoll = (v: number) =>
    v <= 0.72 ? Math.max(0, v) : 0.72 + (v - 0.72) / (1 + (v - 0.72) * 2.2);

  for (let y = 0; y < h; y++) {
    const fy = (y / h) * (mh - 1);
    const y0 = Math.floor(fy);
    const y1 = Math.min(mh - 1, y0 + 1);
    const wy = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = (x / w) * (mw - 1);
      const x0 = Math.floor(fx);
      const x1 = Math.min(mw - 1, x0 + 1);
      const wx = fx - x0;
      let m = clamp01(
        (mask[y0 * mw + x0] * (1 - wx) + mask[y0 * mw + x1] * wx) * (1 - wy) +
          (mask[y1 * mw + x0] * (1 - wx) + mask[y1 * mw + x1] * wx) * wy
      );
      if (sky.invert) m = 1 - m;
      const eff = m * intensity;
      if (eff <= 0.004) continue;

      const o = (y * w + x) * 4;
      const sr = d[o] / 255;
      const sg = d[o + 1] / 255;
      const sb = d[o + 2] / 255;
      const luma = 0.299 * sr + 0.587 * sg + 0.114 * sb;
      let tr = sr;
      let tg = sg;
      let tb = sb;

      switch (sky.preset) {
        case 'vivid': {
          tr = ((sr - 0.5) * 1.18 + 0.5) * 0.9;
          tg = ((sg - 0.5) * 1.14 + 0.5) * 0.97;
          tb = ((sb - 0.5) * 1.2 + 0.5) * 1.14;
          const l2 = 0.299 * tr + 0.587 * tg + 0.114 * tb;
          tr = l2 + (tr - l2) * 1.38;
          tg = l2 + (tg - l2) * 1.32;
          tb = l2 + (tb - l2) * 1.48;
          break;
        }
        case 'luminous':
          tr = softRoll(sr * 1.13 + 0.03);
          tg = softRoll(sg * 1.14 + 0.03);
          tb = softRoll(sb * 1.16 + 0.04);
          break;
        case 'radiant': {
          tr = sr * 1.18 + 0.06;
          tg = sg * 1.07 + 0.02;
          tb = sb * 0.84;
          const l2 = 0.299 * tr + 0.587 * tg + 0.114 * tb;
          tr = l2 + (tr - l2) * 1.25;
          tg = l2 + (tg - l2) * 1.15;
          tb = l2 + (tb - l2) * 1.08;
          break;
        }
        case 'ember':
          tr = (sr * 1.26 + 0.09 - 0.5) * 1.16 + 0.5;
          tg = (sg * 0.95 + 0.01 - 0.5) * 1.1 + 0.5;
          tb = (sb * 0.72 - 0.5) * 1.08 + 0.5;
          break;
        case 'airy': {
          tr = (sr - 0.5) * 0.82 + 0.55;
          tg = (sg - 0.5) * 0.84 + 0.56;
          tb = (sb - 0.5) * 0.86 + 0.59;
          const l2 = 0.299 * tr + 0.587 * tg + 0.114 * tb;
          tr = l2 + (tr - l2) * 0.82;
          tg = l2 + (tg - l2) * 0.84;
          tb = l2 + (tb - l2) * 0.92;
          break;
        }
        case 'afterglow':
          tr = sr * 1.14 + 0.07 * (1 - luma * 0.4);
          tg = sg * 0.9;
          tb = sb * 1.16 + 0.06 * (1 - luma * 0.3);
          break;
        case 'stormy': {
          const bLuma =
            (stormBase![y0 * mw + x0] * (1 - wx) + stormBase![y0 * mw + x1] * wx) * (1 - wy) +
            (stormBase![y1 * mw + x0] * (1 - wx) + stormBase![y1 * mw + x1] * wx) * wy;
          const det = (luma - bLuma) * 1.45;
          tr = sr * 0.84 + det - 0.03;
          tg = sg * 0.88 + det;
          tb = sb * 0.96 + det + 0.04;
          const l2 = 0.299 * tr + 0.587 * tg + 0.114 * tb;
          tr = ((l2 + (tr - l2) * 0.68) - 0.5) * 1.28 + 0.5;
          tg = ((l2 + (tg - l2) * 0.72) - 0.5) * 1.28 + 0.5;
          tb = ((l2 + (tb - l2) * 0.82) - 0.5) * 1.24 + 0.5;
          break;
        }
      }

      const inv = 1 - eff;
      d[o] = clampByte((sr * inv + clamp01(tr) * eff) * 255);
      d[o + 1] = clampByte((sg * inv + clamp01(tg) * eff) * 255);
      d[o + 2] = clampByte((sb * inv + clamp01(tb) * eff) * 255);
    }
  }
}

interface ProfileSpec {
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  sat?: number;
  bw?: [number, number, number];
  sh?: [number, number, number];
  hi?: [number, number, number];
  redBoost?: number;
  bgDarken?: number;
  vignette?: number;
  grain?: number;
  micro?: number;
}

function getProfileSpec(preset: FilterPreset): ProfileSpec | null {
  switch (preset) {
    case 'original':
      return null;
    case 'leica_authentic': {
      const c = buildCurve([[0, 0], [0.16, 0.085], [0.5, 0.49], [0.84, 0.875], [1, 0.99]]);
      return { r: c, g: c, b: buildCurve([[0, 0], [0.16, 0.085], [0.5, 0.485], [0.84, 0.86], [1, 0.975]]), sat: 0.88, sh: [0.015, 0.005, -0.012], hi: [0.022, 0.01, -0.015], bgDarken: 0.09, vignette: 0.12 };
    }
    case 'leica_vibrant': {
      const c = buildCurve([[0, 0], [0.22, 0.19], [0.5, 0.52], [0.8, 0.84], [1, 0.99]]);
      return { r: c, g: c, b: c, sat: 1.14, redBoost: 0.1, hi: [0.015, 0.008, -0.005] };
    }
    case 'leica_bw_natural': {
      const c = buildCurve([[0, 0.01], [0.24, 0.22], [0.52, 0.52], [0.8, 0.82], [1, 0.985]]);
      return { r: c, g: c, b: c, bw: [0.3, 0.59, 0.11] };
    }
    case 'leica_bw_hc': {
      const c = buildCurve([[0, 0], [0.18, 0.07], [0.48, 0.47], [0.78, 0.89], [1, 1]]);
      return { r: c, g: c, b: c, bw: [0.33, 0.57, 0.1] };
    }
    case 'leica_eternal':
      return {
        r: buildCurve([[0, 0.055], [0.25, 0.24], [0.55, 0.54], [0.85, 0.85], [1, 0.97]]),
        g: buildCurve([[0, 0.048], [0.25, 0.235], [0.55, 0.535], [0.85, 0.845], [1, 0.965]]),
        b: buildCurve([[0, 0.04], [0.25, 0.22], [0.55, 0.515], [0.85, 0.82], [1, 0.945]]),
        sat: 0.76, sh: [0.032, 0.015, -0.02], hi: [0.018, 0.008, -0.01],
      };
    case 'zeiss_natural': {
      const c = buildCurve([[0, 0], [0.25, 0.24], [0.5, 0.505], [0.75, 0.765], [1, 1]]);
      return { r: c, g: c, b: c, sat: 1.02 };
    }
    case 'zeiss_tpop': {
      const c = buildCurve([[0, 0], [0.2, 0.17], [0.5, 0.51], [0.82, 0.86], [1, 1]]);
      return { r: c, g: c, b: buildCurve([[0, 0], [0.2, 0.175], [0.5, 0.525], [0.82, 0.875], [1, 1]]), sat: 1.16, micro: 0.28 };
    }
    case 'zeiss_classic_bw': {
      const c = buildCurve([[0, 0.005], [0.22, 0.19], [0.5, 0.51], [0.78, 0.83], [1, 0.995]]);
      return { r: c, g: c, b: c, bw: [0.27, 0.61, 0.12], micro: 0.2 };
    }
    case 'hasselblad_natural':
      return {
        r: buildCurve([[0, 0.012], [0.25, 0.24], [0.55, 0.56], [0.82, 0.835], [1, 0.96]]),
        g: buildCurve([[0, 0.01], [0.25, 0.238], [0.55, 0.555], [0.82, 0.83], [1, 0.955]]),
        b: buildCurve([[0, 0.008], [0.25, 0.232], [0.55, 0.545], [0.82, 0.82], [1, 0.945]]),
        sat: 0.98, hi: [0.025, 0.014, -0.014],
      };
    case 'hasselblad_editorial': {
      const c = buildCurve([[0, 0.032], [0.2, 0.175], [0.5, 0.495], [0.82, 0.835], [1, 0.95]]);
      return { r: c, g: c, b: c, sat: 0.8, sh: [0.008, 0.008, 0.012], hi: [0.016, 0.01, -0.008], bgDarken: 0.08 };
    }
    case 'classic_chrome': {
      const c = buildCurve([[0, 0.015], [0.2, 0.155], [0.5, 0.495], [0.82, 0.845], [1, 0.975]]);
      return { r: c, g: c, b: buildCurve([[0, 0.02], [0.2, 0.165], [0.5, 0.5], [0.82, 0.84], [1, 0.96]]), sat: 0.82, sh: [-0.015, 0.01, 0.024], hi: [0.016, 0.008, -0.014], redBoost: 0.12 };
    }
    case 'positive_film': {
      const c = buildCurve([[0, 0], [0.18, 0.105], [0.5, 0.51], [0.82, 0.885], [1, 1]]);
      return { r: c, g: c, b: c, sat: 1.24, sh: [-0.028, 0.018, 0.036], hi: [0.018, 0.006, -0.01] };
    }
    case 'portra_400':
      return {
        r: buildCurve([[0, 0.048], [0.22, 0.245], [0.55, 0.575], [0.85, 0.865], [1, 0.97]]),
        g: buildCurve([[0, 0.042], [0.22, 0.238], [0.55, 0.562], [0.85, 0.855], [1, 0.96]]),
        b: buildCurve([[0, 0.046], [0.22, 0.23], [0.55, 0.545], [0.85, 0.835], [1, 0.945]]),
        sat: 0.92, sh: [0.022, 0.014, -0.008], hi: [0.032, 0.02, -0.018], grain: 0.14,
      };
    case 'cine_800t':
      return {
        r: buildCurve([[0, 0.022], [0.22, 0.165], [0.52, 0.505], [0.84, 0.885], [1, 0.99]]),
        g: buildCurve([[0, 0.032], [0.22, 0.195], [0.52, 0.515], [0.84, 0.865], [1, 0.975]]),
        b: buildCurve([[0, 0.055], [0.22, 0.245], [0.52, 0.52], [0.84, 0.82], [1, 0.935]]),
        sat: 1.06, sh: [-0.042, 0.026, 0.068], hi: [0.065, 0.026, -0.045],
      };
  }
}

function applyCubeLut(d: Uint8ClampedArray, lut: ParsedCubeLut, mix: number): void {
  const n = lut.size;
  const n1 = n - 1;
  const nSq = n * n;
  const ld = lut.data;
  const inv = 1 - mix;
  const spanR = Math.max(0.0001, lut.domainMax[0] - lut.domainMin[0]);
  const spanG = Math.max(0.0001, lut.domainMax[1] - lut.domainMin[1]);
  const spanB = Math.max(0.0001, lut.domainMax[2] - lut.domainMin[2]);

  for (let o = 0; o < d.length; o += 4) {
    const ri = d[o];
    const gi = d[o + 1];
    const bi = d[o + 2];
    const rf = clamp01((ri / 255 - lut.domainMin[0]) / spanR) * n1;
    const gf = clamp01((gi / 255 - lut.domainMin[1]) / spanG) * n1;
    const bf = clamp01((bi / 255 - lut.domainMin[2]) / spanB) * n1;
    const r0 = Math.floor(rf);
    const g0 = Math.floor(gf);
    const b0 = Math.floor(bf);
    const r1 = Math.min(n1, r0 + 1);
    const g1 = Math.min(n1, g0 + 1);
    const b1 = Math.min(n1, b0 + 1);
    const dr = rf - r0;
    const dg = gf - g0;
    const db = bf - b0;

    const i000 = (b0 * nSq + g0 * n + r0) * 3;
    const i100 = (b0 * nSq + g0 * n + r1) * 3;
    const i010 = (b0 * nSq + g1 * n + r0) * 3;
    const i110 = (b0 * nSq + g1 * n + r1) * 3;
    const i001 = (b1 * nSq + g0 * n + r0) * 3;
    const i101 = (b1 * nSq + g0 * n + r1) * 3;
    const i011 = (b1 * nSq + g1 * n + r0) * 3;
    const i111 = (b1 * nSq + g1 * n + r1) * 3;

    const w000 = (1 - dr) * (1 - dg) * (1 - db);
    const w100 = dr * (1 - dg) * (1 - db);
    const w010 = (1 - dr) * dg * (1 - db);
    const w110 = dr * dg * (1 - db);
    const w001 = (1 - dr) * (1 - dg) * db;
    const w101 = dr * (1 - dg) * db;
    const w011 = (1 - dr) * dg * db;
    const w111 = dr * dg * db;

    const outR =
      ld[i000] * w000 + ld[i100] * w100 + ld[i010] * w010 + ld[i110] * w110 +
      ld[i001] * w001 + ld[i101] * w101 + ld[i011] * w011 + ld[i111] * w111;
    const outG =
      ld[i000 + 1] * w000 + ld[i100 + 1] * w100 + ld[i010 + 1] * w010 + ld[i110 + 1] * w110 +
      ld[i001 + 1] * w001 + ld[i101 + 1] * w101 + ld[i011 + 1] * w011 + ld[i111 + 1] * w111;
    const outB =
      ld[i000 + 2] * w000 + ld[i100 + 2] * w100 + ld[i010 + 2] * w010 + ld[i110 + 2] * w110 +
      ld[i001 + 2] * w001 + ld[i101 + 2] * w101 + ld[i011 + 2] * w011 + ld[i111 + 2] * w111;

    d[o] = clampByte(ri * inv + clamp01(outR) * 255 * mix);
    d[o + 1] = clampByte(gi * inv + clamp01(outG) * 255 * mix);
    d[o + 2] = clampByte(bi * inv + clamp01(outB) * 255 * mix);
  }
}

function applyUnsharp(d: Uint8ClampedArray, w: number, h: number, amount: number): void {
  const k = clamp01(amount) * 0.72;
  if (k <= 0.005 || w < 4 || h < 4) return;
  const luma = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    luma[i] = 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2];
  }
  const blurred = luma.slice();
  boxBlurFloat(blurred, w, h, 1);
  for (let i = 0; i < w * h; i++) {
    const diff = (luma[i] - blurred[i]) * k;
    if (Math.abs(diff) < 1) continue;
    const o = i * 4;
    d[o] = clampByte(d[o] + diff);
    d[o + 1] = clampByte(d[o + 1] + diff);
    d[o + 2] = clampByte(d[o + 2] + diff);
  }
}

function applyVignette(d: Uint8ClampedArray, w: number, h: number, intensity: number, softness: number): void {
  const amt = clamp01(intensity) * 0.85;
  if (amt <= 0.001) return;
  const inner = 0.22 + (1 - clamp01(softness)) * 0.45;
  const outer = 1.08 + clamp01(softness) * 0.24;
  const cx = w * 0.5;
  const cy = h * 0.5;
  for (let y = 0; y < h; y++) {
    const dy = (y - cy) / Math.max(1, cy);
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / Math.max(1, cx);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= inner) continue;
      const mul = 1 - smoothStep(inner, outer, dist) * amt;
      const o = (y * w + x) * 4;
      d[o] = clampByte(d[o] * mul);
      d[o + 1] = clampByte(d[o + 1] * mul);
      d[o + 2] = clampByte(d[o + 2] * mul);
    }
  }
}

function grainHash(x: number, y: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) | 0;
  n = n ^ (n >>> 16);
  return (n & 0xffff) / 65535;
}

function applyGrain(d: Uint8ClampedArray, w: number, h: number, intensity: number, size: 0 | 1): void {
  const amp = clamp01(intensity) * 28;
  if (amp <= 0.1) return;
  const grid = size === 1 ? 420 : 760;
  for (let y = 0; y < h; y++) {
    const gy = Math.floor((y * grid) / Math.max(1, h));
    for (let x = 0; x < w; x++) {
      const gx = Math.floor((x * grid) / Math.max(1, w));
      const noise = (grainHash(gx, gy) - 0.5) * 2;
      const o = (y * w + x) * 4;
      const luma = (0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]) / 255;
      const midW = 0.35 + 0.65 * clamp01(1 - Math.abs(luma - 0.5) * 1.9);
      const delta = noise * amp * midW;
      d[o] = clampByte(d[o] + delta);
      d[o + 1] = clampByte(d[o + 1] + delta);
      d[o + 2] = clampByte(d[o + 2] + delta);
    }
  }
}

// Cache scaled source ImageData per preview resolution to avoid redrawing huge originals every slider frame
const previewSourceCache = new WeakMap<
  HTMLCanvasElement,
  { maxLongEdge: number; width: number; height: number; pixels: Uint8ClampedArray }
>();

function getScaledSourcePixels(
  source: HTMLCanvasElement,
  sw: number,
  sh: number,
  maxLongEdge: number
): Uint8ClampedArray | null {
  const cached = previewSourceCache.get(source);
  if (cached && cached.maxLongEdge === maxLongEdge && cached.width === sw && cached.height === sh) {
    return cached.pixels;
  }
  const tmp = document.createElement('canvas');
  tmp.width = sw;
  tmp.height = sh;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tctx) return null;
  tctx.drawImage(source, 0, 0, sw, sh);
  const pixels = tctx.getImageData(0, 0, sw, sh).data;
  previewSourceCache.set(source, { maxLongEdge, width: sw, height: sh, pixels });
  return pixels;
}

/**
 * Applies the exact ordered editing pipeline:
 * Automático -> Cielo -> Filtros -> Ajustes -> Óptica -> Recorte
 */
export function renderEditedCanvas(
  source: HTMLCanvasElement,
  state: EditorState,
  applyCrop = true,
  maxLongEdge?: number
): HTMLCanvasElement {
  let sw = source.width;
  let sh = source.height;
  if (maxLongEdge && Math.max(sw, sh) > maxLongEdge) {
    const ratio = maxLongEdge / Math.max(sw, sh);
    sw = Math.max(1, Math.round(sw * ratio));
    sh = Math.max(1, Math.round(sh * ratio));
  }

  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d');
  if (!wctx) return work;

  if (isEditorStatePristine(state)) {
    wctx.drawImage(source, 0, 0, sw, sh);
  } else {
    const imgData = wctx.createImageData(sw, sh);
    const d = imgData.data;

    if (maxLongEdge && maxLongEdge > 0) {
      const cachedPixels = getScaledSourcePixels(source, sw, sh, maxLongEdge);
      if (cachedPixels) {
        d.set(cachedPixels);
      } else {
        wctx.drawImage(source, 0, 0, sw, sh);
        d.set(wctx.getImageData(0, 0, sw, sh).data);
      }
    } else {
      wctx.drawImage(source, 0, 0, sw, sh);
      d.set(wctx.getImageData(0, 0, sw, sh).data);
    }

    // 1. Automático (100% auto-calibrated per image when enabled)
    if (state.auto.enhanceEnabled && state.auto.enhanceAmount > 0) {
      applyAutoEnhance(d, state.auto.enhanceAmount / 100);
    }
    if (state.auto.dynamicEnabled && state.auto.dynamicAmount > 0) {
      applyDynamicHdr(d, sw, sh, state.auto.dynamicAmount / 100);
    }

    // 2. Cielo
    if (state.sky.enabled && state.sky.intensity > 0) {
      applySky(d, sw, sh, state.sky);
    }

    // 3. Filtros
    if (state.filter.intensity > 0) {
      const mix = clamp01(state.filter.intensity / 100);
      if (state.filter.customLutId) {
        const lut = getParsedLut(state.filter.customLutId);
        if (lut) applyCubeLut(d, lut, mix);
      } else {
        const spec = getProfileSpec(state.filter.preset);
        if (spec) {
          const inv = 1 - mix;
          const sat = spec.sat ?? 1;
          for (let o = 0; o < d.length; o += 4) {
            const sr = d[o] / 255;
            const sg = d[o + 1] / 255;
            const sb = d[o + 2] / 255;
            let r: number;
            let g: number;
            let b: number;
            if (spec.bw) {
              const gray = clamp01(spec.bw[0] * sr + spec.bw[1] * sg + spec.bw[2] * sb);
              const m = spec.r[clampByte(gray * 255)];
              r = g = b = m;
            } else {
              r = spec.r[d[o]];
              g = spec.g[d[o + 1]];
              b = spec.b[d[o + 2]];
              const l = 0.299 * r + 0.587 * g + 0.114 * b;
              if (Math.abs(sat - 1) > 0.001) {
                r = l + (r - l) * sat;
                g = l + (g - l) * sat;
                b = l + (b - l) * sat;
              }
              if (spec.redBoost && r > g && r > b) {
                const rw = clamp01((r - Math.max(g, b)) * 2) * spec.redBoost;
                r += rw * 0.18;
                g += rw * 0.03;
              }
              if (spec.bgDarken && (b > r || g > r)) {
                const bw = clamp01((Math.max(b, g) - r) * 1.5) * spec.bgDarken;
                r *= 1 - bw * 0.5;
                g *= 1 - bw * 0.8;
                b *= 1 - bw * 0.8;
              }
              const shW = Math.pow(1 - l, 1.6);
              const hiW = Math.pow(l, 1.6);
              if (spec.sh) {
                r += spec.sh[0] * shW;
                g += spec.sh[1] * shW;
                b += spec.sh[2] * shW;
              }
              if (spec.hi) {
                r += spec.hi[0] * hiW;
                g += spec.hi[1] * hiW;
                b += spec.hi[2] * hiW;
              }
            }
            d[o] = clampByte((sr * inv + clamp01(r) * mix) * 255);
            d[o + 1] = clampByte((sg * inv + clamp01(g) * mix) * 255);
            d[o + 2] = clampByte((sb * inv + clamp01(b) * mix) * 255);
          }
          if (spec.micro) applyUnsharp(d, sw, sh, spec.micro * mix);
          if (spec.vignette) applyVignette(d, sw, sh, spec.vignette * mix, 0.72);
          if (spec.grain) applyGrain(d, sw, sh, spec.grain * mix, 0);
        }
      }
    }

    // 4. Ajustes
    const adj = state.adjust;
    if (
      Math.abs(adj.exposure) > 0.01 ||
      adj.contrast !== 0 ||
      adj.highlights !== 0 ||
      adj.shadows !== 0 ||
      adj.saturation !== 0 ||
      adj.vibrance !== 0 ||
      adj.warmth !== 0 ||
      adj.tint !== 0 ||
      adj.blacks !== 0
    ) {
      const expMul = Math.pow(2, adj.exposure * 0.85);
      const cf = 1 + (adj.contrast / 100) * 0.65;
      const hiS = (adj.highlights / 100) * 0.34;
      const shS = (adj.shadows / 100) * 0.38;
      const satMul = 1 + (adj.saturation / 100) * 0.9;
      const vib = (adj.vibrance / 100) * 0.85;
      const warm = (adj.warmth / 100) * 0.14;
      const tint = (adj.tint / 100) * 0.11;
      const fade = (adj.blacks / 100) * 0.18;
      const lut = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        let v = clamp01((i / 255) * expMul);
        if (Math.abs(shS) > 0.001) v += shS * Math.pow(1 - v, 1.9) * 0.75;
        if (Math.abs(hiS) > 0.001) v += hiS * Math.pow(v, 1.9) * 0.75;
        v = (v - 0.5) * cf + 0.5;
        if (fade > 0.001) v = fade + v * (1 - fade * 0.45);
        lut[i] = clamp01(v);
      }
      for (let o = 0; o < d.length; o += 4) {
        let r = lut[d[o]];
        let g = lut[d[o + 1]];
        let b = lut[d[o + 2]];
        if (Math.abs(warm) > 0.0005 || Math.abs(tint) > 0.0005) {
          r += warm + tint * 0.45;
          g -= tint * 0.65;
          b -= warm - tint * 0.45;
        }
        if (Math.abs(satMul - 1) > 0.001 || Math.abs(vib) > 0.001) {
          const l = 0.299 * r + 0.587 * g + 0.114 * b;
          let mul = satMul;
          if (Math.abs(vib) > 0.001) {
            const curSat = clamp01(Math.max(r, g, b) - Math.min(r, g, b));
            const isSkin = r > g && g > b && r - b > 0.08;
            mul += vib * (1 - curSat) * (isSkin ? 0.42 : 1);
          }
          r = l + (r - l) * mul;
          g = l + (g - l) * mul;
          b = l + (b - l) * mul;
        }
        d[o] = clampByte(clamp01(r) * 255);
        d[o + 1] = clampByte(clamp01(g) * 255);
        d[o + 2] = clampByte(clamp01(b) * 255);
      }
    }

    // 5. Óptica
    if (state.optics.sharpness > 0) applyUnsharp(d, sw, sh, state.optics.sharpness / 100);
    if (state.optics.vignetteIntensity > 0) {
      applyVignette(d, sw, sh, state.optics.vignetteIntensity / 100, state.optics.vignetteSoftness / 100);
    }
    if (state.optics.grainIntensity > 0) {
      applyGrain(d, sw, sh, state.optics.grainIntensity / 100, state.optics.grainSize);
    }

    wctx.putImageData(imgData, 0, 0);
  }

  // 6. Recorte
  if (!applyCrop) return work;
  const turns = ((state.crop.rotationTurns % 4) + 4) % 4;
  const swapWH = turns % 2 === 1;
  const rw = swapWH ? sh : sw;
  const rh = swapWH ? sw : sh;

  const rot = document.createElement('canvas');
  rot.width = rw;
  rot.height = rh;
  const rctx = rot.getContext('2d');
  if (!rctx) return work;

  rctx.save();
  rctx.translate(rw / 2, rh / 2);
  if (state.crop.flipH) rctx.scale(-1, 1);
  if (turns !== 0) rctx.rotate((turns * Math.PI) / 2);
  if (Math.abs(state.crop.horizonDeg) > 0.05) {
    const rad = (Math.abs(state.crop.horizonDeg) * Math.PI) / 180;
    const zoom = Math.max(
      (rw * Math.cos(rad) + rh * Math.sin(rad)) / rw,
      (rh * Math.cos(rad) + rw * Math.sin(rad)) / rh
    );
    rctx.rotate((state.crop.horizonDeg * Math.PI) / 180);
    rctx.scale(zoom, zoom);
  }
  rctx.drawImage(work, -sw / 2, -sh / 2, sw, sh);
  rctx.restore();

  const ratioObj = ASPECT_PRESETS.find((a) => a.id === state.crop.aspect);
  if (!ratioObj || !ratioObj.ratio) return rot;

  const target = ratioObj.ratio;
  const cur = rw / rh;
  let cw = rw;
  let ch = rh;
  let cx = 0;
  let cy = 0;
  if (cur > target) {
    cw = Math.max(1, Math.round(rh * target));
    cx = Math.floor((rw - cw) / 2);
  } else {
    ch = Math.max(1, Math.round(rw / target));
    cy = Math.floor((rh - ch) / 2);
  }
  if (cw === rw && ch === rh) return rot;

  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const octx = out.getContext('2d');
  octx?.drawImage(rot, cx, cy, cw, ch, 0, 0, cw, ch);
  return out;
}
