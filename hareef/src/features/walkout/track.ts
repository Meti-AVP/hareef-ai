import { Platform } from 'react-native';

/**
 * Where the films' surfaces are, frame by frame (written by the Blender scenes, studio/blender/walkout_*.py):
 * the four banner faces in the tunnel, the card's rectangle and the two side screens on the stage. Coordinates are
 * shares of the 720 x 1280 film (0-1, origin top-left); a quad is TL, TR, BR, BL as its content reads.
 * The app draws each player's own marks on those surfaces with a projective transform, so they move with the
 * camera and swing with the cloth.
 */
export type Quad = [number, number, number, number, number, number, number, number];

export interface CorridorTrack {
  fps: number;
  frames: number;
  box: { aspect: number };
  /** per banner: one row per film frame, null while it is not on the film (or hidden behind a nearer banner);
   * a row is the quad (8 numbers), the light on the face (0-1) and how squarely it faces the camera (0-1) */
  banners: { kind: string; drop: number; frames: (number[] | null)[] }[];
}

export interface ArenaRow {
  card: Quad;
  screens: [Quad, Quad];
}
export interface ArenaTrack {
  fps: number;
  frames: number;
  static: boolean;
  rows: ArenaRow[];
}

export const FILM_W = 720;
export const FILM_H = 1280;
export const FPS = 30;

/** The film covers the screen (contentFit "cover"): the scale and offset from film shares to screen points. */
export function filmMap(W: number, H: number) {
  const k = Math.max(W / FILM_W, H / FILM_H);
  return { k, ox: (W - FILM_W * k) / 2, oy: (H - FILM_H * k) / 2, fw: FILM_W * k, fh: FILM_H * k };
}

/** the film frame shown at `ms` into a film (a little lead covers the hop from the JS clock to the UI thread) */
export function frameAt(ms: number, frames: number) {
  'worklet';
  const f = Math.floor((ms * FPS) / 1000 + 0.2);
  return Math.max(0, Math.min(frames - 1, f));
}

const KEY = Platform.OS === 'web' ? 'matrix3d' : 'matrix';

/**
 * The transform that lays a w x h view (origin top-left) onto a quad given in screen points: the square-to-quad
 * homography (Heckbert), as a 4 x 4 column-major matrix (CSS matrix3d on the web, RN `matrix` on iOS).
 */
export function quadTransform(q: number[], w: number, h: number) {
  'worklet';
  const x0 = q[0];
  const y0 = q[1];
  const x1 = q[2];
  const y1 = q[3];
  const x2 = q[4];
  const y2 = q[5];
  const x3 = q[6];
  const y3 = q[7];
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  let g = 0;
  let hh = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) > 1e-12) {
      g = (dx3 * dy2 - dx2 * dy3) / den;
      hh = (dx1 * dy3 - dx3 * dy1) / den;
    }
  }
  const a = (x1 - x0 + g * x1) / w;
  const b = (x3 - x0 + hh * x3) / h;
  const d = (y1 - y0 + g * y1) / w;
  const e = (y3 - y0 + hh * y3) / h;
  const gw = g / w;
  const hw = hh / h;
  const m = [a, d, 0, gw, b, e, 0, hw, 0, 0, 1, 0, x0, y0, 0, 1];
  return [{ [KEY]: m }] as unknown as { matrix: number[] }[];
}

/** film-share quad -> screen points */
export function toScreen(q: number[], k: number, ox: number, oy: number) {
  'worklet';
  const out = new Array(8);
  for (let i = 0; i < 8; i += 2) {
    out[i] = ox + q[i] * FILM_W * k;
    out[i + 1] = oy + q[i + 1] * FILM_H * k;
  }
  return out as number[];
}

/** a row's quad as an axis-aligned box: centre and size in screen points */
export function boxOf(q: number[]) {
  'worklet';
  const xs = [q[0], q[2], q[4], q[6]];
  const ys = [q[1], q[3], q[5], q[7]];
  const x0 = Math.min(xs[0], xs[1], xs[2], xs[3]);
  const x1 = Math.max(xs[0], xs[1], xs[2], xs[3]);
  const y0 = Math.min(ys[0], ys[1], ys[2], ys[3]);
  const y1 = Math.max(ys[0], ys[1], ys[2], ys[3]);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

/** an identity-ish transform that hides a layer (when its surface is not on the film) */
export const OFF = [{ scale: 0 }];
