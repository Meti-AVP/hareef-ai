import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CardData } from '@/features/card';

/**
 * The player's card photo: the finished cut-out only (transparent PNG), in the app's own documents folder on this
 * phone. Never in the photo library, never uploaded; the photo he picked is not kept. He can remove it any time
 * (clearPhoto). Web preview: the picture stays in the page's storage as a data URL (WebP, small).
 */
interface PhotoState {
  art?: { uri: string; at: string; bottom?: number };
  set: (art?: { uri: string; at: string; bottom?: number }) => void;
}

export const usePhotoStore = create<PhotoState>()(
  persist((set) => ({ art: undefined, set: (art) => set({ art }) }), {
    name: 'hareef-card-photo-v1',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

const WEB = Platform.OS === 'web';
const dir = () => new Directory(Paths.document, 'card-photo');

function removeFiles() {
  if (WEB) return;
  try {
    const d = dir();
    if (d.exists) d.delete();
  } catch {
    // nothing to remove
  }
}

/** Keep a finished cut-out (a data URL from the engine) as his card photo. Replaces the previous one. */
export async function keepPhoto(dataUrl: string, bottom?: number) {
  let uri = dataUrl;
  if (!WEB) {
    removeFiles();
    const d = dir();
    d.create({ intermediates: true, idempotent: true });
    const ext = dataUrl.startsWith('data:image/webp') ? 'webp' : 'png';
    const f = new File(d, `card-${Date.now()}.${ext}`);
    await f.write(dataUrl.slice(dataUrl.indexOf(',') + 1), { encoding: 'base64' });
    uri = f.uri;
  }
  usePhotoStore.getState().set({ uri, at: new Date().toISOString(), bottom });
  return uri;
}

/** Remove his card photo from the phone (the card goes back to the athlete figure). */
export function clearPhoto() {
  removeFiles();
  usePhotoStore.getState().set(undefined);
}

export interface PhotoArt {
  art: { uri: string };
  /** where his body ends inside the frame (card units) */
  bottom?: number;
}

/** His card photo, if he made one. */
export function usePhotoArt(): PhotoArt | undefined {
  const uri = usePhotoStore((s) => s.art?.uri);
  const bottom = usePhotoStore((s) => s.art?.bottom);
  return useMemo(() => (uri ? { art: { uri }, bottom } : undefined), [uri, bottom]);
}

/** A card's data with his photo on it (framed by the engine, artFit 'photo'), or unchanged if he has none. */
export function withPhoto(data: CardData, photo: PhotoArt | undefined): CardData {
  return photo ? { ...data, art: photo.art, artFit: 'photo', artBottom: photo.bottom } : data;
}
