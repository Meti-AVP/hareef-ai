import { NIGHT, PEARL } from '@/theme';
import type { CardFamily, CardMetal } from './types';

/**
 * The card materials, v2 (docs/DIRECTION_1219B.md section 1): colourways as rich as the founder's reference cards
 * (studio/ref/round_b/fc_cards.png), on our own silhouette and Egyptian ornament.
 *   Level copper / silver / gold   the base metals: light polished bodies, dark ink (the bronze/silver/gold grammar)
 *   Rising                         ice teal with a mint light (the cool promo look)
 *   Match star                     black glass, the Night green on the edges only
 *   Scout's eye                    emerald and gold, the name signed
 *   Hareef elite                   ivory marble, gold and an emerald niche, the photo in black and white, the name
 *                                  signed (the legend look)
 * A card is a printed object, so its foils, inks and photo grade are the same in Night and Pearl.
 */
interface Metal {
  hi: string;
  mid: string;
  lo: string;
  deep: string;
}
export const METALS: Record<CardMetal, Metal> = {
  copper: { hi: '#FBE0C6', mid: '#C4825A', lo: '#86492A', deep: '#4A2412' },
  silver: { hi: '#FFFFFF', mid: '#B7BDC5', lo: '#727A85', deep: '#3A3F46' },
  gold: { hi: '#FFF3C8', mid: '#D4AE5E', lo: '#946C2C', deep: '#5A4216' },
};

/** A foil: light and dark bands across the face (read as polished metal, not as a flat colour). */
const foil = (m: Metal) => [m.lo, m.hi, m.mid, m.deep, m.mid, m.hi, m.lo];
export const FOIL_STOPS = [0, 0.16, 0.33, 0.5, 0.66, 0.84, 1];

const GREEN = NIGHT.lime; // #21A341

/**
 * How the player's photo is graded on this card, at render time (the cut-out itself is neutral).
 * Colours are 0..1 rgb.
 */
export interface Grade {
  /** 0 colour .. 1 black and white */
  mono: number;
  /** saturation after mono */
  sat: number;
  /** S-curve strength, 0..0.6 */
  contrast: number;
  /** black level lift, 0..0.08 (a printed black, never a hole) */
  lift: number;
  /** split tone: the colour in the shadows and in the highlights, and how much */
  shadow: [number, number, number];
  high: [number, number, number];
  tint: number;
  /** light from the edges only: a thin rim inside his outline, from the leading top and (weaker) the trailing top */
  rim: string;
  rimAmt: number;
}

export interface Material {
  /** the face, top to bottom */
  body: string[];
  /** a soft light behind the head: colour, centre (shares of the card) and radius (share of the width) */
  key: { color: string; x: number; y: number; r: number };
  /** the face's surface */
  texture: 'grain' | 'brushed' | 'frost' | 'marble';
  textureAmt: number;
  /** a keel-arch window behind the player (the mihrab niche), filled, with a gold line and a lattice */
  niche?: { fill: string[]; line: string; lattice: string };
  /** the rim foil */
  foil: string[];
  /** the rim's width in card units */
  rim: number;
  /** the trim line inside the rim */
  trim: string;
  /** drawn ornaments: main line colour and accent */
  orn: string;
  orn2: string;
  /** edge light colour (brightest on the leading top edge) */
  edge: string;
  /** the mark on the back: ring and ball */
  mark: { ring: string; ball: string };
  /** the photo's grade */
  grade: Grade;
  /** the colour the photo melts into under the name */
  floor: string;
  /** the card's drop shadow */
  shadow: string;
  ink: { score: string; pos: string; name: string; value: string; label: string; quiet: string };
  /** the extra-position chips down the side */
  chip: { fill: string; ring: string; text: string };
  /** the name in a signature script (special families) and its ink */
  signature?: string;
  /** a light card (dark ink): the wordmark is tinted, the light-card edge light is used */
  light?: boolean;
}

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

function level(metal: CardMetal): Material {
  const m = METALS[metal];
  if (metal === 'copper')
    return {
      body: ['#F2CDAE', '#DDA77F', '#C78A5F', '#A66A42'],
      key: { color: 'rgba(255,236,214,0.75)', x: 0.58, y: 0.27, r: 0.58 },
      texture: 'brushed',
      textureAmt: 0.16,
      foil: foil(m),
      rim: 1.9,
      trim: m.lo,
      orn: withA('#6B3417', 0.2),
      orn2: withA('#FFF0E0', 0.55),
      edge: 'rgba(255,246,236,1)',
      mark: { ring: m.mid, ball: m.deep },
      grade: { mono: 0, sat: 0.95, contrast: 0.2, lift: 0.02, shadow: rgb('#4A2412'), high: rgb('#FFE8D2'), tint: 0.16, rim: '#FFE3C8', rimAmt: 0.55 },
      floor: '#C78A5F',
      shadow: 'rgba(60,28,10,0.45)',
      ink: { score: '#33170A', pos: '#33170A', name: '#2A1307', value: '#2A1307', label: '#5C301A', quiet: '#7A4A2E' },
      chip: { fill: '#F7DCC4', ring: m.lo, text: '#4A2412' },
      light: true,
    };
  if (metal === 'silver')
    return {
      body: ['#FBFCFD', '#E3E6EA', '#CDD2D8', '#AEB5BE'],
      key: { color: 'rgba(255,255,255,0.9)', x: 0.58, y: 0.27, r: 0.6 },
      texture: 'brushed',
      textureAmt: 0.16,
      foil: foil(m),
      rim: 1.9,
      trim: m.lo,
      orn: withA('#3A4250', 0.16),
      orn2: withA('#FFFFFF', 0.7),
      edge: 'rgba(255,255,255,1)',
      mark: { ring: m.mid, ball: m.deep },
      grade: { mono: 0, sat: 0.82, contrast: 0.2, lift: 0.02, shadow: rgb('#1F2A38'), high: rgb('#F2F7FF'), tint: 0.16, rim: '#F4F9FF', rimAmt: 0.55 },
      floor: '#C9CED5',
      shadow: 'rgba(20,26,34,0.4)',
      ink: { score: '#161A20', pos: '#161A20', name: '#12161B', value: '#12161B', label: '#404853', quiet: '#69717C' },
      chip: { fill: '#F6F7F9', ring: m.lo, text: '#262C34' },
      light: true,
    };
  return {
    body: ['#FDF0C4', '#F0D791', '#DDBB68', '#C29A45'],
    key: { color: 'rgba(255,250,226,0.85)', x: 0.58, y: 0.27, r: 0.6 },
    texture: 'brushed',
    textureAmt: 0.16,
    foil: foil(m),
    rim: 1.9,
    trim: m.lo,
    orn: withA('#6B4E14', 0.2),
    orn2: withA('#FFF8DE', 0.7),
    edge: 'rgba(255,251,236,1)',
    mark: { ring: m.mid, ball: m.deep },
    grade: { mono: 0, sat: 1.0, contrast: 0.22, lift: 0.02, shadow: rgb('#3E2A08'), high: rgb('#FFF1C8'), tint: 0.15, rim: '#FFF0C4', rimAmt: 0.6 },
    floor: '#D9B664',
    shadow: 'rgba(70,50,10,0.42)',
    ink: { score: '#2A1E05', pos: '#2A1E05', name: '#241A04', value: '#241A04', label: '#5A4415', quiet: '#7C6430' },
    chip: { fill: '#FFF5D6', ring: m.lo, text: '#3E2C08' },
    light: true,
  };
}

const GOLD_FOIL = ['#7A5722', '#FFF2C4', '#D2AA5A', '#5A3F14', '#DDB868', '#FFF7DA', '#94702F'];
const ROSE_GOLD_FOIL = ['#93673F', '#FFF0D8', '#D9AE7C', '#76512D', '#E5C190', '#FFF7E8', '#A77B4C'];
const ICE_FOIL = ['#4F8590', '#ECFCFF', '#A6D6DC', '#24525A', '#A6D6DC', '#F4FEFF', '#4F8590'];

export function materialOf(family: CardFamily, metal: CardMetal = 'gold'): Material {
  switch (family) {
    case 'level':
      return level(metal);
    case 'rising':
      return {
        body: ['#1F7180', '#104C58', '#0A323C', '#061E25'],
        key: { color: 'rgba(120,255,200,0.3)', x: 0.6, y: 0.28, r: 0.7 },
        texture: 'frost',
        textureAmt: 0.16,
        foil: ICE_FOIL,
        rim: 1.9,
        trim: '#A6D6DC',
        orn: withA('#9FF2DC', 0.2),
        orn2: withA('#D9FFF4', 0.5),
        edge: '#E4FFF8',
        mark: { ring: '#A6D6DC', ball: '#F6E2C4' },
        grade: { mono: 0, sat: 0.95, contrast: 0.26, lift: 0.025, shadow: rgb('#033640'), high: rgb('#FFF4E8'), tint: 0.2, rim: '#B8FFF0', rimAmt: 0.75 },
        floor: '#0A323C',
        shadow: 'rgba(0,20,26,0.55)',
        ink: { score: '#F7E1C2', pos: '#F7E1C2', name: '#F9E7CC', value: '#F9E7CC', label: '#B9DCD8', quiet: '#7FAFAE' },
        chip: { fill: '#0B3842', ring: '#A6D6DC', text: '#F7E1C2' },
      };
    case 'match':
      return {
        body: ['#1C201C', '#0F120F', '#070807', '#020302'],
        key: { color: 'rgba(60,220,110,0.1)', x: 0.58, y: 0.28, r: 0.62 },
        texture: 'grain',
        textureAmt: 0.07,
        foil: ['#141516', '#5A5F64', '#25272A', '#0B0B0C', '#25272A', '#62676D', '#141516'],
        rim: 1.2,
        trim: withA(GREEN, 0.45),
        orn: withA(GREEN, 0.12),
        orn2: withA(GREEN, 0.42),
        edge: '#34C85A',
        mark: { ring: GREEN, ball: '#FFFFFF' },
        grade: { mono: 0.15, sat: 0.9, contrast: 0.34, lift: 0.015, shadow: rgb('#03140A'), high: rgb('#F4FFF6'), tint: 0.12, rim: '#4BE07A', rimAmt: 0.6 },
        floor: '#070807',
        shadow: 'rgba(0,0,0,0.6)',
        ink: { score: '#FFFFFF', pos: '#3BD467', name: '#FFFFFF', value: '#FFFFFF', label: '#9BA19C', quiet: '#5E645F' },
        chip: { fill: '#0B0E0B', ring: GREEN, text: '#FFFFFF' },
      };
    case 'scout':
      return {
        body: ['#2F8463', '#1A6045', '#0E412E', '#06261B'],
        key: { color: 'rgba(255,236,170,0.16)', x: 0.6, y: 0.28, r: 0.62 },
        texture: 'grain',
        textureAmt: 0.07,
        niche: { fill: ['#0E4A35', '#0A3727', '#06281C'], line: '#E3C27A', lattice: withA('#F3DC9A', 0.22) },
        foil: GOLD_FOIL,
        rim: 2.1,
        trim: PEARL.gold,
        orn: withA('#F3DC9A', 0.18),
        orn2: withA('#FFF0C2', 0.5),
        edge: '#FFF0C2',
        mark: { ring: PEARL.gold, ball: '#F7E7B0' },
        grade: { mono: 0, sat: 1.02, contrast: 0.24, lift: 0.02, shadow: rgb('#04301F'), high: rgb('#FFF3D6'), tint: 0.18, rim: '#FFE9A8', rimAmt: 0.7 },
        floor: '#0E412E',
        shadow: 'rgba(0,18,10,0.5)',
        ink: { score: '#F8E7AE', pos: '#F8E7AE', name: '#FBEFC6', value: '#FFF6DA', label: '#BFDCCB', quiet: '#7FAE97' },
        chip: { fill: '#0C4430', ring: '#E3C27A', text: '#F8E7AE' },
        signature: '#F3DB97',
      };
    case 'elite':
      return {
        body: ['#FFFEFA', '#F7F2E8', '#EEE7D8', '#E4DAC6'],
        key: { color: 'rgba(255,255,255,0.95)', x: 0.58, y: 0.28, r: 0.6 },
        texture: 'marble',
        textureAmt: 0.34,
        niche: { fill: ['#2F8F69', '#1C6E4F', '#114E38'], line: '#C79B5E', lattice: withA('#F6E2B6', 0.26) },
        foil: ROSE_GOLD_FOIL,
        rim: 2.4,
        trim: '#C79B5E',
        orn: withA('#B58A4E', 0.3),
        orn2: withA('#D9B57E', 0.85),
        edge: '#FFFFFF',
        mark: { ring: '#C79B5E', ball: '#1C6E4F' },
        grade: { mono: 1, sat: 1, contrast: 0.46, lift: 0.035, shadow: rgb('#1A1814'), high: rgb('#FFF9EE'), tint: 0.1, rim: '#FFF6E2', rimAmt: 0.6 },
        floor: '#EEE7D8',
        shadow: 'rgba(60,44,20,0.4)',
        ink: { score: '#8A6530', pos: '#8A6530', name: '#5E4520', value: '#5E4520', label: '#86704C', quiet: '#A8957A' },
        chip: { fill: '#FFFDF7', ring: '#C79B5E', text: '#8A6530' },
        signature: '#A57934',
        light: true,
      };
  }
}

/** '#RRGGBB' or 'rgba(r,g,b,a)' with a new alpha -> 'rgba(...)' */
export function withA(color: string, a: number): string {
  const m = /^rgba?\(([^,]+),([^,]+),([^,)]+)/.exec(color.replace(/\s/g, ''));
  if (m) return `rgba(${m[1]},${m[2]},${m[3]},${a})`;
  const h = color.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/** the same colour with its alpha multiplied by k */
export function scaleA(color: string, k: number): string {
  const a = /,([\d.]+)\)$/.exec(color.replace(/\s/g, ''));
  return a ? withA(color, Math.min(1, +a[1] * k)) : color;
}
/** the same colour, fully transparent (gradients fade to this so they do not grey on the way) */
export const clear = (color: string) => withA(color, 0);
/** '#RRGGBB' -> [r, g, b] in 0..1 */
export const toRgb = rgb;
