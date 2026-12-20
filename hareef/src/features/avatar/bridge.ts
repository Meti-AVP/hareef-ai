/**
 * The live 3D player: RN side of the bridge.
 * The engine (three.js r170 and our player page, packed into engine/page.generated.ts by
 * d:/fotmob/studio/look/pack_look.mjs) runs in a visible WebView on the phone (PlayerView.tsx) or a sandboxed iframe in
 * the web preview (PlayerView.web.tsx). It fetches nothing from the network: it asks the app for its files (the
 * zipped GLB and the kit masks, files.ts), keeps them in its Cache Storage, and only sends back events and a still.
 */
import { create } from 'zustand';

export type PlayerStatus = 'idle' | 'loading' | 'ready' | 'failed';

interface EngineState {
  status: PlayerStatus;
  /** 0..1 while loading */
  progress: number;
  error?: string;
  /** ms from the page starting to his first frame on screen */
  loadMs?: number;
  /** the files came from the page's own cache (not across the bridge) */
  cached?: boolean;
  tris?: number;
  /** his face on the player: painted ('on'), the default face ('off'), or it could not be painted ('failed') */
  face?: 'on' | 'off' | 'failed';
  /** his skin tone on the player (SKIN_TONES index): the one in use, the one his photo measured (auto), his pick */
  tone?: PlayerTone;
  /** his cut and hair colour on the player: in use, suggested by his photo (auto), his pick; why: what the photo showed */
  hair?: PlayerHair;
  /** the engine build the page runs (a content hash from pack_look.mjs; PLAYER_BUILD is the app's) */
  build?: string | null;
}
export interface PlayerHair {
  style: { use: string; auto: string | null; pick: string | null };
  color: { use: number; auto: number | null; pick: number | null };
  why: { lab: number[] | null; feats: Record<string, number>; why: string; margin: number | null } | null;
}
const hairOf = (h: any): PlayerHair | undefined =>
  h && typeof h === 'object' && h.style && h.color
    ? {
        style: { use: String(h.style.use), auto: typeof h.style.auto === 'string' ? h.style.auto : null, pick: typeof h.style.pick === 'string' ? h.style.pick : null },
        color: { use: Number(h.color.use) || 0, auto: typeof h.color.auto === 'number' ? h.color.auto : null, pick: typeof h.color.pick === 'number' ? h.color.pick : null },
        why: h.why && typeof h.why === 'object' ? h.why : null,
      }
    : undefined;
export interface PlayerTone {
  tone: number | null;
  auto: number | null;
  pick: number | null;
}
const toneOf = (t: any): PlayerTone | undefined =>
  t && typeof t === 'object' ? { tone: typeof t.tone === 'number' ? t.tone : null, auto: typeof t.auto === 'number' ? t.auto : null, pick: typeof t.pick === 'number' ? t.pick : null } : undefined;

export const usePlayerEngine = create<EngineState>(() => ({ status: 'idle', progress: 0 }));

export type PlayerEvent = { type: 'celebrate'; name: string } | { type: 'touch' } | { type: 'ready' } | { type: 'fatal'; error: string } | { type: 'face'; on: boolean; error?: string };

type Sender = (cmd: object) => void;
interface Host {
  id: number;
  send: Sender;
  /** hand a file to the page (each host has its own way: injected base64 chunks, or a transferred ArrayBuffer) */
  serve: (name: string) => void;
  /** the page said hello: (re)send the whole state */
  hello: () => void;
}

let host: Host | null = null;
let seq = 0;
let stillSeq = 1;
const stills = new Map<number, (d: string | null) => void>();
const listeners = new Set<(e: PlayerEvent) => void>();
let loadTimer: ReturnType<typeof setTimeout> | null = null;

export function attachPlayer(h: Omit<Host, 'id'>, loadBudgetMs = 45000) {
  host = { ...h, id: ++seq };
  usePlayerEngine.setState({ status: 'loading', progress: 0.03, error: undefined });
  if (loadTimer) clearTimeout(loadTimer);
  loadTimer = setTimeout(() => {
    if (usePlayerEngine.getState().status === 'loading') usePlayerEngine.setState({ status: 'failed', error: 'load_timeout' });
  }, loadBudgetMs);
  return host.id;
}

export function detachPlayer(id: number) {
  if (!host || host.id !== id) return;
  try {
    host.send({ type: 'dispose' });
  } catch {
    // the page is already gone
  }
  host = null;
  if (loadTimer) clearTimeout(loadTimer);
  stills.forEach((r) => r(null));
  stills.clear();
  usePlayerEngine.setState({ status: 'idle', progress: 0 });
}

/** the page crashed (WebContent process gone): the host remounts it */
export function markPlayerCrashed(id: number) {
  if (!host || host.id !== id) return;
  stills.forEach((r) => r(null));
  stills.clear();
  usePlayerEngine.setState({ status: 'loading', progress: 0.03 });
}

export function sendPlayer(cmd: object) {
  try {
    host?.send(cmd);
  } catch {
    // not mounted
  }
}

export function onPlayerEvent(fn: (e: PlayerEvent) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const emit = (e: PlayerEvent) => listeners.forEach((l) => l(e));

/** messages from the page (JSON strings) */
export function handlePlayerMessage(raw: string, fromHost: number) {
  if (!host || host.id !== fromHost) return;
  let msg: any;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  switch (msg?.type) {
    case 'hello':
      if (typeof msg.build === 'string') usePlayerEngine.setState({ build: msg.build });
      host.hello();
      break;
    case 'need':
      if (typeof msg.name === 'string') host.serve(msg.name);
      break;
    case 'progress':
      if (usePlayerEngine.getState().status === 'loading') usePlayerEngine.setState({ progress: Math.max(usePlayerEngine.getState().progress, Number(msg.p) || 0) });
      break;
    case 'ready':
      if (loadTimer) clearTimeout(loadTimer);
      usePlayerEngine.setState({ status: 'ready', progress: 1, loadMs: msg.ms, cached: !!msg.cached, tris: msg.info?.tris, error: undefined, tone: toneOf(msg.tone) ?? usePlayerEngine.getState().tone, hair: hairOf(msg.hair) ?? usePlayerEngine.getState().hair, build: typeof msg.build === 'string' ? msg.build : usePlayerEngine.getState().build });
      emit({ type: 'ready' });
      break;
    case 'fatal':
      if (loadTimer) clearTimeout(loadTimer);
      usePlayerEngine.setState({ status: 'failed', error: String(msg.error ?? 'fatal') });
      emit({ type: 'fatal', error: String(msg.error ?? 'fatal') });
      break;
    case 'celebrate':
      emit({ type: 'celebrate', name: String(msg.name ?? '') });
      break;
    case 'touch':
      emit({ type: 'touch' });
      break;
    case 'still': {
      const r = stills.get(msg.id);
      stills.delete(msg.id);
      r?.(typeof msg.data === 'string' && msg.data.startsWith('data:image/') ? msg.data : null);
      break;
    }
    case 'face':
      usePlayerEngine.setState({ face: msg.on ? 'on' : msg.error ? 'failed' : 'off', tone: toneOf(msg.tone) ?? usePlayerEngine.getState().tone, hair: hairOf(msg.hair) ?? usePlayerEngine.getState().hair });
      emit({ type: 'face', on: !!msg.on, error: msg.error ? String(msg.error) : undefined });
      break;
    case 'tone':
      usePlayerEngine.setState({ tone: toneOf(msg) });
      break;
    case 'hair':
      usePlayerEngine.setState({ hair: hairOf(msg) ?? usePlayerEngine.getState().hair });
      break;
    case 'stats':
      (globalThis as { __hareefLookStats?: unknown }).__hareefLookStats = msg;
      break;
    default:
      break;
  }
}

/** A still of him in his kit and hair (transparent, three-quarter, calm pose; 'bust' = waist up), lit for a look (the
 *  current one if none): a data URL, or null. */
export function playerStill(w = 240, h = 300, framing: 'bust' | 'body' = 'bust', look?: 'night' | 'pearl', timeoutMs = 4000): Promise<string | null> {
  if (!host || usePlayerEngine.getState().status !== 'ready') return Promise.resolve(null);
  const id = stillSeq++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      stills.delete(id);
      resolve(null);
    }, timeoutMs);
    stills.set(id, (d) => {
      clearTimeout(timer);
      resolve(d);
    });
    sendPlayer({ type: 'still', id, w, h, framing, look });
  });
}
