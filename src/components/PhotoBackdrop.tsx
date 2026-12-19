import React, { useEffect, useState } from 'react';

interface PhotoBackdropProps {
  src: string | null;
  blurPx?: number;
}

/**
 * Full-bleed heavily blurred photo atmosphere (iOS Liquid Glass style).
 * Uses two GPU-composited image layers to smoothly crossfade between images
 * with zero layout thrash or main-thread jank.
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
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none contain-strict"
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

      {/* Adaptive optical veil so foreground glass stays crystal-clear & legible in Light and Dark mode */}
      <div className="wm-backdrop-veil absolute inset-0" />

      {/* Lightweight chromatic light drift harmonized with the photo's Material You palette */}
      <div className="ios-orb ios-orb-1 absolute -top-24 -left-16 w-72 h-72 rounded-full blur-[56px] opacity-60" />
      <div
        className="ios-orb ios-orb-2 absolute top-1/3 -right-20 w-76 h-76 rounded-full blur-[60px] opacity-55"
        style={{ animationDelay: '-6s' }}
      />
      <div
        className="ios-orb ios-orb-3 absolute -bottom-24 left-1/4 w-72 h-72 rounded-full blur-[56px] opacity-50"
        style={{ animationDelay: '-12s' }}
      />
    </div>
  );
});

/**
 * Generates a lightweight ~96px JPEG data URL from a source canvas
 * so the blurred backdrop renders silky-smooth at 60fps on Android WebViews.
 */
export function buildBlurredBackdropDataUrl(canvas: HTMLCanvasElement): string | null {
  try {
    const sw = canvas.width;
    const sh = canvas.height;
    if (sw <= 0 || sh <= 0) return null;
    const maxDim = 96;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const dw = Math.max(10, Math.round(sw * scale));
    const dh = Math.max(10, Math.round(sh * scale));

    const off = document.createElement('canvas');
    off.width = dw;
    off.height = dh;
    const ctx = off.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(canvas, 0, 0, dw, dh);
    return off.toDataURL('image/jpeg', 0.65);
  } catch {
    return null;
  }
}
