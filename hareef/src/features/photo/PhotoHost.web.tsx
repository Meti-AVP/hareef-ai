import { createElement, useEffect, useRef, useState } from 'react';

import { armPhotoEngine, attachHost, claimHostSlot, detachHost, handleHostMessage, releaseHostSlot, usePhotoHostSlots } from './bridge';
import { PHOTO_PAGE_HTML } from './engine/page.generated';

/**
 * Web preview: the same engine page in a hidden, sandboxed iframe (scripts only, opaque origin: it cannot read the
 * app's storage). An opaque frame has no Cache Storage and its HTTP cache is not kept between loads, so the page asks
 * the app for the runtime's wasm and the three models ("file?") and the app answers from its own Cache Storage
 * (downloading them once). Only GETs of those static files, from those three hosts. One engine for the app, shared
 * through the bridge's host slots exactly like the phone's WebView (PhotoHost.tsx).
 */
const FILE_HOSTS = ['cdn.jsdelivr.net', 'unpkg.com', 'storage.googleapis.com'];
const FILE_CACHE = 'hareef-photo-files-v1';

async function appFile(url: string): Promise<ArrayBuffer | null> {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !FILE_HOSTS.includes(u.host) || u.search) return null;
    const cache = typeof caches !== 'undefined' ? await caches.open(FILE_CACHE) : null;
    const hit = cache ? await cache.match(url) : undefined;
    if (hit) return await hit.arrayBuffer();
    const res = await fetch(url, { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) return null;
    if (cache) await cache.put(url, res.clone()).catch(() => {});
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}
export function PhotoHost({ warmAfterMs = 0 }: { warmAfterMs?: number }) {
  const [slot, setSlot] = useState(0);
  const owner = usePhotoHostSlots((x) => x.owner);
  const armed = usePhotoHostSlots((x) => x.armed);
  const gen = usePhotoHostSlots((x) => x.gen);

  useEffect(() => {
    const id = claimHostSlot();
    setSlot(id);
    return () => releaseHostSlot(id);
  }, []);
  useEffect(() => {
    if (warmAfterMs <= 0) {
      armPhotoEngine();
      return;
    }
    const t = setTimeout(armPhotoEngine, warmAfterMs);
    return () => clearTimeout(t);
  }, [warmAfterMs]);

  if (!slot || owner !== slot || !armed) return null;
  return createElement(EngineFrame, { key: gen });
}

function EngineFrame() {
  const ref = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const send = (cmd: object) => {
      const w = ref.current?.contentWindow;
      if (!w) throw new Error('no frame');
      w.postMessage({ __hareefPhotoCmd: cmd }, '*');
    };
    const id = attachHost(send);
    const onMessage = (ev: MessageEvent) => {
      if (!ref.current || ev.source !== ref.current.contentWindow) return;
      const d = ev.data as { __hareefPhoto?: unknown } | null;
      if (!d || typeof d.__hareefPhoto !== 'string') return;
      if (d.__hareefPhoto.startsWith('{"type":"file?"')) {
        const url = String((JSON.parse(d.__hareefPhoto) as { url?: unknown }).url ?? '');
        appFile(url).then((data) => {
          const w = ref.current?.contentWindow;
          if (w) w.postMessage({ __hareefPhotoCmd: { type: 'file', url, data } }, '*', data ? [data] : []);
        });
        return;
      }
      handleHostMessage(d.__hareefPhoto, id);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      detachHost(send);
    };
  }, []);

  return createElement('iframe', {
    ref,
    srcDoc: PHOTO_PAGE_HTML,
    sandbox: 'allow-scripts',
    title: 'photo-engine',
    'aria-hidden': true,
    tabIndex: -1,
    style: { position: 'absolute', left: 0, top: 0, width: 2, height: 2, opacity: 0, border: 0, pointerEvents: 'none' },
  });
}
