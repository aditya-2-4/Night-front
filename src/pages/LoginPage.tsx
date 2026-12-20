import { useCallback, useEffect, useState } from 'react';
import { Lock, Server, Shield, Terminal } from 'lucide-react';
import { api, getApiBaseUrl, getCustomServerUrl, getStreamBaseUrl, setCustomServerUrl } from '../services/api';

interface LoginPageProps {
  onLoginSuccess: (username: string) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [backendState, setBackendState] = useState<'checking' | 'online' | 'waking'>('checking');
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverInput, setServerInput] = useState(() => getCustomServerUrl());
  const [activeTarget, setActiveTarget] = useState(() => getStreamBaseUrl() || 'LOCAL PROXY');

  const checkHealthLoop = useCallback(() => {
    let active = true;
    let timerId: number | undefined;

    const ping = async () => {
      setBackendState((prev) => (prev === 'online' ? 'checking' : prev));
      const base = getApiBaseUrl();
      const slowTimer = window.setTimeout(() => {
        if (active) setBackendState((prev) => (prev === 'online' ? 'online' : 'waking'));
      }, 2500);

      try {
        const headers: Record<string, string> = {};
        if (base.includes('ngrok')) headers['ngrok-skip-browser-warning'] = 'true';
        const r = await fetch(`${base}/api/health`, { headers });
        if (active) {
          if (r.ok) {
            setBackendState('online');
            window.clearTimeout(slowTimer);
            return;
          }
          setBackendState('waking');
        }
      } catch {
        if (active) setBackendState('waking');
      } finally {
        window.clearTimeout(slowTimer);
      }

      if (active) {
        timerId = window.setTimeout(ping, 3500);
      }
    };

    ping();
    return () => {
      active = false;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  useEffect(() => checkHealthLoop(), [checkHealthLoop, activeTarget]);

  const applyServerTarget = (nextUrl: string | null) => {
    setCustomServerUrl(nextUrl);
    setServerInput(getCustomServerUrl());
    setActiveTarget(getStreamBaseUrl() || 'LOCAL PROXY');
    setBackendState('checking');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.login(username, password);
      onLoginSuccess(res.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="nw-grid-bg flex min-h-screen flex-col items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="nw-panel relative w-full max-w-md p-6 sm:p-7">
        <div className="pointer-events-none absolute left-2 top-2 h-4 w-4 border-l-2 border-t-2 border-[#5eff9b]/70" />
        <div className="pointer-events-none absolute right-2 top-2 h-4 w-4 border-r-2 border-t-2 border-[#5eff9b]/70" />
        <div className="pointer-events-none absolute bottom-2 left-2 h-4 w-4 border-b-2 border-l-2 border-[#5eff9b]/70" />
        <div className="pointer-events-none absolute bottom-2 right-2 h-4 w-4 border-b-2 border-r-2 border-[#5eff9b]/70" />

        <div className="flex items-center gap-3 border-b border-[#1f3b28] pb-4">
          <div className="flex h-10 w-10 items-center justify-center border border-[#2b5b3c] bg-[#0a1d11] text-[#5eff9b]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="nw-title-glow text-base font-bold tracking-[0.12em] uppercase">
              NIGHTWATCH AI
            </div>
            <div className="font-mono-hud text-[11px] tracking-wider text-[#6ea883]">
              PERIMETER SURVEILLANCE CONSOLE
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-4 font-mono-hud text-xs">
          <div>
            <label className="block text-[#74b58b] mb-1.5">OPERATOR USERNAME</label>
            <div className="relative">
              <Terminal className="absolute left-3 top-2.5 h-4 w-4 text-[#4a855e]" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
                className="w-full border border-[#244a31] bg-[#040a06] pl-9 pr-3 py-2 text-sm text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#74b58b] mb-1.5">ACCESS PASSPHRASE</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#4a855e]" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter operator password"
                className="w-full border border-[#244a31] bg-[#040a06] pl-9 pr-3 py-2 text-sm text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 border border-red-700/80 bg-red-950/60 px-3 py-2 font-mono-hud text-xs text-red-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full border border-[#4ade80] bg-[#14532d] py-2.5 font-mono-hud text-xs font-bold tracking-widest text-[#ecfdf5] hover:bg-[#166534] disabled:opacity-50 transition cursor-pointer"
        >
          {loading ? 'VERIFYING CREDENTIALS...' : 'AUTHENTICATE & ENTER HUD'}
        </button>

        <div className="mt-4 border-t border-[#193021] pt-3 font-mono-hud text-[10px] text-[#588b6b]">
          <div className="flex items-center justify-between gap-2">
            <span>
              API:{' '}
              <span className={backendState === 'online' ? 'text-[#5eff9b]' : 'text-[#facc15]'}>
                {backendState === 'online'
                  ? 'BACKEND ONLINE'
                  : backendState === 'waking'
                  ? 'WAKING SERVER...'
                  : 'CONNECTING...'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowServerConfig((v) => !v)}
              className="flex items-center gap-1 text-[#86efac] hover:text-[#5eff9b] underline cursor-pointer"
            >
              <Server className="h-3 w-3" />
              <span className="truncate max-w-[165px]">{activeTarget}</span>
            </button>
          </div>

          {showServerConfig && (
            <div className="mt-3 space-y-2 border border-[#1f3b28] bg-[#040a06] p-2.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyServerTarget(null)}
                  className="border border-[#244a31] bg-[#09180f] px-2 py-1 text-[10px] text-[#a7f3d0] hover:border-[#4ade80] cursor-pointer"
                >
                  Default Cloud (Render)
                </button>
                <button
                  type="button"
                  onClick={() => applyServerTarget('http://127.0.0.1:8000')}
                  className="border border-[#244a31] bg-[#09180f] px-2 py-1 text-[10px] text-[#5eff9b] hover:border-[#4ade80] cursor-pointer"
                >
                  Local PC (127.0.0.1:8000)
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={serverInput}
                  onChange={(e) => setServerInput(e.target.value)}
                  placeholder="https://your-tunnel.ngrok-free.app"
                  className="min-w-0 flex-1 border border-[#244a31] bg-[#030704] px-2 py-1 text-[11px] text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => applyServerTarget(serverInput || null)}
                  className="border border-[#4ade80] bg-[#14532d] px-2.5 py-1 text-[10px] font-bold text-[#ecfdf5] hover:bg-[#166534] cursor-pointer"
                >
                  APPLY
                </button>
              </div>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
