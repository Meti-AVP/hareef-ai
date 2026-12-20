import { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { type HairId, kitForEngine } from '@/features/look/data';

import { sendPlayer } from './bridge';
import type { HairMask } from './store';

export interface PlayerViewProps {
  look: 'night' | 'pearl';
  kitId: string;
  /** his cut, or null: the one his card photo suggests (the page measures it), else the fade */
  hair: HairId | null;
  /** his hair colour (HAIR_COLORS index), or null: the one his photo measures (black without one) */
  hairColor?: number | null;
  /** 'body' for the kit, 'head' (head and shoulders) for the hair, 'face' (chin to crown) for his face */
  framing: 'body' | 'head' | 'face';
  /** the band of the screen the player stands in, as shares of the view's height (the rest is under glass) */
  frame: { top: number; bottom: number };
  /** his face from his card cut-out (uri) and its landmarks, or null for the default face */
  face?: PlayerFace | null;
  /** his skin tone: his pick of SKIN_TONES (index), or null for the one his photo measures (or the default) */
  tone?: number | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** his card cut-out and where his face's 478 landmarks are on it (fractions of its width and height), with their
 *  depths, the head's pose and the expression (the page fits his head shape with them) */
export interface PlayerFace {
  key: string;
  uri: string;
  points: number[];
  z?: number[];
  matrix?: number[] | null;
  blend?: Record<string, number>;
  /** the photo engine's hair mask round his head (his hair colour and cut) */
  hair?: HairMask | null;
}
const faceState = (f?: PlayerFace | null) => (f ? { key: f.key, points: f.points, z: f.z, matrix: f.matrix ?? null, blend: f.blend, hair: f.hair ?? null } : null);

export const fullState = (p: PlayerViewProps) => ({ type: 'state', look: p.look, kit: kitForEngine(p.kitId), hair: p.hair, hairColor: p.hairColor ?? null, framing: p.framing, frame: p.frame, face: faceState(p.face), tone: p.tone ?? null });

/** Sends what changed to the page. A kit or hair change he made gets its small celebration (flourish). */
export function useStateSync(p: PlayerViewProps) {
  const last = useRef<PlayerViewProps | null>(null);
  useEffect(() => {
    const prev = last.current;
    last.current = p;
    if (!prev) return; // the whole state goes when the page says hello
    const cmd: Record<string, unknown> = { type: 'state' };
    if (prev.look !== p.look) cmd.look = p.look;
    if (prev.kitId !== p.kitId) {
      cmd.kit = kitForEngine(p.kitId);
      cmd.flourish = true;
    }
    if (prev.hair !== p.hair) {
      cmd.hair = p.hair;
      cmd.flourish = true;
    }
    if ((prev.hairColor ?? null) !== (p.hairColor ?? null)) cmd.hairColor = p.hairColor ?? null;
    if ((prev.face?.key ?? null) !== (p.face?.key ?? null)) cmd.face = faceState(p.face);
    if ((prev.tone ?? null) !== (p.tone ?? null)) cmd.tone = p.tone ?? null;
    if (prev.framing !== p.framing || prev.frame.top !== p.frame.top || prev.frame.bottom !== p.frame.bottom) {
      cmd.framing = p.framing;
      cmd.frame = p.frame;
    }
    if (Object.keys(cmd).length > 1) sendPlayer(cmd);
  });
}

/** the look's stage colour, under the page until its first frame */
export const stageColor = (look: 'night' | 'pearl') => (look === 'pearl' ? '#F3F1EC' : '#0B0D0B');
