import { type ComponentType, type Ref, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';

import { attachHost, detachHost, handleHostMessage, markHostCrashed } from './vision';
import { buildVisionHtml } from './visionPage';

type WebViewHandle = { injectJavaScript: (js: string) => void };
/** react-native-webview 14.0.1 typings collapse to `never` under TS 6 (iOS & Android & Windows prop intersection), so we type the few props we use. */
const WebView = RNWebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebViewHandle> }>;

/**
 * Hidden 1×1 WebView that hosts the on-device person detector (MediaPipe Tasks Vision, WASM).
 * Mount exactly once on screens that need AI (the tagging screen). It starts loading the runtime + model
 * immediately, so mounting it under the tutorial hides the first-load latency.
 */
export function VisionHost() {
  const ref = useRef<WebViewHandle>(null);
  const [gen, setGen] = useState(0);
  const html = useMemo(() => buildVisionHtml(), []);
  const id = useRef(0);

  useEffect(() => {
    const send = (js: string) => {
      if (!ref.current) throw new Error('no webview');
      ref.current.injectJavaScript(js);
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
        source={{ html, baseUrl: 'https://hareef.local/' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        scrollEnabled={false}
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
