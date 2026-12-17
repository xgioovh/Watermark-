import { WatermarkData } from '../types/watermark';

export interface ExifParseResult {
  data: Partial<WatermarkData>;
  orientation: number;
  rawExifSegment: Uint8Array | null;
}

function readUint16(view: DataView, offset: number, littleEndian: boolean): number {
  if (offset + 2 > view.byteLength) return 0;
  return view.getUint16(offset, littleEndian);
}

function readUint32(view: DataView, offset: number, littleEndian: boolean): number {
  if (offset + 4 > view.byteLength) return 0;
  return view.getUint32(offset, littleEndian);
}

function readAscii(view: DataView, offset: number, length: number): string {
  const bytes: number[] = [];
  for (let i = 0; i < length && offset + i < view.byteLength; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) bytes.push(code);
  }
  return String.fromCharCode(...bytes).trim();
}

function readRational(view: DataView, offset: number, littleEndian: boolean, signed = false): number | null {
  if (offset + 8 > view.byteLength) return null;
  const num = signed ? view.getInt32(offset, littleEndian) : view.getUint32(offset, littleEndian);
  const den = signed ? view.getInt32(offset + 4, littleEndian) : view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function getTagValueOffset(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): { type: number; count: number; valueOffset: number } {
  const type = readUint16(view, entryOffset + 2, littleEndian);
  const count = readUint32(view, entryOffset + 4, littleEndian);
  const typeSizes: Record<number, number> = {
    1: 1,
    2: 1,
    3: 2,
    4: 4,
    5: 8,
    7: 1,
    9: 4,
    10: 8,
  };
  const byteSize = (typeSizes[type] ?? 1) * count;
  if (byteSize <= 4) {
    return { type, count, valueOffset: entryOffset + 8 };
  }
  const ptr = readUint32(view, entryOffset + 8, littleEndian);
  return { type, count, valueOffset: tiffStart + ptr };
}

function formatExposureTime(seconds: number): string {
  if (seconds <= 0) return '';
  if (seconds < 0.7) {
    const denom = Math.round(1 / seconds);
    return `1/${denom}s`;
  }
  const rounded = seconds >= 10 ? Math.round(seconds) : Number(seconds.toFixed(1));
  return `${rounded}s`;
}

function formatFNumber(f: number): string {
  if (f <= 0) return '';
  const rounded = f >= 10 ? f.toFixed(0) : Number(f.toFixed(2)).toString();
  return `f/${rounded}`;
}

function formatFocal(mm: number): string {
  if (mm <= 0) return '';
  return `${Math.round(mm)}mm`;
}

function formatGpsCoord(
  view: DataView,
  offset: number,
  littleEndian: boolean,
  ref: string
): number | null {
  const deg = readRational(view, offset, littleEndian);
  const min = readRational(view, offset + 8, littleEndian);
  const sec = readRational(view, offset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  let decimal = deg + min / 60 + sec / 3600;
  if (ref === 'S' || ref === 'W') decimal = -decimal;
  return decimal;
}

export function parseJpegExif(buffer: ArrayBuffer): ExifParseResult {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const result: ExifParseResult = {
    data: {},
    orientation: 1,
    rawExifSegment: null,
  };

  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return result;
  }

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS or EOI
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segLen = view.getUint16(offset + 2, false);
    if (segLen < 2 || offset + 2 + segLen > bytes.length) break;

    if (marker === 0xe1 && segLen >= 10) {
      // Check "Exif\0\0"
      if (
        bytes[offset + 4] === 0x45 &&
        bytes[offset + 5] === 0x78 &&
        bytes[offset + 6] === 0x69 &&
        bytes[offset + 7] === 0x66 &&
        bytes[offset + 8] === 0x00 &&
        bytes[offset + 9] === 0x00
      ) {
        result.rawExifSegment = bytes.slice(offset, offset + 2 + segLen);
        const tiffStart = offset + 10;
        const endianMark = readUint16(view, tiffStart, false);
        const littleEndian = endianMark === 0x4949;
        const ifd0Rel = readUint32(view, tiffStart + 4, littleEndian);
        const ifd0Offset = tiffStart + ifd0Rel;

        let exifIfdOffset = 0;
        let gpsIfdOffset = 0;

        if (ifd0Offset + 2 <= bytes.length) {
          const entries = readUint16(view, ifd0Offset, littleEndian);
          for (let i = 0; i < entries; i++) {
            const entry = ifd0Offset + 2 + i * 12;
            if (entry + 12 > bytes.length) break;
            const tag = readUint16(view, entry, littleEndian);
            const { type, count, valueOffset } = getTagValueOffset(
              view,
              tiffStart,
              entry,
              littleEndian
            );
            if (tag === 0x010f && type === 2) {
              result.data.make = readAscii(view, valueOffset, count);
            } else if (tag === 0x0110 && type === 2) {
              result.data.model = readAscii(view, valueOffset, count);
            } else if (tag === 0x0112) {
              result.orientation = readUint16(view, valueOffset, littleEndian) || 1;
            } else if (tag === 0x0132 && type === 2 && !result.data.dateTimeRaw) {
              result.data.dateTimeRaw = readAscii(view, valueOffset, count);
            } else if (tag === 0x8769) {
              exifIfdOffset = tiffStart + readUint32(view, valueOffset, littleEndian);
            } else if (tag === 0x8825) {
              gpsIfdOffset = tiffStart + readUint32(view, valueOffset, littleEndian);
            }
          }
        }

        if (exifIfdOffset > tiffStart && exifIfdOffset + 2 <= bytes.length) {
          const entries = readUint16(view, exifIfdOffset, littleEndian);
          let focal35 = 0;
          let focalNative = 0;
          for (let i = 0; i < entries; i++) {
            const entry = exifIfdOffset + 2 + i * 12;
            if (entry + 12 > bytes.length) break;
            const tag = readUint16(view, entry, littleEndian);
            const { type, count, valueOffset } = getTagValueOffset(
              view,
              tiffStart,
              entry,
              littleEndian
            );
            if (tag === 0x829a) {
              const exp = readRational(view, valueOffset, littleEndian);
              if (exp) result.data.shutterSpeed = formatExposureTime(exp);
            } else if (tag === 0x829d) {
              const fnum = readRational(view, valueOffset, littleEndian);
              if (fnum) result.data.aperture = formatFNumber(fnum);
            } else if (tag === 0x8827) {
              const iso = readUint16(view, valueOffset, littleEndian);
              if (iso) result.data.iso = String(iso);
            } else if (tag === 0x9003 && type === 2) {
              result.data.dateTimeRaw = readAscii(view, valueOffset, count);
            } else if (tag === 0x920a) {
              const fl = readRational(view, valueOffset, littleEndian);
              if (fl) focalNative = fl;
            } else if (tag === 0xa405) {
              focal35 = readUint16(view, valueOffset, littleEndian);
            }
          }
          const chosenFocal = focal35 > 0 ? focal35 : focalNative;
          if (chosenFocal > 0) {
            result.data.focalLength = formatFocal(chosenFocal);
          }
        }

        if (gpsIfdOffset > tiffStart && gpsIfdOffset + 2 <= bytes.length) {
          const entries = readUint16(view, gpsIfdOffset, littleEndian);
          let latRef = 'N';
          let lonRef = 'E';
          let latVal: number | null = null;
          let lonVal: number | null = null;
          for (let i = 0; i < entries; i++) {
            const entry = gpsIfdOffset + 2 + i * 12;
            if (entry + 12 > bytes.length) break;
            const tag = readUint16(view, entry, littleEndian);
            const { count, valueOffset } = getTagValueOffset(
              view,
              tiffStart,
              entry,
              littleEndian
            );
            if (tag === 0x0001) {
              latRef = readAscii(view, valueOffset, count) || 'N';
            } else if (tag === 0x0002 && count >= 3) {
              latVal = formatGpsCoord(view, valueOffset, littleEndian, latRef);
            } else if (tag === 0x0003) {
              lonRef = readAscii(view, valueOffset, count) || 'E';
            } else if (tag === 0x0004 && count >= 3) {
              lonVal = formatGpsCoord(view, valueOffset, littleEndian, lonRef);
            }
          }
          if (latVal !== null && lonVal !== null) {
            // Re-apply sign in case Ref came after Value in IFD
            const absLat = Math.abs(latVal);
            const absLon = Math.abs(lonVal);
            result.data.gpsCoords = `${absLat.toFixed(4)}° ${latRef}, ${absLon.toFixed(4)}° ${lonRef}`;
          }
        }
        break;
      }
    }
    offset += 2 + segLen;
  }

  return result;
}

export async function decodeImageWithOrientation(
  blob: Blob,
  orientation: number
): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo decodificar la imagen'));
      el.src = url;
    });

    // Modern browsers handle EXIF orientation automatically when creating ImageBitmap or drawing <img>,
    // wait: if browser applies EXIF orientation natively via naturalWidth/naturalHeight, drawing directly is upright!
    // Using createImageBitmap with imageOrientation: 'from-image' when available guarantees accurate upright pixels.
    let source: CanvasImageSource = img;
    let w = img.naturalWidth;
    let h = img.naturalHeight;

    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        source = bmp;
        w = bmp.width;
        h = bmp.height;
      } catch {
        // Fallback to img
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: false });
    if (!ctx) throw new Error('Contexto 2D no disponible');

    // Only apply manual transform if browser didn't auto-orient (check impossible reliably without probe,
    // so createImageBitmap from-image handles it universally in Chromium/Firefox/Safari).
    void orientation;
    ctx.drawImage(source, 0, 0, w, h);
    if ('close' in source && typeof source.close === 'function') {
      source.close();
    }
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function formatExifDate(raw: string, format: WatermarkData['dateFormat']): string {
  // Accept "YYYY:MM:DD HH:MM:SS" or "YYYY-MM-DDTHH:MM" etc.
  const m = raw.match(/(\d{4})[:\-./](\d{1,2})[:\-./](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (!m) return raw;
  const yyyy = m[1];
  const mm = m[2].padStart(2, '0');
  const dd = m[3].padStart(2, '0');
  const hh = (m[4] ?? '12').padStart(2, '0');
  const min = (m[5] ?? '00').padStart(2, '0');
  const sec = (m[6] ?? '00').padStart(2, '0');

  switch (format) {
    case 'yyyy.mm.dd_hms':
      return `${yyyy}.${mm}.${dd} ${hh}:${min}:${sec}`;
    case 'yyyy.mm.dd_hm':
      return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
    case 'dd_mm_yyyy_hm':
      return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
    case 'editorial_en': {
      const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const monthLabel = months[Math.max(0, Math.min(11, parseInt(mm, 10) - 1))];
      return `${parseInt(dd, 10)} ${monthLabel} ${yyyy} · ${hh}:${min}`;
    }
  }
}

function parseFocalNum(str: string): number {
  const m = str.match(/[\d.]+/);
  return m ? parseFloat(m[0]) : 0;
}

function parseShutterFraction(str: string): [number, number] {
  const clean = str.replace(/s$/i, '').trim();
  if (clean.includes('/')) {
    const [a, b] = clean.split('/').map(Number);
    if (a > 0 && b > 0) return [Math.round(a), Math.round(b)];
  }
  const num = parseFloat(clean);
  if (num > 0) {
    return [Math.round(num * 1000), 1000];
  }
  return [1, 100];
}

/**
 * Builds a valid APP1 Exif segment with edited camera model/EXIF tags.
 */
export function buildEditedExifSegment(data: WatermarkData): Uint8Array {
  // Little-endian TIFF structure
  const strBytes = (s: string) => {
    const arr = new TextEncoder().encode(s + '\0');
    return arr;
  };

  const makeBytes = strBytes(data.make || 'Camera');
  const modelBytes = strBytes(data.model || 'Digital');
  const dateStr = (data.dateTimeRaw || '2026:08:28 12:00:00').replace(/[.\-/]/g, ':').slice(0, 19);
  const dateBytes = strBytes(dateStr.length === 19 ? dateStr : '2026:08:28 12:00:00');

  const fNum = Math.max(0.7, parseFocalNum(data.aperture) || 2.0);
  const focal = Math.max(1, parseFocalNum(data.focalLength) || 24);
  const [expNum, expDen] = parseShutterFraction(data.shutterSpeed || '1/100s');
  const isoVal = Math.max(1, Math.min(65535, Math.round(parseFocalNum(data.iso) || 100)));

  // IFD0: 5 entries (Make, Model, Orientation=1, DateTime, ExifIFDPointer)
  const ifd0Count = 5;
  const ifd0Offset = 8;
  const ifd0Size = 2 + ifd0Count * 12 + 4;

  // ExifIFD: 5 entries (ExposureTime, FNumber, ISO, DateTimeOriginal, FocalLength)
  const exifIfdOffset = ifd0Offset + ifd0Size;
  const exifCount = 5;
  const exifIfdSize = 2 + exifCount * 12 + 4;

  let dataCursor = exifIfdOffset + exifIfdSize;
  const extraChunks: Uint8Array[] = [];
  const alloc = (chunk: Uint8Array): number => {
    const ptr = dataCursor;
    extraChunks.push(chunk);
    dataCursor += chunk.length;
    return ptr;
  };

  const makePtr = makeBytes.length > 4 ? alloc(makeBytes) : 0;
  const modelPtr = modelBytes.length > 4 ? alloc(modelBytes) : 0;
  const datePtr = alloc(dateBytes);
  const dateOrigPtr = alloc(dateBytes);

  const makeRational = (num: number, den: number) => {
    const buf = new Uint8Array(8);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, Math.round(num), true);
    dv.setUint32(4, Math.round(den), true);
    return buf;
  };

  const expPtr = alloc(makeRational(expNum, expDen));
  const fnumPtr = alloc(makeRational(Math.round(fNum * 100), 100));
  const focalPtr = alloc(makeRational(Math.round(focal * 10), 10));

  const tiffLen = dataCursor;
  const segmentLen = 2 + 6 + tiffLen; // length field(2) + "Exif\0\0"(6) + TIFF
  const out = new Uint8Array(2 + segmentLen);
  const dv = new DataView(out.buffer);

  out[0] = 0xff;
  out[1] = 0xe1;
  dv.setUint16(2, segmentLen, false);
  // "Exif\0\0"
  out[4] = 0x45;
  out[5] = 0x78;
  out[6] = 0x69;
  out[7] = 0x66;
  out[8] = 0x00;
  out[9] = 0x00;

  const t = 10; // TIFF start
  // "II" + 42 + offset 8
  out[t] = 0x49;
  out[t + 1] = 0x49;
  dv.setUint16(t + 2, 42, true);
  dv.setUint32(t + 4, 8, true);

  const writeEntry = (
    pos: number,
    tag: number,
    type: number,
    count: number,
    valOrPtr: number,
    inlineBytes?: Uint8Array
  ) => {
    dv.setUint16(t + pos, tag, true);
    dv.setUint16(t + pos + 2, type, true);
    dv.setUint32(t + pos + 4, count, true);
    if (inlineBytes) {
      for (let i = 0; i < 4; i++) {
        out[t + pos + 8 + i] = i < inlineBytes.length ? inlineBytes[i] : 0;
      }
    } else {
      dv.setUint32(t + pos + 8, valOrPtr, true);
    }
  };

  // Write IFD0
  dv.setUint16(t + ifd0Offset, ifd0Count, true);
  let p = ifd0Offset + 2;
  writeEntry(p, 0x010f, 2, makeBytes.length, makePtr, makeBytes.length <= 4 ? makeBytes : undefined);
  p += 12;
  writeEntry(p, 0x0110, 2, modelBytes.length, modelPtr, modelBytes.length <= 4 ? modelBytes : undefined);
  p += 12;
  writeEntry(p, 0x0112, 3, 1, 1); // Orientation = 1
  p += 12;
  writeEntry(p, 0x0132, 2, dateBytes.length, datePtr);
  p += 12;
  writeEntry(p, 0x8769, 4, 1, exifIfdOffset);
  p += 12;
  dv.setUint32(t + p, 0, true);

  // Write ExifIFD
  dv.setUint16(t + exifIfdOffset, exifCount, true);
  p = exifIfdOffset + 2;
  writeEntry(p, 0x829a, 5, 1, expPtr);
  p += 12;
  writeEntry(p, 0x829d, 5, 1, fnumPtr);
  p += 12;
  writeEntry(p, 0x8827, 3, 1, isoVal);
  p += 12;
  writeEntry(p, 0x9003, 2, dateBytes.length, dateOrigPtr);
  p += 12;
  writeEntry(p, 0x920a, 5, 1, focalPtr);
  p += 12;
  dv.setUint32(t + p, 0, true);

  // Copy extraChunks
  let writeAt = t + exifIfdOffset + exifIfdSize;
  for (const chunk of extraChunks) {
    out.set(chunk, writeAt);
    writeAt += chunk.length;
  }

  return out;
}

/**
 * Inserts or replaces APP1 Exif segment in a JPEG byte array.
 */
export function injectExifIntoJpeg(jpegBytes: Uint8Array, exifSegment: Uint8Array | null): Uint8Array {
  if (!exifSegment || jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBytes;
  }

  // Strip existing Exif APP1 if any
  const chunks: Uint8Array[] = [jpegBytes.slice(0, 2)]; // SOI
  let offset = 2;
  let inserted = false;

  while (offset + 4 <= jpegBytes.length) {
    if (jpegBytes[offset] !== 0xff) break;
    const marker = jpegBytes[offset + 1];
    if (marker === 0xda) {
      if (!inserted) {
        chunks.push(exifSegment);
        inserted = true;
      }
      chunks.push(jpegBytes.slice(offset));
      break;
    }
    const segLen = (jpegBytes[offset + 2] << 8) | jpegBytes[offset + 3];
    const end = offset + 2 + segLen;
    if (end > jpegBytes.length) {
      chunks.push(jpegBytes.slice(offset));
      break;
    }

    const isOldExif =
      marker === 0xe1 &&
      segLen >= 10 &&
      jpegBytes[offset + 4] === 0x45 &&
      jpegBytes[offset + 5] === 0x78 &&
      jpegBytes[offset + 6] === 0x69 &&
      jpegBytes[offset + 7] === 0x66;

    if (!isOldExif) {
      if (!inserted && marker !== 0xe0) {
        chunks.push(exifSegment);
        inserted = true;
      }
      chunks.push(jpegBytes.slice(offset, end));
    }
    offset = end;
  }

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
