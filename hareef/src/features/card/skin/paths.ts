/**
 * Every line of a card face as SVG path strings (no Skia here), so the Skia skin and the SVG fallback draw the same
 * card. Card units: 100 x 142.
 *
 * v2 layout (docs/DIRECTION_1219B.md, measured on studio/ref/round_b/fc_cards.png): the rating and position in the
 * leading top corner, extra positions as chips down the trailing side, the photo with its face on the face line
 * (a little toward the trailing side), the name at 97, six stats under it, the flag / governorate / club row at 126.
 */
import { CARD_FACE_X, FRAMING } from '@/features/photo/framing';
import {
  cage,
  circle,
  cornerArcs,
  cornerScrolls,
  diamond,
  girih,
  guilloche,
  khatam,
  khatamOutline,
  line,
  niche,
  outline,
  pitchCentre,
  type Pt,
  rays,
  ringPoints,
  rosette,
  UW,
} from '../geometry';
import type { CardFamily } from '../types';

export interface PathSet {
  card: string;
  rim: string;
  bevel: string;
  trim: string;
  trim2?: string;
  edge: string;
  shadow: string;
  /** main drawn ornament (fades out before the words) */
  orn?: string;
  /** accent ornament */
  orn2?: string;
  /** the niche behind the player: its window (filled), its line, and the lattice inside it */
  niche?: { fill: string; line: string; line2: string; lattice: string };
  /** corner pieces of the frame */
  frameOrn?: string;
  /** the jewel on the tip of the arch */
  apex?: string;
  /** the back: the mark's ring */
  mark?: { ring: string; cx: number; cy: number; r: number };
  /** Hareef elite */
  cageRing?: string;
  cageStruts?: string;
  cageNodes?: string;
  sparkFrom?: Pt[];
}

const MID = UW / 2;

/** The face line across the card: toward the trailing side (the rating owns the leading side). */
export const figureX = (rtl: boolean) => (rtl ? UW - CARD_FACE_X : CARD_FACE_X);

/** The photo's eye line (card units), for ornaments that centre on his head. */
const EYE_Y = FRAMING.eyeY;

export function pathSet(family: CardFamily, side: 'front' | 'back', rtl: boolean, rimW: number): PathSet {
  const dir = rtl ? -1 : 1;
  const fx = figureX(rtl);
  const front = side === 'front';
  const p: PathSet = {
    card: outline(0),
    rim: outline(rimW / 2),
    bevel: outline(rimW + 0.25),
    trim: outline(3.4),
    edge: outline(0.2),
    shadow: outline(0.5),
  };
  if (!front) p.mark = { ring: circle(MID, 58, 8.2), cx: MID, cy: 58, r: 2.9 };
  const cy = front ? EYE_Y + 4 : 58;
  const cx = front ? fx : MID;
  switch (family) {
    case 'level':
      // pitch geometry round his head, a fan of light lines behind it, corner arcs
      p.orn = pitchCentre(cx, cy, front ? 27 : 24) + ' ' + cornerArcs(3.4, 5);
      p.orn2 = front ? rays(cx, cy, 33, -Math.PI, 0, 31, 70) : undefined;
      p.trim2 = outline(2.6);
      p.apex = diamond(MID, 3.1, 1.25, 0.75);
      break;
    case 'rising':
      p.orn = rays(MID, 172, 27, (-5 * Math.PI) / 6, -Math.PI / 6, 70, 200) + ' ' + khatam(MID - 37 * dir, 76, 3.2) + ' ' + khatam(MID + 38 * dir, 88, 2.2);
      p.orn2 = front ? rosette(fx + 24 * dir, 36, 17) : rosette(MID, 58, 27);
      p.trim2 = outline(2.55);
      p.frameOrn = cornerScrolls(3.4, 0.62, !front);
      p.apex = khatam(MID, 4.5, 1.7, Math.PI / 8);
      break;
    case 'match':
      p.orn = line([-2, cy], [UW + 2, cy]) + ' ' + circle(cx, cy, 26) + ' ' + khatamOutline(cx, cy, 42, Math.PI / 8) + ' ' + circle(cx, cy, 0.9);
      p.apex = diamond(MID, 3.1, 1.2, 0.75);
      break;
    case 'scout':
      if (front) {
        p.niche = nicheSet(fx + 5 * dir, 31, 8.5, 30, 112);
        p.orn = guilloche(fx, EYE_Y, 23.5, 1.25, 12, 5) + ' ' + circle(fx, EYE_Y, 26.4) + ' ' + circle(fx, EYE_Y, 20.6);
      } else {
        p.orn = girih(12.5, 0, 6.5, 100, 140);
        p.orn2 = guilloche(MID, 58, 23, 1.4, 14, 6) + ' ' + circle(MID, 58, 26.2) + ' ' + circle(MID, 58, 19.6) + ' ' + guilloche(MID, 58, 14.6, 0.9, 10, 4);
      }
      p.trim2 = outline(4.2);
      p.frameOrn = cornerArcs(4.2, 4);
      p.apex = khatam(MID, 4.4, 1.6, Math.PI / 8);
      break;
    case 'elite': {
      if (front) {
        p.niche = nicheSet(fx + 5 * dir, 32, 8, 29, 112);
        // the gold rosette behind his trailing shoulder (our answer to the promo ornament)
        p.orn2 = rosette(fx + 25 * dir, 47, 20);
        p.orn = rays(fx + 25 * dir, 47, 24, 0, Math.PI * 2 - (Math.PI * 2) / 24, 21.5, 27);
      } else {
        p.orn = rosette(MID, 58, 30) + ' ' + circle(MID, 58, 34);
      }
      p.trim2 = outline(3.9);
      p.frameOrn = cornerScrolls(3.9, front ? 0.7 : 0.92, !front);
      p.apex = khatam(MID, 3.9, 2.3, Math.PI / 8) + ' ' + circle(MID, 3.9, 0.9);
      const c = cage(30, 5.5);
      p.cageRing = c.ring;
      p.cageStruts = c.struts;
      p.cageNodes = c.nodes.map(([x, y]) => circle(x, y, 0.45)).join(' ');
      p.sparkFrom = ringPoints(0.3, 48);
      break;
    }
  }
  return p;
}

function nicheSet(cx: number, half: number, yt: number, ys: number, yb: number) {
  return {
    fill: niche(cx, half, yt, ys, yb) + ' Z',
    line: niche(cx, half, yt, ys, yb),
    line2: niche(cx, half, yt, ys, yb, 1.6),
    lattice: girih(11, cx - half - 6, yt - 2, cx + half + 6, yb),
  };
}

/** The art's box in card units, and where it melts into the face (fadeA -> fadeB, under the name). */
export function artBox(ratio: number, fit: 'figure' | 'cutout' | 'photo', fx: number, bottom?: number, signed?: boolean) {
  if (fit === 'photo') {
    // the engine framed it already: its face line lands on ours. Like the reference, his chest melts into the card
    // before the name starts (dark ink on a dark shirt is unreadable); a signed name sits higher, so it ends sooner
    const fadeB = Math.min(signed ? 90 : 92, (bottom ?? FRAMING.outH) - 1.5);
    return { x: fx - FRAMING.faceX, y: 0, width: FRAMING.outW, height: FRAMING.outH, fadeA: fadeB - 18, fadeB };
  }
  if (fit === 'cutout') {
    const w = 94;
    const h = w / ratio;
    return { x: fx - w / 2, y: 100 - h, width: w, height: h, fadeA: 83, fadeB: 100 };
  }
  // the athlete renders: the head's top sits at 8.3% of the picture, its centre at 49% across
  const h = 1.12 * 142;
  const w = h * ratio;
  return { x: fx - 0.49 * w, y: 17 - 0.083 * h, width: w, height: h, fadeA: 80, fadeB: 99 };
}
