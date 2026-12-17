import { Capacitor, registerPlugin } from '@capacitor/core';
import { MediaKind } from '../types/watermark';

interface PickedMediaResult {
  path: string;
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
}

const GalleryPicker = registerPlugin<GalleryPickerPluginInterface>('GalleryPicker');

export async function pickMediaFromNativeGallery(mode: MediaKind): Promise<File | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const res = await GalleryPicker.pickMedia({ mode });
    const fileUrl = Capacitor.convertFileSrc(res.path);
    const response = await fetch(fileUrl);
    const blob = await response.blob();
    return new File([blob], res.name || 'media', {
      type: res.mimeType || blob.type || (mode === 'video' ? 'video/mp4' : 'image/jpeg'),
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
