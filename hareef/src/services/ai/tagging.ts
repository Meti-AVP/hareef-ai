/**
 * "Tag yourself" orchestration: tap → detect → pick → track forward.
 *
 * Modes
 *  - live:   real on-device MediaPipe detector (hidden WebView) on frames captured from the video.
 *  - demo:   offline fallback for the 4 bundled clips — the same tracker runs on detections pre-computed by this
 *            exact pipeline (demoDetections.ts). Used when the model can't load (offline / CDN blocked / crash).
 *  - manual: last resort for user videos when the model is unavailable — the ring is placed where the user tapped.
 */
import type { VideoPlayer } from 'expo-video';

import { isDemoVideo } from '@/data/media';
import type { DemoVideoKey, TrackPoint } from '@/types';
import { DEMO_DETECTION_STEP, DEMO_DETECTIONS } from './demoDetections';
import { captureFrameB64 } from './frames';
import { type Box, mergeTracks, PersonTracker, pickAtTap, type PickResult, samplingPlan, toPoint } from './tracker';
import { detectPersons, useVision, waitUntilReady } from './vision';

export type AiMode = 'live' | 'demo' | 'manual';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Cached detections of a bundled clip at time t (nearest 0.2 s sample). */
export function demoBoxesAt(key: DemoVideoKey, t: number): Box[] {
  const frames = DEMO_DETECTIONS[key];
  const i = Math.max(0, Math.min(frames.length - 1, Math.round(t / DEMO_DETECTION_STEP)));
  const flat = frames[i];
  const out: Box[] = [];
  for (let k = 0; k + 7 < flat.length; k += 8) {
    out.push({ x: flat[k], y: flat[k + 1], w: flat[k + 2], h: flat[k + 3], score: flat[k + 4], c: [flat[k + 5], flat[k + 6], flat[k + 7]] });
  }
  return out;
}

export function demoDuration(key: DemoVideoKey) {
  return (DEMO_DETECTIONS[key].length - 1) * DEMO_DETECTION_STEP;
}

/** Which mode will be used right now (without waiting). */
export function currentMode(video: string): AiMode {
  if (useVision.getState().status === 'ready') return 'live';
  return isDemoVideo(video) ? 'demo' : 'manual';
}

export interface TapDetection {
  pick: PickResult;
  mode: AiMode;
  /** frame aspect ratio (w/h) actually seen by the detector */
  aspect: number;
  ms?: number;
}

/**
 * Detect the person under a tap at time `t`. `tap` is normalized to the video frame.
 * `precise` = the user zoomed in, so prefer the closest body even when people overlap.
 */
export async function detectAtTap(args: {
  video: string;
  videoUri: string;
  /** the editor's player — frames are grabbed from it via expo-video thumbnails */
  player?: VideoPlayer | null;
  t: number;
  tap: { x: number; y: number };
  aspect: number;
  precise?: boolean;
  /** how long to wait for the model to finish loading before falling back */
  waitMs?: number;
}): Promise<TapDetection> {
  const { video, videoUri, t, tap, precise } = args;
  let aspect = args.aspect;
  const ok = await waitUntilReady(args.waitMs ?? (isDemoVideo(video) ? 2500 : 12000));
  if (ok) {
    try {
      const started = Date.now();
      const frame = await captureFrameB64({ player: args.player, videoUri, t });
      if (frame.width && frame.height) aspect = frame.width / frame.height;
      const side = 0.55; // ROI around the tap, in frame heights: "zooms" the detector on the user
      const w = Math.min(1, side / aspect);
      const r = await detectPersons(frame, {
        mode: 'deep',
        rois: [{ x: tap.x - w / 2, y: tap.y - side / 2, w, h: side }],
        timeoutMs: 12000,
      });
      // keep the "AI is thinking" moment readable even on very fast devices
      const spent = Date.now() - started;
      if (spent < 550) await wait(550 - spent);
      return { pick: pickAtTap(r.boxes, tap, aspect, precise), mode: 'live', aspect, ms: r.ms };
    } catch {
      // fall through to the offline path
    }
  }
  if (isDemoVideo(video)) {
    await wait(700);
    return { pick: pickAtTap(demoBoxesAt(video, t), tap, aspect, precise), mode: 'demo', aspect };
  }
  await wait(500);
  const h = 0.28;
  const w = (h * 0.42) / aspect;
  const box: Box = { x: tap.x - w / 2, y: tap.y - h * 0.55, w, h, score: 1 };
  return { pick: { kind: 'ok', box, others: [] }, mode: 'manual', aspect };
}

export interface TrackProgress {
  t: number;
  /** 0..1 through the segment */
  progress: number;
  box: Box | null;
  points: TrackPoint[];
}

/**
 * Track the picked person forward from t0 until tEnd (next marker / end of clip) or until lost.
 * Frames are processed strictly sequentially (≤ 40), so the JS thread never blocks.
 */
export async function trackSegment(args: {
  video: string;
  videoUri: string;
  player?: VideoPlayer | null;
  mode: AiMode;
  init: Box;
  t0: number;
  tEnd: number;
  aspect: number;
  onStep?: (p: TrackProgress) => void;
  isCancelled?: () => boolean;
}): Promise<{ points: TrackPoint[]; mode: AiMode }> {
  const { video, videoUri, init, t0, aspect, onStep, isCancelled } = args;
  let mode = args.mode;
  const tEnd = Math.min(args.tEnd, t0 + 12);
  const tracker = new PersonTracker(init, t0, aspect);
  const span = Math.max(0.01, tEnd - t0);

  if (mode === 'manual') {
    const points: TrackPoint[] = [toPoint(t0, init)];
    const end = Math.min(tEnd, t0 + 3);
    for (let t = t0 + 0.5; t <= end + 1e-6; t += 0.5) {
      if (isCancelled?.()) break;
      await wait(120);
      points.push(toPoint(t, init));
      onStep?.({ t, progress: (t - t0) / span, box: init, points });
    }
    return { points, mode };
  }

  const liveTimes = samplingPlan(t0, tEnd, 40, 0.3).times;
  const demoTimes: number[] = [];
  for (let t = Math.ceil((t0 + 1e-3) / DEMO_DETECTION_STEP) * DEMO_DETECTION_STEP; t <= tEnd + 1e-6; t += DEMO_DETECTION_STEP) {
    demoTimes.push(Math.round(t * 1000) / 1000);
  }
  const times = mode === 'live' ? liveTimes : demoTimes;
  let failures = 0;

  for (const t of times) {
    if (isCancelled?.()) break;
    let boxes: Box[] | null = null;
    if (mode === 'live') {
      try {
        const frame = await captureFrameB64({ player: args.player, videoUri, t });
        const lost = tracker.missCount > 0;
        const r = await detectPersons(frame, {
          mode: lost ? 'full' : 'roi',
          rois: [tracker.roiFor(t)],
          timeoutMs: 8000,
        });
        boxes = r.boxes;
        failures = 0;
      } catch {
        failures += 1;
        if (failures >= 2 && isDemoVideo(video)) mode = 'demo';
      }
    }
    if (mode === 'demo' && isDemoVideo(video)) {
      boxes = demoBoxesAt(video, t);
      await wait(70); // pace the visual so the user can follow the scan
    }
    const step = tracker.update(t, boxes ?? []);
    onStep?.({ t, progress: Math.min(1, (t - t0) / span), box: step.matched, points: tracker.points });
    if (step.lost) break;
  }
  return { points: tracker.points, mode };
}

/** Hand-picked "this is me" taps for the bundled clips (the player on the ball in each play). */
const DEMO_SEEDS: Record<DemoVideoKey, { t: number; x: number; y: number }[]> = {
  match_sideline: [
    { t: 0, x: 0.41, y: 0.5 },
    { t: 4.8, x: 0.71, y: 0.33 },
  ],
  stadium_night: [
    { t: 0, x: 0.38, y: 0.5 },
    { t: 5, x: 0.62, y: 0.68 },
  ],
  feet_dribble: [{ t: 0, x: 0.4, y: 0.5 }],
  training_drill: [{ t: 0, x: 0.54, y: 0.5 }],
};
const demoTracks = new Map<DemoVideoKey, TrackPoint[]>();

/**
 * Deterministic track for a bundled clip, computed with the same picker + tracker on the offline detections.
 * Used for demo posts that are "tagged" but were seeded without a stored track (post-1, post-2).
 */
export function demoTrackFor(key: DemoVideoKey): TrackPoint[] {
  const hit = demoTracks.get(key);
  if (hit) return hit;
  const seeds = DEMO_SEEDS[key];
  const end = demoDuration(key);
  const segments: { t: number; points: TrackPoint[] }[] = [];
  seeds.forEach((s, i) => {
    const pick = pickAtTap(demoBoxesAt(key, s.t), s, 16 / 9);
    if (pick.kind !== 'ok') return;
    const tracker = new PersonTracker(pick.box, s.t, 16 / 9);
    const stop = seeds[i + 1]?.t ?? end;
    for (let t = s.t + DEMO_DETECTION_STEP; t <= stop + 1e-6; t += DEMO_DETECTION_STEP) {
      if (tracker.update(Math.round(t * 1000) / 1000, demoBoxesAt(key, t)).lost) break;
    }
    segments.push({ t: s.t, points: tracker.points });
  });
  const track = mergeTracks(segments);
  demoTracks.set(key, track);
  return track;
}
