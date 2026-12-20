import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Crosshair, Eye, Film, Settings, Activity } from 'lucide-react';
import { CameraConnection } from '../components/CameraConnection';
import { DashboardHeader } from '../components/DashboardHeader';
import { EventModal } from '../components/EventModal';
import { LiveCameraFeed } from '../components/LiveCameraFeed';
import { NVRArchive } from '../components/NVRArchive';
import { SecurityEventPanel, type EventFilterType } from '../components/SecurityEventPanel';
import { SecuritySettings } from '../components/SecuritySettings';
import { StatisticsPanel } from '../components/StatisticsPanel';
import { SystemStatus } from '../components/SystemStatus';
import { ZoneEditor } from '../components/ZoneEditor';
import { useCameraStatus } from '../hooks/useCameraStatus';
import { useWebSocket } from '../hooks/useWebSocket';
import { api } from '../services/api';
import type { AppSettings, SecurityEvent, SecurityZone } from '../types';

type OperatorTab = 'camera' | 'zones' | 'nvr' | 'night_vision' | 'settings' | 'system';

interface DashboardPageProps {
  username: string;
  onLogout: () => void;
}

function playSecurityChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.06, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.15);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch {
    // ignore autoplay blocks
  }
}

export function DashboardPage({ username, onLogout }: DashboardPageProps) {
  const { connected: wsConnected, telemetry, latestEvent } = useWebSocket(true);
  const { cameraStatus, savedConfig, allowTestVideo, refresh: refreshCamera } = useCameraStatus(true);

  const [activeTab, setActiveTab] = useState<OperatorTab>('camera');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [zones, setZones] = useState<SecurityZone[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [eventFilter, setEventFilter] = useState<EventFilterType>('all');
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null);
  const [streamNonce, setStreamNonce] = useState(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState(false);
  const consoleRef = useRef<HTMLElement | null>(null);

  // Zone drawing state shared between ZoneEditor & LiveCameraFeed
  const [isDrawingZone, setIsDrawingZone] = useState(false);
  const [drawMode, setDrawMode] = useState<'polygon' | 'tripwire'>('polygon');
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);

  const loadSettings = useCallback(async () => {
    try {
      const s = await api.getSettings();
      setSettings(s);
    } catch {
      // ignore
    }
  }, []);

  const loadZones = useCallback(async () => {
    try {
      const res = await api.listZones();
      setZones(res.zones);
    } catch {
      // ignore
    }
  }, []);

  const loadEvents = useCallback(async (filter: EventFilterType) => {
    try {
      const res = await api.listEvents(filter, 60);
      setEvents(res.events);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadZones();
  }, [loadSettings, loadZones]);

  useEffect(() => {
    loadEvents(eventFilter);
  }, [eventFilter, loadEvents]);

  // Prepend real-time security events arriving over WebSocket
  useEffect(() => {
    if (!latestEvent) return;
    if (
      soundEnabled &&
      (latestEvent.event_type === 'zone_breach' || latestEvent.event_type === 'unauthorized_entry')
    ) {
      playSecurityChime();
    }
    const matchesFilter =
      eventFilter === 'all' ||
      (eventFilter === 'human_detected' && latestEvent.object_class === 'person') ||
      (eventFilter === 'animal_detected' && latestEvent.event_type === 'animal_detected') ||
      (eventFilter === 'unauthorized_entry' &&
        (latestEvent.event_type === 'unauthorized_entry' || latestEvent.event_type === 'zone_breach')) ||
      (eventFilter === 'zone_breach' && latestEvent.event_type === 'zone_breach');

    if (matchesFilter) {
      setEvents((prev) => {
        if (prev.some((e) => e.id === latestEvent.id)) return prev;
        return [latestEvent, ...prev].slice(0, 60);
      });
    }
  }, [latestEvent, eventFilter, soundEnabled]);

  const effectiveCamera = telemetry?.camera ?? cameraStatus;
  const effectiveAI = telemetry?.ai ?? null;
  const armedMode = telemetry?.armed_mode ?? settings?.system.armed_mode ?? true;
  const nightVision = telemetry?.night_vision ??
    settings?.night_vision ?? {
      enabled: true,
      gamma: 1.35,
      clahe_clip: 2.4,
      denoise_strength: 1,
      brightness: 8,
      contrast: 1.12,
      scanlines: true,
      vignette: true,
    };

  const handleToggleArmed = async () => {
    if (!settings) return;
    try {
      const next = await api.updateSettings({ system: { ...settings.system, armed_mode: !armedMode } });
      setSettings(next);
    } catch {
      // ignore
    }
  };

  const handleToggleNightVision = async () => {
    try {
      const next = await api.updateSettings({
        night_vision: { ...nightVision, enabled: !nightVision.enabled },
      });
      setSettings(next);
    } catch {
      // ignore
    }
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      await api.deleteEvent(id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
      setSelectedEvent(null);
    } catch {
      // ignore
    }
  };

  const handleClearAllEvents = async () => {
    try {
      await api.clearEvents();
      setEvents([]);
      setSelectedEvent(null);
    } catch {
      // ignore
    }
  };

  const handleOpenCameraConfig = () => {
    setActiveTab('camera');
    consoleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAddDraftPoint = (pt: [number, number]) => {
    if (drawMode === 'tripwire') {
      setDraftPoints((prev) => (prev.length >= 2 ? [prev[0], pt] : [...prev, pt]));
    } else {
      setDraftPoints((prev) => [...prev, pt]);
    }
  };

  const tabs: { id: OperatorTab; label: string; icon: React.ReactNode }[] = [
    { id: 'camera', label: 'CAMERA CONNECTION', icon: <Camera className="h-3.5 w-3.5" /> },
    { id: 'zones', label: 'SECURITY ZONES & TRIPWIRES', icon: <Crosshair className="h-3.5 w-3.5" /> },
    { id: 'nvr', label: '1-2 HR RECORDINGS', icon: <Film className="h-3.5 w-3.5" /> },
    { id: 'night_vision', label: 'NIGHT VISION OPTICS', icon: <Eye className="h-3.5 w-3.5" /> },
    { id: 'settings', label: 'AI, CALIBRATION & ALERTS', icon: <Settings className="h-3.5 w-3.5" /> },
    { id: 'system', label: 'SYSTEM DIAGNOSTICS', icon: <Activity className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <DashboardHeader
        username={username}
        systemOnline={telemetry?.system_online ?? wsConnected}
        camera={effectiveCamera}
        ai={effectiveAI}
        armedMode={armedMode}
        soundEnabled={soundEnabled}
        onToggleArmed={handleToggleArmed}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        onLogout={onLogout}
      />

      <main className="mx-auto flex w-full max-w-[1920px] flex-1 flex-col gap-3 p-3 lg:p-4">
        {/* Top Surveillance HUD Grid: Live Feed (Left/Center) + Perimeter Security HUD Sidebar (Right) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
          <div className="xl:col-span-9 flex flex-col">
            <LiveCameraFeed
              camera={effectiveCamera}
              ai={effectiveAI}
              inferenceFps={telemetry?.inference_fps ?? 0}
              detections={telemetry?.detections ?? []}
              zones={zones}
              nightVision={nightVision}
              armedMode={armedMode}
              streamNonce={streamNonce}
              isDrawingZone={isDrawingZone}
              drawMode={drawMode}
              draftPoints={draftPoints}
              onAddDraftPoint={handleAddDraftPoint}
              onToggleNightVision={handleToggleNightVision}
              onOpenCameraConfig={handleOpenCameraConfig}
            />
          </div>

          <div className="xl:col-span-3">
            <SecurityEventPanel
              events={events}
              filter={eventFilter}
              onFilterChange={setEventFilter}
              onSelectEvent={setSelectedEvent}
              onClearAll={handleClearAllEvents}
            />
          </div>
        </div>

        {/* Bottom Live Telemetry Bar */}
        <StatisticsPanel
          tracker={telemetry?.tracker ?? null}
          stats={telemetry?.stats ?? null}
          camera={effectiveCamera}
          ai={effectiveAI}
          inferenceFps={telemetry?.inference_fps ?? 0}
        />

        {/* Operator Console Tabs */}
        <section ref={consoleRef} className="nw-panel">
          <div className="flex flex-wrap border-b border-[#1f3b28] bg-[#060f09]">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 border-r border-[#1a3322] px-4 py-2.5 font-mono-hud text-xs font-bold tracking-wider transition cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#0d2114] text-[#5eff9b] border-b-2 border-b-[#5eff9b]'
                    : 'text-[#6ea883] hover:bg-[#09180e] hover:text-[#a7f3d0]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="p-4">
            {activeTab === 'camera' && (
              <CameraConnection
                camera={effectiveCamera}
                savedConfig={savedConfig}
                allowTestVideo={allowTestVideo}
                onCameraConnected={() => {
                  refreshCamera();
                  setStreamNonce(Date.now());
                }}
                onCameraDisconnected={() => {
                  refreshCamera();
                }}
              />
            )}

            {activeTab === 'zones' && (
              <ZoneEditor
                zones={zones}
                isDrawing={isDrawingZone}
                drawMode={drawMode}
                draftPoints={draftPoints}
                onStartDrawing={(mode) => {
                  setDrawMode(mode);
                  setDraftPoints([]);
                  setIsDrawingZone(true);
                }}
                onCancelDrawing={() => {
                  setIsDrawingZone(false);
                  setDraftPoints([]);
                }}
                onUndoPoint={() => setDraftPoints((prev) => prev.slice(0, -1))}
                onZonesChanged={loadZones}
              />
            )}

            {activeTab === 'nvr' && <NVRArchive />}

            {activeTab === 'night_vision' && settings && (
              <SecuritySettings
                settings={settings}
                section="night_vision"
                onSettingsUpdated={setSettings}
              />
            )}

            {activeTab === 'settings' && settings && (
              <SecuritySettings
                settings={settings}
                section="ai_calibration_alerts"
                onSettingsUpdated={setSettings}
              />
            )}

            {activeTab === 'system' && (
              <SystemStatus
                wsConnected={wsConnected}
                camera={effectiveCamera}
                ai={effectiveAI}
                onReloadAI={async () => {
                  await api.reloadAI();
                }}
              />
            )}
          </div>
        </section>
      </main>

      <EventModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onDelete={handleDeleteEvent}
      />
    </div>
  );
}
