import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import {
  DynamicPalette,
  LoadedMedia,
  LogoConfig,
  WatermarkData,
  WatermarkStyleConfig,
} from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import {
  computeMotionWatermarkAlpha,
  MOTION_END_ONLY_STYLES,
  renderWatermark,
} from '../utils/renderer';

interface PreviewCanvasProps {
  media: LoadedMedia;
  data: WatermarkData;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  palette: DynamicPalette;
  customLogoImg: HTMLImageElement | null;
  onUpdateTrim: (startSec: number, endSec: number) => void;
  onSelectCoverTime: (timeSec: number) => void;
  onToggleAudio: () => void;
  onToggleGps: () => void;
}

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  media,
  data,
  style,
  logo,
  palette,
  customLogoImg,
  onUpdateTrim,
  onSelectCoverTime,
  onToggleAudio,
  onToggleGps,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameBufRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Keep latest props in refs for smooth RAF loop during video/motion playback
  const latestRef = useRef({ data, style, logo, palette, customLogoImg });
  latestRef.current = { data, style, logo, palette, customLogoImg };

  // Render static cover frame whenever style/data/logo/coverCanvas changes and not playing
  useEffect(() => {
    if (isPlaying) return;
    const target = canvasRef.current;
    if (!target) return;

    renderWatermark({
      sourceCanvas: media.coverCanvas,
      targetCanvas: target,
      data,
      style,
      logo,
      palette,
      customLogoImg,
      maxDimension: 920,
    });
  }, [media.coverCanvas, data, style, logo, palette, customLogoImg, isPlaying]);

  // Real-time video / motion photo playback loop with live watermark overlay
  useEffect(() => {
    const vid = videoRef.current;
    const target = canvasRef.current;
    if (!isPlaying || !vid || !target || !media.videoUrl) return;

    if (!frameBufRef.current) {
      frameBufRef.current = document.createElement('canvas');
    }
    const frameBuf = frameBufRef.current;
    frameBuf.width = media.width;
    frameBuf.height = media.height;
    const fctx = frameBuf.getContext('2d');

    vid.currentTime = media.trimStartSec;
    vid.muted = !media.keepAudio;
    vid.play().catch(() => setIsPlaying(false));

    let rafId = 0;
    const loop = () => {
      if (!vid || vid.paused || vid.ended) return;
      if (vid.currentTime >= media.trimEndSec) {
        vid.currentTime = media.trimStartSec;
      }
      if (fctx && vid.readyState >= 2) {
        fctx.drawImage(vid, 0, 0, frameBuf.width, frameBuf.height);
        const cur = latestRef.current;
        renderWatermark({
          sourceCanvas: frameBuf,
          targetCanvas: target,
          data: cur.data,
          style: cur.style,
          logo: cur.logo,
          palette: cur.palette,
          customLogoImg: cur.customLogoImg,
          maxDimension: 720,
          overlayOpacityMultiplier: computeMotionWatermarkAlpha(
            cur.style,
            media.kind,
            vid.currentTime,
            media.trimStartSec,
            media.trimEndSec
          ),
        });
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      vid.pause();
    };
  }, [isPlaying, media.kind, media.videoUrl, media.trimStartSec, media.trimEndSec, media.keepAudio, media.width, media.height]);

  useEffect(() => {
    // Stop playback when switching media
    setIsPlaying(false);
  }, [media.fileName, media.videoUrl]);

  const trimmedDuration = Math.max(0.1, media.trimEndSec - media.trimStartSec);
  const estMb = Math.max(0.8, trimmedDuration * 2.2).toFixed(1);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Large Rounded Preview Canvas */}
      <div className="relative w-full rounded-3xl overflow-hidden bg-black/[0.04] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] shadow-sm flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[54vh] lg:max-h-[66vh] w-auto h-auto object-contain block"
        />

        {media.videoUrl && (
          <>
            <video
              ref={videoRef}
              src={media.videoUrl}
              playsInline
              loop={false}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Pausar reproducción' : 'Reproducir movimiento'}
              className="absolute top-3.5 right-3.5 min-h-[40px] px-3.5 rounded-full bg-black/55 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md border border-white/20 hover:bg-black/70 transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Reproducir</span>
                </>
              )}
            </button>
            {media.kind === 'motion_photo' &&
              style.motionWatermarkEndOnly &&
              MOTION_END_ONLY_STYLES.includes(style.styleId) && (
                <div className="absolute bottom-3.5 left-3.5 px-3 py-1.5 rounded-full bg-black/55 text-white text-[11px] font-medium backdrop-blur-md border border-white/15 pointer-events-none">
                  {isPlaying ? 'Aparece al final del movimiento' : 'Modo final del movimiento activo'}
                </div>
              )}
          </>
        )}
      </div>

      {/* Motion Photo & Video Timeline + Quick Pills (Audio & GPS) */}
      {media.videoUrl && (
        <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-[#191B1F]/90 border border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-medium text-neutral-600 dark:text-neutral-300 font-mono-tabular">
              {media.kind === 'video'
                ? `Clip: ${trimmedDuration.toFixed(1)}s · ~${estMb} MB`
                : `Movimiento: ${media.durationSec.toFixed(1)}s`}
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
                <span>Audio</span>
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
                <div className="flex justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
                  <span>Inicio</span>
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
                    const nextStart = parseFloat(e.target.value);
                    const clampedEnd = Math.min(media.durationSec, Math.max(media.trimEndSec, nextStart + 0.5));
                    onUpdateTrim(nextStart, clampedEnd);
                  }}
                  className="wm-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
                  <span>Fin (rec. 1.5–5s)</span>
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
            <div className="flex justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
              <span>Fotograma de portada</span>
              <span className="font-mono-tabular">{media.coverTimeSec.toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={media.trimStartSec}
              max={Math.max(media.trimStartSec + 0.05, media.trimEndSec)}
              step={0.05}
              value={media.coverTimeSec}
              onChange={(e) => {
                setIsPlaying(false);
                onSelectCoverTime(parseFloat(e.target.value));
              }}
              className="wm-slider w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
};
