import React, { useEffect, useState } from 'react';

interface PhotoBackdropProps {
  src: string | null;
}

/**
 * Full-bleed silky-smooth color backdrop derived from the active photo.
 * Uses pre-blurred canvas data URLs with zero hard-edged circles and zero
 * heavy CSS blur passes so it renders smoothly on every Android WebView.
 */
export const PhotoBackdrop: React.FC<PhotoBackdropProps> = React.memo(({ src }) => {
  const [layers, setLayers] = useState<{
    prev: string | null;
    curr: string | null;
    showingCurr: boolean;
  }>({
    prev: null,
    curr: src,
    showingCurr: true,
  });

  useEffect(() => {
    if (!src) {
      setLayers({ prev: null, curr: null, showingCurr: true });
      return;
    }

    setLayers((state) => {
      if (state.curr === src) return state;
      return {
        prev: state.curr,
        curr: src,
        showingCurr: false,
      };
    });

    const raf = requestAnimationFrame(() => {
      setLayers((state) => ({ ...state, showingCurr: true }));
    });
    return () => cancelAnimationFrame(raf);
  }, [src]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {layers.prev && (
        <img
          src={layers.prev}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="wm-backdrop-img absolute inset-0 w-full h-full object-cover"
          style={{ opacity: layers.showingCurr ? 0 : 1 }}
        />
      )}

      {layers.curr && (
        <img
          key={layers.curr}
          src={layers.curr}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="wm-backdrop-img absolute inset-0 w-full h-full object-cover"
          style={{ opacity: layers.showingCurr ? 1 : 0 }}
        />
      )}

      {/* Soft seamless optical veil preserving pure calm photo color without hard shapes */}
      <div className="wm-backdrop-veil absolute inset-0" />
    </div>
  );
});

/**
 * Produces a naturally ultra-smooth, edge-free blurred JPEG data URL using
 * progressive bilinear downsampling (works identically on all Android WebViews
 * with zero hard circles, zero CSS filter glitches, and near-zero GPU cost).
 */
export function buildBlurredBackdropDataUrl(canvas: HTMLCanvasElement): string | null {
  try {
    const sw = canvas.width;
    const sh = canvas.height;
    if (sw <= 0 || sh <= 0) return null;

    const aspect = sw / sh;
    const mkCanvas = (w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = Math.max(4, Math.round(w));
      c.height = Math.max(4, Math.round(h));
      return c;
    };

    // Pass 1: moderate downscale
    const s1W = aspect >= 1 ? 48 : Math.max(12, 48 * aspect);
    const s1H = aspect >= 1 ? Math.max(12, 48 / aspect) : 48;
    const c1 = mkCanvas(s1W, s1H);
    const ctx1 = c1.getContext('2d');
    if (!ctx1) return null;
    ctx1.imageSmoothingEnabled = true;
    ctx1.imageSmoothingQuality = 'high';
    ctx1.drawImage(canvas, 0, 0, c1.width, c1.height);

    // Pass 2: deep smooth color blend (eliminates all sharp subject details naturally)
    const s2W = aspect >= 1 ? 12 : Math.max(6, 12 * aspect);
    const s2H = aspect >= 1 ? Math.max(6, 12 / aspect) : 12;
    const c2 = mkCanvas(s2W, s2H);
    const ctx2 = c2.getContext('2d');
    if (!ctx2) return null;
    ctx2.imageSmoothingEnabled = true;
    ctx2.imageSmoothingQuality = 'high';
    ctx2.drawImage(c1, 0, 0, c2.width, c2.height);

    // Pass 3: smooth upscale to 64px JPEG for silky-soft full-bleed GPU stretch
    const outW = aspect >= 1 ? 64 : Math.max(16, 64 * aspect);
    const outH = aspect >= 1 ? Math.max(16, 64 / aspect) : 64;
    const out = mkCanvas(outW, outH);
    const outCtx = out.getContext('2d');
    if (!outCtx) return null;
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(c2, 0, 0, out.width, out.height);

    return out.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  }
}
