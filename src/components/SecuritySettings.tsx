import { useEffect, useState } from 'react';
import { Bell, Cpu, Eye, Info, Ruler, Save } from 'lucide-react';
import { api } from '../services/api';
import type { AppSettings } from '../types';

interface SecuritySettingsProps {
  settings: AppSettings;
  section: 'night_vision' | 'ai_calibration_alerts';
  onSettingsUpdated: (next: AppSettings) => void;
}

export function SecuritySettings({ settings, section, onSettingsUpdated }: SecuritySettingsProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  // Ephemeral secret inputs (never prefilled from backend)
  const [sirenAuth, setSirenAuth] = useState('');
  const [twilioToken, setTwilioToken] = useState('');
  const [telegramToken, setTelegramToken] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const savePatch = async (patch: Record<string, unknown>, label = 'Settings saved') => {
    setSaving(true);
    setMsg('');
    try {
      const next = await api.updateSettings(patch);
      onSettingsUpdated(next);
      setMsg(label);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (section === 'night_vision') {
    const nv = draft.night_vision;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#1f3b28] bg-[#07110b] p-3">
          <div className="flex items-center gap-3">
            <Eye className="h-5 w-5 text-[#5eff9b]" />
            <div>
              <div className="font-mono-hud text-xs font-bold text-[#ecfdf5]">DISPLAY MODE</div>
              <div className="text-xs text-[#74b58b]">
                Night vision enhancement is applied for DISPLAY ONLY; AI runs on original frames by default.
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => savePatch({ night_vision: { ...nv, enabled: false } }, 'Switched to Original View')}
              className={`border px-3 py-1.5 font-mono-hud text-xs font-bold cursor-pointer ${
                !nv.enabled
                  ? 'border-[#facc15] bg-[#facc15] text-[#060a06]'
                  : 'border-[#244a31] bg-[#060f09] text-[#a7f3d0]'
              }`}
            >
              ORIGINAL VIEW
            </button>
            <button
              type="button"
              onClick={() => savePatch({ night_vision: { ...nv, enabled: true } }, 'Enhanced Night Vision active')}
              className={`border px-3 py-1.5 font-mono-hud text-xs font-bold cursor-pointer ${
                nv.enabled
                  ? 'border-[#4ade80] bg-[#14532d] text-[#ecfdf5]'
                  : 'border-[#244a31] bg-[#060f09] text-[#a7f3d0]'
              }`}
            >
              ENHANCED NIGHT VISION
            </button>
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border border-[#1f3b28] bg-[#07110b] p-4 font-mono-hud text-xs">
          <div>
            <div className="flex justify-between text-[#86efac]">
              <span>GAMMA / LOW-LIGHT BOOST</span>
              <span>{nv.gamma.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.6"
              step="0.05"
              value={nv.gamma}
              onChange={(e) => setDraft({ ...draft, night_vision: { ...nv, gamma: Number(e.target.value) } })}
              className="mt-2 w-full accent-[#4ade80]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#86efac]">
              <span>CLAHE CONTRAST CLIP</span>
              <span>{nv.clahe_clip.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="6.0"
              step="0.1"
              value={nv.clahe_clip}
              onChange={(e) => setDraft({ ...draft, night_vision: { ...nv, clahe_clip: Number(e.target.value) } })}
              className="mt-2 w-full accent-[#4ade80]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#86efac]">
              <span>BRIGHTNESS OFFSET</span>
              <span>{nv.brightness}</span>
            </div>
            <input
              type="range"
              min="-40"
              max="60"
              step="1"
              value={nv.brightness}
              onChange={(e) => setDraft({ ...draft, night_vision: { ...nv, brightness: Number(e.target.value) } })}
              className="mt-2 w-full accent-[#4ade80]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#86efac]">
              <span>CONTRAST GAIN</span>
              <span>{nv.contrast.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.6"
              max="2.0"
              step="0.02"
              value={nv.contrast}
              onChange={(e) => setDraft({ ...draft, night_vision: { ...nv, contrast: Number(e.target.value) } })}
              className="mt-2 w-full accent-[#4ade80]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[#86efac]">
              <span>DENOISE LEVEL</span>
              <span>{nv.denoise_strength}</span>
            </div>
            <input
              type="range"
              min="0"
              max="3"
              step="1"
              value={nv.denoise_strength}
              onChange={(e) =>
                setDraft({ ...draft, night_vision: { ...nv, denoise_strength: Number(e.target.value) } })
              }
              className="mt-2 w-full accent-[#4ade80]"
            />
          </div>

          <div className="flex items-center gap-4 pt-2">
            <label className="flex items-center gap-2 text-[#a7f3d0] cursor-pointer">
              <input
                type="checkbox"
                checked={nv.scanlines}
                onChange={(e) => setDraft({ ...draft, night_vision: { ...nv, scanlines: e.target.checked } })}
                className="accent-[#4ade80]"
              />
              SCANLINES
            </label>
            <label className="flex items-center gap-2 text-[#a7f3d0] cursor-pointer">
              <input
                type="checkbox"
                checked={nv.vignette}
                onChange={(e) => setDraft({ ...draft, night_vision: { ...nv, vignette: e.target.checked } })}
                className="accent-[#4ade80]"
              />
              VIGNETTE
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 border border-[#1f3b28] bg-[#06100a] px-3 py-2 text-xs text-[#86efac] max-w-2xl">
            <Info className="h-4 w-4 shrink-0 text-[#facc15] mt-0.5" />
            <span>
              <strong>Honest hardware note:</strong> Software filters enhance contrast and low-light visibility on the
              actual camera stream, but cannot create true infrared vision. Best night results require an IR-capable
              camera with active IR LEDs.
            </span>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => savePatch({ night_vision: nv }, 'Night vision settings applied')}
            className="flex items-center gap-1.5 border border-[#4ade80] bg-[#14532d] px-4 py-2 font-mono-hud text-xs font-bold text-[#ecfdf5] cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'SAVING...' : 'APPLY NIGHT VISION'}
          </button>
        </div>

        {msg && <div className="font-mono-hud text-xs text-[#5eff9b]">{msg}</div>}
      </div>
    );
  }

  // AI, Calibration & Notifications section
  const ai = draft.ai;
  const sys = draft.system;
  const nvr = draft.nvr ?? { enabled: true, retention_minutes: 120, segment_minutes: 5, event_clip_seconds: 20 };
  const cal = draft.calibration;
  const notif = draft.notifications;

  const handleSaveAllSettings = async () => {
    const patch: Record<string, unknown> = {
      ai,
      system: sys,
      nvr,
      calibration: cal,
      notifications: {
        siren_http: {
          enabled: notif.siren_http.enabled,
          url: notif.siren_http.url,
          method: notif.siren_http.method,
          payload_json: notif.siren_http.payload_json,
          ...(sirenAuth ? { auth_header: sirenAuth } : {}),
        },
        siren_gpio: notif.siren_gpio,
        twilio_sms: {
          enabled: notif.twilio_sms.enabled,
          account_sid: notif.twilio_sms.account_sid,
          from_number: notif.twilio_sms.from_number,
          to_number: notif.twilio_sms.to_number,
          ...(twilioToken ? { auth_token: twilioToken } : {}),
        },
        telegram: {
          enabled: notif.telegram.enabled,
          chat_id: notif.telegram.chat_id,
          ...(telegramToken ? { bot_token: telegramToken } : {}),
        },
        webhook: {
          enabled: notif.webhook.enabled,
          url: notif.webhook.url,
          ...(webhookSecret ? { secret: webhookSecret } : {}),
        },
      },
    };
    await savePatch(patch, 'AI, calibration, and alert configuration saved.');
    setSirenAuth('');
    setTwilioToken('');
    setTelegramToken('');
    setWebhookSecret('');
  };

  const handleTestChannel = async (channel: string) => {
    setMsg(`Testing ${channel}...`);
    try {
      const res = await api.testNotification(channel);
      setMsg(`${channel}: ${res.success ? 'SUCCESS' : 'FAILED'} — ${res.message}`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Test failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* AI & Tracking Controls */}
      <div className="border border-[#1f3b28] bg-[#07110b] p-4 space-y-3">
        <div className="flex items-center gap-2 font-mono-hud text-xs font-bold text-[#5eff9b]">
          <Cpu className="h-4 w-4" />
          <span>AI DETECTION &amp; BYTETRACK PARAMETERS</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 font-mono-hud text-xs">
          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">YOLO MODEL</label>
            <select
              value={ai.model_name}
              onChange={(e) => setDraft({ ...draft, ai: { ...ai, model_name: e.target.value } })}
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
            >
              <option value="yolo11n.pt">yolo11n.pt (Fastest)</option>
              <option value="yolo11s.pt">yolo11s.pt (Balanced)</option>
              <option value="yolo11m.pt">yolo11m.pt (High Accuracy)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">CONFIDENCE ({ai.confidence_threshold})</label>
            <input
              type="range"
              min="0.15"
              max="0.90"
              step="0.05"
              value={ai.confidence_threshold}
              onChange={(e) =>
                setDraft({ ...draft, ai: { ...ai, confidence_threshold: Number(e.target.value) } })
              }
              className="mt-2 w-full accent-[#4ade80]"
            />
          </div>

          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">NMS IOU ({ai.iou_threshold})</label>
            <input
              type="range"
              min="0.20"
              max="0.85"
              step="0.05"
              value={ai.iou_threshold}
              onChange={(e) => setDraft({ ...draft, ai: { ...ai, iou_threshold: Number(e.target.value) } })}
              className="mt-2 w-full accent-[#4ade80]"
            />
          </div>

          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">INFERENCE SIZE</label>
            <select
              value={ai.imgsz}
              onChange={(e) => setDraft({ ...draft, ai: { ...ai, imgsz: Number(e.target.value) } })}
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
            >
              <option value={320}>320px (Ultra Fast)</option>
              <option value={416}>416px (Fast)</option>
              <option value={512}>512px</option>
              <option value={640}>640px (Default)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">ALERT COOLDOWN (SEC)</label>
            <input
              type="number"
              min="2"
              max="300"
              value={sys.alert_cooldown_seconds}
              onChange={(e) =>
                setDraft({ ...draft, system: { ...sys, alert_cooldown_seconds: Number(e.target.value) } })
              }
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-1 font-mono-hud text-xs text-[#a7f3d0]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={sys.armed_mode}
              onChange={(e) => setDraft({ ...draft, system: { ...sys, armed_mode: e.target.checked } })}
              className="accent-[#facc15]"
            />
            ARMED MODE (all detected people flagged Unauthorized)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={sys.save_event_clips}
              onChange={(e) => setDraft({ ...draft, system: { ...sys, save_event_clips: e.target.checked } })}
              className="accent-[#4ade80]"
            />
            SAVE SHORT EVENT CLIPS
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={ai.run_on_enhanced}
              onChange={(e) => setDraft({ ...draft, ai: { ...ai, run_on_enhanced: e.target.checked } })}
              className="accent-[#4ade80]"
            />
            RUN AI ON ENHANCED NIGHT VISION FRAME
          </label>
        </div>

        {/* Continuous 1-2 Hr NVR & Event Clip Duration Controls */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[#183021] pt-3 font-mono-hud text-xs">
          <label className="flex items-center gap-2 text-[#5eff9b] cursor-pointer">
            <input
              type="checkbox"
              checked={nvr.enabled}
              onChange={(e) => setDraft({ ...draft, nvr: { ...nvr, enabled: e.target.checked } })}
              className="accent-[#4ade80]"
            />
            CONTINUOUS 1–2 HR NVR RECORDING
          </label>

          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">NVR ROLLING RETENTION</label>
            <select
              value={nvr.retention_minutes}
              onChange={(e) => setDraft({ ...draft, nvr: { ...nvr, retention_minutes: Number(e.target.value) } })}
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            >
              <option value={30}>30 Minutes</option>
              <option value={60}>1 Hour</option>
              <option value={120}>2 Hours (Recommended)</option>
              <option value={240}>4 Hours</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">EVENT CLIP DURATION</label>
            <select
              value={nvr.event_clip_seconds}
              onChange={(e) => setDraft({ ...draft, nvr: { ...nvr, event_clip_seconds: Number(e.target.value) } })}
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            >
              <option value={10}>10 Seconds</option>
              <option value={20}>20 Seconds</option>
              <option value={30}>30 Seconds</option>
              <option value={60}>60 Seconds</option>
            </select>
          </div>
        </div>
      </div>

      {/* Optional Distance Calibration */}
      <div className="border border-[#1f3b28] bg-[#07110b] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-hud text-xs font-bold text-[#facc15]">
            <Ruler className="h-4 w-4" />
            <span>APPROXIMATE DISTANCE CALIBRATION (HIDDEN UNLESS CALIBRATED)</span>
          </div>
          <label className="flex items-center gap-2 font-mono-hud text-xs text-[#ecfdf5] cursor-pointer">
            <input
              type="checkbox"
              checked={cal.calibrated}
              onChange={(e) => setDraft({ ...draft, calibration: { ...cal, calibrated: e.target.checked } })}
              className="accent-[#facc15]"
            />
            ENABLE CALIBRATED APPROX DISTANCE
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono-hud text-xs">
          <div>
            <label className="block text-[10px] text-[#74b58b] mb-1">CALIBRATION METHOD</label>
            <select
              value={cal.mode}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  calibration: {
                    ...cal,
                    mode: e.target.value as 'reference_height' | 'camera_geometry' | 'homography',
                  },
                })
              }
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
            >
              <option value="reference_height">Reference Person Height (Pinhole)</option>
              <option value="camera_geometry">Camera Height + Tilt + FOV</option>
            </select>
          </div>

          {cal.mode === 'reference_height' ? (
            <>
              <div>
                <label className="block text-[10px] text-[#74b58b] mb-1">KNOWN DISTANCE (METERS)</label>
                <input
                  type="number"
                  step="0.5"
                  value={cal.ref_distance_m}
                  onChange={(e) =>
                    setDraft({ ...draft, calibration: { ...cal, ref_distance_m: Number(e.target.value) } })
                  }
                  className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#74b58b] mb-1">PERSON BBOX HEIGHT AT REF (PX)</label>
                <input
                  type="number"
                  step="5"
                  value={cal.ref_pixel_height}
                  onChange={(e) =>
                    setDraft({ ...draft, calibration: { ...cal, ref_pixel_height: Number(e.target.value) } })
                  }
                  className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-[10px] text-[#74b58b] mb-1">MOUNT HEIGHT (M) / TILT (DEG)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.2"
                    value={cal.camera_height_m}
                    onChange={(e) =>
                      setDraft({ ...draft, calibration: { ...cal, camera_height_m: Number(e.target.value) } })
                    }
                    className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
                  />
                  <input
                    type="number"
                    step="1"
                    value={cal.camera_tilt_deg}
                    onChange={(e) =>
                      setDraft({ ...draft, calibration: { ...cal, camera_tilt_deg: Number(e.target.value) } })
                    }
                    className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-[#74b58b] mb-1">VERTICAL FOV (DEG)</label>
                <input
                  type="number"
                  step="1"
                  value={cal.vertical_fov_deg}
                  onChange={(e) =>
                    setDraft({ ...draft, calibration: { ...cal, vertical_fov_deg: Number(e.target.value) } })
                  }
                  className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1.5 text-[#ecfdf5]"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Notification Integrations (Disabled by default) */}
      <div className="border border-[#1f3b28] bg-[#07110b] p-4 space-y-3">
        <div className="flex items-center gap-2 font-mono-hud text-xs font-bold text-[#5eff9b]">
          <Bell className="h-4 w-4" />
          <span>EXTERNAL NOTIFICATIONS &amp; SIREN RELAYS (DISABLED BY DEFAULT)</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono-hud text-xs">
          {/* HTTP Siren Relay */}
          <div className="border border-[#1b3524] bg-[#050d08] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-[#a7f3d0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notif.siren_http.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      notifications: {
                        ...notif,
                        siren_http: { ...notif.siren_http, enabled: e.target.checked },
                      },
                    })
                  }
                />
                HTTP SIREN / BUZZER RELAY
              </label>
              <button
                type="button"
                onClick={() => handleTestChannel('siren_http')}
                className="border border-[#2b5b3c] px-2 py-0.5 text-[10px] text-[#5eff9b] cursor-pointer"
              >
                TEST
              </button>
            </div>
            <input
              type="text"
              value={notif.siren_http.url}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  notifications: { ...notif, siren_http: { ...notif.siren_http, url: e.target.value } },
                })
              }
              placeholder="http://192.168.1.50/relay/0?turn=on"
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            />
            <input
              type="password"
              value={sirenAuth}
              onChange={(e) => setSirenAuth(e.target.value)}
              placeholder={notif.siren_http.has_auth_header ? 'Auth header saved (leave blank to keep)' : 'Optional Authorization header'}
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            />
          </div>

          {/* Telegram */}
          <div className="border border-[#1b3524] bg-[#050d08] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-[#a7f3d0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notif.telegram.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      notifications: {
                        ...notif,
                        telegram: { ...notif.telegram, enabled: e.target.checked },
                      },
                    })
                  }
                />
                TELEGRAM BOT PHOTO ALERTS
              </label>
              <button
                type="button"
                onClick={() => handleTestChannel('telegram')}
                className="border border-[#2b5b3c] px-2 py-0.5 text-[10px] text-[#5eff9b] cursor-pointer"
              >
                TEST
              </button>
            </div>
            <input
              type="text"
              value={notif.telegram.chat_id}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  notifications: { ...notif, telegram: { ...notif.telegram, chat_id: e.target.value } },
                })
              }
              placeholder="Telegram Chat ID"
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            />
            <input
              type="password"
              value={telegramToken}
              onChange={(e) => setTelegramToken(e.target.value)}
              placeholder={notif.telegram.has_bot_token ? 'Bot token encrypted (leave blank to keep)' : 'Bot Token'}
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            />
          </div>

          {/* Twilio SMS */}
          <div className="border border-[#1b3524] bg-[#050d08] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-[#a7f3d0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notif.twilio_sms.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      notifications: {
                        ...notif,
                        twilio_sms: { ...notif.twilio_sms, enabled: e.target.checked },
                      },
                    })
                  }
                />
                TWILIO SMS ALERTS
              </label>
              <button
                type="button"
                onClick={() => handleTestChannel('twilio_sms')}
                className="border border-[#2b5b3c] px-2 py-0.5 text-[10px] text-[#5eff9b] cursor-pointer"
              >
                TEST
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={notif.twilio_sms.account_sid}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notifications: { ...notif, twilio_sms: { ...notif.twilio_sms, account_sid: e.target.value } },
                  })
                }
                placeholder="Account SID"
                className="border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
              />
              <input
                type="password"
                value={twilioToken}
                onChange={(e) => setTwilioToken(e.target.value)}
                placeholder={notif.twilio_sms.has_auth_token ? 'Token encrypted' : 'Auth Token'}
                className="border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
              />
              <input
                type="text"
                value={notif.twilio_sms.from_number}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notifications: { ...notif, twilio_sms: { ...notif.twilio_sms, from_number: e.target.value } },
                  })
                }
                placeholder="From +1..."
                className="border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
              />
              <input
                type="text"
                value={notif.twilio_sms.to_number}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notifications: { ...notif, twilio_sms: { ...notif.twilio_sms, to_number: e.target.value } },
                  })
                }
                placeholder="To +1..."
                className="border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
              />
            </div>
          </div>

          {/* Webhook */}
          <div className="border border-[#1b3524] bg-[#050d08] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-[#a7f3d0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notif.webhook.enabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      notifications: {
                        ...notif,
                        webhook: { ...notif.webhook, enabled: e.target.checked },
                      },
                    })
                  }
                />
                SIGNED WEBHOOK (HMAC-SHA256)
              </label>
              <button
                type="button"
                onClick={() => handleTestChannel('webhook')}
                className="border border-[#2b5b3c] px-2 py-0.5 text-[10px] text-[#5eff9b] cursor-pointer"
              >
                TEST
              </button>
            </div>
            <input
              type="text"
              value={notif.webhook.url}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  notifications: { ...notif, webhook: { ...notif.webhook, url: e.target.value } },
                })
              }
              placeholder="https://hooks.example.com/nightwatch"
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            />
            <input
              type="password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder={notif.webhook.has_secret ? 'Secret encrypted' : 'Optional HMAC signing secret'}
              className="w-full border border-[#244a31] bg-[#040a06] px-2 py-1 text-[#ecfdf5]"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="font-mono-hud text-xs text-[#5eff9b]">{msg}</div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAllSettings}
          className="flex items-center gap-1.5 border border-[#4ade80] bg-[#14532d] px-5 py-2 font-mono-hud text-xs font-bold text-[#ecfdf5] hover:bg-[#166534] cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? 'SAVING...' : 'SAVE CONFIGURATION'}
        </button>
      </div>
    </div>
  );
}
