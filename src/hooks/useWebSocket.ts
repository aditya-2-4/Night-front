import { useEffect, useRef, useState } from 'react';
import { getAuthToken } from '../services/api';
import type { SecurityEvent, TelemetryMessage } from '../types';

interface UseWebSocketResult {
  connected: boolean;
  telemetry: TelemetryMessage | null;
  latestEvent: SecurityEvent | null;
}

export function useWebSocket(enabled: boolean): UseWebSocketResult {
  const [connected, setConnected] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetryMessage | null>(null);
  const [latestEvent, setLatestEvent] = useState<SecurityEvent | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | undefined;
    let pingTimer: number | undefined;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = getAuthToken();
      const qs = token ? `?token=${encodeURIComponent(token)}` : '';
      const wsUrl = `${protocol}//${window.location.host}/ws/detections${qs}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        attempt = 0;
        setConnected(true);
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, 15000);
      };

      ws.onmessage = (evt) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'telemetry') {
            setTelemetry(msg as TelemetryMessage);
          } else if (msg.type === 'security_event' && msg.event) {
            setLatestEvent(msg.event as SecurityEvent);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (pingTimer) window.clearInterval(pingTimer);
        if (cancelled) return;
        setConnected(false);
        attempt += 1;
        const delay = Math.min(8000, 800 * attempt);
        reconnectTimer = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled]);

  return { connected, telemetry, latestEvent };
}
