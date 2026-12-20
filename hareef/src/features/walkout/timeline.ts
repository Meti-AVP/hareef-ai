/**
 * The walkout is one clock (ms since the box was opened). Every layer is a pure function of it, so the whole thing
 * can be read, tuned, frozen on any frame (web preview: `?at=ms`) and skipped by running the clock out.
 * While a film plays, the clock follows the film's own time (Walkout's conductor), so what the app draws over a
 * film (banner faces, the card, the screens) stays locked to it.
 *
 * Three tiers, as in FC (docs/DIRECTION_1219B.md): the full walkout for big moments, a shorter "board" reveal for
 * normal ratings (the stage and the card, no tunnel), a quick reveal for small changes.
 *
 * Full walkout (after the founder's 40 s reference clip, our own art), ms:
 *   0       white from the box fades; the tunnel film: the camera dollies in, a silhouette walks away
 *   3000    banner 1 drops in and swings: his position             (haptic when it catches)
 *   5000    banner 2: his governorate
 *   7000    banner 3: his age group (birth year)
 *   9000    banner 4: his club, seen from the side, the corridor of banners behind
 *   11500   flash, cut to the stage, tight on an empty slot          S = 11500
 *   S+150   a mesh of light lines draws the card; S+1050 its facets fill; the card is solid at S+1600
 *   S+1500  stats and the emblem row first
 *   S+1800  the camera pulls back (film) and the stage lights up; the Score counts up (S+2000 .. S+4500)
 *   S+3550  the side screens wake: Score + position, club + governorate
 *   S+4900  his photo lands on the card
 *   S+6000  [upgrade] the card spins, a halo flares, it lands as its family; the Score counts up again
 *   S+8800  the walk-in film (his kit): the camera trucks to his mark as he walks in, he celebrates toward us,
 *           then it pushes in and he stands big beside the card, which settles smaller at the top of the trailing side
 *   S+12100 his title under the card; S+12300 the actions rise (the push-in lands at S+12730)
 *   end     the actions rise; the last seconds of the walk-in loop for the final hold; drag to turn the card
 */

export type Tier = 'full' | 'board' | 'quick';
export type FilmKey = 'tunnel' | 'main' | 'loop' | 'walkin';

/** film lengths (ms) and fixed beats inside the films (from studio/blender/walkout_corridor.py and walkout_arena.py) */
export const FILM = {
  tunnel: 11500,
  /** corridor shots: A dolly 0-3000, banners at 3000 / 5000 / 7000 / 9000 (cuts), end 11500 */
  shots: [0, 3000, 5000, 7000, 9000] as const,
  /** when each banner's wires catch it (the jolt), ms into the tunnel film */
  bannerCatch: [3500, 5500, 7500, 9433] as const,
  main: 8800,
  /** inside the main film: tight hold, pull-back, the screens wake */
  pull: [1800, 4600] as const,
  screensWake: 3550,
  loop: 4000,
  walkin: 8000,
  /** the walk-in's looping tail (ms into the walk-in film) */
  walkLoop: [4000, 8000] as const,
} as const;

export interface Count {
  from: number;
  to: number;
  at: number;
  end: number;
}

export interface Plan {
  tier: Tier;
  /** when the stage starts (the tunnel film before it, in the full tier) */
  stage: number;
  /** films on the clock: [key, start, length]; a film whose length is Infinity loops to the end */
  films: { key: FilmKey; start: number; dur: number; sync: boolean }[];
  mesh: [number, number];
  fill: [number, number];
  solid: [number, number];
  stats: [number, number];
  screens: [number, number];
  art: [number, number];
  counts: Count[];
  spin: [number, number] | null;
  halo: [number, number];
  walkin: number | null;
  /** the flash at the cut (centre time) */
  flash: number | null;
  actions: number;
  end: number;
  /** the card follows the main film's camera (true) or sits at the wide position (quick tier) */
  follow: boolean;
}

/** Which show a rating gets: the full walkout for an upgrade, a first card or a big jump; the board for a normal
 * rise; a quick reveal for a small change or a drop. */
export function tierFor(before: number, after: number, upgrade: boolean): Tier {
  const d = after - before;
  if (upgrade || before <= 0 || d >= 8) return 'full';
  if (d >= 2) return 'board';
  return 'quick';
}

/** up to this many points the Score climbs one felt point at a time; more than that rolls */
export const TICK_MAX = 8;

export function plan(tier: Tier, before: number, after: number, upgrade: boolean): Plan {
  const first = before <= 0;
  // the first count builds the card he had (the old family, his old Score); after the spin the second count climbs
  // to the new Score. Without an upgrade (or on his first card) one count goes all the way.
  const twoCounts = upgrade && !first && after > before;
  const mid = twoCounts ? before : after;
  const rollFrom = Math.max(0, mid - 30);

  if (tier === 'quick') {
    const from = Math.min(before, after);
    const counts: Count[] = [{ from, to: after, at: 900, end: 900 + Math.max(500, Math.min(TICK_MAX, after - from) * 160) }];
    return {
      tier, stage: 0, films: [{ key: 'loop', start: 0, dur: Infinity, sync: false }],
      mesh: [0, 450], fill: [450, 650], solid: [580, 820], stats: [700, 1000], screens: [500, 900], art: [750, 1150],
      counts, spin: null, halo: [1150, 1900], walkin: null, flash: null, actions: 1900, end: 2400, follow: false,
    };
  }

  const S = tier === 'full' ? FILM.tunnel : 0;
  const counts: Count[] = [{ from: rollFrom, to: mid, at: S + 2000, end: S + 4500 }];
  let spin: [number, number] | null = null;
  let halo: [number, number] = [S + 5450, S + 6600];
  if (upgrade) {
    spin = [S + 6000, S + 7600];
    halo = [S + 7250, S + 8600];
    if (twoCounts) {
      const d = after - before;
      counts.push({ from: before, to: after, at: S + 7800, end: S + 7800 + (d <= TICK_MAX ? d * 170 + 150 : 1100) });
    }
  }
  const films: Plan['films'] = [];
  if (tier === 'full') films.push({ key: 'tunnel', start: 0, dur: FILM.tunnel, sync: true });
  films.push({ key: 'main', start: S, dur: FILM.main, sync: true });
  const W = S + FILM.main;
  let actions: number;
  let end: number;
  if (tier === 'full') {
    films.push({ key: 'walkin', start: W, dur: Infinity, sync: true });
    // the actions rise as the camera lands on the hold (walk-in film 3.9 s); the clock stops just after the loop starts
    actions = W + 3500;
    end = W + FILM.walkLoop[0] + 100;
  } else {
    films.push({ key: 'loop', start: W, dur: Infinity, sync: false });
    actions = (spin ? Math.max(spin[1], counts[counts.length - 1].end) : S + 5800) + 500;
    end = actions + 600;
  }
  return {
    tier, stage: S, films,
    mesh: [S + 150, S + 1050], fill: [S + 1050, S + 1450], solid: [S + 1250, S + 1650], stats: [S + 1500, S + 1950],
    screens: [S + FILM.screensWake + 150, S + FILM.screensWake + 650], art: [S + 4900, S + 5550],
    counts, spin, halo, walkin: tier === 'full' ? W : null, flash: tier === 'full' ? S : null, actions, end, follow: true,
  };
}

/** The Score shown at clock `t`. */
export function scoreAt(t: number, p: Plan) {
  'worklet';
  const cs = p.counts;
  if (t < cs[0].at) return cs[0].from;
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i];
    const next = i + 1 < cs.length ? cs[i + 1] : null;
    if (t < c.at) return cs[i - 1] ? cs[i - 1].to : c.from;
    if (t < c.end) {
      const d = c.to - c.from;
      const k = (t - c.at) / (c.end - c.at);
      if (d <= 0) return c.to;
      if (d <= TICK_MAX) return c.from + Math.min(d, Math.floor(k * d) + 1);
      // a roll that slows into the last points (56, 75, 82, 83 ... 88 in the reference)
      return c.from + Math.round(d * (1 - Math.pow(1 - k, 3.4)));
    }
    if (!next || t < next.at) return c.to;
  }
  return cs[cs.length - 1].to;
}

/** When each felt point lands (ms), for the haptics: the last points of a roll, every point of a short climb. */
export function tickTimes(p: Plan) {
  const out: number[] = [];
  for (const c of p.counts) {
    const d = c.to - c.from;
    if (d <= 0) continue;
    if (d <= TICK_MAX) {
      for (let i = 0; i < d; i++) out.push(c.at + (i / d) * (c.end - c.at));
      continue;
    }
    // the roll: one tick as each of the last 6 points lands
    for (let n = d - 5; n <= d; n++) out.push(c.at + (1 - Math.pow(1 - n / d, 1 / 3.4)) * (c.end - c.at));
  }
  return out;
}

export function seg(t: number, a: number, b: number) {
  'worklet';
  return Math.max(0, Math.min(1, (t - a) / (b - a)));
}
export function outCubic(p: number) {
  'worklet';
  return 1 - Math.pow(1 - p, 3);
}
export function outBack(p: number) {
  'worklet';
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}
export function inOutCubic(p: number) {
  'worklet';
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}
