import { useEffect, useRef } from 'react';
import type { Detection } from '../types';
import type { VideoRenderRect } from './DetectionOverlay';

interface ZoomInsetProps {
  imgRef: React.RefObject<HTMLImageElement | null>;
  primaryDetection: Detection | null;
  videoRect: VideoRenderRect;
  enabled: boolean;
}

/**
 * Computes normalized [sx1, sy1, sx2, sy2] crop centered tightly on the detected face
 * (using multi-angle Pose keypoints face_bbox when locked, or upper head ROI fallback).
 */
function getTargetFaceCropNorm(det: Detection): {
  crop: [number, number, number, number];
  innerBox: [number, number, number, number];
  hasFaceLock: boolean;
} {
  const [bx1, by1, bx2, by2] = det.bbox;
  const bw = Math.max(0.02, bx2 - bx1);
  const bh = Math.max(0.03, by2 - by1);

  if (det.face_bbox) {
    const [fx1, fy1, fx2, fy2] = det.face_bbox;
    const fw = Math.max(0.015, fx2 - fx1);
    const fh = Math.max(0.015, fy2 - fy1);
    const cx = (fx1 + fx2) * 0.5;
    const cy = (fy1 + fy2) * 0.5;
    const halfSize = Math.max(fw * 0.92, fh * 0.92, 0.048);

    let sx1 = cx - halfSize;
    let sy1 = cy - halfSize;
    let sx2 = cx + halfSize;
    let sy2 = cy + halfSize;
    if (sx1 < 0) {
      sx2 = Math.min(1, sx2 - sx1);
      sx1 = 0;
    }
    if (sy1 < 0) {
      sy2 = Math.min(1, sy2 - sy1);
      sy1 = 0;
    }
    if (sx2 > 1) {
      sx1 = Math.max(0, sx1 - (sx2 - 1));
      sx2 = 1;
    }
    if (sy2 > 1) {
      sy1 = Math.max(0, sy1 - (sy2 - 1));
      sy2 = 1;
    }
    return {
      crop: [sx1, sy1, sx2, sy2],
      innerBox: [fx1, fy1, fx2, fy2],
      hasFaceLock: true,
    };
  }

  // Fallback to upper head/face zone of the real YOLO person bounding box
  const headBottom = by1 + bh * 0.36;
  const cx = (bx1 + bx2) * 0.5;
  const cy = (by1 + headBottom) * 0.5;
  const halfSize = Math.max(bw * 0.48, bh * 0.22, 0.055);
  const sx1 = Math.max(0, cx - halfSize);
  const sy1 = Math.max(0, cy - halfSize * 0.9);
  const sx2 = Math.min(1, sx1 + halfSize * 2);
  const sy2 = Math.min(1, sy1 + halfSize * 2);
  return {
    crop: [sx1, sy1, sx2, sy2],
    innerBox: [
      Math.max(bx1, cx - bw * 0.26),
      by1 + bh * 0.02,
      Math.min(bx2, cx + bw * 0.26),
      headBottom,
    ],
    hasFaceLock: false,
  };
}

export function ZoomInset({ imgRef, primaryDetection, videoRect, enabled }: ZoomInsetProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothCropRef = useRef<[number, number, number, number] | null>(null);
  const latestDetRef = useRef<Detection | null>(primaryDetection);
  latestDetRef.current = primaryDetection;

  const activeTrackId = primaryDetection?.track_id ?? null;
  useEffect(() => {
    smoothCropRef.current = null;
  }, [activeTrackId]);

  // Adaptive side placement: dock opposite the person's face so ZoomInset sits cleanly beside the human
  const targetBox = primaryDetection?.face_bbox || primaryDetection?.bbox;
  const targetCenterX = targetBox ? (targetBox[0] + targetBox[2]) * 0.5 : 0.6;
  const dockOnRight = targetCenterX < 0.42;

  const insetW = Math.max(196, Math.min(264, Math.round(videoRect.width * 0.23)));
  const insetH = Math.round(insetW * 0.92);
  const marginX = Math.max(12, Math.round(videoRect.width * 0.016));
  const insetLeft = dockOnRight
    ? Math.round(videoRect.left + videoRect.width - insetW - marginX)
    : Math.round(videoRect.left + marginX);
  const insetTop = Math.round(videoRect.top + Math.max(14, videoRect.height * 0.06));

  useEffect(() => {
    if (!enabled || !activeTrackId || videoRect.width <= 0) return;

    let rafId = 0;
    const renderLoop = () => {
      const canvas = canvasRef.current;
      const img = imgRef.current;
      const det = latestDetRef.current;

      if (canvas && img && det && img.complete && img.naturalWidth > 0) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const nw = img.naturalWidth;
          const nh = img.naturalHeight;
          const { crop, innerBox, hasFaceLock } = getTargetFaceCropNorm(det);

          if (!smoothCropRef.current) {
            smoothCropRef.current = [...crop];
          } else {
            const alpha = 0.28;
            smoothCropRef.current = [
              smoothCropRef.current[0] + (crop[0] - smoothCropRef.current[0]) * alpha,
              smoothCropRef.current[1] + (crop[1] - smoothCropRef.current[1]) * alpha,
              smoothCropRef.current[2] + (crop[2] - smoothCropRef.current[2]) * alpha,
              smoothCropRef.current[3] + (crop[3] - smoothCropRef.current[3]) * alpha,
            ];
          }

          const [sx1, sy1, sx2, sy2] = smoothCropRef.current;
          const sx = sx1 * nw;
          const sy = sy1 * nh;
          const sw = Math.max(12, (sx2 - sx1) * nw);
          const sh = Math.max(12, (sy2 - sy1) * nh);

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

          const ix = ((innerBox[0] * nw - sx) / sw) * canvas.width;
          const iy = ((innerBox[1] * nh - sy) / sh) * canvas.height;
          const iw = ((innerBox[2] - innerBox[0]) * nw / sw) * canvas.width;
          const ih = ((innerBox[3] - innerBox[1]) * nh / sh) * canvas.height;

          ctx.strokeStyle = hasFaceLock ? '#62ff9d' : '#facc15';
          ctx.lineWidth = 2;
          ctx.strokeRect(ix, iy, iw, ih);

          const fcx = ix + iw * 0.5;
          const fcy = iy + ih * 0.5;
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(fcx - 10, fcy);
          ctx.lineTo(fcx - 4, fcy);
          ctx.moveTo(fcx + 4, fcy);
          ctx.lineTo(fcx + 10, fcy);
          ctx.moveTo(fcx, fcy - 10);
          ctx.lineTo(fcx, fcy - 4);
          ctx.moveTo(fcx, fcy + 4);
          ctx.lineTo(fcx, fcy + 10);
          ctx.stroke();
        }
      }
      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled, activeTrackId, imgRef, videoRect.width]);

  if (!enabled || !primaryDetection || videoRect.width <= 0 || videoRect.height <= 0 || !targetBox) {
    return null;
  }

  const [tx1, ty1, tx2, ty2] = targetBox;
  const targetEdgeX = dockOnRight
    ? videoRect.left + tx2 * videoRect.width
    : videoRect.left + tx1 * videoRect.width;
  const targetTopY = videoRect.top + ty1 * videoRect.height;
  const targetBottomY = videoRect.top + ty2 * videoRect.height;

  const headerH = 24;
  const footerH = 24;
  const totalBoxH = headerH + insetH + footerH;
  const insetEdgeX = dockOnRight ? insetLeft : insetLeft + insetW;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* Precision thin yellow leader lines connecting Face Zoom panel directly to target face/frame */}
      <svg className="absolute inset-0 h-full w-full">
        <line
          x1={insetEdgeX}
          y1={insetTop}
          x2={targetEdgeX}
          y2={targetTopY}
          stroke="#facc15"
          strokeWidth="1.2"
          strokeOpacity="0.88"
        />
        <line
          x1={insetEdgeX}
          y1={insetTop + totalBoxH}
          x2={targetEdgeX}
          y2={targetBottomY}
          stroke="#facc15"
          strokeWidth="1.2"
          strokeOpacity="0.88"
        />
      </svg>

      {/* Side-by-Side Tactical Target Face Zoom Module */}
      <div
        className="absolute flex flex-col overflow-hidden border border-[#facc15]/85 bg-[#050b07]/95 shadow-[0_12px_32px_rgba(0,0,0,0.88)] transition-[left] duration-200 ease-out"
        style={{
          left: `${insetLeft}px`,
          top: `${insetTop}px`,
          width: `${insetW}px`,
        }}
      >
        <div
          className="flex items-center justify-between gap-2 overflow-hidden border-b border-[#1f3b28] bg-[#08150d] px-2 font-mono-hud text-[10px] font-bold tracking-wide whitespace-nowrap tabular-nums"
          style={{ height: `${headerH}px` }}
        >
          <span className="truncate text-[#facc15]">ZOOM · ID {primaryDetection.track_id}</span>
          <span
            className={`shrink-0 px-1 py-[1px] text-[9px] border ${
              primaryDetection.face_bbox
                ? 'border-[#5eff9b]/50 bg-[#0b2615] text-[#5eff9b]'
                : 'border-[#facc15]/40 bg-[#1a1808] text-[#fde047]'
            }`}
          >
            {primaryDetection.face_bbox ? 'FACE LOCK' : 'HEAD ROI'}
          </span>
        </div>

        <div className="relative w-full bg-[#030604]" style={{ height: `${insetH}px` }}>
          <canvas
            ref={canvasRef}
            width={280}
            height={260}
            className="h-full w-full object-cover"
          />
          <span className="absolute left-1.5 top-1.5 h-3 w-3 border-l border-t border-[#5eff9b]/70" />
          <span className="absolute right-1.5 top-1.5 h-3 w-3 border-r border-t border-[#5eff9b]/70" />
          <span className="absolute bottom-1.5 left-1.5 h-3 w-3 border-b border-l border-[#5eff9b]/70" />
          <span className="absolute bottom-1.5 right-1.5 h-3 w-3 border-b border-r border-[#5eff9b]/70" />
        </div>

        <div
          className="flex items-center justify-between gap-2 overflow-hidden border-t border-[#1f3b28] bg-[#07110b] px-2 font-mono-hud text-[10px] whitespace-nowrap tabular-nums"
          style={{ height: `${footerH}px` }}
        >
          <span className="truncate font-semibold text-[#ecfdf5]">
            {primaryDetection.role_label.toUpperCase()}
          </span>
          <span className="shrink-0 font-bold text-[#facc15]">
            {primaryDetection.distance_m !== null
              ? `~${primaryDetection.distance_m.toFixed(1)}m · `
              : ''}
            {primaryDetection.confidence_pct.toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  );
}
