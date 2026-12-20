import type {
  AIEngineStatus,
  AppSettings,
  CameraStatus,
  NVRRecordingItem,
  SavedCameraConfig,
  SecurityEvent,
  SecurityZone,
  EventStats,
} from '../types';

const TOKEN_STORAGE_KEY = 'nightwatch_jwt';
const SERVER_OVERRIDE_KEY = 'nightwatch_server_url';

const CONFIGURED_BACKEND_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const USE_VERCEL_API_PROXY =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');

function normalizeServerInput(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

// Read `?server=...` once on module load so shared partner links auto-target the tunneled/host backend
if (typeof window !== 'undefined') {
  try {
    const params = new URLSearchParams(window.location.search);
    const serverParam = params.get('server');
    if (serverParam) {
      if (serverParam.toLowerCase() === 'cloud' || serverParam.toLowerCase() === 'default') {
        localStorage.removeItem(SERVER_OVERRIDE_KEY);
      } else if (/^https?:\/\/[^/\s]+/i.test(serverParam.trim())) {
        const cleaned = normalizeServerInput(serverParam);
        const prev = localStorage.getItem(SERVER_OVERRIDE_KEY);
        if (prev !== cleaned) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        }
        localStorage.setItem(SERVER_OVERRIDE_KEY, cleaned);
      }
    }
  } catch {
    // ignore URL/storage edge cases
  }
}

export function getCustomServerUrl(): string {
  if (typeof window === 'undefined') return '';
  return (localStorage.getItem(SERVER_OVERRIDE_KEY) || '').replace(/\/+$/, '');
}

export function setCustomServerUrl(url: string | null): void {
  if (typeof window === 'undefined') return;
  const cleaned = url ? normalizeServerInput(url) : '';
  const prev = getCustomServerUrl();
  if (cleaned) {
    localStorage.setItem(SERVER_OVERRIDE_KEY, cleaned);
  } else {
    localStorage.removeItem(SERVER_OVERRIDE_KEY);
  }
  if (prev !== cleaned) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getApiBaseUrl(): string {
  const custom = getCustomServerUrl();
  if (custom) return custom;
  return USE_VERCEL_API_PROXY ? '' : CONFIGURED_BACKEND_URL;
}

export function getStreamBaseUrl(): string {
  const custom = getCustomServerUrl();
  if (custom) return custom;
  return CONFIGURED_BACKEND_URL;
}

export const API_BASE_URL = getApiBaseUrl();
export const STREAM_BASE_URL = getStreamBaseUrl();

export function getWsUrl(path: string): string {
  const streamBase = getStreamBaseUrl();
  if (streamBase) {
    const wsBase = streamBase.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsBase}${path}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${path}`;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const baseUrl = getApiBaseUrl();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (baseUrl.includes('ngrok')) {
    headers.set('ngrok-skip-browser-warning', 'true');
  }

  const url = path.startsWith('http') ? path : `${baseUrl}${path}`;
  let resp: Response;
  try {
    resp = await fetch(url, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new Error('Unable to reach backend server (it may be offline or waking up — retry in a few seconds).');
  }

  if (resp.status === 401) {
    setAuthToken(null);
    window.dispatchEvent(new Event('nightwatch:unauthorized'));
    throw new Error('Authentication required');
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.detail || data?.message || `HTTP ${resp.status}`);
  }
  return data as T;
}

export const api = {
  login: async (username: string, password: string) => {
    const res = await apiFetch<{ access_token: string; username: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.access_token);
    return res;
  },

  logout: async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  me: () => apiFetch<{ username: string }>('/api/auth/me'),

  getCameraStatus: () =>
    apiFetch<{
      camera: CameraStatus;
      saved_config: SavedCameraConfig | null;
      allow_test_video: boolean;
    }>('/api/camera/status'),

  testCamera: (payload: Record<string, unknown>) =>
    apiFetch<{
      success: boolean;
      error_code?: string;
      message: string;
      resolution?: string;
      latency_ms?: number;
      masked_url?: string;
    }>('/api/camera/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  autoDetectCamera: (payload: Record<string, unknown>) =>
    apiFetch<{
      success: boolean;
      protocol?: string;
      port?: number;
      stream_path?: string;
      masked_url?: string;
      resolution?: string;
      latency_ms?: number;
      error_code?: string;
      message: string;
    }>('/api/camera/auto-detect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  connectCamera: (payload: Record<string, unknown>) =>
    apiFetch<{
      success: boolean;
      status: string;
      error_code?: string;
      message: string;
      camera: CameraStatus;
    }>('/api/camera/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  disconnectCamera: () =>
    apiFetch<{ success: boolean; camera: CameraStatus }>('/api/camera/disconnect', {
      method: 'POST',
    }),

  getAIStatus: () => apiFetch<{ ai: AIEngineStatus; inference_fps: number }>('/api/ai/status'),

  reloadAI: () => apiFetch<{ success: boolean; ai: AIEngineStatus }>('/api/ai/reload', { method: 'POST' }),

  getSettings: () => apiFetch<AppSettings>('/api/settings'),

  updateSettings: (patch: Record<string, unknown>) =>
    apiFetch<AppSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  testNotification: (channel: string) =>
    apiFetch<{ success: boolean; message: string }>('/api/notifications/test', {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),

  listZones: () => apiFetch<{ zones: SecurityZone[] }>('/api/zones'),

  createZone: (payload: {
    name: string;
    zone_type: 'polygon' | 'tripwire';
    points: [number, number][];
    direction?: 'both' | 'in' | 'out';
    enabled?: boolean;
    color?: string;
  }) =>
    apiFetch<{ zone: SecurityZone }>('/api/zones', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateZone: (id: string, patch: Record<string, unknown>) =>
    apiFetch<{ zone: SecurityZone }>(`/api/zones/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteZone: (id: string) =>
    apiFetch<{ success: boolean }>(`/api/zones/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listEvents: (filterType = 'all', limit = 60) =>
    apiFetch<{ events: SecurityEvent[]; stats: EventStats }>(
      `/api/events?filter_type=${encodeURIComponent(filterType)}&limit=${limit}`
    ),

  deleteEvent: (id: string) =>
    apiFetch<{ success: boolean }>(`/api/events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  clearEvents: () =>
    apiFetch<{ success: boolean; deleted: number }>('/api/events', {
      method: 'DELETE',
    }),

  getSnapshotUrl: (filename: string) => {
    const token = getAuthToken();
    const base = `${getApiBaseUrl()}/api/snapshots/${encodeURIComponent(filename)}`;
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  },

  getStreamUrl: (nonce: number) => {
    const token = getAuthToken();
    const base = `${getStreamBaseUrl()}/api/stream/mjpeg?v=${nonce}`;
    return token ? `${base}&token=${encodeURIComponent(token)}` : base;
  },

  listRecordings: () =>
    apiFetch<{
      recordings: NVRRecordingItem[];
      nvr: { enabled: boolean; retention_minutes: number; segment_minutes: number; event_clip_seconds: number };
    }>('/api/recordings'),

  deleteRecording: (filename: string) =>
    apiFetch<{ success: boolean }>(`/api/recordings/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
    }),

  getRecordingUrl: (filename: string) => {
    const token = getAuthToken();
    const base = `${getApiBaseUrl()}/api/recordings/${encodeURIComponent(filename)}`;
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  },
};
