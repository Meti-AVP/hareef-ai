import { Asset } from 'expo-asset';
import { createElement, useEffect, useRef } from 'react';
import { View } from 'react-native';

import { attachPlayer, detachPlayer, handlePlayerMessage, sendPlayer, usePlayerEngine } from './bridge';
import { PLAYER_FILES, PLAYER_PAGE_HTML } from './engine/page.generated';
import { LOOK_FILES } from './files';
import { fullState, type PlayerViewProps, stageColor, useStateSync } from './sync';

/**
 * Web preview: the same engine page in a sandboxed iframe (scripts only, opaque origin: it cannot read the app's
 * storage). An opaque frame has no Cache Storage, so the app keeps the page's files in its own Cache Storage, under
 * the version pack_look.mjs wrote, and transfers the bytes in (the GLB zip once over the network, then from the cache).
 */
const FILE_CACHE = 'hareef-look-files-v1';

async function appFile(name: string): Promise<ArrayBuffer | null> {
  try {
    const mod = LOOK_FILES[name];
    if (mod == null) return null;
    const url = new URL(Asset.fromModule(mod).uri, window.location.href).toString();
    const key = `${window.location.origin}/__hareef-look/${PLAYER_FILES[name] ?? '0'}/${name}`;
    const cache = typeof caches !== 'undefined' ? await caches.open(FILE_CACHE).catch(() => null) : null;
    const hit = cache ? await cache.match(key) : undefined;
    if (hit) return await hit.arrayBuffer();
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (cache) {
      await cache.put(key, new Response(buf.slice(0))).catch(() => {});
      // drop older versions of this file
      cache.keys().then((ks) => ks.forEach((k) => k.url.endsWith(`/${name}`) && k.url !== key && cache.delete(k))).catch(() => {});
    }
    return buf;
  } catch {
    return null;
  }
}

async function faceBytes(uri?: string): Promise<ArrayBuffer | null> {
  if (!uri) return null;
  try {
    return await (await fetch(uri)).arrayBuffer();
  } catch {
    return null;
  }
}

export function PlayerView(props: PlayerViewProps) {
  const ref = useRef<HTMLIFrameElement | null>(null);
  const latest = useRef(props);
  latest.current = props;
  useStateSync(props);

  useEffect(() => {
    const post = (msg: object, transfer?: Transferable[]) => {
      const w = ref.current?.contentWindow;
      if (!w) throw new Error('no frame');
      w.postMessage(msg, '*', transfer ?? []);
    };
    const send = (cmd: object) => post({ __hareefLookCmd: cmd });
    const serve = (name: string) => {
      // his face: the bytes of his card cut-out (a data URL here), handed over and not cached anywhere
      const file = name.startsWith('face:') ? faceBytes(latest.current.face?.uri) : appFile(name);
      file.then((data) => {
        try {
          post({ __hareefLookFile: { name, data } }, data ? [data] : []);
        } catch {
          // the frame is gone
        }
      });
    };
    const id = attachPlayer({ send, serve, hello: () => send(fullState(latest.current)) });
    const onMessage = (ev: MessageEvent) => {
      if (!ref.current || ev.source !== ref.current.contentWindow) return;
      const d = ev.data as { __hareefLook?: unknown } | null;
      if (d && typeof d.__hareefLook === 'string') handlePlayerMessage(d.__hareefLook, id);
    };
    window.addEventListener('message', onMessage);
    // web preview only: lets the screenshot tool turn him, jump the clock and read the frame rate
    const g = globalThis as { __hareefLook?: unknown };
    if (__DEV__) g.__hareefLook = { send: sendPlayer, state: () => usePlayerEngine.getState() };
    return () => {
      window.removeEventListener('message', onMessage);
      detachPlayer(id);
      if (__DEV__) delete g.__hareefLook;
    };
  }, []);

  return (
    <View style={[{ backgroundColor: stageColor(props.look), overflow: 'hidden' }, props.style]} testID={props.testID}>
      {createElement('iframe', {
        ref,
        srcDoc: PLAYER_PAGE_HTML,
        sandbox: 'allow-scripts',
        title: 'player-3d',
        style: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', border: 0, display: 'block', background: 'transparent' },
      })}
    </View>
  );
}
