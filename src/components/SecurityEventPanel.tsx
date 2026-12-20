import { useState } from 'react';
import { AlertCircle, Film, ShieldAlert, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import type { SecurityEvent } from '../types';

export type EventFilterType = 'all' | 'human_detected' | 'animal_detected' | 'unauthorized_entry' | 'zone_breach';

interface SecurityEventPanelProps {
  events: SecurityEvent[];
  filter: EventFilterType;
  onFilterChange: (f: EventFilterType) => void;
  onSelectEvent: (ev: SecurityEvent) => void;
  onClearAll?: () => Promise<void> | void;
}

const FILTERS: { id: EventFilterType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'human_detected', label: 'Human' },
  { id: 'animal_detected', label: 'Animal' },
  { id: 'unauthorized_entry', label: 'Unauth' },
  { id: 'zone_breach', label: 'Breach' },
];

export function SecurityEventPanel({
  events,
  filter,
  onFilterChange,
  onSelectEvent,
  onClearAll,
}: SecurityEventPanelProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const handleConfirmClear = async () => {
    if (!onClearAll) return;
    setClearing(true);
    try {
      await onClearAll();
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  return (
    <aside className="nw-panel flex flex-col h-full min-h-[420px] xl:max-h-[760px]">
      {/* Exact reference title */}
      <div className="border-b border-[#1f3b28] bg-[#08140c] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-mono-hud text-[11px] font-extrabold tracking-[0.08em] text-[#a7f3d0] uppercase leading-tight">
            PERIMETER SECURITY HUD – REALTIME OVERLAY
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {onClearAll && events.length > 0 && (
              confirmClear ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={handleConfirmClear}
                    className="border border-red-500 bg-red-900/70 px-1.5 py-0.5 font-mono-hud text-[9px] font-bold text-red-100 hover:bg-red-800 cursor-pointer"
                  >
                    {clearing ? '...' : 'CONFIRM'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="border border-[#244a31] bg-[#061009] px-1.5 py-0.5 font-mono-hud text-[9px] text-[#86efac] cursor-pointer"
                  >
                    NO
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  title="Clear event history"
                  className="border border-[#21422d] bg-[#061009] p-1 text-[#6ea883] hover:border-red-500/60 hover:text-red-300 transition cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )
            )}
            <span className="border border-[#facc15]/50 bg-[#facc15]/10 px-1.5 py-0.5 font-mono-hud text-[10px] font-bold text-[#fde047] tabular-nums">
              {events.length}
            </span>
          </div>
        </div>

        {/* Single-row segmented filter bar */}
        <div className="mt-2 grid grid-cols-5 gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`truncate px-1 py-1 font-mono-hud text-[9.5px] font-semibold border transition cursor-pointer text-center ${
                filter === f.id
                  ? 'border-[#facc15] bg-[#facc15] text-[#070b07]'
                  : 'border-[#21422d] bg-[#061009] text-[#86efac] hover:border-[#4ade80]/50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vertical stack of real event snapshot cards matching reference right sidebar */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {events.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center border border-dashed border-[#1e3a27] bg-[#050c07] p-4 text-center">
            <AlertCircle className="h-6 w-6 text-[#3f7553]" />
            <p className="mt-2 font-mono-hud text-[11px] text-[#69a67f]">
              NO RECORDED EVENTS
            </p>
            <p className="mt-1 text-[11px] text-[#457255]">
              Real detections &amp; restricted-zone snapshots appear here automatically.
            </p>
          </div>
        ) : (
          events.map((ev) => {
            const thumb = ev.snapshot_annotated || ev.snapshot_crop;
            const timeStr = new Date(ev.created_at).toLocaleTimeString('en-GB', { hour12: false });
            const isAlert = ev.event_type === 'zone_breach' || ev.event_type === 'unauthorized_entry';

            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => onSelectEvent(ev)}
                className="group block w-full text-left border border-[#244630] bg-[#050c07] hover:border-[#facc15] transition overflow-hidden cursor-pointer shadow-md"
              >
                <div className="relative aspect-[16/10] w-full bg-[#030704] overflow-hidden">
                  {thumb ? (
                    <img
                      src={api.getSnapshotUrl(thumb)}
                      alt={ev.zone_name || ev.camera_name}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center font-mono-hud text-[10px] text-[#4a7a5c]">
                      NO SNAPSHOT
                    </div>
                  )}

                  {/* Top-left track & confidence badge */}
                  <div className="absolute left-1.5 top-1.5 flex items-center gap-1 bg-[#040a06]/85 border border-[#244a31] px-1.5 py-0.5 font-mono-hud text-[9px] text-[#a7f3d0] tabular-nums">
                    <span>ID #{ev.track_id}</span>
                    <span className="text-[#facc15]">{(ev.confidence * 100).toFixed(0)}%</span>
                    {ev.clip_file && <Film className="h-2.5 w-2.5 text-[#5eff9b]" />}
                  </div>

                  {/* Top-right compact time + status badge */}
                  <div className="absolute right-1.5 top-1.5 flex items-center gap-1 bg-[#040a06]/85 border border-[#244a31] px-1.5 py-0.5 font-mono-hud text-[9px] text-[#d9f9e5] tabular-nums">
                    {isAlert && <ShieldAlert className="h-2.5 w-2.5 text-[#ef4444]" />}
                    <span>{timeStr}</span>
                  </div>
                </div>

                {/* Solid bright yellow label bar matching reference image */}
                <div className="flex items-center justify-between bg-[#eab308] px-2.5 py-1 text-[#070b07]">
                  <span className="truncate font-extrabold text-xs tracking-tight">
                    {ev.zone_name || ev.camera_name}
                  </span>
                  <span className="shrink-0 font-mono-hud text-[9px] font-bold uppercase ml-2">
                    {ev.status === 'SECURITY ALERT' ? 'ALERT' : ev.status}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
