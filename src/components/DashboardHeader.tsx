import { useEffect, useState } from 'react';
import { LogOut, Shield, ShieldAlert, ShieldOff, Video, Cpu, Radio } from 'lucide-react';
import type { AIEngineStatus, CameraStatus } from '../types';

interface DashboardHeaderProps {
  username: string;
  systemOnline: boolean;
  camera: CameraStatus | null;
  ai: AIEngineStatus | null;
  armedMode: boolean;
  onToggleArmed: () => void;
  onLogout: () => void;
}

export function DashboardHeader({
  username,
  systemOnline,
  camera,
  ai,
  armedMode,
  onToggleArmed,
  onLogout,
}: DashboardHeaderProps) {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const camConnected = camera?.status === 'CONNECTED';
  const aiActive = ai?.status === 'ACTIVE';
  const aiError = ai?.status === 'ERROR';

  return (
    <header className="relative border-b border-[#1d3a27] bg-[#040905]/95 px-4 py-3 lg:px-6">
      <div className="mx-auto flex max-w-[1920px] flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Left operator telemetry tag */}
        <div className="hidden xl:flex items-center gap-2.5 min-w-[240px]">
          <div className="flex h-9 w-9 items-center justify-center border border-[#244a31] bg-[#09150d] text-[#5eff9b]">
            <Shield className="h-5 w-5" />
          </div>
          <div className="font-mono-hud text-[11px] leading-tight">
            <div className="text-[#6ee7b7] tracking-wider">OPERATOR: {username.toUpperCase()}</div>
            <div className="text-[#4a7c5c]">TACTICAL SURVEILLANCE HUD</div>
          </div>
        </div>

        {/* Centered glowing neon green title matching reference */}
        <div className="text-center flex-1">
          <h1 className="nw-title-glow text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-[0.06em] uppercase leading-tight">
            NIGHTWATCH AI – NIGHT SECURITY SYSTEM
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm font-semibold tracking-[0.22em] text-[#52e68b]/90 uppercase">
            REAL-TIME UNAUTHORIZED PRESENCE DETECTION
          </p>
        </div>

        {/* Top-right status indicators & live date/time */}
        <div className="flex flex-wrap items-center justify-center xl:justify-end gap-2 font-mono-hud text-[11px]">
          <div
            className={`flex items-center gap-1.5 border px-2 py-1 ${
              systemOnline
                ? 'border-[#255c39] bg-[#091a10] text-[#5eff9b]'
                : 'border-red-800/70 bg-red-950/50 text-red-400'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>{systemOnline ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 border px-2 py-1 ${
              aiActive
                ? 'border-[#255c39] bg-[#091a10] text-[#5eff9b]'
                : aiError
                ? 'border-red-700 bg-red-950/60 text-red-400'
                : 'border-amber-700/70 bg-amber-950/40 text-amber-300'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>{aiActive ? 'AI ENGINE ACTIVE' : aiError ? 'AI ENGINE ERROR' : 'AI INITIALIZING'}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 border px-2 py-1 ${
              camConnected
                ? 'border-[#255c39] bg-[#091a10] text-[#5eff9b]'
                : 'border-red-800/70 bg-red-950/40 text-red-300'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            <span>{camConnected ? 'CAMERA CONNECTED' : 'CAMERA DISCONNECTED'}</span>
          </div>

          <button
            type="button"
            onClick={onToggleArmed}
            title="Toggle Armed Mode"
            className={`flex items-center gap-1.5 border px-2.5 py-1 font-semibold transition cursor-pointer ${
              armedMode
                ? 'border-[#facc15]/80 bg-[#facc15]/15 text-[#fde047] hover:bg-[#facc15]/25'
                : 'border-[#244a31] bg-[#0a140d] text-[#86efac] hover:border-[#4ade80]/50'
            }`}
          >
            {armedMode ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
            <span>{armedMode ? 'ARMED' : 'MONITOR'}</span>
          </button>

          <div className="border border-[#1f3b28] bg-[#07100a] px-2.5 py-1 text-[#a7f3d0] tabular-nums">
            {clock.toLocaleDateString('en-CA')} {clock.toLocaleTimeString('en-GB', { hour12: false })}
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="flex items-center gap-1 border border-[#244a31] bg-[#09140d] px-2 py-1 text-[#86efac] hover:border-red-500/60 hover:text-red-300 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
