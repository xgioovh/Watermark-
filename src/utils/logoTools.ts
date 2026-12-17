import { PresetLogoId } from '../types/watermark';

export type PresetBgMode =
  | 'transparent'
  | 'flood_black'
  | 'key_black'
  | 'key_white'
  | 'flood_white'
  | 'flood_white_motorola'
  | 'badge';

export interface PresetLogoItem {
  id: PresetLogoId;
  label: string;
  src: string;
  bgMode: PresetBgMode;
}

export const PRESET_LOGOS: PresetLogoItem[] = [
  {
    id: 'leica_red',
    label: 'Leica',
    src: '/assets/aistudio/Leica_Camera.svg_a511bade.png',
    bgMode: 'transparent',
  },
  {
    id: 'leica_white',
    label: 'Leica Blanco',
    src: '/assets/aistudio/da538262e99a19b434d69f17773cae1b_64afc8b0.jpg',
    bgMode: 'flood_black',
  },
  {
    id: 'leica_shield',
    label: 'Leica Escudo',
    src: '/assets/aistudio/1797488991264_e4e116f8.jpg',
    bgMode: 'flood_black',
  },
  {
    id: 'hasselblad',
    label: 'Hasselblad',
    src: '/assets/aistudio/074c34ba0882679ee22b034ff59e780f_36f0694e.jpg',
    bgMode: 'key_black',
  },
  {
    id: 'zeiss',
    label: 'Zeiss',
    src: '/assets/aistudio/cbe0f3d5f0dc7daf01d2f2b45f7cda67_79055cb6.jpg',
    bgMode: 'flood_white',
  },
  {
    id: 'sony',
    label: 'Sony',
    src: '/assets/aistudio/cb3b54713514a606fc42225f1d92f6d6_db0ac9d3.jpg',
    bgMode: 'key_black',
  },
  {
    id: 'canon_red',
    label: 'Canon Rojo',
    src: '/assets/aistudio/1d5a211ad7b2d4aed3f3ab4f40f28b7e_f15cc7c3.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'canon_black',
    label: 'Canon',
    src: '/assets/aistudio/30911d93df147875018f543fc5871dc2_1f6bbcd8.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'apple',
    label: 'Apple',
    src: '/assets/aistudio/53d4300e331e9260beb70d77e6d8b2ed_787e8385.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'samsung',
    label: 'Samsung',
    src: '/assets/aistudio/146efe84c8d3e7af75ab6746578cf3c8_583e4fb6.jpg',
    bgMode: 'flood_white',
  },
  {
    id: 'honor',
    label: 'Honor',
    src: '/assets/aistudio/83bf690c3b62cfb911d16b68d266ddef_411fb916.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'huawei',
    label: 'Huawei',
    src: '/assets/aistudio/14e4408b7c2c2f97e679e90df1011db5_65e74c92.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'nubia',
    label: 'Nubia',
    src: '/assets/aistudio/2cd9ec648109972ea22b3a2f987042cf_635883a1.jpg',
    bgMode: 'flood_white',
  },
  {
    id: 'oneplus',
    label: 'OnePlus',
    src: '/assets/aistudio/ea7043e8187e08fa44002b3b0bbb0b33_f31aa4b6.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'poco',
    label: 'POCO',
    src: '/assets/aistudio/03499271922999145a126e6b8e47f961_06ba216a.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'motorola',
    label: 'Motorola',
    src: '/assets/aistudio/2f7921788b00b4379618c36e1298a0aa_c2a23f9f.jpg',
    bgMode: 'flood_white_motorola',
  },
  {
    id: 'zte',
    label: 'ZTE',
    src: '/assets/aistudio/3e451af2872ff8b5c7b100fbe1a8589b_897ea8c9.jpg',
    bgMode: 'key_white',
  },
  {
    id: 'iqoo',
    label: 'iQOO',
    src: '/assets/aistudio/a0c5a7cf72d99603d74ae5b1e742f0eb_29ce65d1.jpg',
    bgMode: 'badge',
  },
  {
    id: 'xmage',
    label: 'XMAGE',
    src: '/assets/aistudio/xmage_logo.png',
    bgMode: 'transparent',
  },
];

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar el logo'));
    img.src = src;
  });
}

function floodFillEdges(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  isBgPixel: (r: number, g: number, b: number, a: number) => boolean
): void {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryPush = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    const i = p * 4;
    if (isBgPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    tryPush(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;
    const x = p % w;
    const y = (p / w) | 0;
    tryPush(x + 1, y);
    tryPush(x - 1, y);
    tryPush(x, y + 1);
    tryPush(x, y - 1);
  }
}

function trimTransparentBounds(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const d = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return canvas;

  const pad = 2;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = sw;
  trimmed.height = sh;
  const tctx = trimmed.getContext('2d');
  if (tctx) {
    tctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return trimmed;
}

const presetLogoCache = new Map<string, { dataUrl: string; img: HTMLImageElement }>();

export async function getProcessedPresetLogo(
  preset: PresetLogoItem
): Promise<{ dataUrl: string; img: HTMLImageElement }> {
  const cached = presetLogoCache.get(preset.id);
  if (cached) return cached;

  const rawImg = await loadImageElement(preset.src);
  const w = rawImg.naturalWidth || rawImg.width;
  const h = rawImg.naturalHeight || rawImg.height;
  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const cw = Math.max(2, Math.round(w * scale));
  const ch = Math.max(2, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: preset.src, img: rawImg };
  }
  ctx.drawImage(rawImg, 0, 0, cw, ch);

  if (preset.bgMode !== 'transparent' && preset.bgMode !== 'badge') {
    const imgData = ctx.getImageData(0, 0, cw, ch);
    const d = imgData.data;

    if (preset.bgMode === 'flood_black') {
      floodFillEdges(d, cw, ch, (r, g, b) => r < 26 && g < 26 && b < 26);
    } else if (preset.bgMode === 'flood_white') {
      floodFillEdges(d, cw, ch, (r, g, b) => r > 228 && g > 228 && b > 228);
    } else if (preset.bgMode === 'flood_white_motorola') {
      floodFillEdges(d, cw, ch, (r, g, b) => r > 228 && g > 228 && b > 228);
      // Key white holes inside wordmark letters on the right side (x > 26% width)
      const protectX = Math.round(cw * 0.27);
      for (let y = 0; y < ch; y++) {
        for (let x = protectX; x < cw; x++) {
          const i = (y * cw + x) * 4;
          if (d[i] > 234 && d[i + 1] > 234 && d[i + 2] > 234) {
            d[i + 3] = 0;
          }
        }
      }
    } else if (preset.bgMode === 'key_black') {
      for (let i = 0; i < d.length; i += 4) {
        const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
        if (lum < 22) {
          d[i + 3] = 0;
        } else if (lum < 58) {
          d[i + 3] = Math.round(((lum - 22) / 36) * 255);
        }
      }
    } else if (preset.bgMode === 'key_white') {
      for (let i = 0; i < d.length; i += 4) {
        const minC = Math.min(d[i], d[i + 1], d[i + 2]);
        if (minC > 236) {
          d[i + 3] = 0;
        } else if (minC > 206) {
          d[i + 3] = Math.round(((236 - minC) / 30) * 255);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  const trimmed = preset.bgMode === 'badge' ? canvas : trimTransparentBounds(canvas);
  const dataUrl = trimmed.toDataURL('image/png');
  const finalImg = await loadImageElement(dataUrl);
  const result = { dataUrl, img: finalImg };
  presetLogoCache.set(preset.id, result);
  return result;
}

/**
 * Removes solid/white background from an uploaded PNG/WebP logo locally.
 */
export async function processCustomPngLogo(
  originalDataUrl: string,
  removeBackground: boolean,
  tolerance: number
): Promise<string> {
  if (!removeBackground) return originalDataUrl;

  const img = await loadImageElement(originalDataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w === 0 || h === 0) return originalDataUrl;

  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return originalDataUrl;

  ctx.drawImage(img, 0, 0, cw, ch);
  const imgData = ctx.getImageData(0, 0, cw, ch);
  const d = imgData.data;

  const cornerCoords = [
    [0, 0],
    [cw - 1, 0],
    [0, ch - 1],
    [cw - 1, ch - 1],
  ];

  let transparentCorners = 0;
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let opaqueCorners = 0;

  for (const [cx, cy] of cornerCoords) {
    const idx = (cy * cw + cx) * 4;
    if (d[idx + 3] < 40) {
      transparentCorners++;
    } else {
      bgR += d[idx];
      bgG += d[idx + 1];
      bgB += d[idx + 2];
      opaqueCorners++;
    }
  }

  if (transparentCorners >= 3 || opaqueCorners === 0) {
    return originalDataUrl;
  }

  bgR /= opaqueCorners;
  bgG /= opaqueCorners;
  bgB /= opaqueCorners;

  const maxDist = Math.max(8, tolerance * 2.6);
  const featherRange = Math.max(10, maxDist * 0.28);

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const a = d[i + 3];
    if (a === 0) continue;

    const dist = Math.sqrt((r - bgR) ** 2 + (g - bgG) ** 2 + (b - bgB) ** 2);
    if (dist <= maxDist) {
      d[i + 3] = 0;
    } else if (dist < maxDist + featherRange) {
      const factor = (dist - maxDist) / featherRange;
      d[i + 3] = Math.round(a * factor);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return trimTransparentBounds(canvas).toDataURL('image/png');
}

export function isColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length < 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.68;
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
