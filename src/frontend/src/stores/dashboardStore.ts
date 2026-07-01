import { create } from 'zustand';
import type { Dashboard, Widget } from '../types';

interface DashboardState {
  dashboards: Dashboard[];
  currentDashboard: Dashboard | null;
  widgets: Widget[];
  isLoading: boolean;
  error: string | null;
  fetchDashboards: () => Promise<void>;
  fetchDashboard: (id: string) => Promise<void>;
  createDashboard: (name: string, layout?: any[]) => Promise<Dashboard | null>;
  updateDashboard: (id: string, updates: Partial<Dashboard>) => Promise<void>;
  deleteDashboard: (id: string) => Promise<void>;
  addWidget: (dashboardId: string, widget: Omit<Widget, 'id' | 'dashboardId' | 'createdAt' | 'updatedAt'>) => Promise<Widget | null>;
  updateWidget: (widgetId: string, updates: Partial<Widget>) => Promise<void>;
  deleteWidget: (widgetId: string) => Promise<void>;
  setCurrentDashboard: (dashboard: Dashboard | null) => void;
}

export const useDashboardStore = create<DashboardState>((set, get) => ({
  dashboards: [],
  currentDashboard: null,
  widgets: [],
  isLoading: false,
  error: null,

  fetchDashboards: async () => {
    set({ isLoading: true });
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/dashboards', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set({ dashboards: data.data, isLoading: false });
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch dashboards', isLoading: false });
    }
  },

  fetchDashboard: async (id: string) => {
    set({ isLoading: true });
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/dashboards/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set({ currentDashboard: data.data, widgets: data.data.widgets || [], isLoading: false });
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to fetch dashboard', isLoading: false });
    }
  },

  createDashboard: async (name: string, layout: any[] = []) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/dashboards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name, layout })
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({ dashboards: [...state.dashboards, data.data] }));
        return data.data;
      }
      throw new Error(data.error);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to create dashboard' });
      return null;
    }
  },

  updateDashboard: async (id: string, updates: Partial<Dashboard>) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/dashboards/${id}`, {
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
          dashboards: state.dashboards.map((d) => (d.id === id ? data.data : d)),
          currentDashboard: state.currentDashboard?.id === id ? data.data : state.currentDashboard
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to update dashboard' });
    }
  },

  deleteDashboard: async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/dashboards/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({
          dashboards: state.dashboards.filter((d) => d.id !== id),
          currentDashboard: state.currentDashboard?.id === id ? null : state.currentDashboard
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete dashboard' });
    }
  },

  addWidget: async (dashboardId: string, widget: Omit<Widget, 'id' | 'dashboardId' | 'createdAt' | 'updatedAt'>) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/dashboards/${dashboardId}/widgets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(widget)
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({ widgets: [...state.widgets, data.data] }));
        return data.data;
      }
      throw new Error(data.error);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to add widget' });
      return null;
    }
  },

  updateWidget: async (widgetId: string, updates: Partial<Widget>) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/dashboards/widgets/${widgetId}`, {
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
          widgets: state.widgets.map((w) => (w.id === widgetId ? data.data : w))
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to update widget' });
    }
  },

  deleteWidget: async (widgetId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/v1/dashboards/widgets/${widgetId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        set((state) => ({
          widgets: state.widgets.filter((w) => w.id !== widgetId)
        }));
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete widget' });
    }
  },

  setCurrentDashboard: (dashboard: Dashboard | null) => set({ currentDashboard: dashboard })
}));
