import type { FilmKey } from './timeline';
import type { ArenaTrack, CorridorTrack } from './track';

/**
 * The walkout's rendered pieces (Blender, studio/blender/walkout_*.py; packaged by walkout_encode_b.mjs into
 * assets/walkout/, see its manifest.json). Every film is 720 x 1280 at 30 fps, one cut per look.
 */
export type Look = 'night' | 'pearl';

/** The card box, closed, on a transparent background (1024 x 1024). */
export const PACK: Record<Look, number> = {
  night: require('@/assets/walkout/pack_night.webp') as number,
  pearl: require('@/assets/walkout/pack_pearl.webp') as number,
};

/** The box opening: 27 frames at 30 fps (768 x 768, plays once): the lid lifts and the light fills the frame. */
export const PACK_OPEN: Record<Look, number> = {
  night: require('@/assets/walkout/pack_open_night.webp') as number,
  pearl: require('@/assets/walkout/pack_open_pearl.webp') as number,
};
export const PACK_OPEN_MS = 27 * 33;

/**
 * tunnel: the corridor, the four banners (11.5 s, once). main: tight on the empty slot, the pull-back as the stage
 * lights (8.8 s, once). loop: the wide hold (4 s, seamless). walkin: he walks in on the stage and celebrates toward us,
 * then (hero staging) the camera pushes in and he stands big beside the card (8 s; 4-8 s loop), one film per kit.
 */
type Films = Record<Exclude<FilmKey, 'walkin'>, number>;
export const FILMS: Record<Look, Films> = {
  night: {
    tunnel: require('@/assets/walkout/tunnel_night.mp4') as number,
    main: require('@/assets/walkout/main_night.mp4') as number,
    loop: require('@/assets/walkout/loop_night.mp4') as number,
  },
  pearl: {
    tunnel: require('@/assets/walkout/tunnel_pearl.mp4') as number,
    main: require('@/assets/walkout/main_pearl.mp4') as number,
    loop: require('@/assets/walkout/loop_pearl.mp4') as number,
  },
};
/** first frames, shown while a film loads */
export const POSTERS: Record<Look, Record<FilmKey, number>> = {
  night: {
    tunnel: require('@/assets/walkout/tunnel_night.webp') as number,
    main: require('@/assets/walkout/main_night.webp') as number,
    loop: require('@/assets/walkout/loop_night.webp') as number,
    walkin: require('@/assets/walkout/walkin_plain_night.webp') as number,
  },
  pearl: {
    tunnel: require('@/assets/walkout/tunnel_pearl.webp') as number,
    main: require('@/assets/walkout/main_pearl.webp') as number,
    loop: require('@/assets/walkout/loop_pearl.webp') as number,
    walkin: require('@/assets/walkout/walkin_plain_pearl.webp') as number,
  },
};

/** The walk-in, one film per kit he can wear (the kit store's ids are the ids of assets/human/kits.json; studio:
 * blender/walkout_kit.sh <id>). The store's 'default', and any id without a film, walk in as 'plain' (red shirt, white
 * shorts), the first kit. `hero`: the film's staging. Hero films end with him big in the leading column and the card
 * small at the top of the trailing one (the app moves it there); the earlier films (v3) end with him beside the card,
 * which stays where the stage has it. */
// <walkin-films> (written by studio/blender/walkout_encode_b.mjs appmap: one entry per kit whose films exist)
const WALKIN: Record<string, { hero: boolean; films: Record<Look, number> }> = {
  plain: {
    hero: true,
    films: {
      night: require('@/assets/walkout/walkin_plain_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_plain_pearl.mp4') as number,
    },
  },
  stripes: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_stripes_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_stripes_pearl.mp4') as number,
    },
  },
  pinstripe: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_pinstripe_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_pinstripe_pearl.mp4') as number,
    },
  },
  hoops: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_hoops_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_hoops_pearl.mp4') as number,
    },
  },
  sash: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_sash_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_sash_pearl.mp4') as number,
    },
  },
  halves: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_halves_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_halves_pearl.mp4') as number,
    },
  },
  chevron: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_chevron_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_chevron_pearl.mp4') as number,
    },
  },
  gradient: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_gradient_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_gradient_pearl.mp4') as number,
    },
  },
  quarters: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_quarters_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_quarters_pearl.mp4') as number,
    },
  },
  panels: {
    hero: false,
    films: {
      night: require('@/assets/walkout/walkin_panels_night.mp4') as number,
      pearl: require('@/assets/walkout/walkin_panels_pearl.mp4') as number,
    },
  },
};
// </walkin-films>
export const WALKIN_DEFAULT = 'plain';
const walkinOf = (kit: string) => WALKIN[kit] ?? WALKIN[WALKIN_DEFAULT];
export function walkinFilm(kit: string, look: Look) {
  return walkinOf(kit).films[look];
}

/** where the films' surfaces are, frame by frame (track.ts) */
export const CORRIDOR = require('@/assets/walkout/corridor_track.json') as CorridorTrack;
export const ARENA_MAIN = require('@/assets/walkout/arena_main_track.json') as ArenaTrack;
const ARENA_WALKIN = require('@/assets/walkout/arena_walkin_track.json') as ArenaTrack;
const ARENA_WALKIN_V3 = require('@/assets/walkout/arena_walkin_v3_track.json') as ArenaTrack;
/** this kit's walk-in: whether its film is in the hero staging, and the track of its camera move */
export function walkinStaging(kit: string): { hero: boolean; track: ArenaTrack } {
  const hero = walkinOf(kit).hero;
  return { hero, track: hero ? ARENA_WALKIN : ARENA_WALKIN_V3 };
}
