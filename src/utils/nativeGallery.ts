import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { MediaKind } from '../types/watermark';

export interface GalleryAlbum {
  id: string;
  name: string;
  count: number;
  coverId: string;
  isVideo: boolean;
}

export interface GalleryItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dateModified: number;
  durationMs: number;
  albumId: string;
  albumName: string;
  isVideo: boolean;
}

export type MediaPermissionStatus = 'granted' | 'limited' | 'denied';

interface PickedMediaResult {
  path: string;
  cacheName?: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface EditorExifSummary {
  make?: string;
  model?: string;
  focalLength?: string;
  focal35mm?: string;
  fNumber?: string;
  exposureTime?: string;
  iso?: string;
  dateTimeOriginal?: string;
  dateTime?: string;
  gpsLat?: string;
  gpsLatRef?: string;
  gpsLon?: string;
  gpsLonRef?: string;
}

export interface EditedPhotoHandoff {
  file: File;
  exif: EditorExifSummary;
}

interface PhotoEditorResult {
  sendToWatermark: boolean;
  path?: string;
  cacheName?: string;
  name?: string;
  mimeType?: string;
  size?: number;
  exif?: EditorExifSummary;
}

interface GalleryPickerPluginInterface {
  openPhotoEditor(options?: { mediaId?: string; name?: string }): Promise<PhotoEditorResult>;
  hasGooglePhotos(): Promise<{ installed: boolean }>;
  ensureMediaPermission(options: { mode: MediaKind }): Promise<{ status: MediaPermissionStatus }>;
  listMediaAlbums(options: { mode: MediaKind }): Promise<{ albums: GalleryAlbum[]; totalCount: number }>;
  listMediaItems(options: {
    mode: MediaKind;
    albumId?: string;
    offset?: number;
    limit?: number;
  }): Promise<{ items: GalleryItem[]; total: number; nextOffset?: number; hasMore: boolean }>;
  getMediaThumbnail(options: {
    id: string;
    mode: MediaKind;
    size?: number;
  }): Promise<{ dataUrl: string }>;
  openMediaById(options: {
    id: string;
    mode: MediaKind;
    name?: string;
    mimeType?: string;
  }): Promise<PickedMediaResult>;
  pickMedia(options: { mode: MediaKind; preferGooglePhotos?: boolean }): Promise<PickedMediaResult>;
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

async function readPickedResultToFile(
  res: PickedMediaResult,
  mode: MediaKind
): Promise<File> {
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
}

// Fast JS-side cache + concurrency limiter so scrolling never floods the Capacitor bridge
const jsThumbCache = new Map<string, string>();
const JS_THUMB_CACHE_MAX = 240;
const THUMB_MAX_CONCURRENT = 4;
let thumbInFlight = 0;
const thumbQueue: (() => void)[] = [];

function runWithThumbLimit<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      thumbInFlight++;
      fn()
        .then(resolve, reject)
        .finally(() => {
          thumbInFlight--;
          const next = thumbQueue.pop(); // LIFO favors thumbnails currently on screen while scrolling
          if (next) next();
        });
    };
    if (thumbInFlight < THUMB_MAX_CONCURRENT) {
      start();
    } else {
      thumbQueue.push(start);
    }
  });
}

export async function checkGooglePhotosInstalled(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await GalleryPicker.hasGooglePhotos();
    return Boolean(res.installed);
  } catch {
    return false;
  }
}

export async function ensureNativeMediaPermission(
  mode: MediaKind
): Promise<MediaPermissionStatus> {
  if (!Capacitor.isNativePlatform()) return 'denied';
  try {
    const res = await GalleryPicker.ensureMediaPermission({ mode });
    return res.status || 'denied';
  } catch {
    return 'denied';
  }
}

export async function listNativeAlbums(
  mode: MediaKind
): Promise<{ albums: GalleryAlbum[]; totalCount: number }> {
  if (!Capacitor.isNativePlatform()) return { albums: [], totalCount: 0 };
  return GalleryPicker.listMediaAlbums({ mode });
}

export async function listNativeMediaItems(
  mode: MediaKind,
  albumId: string,
  offset: number,
  limit = 90
): Promise<{ items: GalleryItem[]; total: number; nextOffset?: number; hasMore: boolean }> {
  if (!Capacitor.isNativePlatform()) {
    return { items: [], total: 0, nextOffset: 0, hasMore: false };
  }
  return GalleryPicker.listMediaItems({ mode, albumId, offset, limit });
}

export async function fetchNativeThumbnail(
  id: string,
  mode: MediaKind,
  size = 220
): Promise<string | null> {
  if (!id || !Capacitor.isNativePlatform()) return null;
  const key = `${mode === 'video' ? 'v' : 'i'}_${id}_${size}`;
  const hit = jsThumbCache.get(key);
  if (hit) return hit;
  try {
    const res = await runWithThumbLimit(() =>
      GalleryPicker.getMediaThumbnail({ id, mode, size })
    );
    if (res?.dataUrl) {
      if (jsThumbCache.size >= JS_THUMB_CACHE_MAX) {
        const firstKey = jsThumbCache.keys().next().value;
        if (firstKey) jsThumbCache.delete(firstKey);
      }
      jsThumbCache.set(key, res.dataUrl);
      return res.dataUrl;
    }
    return null;
  } catch {
    return null;
  }
}

export async function openNativeMediaItem(
  item: GalleryItem,
  mode: MediaKind
): Promise<File | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const res = await GalleryPicker.openMediaById({
    id: item.id,
    mode,
    name: item.name,
    mimeType: item.mimeType,
  });
  return readPickedResultToFile(res, mode);
}

export async function pickMediaFromNativeGallery(
  mode: MediaKind,
  preferGooglePhotos = false
): Promise<File | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const res = await GalleryPicker.pickMedia({ mode, preferGooglePhotos });
    return readPickedResultToFile(res, mode);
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

export async function openNativePhotoEditor(
  initialMediaId?: string,
  initialName?: string
): Promise<EditedPhotoHandoff | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const res = await GalleryPicker.openPhotoEditor(
    initialMediaId ? { mediaId: initialMediaId, name: initialName } : undefined
  );
  if (!res?.sendToWatermark || !res.path) return null;
  const file = await readPickedResultToFile(
    {
      path: res.path,
      cacheName: res.cacheName,
      name: res.name || 'editada.png',
      mimeType: res.mimeType || 'image/png',
      size: res.size || 0,
    },
    'photo'
  );
  return { file, exif: res.exif || {} };
}

export async function setNativeTheme(theme: 'light' | 'dark'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await GalleryPicker.setNativeTheme({ theme });
  } catch {
    // Ignore on older builds
  }
}
