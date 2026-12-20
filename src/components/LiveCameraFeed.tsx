import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Camera, CameraOff, Crosshair, Eye, Maximize2, RefreshCw, Settings2, ZoomIn } from 'lucide-react';
import { api, getStreamBaseUrl } from '../services/api';
import type { AIEngineStatus, CameraStatus, Detection, NightVisionConfig, SecurityZone } from '../types';
import { DetectionInformation } from './DetectionInformation';
import { DetectionOverlay, type VideoRenderRect } from './DetectionOverlay';
import { ZoneDrawingCanvas } from './ZoneEditor';
import { ZoomInset } from './ZoomInset';

interface LiveCameraFeedProps {
  camera: CameraStatus | null;
  ai: AIEngineStatus | null;
  inferenceFps: number;
  detections: Detection[];
  zones: SecurityZone[];
  nightVision: NightVisionConfig;
  armedMode: boolean;
  streamNonce: number;
  isDrawingZone: boolean;
  drawMode: 'polygon' | 'tripwire';
  draftPoints: [number, number][];
  onAddDraftPoint: (pt: [number, number]) => void;
  onToggleNightVision: () => void;
  onOpenCameraConfig: () => void;
}

export function LiveCameraFeed({
  camera,
  ai,
  inferenceFps,
  detections,
  zones,
  nightVision,
  armedMode,
  streamNonce,
  isDrawingZone,
  drawMode,
  draftPoints,
  onAddDraftPoint,
  onToggleNightVision,
  onOpenCameraConfig,
}: LiveCameraFeedProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [zoomInsetEnabled, setZoomInsetEnabled] = useState(true);
  const [showZonesOverlay, setShowZonesOverlay] = useState(false);
  const [videoRect, setVideoRect] = useState<VideoRenderRect>({ left: 0, top: 0, width: 0, height: 0 });
  const [snapToast, setSnapToast] = useState(false);

  const activeStreamBase = getStreamBaseUrl();
  const isSameOriginStream =
    !activeStreamBase ||
    (typeof window !== 'undefined' && activeStreamBase === window.location.origin);

  const isConnected = camera?.status === 'CONNECTED';
  const streamUrl = useMemo(() => (isConnected ? api.getStreamUrl(streamNonce) : ''), [isConnected, streamNonce]);

  const recomputeVideoRect = useCallback(() => {
    const container = containerRef.current;
    const img = imgRef.current;
    if (!container) return;

    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw <= 0 || ch <= 0) return;

    const nw = (img && img.naturalWidth > 0 ? img.naturalWidth : camera?.width) || 16;
    const nh = (img && img.naturalHeight > 0 ? img.naturalHeight : camera?.height) || 9;

    const containerAspect = cw / ch;
    const videoAspect = nw / nh;

    let rw = cw;
    let rh = ch;
    let left = 0;
    let top = 0;

    if (videoAspect > containerAspect) {
      rw = cw;
      rh = cw / videoAspect;
      top = (ch - rh) / 2;
    } else {
      rh = ch;
      rw = ch * videoAspect;
      left = (cw - rw) / 2;
    }

    setVideoRect({ left, top, width: rw, height: rh });
  }, [camera?.width, camera?.height]);

  useEffect(() => {
    recomputeVideoRect();
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => recomputeVideoRect());
    ro.observe(container);
    return () => ro.disconnect();
  }, [recomputeVideoRect]);

  // Select primary tracked person (unauthorized first, else highest confidence person)
  const primaryDetection = useMemo(() => {
    const people = detections.filter((d) => d.is_person);
    if (people.length === 0) return null;
    const sorted = [...people].sort((a, b) => {
      if (a.is_unauthorized !== b.is_unauthorized) return a.is_unauthorized ? -1 : 1;
      return b.confidence - a.confidence;
    });
    return sorted[0];
  }, [detections]);

  const handleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      containerRef.current.requestFullscreen().catch(() => {});
    }
  };

  const handleCaptureFrame = () => {
    const img = imgRef.current;
    if (!img || !img.complete || img.naturalWidth <= 0) return;
    try {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const url = c.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `nightwatch_${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      a.click();
      setSnapToast(true);
      window.setTimeout(() => setSnapToast(false), 1800);
    } catch {
      // ignore tainted canvas edge case
    }
  };

  return (
    <div className="nw-panel relative flex flex-col overflow-hidden">
      {/* Subtle top HUD metadata strip matching reference bezel */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c3825] bg-[#060f09] px-3 py-1.5 font-mono-hud text-[11px]">
        <div className="flex flex-wrap items-center gap-3 text-[#86efac] tabular-nums">
          <span className="flex items-center gap-1.5 font-bold text-[#5eff9b]">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? 'bg-[#4ade80] animate-pulse shadow-[0_0_8px_#4ade80]' : 'bg-red-500'
              }`}
            />
            {camera?.camera_name || 'NO CAMERA'}
          </span>
          {isConnected && (
            <span className="flex items-center gap-1 border border-red-500/40 bg-red-950/40 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-red-300">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
              NVR REC
            </span>
          )}
          <span className="text-[#59916d]">IP: {camera?.camera_ip || '-'}</span>
          <span className="text-[#59916d]">RES: {camera?.resolution || '0x0'}</span>
          {camera?.is_test_input && isConnected && (
            <span className="border border-amber-500/70 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
              TEST VIDEO INPUT (NOT LIVE CAMERA)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleNightVision}
            className={`flex items-center gap-1 border px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
              nightVision.enabled
                ? 'border-[#4ade80]/70 bg-[#10331d] text-[#62ff9d]'
                : 'border-[#254731] bg-[#08120b] text-[#9ca3af]'
            }`}
          >
            <Eye className="h-3 w-3" />
            {nightVision.enabled ? 'ENHANCED NIGHT VISION' : 'ORIGINAL VIEW'}
          </button>

          <button
            type="button"
            onClick={() => setZoomInsetEnabled((v) => !v)}
            className={`flex items-center gap-1 border px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
              zoomInsetEnabled
                ? 'border-[#facc15]/60 bg-[#facc15]/10 text-[#fde047]'
                : 'border-[#254731] bg-[#08120b] text-[#74b58b]'
            }`}
          >
            <ZoomIn className="h-3 w-3" />
            ZOOM INSET
          </button>

          <button
            type="button"
            onClick={() => setShowZonesOverlay((v) => !v)}
            className={`flex items-center gap-1 border px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
              showZonesOverlay || isDrawingZone
                ? 'border-[#facc15]/60 bg-[#facc15]/10 text-[#fde047]'
                : 'border-[#254731] bg-[#08120b] text-[#74b58b]'
            }`}
            title="Show or hide security zone borders on the live feed"
          >
            <Crosshair className="h-3 w-3" />
            {showZonesOverlay || isDrawingZone ? 'ZONES VISIBLE' : 'ZONES HIDDEN'}
          </button>

          {isConnected && (
            <button
              type="button"
              onClick={handleCaptureFrame}
              title="Download instant frame snapshot (PNG)"
              className={`flex items-center gap-1 border px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                snapToast
                  ? 'border-[#5eff9b] bg-[#14532d] text-[#ecfdf5]'
                  : 'border-[#254731] bg-[#08120b] text-[#86efac] hover:border-[#4ade80]/60'
              }`}
            >
              <Camera className="h-3 w-3" />
              {snapToast ? 'SAVED' : 'SNAP'}
            </button>
          )}

          <button
            type="button"
            onClick={handleFullscreen}
            title="Fullscreen HUD"
            className="border border-[#254731] bg-[#08120b] p-1 text-[#86efac] hover:border-[#4ade80]/60 cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Main Surveillance Viewport */}
      <div
        ref={containerRef}
        className="nw-grid-bg relative aspect-video w-full min-h-[380px] bg-[#030604] overflow-hidden select-none"
      >
        {/* HUD Corner Brackets around video */}
        <div className="pointer-events-none absolute left-2 top-2 z-30 h-5 w-5 border-l-2 border-t-2 border-[#5eff9b]/75" />
        <div className="pointer-events-none absolute right-2 top-2 z-30 h-5 w-5 border-r-2 border-t-2 border-[#5eff9b]/75" />
        <div className="pointer-events-none absolute bottom-2 left-2 z-30 h-5 w-5 border-b-2 border-l-2 border-[#5eff9b]/75" />
        <div className="pointer-events-none absolute bottom-2 right-2 z-30 h-5 w-5 border-b-2 border-r-2 border-[#5eff9b]/75" />

        {/* AI Engine Error Banner */}
        {ai?.status === 'ERROR' && (
          <div className="absolute left-1/2 top-4 z-40 -translate-x-1/2 flex items-center gap-2 border border-red-500 bg-red-950/90 px-4 py-2 font-mono-hud text-xs font-bold text-red-200 shadow-xl">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            <span>AI ENGINE ERROR: {ai.error_message || 'Model failed to load'}</span>
          </div>
        )}

        {isConnected && streamUrl ? (
          <>
            <img
              ref={imgRef}
              src={streamUrl}
              crossOrigin={isSameOriginStream ? 'anonymous' : undefined}
              alt="Live NightWatch Security Feed"
              onLoad={recomputeVideoRect}
              className="h-full w-full object-contain"
            />

            <DetectionOverlay
              detections={detections}
              zones={zones}
              showZones={showZonesOverlay || isDrawingZone}
              videoRect={videoRect}
              primaryTrackId={primaryDetection?.track_id ?? null}
            />

            <ZoomInset
              imgRef={imgRef}
              primaryDetection={primaryDetection}
              videoRect={videoRect}
              enabled={zoomInsetEnabled}
            />

            <ZoneDrawingCanvas
              active={isDrawingZone}
              drawMode={drawMode}
              draftPoints={draftPoints}
              videoRect={videoRect}
              onAddPoint={onAddDraftPoint}
            />

            <DetectionInformation
              camera={camera}
              ai={ai}
              inferenceFps={inferenceFps}
              detections={detections}
              nightVision={nightVision}
              armedMode={armedMode}
            />
          </>
        ) : (
          /* Strict honest offline/reconnecting/error state — NEVER fake live view */
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
            <div className="relative border border-[#244a31] bg-[#06100a]/95 px-8 py-7 max-w-lg shadow-2xl">
              <span className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 border-l border-t border-[#5eff9b]/60" />
              <span className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 border-r border-t border-[#5eff9b]/60" />
              <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 border-b border-l border-[#5eff9b]/60" />
              <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 border-b border-r border-[#5eff9b]/60" />
              {camera?.status === 'RECONNECTING' || camera?.status === 'CONNECTING' ? (
                <>
                  <RefreshCw className="mx-auto h-10 w-10 animate-spin text-[#facc15]" />
                  <h3 className="mt-4 font-mono-hud text-lg font-bold tracking-widest text-[#fde047]">
                    {camera.status === 'CONNECTING'
                      ? 'ESTABLISHING CAMERA LINK...'
                      : `RECONNECTING (ATTEMPT #${camera.reconnect_attempt})`}
                  </h3>
                  <p className="mt-2 font-mono-hud text-xs leading-relaxed text-[#9bd6af]">
                    {camera.error_message || `Target: ${camera.masked_url || camera.camera_ip}`}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenCameraConfig}
                    className="mt-4 inline-flex items-center gap-1.5 border border-[#facc15]/60 bg-[#facc15]/10 px-3 py-1.5 font-mono-hud text-[11px] font-bold text-[#fde047] hover:bg-[#facc15]/20 transition cursor-pointer"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    CONFIGURE CAMERA IP / STREAM
                  </button>
                </>
              ) : (
                <>
                  <CameraOff className="mx-auto h-11 w-11 text-red-400" />
                  <h3 className="mt-4 font-mono-hud text-xl font-extrabold tracking-[0.18em] text-red-400">
                    CAMERA OFFLINE
                  </h3>
                  <p className="mt-2 font-mono-hud text-xs leading-relaxed text-[#8ec6a1]">
                    {camera?.error_message
                      ? `[${camera.error_code}] ${camera.error_message}`
                      : 'No live stream connected. Enter a real RTSP, HTTP MJPEG, or ESP32-CAM stream URL in the Camera Connection panel and click CONNECT.'}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenCameraConfig}
                    className="mt-4 inline-flex items-center gap-1.5 border border-[#4ade80]/70 bg-[#14532d]/80 px-3.5 py-1.5 font-mono-hud text-[11px] font-bold text-[#ecfdf5] hover:bg-[#166534] transition cursor-pointer"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    OPEN CAMERA CONNECTION
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
