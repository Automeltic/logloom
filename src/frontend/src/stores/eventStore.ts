import { create } from 'zustand';
import type { LogEvent } from '../types';

interface EventState {
  events: LogEvent[];
  isConnected: boolean;
  connectionError: string | null;
  maxEvents: number;
  addEvent: (event: LogEvent) => void;
  addEvents: (events: LogEvent[]) => void;
  clearEvents: () => void;
  setConnected: (connected: boolean) => void;
  setConnectionError: (error: string | null) => void;
}

export const useEventStore = create<EventState>((set) => ({
  events: [],
  isConnected: false,
  connectionError: null,
  maxEvents: 1000,

  addEvent: (event: LogEvent) =>
    set((state) => ({
      events: [event, ...state.events].slice(0, state.maxEvents)
    })),

  addEvents: (events: LogEvent[]) =>
    set((state) => ({
      events: [...events, ...state.events].slice(0, state.maxEvents)
    })),

  clearEvents: () => set({ events: [] }),
  setConnected: (connected: boolean) => set({ isConnected: connected }),
  setConnectionError: (error: string | null) => set({ connectionError: error })
}));
