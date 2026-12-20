import { useEffect, useState } from 'react';
import { CheckCircle2, Plug, PlugZap, Radar, TestTube2, Unplug, AlertTriangle } from 'lucide-react';
import { api, getStreamBaseUrl } from '../services/api';
import type { CameraStatus, SavedCameraConfig } from '../types';

function isPrivateOrLocalTarget(rawHostOrUrl: string): boolean {
  const s = (rawHostOrUrl || '').trim().toLowerCase();
  if (!s) return false;
  const host = s.replace(/^[a-z]+:\/\//, '').split('/')[0].split(':')[0];
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.local')) return true;
  if (/^(10\.|127\.|192\.168\.|192\.0\.0\.)/.test(host)) return true;
  const m172 = host.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

interface CameraConnectionProps {
  camera: CameraStatus | null;
  savedConfig: SavedCameraConfig | null;
  allowTestVideo: boolean;
  onCameraConnected: () => void;
  onCameraDisconnected: () => void;
}

export function CameraConnection({
  camera,
  savedConfig,
  allowTestVideo,
  onCameraConnected,
  onCameraDisconnected,
}: CameraConnectionProps) {
  const [cameraName, setCameraName] = useState('');
  const [protocol, setProtocol] = useState('auto');
  const [ip, setIp] = useState('');
  const [port, setPort] = useState('');
  const [streamPath, setStreamPath] = useState('');
  const [fullUrl, setFullUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [busy, setBusy] = useState<'connect' | 'test' | 'detect' | 'disconnect' | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (savedConfig) {
      setCameraName(savedConfig.name || 'Perimeter Cam 01');
      setProtocol(savedConfig.protocol || 'auto');
      setIp(savedConfig.ip || '');
      if (savedConfig.port) setPort(String(savedConfig.port));
      if (savedConfig.stream_path) setStreamPath(savedConfig.stream_path);
    }
  }, [savedConfig]);

  const handleProtocolChange = (nextProto: string) => {
    setProtocol(nextProto);
    if (nextProto === 'auto') {
      setPort('');
      setStreamPath('');
    } else if (nextProto === 'rtsp') {
      setPort('554');
      if (!streamPath || streamPath === '/stream' || streamPath === '/video') setStreamPath('/stream1');
    } else if (nextProto === 'esp32_cam') {
      setPort('81');
      setStreamPath('/stream');
    } else if (nextProto === 'http_mjpeg') {
      setPort('8080');
      setStreamPath('/video');
    }
  };

  const buildPayload = () => ({
    camera_name: cameraName.trim() || 'Perimeter Cam 01',
    protocol,
    full_url: fullUrl.trim(),
    ip: ip.trim(),
    port: port ? Number(port) : null,
    stream_path: streamPath.trim(),
    username: username.trim(),
    password,
  });

  const handleAutoDetect = async () => {
    setBusy('detect');
    setFeedback(null);
    try {
      const res = await api.autoDetectCamera(buildPayload());
      if (res.success) {
        if (res.protocol) setProtocol(res.protocol);
        if (res.port) setPort(String(res.port));
        if (res.stream_path) setStreamPath(res.stream_path);
      }
      setFeedback({
        ok: res.success,
        text: res.success
          ? `${res.message} · Latency ${res.latency_ms ?? 0}ms`
          : `[${res.error_code || 'ERROR'}] ${res.message}`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Auto-detect failed' });
    } finally {
      setBusy(null);
    }
  };

  const handleTest = async () => {
    setBusy('test');
    setFeedback(null);
    try {
      const res = await api.testCamera(buildPayload());
      setFeedback({
        ok: res.success,
        text: res.success
          ? `${res.message} · Latency ${res.latency_ms ?? 0}ms`
          : `[${res.error_code || 'ERROR'}] ${res.message}`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Test failed' });
    } finally {
      setBusy(null);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('connect');
    setFeedback(null);
    try {
      const res = await api.connectCamera(buildPayload());
      setFeedback({
        ok: res.success,
        text: res.success
          ? `Connected: ${res.camera.camera_name} (${res.camera.resolution})`
          : `[${res.error_code || 'ERROR'}] ${res.message}`,
      });
      setPassword('');
      onCameraConnected();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Connection failed' });
    } finally {
      setBusy(null);
    }
  };

  const handleDisconnect = async () => {
    setBusy('disconnect');
    setFeedback(null);
    try {
      await api.disconnectCamera();
      setFeedback({ ok: true, text: 'Camera disconnected (CAMERA OFFLINE).' });
      onCameraDisconnected();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Disconnect failed' });
    } finally {
      setBusy(null);
    }
  };

  const isConnected = camera?.status === 'CONNECTED';
  const currentBackendUrl = getStreamBaseUrl();
  const isRemoteCloudBackend =
    Boolean(currentBackendUrl) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(currentBackendUrl);
  const targetLooksPrivate =
    protocol !== 'webcam' &&
    protocol !== 'test_video' &&
    (isPrivateOrLocalTarget(fullUrl) || isPrivateOrLocalTarget(ip));

  const applyPreset = (presetProto: string, presetPort: string, presetPath: string, presetIp?: string) => {
    setProtocol(presetProto);
    setPort(presetPort);
    setStreamPath(presetPath);
    setFullUrl('');
    if (presetIp !== undefined) setIp(presetIp);
  };

  return (
    <form onSubmit={handleConnect} className="space-y-4">
      {/* 1-click quick hardware presets */}
      <div className="flex flex-wrap items-center gap-2 border border-[#1a3322] bg-[#060f09] px-3 py-2 font-mono-hud text-[10px]">
        <span className="font-bold text-[#69a67f] mr-1">QUICK PRESETS:</span>
        <button
          type="button"
          onClick={() => applyPreset('http_mjpeg', '8080', '/videofeed')}
          className="border border-[#244a31] bg-[#09180f] px-2 py-0.5 text-[#a7f3d0] hover:border-[#4ade80] transition cursor-pointer"
        >
          Android IP Webcam (:8080/videofeed)
        </button>
        <button
          type="button"
          onClick={() => applyPreset('rtsp', '554', '/stream1')}
          className="border border-[#244a31] bg-[#09180f] px-2 py-0.5 text-[#a7f3d0] hover:border-[#4ade80] transition cursor-pointer"
        >
          RTSP IP Cam / NVR (:554/stream1)
        </button>
        <button
          type="button"
          onClick={() => applyPreset('esp32_cam', '81', '/stream')}
          className="border border-[#244a31] bg-[#09180f] px-2 py-0.5 text-[#a7f3d0] hover:border-[#4ade80] transition cursor-pointer"
        >
          ESP32-CAM (:81/stream)
        </button>
        <button
          type="button"
          onClick={() => applyPreset('webcam', '', '', '0')}
          className="border border-[#244a31] bg-[#09180f] px-2 py-0.5 text-[#a7f3d0] hover:border-[#4ade80] transition cursor-pointer"
        >
          Local USB Webcam (0)
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">CAMERA NAME</label>
          <input
            type="text"
            value={cameraName}
            onChange={(e) => setCameraName(e.target.value)}
            placeholder="Main Gate Cam"
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">PROTOCOL</label>
          <select
            value={protocol}
            onChange={(e) => handleProtocolChange(e.target.value)}
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
          >
            <option value="auto">Auto-Detect (Any IP Camera)</option>
            <option value="rtsp">RTSP (IP Camera / NVR)</option>
            <option value="http_mjpeg">HTTP MJPEG</option>
            <option value="esp32_cam">ESP32-CAM HTTP</option>
            <option value="webcam">Local USB / Built-in Webcam</option>
            {allowTestVideo && (
              <option value="test_video">Local Video File (Test Input Only)</option>
            )}
          </select>
        </div>

        <div>
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">
            {protocol === 'test_video'
              ? 'TEST FILE PATH (SERVER)'
              : protocol === 'webcam'
              ? 'CAMERA INDEX (0 = DEFAULT)'
              : 'IP ADDRESS / HOST'}
          </label>
          <input
            type="text"
            value={ip}
            onChange={(e) => setIp(e.target.value)}
            disabled={protocol === 'test_video'}
            placeholder={protocol === 'webcam' ? '0' : '192.168.1.10'}
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#ecfdf5] disabled:opacity-40 focus:border-[#4ade80] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">PORT</label>
            <input
              type="number"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              disabled={protocol === 'test_video'}
              placeholder={protocol === 'auto' ? 'auto' : '554'}
              className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#ecfdf5] disabled:opacity-40 focus:border-[#4ade80] focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">STREAM PATH</label>
            <input
              type="text"
              value={streamPath}
              onChange={(e) => setStreamPath(e.target.value)}
              disabled={protocol === 'test_video'}
              placeholder={protocol === 'auto' ? 'auto' : '/stream1'}
              className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#ecfdf5] disabled:opacity-40 focus:border-[#4ade80] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
        <div className="lg:col-span-2">
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">
            {protocol === 'test_video'
              ? 'LOCAL VIDEO FILE PATH (EXPLICIT TEST INPUT ONLY)'
              : 'FULL STREAM URL (OPTIONAL — OVERRIDES IP/PORT/PATH)'}
          </label>
          <input
            type="text"
            value={fullUrl}
            onChange={(e) => setFullUrl(e.target.value)}
            placeholder={
              protocol === 'test_video'
                ? 'C:\\Videos\\perimeter_test.mp4'
                : 'rtsp://user:pass@192.168.1.10:554/stream1 or http://192.168.1.20:81/stream'
            }
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 font-mono-hud text-xs text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">USERNAME</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="off"
            placeholder={savedConfig?.has_credentials ? '(saved on backend)' : 'camera user'}
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-mono-hud text-[11px] text-[#74b58b] mb-1">PASSWORD</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder={savedConfig?.has_credentials ? '•••••••• (encrypted)' : 'camera password'}
            className="w-full border border-[#244a31] bg-[#040a06] px-2.5 py-1.5 text-sm text-[#ecfdf5] focus:border-[#4ade80] focus:outline-none"
          />
        </div>
      </div>

      {/* Examples & Security note */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#1a3322] bg-[#060e09] px-3 py-2 font-mono-hud text-[11px] text-[#6aa680]">
        <div>
          EXAMPLES: <span className="text-[#a7f3d0]">rtsp://user:pass@192.168.1.10:554/stream1</span> ·{' '}
          <span className="text-[#a7f3d0]">http://192.168.1.20:81/stream</span> ·{' '}
          <span className="text-[#a7f3d0]">http://192.168.1.30:8080/video</span>
        </div>
        <div className="text-[#4e8562]">Credentials encrypted at rest · Never returned to browser</div>
      </div>

      {isRemoteCloudBackend && targetLooksPrivate && (
        <div className="flex items-start gap-2.5 border border-[#facc15]/60 bg-[#171406] px-3 py-2.5 font-mono-hud text-[11px] text-[#fef08a]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#facc15]" />
          <div className="space-y-1">
            <div className="font-bold">
              CLOUD SERVER CANNOT REACH PRIVATE LAN / HOTSPOT IP DIRECTLY
            </div>
            <div className="text-[#fde68a]/90 leading-relaxed">
              This dashboard is currently connected to the remote backend (<span className="underline">{currentBackendUrl}</span>), which cannot reach private LAN/hotspot IPs like <span className="font-bold">192.0.0.4</span> directly.
              To use your local camera from here: log out and select <span className="font-bold text-[#5eff9b]">Local PC (127.0.0.1:8000)</span> on the server selector, open <span className="font-bold text-[#5eff9b]">http://127.0.0.1:5173</span>, OR tunnel your camera (<span className="text-[#a7f3d0]">ngrok http 192.0.0.4:8080</span>) and paste the <span className="font-bold">https://.../videofeed</span> URL in <span className="font-bold">FULL STREAM URL</span>.
            </div>
          </div>
        </div>
      )}

      {/* Actions & Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={busy !== null}
            className="flex items-center gap-1.5 border border-[#4ade80] bg-[#14532d] px-4 py-2 font-mono-hud text-xs font-bold text-[#ecfdf5] hover:bg-[#166534] disabled:opacity-50 transition cursor-pointer"
          >
            {isConnected ? <PlugZap className="h-4 w-4" /> : <Plug className="h-4 w-4" />}
            {busy === 'connect' ? 'CONNECTING...' : 'CONNECT'}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={handleDisconnect}
            className="flex items-center gap-1.5 border border-red-800/80 bg-red-950/60 px-4 py-2 font-mono-hud text-xs font-bold text-red-200 hover:bg-red-900/60 disabled:opacity-50 transition cursor-pointer"
          >
            <Unplug className="h-4 w-4" />
            DISCONNECT
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={handleTest}
            className="flex items-center gap-1.5 border border-[#facc15]/60 bg-[#facc15]/10 px-4 py-2 font-mono-hud text-xs font-bold text-[#fde047] hover:bg-[#facc15]/20 disabled:opacity-50 transition cursor-pointer"
          >
            <TestTube2 className="h-4 w-4" />
            {busy === 'test' ? 'TESTING...' : 'TEST CONNECTION'}
          </button>

          {protocol !== 'test_video' && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleAutoDetect}
              className="flex items-center gap-1.5 border border-[#5eff9b]/60 bg-[#0b2615] px-4 py-2 font-mono-hud text-xs font-bold text-[#5eff9b] hover:bg-[#123d22] disabled:opacity-50 transition cursor-pointer"
            >
              <Radar className="h-4 w-4" />
              {busy === 'detect' ? 'SCANNING IP...' : 'AUTO-DETECT STREAM'}
            </button>
          )}
        </div>

        {/* Live connection summary */}
        <div className="font-mono-hud text-xs text-[#9bd6af]">
          STATUS: <span className="font-bold text-[#ecfdf5]">{camera?.status || 'OFFLINE'}</span>
          {camera?.masked_url ? ` · ${camera.masked_url}` : ''}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 border px-3 py-2 font-mono-hud text-xs ${
            feedback.ok
              ? 'border-[#2b5b3c] bg-[#0a1d11] text-[#86efac]'
              : 'border-red-700/80 bg-red-950/60 text-red-300'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}
    </form>
  );
}
