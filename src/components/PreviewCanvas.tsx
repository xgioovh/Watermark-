import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import {
  DynamicPalette,
  LoadedMedia,
  LogoConfig,
  WatermarkData,
  WatermarkStyleConfig,
} from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { UIStrings } from '../utils/i18n';
import {
  computeMotionWatermarkReveal,
  renderWatermark,
} from '../utils/renderer';

interface PreviewCanvasProps {
  media: LoadedMedia;
  data: WatermarkData;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  palette: DynamicPalette;
  customLogoImg: HTMLImageElement | null;
  t: UIStrings;
  onUpdateTrim: (startSec: number, endSec: number) => void;
  onSelectCoverTime: (timeSec: number) => void;
  onToggleAudio: () => void;
  onToggleGps: () => void;
}

export const PreviewCanvas: React.FC<PreviewCanvasProps> = React.memo(({
  media,
  data,
  style,
  logo,
  palette,
  customLogoImg,
  t,
  onUpdateTrim,
  onSelectCoverTime,
  onToggleAudio,
  onToggleGps,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameBufRef = useRef<HTMLCanvasElement | null>(null);
  const lastFrameRef = useRef<HTMLCanvasElement | null>(null);
  const frameSourceRef = useRef<'cover' | 'last'>('cover');
  const [isPlaying, setIsPlaying] = useState(false);
  const [detectedDuration, setDetectedDuration] = useState<number>(media.durationSec || 0);

  // Keep latest props in refs so playback & live edits stay 100% reactive
  const latestRef = useRef({ data, style, logo, palette, customLogoImg, media });
  latestRef.current = { data, style, logo, palette, customLogoImg, media };

  const getActiveSourceCanvas = useCallback((): HTMLCanvasElement => {
    if (
      frameSourceRef.current === 'last' &&
      lastFrameRef.current &&
      lastFrameRef.current.width > 0 &&
      lastFrameRef.current.height > 0
    ) {
      return lastFrameRef.current;
    }
    return latestRef.current.media.coverCanvas;
  }, []);

  const drawStaticWatermark = useCallback(
    (maxDimension = 920) => {
      const target = canvasRef.current;
      if (!target) return;
      const cur = latestRef.current;
      const src = getActiveSourceCanvas();
      renderWatermark({
        sourceCanvas: src,
        targetCanvas: target,
        data: cur.data,
        style: cur.style,
        logo: cur.logo,
        palette: cur.palette,
        customLogoImg: cur.customLogoImg,
        maxDimension,
        overlayOpacityMultiplier: 1,
        overlayRevealProgress: 1,
      });
    },
    [getActiveSourceCanvas]
  );

  // Reset playback state & cached frame when switching media
  useEffect(() => {
    setIsPlaying(false);
    frameSourceRef.current = 'cover';
    setDetectedDuration(media.durationSec || 0);
    if (lastFrameRef.current) {
      lastFrameRef.current.width = 0;
      lastFrameRef.current.height = 0;
    }
  }, [media.fileName, media.videoUrl, media.durationSec]);

  // If cover canvas updates (e.g. user moved Cover Frame slider), show the cover canvas
  useEffect(() => {
    if (!isPlaying) {
      frameSourceRef.current = 'cover';
      const rafId = requestAnimationFrame(() => drawStaticWatermark(920));
      return () => cancelAnimationFrame(rafId);
    }
  }, [media.coverCanvas, isPlaying, drawStaticWatermark]);

  // Always live-redraw watermark whenever style / data / logo / palette changes
  // (works whether paused, ended at final frame, or resting on cover!)
  useEffect(() => {
    if (isPlaying) {
      // If video happens to be buffering/paused momentarily, still repaint current buffer immediately
      const vid = videoRef.current;
      if (vid && (vid.paused || vid.ended)) {
        const rafId = requestAnimationFrame(() => drawStaticWatermark(920));
        return () => cancelAnimationFrame(rafId);
      }
      return;
    }
    const rafId = requestAnimationFrame(() => drawStaticWatermark(920));
    return () => cancelAnimationFrame(rafId);
  }, [data, style, logo, palette, customLogoImg, isPlaying, drawStaticWatermark]);

  // Real-time Motion Photo / Video playback loop with end-of-motion reveal animation
  // and automatic stop/pause on the real detected end frame.
  useEffect(() => {
    const vid = videoRef.current;
    const target = canvasRef.current;
    if (!isPlaying || !vid || !target || !media.videoUrl) return;

    if (!frameBufRef.current) {
      frameBufRef.current = document.createElement('canvas');
    }
    if (!lastFrameRef.current) {
      lastFrameRef.current = document.createElement('canvas');
    }
    const frameBuf = frameBufRef.current;
    const lastFrame = lastFrameRef.current;

    const syncBufSize = () => {
      const vw = vid.videoWidth || media.width || 1080;
      const vh = vid.videoHeight || media.height || 1920;
      if (frameBuf.width !== vw || frameBuf.height !== vh) {
        frameBuf.width = vw;
        frameBuf.height = vh;
      }
      if (lastFrame.width !== vw || lastFrame.height !== vh) {
        lastFrame.width = vw;
        lastFrame.height = vh;
      }
    };
    syncBufSize();

    const fctx = frameBuf.getContext('2d');
    const lctx = lastFrame.getContext('2d');

    const getEffectiveBounds = () => {
      const rawDur =
        Number.isFinite(vid.duration) && vid.duration > 0
          ? vid.duration
          : detectedDuration > 0
          ? detectedDuration
          : media.durationSec > 0
          ? media.durationSec
          : 2.0;

      const startSec =
        media.kind === 'motion_photo'
          ? 0
          : Math.max(0, Math.min(rawDur - 0.1, media.trimStartSec));

      const endSec =
        media.kind === 'motion_photo'
          ? rawDur
          : Math.max(startSec + 0.15, Math.min(rawDur, media.trimEndSec));

      return { startSec, endSec, rawDur };
    };

    let finished = false;
    let rafId = 0;

    const captureCurrentFrame = () => {
      syncBufSize();
      if (fctx && vid.readyState >= 2) {
        fctx.drawImage(vid, 0, 0, frameBuf.width, frameBuf.height);
        if (lctx) {
          lctx.drawImage(frameBuf, 0, 0, lastFrame.width, lastFrame.height);
          frameSourceRef.current = 'last';
        }
        return true;
      }
      return false;
    };

    const finishPlayback = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(rafId);
      captureCurrentFrame();
      vid.pause();
      // Land crisply on final frame with watermark fully revealed
      const cur = latestRef.current;
      renderWatermark({
        sourceCanvas: getActiveSourceCanvas(),
        targetCanvas: target,
        data: cur.data,
        style: cur.style,
        logo: cur.logo,
        palette: cur.palette,
        customLogoImg: cur.customLogoImg,
        maxDimension: 920,
        overlayOpacityMultiplier: 1,
        overlayRevealProgress: 1,
      });
      setIsPlaying(false);
    };

    const onLoadedMetadata = () => {
      if (Number.isFinite(vid.duration) && vid.duration > 0) {
        setDetectedDuration(vid.duration);
      }
      syncBufSize();
    };

    const onEnded = () => {
      finishPlayback();
    };

    const onError = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(rafId);
      setIsPlaying(false);
    };

    vid.addEventListener('loadedmetadata', onLoadedMetadata);
    vid.addEventListener('ended', onEnded);
    vid.addEventListener('error', onError);

    const { startSec } = getEffectiveBounds();
    try {
      vid.currentTime = startSec;
    } catch {
      // Ignore if metadata not ready yet
    }
    vid.muted = !media.keepAudio;
    vid.play().catch(() => {
      if (!finished) {
        finished = true;
        setIsPlaying(false);
      }
    });

    const loop = () => {
      if (finished) return;
      const { startSec: curStart, endSec: curEnd } = getEffectiveBounds();

      if (vid.ended || (vid.readyState >= 2 && vid.currentTime >= curEnd - 0.03)) {
        finishPlayback();
        return;
      }

      if (captureCurrentFrame()) {
        const cur = latestRef.current;
        const reveal = computeMotionWatermarkReveal(
          cur.style,
          media.kind,
          vid.currentTime,
          curStart,
          curEnd
        );
        renderWatermark({
          sourceCanvas: frameBuf,
          targetCanvas: target,
          data: cur.data,
          style: cur.style,
          logo: cur.logo,
          palette: cur.palette,
          customLogoImg: cur.customLogoImg,
          maxDimension: 720,
          overlayOpacityMultiplier: reveal.alpha,
          overlayRevealProgress: reveal.progress,
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      finished = true;
      cancelAnimationFrame(rafId);
      vid.removeEventListener('loadedmetadata', onLoadedMetadata);
      vid.removeEventListener('ended', onEnded);
      vid.removeEventListener('error', onError);
      // Preserve last paused frame so user can immediately edit watermark on it
      if (vid.readyState >= 2) {
        captureCurrentFrame();
      }
      vid.pause();
    };
  }, [
    isPlaying,
    media.kind,
    media.videoUrl,
    media.trimStartSec,
    media.trimEndSec,
    media.keepAudio,
    media.width,
    media.height,
    media.durationSec,
    detectedDuration,
    getActiveSourceCanvas,
  ]);

  const effectiveDuration =
    detectedDuration > 0 ? detectedDuration : media.durationSec;
  const trimmedDuration = Math.max(
    0.1,
    media.kind === 'motion_photo'
      ? effectiveDuration
      : media.trimEndSec - media.trimStartSec
  );
  const estMb = Math.max(0.8, trimmedDuration * 2.2).toFixed(1);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Large Rounded Liquid Glass Preview Frame */}
      <div className="relative w-full rounded-[28px] overflow-hidden ios-glass p-1.5 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[54vh] lg:max-h-[66vh] w-auto h-auto object-contain block rounded-[22px]"
        />

        {media.videoUrl && (
          <>
            <video
              ref={videoRef}
              src={media.videoUrl}
              playsInline
              preload="auto"
              loop={false}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? t.pause : t.play}
              className="absolute top-3.5 right-3.5 min-h-[38px] px-3.5 rounded-full ios-glass-strong text-[var(--wm-fg)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>{t.pause}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>{t.play}</span>
                </>
              )}
            </button>
            {media.kind === 'motion_photo' && style.motionWatermarkEndOnly && (
              <div className="absolute bottom-3.5 left-3.5 px-3 py-1.5 rounded-full ios-glass-strong text-[var(--wm-fg)] text-[11px] font-medium pointer-events-none">
                {t.motionEndOnly}
              </div>
            )}
          </>
        )}
      </div>

      {/* Motion Photo & Video Timeline + Quick Pills (Audio & GPS) */}
      {media.videoUrl && (
        <div className="p-4 rounded-[24px] ios-glass flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-medium text-[var(--wm-fg-muted)] font-mono-tabular">
              {media.kind === 'video'
                ? `${t.video}: ${trimmedDuration.toFixed(1)}s · ~${estMb} MB`
                : `${t.motionDetected} · ${effectiveDuration.toFixed(1)}s`}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onToggleAudio();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  media.keepAudio
                    ? 'border-transparent'
                    : 'border-black/[0.08] dark:border-white/[0.1] text-neutral-500'
                }`}
                style={
                  media.keepAudio
                    ? {
                        backgroundColor: 'var(--wm-accent-soft)',
                        color: 'var(--wm-accent)',
                      }
                    : undefined
                }
              >
                {media.keepAudio ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>{t.audio}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onToggleGps();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  data.showGps
                    ? 'border-transparent'
                    : 'border-black/[0.08] dark:border-white/[0.1] text-neutral-500'
                }`}
                style={
                  data.showGps
                    ? {
                        backgroundColor: 'var(--wm-accent-soft)',
                        color: 'var(--wm-accent)',
                      }
                    : undefined
                }
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>GPS</span>
              </button>
            </div>
          </div>

          {/* Video Trim Controls (recommended 1.5s to 5s for Motion Photo) */}
          {media.kind === 'video' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-[11px] text-[var(--wm-fg-muted)] mb-1">
                  <span>{t.start}</span>
                  <span className="font-mono-tabular">{media.trimStartSec.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, media.trimEndSec - 0.5)}
                  step={0.1}
                  value={media.trimStartSec}
                  onChange={(e) => {
                    setIsPlaying(false);
                    frameSourceRef.current = 'cover';
                    const nextStart = parseFloat(e.target.value);
                    const clampedEnd = Math.min(media.durationSec, Math.max(media.trimEndSec, nextStart + 0.5));
                    onUpdateTrim(nextStart, clampedEnd);
                  }}
                  className="wm-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[var(--wm-fg-muted)] mb-1">
                  <span>{t.end} (1.5–5s)</span>
                  <span className="font-mono-tabular">{media.trimEndSec.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={Math.min(media.durationSec, media.trimStartSec + 0.5)}
                  max={media.durationSec}
                  step={0.1}
                  value={media.trimEndSec}
                  onChange={(e) => {
                    setIsPlaying(false);
                    frameSourceRef.current = 'cover';
                    const nextEnd = parseFloat(e.target.value);
                    onUpdateTrim(media.trimStartSec, nextEnd);
                  }}
                  className="wm-slider w-full"
                />
              </div>
            </div>
          )}

          {/* Cover Frame Selector */}
          <div>
            <div className="flex justify-between text-[11px] text-[var(--wm-fg-muted)] mb-1">
              <span>{t.coverFrame}</span>
              <span className="font-mono-tabular">{media.coverTimeSec.toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={media.trimStartSec}
              max={Math.max(
                media.trimStartSec + 0.05,
                media.kind === 'motion_photo' ? effectiveDuration : media.trimEndSec
              )}
              step={0.05}
              value={Math.min(
                media.kind === 'motion_photo' ? effectiveDuration : media.trimEndSec,
                Math.max(media.trimStartSec, media.coverTimeSec)
              )}
              onChange={(e) => {
                setIsPlaying(false);
                frameSourceRef.current = 'cover';
                onSelectCoverTime(parseFloat(e.target.value));
              }}
              className="wm-slider w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
});
