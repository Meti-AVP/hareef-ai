import { type ComponentType, type Ref, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';

import { armPhotoEngine, attachHost, claimHostSlot, detachHost, handleHostMessage, markHostCrashed, releaseHostSlot, usePhotoHostSlots } from './bridge';
import { PHOTO_PAGE_HTML } from './engine/page.generated';

type WebViewHandle = { injectJavaScript: (js: string) => void };
/** react-native-webview 14.0.1 typings collapse to `never` under TS 6, so we type the few props we use. */
const WebView = RNWebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebViewHandle> }>;

const BASE = 'https://hareef.local/';

/**
 * The on-device card-photo engine's hidden host. Put one on every screen that may need the engine: the app keeps a
 * single engine (bridge.ts host slots), owned by the first of them still mounted, so the one warmed on the player-card
 * screen is reused by the photo flow. `warmAfterMs`: start the download after this long on the screen (the photo flow
 * passes 0: at once). The first load is ~25 MB (runtime from jsDelivr, cached a year; models kept in the page's Cache
 * Storage), later loads come from the phone.
 */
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
  return <EnginePage key={gen} />;
}

/**
 * Hidden 2x2 WebView with the engine page. The page cannot navigate anywhere, and its CSP only lets it GET files from
 * the static CDNs that serve the engine: the photo stays in this process.
 */
function EnginePage() {
  const ref = useRef<WebViewHandle>(null);
  const [gen, setGen] = useState(0);
  const id = useRef(0);

  useEffect(() => {
    const send = (cmd: object) => {
      if (!ref.current) throw new Error('no webview');
      ref.current.injectJavaScript(`window.__photoCmd && window.__photoCmd(${JSON.stringify(cmd)}); true;`);
    };
    id.current = attachHost(send);
    return () => detachHost(send);
  }, [gen]);

  const reload = () => {
    markHostCrashed(id.current);
    setGen((g) => g + 1);
  };

  return (
    <View pointerEvents="none" style={styles.host} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        key={gen}
        ref={ref}
        source={{ html: PHOTO_PAGE_HTML, baseUrl: BASE }}
        originWhitelist={['https://*', 'about:*']}
        onShouldStartLoadWithRequest={(r: { url: string }) => r.url.startsWith(BASE) || r.url.startsWith('about:')}
        javaScriptEnabled
        domStorageEnabled={false}
        cacheEnabled
        cacheMode="LOAD_DEFAULT"
        incognito={false}
        scrollEnabled={false}
        allowFileAccess={false}
        onMessage={(e: { nativeEvent: { data: string } }) => handleHostMessage(e.nativeEvent.data, id.current)}
        onContentProcessDidTerminate={reload}
        onRenderProcessGone={reload}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, top: 0, width: 2, height: 2, opacity: 0, overflow: 'hidden' },
  web: { width: 2, height: 2, backgroundColor: 'transparent' },
});
