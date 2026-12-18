import type { AIEngineStatus, CameraStatus } from '../types';

interface SystemStatusProps {
  wsConnected: boolean;
  camera: CameraStatus | null;
  ai: AIEngineStatus | null;
  onReloadAI: () => void;
}

export function SystemStatus({ wsConnected, camera, ai, onReloadAI }: SystemStatusProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono-hud text-xs">
      <div className="border border-[#1f3b28] bg-[#07110b] p-3">
        <div className="text-[10px] text-[#69a67f]">TELEMETRY LINK (WEBSOCKET)</div>
        <div className={`mt-1 font-bold ${wsConnected ? 'text-[#5eff9b]' : 'text-red-400'}`}>
          {wsConnected ? 'CONNECTED · REALTIME STREAM' : 'DISCONNECTED · RECONNECTING'}
        </div>
      </div>

      <div className="border border-[#1f3b28] bg-[#07110b] p-3">
        <div className="text-[10px] text-[#69a67f]">COMPUTE ENGINE</div>
        <div className="mt-1 font-bold text-[#ecfdf5]">
          {ai?.hardware || 'CPU'} · {ai?.device?.toUpperCase() || 'CPU'} {ai?.fp16 ? '(FP16)' : '(FP32)'}
        </div>
        <div className="mt-0.5 text-[10px] text-[#74b58b]">
          Last inference: {ai?.last_inference_ms ?? 0} ms
        </div>
      </div>

      <div className="flex items-center justify-between border border-[#1f3b28] bg-[#07110b] p-3">
        <div>
          <div className="text-[10px] text-[#69a67f]">CAMERA STREAM ENDPOINT</div>
          <div className="mt-1 truncate max-w-[240px] font-semibold text-[#a7f3d0]">
            {camera?.masked_url || 'NONE'}
          </div>
        </div>
        <button
          type="button"
          onClick={onReloadAI}
          className="border border-[#2b5b3c] bg-[#0b1f12] px-2.5 py-1.5 text-[10px] font-bold text-[#5eff9b] hover:bg-[#13351f] cursor-pointer"
        >
          RELOAD AI
        </button>
      </div>
    </div>
  );
}
