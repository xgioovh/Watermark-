import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { MediaKind } from '../types/watermark';

interface PickedMediaResult {
  path: string;
  cacheName?: string;
  name: string;
  mimeType: string;
  size: number;
}

interface GalleryPickerPluginInterface {
  pickMedia(options: { mode: MediaKind }): Promise<PickedMediaResult>;
  saveToGallery(options: {
    filePath: string;
    fileName: string;
    mimeType: string;
  }): Promise<{ saved: boolean; album: string }>;
  getDeviceName(): Promise<{ name: string }>;
  setNativeTheme(options: { theme: 'light' | 'dark' }): Promise<void>;
}

const GalleryPicker = registerPlugin<GalleryPickerPluginInterface>('GalleryPicker');

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const bin = atob(clean);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function pickMediaFromNativeGallery(mode: MediaKind): Promise<File | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const res = await GalleryPicker.pickMedia({ mode });
    const fallbackMime =
      res.mimeType || (mode === 'video' ? 'video/mp4' : 'image/jpeg');
    const fileUrl = Capacitor.convertFileSrc(res.path);

    let blob: Blob | null = null;
    try {
      const response = await fetch(fileUrl);
      if (response.ok) {
        blob = await response.blob();
      }
    } catch {
      blob = null;
    }

    if (!blob || blob.size === 0) {
      const readRes = res.cacheName
        ? await Filesystem.readFile({ path: res.cacheName, directory: Directory.Cache })
        : await Filesystem.readFile({
            path: res.path.startsWith('file://') ? res.path : `file://${res.path}`,
          });
      if (typeof readRes.data === 'string') {
        const bytes = base64ToUint8Array(readRes.data);
        blob = new Blob([bytes.buffer as ArrayBuffer], { type: fallbackMime });
      } else if (readRes.data instanceof Blob) {
        blob = readRes.data;
      }
    }

    if (!blob || blob.size === 0) {
      throw new Error('No se pudo leer el archivo seleccionado');
    }

    return new File([blob], res.name || 'media', {
      type: res.mimeType || blob.type || fallbackMime,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('CANCELLED')) {
      return null;
    }
    throw err;
  }
}

export async function saveExportToNativeGallery(
  filePath: string,
  fileName: string,
  mimeType: string
): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const res = await GalleryPicker.saveToGallery({ filePath, fileName, mimeType });
  return res.album || 'Pictures/Watermark';
}

export async function getNativeDeviceName(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const res = await GalleryPicker.getDeviceName();
    return res.name?.trim() || null;
  } catch {
    return null;
  }
}

export async function setNativeTheme(theme: 'light' | 'dark'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await GalleryPicker.setNativeTheme({ theme });
  } catch {
    // Ignore on older builds
  }
}
