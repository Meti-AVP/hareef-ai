import { File } from 'expo-file-system';
import { useEffect, useMemo, useState } from 'react';

import type { PlayerFace } from '@/features/avatar';
import { useAvatarStore } from '@/features/avatar/store';
import { findFace } from '@/features/photo/bridge';
import { usePhotoArt } from '@/features/photo/store';

export type FaceStatus = 'none' | 'finding' | 'ready' | 'failed';

/** a short, stable name for one picture (the page asks for it as the file "face:<key>") */
function shortKey(s: string) {
  let h = 5381;
  const step = Math.max(1, Math.floor(s.length / 4096));
  for (let i = 0; i < s.length; i += step) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + s.length.toString(36);
}

/**
 * His face for the 3D player: his card cut-out (features/photo, kept on this phone) and where his face's landmarks
 * are on it (with their depths, the head's pose and the expression: the player fits his head shape with them; and the
 * hair mask round his head: the player's hair colour and cut). The landmarks are found once, by the photo engine that made the cut-out (same Face Landmarker, nothing
 * new to download), and kept in the avatar store next to the cut-out's address; a new card photo gets a new search,
 * a removed one takes its landmarks with it. Nothing leaves the phone.
 *   wanted   he wants his face on the player (the Face tab switch)
 *   retry    bump to search again after a failure
 * needEngine: mount <PhotoHost /> while true (the search needs the photo engine's page).
 */
export function useHisFace(wanted: boolean, retry = 0): { status: FaceStatus; face: PlayerFace | null; needEngine: boolean; hasPhoto: boolean } {
  const photo = usePhotoArt();
  const marks = useAvatarStore((s) => s.face);
  const setMarks = useAvatarStore((s) => s.setFaceMarks);
  const uri = photo?.art.uri;
  // marks saved before the shape fit (no depths) or before the hair (no hair mask) are found again, once, by
  // themselves: the next time this screen opens with his face on
  const valid = !!uri && marks?.src === uri && !!marks.z && marks.hair !== undefined;
  const [failedFor, setFailedFor] = useState<string | null>(null);

  // the landmarks of a card photo he has removed go with it
  useEffect(() => {
    if (!uri && marks) setMarks(undefined);
  }, [uri, marks, setMarks]);

  useEffect(() => {
    if (!uri || valid || !wanted) return;
    let live = true;
    setFailedFor(null);
    (async () => {
      try {
        const image = uri.startsWith('data:') ? uri : `data:image/${uri.endsWith('.webp') ? 'webp' : 'png'};base64,${await new File(uri).base64()}`;
        const r = await findFace(image);
        if (live) setMarks({ src: uri, w: r.w, h: r.h, points: r.points, z: r.z, matrix: r.matrix ?? null, blend: r.blend, hair: r.hair ?? null });
      } catch {
        if (live) setFailedFor(uri);
      }
    })();
    return () => {
      live = false;
    };
  }, [uri, valid, wanted, retry, setMarks]);

  const face = useMemo<PlayerFace | null>(
    () => (uri && valid && wanted && marks ? { key: shortKey(uri) + (marks.hair ? 'h' : ''), uri, points: marks.points, z: marks.z, matrix: marks.matrix ?? null, blend: marks.blend, hair: marks.hair ?? null } : null),
    [uri, valid, wanted, marks],
  );
  const status: FaceStatus = !uri ? 'none' : valid ? 'ready' : failedFor === uri ? 'failed' : 'finding';
  return { status, face, needEngine: !!uri && !valid && wanted && failedFor !== uri, hasPhoto: !!uri };
}
