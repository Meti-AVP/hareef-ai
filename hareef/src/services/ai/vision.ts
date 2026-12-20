/**
 * On-device person detection bridge (RN side).
 * The model runs inside a hidden WebView (see VisionHost + visionPage.ts). Frames are captured from the video
 * with expo-video-thumbnails (frame-accurate, zero tolerance) and passed in as base64 JPEG.
 */
import { File } from 'expo-file-system';
import { create } from 'zustand';

import type { FrameB64 } from './frames';
import type { Box } from './tracker';

export type VisionStatus = 'idle' | 'loading' | 'ready' | 'failed';

interface VisionState {
  status: VisionStatus;
  /** loading stage reported by the page: runtime → model */
  stage?: string;
  error?: string;
  /** ms the WASM runtime + model took to become ready */
  loadMs?: number;
  cdn?: string;
}

export const useVision = create<VisionState>(() => ({ status: 'idle' }));

export class VisionError extends Error {
  constructor(public code: 'not_ready' | 'timeout' | 'host_gone' | 'failed', detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

type Sender = (js: string) => void;
let sender: Sender | null = null;
/** id of the WebView that currently hosts the model; messages from older (unmounting) hosts are ignored */
let hostId = 0;
let seq = 1;
let loadTimer: ReturnType<typeof setTimeout> | null = null;
const pending = new Map<number, { resolve: (r: DetectResult) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
const readyWaiters = new Set<(ok: boolean) => void>();

export interface DetectResult {
  boxes: Box[];
  /** inference time inside the WebView */
  ms: number;
  width: number;
  height: number;
}

function settleReady(ok: boolean) {
  readyWaiters.forEach((w) => w(ok));
  readyWaiters.clear();
}

/**
 * Called by VisionHost when its WebView mounts; returns the host id to tag its messages with.
 * A new page always has to (re)load the runtime, so the status goes back to 'loading' (HTTP cache makes it fast).
 * `loadBudgetMs` = how long we wait before declaring failure (→ offline demo mode).
 */
export function attachHost(send: Sender, loadBudgetMs = 30000) {
  sender = send;
  hostId += 1;
  useVision.setState({ status: 'loading', stage: 'runtime', error: undefined });
  if (loadTimer) clearTimeout(loadTimer);
  loadTimer = setTimeout(() => {
    if (useVision.getState().status === 'loading') {
      useVision.setState({ status: 'failed', error: 'load_timeout' });
      settleReady(false);
    }
  }, loadBudgetMs);
  return hostId;
}

export function detachHost(send: Sender) {
  if (sender !== send) return;
  sender = null;
  if (loadTimer) clearTimeout(loadTimer);
  pending.forEach((p) => {
    clearTimeout(p.timer);
    p.reject(new VisionError('host_gone'));
  });
  pending.clear();
  settleReady(false);
  useVision.setState({ status: 'idle', stage: undefined });
}

/** Messages posted by the page through window.ReactNativeWebView.postMessage */
export function handleHostMessage(raw: string, fromHost: number) {
  if (fromHost !== hostId) return;
  let msg: any;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  switch (msg?.type) {
    case 'status':
      if (useVision.getState().status !== 'ready') useVision.setState({ status: 'loading', stage: msg.stage });
      break;
    case 'ready':
      if (loadTimer) clearTimeout(loadTimer);
      useVision.setState({ status: 'ready', stage: undefined, loadMs: msg.ms, cdn: msg.cdn, error: undefined });
      settleReady(true);
      break;
    case 'fatal':
      if (loadTimer) clearTimeout(loadTimer);
      useVision.setState({ status: 'failed', error: msg.error });
      settleReady(false);
      break;
    case 'result': {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(new VisionError('failed', msg.error));
      else p.resolve({ boxes: msg.boxes ?? [], ms: msg.ms ?? 0, width: msg.W ?? 0, height: msg.H ?? 0 });
      break;
    }
    default:
      break;
  }
}

/** Mark the host as crashed (WebContent process terminated): pending calls fail, host will reload. */
export function markHostCrashed(fromHost: number) {
  if (fromHost !== hostId) return;
  pending.forEach((p) => {
    clearTimeout(p.timer);
    p.reject(new VisionError('host_gone', 'crashed'));
  });
  pending.clear();
  useVision.setState({ status: 'loading', stage: 'runtime' });
}

/** Resolves true when the detector is ready, false on failure/timeout. */
export function waitUntilReady(timeoutMs = 15000): Promise<boolean> {
  const s = useVision.getState().status;
  if (s === 'ready') return Promise.resolve(true);
  if (s === 'failed' || !sender) return Promise.resolve(false);
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      readyWaiters.delete(done);
      resolve(ok);
    };
    const timer = setTimeout(() => done(useVision.getState().status === 'ready'), timeoutMs);
    readyWaiters.add(done);
  });
}

export interface DetectOptions {
  /**
   * 'full' = whole frame · 'deep' = whole frame + two square tiles (finds small, far players) ·
   * 'roi' = only the given regions (fast tracking step)
   */
  mode?: 'full' | 'deep' | 'roi';
  /** normalized regions to "zoom" the detector into */
  rois?: { x: number; y: number; w: number; h: number }[];
  timeoutMs?: number;
}

/**
 * Detect people in a JPEG frame — a file URI or an already-encoded `{ base64 }` frame (see frames.ts).
 * Returns normalized boxes `{x,y,w,h,score,c}` (top-left origin; `c` = mean jersey colour used by the tracker).
 */
export async function detectPersons(frame: string | FrameB64, opts: DetectOptions = {}): Promise<DetectResult> {
  if (useVision.getState().status !== 'ready' || !sender) throw new VisionError('not_ready');
  const b64 = typeof frame === 'string' ? await new File(frame).base64() : frame.base64;
  const id = seq++;
  const payload = JSON.stringify({ id, image: `data:image/jpeg;base64,${b64}`, mode: opts.mode ?? 'full', rois: opts.rois ?? [] });
  return new Promise<DetectResult>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new VisionError('timeout'));
    }, opts.timeoutMs ?? 9000);
    pending.set(id, { resolve, reject, timer });
    try {
      sender!(`window.__hareefDetect && window.__hareefDetect(${payload}); true;`);
    } catch (e) {
      clearTimeout(timer);
      pending.delete(id);
      reject(new VisionError('host_gone', String(e)));
    }
  });
}
