import type { Detection, SecurityZone } from '../types';

export interface VideoRenderRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface DetectionOverlayProps {
  detections: Detection[];
  zones: SecurityZone[];
  showZones?: boolean;
  videoRect: VideoRenderRect;
  primaryTrackId: number | null;
}

export function DetectionOverlay({
  detections,
  zones,
  showZones = false,
  videoRect,
  primaryTrackId,
}: DetectionOverlayProps) {
  if (videoRect.width <= 0 || videoRect.height <= 0) return null;

  return (
    <div
      className="pointer-events-none absolute overflow-hidden"
      style={{
        left: `${videoRect.left}px`,
        top: `${videoRect.top}px`,
        width: `${videoRect.width}px`,
        height: `${videoRect.height}px`,
      }}
    >
      {/* Polygon Restricted Zones & Virtual Tripwires (shown only when Zone Overlay is toggled on) */}
      {showZones && (
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          {zones
            .filter((z) => z.enabled)
            .map((zone) => {
              if (zone.zone_type === 'polygon' && zone.points.length >= 3) {
                const ptsAttr = zone.points
                  .map(([x, y]) => `${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`)
                  .join(' ');
                const lx = Math.min(...zone.points.map((p) => p[0])) * 1000 + 12;
                const ly = Math.min(...zone.points.map((p) => p[1])) * 1000 + 22;
                return (
                  <g key={zone.id}>
                    <polygon
                      points={ptsAttr}
                      fill="rgba(250, 204, 21, 0.05)"
                      stroke={zone.color || '#facc15'}
                      strokeOpacity="0.55"
                      strokeWidth="1.5"
                      strokeDasharray="6 6"
                    />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="start"
                      fill="#fde047"
                      fontSize="13"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      style={{ paintOrder: 'stroke', stroke: '#040905', strokeWidth: 3 }}
                    >
                      {zone.name.toUpperCase()}
                    </text>
                  </g>
                );
              }
              if (zone.zone_type === 'tripwire' && zone.points.length === 2) {
                const [[x1, y1], [x2, y2]] = zone.points;
                const mx = ((x1 + x2) / 2) * 1000;
                const my = ((y1 + y2) / 2) * 1000;
                return (
                  <g key={zone.id}>
                    <line
                      x1={x1 * 1000}
                      y1={y1 * 1000}
                      x2={x2 * 1000}
                      y2={y2 * 1000}
                      stroke="#f97316"
                      strokeWidth="2.5"
                      strokeDasharray="10 4"
                    />
                    <circle cx={x1 * 1000} cy={y1 * 1000} r="4" fill="#facc15" />
                    <circle cx={x2 * 1000} cy={y2 * 1000} r="4" fill="#facc15" />
                    <text
                      x={mx}
                      y={Math.max(20, my - 10)}
                      textAnchor="middle"
                      fill="#fdba74"
                      fontSize="13"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      style={{ paintOrder: 'stroke', stroke: '#040905', strokeWidth: 3 }}
                    >
                      {`${zone.name.toUpperCase()} [${zone.direction.toUpperCase()}]`}
                    </text>
                  </g>
                );
              }
              return null;
            })}
        </svg>
      )}

      {/* AI Detections: Yellow Bounding Boxes, Yellow Label Bars, Red Body Markers */}
      {detections.map((det) => {
        const [nx1, ny1, nx2, ny2] = det.bbox;
        const leftPct = nx1 * 100;
        const topPct = ny1 * 100;
        const widthPct = Math.max(0.5, (nx2 - nx1) * 100);
        const heightPct = Math.max(0.5, (ny2 - ny1) * 100);
        const isPrimary = det.track_id === primaryTrackId;
        const boxColor = det.is_person ? '#facc15' : '#38bdf8';
        const labelBg = det.is_person ? '#facc15' : '#38bdf8';
        const placeLabelBelow = ny1 < 0.08;
        const alignLabelRight = nx1 > 0.52;
        const availableFramePx = alignLabelRight
          ? Math.max(120, Math.round(nx2 * videoRect.width) - 4)
          : Math.max(120, Math.round((1 - nx1) * videoRect.width) - 4);

        // Compute inner face sub-frame relative to the person's bounding box when face_bbox is available
        const bwNorm = Math.max(0.0001, nx2 - nx1);
        const bhNorm = Math.max(0.0001, ny2 - ny1);
        const faceRel =
          det.is_person && det.face_bbox
            ? {
                left: ((det.face_bbox[0] - nx1) / bwNorm) * 100,
                top: ((det.face_bbox[1] - ny1) / bhNorm) * 100,
                width: ((det.face_bbox[2] - det.face_bbox[0]) / bwNorm) * 100,
                height: ((det.face_bbox[3] - det.face_bbox[1]) / bhNorm) * 100,
              }
            : null;

        return (
          <div
            key={`${det.track_id}-${det.class_name}`}
            className="absolute transition-all duration-100 ease-linear will-change-[left,top,width,height]"
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              border: `2px solid ${boxColor}`,
              boxShadow: isPrimary
                ? '0 0 14px rgba(250, 204, 21, 0.45), inset 0 0 10px rgba(250, 204, 21, 0.08)'
                : '0 0 6px rgba(0,0,0,0.65)',
            }}
          >
            {/* Corner lock ticks for a sharp, professional tactical frame */}
            {isPrimary && (
              <>
                <span className="absolute -left-1 -top-1 h-2.5 w-2.5 border-l-2 border-t-2 border-[#fef08a]" />
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 border-r-2 border-t-2 border-[#fef08a]" />
                <span className="absolute -bottom-1 -left-1 h-2.5 w-2.5 border-b-2 border-l-2 border-[#fef08a]" />
                <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 border-b-2 border-r-2 border-[#fef08a]" />
              </>
            )}

            {/* Subtle face lock reticle inside the human frame when a face is detected */}
            {faceRel && (
              <div
                className="absolute border border-[#62ff9d]/85 shadow-[0_0_8px_rgba(98,255,157,0.35)]"
                style={{
                  left: `${Math.max(0, faceRel.left)}%`,
                  top: `${Math.max(0, faceRel.top)}%`,
                  width: `${Math.min(100, faceRel.width)}%`,
                  height: `${Math.min(100, faceRel.height)}%`,
                }}
              />
            )}

            {/* Yellow Label Bar: stays clamped strictly inside the video frame */}
            <div
              className="absolute z-10 flex flex-col items-start gap-0.5"
              style={{
                maxWidth: `${availableFramePx}px`,
                ...(alignLabelRight ? { right: '-2px', alignItems: 'flex-end' } : { left: '-2px' }),
                ...(placeLabelBelow ? { top: 'calc(100% + 3px)' } : { bottom: 'calc(100% + 3px)' }),
              }}
            >
              <div
                className="max-w-full truncate font-mono-hud text-[10px] sm:text-[11px] font-extrabold tracking-tight text-[#070b07] px-1.5 py-[2px] shadow-md tabular-nums"
                style={{ backgroundColor: labelBg }}
              >
                {det.label}
              </div>
              {det.distance_m !== null && (
                <div className="bg-[#040a06]/90 px-1.5 py-[1px] font-mono-hud text-[10px] font-semibold text-[#d9f9e5] border border-[#facc15]/50 tabular-nums">
                  Dist: {det.distance_m.toFixed(1)}m (approx)
                </div>
              )}
            </div>

            {/* Compact red center/body marker on tracked person */}
            {det.is_person && (
              <>
                <div
                  className="nw-target-ring absolute left-1/2 top-1/2 h-4 w-4 rounded-full border border-[#ef4444]/80"
                />
                <div
                  className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ef4444]/90 shadow-[0_0_8px_#ef4444]"
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
