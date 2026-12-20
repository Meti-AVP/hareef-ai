import type { VideoPlayer } from 'expo-video';

import { isDemoVideo } from '@/data/media';
import { captureFrameB64 } from '@/services/ai/frames';
import { type AiMode, demoBoxesAt } from '@/services/ai/tagging';
import type { Box } from '@/services/ai/tracker';
import { detectPersons, waitUntilReady } from '@/services/ai/vision';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const people = (boxes: Box[]) => boxes.filter((b) => b.h > 0.035 && b.score >= 0.25);

export interface FrameScan {
  boxes: Box[];
  mode: AiMode;
  /** inference time of the on-device model, when it ran */
  ms?: number;
}

/**
 * Everyone in the frame at time `t`, to show as brackets before the player taps.
 * Runs the on-device detector when it is ready; otherwise falls back to the cached detections of the bundled
 * clips (offline mode) or to nothing (the player then places the ring by hand).
 */
export async function scanFrame(args: { video: string; videoUri?: string | null; player?: VideoPlayer | null; t: number; waitMs?: number }): Promise<FrameScan> {
  const { video, t } = args;
  const started = Date.now();
  const ok = await waitUntilReady(args.waitMs ?? (isDemoVideo(video) ? 2500 : 9000));
  if (ok) {
    try {
      const frame = await captureFrameB64({ player: args.player, videoUri: args.videoUri, t });
      const r = await detectPersons(frame, { mode: 'deep', timeoutMs: 12000 });
      const spent = Date.now() - started;
      if (spent < 700) await wait(700 - spent);
      return { boxes: people(r.boxes), mode: 'live', ms: Math.round(r.ms) };
    } catch {
      // fall through to the offline path
    }
  }
  if (isDemoVideo(video)) {
    const spent = Date.now() - started;
    if (spent < 900) await wait(900 - spent);
    return { boxes: people(demoBoxesAt(video, t)), mode: 'demo' };
  }
  return { boxes: [], mode: 'manual' };
}

/**
 * Where "tag yourself" opens each bundled clip: a moment with the players clearly in frame and a long run ahead
 * of them (found by running the tracker over the cached detections), instead of whatever the first frame shows.
 */
export const OPEN_AT: Record<string, number> = { match_sideline: 5, stadium_night: 5.4 };

const chroma = (c: number[]) => {
  const s = c[0] + c[1] + c[2] + 1;
  return [c[0] / s, c[1] / s, c[2] / s];
};

/**
 * A last look at a finished track before the player is asked "is this you?".
 * The tracker lets its idea of the jersey drift a little every frame (lighting changes), so over a long run it can
 * slide onto a neighbour. Here the jersey of every step is compared with what it was at the start; where it has
 * clearly become someone else for three steps in a row, the track ends there, so the ring is never shown on the
 * wrong player. `colours[i]` belongs to `points[i]` (null = no sample).
 */
export function trimDrift<T>(points: T[], colours: (number[] | null | undefined)[]): T[] {
  const first = colours.filter((c): c is number[] => !!c).slice(0, 5).map(chroma);
  if (first.length < 3) return points;
  const med = (k: number) => [...first.map((c) => c[k])].sort((a, b) => a - b)[Math.floor(first.length / 2)];
  const ref = [med(0), med(1), med(2)];
  let bad = 0;
  for (let i = 0; i < points.length; i++) {
    const c = colours[i];
    if (!c) continue;
    const v = chroma(c);
    const d = Math.hypot(v[0] - ref[0], v[1] - ref[1], v[2] - ref[2]);
    bad = d > 0.2 ? bad + 1 : 0;
    if (bad >= 3) return points.slice(0, Math.max(1, i - 2));
  }
  return points;
}

/** "4 لاعيبة" / "4 players" with Arabic number agreement. */
export function playersLabel(n: number, lang: 'ar' | 'en') {
  if (lang === 'en') return n === 1 ? '1 player' : `${n} players`;
  if (n === 0) return 'مفيش لاعيبة';
  if (n === 1) return 'لاعب واحد';
  if (n === 2) return 'لاعبين';
  return n <= 10 ? `${n} لاعيبة` : `${n} لاعب`;
}
