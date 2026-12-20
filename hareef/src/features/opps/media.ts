/**
 * Every image the opportunities and clubs screens use that is not a crest, behind constants so a new render
 * is a one-line swap.
 */
import type { ImageSource } from 'expo-image';

import type { DemoVideoKey } from '@/types';

/**
 * The brand card art (assets/render/brand/art_stripes_white.webp, the ribbed pitch render) as a black mask whose
 * alpha is its darkness, so ClubArt can light it in any club colour by putting the colour under it.
 * Made by studio/opps_tools/artmask.mjs; rerun it if the artist re-renders the art. null = light only, no art.
 */
export const CARD_ART_MASK: number | null = require('@/assets/clubs/art/stripes_mask.webp');

/**
 * The object that carries an application to the club: on the light studio for the Stage hero, and alone for black
 * backgrounds (the `_alpha` renders carry a shadow that is cut at the frame, so they are used on black only).
 */
export const ENVELOPE: number = require('@/assets/render/objects/envelope.webp');
export const ENVELOPE_ALPHA: number = require('@/assets/render/objects/envelope_alpha.webp');

/** What is locked for free players (the comparison with the selected), the bell of a followed club, and the time left on what he saved. */
export const PADLOCK_ALPHA: number = require('@/assets/render/objects/padlock_alpha.webp');
export const BELL_ALPHA: number = require('@/assets/render/objects/bell_alpha.webp');
export const STOPWATCH_ALPHA: number = require('@/assets/render/objects/stopwatch_alpha.webp');

/** The brand mark render (brand/mark_hero_alpha.webp with its edge faded out by studio/opps_tools/marksoft.mjs), for empty states. */
export const MARK_3D: number = require('@/assets/clubs/art/mark_soft.webp');

/** Posters of the bundled demo clips (real match footage). */
const POSTER: Record<DemoVideoKey, number> = {
  match_sideline: require('@/assets/videos/match_sideline.jpg'),
  feet_dribble: require('@/assets/videos/feet_dribble.jpg'),
  stadium_night: require('@/assets/videos/stadium_night.jpg'),
  training_drill: require('@/assets/videos/training_drill.jpg'),
};

/** Poster for a post's video: the bundled still for demo clips, the file itself for the player's own upload. */
export function posterOf(video: string): ImageSource | number {
  return video in POSTER ? POSTER[video as DemoVideoKey] : { uri: video };
}
