import { useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from '../stores/authStore';
import { useEventStore } from '../stores/eventStore';
import { useAlertStore } from '../stores/appStore';
import type { LogEvent } from '../types';

interface WebSocketMessage {
  type: string;
  payload: unknown;
}

export function useWebSocket(streamIds: string[] = []) {
  const wsRef = useRef<WebSocket | null>(null);
  const { token, isAuthenticated } = useAuthStore();
  const { addEvent, setConnected, setConnectionError } = useEventStore();
  const { fetchNotifications } = useAlertStore();

  const connect = useCallback(() => {
    if (!token || wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      setConnected(true);
      setConnectionError(null);

      socket.send(JSON.stringify({
        type: 'auth',
        payload: { token }
      }));

      if (streamIds.length > 0) {
        socket.send(JSON.stringify({
          type: 'subscribe',
          payload: { streamIds }
        }));
      }
    };

    socket.onclose = () => {
      setConnected(false);
    };

    socket.onerror = () => {
      setConnectionError('WebSocket connection error');
      setConnected(false);
    };

    socket.onmessage = (event) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);

        switch (message.type) {
          case 'auth_success':
            fetchNotifications();
            break;
          case 'stream_event': {
            const data = message.payload as { events: LogEvent[] };
            if (data.events && Array.isArray(data.events)) {
              data.events.forEach((evt) => addEvent(evt));
            }
            break;
          }
          case 'error':
            console.error('WebSocket error:', (message.payload as { error: string }).error);
            break;
        }
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    wsRef.current = socket;
  }, [token, streamIds, setConnected, setConnectionError, addEvent, fetchNotifications]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const subscribe = useCallback((newStreamIds: string[]) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'subscribe',
        payload: { streamIds: newStreamIds }
      }));
    }
  }, []);

  const unsubscribe = useCallback((removeStreamIds: string[]) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'unsubscribe',
        payload: { streamIds: removeStreamIds }
      }));
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && token) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [isAuthenticated, token, connect, disconnect]);

  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN && streamIds.length > 0) {
      subscribe(streamIds);
    }
  }, [streamIds, subscribe]);

  return {
    connect,
    disconnect,
    subscribe,
    unsubscribe,
    socket: wsRef.current
  };
}
