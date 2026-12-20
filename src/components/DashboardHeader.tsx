import { useEffect, useState } from 'react';
import { LogOut, Shield, ShieldAlert, ShieldOff, Video, Cpu, Radio, Volume2, VolumeX } from 'lucide-react';
import type { AIEngineStatus, CameraStatus } from '../types';

interface DashboardHeaderProps {
  username: string;
  systemOnline: boolean;
  camera: CameraStatus | null;
  ai: AIEngineStatus | null;
  armedMode: boolean;
  soundEnabled: boolean;
  onToggleArmed: () => void;
  onToggleSound: () => void;
  onLogout: () => void;
}

export function DashboardHeader({
  username,
  systemOnline,
  camera,
  ai,
  armedMode,
  soundEnabled,
  onToggleArmed,
  onToggleSound,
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
    <header className="relative border-b border-[#1d3a27] bg-[#040905]/95 px-4 py-2.5 lg:px-5 shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
      <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-3">
        {/* Left tactical brand identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#2b5b3c] bg-[#091a0f] text-[#5eff9b] shadow-[inset_0_0_12px_rgba(94,255,155,0.12)]">
            <Shield className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <h1 className="nw-title-glow whitespace-nowrap text-sm sm:text-base font-extrabold tracking-[0.12em] uppercase">
              NIGHTWATCH AI – NIGHT SECURITY SYSTEM
            </h1>
            <div className="mt-0.5 flex items-center gap-2 font-mono-hud text-[10px] tracking-[0.15em] text-[#6ea883] uppercase">
              <span>REAL-TIME UNAUTHORIZED PRESENCE DETECTION</span>
              <span className="hidden sm:inline text-[#244a31]">·</span>
              <span className="hidden sm:inline text-[#9bd6af]">OP: {username.toUpperCase()}</span>
            </div>
          </div>
        </div>

        {/* Right status indicators & live date/time */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 font-mono-hud text-[11px]">
          <div
            className={`flex items-center gap-1.5 border px-2.5 py-1 ${
              systemOnline
                ? 'border-[#255c39] bg-[#091a10] text-[#5eff9b]'
                : 'border-red-800/70 bg-red-950/50 text-red-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                systemOnline ? 'bg-[#5eff9b] animate-pulse shadow-[0_0_6px_#5eff9b]' : 'bg-red-500'
              }`}
            />
            <Radio className="h-3.5 w-3.5" />
            <span>{systemOnline ? 'SYSTEM ONLINE' : 'SYSTEM OFFLINE'}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 border px-2.5 py-1 ${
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
            className={`flex items-center gap-1.5 border px-2.5 py-1 ${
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
            title="Toggle Armed vs Monitor Mode"
            className={`flex items-center gap-1.5 border px-2.5 py-1 font-bold transition cursor-pointer ${
              armedMode
                ? 'border-[#facc15]/85 bg-[#facc15]/15 text-[#fde047] hover:bg-[#facc15]/25 shadow-[0_0_12px_rgba(250,204,21,0.14)]'
                : 'border-[#244a31] bg-[#0a140d] text-[#86efac] hover:border-[#4ade80]/50'
            }`}
          >
            {armedMode ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
            <span>{armedMode ? 'ARMED' : 'MONITOR'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute alert chime' : 'Enable audible security alert chime'}
            className={`flex items-center gap-1 border px-2 py-1 transition cursor-pointer ${
              soundEnabled
                ? 'border-[#2b5b3c] bg-[#091a10] text-[#5eff9b] hover:border-[#4ade80]'
                : 'border-[#244a31] bg-[#08100a] text-[#6a9c7c] hover:text-[#a7f3d0]'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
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
