import { type Href, router } from 'expo-router';
import { useEffect } from 'react';
import { type GestureResponderEvent, StyleSheet } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { create } from 'zustand';

import { ease, PALETTES, type ThemeMode, useThemeStore } from '@/theme';

/**
 * Navigation helpers. Screens move with the platform's own transitions (iOS push with swipe-back, sliding from the
 * reading side, see the root Stack); these wrappers only stop a double tap from pushing a screen twice.
 * The names are kept from the old drawn transition so call sites did not have to change; the press event they
 * take is no longer used.
 */
type Origin = GestureResponderEvent | { x: number; y: number } | undefined;

let lockedUntil = 0;
function once(go: () => void) {
  const now = Date.now();
  if (now < lockedUntil) return;
  lockedUntil = now + 450;
  go();
}

/** Push a screen (or replace the current one). */
export function irisPush(href: Href, _origin?: Origin, opts?: { replace?: boolean; rim?: string }) {
  once(() => (opts?.replace ? router.replace(href) : router.push(href)));
}
/** Make the new screen the only one in the stack (finishing a flow, signing out). */
export function irisReset(href: Href, _origin?: Origin, _opts?: { rim?: string }) {
  once(() => {
    if (router.canDismiss()) router.dismissAll();
    router.replace(href);
  });
}
/** Go back, or to the fallback when there is nothing to go back to. */
export function irisBack(fallback: Href = '/', _from?: Origin) {
  once(() => (router.canGoBack() ? router.back() : router.replace(fallback)));
}

/** Switching the look (Night / Pearl): the screen dips to the new stage colour, changes underneath, and clears. */
const useLookFade = create<{ token: number; to: ThemeMode }>(() => ({ token: 0, to: 'night' }));
export function irisTheme(next: ThemeMode, _origin?: Origin) {
  if (useThemeStore.getState().mode === next) return;
  once(() => useLookFade.setState((s) => ({ token: s.token + 1, to: next })));
}

const DIP = 160;
const CLEAR = 280;
export function IrisHost() {
  const { token, to } = useLookFade();
  const veil = useSharedValue(0);
  useEffect(() => {
    if (!token) return;
    const swap = () => useThemeStore.getState().setMode(to);
    veil.value = withTiming(1, { duration: DIP, easing: ease.out }, (f) => {
      if (!f) return;
      runOnJS(swap)();
      veil.value = withTiming(0, { duration: CLEAR, easing: ease.inOut });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  const a = useAnimatedStyle(() => ({ opacity: veil.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: PALETTES[to].bg, zIndex: 9999 }, a]} />;
}
