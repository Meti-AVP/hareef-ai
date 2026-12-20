import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, LocaleProvider, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Appearance, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { useApp } from '@/store';
import { FONT_FILES, useTheme, useThemeStore } from '@/theme';
import { IrisHost, ToastHost } from '@/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});


/**
 * One stage. Screens move with the platform's own push (and swipe back), coming in from the reading side:
 * from the left in Arabic, from the right in English. Takeovers (the opening, the tabs after a flow, the rating
 * reveal) fade instead of sliding.
 */
export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONT_FILES);
  const [hydrated, setHydrated] = useState(useApp.persist.hasHydrated());
  const [lookReady, setLookReady] = useState(useThemeStore.persist.hasHydrated());
  const { C, isLight } = useTheme();
  const lang = useApp((s) => s.lang);
  const navTheme = useMemo(() => {
    const base = isLight ? DefaultTheme : DarkTheme;
    return { ...base, colors: { ...base.colors, background: C.bg, card: C.bg, text: C.text, primary: C.lime, border: C.line } };
  }, [C, isLight]);

  useEffect(() => {
    const unsub = useApp.persist.onFinishHydration(() => setHydrated(true));
    if (useApp.persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, []);
  useEffect(() => {
    const unsub = useThemeStore.persist.onFinishHydration(() => setLookReady(true));
    if (useThemeStore.persist.hasHydrated()) setLookReady(true);
    return unsub;
  }, []);

  // native pieces (tab bar, Liquid Glass, SwiftUI controls, keyboard) follow the chosen look, not the phone's
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme?.(isLight ? 'light' : 'dark');
  }, [isLight]);

  const ready = fontsLoaded && hydrated && lookReady;
  // web preview only: honour the screenshot tool's language
  useEffect(() => {
    const pv = Platform.OS === 'web' ? (globalThis as { __HAREEF_PREVIEW__?: { lang?: 'ar' | 'en'; look?: 'night' | 'pearl' } }).__HAREEF_PREVIEW__ : undefined;
    if (hydrated && pv?.lang) useApp.getState().setLang(pv.lang);
    if (lookReady && pv?.look) useThemeStore.getState().setMode(pv.look);
  }, [hydrated, lookReady]);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <ThemeProvider value={navTheme}>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <WebPhoneInsets>
          <LocaleProvider direction={lang === 'ar' ? 'rtl' : 'ltr'}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'default', gestureEnabled: true }}>
              <Stack.Screen name="index" options={{ animation: 'none' }} />
              <Stack.Screen name="intro" options={{ animation: 'fade' }} />
              <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
              <Stack.Screen name="reveal/[postId]" options={{ animation: 'fade', gestureEnabled: false }} />
            </Stack>
          </LocaleProvider>
          <ToastHost />
          <IrisHost />
        </WebPhoneInsets>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** The web build is only a design preview: give it an iPhone's safe areas so layouts match the device. */
function WebPhoneInsets({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return <SafeAreaInsetsContext.Provider value={{ top: 59, bottom: 34, left: 0, right: 0 }}>{children}</SafeAreaInsetsContext.Provider>;
}
