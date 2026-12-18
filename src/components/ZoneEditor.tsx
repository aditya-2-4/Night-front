import { useState } from 'react';
import { Crosshair, Eye, EyeOff, Plus, Trash2, Check, X } from 'lucide-react';
import { api } from '../services/api';
import type { SecurityZone } from '../types';
import type { VideoRenderRect } from './DetectionOverlay';

interface ZoneDrawingCanvasProps {
  active: boolean;
  drawMode: 'polygon' | 'tripwire';
  draftPoints: [number, number][];
  videoRect: VideoRenderRect;
  onAddPoint: (pt: [number, number]) => void;
}

export function ZoneDrawingCanvas({
  active,
  drawMode,
  draftPoints,
  videoRect,
  onAddPoint,
}: ZoneDrawingCanvasProps) {
  if (!active || videoRect.width <= 0 || videoRect.height <= 0) return null;

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onAddPoint([Number(nx.toFixed(4)), Number(ny.toFixed(4))]);
  };

  return (
    <div
      onClick={handleClick}
      className="absolute z-30 cursor-crosshair bg-[#4ade80]/5 ring-2 ring-[#facc15]/80"
      style={{
        left: `${videoRect.left}px`,
        top: `${videoRect.top}px`,
        width: `${videoRect.width}px`,
        height: `${videoRect.height}px`,
      }}
      title={`Click on video to place ${drawMode === 'polygon' ? 'polygon vertices' : '2 tripwire endpoints'}`}
    >
      <svg className="h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none">
        {drawMode === 'polygon' && draftPoints.length >= 2 && (
          <polyline
            points={draftPoints.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')}
            fill="rgba(250, 204, 21, 0.16)"
            stroke="#facc15"
            strokeWidth="3"
          />
        )}
        {drawMode === 'tripwire' && draftPoints.length === 2 && (
          <line
            x1={draftPoints[0][0] * 1000}
            y1={draftPoints[0][1] * 1000}
            x2={draftPoints[1][0] * 1000}
            y2={draftPoints[1][1] * 1000}
            stroke="#f97316"
            strokeWidth="4"
          />
        )}
        {draftPoints.map(([x, y], idx) => (
          <circle
            key={idx}
            cx={x * 1000}
            cy={y * 1000}
            r="7"
            fill="#facc15"
            stroke="#040905"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="pointer-events-none absolute left-3 top-3 bg-[#050c07]/90 border border-[#facc15]/60 px-2.5 py-1 font-mono-hud text-xs text-[#fde047]">
        {drawMode === 'polygon'
          ? `DRAWING ZONE: Click 3+ points (${draftPoints.length} placed)`
          : `DRAWING TRIPWIRE: Click 2 points (${draftPoints.length}/2 placed)`}
      </div>
    </div>
  );
}

interface ZoneEditorProps {
  zones: SecurityZone[];
  isDrawing: boolean;
  drawMode: 'polygon' | 'tripwire';
  draftPoints: [number, number][];
  onStartDrawing: (mode: 'polygon' | 'tripwire') => void;
  onCancelDrawing: () => void;
  onUndoPoint: () => void;
  onZonesChanged: () => void;
}

export function ZoneEditor({
  zones,
  isDrawing,
  drawMode,
  draftPoints,
  onStartDrawing,
  onCancelDrawing,
  onUndoPoint,
  onZonesChanged,
}: ZoneEditorProps) {
  const [zoneName, setZoneName] = useState('Main Gate');
  const [direction, setDirection] = useState<'both' | 'in' | 'out'>('both');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const canSave =
    (drawMode === 'polygon' && draftPoints.length >= 3) ||
    (drawMode === 'tripwire' && draftPoints.length === 2);

  const handleSaveZone = async () => {
    if (!canSave) return;
    setSaving(true);
    setError('');
    try {
      await api.createZone({
        name: zoneName.trim() || (drawMode === 'tripwire' ? 'Perimeter Tripwire' : 'Restricted Zone'),
        zone_type: drawMode,
        points: draftPoints,
        direction,
        enabled: true,
        color: drawMode === 'tripwire' ? '#f97316' : '#facc15',
      });
      onCancelDrawing();
      onZonesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save zone');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleZone = async (zone: SecurityZone) => {
    try {
      await api.updateZone(zone.id, { enabled: !zone.enabled });
      onZonesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDeleteZone = async (id: string) => {
    try {
      await api.deleteZone(id);
      onZonesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 border border-[#1f3b28] bg-[#07110b] p-3">
        <div className="flex-1 min-w-[180px]">
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">ZONE / TRIPWIRE NAME</label>
          <input
            type="text"
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            placeholder="e.g. Main Gate, North Fence"
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#e2fbe9] focus:border-[#4ade80] focus:outline-none"
          />
        </div>

        <div className="w-36">
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">TRIPWIRE DIR</label>
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value as 'both' | 'in' | 'out')}
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#e2fbe9] focus:border-[#4ade80] focus:outline-none"
          >
            <option value="both">BOTH (IN/OUT)</option>
            <option value="in">IN ONLY</option>
            <option value="out">OUT ONLY</option>
          </select>
        </div>

        {!isDrawing ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onStartDrawing('polygon')}
              className="flex items-center gap-1.5 border border-[#facc15]/70 bg-[#facc15]/15 px-3 py-1.5 font-mono-hud text-xs font-semibold text-[#fde047] hover:bg-[#facc15]/25 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              DRAW POLYGON ZONE
            </button>
            <button
              type="button"
              onClick={() => onStartDrawing('tripwire')}
              className="flex items-center gap-1.5 border border-orange-400/70 bg-orange-500/15 px-3 py-1.5 font-mono-hud text-xs font-semibold text-orange-300 hover:bg-orange-500/25 transition cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5" />
              DRAW TRIPWIRE
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={draftPoints.length === 0}
              onClick={onUndoPoint}
              className="border border-[#2b573b] bg-[#0a180f] px-2.5 py-1.5 font-mono-hud text-xs text-[#a7f3d0] disabled:opacity-40 cursor-pointer"
            >
              UNDO POINT
            </button>
            <button
              type="button"
              disabled={!canSave || saving}
              onClick={handleSaveZone}
              className="flex items-center gap-1 border border-[#4ade80] bg-[#14532d] px-3 py-1.5 font-mono-hud text-xs font-bold text-[#ecfdf5] disabled:opacity-40 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              {saving ? 'SAVING...' : 'SAVE ON FEED'}
            </button>
            <button
              type="button"
              onClick={onCancelDrawing}
              className="flex items-center gap-1 border border-red-700/70 bg-red-950/50 px-2.5 py-1.5 font-mono-hud text-xs text-red-300 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              CANCEL
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="border border-red-700/80 bg-red-950/50 px-3 py-2 text-xs text-red-300 font-mono-hud">
          {error}
        </div>
      )}

      {zones.length === 0 ? (
        <div className="border border-dashed border-[#21422d] bg-[#060e09] p-4 text-center font-mono-hud text-xs text-[#5d9571]">
          No restricted zones or tripwires configured. Draw directly on the live feed above; coordinates are resolution-normalized.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {zones.map((z) => (
            <div
              key={z.id}
              className="flex items-center justify-between border border-[#1f3b28] bg-[#07110b] px-3 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0"
                    style={{ backgroundColor: z.zone_type === 'tripwire' ? '#f97316' : '#facc15' }}
                  />
                  <span className="truncate font-semibold text-sm text-[#e2fbe9]">{z.name}</span>
                </div>
                <div className="mt-0.5 font-mono-hud text-[10px] text-[#6ea883]">
                  {z.zone_type.toUpperCase()} · {z.points.length} PTS
                  {z.zone_type === 'tripwire' ? ` · DIR: ${z.direction.toUpperCase()}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleToggleZone(z)}
                  title={z.enabled ? 'Disable zone' : 'Enable zone'}
                  className={`border p-1.5 transition cursor-pointer ${
                    z.enabled
                      ? 'border-[#2b5b3c] bg-[#0c2114] text-[#5eff9b]'
                      : 'border-[#25332a] bg-[#090f0b] text-gray-500'
                  }`}
                >
                  {z.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteZone(z.id)}
                  title="Delete zone"
                  className="border border-red-900/60 bg-red-950/40 p-1.5 text-red-400 hover:bg-red-900/50 transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
