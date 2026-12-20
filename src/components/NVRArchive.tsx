import { useCallback, useEffect, useState } from 'react';
import { Download, Film, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import type { NVRRecordingItem } from '../types';
import { InteractiveClipPlayer } from './EventModal';

export function NVRArchive() {
  const [recordings, setRecordings] = useState<NVRRecordingItem[]>([]);
  const [nvrInfo, setNvrInfo] = useState<{
    enabled: boolean;
    retention_minutes: number;
    segment_minutes: number;
    event_clip_seconds: number;
  } | null>(null);
  const [selected, setSelected] = useState<NVRRecordingItem | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listRecordings();
      setRecordings(res.recordings);
      setNvrInfo(res.nvr);
      setSelected((prev) => {
        if (prev && res.recordings.some((r) => r.filename === prev.filename)) return prev;
        return res.recordings.find((r) => !r.is_recording) || res.recordings[0] || null;
      });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(load, 15000);
    return () => window.clearInterval(id);
  }, [load]);

  const handleDelete = async (filename: string) => {
    try {
      await api.deleteRecording(filename);
      if (selected?.filename === filename) setSelected(null);
      load();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#1f3b28] bg-[#07110b] px-3 py-2.5 font-mono-hud text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5 font-bold text-[#5eff9b]">
            <Film className="h-4 w-4" />
            CONTINUOUS NVR ROLLING ARCHIVE
          </span>
          <span className="text-[#86efac]">
            STATUS: {nvrInfo?.enabled ? 'RECORDING ACTIVE' : 'DISABLED'}
          </span>
          <span className="text-[#facc15]">
            RETENTION: {nvrInfo ? `${(nvrInfo.retention_minutes / 60).toFixed(1)} HR` : '2.0 HR'} (
            {nvrInfo?.segment_minutes ?? 5}m MP4 segments)
          </span>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 border border-[#2b5b3c] bg-[#0a1d11] px-2.5 py-1 text-[11px] font-bold text-[#5eff9b] hover:border-[#4ade80] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          REFRESH
        </button>
      </div>

      {recordings.length === 0 ? (
        <div className="border border-dashed border-[#1f3b28] bg-[#060e09] p-6 text-center font-mono-hud text-xs text-[#69a67f]">
          No continuous NVR segments recorded yet. Connect a camera to automatically record rolling 5-minute H.264 MP4
          segments for up to 1–2+ hours.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Segment List */}
          <div className="lg:col-span-4 max-h-[420px] overflow-y-auto space-y-2 pr-1">
            {recordings.map((rec) => {
              const active = selected?.filename === rec.filename;
              return (
                <div
                  key={rec.filename}
                  onClick={() => setSelected(rec)}
                  className={`flex items-center justify-between gap-2 border px-3 py-2 font-mono-hud text-xs transition cursor-pointer ${
                    active
                      ? 'border-[#facc15] bg-[#132619]'
                      : 'border-[#1f3b28] bg-[#07110b] hover:border-[#4ade80]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {rec.is_recording && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-red-500 animate-pulse" title="Currently recording" />
                      )}
                      <span className="truncate font-bold text-[#ecfdf5]">{rec.filename}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#74b58b]">
                      {new Date(rec.modified_at).toLocaleString()} · {rec.size_mb} MB
                      {rec.is_recording ? ' · LIVE SEGMENT' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <a
                      href={api.getRecordingUrl(rec.filename)}
                      download={rec.filename}
                      title="Download MP4"
                      className="border border-[#244a31] bg-[#050e08] p-1 text-[#a7f3d0] hover:border-[#4ade80]"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.filename)}
                      title="Delete segment"
                      className="border border-red-900/60 bg-red-950/40 p-1 text-red-400 hover:bg-red-900/50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive MP4 Player with Speed & Cursor-Targeted Zoom */}
          <div className="lg:col-span-8">
            {selected ? (
              selected.is_recording ? (
                <div className="border border-[#1f3b28] bg-[#060f09] p-6 text-center font-mono-hud text-xs text-[#facc15]">
                  Segment <span className="font-bold">{selected.filename}</span> is currently recording. Select a completed
                  segment below (or wait for segment rotation / disconnect camera) to scrub &amp; zoom.
                </div>
              ) : (
                <InteractiveClipPlayer
                  key={selected.filename}
                  clipUrl={api.getRecordingUrl(selected.filename)}
                  expanded
                />
              )
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
