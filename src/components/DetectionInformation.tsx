import type { AIEngineStatus, CameraStatus, Detection, NightVisionConfig } from '../types';

interface DetectionInformationProps {
  camera: CameraStatus | null;
  ai: AIEngineStatus | null;
  inferenceFps: number;
  detections: Detection[];
  nightVision: NightVisionConfig;
  armedMode: boolean;
}

export function DetectionInformation({
  camera,
  ai,
  inferenceFps,
  detections,
  nightVision,
  armedMode,
}: DetectionInformationProps) {
  const peopleCount = detections.filter((d) => d.is_person).length;
  const animalCount = detections.filter((d) => !d.is_person).length;

  return (
    <div className="nw-hud-glass pointer-events-none absolute bottom-3 right-3 z-20 min-w-[225px] px-3 py-2 font-mono-hud text-[10px] leading-relaxed text-[#c6f6d5] shadow-xl">
      <div className="mb-1 flex items-center justify-between border-b border-[#4ade80]/25 pb-1 text-[10px] font-bold tracking-wider text-[#5eff9b]">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#5eff9b] animate-pulse" />
          TELEMETRY OVERLAY
        </span>
        <span
          className={`px-1 text-[9px] border ${
            armedMode
              ? 'border-[#facc15]/60 bg-[#facc15]/10 text-[#facc15]'
              : 'border-[#4ade80]/40 bg-[#0b2414] text-[#86efac]'
          }`}
        >
          {armedMode ? 'ARMED' : 'MONITOR'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 tabular-nums">
        <span className="text-[#74b58b]">CAPTURE FPS:</span>
        <span className="text-right font-semibold text-[#ecfdf5]">{camera?.capture_fps ?? 0}</span>

        <span className="text-[#74b58b]">INFER FPS:</span>
        <span className="text-right font-semibold text-[#ecfdf5]">
          {inferenceFps} {ai?.last_inference_ms ? `(${ai.last_inference_ms}ms)` : ''}
        </span>

        <span className="text-[#74b58b]">RESOLUTION:</span>
        <span className="text-right font-semibold text-[#ecfdf5]">{camera?.resolution || '0x0'}</span>

        <span className="text-[#74b58b]">DETECTIONS:</span>
        <span className="text-right font-semibold text-[#facc15]">
          {peopleCount}P / {animalCount}A
        </span>

        <span className="text-[#74b58b]">AI MODEL:</span>
        <span className="text-right font-semibold text-[#ecfdf5]">
          {ai?.model_name || 'N/A'} ({ai?.device?.toUpperCase() || 'CPU'})
        </span>

        <span className="text-[#74b58b]">OPTICS:</span>
        <span className="text-right font-semibold text-[#6ee7b7]">
          {nightVision.enabled ? 'ENHANCED NV' : 'ORIGINAL'}
        </span>
      </div>
    </div>
  );
}
