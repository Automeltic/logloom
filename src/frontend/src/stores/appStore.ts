import { create } from 'zustand';
import type { Stream, AlertRule, Notification } from '../types';

interface AlertState {
  alerts: AlertRule[];
  currentAlert: AlertRule | null;
  notifications: Notification[];
  isLoading: boolean;
  error: string | null;
  fetchAlerts: () => Promise<void>;
  fetchAlert: (id: string) => Promise<void>;
  createAlert: (alert: Omit<AlertRule, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>) => Promise<AlertRule | null>;
  updateAlert: (id: string, updates: Partial<AlertRule>) => Promise<void>;
  deleteAlert: (id: string) => Promise<void>;
  toggleAlert: (id: string, enabled: boolean) => Promise<void>;
  fetchNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  setCurrentAlert: (alert: AlertRule | null) => void;
}

export const useAlertStore = create<AlertState>((set) => ({
  alerts: [],
  currentAlert: null,
  notifications: [],
  isLoading: false,
  error: null,

  fetchAlerts: async () => {
    set({ isLoading: true });
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/alerts', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set({ alerts: data.data, isLoading: false });
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch alerts', isLoading: false });
    }
  },

  fetchAlert: async (id: string) => {
    set({ isLoading: true });
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/alerts/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set({ currentAlert: data.data, isLoading: false });
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch alert', isLoading: false });
    }
  },

  createAlert: async (alert) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(alert)
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({ alerts: [...state.alerts, data.data] }));
        return data.data;
      }
      throw new Error(data.error);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to create alert' });
      return null;
    }
  },

  updateAlert: async (id: string, updates: Partial<AlertRule>) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/alerts/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({
          alerts: state.alerts.map((a) => (a.id === id ? data.data : a)),
          currentAlert: state.currentAlert?.id === id ? data.data : state.currentAlert
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to update alert' });
    }
  },

  deleteAlert: async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/alerts/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({
          alerts: state.alerts.filter((a) => a.id !== id),
          currentAlert: state.currentAlert?.id === id ? null : state.currentAlert
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete alert' });
    }
  },

  toggleAlert: async (id: string, enabled: boolean) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/alerts/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ enabled })
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({
          alerts: state.alerts.map((a) => (a.id === id ? data.data : a))
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to toggle alert' });
    }
  },

  fetchNotifications: async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/notifications', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set({ notifications: data.data });
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  },

  markNotificationRead: async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/v1/notifications/${id}/read`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n
        )
      }));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  },

  setCurrentAlert: (alert: AlertRule | null) => set({ currentAlert: alert })
}));

interface StreamState {
  streams: Stream[];
  currentStream: Stream | null;
  isLoading: boolean;
  error: string | null;
  fetchStreams: () => Promise<void>;
  fetchStream: (id: string) => Promise<void>;
  createStream: (stream: Omit<Stream, 'id' | 'createdAt' | 'updatedAt' | 'ownerId'>) => Promise<Stream | null>;
  updateStream: (id: string, updates: Partial<Stream>) => Promise<void>;
  deleteStream: (id: string) => Promise<void>;
  setCurrentStream: (stream: Stream | null) => void;
}

export const useStreamStore = create<StreamState>((set) => ({
  streams: [],
  currentStream: null,
  isLoading: false,
  error: null,

  fetchStreams: async () => {
    set({ isLoading: true });
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/streams', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set({ streams: data.data, isLoading: false });
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch streams', isLoading: false });
    }
  },

  fetchStream: async (id: string) => {
    set({ isLoading: true });
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/streams/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set({ currentStream: data.data, isLoading: false });
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch stream', isLoading: false });
    }
  },

  createStream: async (stream) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/streams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(stream)
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({ streams: [...state.streams, data.data] }));
        return data.data;
      }
      throw new Error(data.error);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to create stream' });
      return null;
    }
  },

  updateStream: async (id: string, updates: Partial<Stream>) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/streams/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({
          streams: state.streams.map((s) => (s.id === id ? data.data : s)),
          currentStream: state.currentStream?.id === id ? data.data : state.currentStream
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to update stream' });
    }
  },

  deleteStream: async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/streams/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({
          streams: state.streams.filter((s) => s.id !== id),
          currentStream: state.currentStream?.id === id ? null : state.currentStream
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete stream' });
    }
  },

  setCurrentStream: (stream: Stream | null) => set({ currentStream: stream })
}));
