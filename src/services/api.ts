import type {
  AIEngineStatus,
  AppSettings,
  CameraStatus,
  SavedCameraConfig,
  SecurityEvent,
  SecurityZone,
  EventStats,
} from '../types';

const TOKEN_STORAGE_KEY = 'nightwatch_jwt';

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
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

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

  getSnapshotUrl: (filename: string) => {
    const token = getAuthToken();
    const base = `/api/snapshots/${encodeURIComponent(filename)}`;
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  },

  getStreamUrl: (nonce: number) => {
    const token = getAuthToken();
    const base = `/api/stream/mjpeg?v=${nonce}`;
    return token ? `${base}&token=${encodeURIComponent(token)}` : base;
  },
};
