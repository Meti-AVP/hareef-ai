import { clubTint } from '@/data/clubMedia';
import { ARENA, STADIUM } from './media.gen';
import type { ArenaArt, ArenaType, StadiumArt } from './types';

/**
 * Every club is its stadium (round B). Six architecture types, our own designs, rendered in Blender
 * (studio/blender/arena_*.py); each club's stadium is a free-standing object lit in its colours, its crest a 3D
 * emblem over the gate. The interior is per type, lit in the app: the club colour tints the LED light, the
 * floodlights come on bank by bank.
 * Keep this map in step with CLUBS in studio/blender/arena_types.py.
 */
export const CLUB_ARENA: Record<string, ArenaType> = {
  ahly: 'national',
  zamalek: 'national',
  pyramids: 'led',
  zed: 'led',
  modern: 'led',
  ceramica: 'led',
  nbe: 'led',
  gouna: 'desert',
  petrojet: 'desert',
  degla: 'desert',
  ittihad: 'coastal',
  smouha: 'coastal',
  pharco: 'coastal',
  hodoud: 'coastal',
  masry: 'coastal',
  ismaily: 'classic',
  mokawloon: 'classic',
  mahalla: 'classic',
  tanta: 'classic',
  enppi: 'ground',
  geish: 'ground',
  dakhleya: 'ground',
};

export const arenaTypeOf = (clubId: string): ArenaType => CLUB_ARENA[clubId] ?? 'classic';

/** A club's stadium object in the current look. Null until its render is delivered. */
export function stadiumOf(clubId: string, light: boolean): (Omit<StadiumArt, 'night' | 'pearl'> & { source: number }) | null {
  const e: StadiumArt | undefined = STADIUM[clubId];
  if (!e) return null;
  return { type: e.type, source: light ? e.pearl : e.night, aspect: e.aspect, focus: e.focus, foot: e.foot, solid: e.solid };
}

/** The interior of a club's stadium type in the current look; falls back to the other look, then to any type. */
export function arenaOf(clubId: string, light: boolean): ArenaArt | null {
  const look = light ? 'dusk' : 'night';
  const other = light ? 'night' : 'dusk';
  const t = ARENA[arenaTypeOf(clubId)];
  const pick = t?.[look] ?? t?.[other];
  if (pick) return pick;
  for (const k of Object.keys(ARENA)) {
    const a = ARENA[k]?.[look] ?? ARENA[k]?.[other];
    if (a) return a;
  }
  return null;
}

/** Clubs whose colour is white: their stadium lights up in their second colour (white light reads as no colour). */
const SECOND: Record<string, string> = { zamalek: '#E3262F', enppi: '#E3262F' };

/** The light the club's stadium glows with: the club colour, or the second colour for the white clubs. */
export const arenaLight = (clubId: string) => SECOND[clubId] ?? clubTint(clubId);
