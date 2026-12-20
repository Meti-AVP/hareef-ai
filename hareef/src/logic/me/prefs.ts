import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Device-level preferences owned by Settings (notification channels, data saver). */
export interface Prefs {
  ratings: boolean;
  opportunities: boolean;
  applications: boolean;
  tips: boolean;
  whatsapp: boolean;
  wifiOnly: boolean;
  set: (p: Partial<Omit<Prefs, 'set'>>) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      ratings: true,
      opportunities: true,
      applications: true,
      tips: false,
      whatsapp: true,
      wifiOnly: true,
      set: (p) => set(p),
    }),
    { name: 'hareef-prefs-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
