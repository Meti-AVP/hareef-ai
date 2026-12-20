import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Daily cap (RULE-14) + human hand-off state for the assistant. */
export const DAILY_CAP = 30;
export const MAX_CHARS = 1000;

const today = () => new Date().toISOString().slice(0, 10);

interface ChatMeta {
  day: string;
  count: number;
  /** a person from the team joined this conversation */
  teamJoined: boolean;
  bump: () => void;
  used: () => number;
  setTeamJoined: (v: boolean) => void;
}

export const useChatMeta = create<ChatMeta>()(
  persist(
    (set, get) => ({
      day: today(),
      count: 0,
      teamJoined: false,
      bump: () => set((s) => (s.day === today() ? { count: s.count + 1 } : { day: today(), count: 1 })),
      used: () => (get().day === today() ? get().count : 0),
      setTeamJoined: (teamJoined) => set({ teamJoined }),
    }),
    { name: 'hareef-chat-meta-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
