import { Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import type { SecurityEvent } from '../types';

interface EventModalProps {
  event: SecurityEvent | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export function EventModal({ event, onClose, onDelete }: EventModalProps) {
  if (!event) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="nw-panel w-full max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1f3b28] pb-3">
          <div>
            <div className="font-mono-hud text-xs font-bold text-[#facc15] uppercase">
              {event.status} · EVENT {event.id}
            </div>
            <h3 className="mt-1 text-base font-bold text-[#ecfdf5]">{event.alert_message}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#244a31] bg-[#09140d] p-1.5 text-[#a7f3d0] hover:border-[#4ade80] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Annotated Full Frame */}
          <div className="lg:col-span-2 border border-[#1f3b28] bg-[#030704]">
            <div className="border-b border-[#1f3b28] bg-[#07120b] px-2.5 py-1 font-mono-hud text-[10px] text-[#74b58b]">
              ANNOTATED EVIDENCE FRAME
            </div>
            {event.snapshot_annotated ? (
              <img
                src={api.getSnapshotUrl(event.snapshot_annotated)}
                alt="Annotated Snapshot"
                className="w-full max-h-[420px] object-contain"
              />
            ) : (
              <div className="p-8 text-center font-mono-hud text-xs text-[#5d9571]">No annotated frame</div>
            )}
          </div>

          {/* Subject Crop + Optional Event Clip */}
          <div className="space-y-4">
            <div className="border border-[#1f3b28] bg-[#030704]">
              <div className="border-b border-[#1f3b28] bg-[#07120b] px-2.5 py-1 font-mono-hud text-[10px] text-[#74b58b]">
                CLEAN SUBJECT CROP
              </div>
              {event.snapshot_crop ? (
                <img
                  src={api.getSnapshotUrl(event.snapshot_crop)}
                  alt="Subject Crop"
                  className="w-full max-h-52 object-contain"
                />
              ) : (
                <div className="p-6 text-center font-mono-hud text-xs text-[#5d9571]">No crop</div>
              )}
            </div>

            {event.clip_file && (
              <div className="border border-[#1f3b28] bg-[#030704]">
                <div className="border-b border-[#1f3b28] bg-[#07120b] px-2.5 py-1 font-mono-hud text-[10px] text-[#facc15]">
                  EVENT SEQUENCE CLIP
                </div>
                <img
                  src={api.getSnapshotUrl(event.clip_file)}
                  alt="Event Clip"
                  className="w-full max-h-44 object-contain"
                />
              </div>
            )}
          </div>
        </div>

        {/* Metadata */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 border border-[#1f3b28] bg-[#060f09] p-3 font-mono-hud text-xs">
          <div>
            <div className="text-[10px] text-[#69a67f]">CAMERA</div>
            <div className="text-[#ecfdf5] font-semibold">
              {event.camera_name} ({event.camera_ip})
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#69a67f]">ZONE</div>
            <div className="text-[#facc15] font-semibold">{event.zone_name || 'Perimeter'}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#69a67f]">TRACK / CLASS</div>
            <div className="text-[#ecfdf5] font-semibold">
              ID {event.track_id} · {event.object_class} ({(event.confidence * 100).toFixed(1)}%)
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#69a67f]">TIMESTAMP</div>
            <div className="text-[#ecfdf5] font-semibold">
              {new Date(event.created_at).toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onDelete(event.id)}
            className="flex items-center gap-1.5 border border-red-800 bg-red-950/60 px-3 py-1.5 font-mono-hud text-xs font-semibold text-red-300 hover:bg-red-900/60 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            DELETE EVENT
          </button>
        </div>
      </div>
    </div>
  );
}
