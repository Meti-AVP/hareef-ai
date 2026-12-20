import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The kit he walks out in (the walkout's walk-in film is rendered per kit). The list of kits comes from the 3D
 * character work (assets/human/kits.json); the picker UI comes later. Until he picks, he wears the default.
 * An id with no film of its own falls back to the default kit's film (see walkout/assets.ts).
 */
export const DEFAULT_KIT = 'default';

interface KitState {
  kit: string;
  setKit: (id: string) => void;
}

export const useKitStore = create<KitState>()(
  persist((set) => ({ kit: DEFAULT_KIT, setKit: (kit) => set({ kit }) }), {
    name: 'hareef-kit-v1',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

/** his kit id, and the setter for the picker */
export function useKit(): [string, (id: string) => void] {
  const kit = useKitStore((s) => s.kit);
  const setKit = useKitStore((s) => s.setKit);
  return [kit, setKit];
}
