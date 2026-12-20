import type { SharedValue } from 'react-native-reanimated';

/** The five card families (docs/DIRECTION_1219.md section 3). */
export type CardFamily = 'level' | 'rising' | 'match' | 'scout' | 'elite';
/** The metal of a Level card, by Score band: 0-49 copper, 50-64 silver, 65+ gold. */
export type CardMetal = 'copper' | 'silver' | 'gold';
export interface FamilyPick {
  family: CardFamily;
  /** only for 'level' */
  metal?: CardMetal;
}

/** A picture on the card: a bundled require() or a file / remote uri. */
export type CardImage = number | { uri: string };

export interface CardStat {
  /** already in the reading language (e.g. 'انطلاق' or 'PAC') */
  label: string;
  /** 0-99 */
  value: number;
}

export interface CardData {
  /** the HAREEF Score, 0-99 */
  score: number;
  /** short Latin code ('LW') and the label in the reading language ('جناح شمال') */
  position: { code: string; label: string };
  /** other positions he plays (Latin codes), shown as chips down the side; at most three are drawn */
  positions?: string[];
  /** in the reading language */
  name: string;
  /** six lines, in reading order */
  stats: CardStat[];
  /** the club or academy crest (optional) */
  crest?: CardImage;
  /** in the reading language */
  governorate: string;
  /** the figure render, or a photo cut-out on a transparent background */
  art: CardImage;
  /**
   * How the art is framed. 'figure' (default): a full-body render (the 1200 x 1500 athlete renders), framed head to
   * thigh. 'cutout': a head-and-shoulders cut-out on a square, standing on the name (the 3D avatar). 'photo': his own
   * photo from the card-photo engine (features/photo), already framed to the card (features/photo/framing.ts).
   */
  artFit?: 'figure' | 'cutout' | 'photo';
  /** 'photo' only: where his body ends inside the photo frame (card units, from the engine); the fade ends above it */
  artBottom?: number;
}

/**
 * The moments the reveal (pack opening) drives. Every field is optional; what is not given stays at rest.
 * `useCardDrive()` makes a full set with helpers (countTo, spin, showArt...).
 */
export interface CardDrive {
  /** the Score shown on the card: the text follows it point by point (count-up) */
  score?: SharedValue<number>;
  /**
   * 0 -> 1: one full spin. Before edge-on the card shows `upgradeFrom`, while its back is turned it shows the back,
   * and it lands as its own family. Reaching 1 plays the landing burst (and calls `onUpgradeLand`).
   */
  upgrade?: SharedValue<number>;
  /** 0 -> 1: the picture and the name land (the video shows stats first, the face last) */
  art?: SharedValue<number>;
  /** 0 -> 1: the stat lines */
  stats?: SharedValue<number>;
}

/** Tilt in -1..1 on each axis (x: left/right, y: towards/away). */
export interface CardTilt {
  x: SharedValue<number>;
  y: SharedValue<number>;
}
