import type { AIEngineStatus, CameraStatus, EventStats, TrackerSummary } from '../types';

interface StatisticsPanelProps {
  tracker: TrackerSummary | null;
  stats: EventStats | null;
  camera: CameraStatus | null;
  ai: AIEngineStatus | null;
  inferenceFps: number;
}

export function StatisticsPanel({
  tracker,
  stats,
  camera,
  ai,
  inferenceFps,
}: StatisticsPanelProps) {
  const activeIds = tracker?.active_track_ids || [];
  const camColor =
    camera?.status === 'CONNECTED'
      ? 'text-[#5eff9b]'
      : camera?.status === 'RECONNECTING' || camera?.status === 'CONNECTING'
      ? 'text-[#facc15]'
      : 'text-red-400';

  const aiColor =
    ai?.status === 'ACTIVE'
      ? 'text-[#5eff9b]'
      : ai?.status === 'ERROR'
      ? 'text-red-400'
      : 'text-[#facc15]';

  return (
    <div className="nw-panel grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-px bg-[#1d3a27]">
      <div className="border-t-2 border-t-[#5eff9b]/70 bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] tracking-wider text-[#69a67f]">TOTAL PEOPLE DETECTED</div>
        <div className="mt-1 font-mono-hud text-lg font-bold text-[#5eff9b] tabular-nums">
          {tracker?.total_unique_people_session ?? 0}
        </div>
      </div>

      <div className="border-t-2 border-t-[#facc15]/70 bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] tracking-wider text-[#69a67f]">ACTIVE TRACK IDS</div>
        <div className="mt-1.5 flex flex-wrap gap-1 font-mono-hud text-[11px] font-bold tabular-nums">
          {activeIds.length > 0 ? (
            activeIds.slice(0, 4).map((id) => (
              <span
                key={id}
                className="border border-[#facc15]/50 bg-[#facc15]/10 px-1.5 py-0.2 text-[#fde047]"
              >
                #{id}
              </span>
            ))
          ) : (
            <span className="text-[#4a7a5c]">NONE</span>
          )}
        </div>
      </div>

      <div className="border-t-2 border-t-[#ef4444]/75 bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] tracking-wider text-[#69a67f]">UNAUTHORIZED ENTRIES</div>
        <div className="mt-1 font-mono-hud text-lg font-bold text-[#ef4444] tabular-nums">
          {stats?.unauthorized_entries ?? 0}
        </div>
      </div>

      <div className="border-t-2 border-t-[#a7f3d0]/50 bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] tracking-wider text-[#69a67f]">TOTAL EVENTS</div>
        <div className="mt-1 font-mono-hud text-lg font-bold text-[#ecfdf5] tabular-nums">
          {stats?.total_events ?? 0}
        </div>
      </div>

      <div className="border-t-2 border-t-[#4ade80]/50 bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] tracking-wider text-[#69a67f]">CAMERA STATUS</div>
        <div className={`mt-1.5 font-mono-hud text-xs font-extrabold tracking-wide ${camColor}`}>
          {camera?.status || 'OFFLINE'}
        </div>
      </div>

      <div className="border-t-2 border-t-[#4ade80]/50 bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] tracking-wider text-[#69a67f]">AI MODEL STATUS</div>
        <div className={`mt-1.5 truncate font-mono-hud text-xs font-extrabold ${aiColor}`}>
          {ai?.status || 'INIT'} · {ai?.model_name || '-'}
        </div>
      </div>

      <div className="border-t-2 border-t-[#5eff9b]/50 bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] tracking-wider text-[#69a67f]">CAP / INF FPS</div>
        <div className="mt-1 font-mono-hud text-base font-bold text-[#a7f3d0] tabular-nums">
          {camera?.capture_fps ?? 0} <span className="text-[#457255]">/</span> {inferenceFps}
        </div>
      </div>
    </div>
  );
}
