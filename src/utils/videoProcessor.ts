import {
  DynamicPalette,
  ExportQuality,
  LogoConfig,
  WatermarkData,
  WatermarkStyleConfig,
} from '../types/watermark';
import { buildEditedExifSegment, injectExifIntoJpeg } from './exif';
import { buildMotionPhotoJpeg } from './motionPhoto';
import { computeMotionWatermarkReveal, renderWatermark } from './renderer';

export interface VideoProbeResult {
  width: number;
  height: number;
  durationSec: number;
  hasAudio: boolean;
  coverCanvas: HTMLCanvasElement;
  dateTimeRaw: string;
}

export async function probeVideoFile(
  videoUrl: string,
  lastModifiedMs?: number,
  initialSeekSec?: number
): Promise<VideoProbeResult> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.src = videoUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => resolve();
      const onErr = () => reject(new Error('No se pudo leer el video'));
      video.addEventListener('loadeddata', onLoaded, { once: true });
      video.addEventListener('error', onErr, { once: true });
    });

    const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2.0;
    const seekTo =
      initialSeekSec !== undefined
        ? Math.max(0, Math.min(durationSec - 0.05, initialSeekSec))
        : Math.min(0.25, durationSec * 0.15);

    if (Math.abs(video.currentTime - seekTo) > 0.02) {
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.addEventListener('seeked', done, { once: true });
        video.currentTime = seekTo;
      });
    }

    const w = video.videoWidth || 1080;
    const h = video.videoHeight || 1920;
    const coverCanvas = document.createElement('canvas');
    coverCanvas.width = w;
    coverCanvas.height = h;
    const ctx = coverCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, w, h);
    }

    // Detect audio presence when supported by browser
    const anyVid = video as HTMLVideoElement & {
      mozHasAudio?: boolean;
      webkitAudioDecodedByteCount?: number;
      audioTracks?: { length: number };
    };
    let hasAudio = true;
    if (typeof anyVid.mozHasAudio === 'boolean') {
      hasAudio = anyVid.mozHasAudio;
    } else if (anyVid.audioTracks && typeof anyVid.audioTracks.length === 'number') {
      hasAudio = anyVid.audioTracks.length > 0;
    }

    const d = new Date(lastModifiedMs || Date.now());
    const pad = (n: number) => String(n).padStart(2, '0');
    const dateTimeRaw = `${d.getFullYear()}:${pad(d.getMonth() + 1)}:${pad(d.getDate())} ${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

    return {
      width: w,
      height: h,
      durationSec,
      hasAudio,
      coverCanvas,
      dateTimeRaw,
    };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

export async function captureVideoFrameAt(
  videoUrl: string,
  timeSec: number
): Promise<HTMLCanvasElement> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = videoUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      video.addEventListener('loadeddata', () => resolve(), { once: true });
      video.addEventListener('error', () => reject(new Error('Error al cargar fotograma')), {
        once: true,
      });
    });

    const clamped = Math.max(0, Math.min(Math.max(0, (video.duration || 1) - 0.02), timeSec));
    await new Promise<void>((resolve) => {
      video.addEventListener('seeked', () => resolve(), { once: true });
      video.currentTime = clamped;
    });

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1080;
    canvas.height = video.videoHeight || 1920;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

export function getQualityMaxDim(quality: ExportQuality): number | undefined {
  if (quality === 'original') return undefined;
  if (quality === 'high') return 2560;
  return 1440;
}

export function getJpegQualityValue(quality: ExportQuality): number {
  if (quality === 'original') return 1.0;
  if (quality === 'high') return 0.94;
  return 0.84;
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png',
  qualityValue: number
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Error al generar archivo de imagen'));
      },
      mimeType,
      mimeType === 'image/jpeg' ? qualityValue : undefined
    );
  });
}

export interface ExportImageParams {
  coverCanvas: HTMLCanvasElement;
  data: WatermarkData;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  palette: DynamicPalette;
  customLogoImg: HTMLImageElement | null;
  quality: ExportQuality;
  format: 'image/jpeg' | 'image/png';
  originalExifSegment: Uint8Array | null;
}

export async function exportWatermarkedImage({
  coverCanvas,
  data,
  style,
  logo,
  palette,
  customLogoImg,
  quality,
  format,
  originalExifSegment,
}: ExportImageParams): Promise<{ blob: Blob; width: number; height: number }> {
  const outCanvas = document.createElement('canvas');
  try {
    renderWatermark({
      sourceCanvas: coverCanvas,
      targetCanvas: outCanvas,
      data,
      style,
      logo,
      palette,
      customLogoImg,
      maxDimension: getQualityMaxDim(quality),
    });

    const width = outCanvas.width;
    const height = outCanvas.height;
    let blob = await canvasToBlob(outCanvas, format, getJpegQualityValue(quality));

    if (format === 'image/jpeg') {
      const rawBytes = new Uint8Array(await blob.arrayBuffer());
      const exifSeg = data.embedEditedExif
        ? buildEditedExifSegment(data)
        : originalExifSegment;
      if (exifSeg) {
        const withExif = injectExifIntoJpeg(rawBytes, exifSeg);
        blob = new Blob([withExif.buffer as ArrayBuffer], { type: 'image/jpeg' });
      }
    }

    return { blob, width, height };
  } finally {
    outCanvas.width = 0;
    outCanvas.height = 0;
  }
}

export interface ExportVideoParams {
  videoUrl: string;
  trimStartSec: number;
  trimEndSec: number;
  keepAudio: boolean;
  data: WatermarkData;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  palette: DynamicPalette;
  customLogoImg: HTMLImageElement | null;
  quality: ExportQuality;
  isMotionPhoto?: boolean;
  onProgress: (percent: number) => void;
  signal: AbortSignal;
}

function pickSupportedVideoMime(): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: { mime: string; ext: 'mp4' | 'webm' }[] = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, ext: c.ext };
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

export async function exportWatermarkedVideo({
  videoUrl,
  trimStartSec,
  trimEndSec,
  keepAudio,
  data,
  style,
  logo,
  palette,
  customLogoImg,
  quality,
  isMotionPhoto = false,
  onProgress,
  signal,
}: ExportVideoParams): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; mimeType: string; width: number; height: number }> {
  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.src = videoUrl;
  video.muted = !keepAudio;

  const frameCanvas = document.createElement('canvas');
  const outCanvas = document.createElement('canvas');

  let audioCtx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let rafId = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoad = () => resolve();
      const onErr = () => reject(new Error('No se pudo preparar el video para exportar'));
      video.addEventListener('loadeddata', onLoad, { once: true });
      video.addEventListener('error', onErr, { once: true });
    });

    if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');

    const vidW = video.videoWidth || 1080;
    const vidH = video.videoHeight || 1920;
    frameCanvas.width = vidW;
    frameCanvas.height = vidH;
    const frameCtx = frameCanvas.getContext('2d');
    if (!frameCtx) throw new Error('Contexto 2D no disponible');

    // Initial render to lock output canvas dimensions
    const maxDim =
      quality === 'original' ? undefined : quality === 'high' ? 1920 : 1280;

    // Seek to trimStartSec
    await new Promise<void>((resolve) => {
      video.addEventListener('seeked', () => resolve(), { once: true });
      video.currentTime = Math.max(0, trimStartSec);
    });

    frameCtx.drawImage(video, 0, 0, vidW, vidH);
    const initReveal = isMotionPhoto
      ? computeMotionWatermarkReveal(style, 'motion_photo', trimStartSec, trimStartSec, trimEndSec)
      : { alpha: 1, progress: 1 };
    renderWatermark({
      sourceCanvas: frameCanvas,
      targetCanvas: outCanvas,
      data,
      style,
      logo,
      palette,
      customLogoImg,
      maxDimension: maxDim,
      overlayOpacityMultiplier: initReveal.alpha,
      overlayRevealProgress: initReveal.progress,
    });

    const outW = outCanvas.width;
    const outH = outCanvas.height;

    const canvasStream = outCanvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Attach audio stream safely if requested
    if (keepAudio) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          const sourceNode = audioCtx.createMediaElementSource(video);
          const destNode = audioCtx.createMediaStreamDestination();
          sourceNode.connect(destNode);
          // Also connect silent gain to avoid blocking playback
          const gainNode = audioCtx.createGain();
          gainNode.gain.value = 0;
          sourceNode.connect(gainNode);
          gainNode.connect(audioCtx.destination);
          destNode.stream.getAudioTracks().forEach((t) => tracks.push(t));
          video.muted = false;
        }
      } catch {
        video.muted = true;
      }
    }

    stream = new MediaStream(tracks);
    const { mimeType, ext } = pickSupportedVideoMime();
    const bps =
      quality === 'original'
        ? Math.min(20_000_000, Math.max(8_000_000, outW * outH * 4))
        : quality === 'high'
        ? 8_000_000
        : 3_500_000;

    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: bps,
    });

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const stopPromise = new Promise<Blob>((resolve, reject) => {
      if (!recorder) return reject(new Error('Recorder nulo'));
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType }));
      };
      recorder.onerror = () => reject(new Error('Error durante la codificación de video'));
    });

    const clipDuration = Math.max(0.2, trimEndSec - trimStartSec);
    recorder.start(150);
    await video.play();

    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        video.pause();
        reject(new DOMException('Cancelado', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });

      const tick = () => {
        if (signal.aborted) return;

        frameCtx.drawImage(video, 0, 0, vidW, vidH);
        const tickReveal = isMotionPhoto
          ? computeMotionWatermarkReveal(style, 'motion_photo', video.currentTime, trimStartSec, trimEndSec)
          : { alpha: 1, progress: 1 };
        renderWatermark({
          sourceCanvas: frameCanvas,
          targetCanvas: outCanvas,
          data,
          style,
          logo,
          palette,
          customLogoImg,
          maxDimension: maxDim,
          overlayOpacityMultiplier: tickReveal.alpha,
          overlayRevealProgress: tickReveal.progress,
        });

        const elapsed = Math.max(0, video.currentTime - trimStartSec);
        const pct = Math.min(98, Math.round((elapsed / clipDuration) * 98));
        onProgress(pct);

        if (video.currentTime >= trimEndSec - 0.02 || video.ended) {
          video.pause();
          signal.removeEventListener('abort', onAbort);
          resolve();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    });

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const blob = await stopPromise;
    onProgress(100);
    return { blob, ext, mimeType, width: outW, height: outH };
  } finally {
    cancelAnimationFrame(rafId);
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore
      }
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    if (audioCtx) {
      try {
        await audioCtx.close();
      } catch {
        // Ignore
      }
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
    frameCanvas.width = 0;
    frameCanvas.height = 0;
    outCanvas.width = 0;
    outCanvas.height = 0;
  }
}

export interface ExportMotionPhotoParams {
  coverCanvas: HTMLCanvasElement;
  videoUrl: string;
  trimStartSec: number;
  trimEndSec: number;
  coverTimeSec: number;
  keepAudio: boolean;
  data: WatermarkData;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  palette: DynamicPalette;
  customLogoImg: HTMLImageElement | null;
  quality: ExportQuality;
  originalExifSegment: Uint8Array | null;
  onProgress: (percent: number) => void;
  signal: AbortSignal;
}

export async function exportMotionPhoto(
  params: ExportMotionPhotoParams
): Promise<{ blob: Blob; width: number; height: number }> {
  params.onProgress(5);
  const coverRes = await exportWatermarkedImage({
    coverCanvas: params.coverCanvas,
    data: params.data,
    style: params.style,
    logo: params.logo,
    palette: params.palette,
    customLogoImg: params.customLogoImg,
    quality: params.quality,
    format: 'image/jpeg',
    originalExifSegment: params.originalExifSegment,
  });

  if (params.signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  params.onProgress(15);

  const videoRes = await exportWatermarkedVideo({
    videoUrl: params.videoUrl,
    trimStartSec: params.trimStartSec,
    trimEndSec: params.trimEndSec,
    keepAudio: params.keepAudio,
    data: params.data,
    style: params.style,
    logo: params.logo,
    palette: params.palette,
    customLogoImg: params.customLogoImg,
    quality: params.quality,
    isMotionPhoto: true,
    onProgress: (vp) => params.onProgress(15 + Math.round(vp * 0.8)),
    signal: params.signal,
  });

  const coverBytes = new Uint8Array(await coverRes.blob.arrayBuffer());
  const videoBytes = new Uint8Array(await videoRes.blob.arrayBuffer());
  const tsUs = Math.max(0, Math.round((params.coverTimeSec - params.trimStartSec) * 1_000_000));

  const combined = buildMotionPhotoJpeg(
    coverBytes,
    videoBytes,
    tsUs,
    videoRes.ext === 'mp4' ? 'video/mp4' : 'video/webm'
  );

  params.onProgress(100);
  return {
    blob: new Blob([combined.buffer as ArrayBuffer], { type: 'image/jpeg' }),
    width: coverRes.width,
    height: coverRes.height,
  };
}
