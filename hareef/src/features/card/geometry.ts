/**
 * The card's geometry, in card units: the card is 100 wide and 142 tall whatever its size on screen.
 * Everything here is a plain SVG path string (M, L, C, Z only, plus circles made of cubics), so the Skia skin and
 * the SVG fallback draw exactly the same lines.
 *
 * The silhouette is ours: a straight-sided card whose top edge rises into a Fatimid keel arch (the pointed arch of
 * Al-Aqmar and Al-Azhar in Cairo). The drawn ornaments are pitch geometry (centre circle, halfway line, corner arcs)
 * and Islamic line-work (the eight-point khatam, girih lattices, rosettes, guilloche bands).
 */
export const UW = 100;
export const UH = 142;
export const CARD_RATIO = UH / UW;

export type Pt = [number, number];
const r2 = (n: number) => Math.round(n * 100) / 100;
const P = (p: Pt) => `${r2(p[0])} ${r2(p[1])}`;
const { cos, sin, PI } = Math;

/** The height of the shoulders (the straight top edge either side of the arch). */
export const SHOULDER = 6;

/** The card's outline, inset by `i` units (negative grows it). Starts on the left side and runs clockwise. */
export function outline(i = 0): string {
  const x0 = i;
  const x1 = UW - i;
  const yb = UH - i;
  const T = SHOULDER + i;
  const A = i * 1.22;
  const r = Math.max(0.8, 9 - i);
  const half = 22 - i * 0.5;
  const c = UW / 2;
  const rise = T - A;
  const k = r * 0.5523;
  return [
    `M${P([x0, T + r])}`,
    `C${P([x0, T + r - k])} ${P([x0 + r - k, T])} ${P([x0 + r, T])}`,
    `L${P([c - half, T])}`,
    `C${P([c - half * 0.55, T])} ${P([c - half * 0.2, A + rise * 0.45])} ${P([c, A])}`,
    `C${P([c + half * 0.2, A + rise * 0.45])} ${P([c + half * 0.55, T])} ${P([c + half, T])}`,
    `L${P([x1 - r, T])}`,
    `C${P([x1 - r + k, T])} ${P([x1, T + r - k])} ${P([x1, T + r])}`,
    `L${P([x1, yb - r])}`,
    `C${P([x1, yb - r + k])} ${P([x1 - r + k, yb])} ${P([x1 - r, yb])}`,
    `L${P([x0 + r, yb])}`,
    `C${P([x0 + r - k, yb])} ${P([x0, yb - r + k])} ${P([x0, yb - r])}`,
    'Z',
  ].join(' ');
}

/* primitives ---------------------------------------------------------------------------------------------- */
export function poly(pts: Pt[], close = true): string {
  return pts.map((p, i) => (i ? 'L' : 'M') + P(p)).join(' ') + (close ? ' Z' : '');
}
export function line(a: Pt, b: Pt): string {
  return `M${P(a)} L${P(b)}`;
}
export function circle(cx: number, cy: number, r: number): string {
  const k = r * 0.5523;
  return (
    `M${P([cx + r, cy])} C${P([cx + r, cy + k])} ${P([cx + k, cy + r])} ${P([cx, cy + r])} ` +
    `C${P([cx - k, cy + r])} ${P([cx - r, cy + k])} ${P([cx - r, cy])} ` +
    `C${P([cx - r, cy - k])} ${P([cx - k, cy - r])} ${P([cx, cy - r])} ` +
    `C${P([cx + k, cy - r])} ${P([cx + r, cy - k])} ${P([cx + r, cy])} Z`
  );
}
/** n points on a circle (rot in radians, 0 = pointing right) */
export function regular(cx: number, cy: number, n: number, R: number, rot = 0): Pt[] {
  return Array.from({ length: n }, (_, i) => [cx + R * cos(rot + (i * 2 * PI) / n), cy + R * sin(rot + (i * 2 * PI) / n)] as Pt);
}
/** a star of n points, outer R, inner r */
export function starPts(cx: number, cy: number, n: number, R: number, r: number, rot = -PI / 2): Pt[] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const rr = i % 2 ? r : R;
    const a = rot + (i * PI) / n;
    return [cx + rr * cos(a), cy + rr * sin(a)] as Pt;
  });
}
/** the eight-point khatam: two squares, one turned 45 degrees */
export function khatam(cx: number, cy: number, R: number, rot = 0): string {
  return poly(regular(cx, cy, 4, R, rot)) + ' ' + poly(regular(cx, cy, 4, R, rot + PI / 4));
}
/** the khatam's outline only (the 16-sided star) */
export function khatamOutline(cx: number, cy: number, R: number, rot = 0): string {
  // the inner corners of two crossed squares of circumradius R sit at R * cos(45) / cos(22.5)
  return poly(starPts(cx, cy, 8, R, R * 0.7654, rot));
}
/** a circle whose radius waves: r = R + amp * sin(k t + phase) (the strands of a guilloche band) */
export function wave(cx: number, cy: number, R: number, amp: number, k: number, phase: number, n = 240): string {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 2 * PI;
    const r = R + amp * sin(k * t + phase);
    pts.push([cx + r * cos(t), cy + r * sin(t)]);
  }
  return poly(pts);
}
/** a lens-shaped petal from radius r1 to r2 along angle a, `w` wide (radians at the waist) */
function petal(cx: number, cy: number, a: number, r1: number, r2: number, w: number): string {
  const p1: Pt = [cx + r1 * cos(a), cy + r1 * sin(a)];
  const p2: Pt = [cx + r2 * cos(a), cy + r2 * sin(a)];
  const rm = (r1 + r2) / 2;
  const c1: Pt = [cx + rm * cos(a - w), cy + rm * sin(a - w)];
  const c2: Pt = [cx + rm * cos(a + w), cy + rm * sin(a + w)];
  return `M${P(p1)} C${P(c1)} ${P(c1)} ${P(p2)} C${P(c2)} ${P(c2)} ${P(p1)} Z`;
}

/* compositions ---------------------------------------------------------------------------------------------- */

/** A medallion: rings, a 16-point star, the khatam, an 8-point star and 16 petals. */
export function rosette(cx: number, cy: number, R: number): string {
  const parts = [
    circle(cx, cy, R),
    circle(cx, cy, R * 0.955),
    poly(starPts(cx, cy, 16, R * 0.93, R * 0.8)),
    khatam(cx, cy, R * 0.72, PI / 8),
    poly(regular(cx, cy, 8, R * 0.47, PI / 8)),
    poly(starPts(cx, cy, 8, R * 0.45, R * 0.27)),
    circle(cx, cy, R * 0.16),
  ];
  for (let i = 0; i < 8; i++) parts.push(petal(cx, cy, -PI / 2 + PI / 8 + (i * PI) / 4, R * 0.5, R * 0.86, 0.13));
  return parts.join(' ');
}

/** A banknote-style guilloche band: strands of waving circles, phases spread over half a wave. */
export function guilloche(cx: number, cy: number, R: number, amp: number, k: number, strands = 5): string {
  const parts: string[] = [];
  for (let s = 0; s < strands; s++) parts.push(wave(cx, cy, R, amp, k, (s / strands) * PI));
  return parts.join(' ');
}

/** The girih lattice: khatam stars on a square grid whose points touch, leaving crosses between them. */
export function girih(s: number, x0: number, y0: number, x1: number, y1: number): string {
  const parts: string[] = [];
  for (let y = y0; y <= y1 + 0.01; y += s)
    for (let x = x0; x <= x1 + 0.01; x += s) {
      parts.push(khatamOutline(x, y, s * 0.5, 0));
      parts.push(poly(regular(x, y, 8, s * 0.2, PI / 8)));
    }
  return parts.join(' ');
}

/** Rays from a point, between angles a0..a1 (radians), from r0 to r1. */
export function rays(cx: number, cy: number, n: number, a0: number, a1: number, r0: number, r1: number): string {
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    parts.push(line([cx + r0 * cos(a), cy + r0 * sin(a)], [cx + r1 * cos(a), cy + r1 * sin(a)]));
  }
  return parts.join(' ');
}

/** Pitch geometry seen from above: halfway line, centre circle and spot, and a fine dial of ticks around it. */
export function pitchCentre(cx: number, cy: number, R: number, ticks = 64): string {
  const parts = [line([-2, cy], [UW + 2, cy]), circle(cx, cy, R), circle(cx, cy, 0.9)];
  for (let i = 0; i < ticks; i++) {
    const a = (i * 2 * PI) / ticks;
    const long = i % 8 === 0;
    const r0 = R + 1.6;
    const r1 = R + (long ? 3.6 : 2.5);
    parts.push(line([cx + r0 * cos(a), cy + r0 * sin(a)], [cx + r1 * cos(a), cy + r1 * sin(a)]));
  }
  return parts.join(' ');
}

/** Corner arcs (the corner-flag quarter circles) inside a frame inset by `i` units. */
export function cornerArcs(i: number, r: number): string {
  const T = SHOULDER + i;
  const x0 = i;
  const x1 = UW - i;
  const yb = UH - i;
  const k = r * 0.5523;
  return [
    `M${P([x0, T + r])} C${P([x0 + k, T + r])} ${P([x0 + r, T + k])} ${P([x0 + r, T])}`,
    `M${P([x1, T + r])} C${P([x1 - k, T + r])} ${P([x1 - r, T + k])} ${P([x1 - r, T])}`,
    `M${P([x0, yb - r])} C${P([x0 + k, yb - r])} ${P([x0 + r, yb - k])} ${P([x0 + r, yb])}`,
    `M${P([x1, yb - r])} C${P([x1 - k, yb - r])} ${P([x1 - r, yb - k])} ${P([x1 - r, yb])}`,
  ].join(' ');
}

/* the arabesque corner piece ------------------------------------------------------------------------------ */
type Cmd = { c: 'M' | 'L' | 'C' | 'Z'; p: Pt[] };
/**
 * One corner, drawn in a local frame: the inner corner of the frame at (0,0), the edges running +x and +y.
 * A double bracket that follows the corner, a curl at each end, a jewel on the diagonal and a leaf pointing in.
 */
const CORNER: Cmd[][] = [
  // the outer bracket with its curl at the top end
  [
    { c: 'M', p: [[1.4, 15]] },
    { c: 'C', p: [[1.4, 7], [7, 1.4], [15, 1.4]] },
    { c: 'C', p: [[18.6, 1.4], [20.4, 3.2], [19.8, 5.1]] },
    { c: 'C', p: [[19.3, 6.6], [17.1, 6.9], [16.3, 5.7]] },
    { c: 'C', p: [[15.7, 4.8], [16.3, 3.8], [17.3, 4.0]] },
  ],
  // ...and its curl at the side end
  [
    { c: 'M', p: [[1.4, 15]] },
    { c: 'C', p: [[1.4, 18.6], [3.2, 20.4], [5.1, 19.8]] },
    { c: 'C', p: [[6.6, 19.3], [6.9, 17.1], [5.7, 16.3]] },
    { c: 'C', p: [[4.8, 15.7], [3.8, 16.3], [4.0, 17.3]] },
  ],
  // the inner bracket
  [
    { c: 'M', p: [[3.6, 12.4]] },
    { c: 'C', p: [[3.6, 7.4], [7.4, 3.6], [12.4, 3.6]] },
  ],
  // the jewel on the diagonal
  [
    { c: 'M', p: [[6.4, 4.5]] },
    { c: 'L', p: [[8.3, 6.4]] },
    { c: 'L', p: [[6.4, 8.3]] },
    { c: 'L', p: [[4.5, 6.4]] },
    { c: 'Z', p: [] },
  ],
  // a leaf pointing into the card
  [
    { c: 'M', p: [[9.2, 9.2]] },
    { c: 'C', p: [[11.6, 9.6], [13.2, 11.2], [14.2, 14.2]] },
    { c: 'C', p: [[11.2, 13.2], [9.6, 11.6], [9.2, 9.2]] },
    { c: 'Z', p: [] },
  ],
];

function emit(cmds: Cmd[][], tf: (p: Pt) => Pt): string {
  return cmds
    .map((sub) => sub.map((c) => (c.c === 'Z' ? 'Z' : c.c + c.p.map((p) => P(tf(p))).join(' '))).join(' '))
    .join(' ');
}

/**
 * Arabesque corners inside a frame inset by `i` units, `scale` sized. `top`: also the two top corners (the
 * front keeps them off, the Score owns the leading top corner and the arch crowns the top).
 */
export function cornerScrolls(i: number, scale = 1, top = true): string {
  const T = SHOULDER + i;
  const x0 = i;
  const x1 = UW - i;
  const yb = UH - i;
  const s = scale;
  return [
    top ? emit(CORNER, ([x, y]) => [x0 + x * s, T + y * s]) : '',
    top ? emit(CORNER, ([x, y]) => [x1 - x * s, T + y * s]) : '',
    emit(CORNER, ([x, y]) => [x0 + x * s, yb - y * s]),
    emit(CORNER, ([x, y]) => [x1 - x * s, yb - y * s]),
  ].join(' ');
}

/** A small diamond (a jewel) at x,y. */
export function diamond(x: number, y: number, r: number, squash = 1): string {
  return poly([
    [x, y - r],
    [x + r * squash, y],
    [x, y + r],
    [x - r * squash, y],
  ]);
}

/* the cage of light (Hareef elite) ------------------------------------------------------------------------ */
/**
 * Points along the outline inset by `i`, `n` of them, spaced evenly by length (approximated by sampling the
 * straight edges and the arch). Used for the cage and the sparks; computed once.
 */
export function ringPoints(i: number, n: number): Pt[] {
  // sample the outline densely by evaluating its pieces, then pick n points evenly by arc length
  const dense: Pt[] = [];
  const T = SHOULDER + i;
  const A = i * 1.22;
  const r = Math.max(0.8, 9 - i);
  const half = 22 - i * 0.5;
  const c = UW / 2;
  const x0 = i;
  const x1 = UW - i;
  const yb = UH - i;
  const rise = T - A;
  const bez = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps: number) => {
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      dense.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      ]);
    }
  };
  const seg = (a: Pt, b: Pt, steps: number) => {
    for (let s = 0; s < steps; s++) dense.push([a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps]);
  };
  const k = r * 0.5523;
  bez([x0, T + r], [x0, T + r - k], [x0 + r - k, T], [x0 + r, T], 12);
  seg([x0 + r, T], [c - half, T], 20);
  bez([c - half, T], [c - half * 0.55, T], [c - half * 0.2, A + rise * 0.45], [c, A], 20);
  bez([c, A], [c + half * 0.2, A + rise * 0.45], [c + half * 0.55, T], [c + half, T], 20);
  seg([c + half, T], [x1 - r, T], 20);
  bez([x1 - r, T], [x1 - r + k, T], [x1, T + r - k], [x1, T + r], 12);
  seg([x1, T + r], [x1, yb - r], 80);
  bez([x1, yb - r], [x1, yb - r + k], [x1 - r + k, yb], [x1 - r, yb], 12);
  seg([x1 - r, yb], [x0 + r, yb], 60);
  bez([x0 + r, yb], [x0 + r - k, yb], [x0, yb - r + k], [x0, yb - r], 12);
  seg([x0, yb - r], [x0, T + r], 80);
  const lens = [0];
  for (let j = 1; j < dense.length; j++) lens.push(lens[j - 1] + Math.hypot(dense[j][0] - dense[j - 1][0], dense[j][1] - dense[j - 1][1]));
  const total = lens[lens.length - 1] + Math.hypot(dense[0][0] - dense[dense.length - 1][0], dense[0][1] - dense[dense.length - 1][1]);
  const out: Pt[] = [];
  let j = 0;
  for (let q = 0; q < n; q++) {
    const target = (q / n) * total;
    while (j < lens.length - 1 && lens[j + 1] < target) j++;
    out.push(dense[j]);
  }
  return out;
}

/**
 * The cage: a band of triangles between the card's edge and a contour `gap` units outside it, with a second,
 * sparser ring of struts further out. Returns the lines and the vertices.
 */
export function cage(n = 30, gap = 5.5): { ring: string; struts: string; nodes: Pt[] } {
  const inner = ringPoints(0.6, n);
  const outer = ringPoints(-gap, n);
  const far = ringPoints(-gap * 1.7, Math.round(n / 2));
  const struts: string[] = [];
  for (let q = 0; q < n; q++) {
    const a = outer[q];
    struts.push(line(inner[q], a));
    struts.push(line(a, inner[(q + 1) % n]));
  }
  for (let q = 0; q < far.length; q++) {
    struts.push(line(far[q], outer[(q * 2) % n]));
    struts.push(line(far[q], outer[(q * 2 + 1) % n]));
    struts.push(line(far[q], far[(q + 1) % far.length]));
  }
  return { ring: poly(outer), struts: struts.join(' '), nodes: [...outer, ...far] };
}

/* the niche (v2) ---------------------------------------------------------------------------------------------- */
/**
 * A keel-arched window (the mihrab niche of Cairo's Fatimid mosques): straight sides from `yb` up to `ys`, then the
 * keel arch rising to its point at `yt`. Inset by `i` (a second, inner line).
 */
export function niche(cx: number, half: number, yt: number, ys: number, yb: number, i = 0): string {
  const x0 = cx - half + i;
  const x1 = cx + half - i;
  const t = yt + i * 1.25;
  const s = ys + i * 0.3;
  const h = half - i;
  return [
    `M${P([x0, yb])}`,
    `L${P([x0, s])}`,
    `C${P([x0, s - (s - t) * 0.55])} ${P([cx - h * 0.42, t + (s - t) * 0.22])} ${P([cx, t])}`,
    `C${P([cx + h * 0.42, t + (s - t) * 0.22])} ${P([x1, s - (s - t) * 0.55])} ${P([x1, s])}`,
    `L${P([x1, yb])}`,
  ].join(' ');
}
