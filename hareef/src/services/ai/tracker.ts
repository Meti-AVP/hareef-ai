/**
 * Tap-to-pick + a small SORT-style single-target tracker for the "tag yourself" flow.
 * Pure TypeScript (no RN imports) so it can be unit-tested anywhere.
 *
 * Conventions: every box is normalized to the video frame (0..1), `x,y` = top-left corner, `w,h` = size.
 * `TrackPoint` (src/types.ts) uses the same convention; the lime ring is drawn at the feet
 * (center-x, bottom) of the interpolated box.
 */
import type { TrackPoint } from '@/types';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
  /** mean torso RGB (jersey colour), 0..255 */
  c?: number[];
}

export type PickResult =
  | { kind: 'ok'; box: Box; others: Box[] }
  | { kind: 'none'; others: Box[] }
  | { kind: 'multiple'; candidates: Box[]; others: Box[] };

const cx = (b: Box) => b.x + b.w / 2;
const cy = (b: Box) => b.y + b.h / 2;

export function iou(a: Pick<Box, 'x' | 'y' | 'w' | 'h'>, b: Pick<Box, 'x' | 'y' | 'w' | 'h'>) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const u = a.w * a.h + b.w * b.h - inter;
  return u > 0 ? inter / u : 0;
}

/** chromaticity distance between two jersey colours (0 = same hue), robust to lighting */
function colorDist(a?: number[], b?: number[]) {
  if (!a || !b) return 0.08;
  const sa = a[0] + a[1] + a[2] + 1;
  const sb = b[0] + b[1] + b[2] + 1;
  const dr = a[0] / sa - b[0] / sb;
  const dg = a[1] / sa - b[1] / sb;
  const db = a[2] / sa - b[2] / sb;
  const chroma = Math.sqrt(dr * dr + dg * dg + db * db);
  const light = Math.abs(sa - sb) / 765;
  return chroma + light * 0.25;
}

/**
 * Picks the detected person under the user's tap.
 * `aspect` = frame width / height (distances are measured in frame-height units so they are isotropic).
 */
export function pickAtTap(boxes: Box[], tap: { x: number; y: number }, aspect: number, precise = false): PickResult {
  const people = boxes.filter((b) => b.h > 0.035 && b.score >= 0.25);
  if (!people.length) return { kind: 'none', others: [] };
  const scored = people.map((b) => {
    const mx = b.w * 0.22;
    const my = b.h * 0.08;
    const inside = tap.x >= b.x - mx && tap.x <= b.x + b.w + mx && tap.y >= b.y - my && tap.y <= b.y + b.h + my;
    const dx = (tap.x - cx(b)) * aspect;
    const dy = (tap.y - cy(b)) * 0.8; // vertical offsets inside a body are expected
    const centre = Math.sqrt(dx * dx + dy * dy) / b.h;
    // distance from the tap to the box edge (0 if inside), in units of box height
    const ex = Math.max(b.x - tap.x, 0, tap.x - (b.x + b.w)) * aspect;
    const ey = Math.max(b.y - tap.y, 0, tap.y - (b.y + b.h));
    const edge = Math.sqrt(ex * ex + ey * ey) / b.h;
    return { b, inside, centre, edge };
  });
  const inside = scored.filter((s) => s.inside).sort((a, z) => a.centre - z.centre);
  const others = (exclude: Box[]) => people.filter((p) => !exclude.includes(p));
  if (inside.length >= 2) {
    const [a, z] = inside;
    const overlapping = iou(a.b, z.b) > 0.12 || Math.abs(cx(a.b) - cx(z.b)) * aspect < Math.max(a.b.w, z.b.w) * aspect * 0.9;
    if (overlapping && z.centre - a.centre < (precise ? 0.07 : 0.22)) {
      const candidates = inside.filter((s) => s.centre - a.centre < 0.3).map((s) => s.b);
      return { kind: 'multiple', candidates, others: others(candidates) };
    }
    return { kind: 'ok', box: a.b, others: others([a.b]) };
  }
  if (inside.length === 1) return { kind: 'ok', box: inside[0].b, others: others([inside[0].b]) };
  const near = [...scored].sort((a, z) => a.edge - z.edge)[0];
  if (near && near.edge < 0.32) return { kind: 'ok', box: near.b, others: others([near.b]) };
  return { kind: 'none', others: people };
}

export interface TrackStep {
  t: number;
  matched: Box | null;
  lost: boolean;
}

/**
 * Constant-velocity single-target tracker with a SORT-like association cost:
 * centre distance (in body heights) + size consistency + jersey colour − IoU.
 */
export class PersonTracker {
  points: TrackPoint[] = [];
  private box: Box;
  private t: number;
  private vx = 0; // centre velocity, frame-widths / s
  private vy = 0;
  private misses = 0;
  private color?: number[];
  constructor(
    init: Box,
    t0: number,
    private aspect: number,
    /** stop when nobody matched for this long (s): avoids identity switches after cuts / whip-pans */
    private maxGap = 0.9,
  ) {
    this.box = { ...init };
    this.t = t0;
    this.color = init.c ? [...init.c] : undefined;
    this.points.push(toPoint(t0, init));
  }

  get lastBox() {
    return this.box;
  }
  get missCount() {
    return this.misses;
  }

  /** predicted box at time t */
  predict(t: number): Box {
    const dt = Math.max(0, t - this.t);
    const damp = Math.min(1, 0.85 ** this.misses);
    const ncx = cx(this.box) + this.vx * dt * damp;
    const ncy = cy(this.box) + this.vy * dt * damp;
    return { ...this.box, x: ncx - this.box.w / 2, y: ncy - this.box.h / 2 };
  }

  /** square region of interest around the prediction (normalized), used to "zoom" the detector */
  roiFor(t: number) {
    const p = this.predict(t);
    const side = Math.min(1, Math.max(0.42, p.h * (3.4 + this.misses * 0.8))); // in frame heights
    const w = Math.min(1, side / this.aspect);
    const h = side;
    return { x: cx(p) - w / 2, y: cy(p) - h / 2, w, h };
  }

  update(t: number, boxes: Box[]): TrackStep {
    const p = this.predict(t);
    // re-acquiring after misses needs stronger evidence (scene cuts / whip-pans cause identity switches)
    const gateDist = Math.min(1.6, 1.05 + this.misses * 0.35);
    const gateSize = this.misses >= 2 ? 0.35 : 0.75;
    const gateColor = this.misses >= 2 ? 0.1 : this.misses > 0 ? 0.16 : 0.24;
    let best: Box | null = null;
    let bestCost = Infinity;
    for (const b of boxes) {
      if (b.score < 0.2 || b.h < 0.025) continue;
      const dx = (cx(b) - cx(p)) * this.aspect;
      const dy = cy(b) - cy(p);
      const d = Math.sqrt(dx * dx + dy * dy) / Math.max(p.h, 0.04);
      const s = Math.abs(Math.log(b.h / Math.max(p.h, 1e-3)));
      const col = colorDist(b.c, this.color);
      const ov = iou(b, p);
      // a strong geometric match (same place, same size) is trusted even if the jersey colour sample drifted
      const geometric = ov >= 0.45 && s <= 0.3;
      if (d > gateDist || s > gateSize || (col > gateColor && !geometric)) continue;
      const cost = d + s * 0.9 + Math.min(col, 0.3) * 3 - ov * 0.6 - b.score * 0.15;
      if (cost < bestCost) {
        bestCost = cost;
        best = b;
      }
    }
    const dt = Math.max(1e-3, t - this.t);
    if (!best) {
      this.misses += 1;
      return { t, matched: null, lost: t - this.t >= this.maxGap - 1e-6 };
    }
    // velocity (EMA) and smoothed box
    const nvx = (cx(best) - cx(this.box)) / dt;
    const nvy = (cy(best) - cy(this.box)) / dt;
    this.vx = this.points.length > 1 ? this.vx * 0.45 + nvx * 0.55 : nvx;
    this.vy = this.points.length > 1 ? this.vy * 0.45 + nvy * 0.55 : nvy;
    const a = 0.7; // responsiveness of the box smoothing
    const sm: Box = {
      ...best,
      w: this.box.w * (1 - a) + best.w * a,
      h: this.box.h * (1 - a) + best.h * a,
      x: 0,
      y: 0,
    };
    const scx = cx(this.box) * (1 - a - 0.15) + cx(best) * (a + 0.15);
    const sbottom = (this.box.y + this.box.h) * (1 - a - 0.15) + (best.y + best.h) * (a + 0.15);
    sm.x = scx - sm.w / 2;
    sm.y = sbottom - sm.h;
    if (best.c && this.color) this.color = this.color.map((v, i) => v * 0.7 + best!.c![i] * 0.3);
    this.box = sm;
    this.t = t;
    this.misses = 0;
    this.points.push(toPoint(t, sm));
    return { t, matched: sm, lost: false };
  }
}

const r4 = (v: number) => Math.round(v * 10000) / 10000;
export const toPoint = (t: number, b: Box): TrackPoint => ({ t: Math.round(t * 1000) / 1000, x: r4(b.x), y: r4(b.y), w: r4(b.w), h: r4(b.h) });

/** Sampling plan for a tracking segment: ≤ maxFrames frames, ≥ minStep apart. */
export function samplingPlan(t0: number, tEnd: number, maxFrames = 40, minStep = 0.3) {
  const len = Math.max(0, tEnd - t0);
  const step = Math.max(minStep, len / maxFrames);
  const times: number[] = [];
  for (let t = t0 + step; t <= tEnd + 1e-6 && times.length < maxFrames; t += step) times.push(Math.round(t * 1000) / 1000);
  return { step, times };
}

/**
 * Linear interpolation of a track at time t. Returns null outside the track or across gaps
 * (no detection for more than `maxGap` seconds), so the ring never floats over the wrong place.
 */
export function boxAt(track: TrackPoint[] | undefined, t: number, maxGap = 0.75): TrackPoint | null {
  'worklet';
  if (!track || !track.length) return null;
  const first = track[0];
  const last = track[track.length - 1];
  if (t < first.t - 0.05 || t > last.t + 0.2) return null;
  if (t <= first.t) return first;
  if (t >= last.t) return last;
  let lo = 0;
  let hi = track.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (track[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = track[lo];
  const b = track[hi];
  if (b.t - a.t > maxGap) return null;
  const k = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k };
}

/** Merge per-marker tracks into one timeline: each marker owns [its t, next marker t). */
export function mergeTracks(segments: { t: number; points: TrackPoint[] }[]): TrackPoint[] {
  const sorted = [...segments].sort((a, b) => a.t - b.t);
  const out: TrackPoint[] = [];
  sorted.forEach((s, i) => {
    const end = i + 1 < sorted.length ? sorted[i + 1].t : Infinity;
    s.points.forEach((p) => {
      if (p.t >= s.t - 1e-3 && p.t < end - 1e-3) out.push(p);
    });
  });
  return out;
}

/** Seconds covered by a track (sum of contiguous spans). */
export function trackCoverage(track: TrackPoint[], maxGap = 0.75) {
  let total = 0;
  for (let i = 1; i < track.length; i++) {
    const d = track[i].t - track[i - 1].t;
    if (d <= maxGap) total += d;
  }
  return total;
}
