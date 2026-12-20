import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_HAIR, type HairId } from '@/features/look/data';

/**
 * His 3D player: his haircut and hair colour, whether the player wears his own face, and stills of the player as he last
 * dressed him (one lit for each look, for the Me tab). The kit lives in the kit store (features/kit, useKit) because
 * the walkout films use it too.
 * His face comes from his card cut-out (features/photo); `face` keeps only where his face's landmarks are on that
 * picture (found on this phone by the photo engine), so the next visit does not search again. Nothing here leaves
 * the phone. `skinTone` is his pick of the eight skin tones (SKIN_TONES), or null: the tone his card photo measures on
 * the player (the default, the Egyptian median, without a photo). The stills are rendered pictures of the 3D player in the app's own documents folder (data URLs on the
 * web). `still` and `art` are older fields, kept in the type so an older saved state still loads.
 * His cut: `hairPick` (his pick) or null: the one his card photo suggests (hair_core.js on the phone), else the fade;
 * `hair` is the cut he wore at his last "Done" (what the Me tab names). His hair colour: `hairColor`, his pick of the
 * seven HAIR_COLORS, or null: the one his photo measures (black without a photo).
 */
export interface FaceMarks {
  /** the card cut-out these landmarks belong to */
  src: string;
  w: number;
  h: number;
  points: number[];
  /** the landmarks' depths, the head's pose, the expression (the 3D player's shape fit; older saved marks lack them) */
  z?: number[];
  matrix?: number[] | null;
  blend?: Record<string, number>;
  /** the photo engine's hair mask round his head (his hair colour and cut); null: none found; older marks lack it */
  hair?: HairMask | null;
}
/** box: the square round his head (x, y, w, h as fractions of the picture); mask: n x n confidence bytes, base64 */
export interface HairMask {
  box: number[];
  n: number;
  mask: string;
}
interface AvatarState {
  hair: HairId;
  hairPick: HairId | null;
  hairColor: number | null;
  faceOn: boolean;
  face?: FaceMarks;
  skinTone: number | null;
  stills?: { night?: string; pearl?: string; at: string };
  still?: { uri: string; at: string };
  art?: { uri: string; at: string };
  setHair: (hair: HairId) => void;
  /** his choices in the Hair tab: his cut (null: his photo's), the cut he wears now, his hair colour (null: his photo's) */
  setHairChoice: (pick: HairId | null, wearing: HairId, color: number | null) => void;
  setFaceOn: (on: boolean) => void;
  setSkinTone: (tone: number | null) => void;
  setFaceMarks: (face?: FaceMarks) => void;
  setStills: (stills?: { night?: string; pearl?: string; at: string }) => void;
}

export const useAvatarStore = create<AvatarState>()(
  persist(
    (set) => ({
      hair: DEFAULT_HAIR,
      hairPick: null,
      hairColor: null,
      faceOn: true,
      skinTone: null,
      setHair: (hair) => set({ hair, hairPick: hair }),
      setHairChoice: (hairPick, hair, hairColor) => set({ hairPick, hair, hairColor }),
      setFaceOn: (faceOn) => set({ faceOn }),
      setSkinTone: (skinTone) => set({ skinTone }),
      setFaceMarks: (face) => set({ face }),
      setStills: (stills) => set({ stills, still: undefined }),
    }),
    {
      name: 'hareef-avatar-v1',
      storage: createJSONStorage(() => AsyncStorage),
      // v1: the cut became a pick (or his photo's suggestion) and the hair colour came in. A saved cut other than the
      // default was his pick; the default one goes to his photo's suggestion.
      version: 1,
      migrate: (old, v) => {
        const s = (old ?? {}) as Partial<AvatarState>;
        if (v < 1) return { ...s, hairPick: s.hair && s.hair !== DEFAULT_HAIR ? s.hair : null, hairColor: null } as AvatarState;
        return s as AvatarState;
      },
    },
  ),
);

const WEB = Platform.OS === 'web';
const dir = () => new Directory(Paths.document, 'player-still');

/** Keep stills of his 3D player, one per look (data URLs from the engine). Replaces the previous ones. */
export async function keepStills(shots: { night?: string | null; pearl?: string | null }) {
  const out: { night?: string; pearl?: string; at: string } = { at: new Date().toISOString() };
  try {
    if (!WEB) {
      const d = dir();
      if (d.exists) d.delete();
      d.create({ intermediates: true, idempotent: true });
    }
    for (const look of ['night', 'pearl'] as const) {
      const dataUrl = shots[look];
      if (!dataUrl) continue;
      if (WEB) {
        out[look] = dataUrl;
        continue;
      }
      const ext = dataUrl.startsWith('data:image/webp') ? 'webp' : 'png';
      const f = new File(dir(), `player-${look}-${Date.now()}.${ext}`);
      await f.write(dataUrl.slice(dataUrl.indexOf(',') + 1), { encoding: 'base64' });
      out[look] = f.uri;
    }
  } catch {
    return undefined;
  }
  if (!out.night && !out.pearl) return undefined;
  useAvatarStore.getState().setStills(out);
  return out;
}

/** his haircut, and the setter for the picker */
export function useHair(): [HairId, (h: HairId) => void] {
  const hair = useAvatarStore((s) => s.hair);
  const setHair = useAvatarStore((s) => s.setHair);
  return [hair, setHair];
}
