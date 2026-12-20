import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { getCustomServerUrl, getStreamBaseUrl } from '../services/api';
import type { AIEngineStatus, CameraStatus } from '../types';

interface SystemStatusProps {
  wsConnected: boolean;
  camera: CameraStatus | null;
  ai: AIEngineStatus | null;
  onReloadAI: () => void;
}

export function SystemStatus({ wsConnected, camera, ai, onReloadAI }: SystemStatusProps) {
  const [copied, setCopied] = useState(false);
  const customServer = getCustomServerUrl();
  const activeBackend = getStreamBaseUrl() || 'LOCAL PROXY';

  const copyPartnerLink = () => {
    const shareUrl = customServer
      ? `${window.location.origin}/?server=${encodeURIComponent(customServer)}`
      : window.location.origin;
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <div className="space-y-3 font-mono-hud text-xs">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="border border-[#1f3b28] bg-[#07110b] p-3">
          <div className="text-[10px] text-[#69a67f]">TELEMETRY LINK (WEBSOCKET)</div>
          <div className={`mt-1 font-bold ${wsConnected ? 'text-[#5eff9b]' : 'text-red-400'}`}>
            {wsConnected ? 'CONNECTED · REALTIME STREAM' : 'DISCONNECTED · RECONNECTING'}
          </div>
          <div className="mt-0.5 truncate text-[10px] text-[#588b6b]">SERVER: {activeBackend}</div>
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

        <div className="flex items-center justify-between gap-2 border border-[#1f3b28] bg-[#07110b] p-3">
          <div className="min-w-0">
            <div className="text-[10px] text-[#69a67f]">CAMERA STREAM ENDPOINT</div>
            <div className="mt-1 truncate max-w-[240px] font-semibold text-[#a7f3d0]">
              {camera?.masked_url || 'NONE'}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={copyPartnerLink}
              title="Copy shareable partner URL"
              className="flex items-center gap-1 border border-[#2b5b3c] bg-[#09180f] px-2 py-1.5 text-[10px] font-bold text-[#facc15] hover:border-[#facc15] cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'COPIED' : 'SHARE LINK'}
            </button>
            <button
              type="button"
              onClick={onReloadAI}
              className="border border-[#2b5b3c] bg-[#0b1f12] px-2.5 py-1.5 text-[10px] font-bold text-[#5eff9b] hover:bg-[#13351f] cursor-pointer"
            >
              RELOAD AI
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
