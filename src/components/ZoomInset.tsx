import { useEffect, useRef } from 'react';
import type { Detection } from '../types';
import type { VideoRenderRect } from './DetectionOverlay';

interface ZoomInsetProps {
  imgRef: React.RefObject<HTMLImageElement | null>;
  primaryDetection: Detection | null;
  videoRect: VideoRenderRect;
  enabled: boolean;
}

export function ZoomInset({ imgRef, primaryDetection, videoRect, enabled }: ZoomInsetProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Position of the inset box on the left side of the video feed (matching reference image)
  const insetW = Math.max(132, Math.min(230, Math.round(videoRect.width * 0.21)));
  const insetH = Math.round(insetW * 1.05);
  const insetLeft = Math.round(videoRect.left + Math.max(10, videoRect.width * 0.015));
  const insetTop = Math.round(videoRect.top + Math.max(14, videoRect.height * 0.09));

  useEffect(() => {
    if (!enabled || !primaryDetection || videoRect.width <= 0) return;

    let rafId = 0;
    const renderCrop = () => {
      const canvas = canvasRef.current;
      const img = imgRef.current;
      if (canvas && img && img.complete && img.naturalWidth > 0) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const nw = img.naturalWidth;
          const nh = img.naturalHeight;
          const [nx1, ny1, nx2, ny2] = primaryDetection.bbox;

          const bw = Math.max(8, (nx2 - nx1) * nw);
          const bh = Math.max(8, (ny2 - ny1) * nh);
          const padX = bw * 0.55;
          const padY = bh * 0.32;

          let sx = Math.max(0, nx1 * nw - padX);
          let sy = Math.max(0, ny1 * nh - padY);
          let sw = Math.min(nw - sx, bw + padX * 2);
          let sh = Math.min(nh - sy, bh + padY * 2);

          // Keep square-ish aspect matching inset canvas
          if (sw > 4 && sh > 4) {
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

            // Draw magnified yellow bounding box inside the zoom inset (as in reference image)
            const innerX = ((nx1 * nw - sx) / sw) * canvas.width;
            const innerY = ((ny1 * nh - sy) / sh) * canvas.height;
            const innerW = (bw / sw) * canvas.width;
            const innerH = (bh / sh) * canvas.height;

            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(innerX, innerY, innerW, innerH);
          }
        }
      }
      rafId = window.requestAnimationFrame(renderCrop);
    };

    rafId = window.requestAnimationFrame(renderCrop);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled, primaryDetection, imgRef, videoRect.width]);

  if (!enabled || !primaryDetection || videoRect.width <= 0 || videoRect.height <= 0) {
    return null;
  }

  // Target bbox corners inside the outer container coordinate space
  const [nx1, ny1, , ny2] = primaryDetection.bbox;
  const targetLeftX = videoRect.left + nx1 * videoRect.width;
  const targetTopY = videoRect.top + ny1 * videoRect.height;
  const targetBottomY = videoRect.top + ny2 * videoRect.height;

  const insetRightX = insetLeft + insetW;
  const insetTopY = insetTop;
  const insetBottomY = insetTop + insetH;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* Thin yellow leader lines connecting Zoom Inset to primary bounding box (exact reference detail) */}
      <svg className="absolute inset-0 h-full w-full">
        <line
          x1={insetRightX}
          y1={insetTopY}
          x2={targetLeftX}
          y2={targetTopY}
          stroke="#facc15"
          strokeWidth="1.25"
          strokeOpacity="0.9"
        />
        <line
          x1={insetRightX}
          y1={insetBottomY}
          x2={targetLeftX}
          y2={targetBottomY}
          stroke="#facc15"
          strokeWidth="1.25"
          strokeOpacity="0.9"
        />
      </svg>

      {/* Magnified Zoom Inset Box */}
      <div
        className="absolute border-2 border-[#d9f9e5]/90 bg-[#050a06] shadow-[0_0_24px_rgba(0,0,0,0.85)]"
        style={{
          left: `${insetLeft}px`,
          top: `${insetTop}px`,
          width: `${insetW}px`,
          height: `${insetH}px`,
        }}
      >
        <canvas
          ref={canvasRef}
          width={240}
          height={252}
          className="h-full w-full object-cover"
        />
        <div className="absolute left-0 top-0 bg-[#061009]/85 px-1.5 py-0.5 font-mono-hud text-[9px] font-bold tracking-wider text-[#facc15] border-b border-r border-[#facc15]/40">
          ZOOM INSET · ID {primaryDetection.track_id}
        </div>
      </div>
    </div>
  );
}
