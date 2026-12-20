import { useEffect, useState } from 'react';

/**
 * Web preview only: Skia draws through CanvasKit (WebAssembly), which has to be loaded before any Skia module is
 * evaluated. The .wasm comes from the jsDelivr CDN (free, the exact version in node_modules), so nothing has to be
 * copied into the project. While it loads, and if it fails (offline), the card shows its SVG fallback.
 */
export type SkiaState = 'loading' | 'ready' | 'failed';

const g = globalThis as { CanvasKit?: unknown };
let state: SkiaState | 'idle' = g.CanvasKit ? 'ready' : 'idle';
const subs = new Set<(s: SkiaState) => void>();

function set(s: SkiaState) {
  state = s;
  subs.forEach((f) => f(s));
}

function load() {
  if (state !== 'idle') return;
  state = 'loading';
  let version = '0.41.0';
  try {
    version = (require('canvaskit-wasm/package.json') as { version: string }).version;
  } catch {}
  const cdn = `https://cdn.jsdelivr.net/npm/canvaskit-wasm@${version}/bin/full/`;
  const { LoadSkiaWeb } = require('@shopify/react-native-skia/lib/module/web/LoadSkiaWeb') as typeof import('@shopify/react-native-skia/lib/module/web/LoadSkiaWeb');
  LoadSkiaWeb({ locateFile: (file: string) => cdn + file })
    .then(() => set('ready'))
    .catch(() => set('failed'));
}

export function useSkiaReady(): SkiaState {
  const [s, setS] = useState<SkiaState>(state === 'idle' ? 'loading' : state);
  useEffect(() => {
    subs.add(setS);
    load();
    if (state !== 'idle' && state !== s) setS(state);
    return () => {
      subs.delete(setS);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return s;
}
