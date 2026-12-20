import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { api } from '../services/api';
import type { SecurityEvent } from '../types';

interface EventModalProps {
  event: SecurityEvent | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}

interface DecodedClipFrame {
  bitmap: ImageBitmap;
  durationMs: number;
}

interface ClipPlayerProps {
  clipUrl: string;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2] as const;

function InteractiveClipPlayer({ clipUrl, expanded = false, onToggleExpand }: ClipPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [frames, setFrames] = useState<DecodedClipFrame[]>([]);
  const [useImgFallback, setUseImgFallback] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [frameIdx, setFrameIdx] = useState(0);

  // Zoom & Pan state inside clip viewer
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Decode animated WebP into individual ImageBitmaps via Chrome/Edge ImageDecoder API
  useEffect(() => {
    let cancelled = false;
    let decodedList: DecodedClipFrame[] = [];

    const loadFrames = async () => {
      const DecoderCtor = (window as unknown as { ImageDecoder?: new (init: { data: BufferSource; type: string }) => {
        tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } };
        decode: (opts: { frameIndex: number }) => Promise<{ image: VideoFrame & { duration?: number } }>;
        close: () => void;
      } }).ImageDecoder;

      if (!DecoderCtor) {
        setUseImgFallback(true);
        return;
      }

      try {
        const resp = await fetch(clipUrl, { credentials: 'include' });
        if (!resp.ok) throw new Error('Clip fetch failed');
        const buf = await resp.arrayBuffer();
        if (cancelled) return;

        const decoder = new DecoderCtor({ data: buf, type: 'image/webp' });
        await decoder.tracks.ready;
        const count = decoder.tracks.selectedTrack?.frameCount || 1;

        for (let i = 0; i < count; i++) {
          if (cancelled) break;
          const res = await decoder.decode({ frameIndex: i });
          const durationUs = res.image.duration ?? 100_000;
          const bitmap = await createImageBitmap(res.image);
          res.image.close();
          decodedList.push({
            bitmap,
            durationMs: Math.max(40, Math.round(durationUs / 1000)),
          });
        }
        decoder.close();

        if (!cancelled && decodedList.length > 0) {
          setFrames(decodedList);
          setFrameIdx(0);
          setUseImgFallback(false);
        } else if (!cancelled) {
          setUseImgFallback(true);
        }
      } catch {
        if (!cancelled) setUseImgFallback(true);
      }
    };

    loadFrames();

    return () => {
      cancelled = true;
      decodedList.forEach((f) => f.bitmap.close());
    };
  }, [clipUrl]);

  // Playback timer respecting user speed multiplier (0.25x -> 2x)
  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const curr = frames[frameIdx] || frames[0];
    const delay = Math.max(20, Math.round((curr?.durationMs || 100) / speed));
    const timer = window.setTimeout(() => {
      setFrameIdx((idx) => (idx + 1) % frames.length);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [playing, frames, frameIdx, speed]);

  // Draw active frame onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frames[frameIdx];
    if (!canvas || !frame) return;
    if (canvas.width !== frame.bitmap.width || canvas.height !== frame.bitmap.height) {
      canvas.width = frame.bitmap.width;
      canvas.height = frame.bitmap.height;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frame.bitmap, 0, 0);
    }
  }, [frames, frameIdx]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((z) => {
      const next = Math.max(1, Math.min(4.5, Number((z + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="flex flex-col border border-[#1f3b28] bg-[#030704]">
      {/* Viewport */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={() => {
          if (!expanded && onToggleExpand && zoom === 1) onToggleExpand();
        }}
        className={`relative overflow-hidden bg-[#020503] select-none ${
          expanded ? 'h-[58vh] min-h-[340px]' : 'h-48 cursor-zoom-in'
        } ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
        title={!expanded ? 'Click to expand clip & zoom' : 'Scroll to zoom, drag to pan'}
      >
        <div
          className="flex h-full w-full items-center justify-center transition-transform duration-75 ease-out"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {useImgFallback ? (
            <img src={clipUrl} alt="Event Sequence Clip" className="max-h-full max-w-full object-contain" />
          ) : (
            <canvas ref={canvasRef} className="max-h-full max-w-full object-contain" />
          )}
        </div>

        {/* Top-right expand / zoom indicator */}
        <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-1.5">
          {zoom > 1 && (
            <span className="border border-[#facc15]/60 bg-[#050c07]/90 px-1.5 py-0.5 font-mono-hud text-[10px] font-bold text-[#facc15]">
              {zoom.toFixed(2)}x
            </span>
          )}
          {!expanded && onToggleExpand && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              className="pointer-events-auto flex items-center gap-1 border border-[#2b5b3c] bg-[#06110a]/90 px-1.5 py-0.5 font-mono-hud text-[10px] text-[#5eff9b] hover:border-[#facc15] cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
              ZOOM
            </button>
          )}
        </div>
      </div>

      {/* Professional Speed, Timeline & Zoom Toolbar */}
      <div className="border-t border-[#1f3b28] bg-[#07120b] px-2.5 py-2 space-y-2 font-mono-hud text-[10px]">
        {!useImgFallback && frames.length > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-[#2b5b3c] bg-[#0a1d11] text-[#5eff9b] hover:border-[#4ade80] cursor-pointer"
              title={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setFrameIdx((idx) => (idx - 1 + frames.length) % frames.length);
              }}
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-[#244a31] bg-[#050e08] text-[#a7f3d0] hover:border-[#4ade80] cursor-pointer"
              title="Previous Frame"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={frameIdx}
              onChange={(e) => {
                setPlaying(false);
                setFrameIdx(Number(e.target.value));
              }}
              className="flex-1 accent-[#facc15] cursor-pointer"
            />

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setFrameIdx((idx) => (idx + 1) % frames.length);
              }}
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-[#244a31] bg-[#050e08] text-[#a7f3d0] hover:border-[#4ade80] cursor-pointer"
              title="Next Frame"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <span className="shrink-0 tabular-nums text-[#86efac]">
              {String(frameIdx + 1).padStart(2, '0')}/{String(frames.length).padStart(2, '0')}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Speed selector */}
          {!useImgFallback && frames.length > 1 && (
            <div className="flex items-center gap-1">
              <span className="text-[#69a67f] mr-1">SPEED:</span>
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeed(spd)}
                  className={`border px-1.5 py-0.5 font-bold transition cursor-pointer ${
                    speed === spd
                      ? 'border-[#facc15] bg-[#facc15] text-[#070b07]'
                      : 'border-[#21422d] bg-[#050d08] text-[#a7f3d0] hover:border-[#4ade80]/60'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          )}

          {/* Zoom controls */}
          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                })
              }
              className="border border-[#244a31] bg-[#050e08] p-1 text-[#a7f3d0] hover:border-[#4ade80] cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="h-3 w-3" />
            </button>
            <span className="w-10 text-center tabular-nums text-[#facc15] font-bold">{zoom.toFixed(1)}x</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4.5, Number((z + 0.5).toFixed(2))))}
              className="border border-[#244a31] bg-[#050e08] p-1 text-[#a7f3d0] hover:border-[#4ade80] cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="h-3 w-3" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={resetZoom}
                className="border border-[#244a31] bg-[#050e08] p-1 text-[#a7f3d0] hover:border-[#facc15] cursor-pointer"
                title="Reset Zoom"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ZoomableImageLightbox({
  src,
  title,
  onClose,
}: {
  src: string;
  title: string;
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(1.25);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="nw-panel w-full max-w-5xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#1f3b28] pb-2.5">
          <div className="font-mono-hud text-xs font-bold text-[#facc15]">{title}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
              className="border border-[#244a31] bg-[#07110b] p-1.5 text-[#a7f3d0] cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-hud text-xs font-bold text-[#facc15] w-12 text-center">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(5, Number((z + 0.5).toFixed(2))))}
              className="border border-[#244a31] bg-[#07110b] p-1.5 text-[#a7f3d0] cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="border border-[#244a31] bg-[#07110b] p-1.5 text-[#a7f3d0] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="border border-[#244a31] bg-[#09140d] p-1.5 text-[#a7f3d0] hover:border-[#4ade80] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          onWheel={(e) => {
            e.preventDefault();
            setZoom((z) => Math.max(1, Math.min(5, Number((z + (e.deltaY < 0 ? 0.25 : -0.25)).toFixed(2)))));
          }}
          onPointerDown={(e) => {
            dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            setPan({
              x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
              y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
            });
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          className="mt-3 flex h-[70vh] items-center justify-center overflow-hidden bg-[#020503] cursor-grab active:cursor-grabbing select-none"
        >
          <img
            src={src}
            alt={title}
            draggable={false}
            className="max-h-full max-w-full object-contain transition-transform duration-75"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          />
        </div>
      </div>
    </div>
  );
}

export function EventModal({ event, onClose, onDelete }: EventModalProps) {
  const [expandedClip, setExpandedClip] = useState(false);
  const [zoomImage, setZoomImage] = useState<{ src: string; title: string } | null>(null);

  useEffect(() => {
    setExpandedClip(false);
    setZoomImage(null);
  }, [event?.id]);

  if (!event) return null;

  const clipUrl = event.clip_file ? api.getSnapshotUrl(event.clip_file) : '';
  const annotatedUrl = event.snapshot_annotated ? api.getSnapshotUrl(event.snapshot_annotated) : '';
  const cropUrl = event.snapshot_crop ? api.getSnapshotUrl(event.snapshot_crop) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="nw-panel w-full max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-5"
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

        {/* Expanded Clip Inspector Mode OR Split Evidence Grid */}
        {expandedClip && clipUrl ? (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between border border-[#1f3b28] bg-[#07120b] px-3 py-1.5 font-mono-hud text-[11px]">
              <span className="font-bold text-[#facc15]">
                FORENSIC CLIP INSPECTOR · SCROLL TO ZOOM · DRAG TO PAN · ADJUST SPEED
              </span>
              <button
                type="button"
                onClick={() => setExpandedClip(false)}
                className="border border-[#2b5b3c] bg-[#0a1d11] px-2.5 py-0.5 text-[10px] font-bold text-[#5eff9b] hover:border-[#4ade80] cursor-pointer"
              >
                BACK TO ALL EVIDENCE
              </button>
            </div>
            <InteractiveClipPlayer clipUrl={clipUrl} expanded />
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Annotated Full Frame (click to zoom) */}
            <div className="lg:col-span-2 border border-[#1f3b28] bg-[#030704]">
              <div className="flex items-center justify-between border-b border-[#1f3b28] bg-[#07120b] px-2.5 py-1 font-mono-hud text-[10px] text-[#74b58b]">
                <span>ANNOTATED EVIDENCE FRAME</span>
                {annotatedUrl && (
                  <button
                    type="button"
                    onClick={() => setZoomImage({ src: annotatedUrl, title: 'ANNOTATED EVIDENCE FRAME' })}
                    className="flex items-center gap-1 text-[#5eff9b] hover:text-[#facc15] cursor-pointer"
                  >
                    <Maximize2 className="h-3 w-3" />
                    ZOOM
                  </button>
                )}
              </div>
              {annotatedUrl ? (
                <img
                  src={annotatedUrl}
                  alt="Annotated Snapshot"
                  onClick={() => setZoomImage({ src: annotatedUrl, title: 'ANNOTATED EVIDENCE FRAME' })}
                  className="w-full max-h-[430px] object-contain cursor-zoom-in"
                  title="Click to zoom & pan"
                />
              ) : (
                <div className="p-8 text-center font-mono-hud text-xs text-[#5d9571]">No annotated frame</div>
              )}
            </div>

            {/* Subject Crop + Interactive Speed-Controlled Event Clip */}
            <div className="space-y-4">
              <div className="border border-[#1f3b28] bg-[#030704]">
                <div className="flex items-center justify-between border-b border-[#1f3b28] bg-[#07120b] px-2.5 py-1 font-mono-hud text-[10px] text-[#74b58b]">
                  <span>CLEAN SUBJECT CROP</span>
                  {cropUrl && (
                    <button
                      type="button"
                      onClick={() => setZoomImage({ src: cropUrl, title: 'CLEAN SUBJECT CROP' })}
                      className="flex items-center gap-1 text-[#5eff9b] hover:text-[#facc15] cursor-pointer"
                    >
                      <Maximize2 className="h-3 w-3" />
                      ZOOM
                    </button>
                  )}
                </div>
                {cropUrl ? (
                  <img
                    src={cropUrl}
                    alt="Subject Crop"
                    onClick={() => setZoomImage({ src: cropUrl, title: 'CLEAN SUBJECT CROP' })}
                    className="w-full max-h-52 object-contain cursor-zoom-in"
                    title="Click to zoom & pan"
                  />
                ) : (
                  <div className="p-6 text-center font-mono-hud text-xs text-[#5d9571]">No crop</div>
                )}
              </div>

              {clipUrl && (
                <div>
                  <div className="flex items-center justify-between border border-b-0 border-[#1f3b28] bg-[#07120b] px-2.5 py-1 font-mono-hud text-[10px] text-[#facc15]">
                    <span>EVENT SEQUENCE CLIP</span>
                    <button
                      type="button"
                      onClick={() => setExpandedClip(true)}
                      className="flex items-center gap-1 text-[#5eff9b] hover:text-[#facc15] cursor-pointer"
                    >
                      <Maximize2 className="h-3 w-3" />
                      EXPAND
                    </button>
                  </div>
                  <InteractiveClipPlayer
                    clipUrl={clipUrl}
                    onToggleExpand={() => setExpandedClip(true)}
                  />
                </div>
              )}
            </div>
          </div>
        )}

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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {annotatedUrl && (
              <a
                href={annotatedUrl}
                download={event.snapshot_annotated}
                className="flex items-center gap-1.5 border border-[#2b5b3c] bg-[#08160d] px-3 py-1.5 font-mono-hud text-xs text-[#a7f3d0] hover:border-[#4ade80]"
              >
                <Download className="h-3.5 w-3.5" />
                SAVE SNAPSHOT
              </a>
            )}
            {clipUrl && (
              <a
                href={clipUrl}
                download={event.clip_file}
                className="flex items-center gap-1.5 border border-[#facc15]/60 bg-[#facc15]/10 px-3 py-1.5 font-mono-hud text-xs text-[#fde047] hover:bg-[#facc15]/20"
              >
                <Download className="h-3.5 w-3.5" />
                SAVE CLIP
              </a>
            )}
          </div>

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

      {zoomImage && (
        <ZoomableImageLightbox
          src={zoomImage.src}
          title={zoomImage.title}
          onClose={() => setZoomImage(null)}
        />
      )}
    </div>
  );
}
