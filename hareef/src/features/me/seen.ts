import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** One-time hints the player has already been shown (remembered across launches). */
interface SeenState {
  /** "drag to turn" under the figure on Me: shown on the first visit only (docs/UX_SIMPLIFY.md M3) */
  turnHint: boolean;
  see: (k: 'turnHint') => void;
}

export const useSeen = create<SeenState>()(
  persist(
    (set) => ({
      turnHint: false,
      see: (k) => set({ [k]: true }),
    }),
    { name: 'hareef-me-seen-v1', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ turnHint: s.turnHint }) },
  ),
);
