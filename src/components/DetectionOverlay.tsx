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
  videoRect: VideoRenderRect;
  primaryTrackId: number | null;
}

export function DetectionOverlay({
  detections,
  zones,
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
      {/* Polygon Restricted Zones & Virtual Tripwires */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none">
        {zones
          .filter((z) => z.enabled)
          .map((zone) => {
            if (zone.zone_type === 'polygon' && zone.points.length >= 3) {
              const ptsAttr = zone.points
                .map(([x, y]) => `${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`)
                .join(' ');
              const cx = (zone.points.reduce((acc, p) => acc + p[0], 0) / zone.points.length) * 1000;
              const cy = (zone.points.reduce((acc, p) => acc + p[1], 0) / zone.points.length) * 1000;
              return (
                <g key={zone.id}>
                  <polygon
                    points={ptsAttr}
                    fill="rgba(250, 204, 21, 0.08)"
                    stroke={zone.color || '#facc15'}
                    strokeWidth="2"
                    strokeDasharray="8 5"
                  />
                  <text
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    fill="#fde047"
                    fontSize="16"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    style={{ paintOrder: 'stroke', stroke: '#040905', strokeWidth: 4 }}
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
                    strokeWidth="3"
                    strokeDasharray="10 4"
                  />
                  <circle cx={x1 * 1000} cy={y1 * 1000} r="5" fill="#facc15" />
                  <circle cx={x2 * 1000} cy={y2 * 1000} r="5" fill="#facc15" />
                  <text
                    x={mx}
                    y={Math.max(20, my - 10)}
                    textAnchor="middle"
                    fill="#fdba74"
                    fontSize="15"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    style={{ paintOrder: 'stroke', stroke: '#040905', strokeWidth: 4 }}
                  >
                    {`${zone.name.toUpperCase()} [${zone.direction.toUpperCase()}]`}
                  </text>
                </g>
              );
            }
            return null;
          })}
      </svg>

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
                ? '0 0 12px rgba(250, 204, 21, 0.55), inset 0 0 8px rgba(250, 204, 21, 0.12)'
                : '0 0 6px rgba(0,0,0,0.65)',
            }}
          >
            {/* Yellow Label Bar: ID: 1042 | Unauthorized Person | 98.2% */}
            <div
              className="absolute left-[-2px] z-10 whitespace-nowrap font-mono-hud text-[11px] sm:text-xs font-extrabold tracking-tight text-[#070b07] px-2 py-[2px] shadow-md"
              style={{
                backgroundColor: labelBg,
                ...(placeLabelBelow ? { top: 'calc(100% + 2px)' } : { bottom: 'calc(100% + 2px)' }),
              }}
            >
              {det.label}
              {det.distance_m !== null && (
                <div className="mt-0.5 bg-[#040a06]/85 px-1.5 py-[1px] text-[10px] font-semibold text-[#d9f9e5] border border-[#facc15]/40">
                  Dist: {det.distance_m.toFixed(1)}m (approx)
                </div>
              )}
            </div>

            {/* Small red center/body marker on tracked person (as in reference image) */}
            {det.is_person && (
              <>
                <div
                  className="nw-target-ring absolute left-1/2 top-1/2 h-5 w-5 rounded-full border-2 border-[#ef4444]/85"
                />
                <div
                  className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ef4444] shadow-[0_0_10px_#ef4444]"
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
