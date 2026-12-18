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
      <div className="bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] text-[#69a67f]">TOTAL PEOPLE DETECTED</div>
        <div className="mt-0.5 font-mono-hud text-lg font-bold text-[#5eff9b] tabular-nums">
          {tracker?.total_unique_people_session ?? 0}
        </div>
      </div>

      <div className="bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] text-[#69a67f]">ACTIVE TRACK IDS</div>
        <div className="mt-0.5 truncate font-mono-hud text-sm font-bold text-[#facc15] tabular-nums">
          {activeIds.length > 0 ? activeIds.map((id) => `#${id}`).join(', ') : 'NONE'}
        </div>
      </div>

      <div className="bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] text-[#69a67f]">UNAUTHORIZED ENTRIES</div>
        <div className="mt-0.5 font-mono-hud text-lg font-bold text-[#ef4444] tabular-nums">
          {stats?.unauthorized_entries ?? 0}
        </div>
      </div>

      <div className="bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] text-[#69a67f]">TOTAL EVENTS</div>
        <div className="mt-0.5 font-mono-hud text-lg font-bold text-[#ecfdf5] tabular-nums">
          {stats?.total_events ?? 0}
        </div>
      </div>

      <div className="bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] text-[#69a67f]">CAMERA STATUS</div>
        <div className={`mt-0.5 font-mono-hud text-xs font-extrabold tracking-wide ${camColor}`}>
          {camera?.status || 'OFFLINE'}
        </div>
      </div>

      <div className="bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] text-[#69a67f]">AI MODEL STATUS</div>
        <div className={`mt-0.5 truncate font-mono-hud text-xs font-extrabold ${aiColor}`}>
          {ai?.status || 'INIT'} · {ai?.model_name || '-'}
        </div>
      </div>

      <div className="bg-[#07110b] px-3 py-2.5">
        <div className="font-mono-hud text-[10px] text-[#69a67f]">CAP / INF FPS</div>
        <div className="mt-0.5 font-mono-hud text-sm font-bold text-[#a7f3d0] tabular-nums">
          {camera?.capture_fps ?? 0} / {inferenceFps}
        </div>
      </div>
    </div>
  );
}
