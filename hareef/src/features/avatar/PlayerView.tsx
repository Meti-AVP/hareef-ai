import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { type ComponentType, type Ref, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';

import { attachPlayer, detachPlayer, handlePlayerMessage, markPlayerCrashed } from './bridge';
import { PLAYER_PAGE_HTML } from './engine/page.generated';
import { LOOK_FILES } from './files';
import { fullState, type PlayerViewProps, stageColor, useStateSync } from './sync';

type WebViewHandle = { injectJavaScript: (js: string) => void };
/** react-native-webview 14.0.1 typings collapse to `never` under TS 6, so we type the few props we use (as the photo host does). */
const WebView = RNWebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebViewHandle> }>;

const BASE = 'https://hareef.local/';
/** base64 characters per injected chunk (a multiple of 4) */
const CHUNK = 384 * 1024;

/**
 * The live 3D player on the phone: a visible WebView running the engine page. The page cannot navigate and its CSP
 * allows no network at all; it asks for its files and the app hands them over as base64 chunks the first time
 * (about 6 MB for the zipped GLB), after which the page keeps them in its own Cache Storage. One finger turns him,
 * a tap makes him celebrate: the page handles both. Unmounting tells the page to free its GPU memory.
 */
export function PlayerView(props: PlayerViewProps) {
  const ref = useRef<WebViewHandle>(null);
  const [gen, setGen] = useState(0);
  const id = useRef(0);
  const latest = useRef(props);
  latest.current = props;
  useStateSync(props);

  useEffect(() => {
    const inject = (js: string) => {
      if (!ref.current) throw new Error('no webview');
      ref.current.injectJavaScript(js);
    };
    const send = (cmd: object) => inject(`window.__lookCmd && window.__lookCmd(${JSON.stringify(cmd)}); true;`);
    id.current = attachPlayer({ send, serve: (name) => serve(name, inject, latest.current.face?.uri), hello: () => send(fullState(latest.current)) });
    return () => detachPlayer(id.current);
  }, [gen]);

  const reload = () => {
    markPlayerCrashed(id.current);
    setGen((g) => g + 1);
  };

  return (
    <View style={[{ backgroundColor: stageColor(props.look) }, props.style]} testID={props.testID}>
      <WebView
        key={gen}
        ref={ref}
        source={{ html: PLAYER_PAGE_HTML, baseUrl: BASE }}
        originWhitelist={['https://*', 'about:*']}
        onShouldStartLoadWithRequest={(r: { url: string }) => r.url.startsWith(BASE) || r.url.startsWith('about:')}
        javaScriptEnabled
        domStorageEnabled={false}
        cacheEnabled
        incognito={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        allowFileAccess={false}
        setSupportMultipleWindows={false}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        allowsLinkPreview={false}
        textInteractionEnabled={false}
        webviewDebuggingEnabled={__DEV__}
        onMessage={(e: { nativeEvent: { data: string } }) => handlePlayerMessage(e.nativeEvent.data, id.current)}
        onContentProcessDidTerminate={reload}
        onRenderProcessGone={reload}
        style={{ flex: 1, backgroundColor: 'transparent' }}
      />
    </View>
  );
}

/** read a bundled file and inject it into the page in base64 chunks (the page reassembles and caches it) */
async function serve(name: string, inject: (js: string) => void, faceUri?: string) {
  const tag = JSON.stringify(name);
  try {
    let b64: string;
    if (name.startsWith('face:')) {
      // his face: his card cut-out from the app's documents folder (the page decodes it, paints it and drops it)
      if (!faceUri) throw new Error('no face');
      b64 = faceUri.startsWith('data:') ? faceUri.slice(faceUri.indexOf(',') + 1) : await new File(faceUri).base64();
    } else {
      const mod = LOOK_FILES[name];
      if (mod == null) throw new Error('unknown file');
      const asset = Asset.fromModule(mod);
      if (!asset.localUri) await asset.downloadAsync();
      b64 = await new File(asset.localUri ?? asset.uri).base64();
    }
    const n = Math.max(1, Math.ceil(b64.length / CHUNK));
    for (let i = 0; i < n; i++) {
      inject(`window.__lookFile && window.__lookFile(${tag},${i},${n},'${b64.slice(i * CHUNK, (i + 1) * CHUNK)}'); true;`);
      await new Promise((r) => setTimeout(r, 0));
    }
  } catch {
    try {
      inject(`window.__lookFile && window.__lookFile(${tag},0,1,null); true;`);
    } catch {
      // the page is gone
    }
  }
}
