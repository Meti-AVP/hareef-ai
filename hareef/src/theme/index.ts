import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Platform, StyleSheet } from 'react-native';
import { Easing } from 'react-native-reanimated';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { NIGHT, type Palette, PALETTES, type ThemeMode } from './palette';

export { NIGHT, PEARL, PALETTES, type Palette, type ThemeMode } from './palette';

/**
 * The active palette (see palette.ts). This is a live binding: it is reassigned when the look changes, so code that
 * reads `C.x` while rendering gets the current look. Styles built once at module load do NOT follow it: components
 * should take colours from `useTheme()` and build coloured styles with `makeStyles`.
 */
// eslint-disable-next-line import/no-mutable-exports
export let C: Palette = NIGHT;

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

/** The chosen look, remembered across launches. */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: 'night',
      setMode: (mode) => {
        C = PALETTES[mode];
        set({ mode });
      },
    }),
    {
      name: 'hareef-theme-v1',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state) C = PALETTES[state.mode] ?? NIGHT;
      },
    },
  ),
);

/** The active palette and look. Re-renders the caller when the look changes. */
export function useTheme() {
  const mode = useThemeStore((s) => s.mode);
  return { C: PALETTES[mode], mode, isLight: mode === 'pearl' } as const;
}

/**
 * Coloured styles that follow the look: `const useStyles = makeStyles((C) => ({ ... }))` at module level, then
 * `const s = useStyles()` inside the component. One StyleSheet per look, built on first use.
 */
type StyleInput = Parameters<typeof StyleSheet.create>[0];
export function makeStyles<T extends StyleInput>(fn: (C: Palette, mode: ThemeMode) => T) {
  const cache: Partial<Record<ThemeMode, Readonly<T>>> = {};
  return function useStyles(): Readonly<T> {
    const mode = useThemeStore((s) => s.mode);
    return (cache[mode] ??= StyleSheet.create(fn(PALETTES[mode], mode)));
  };
}

export const R = { xs: 10, sm: 14, md: 20, lg: 26, xl: 34, pill: 999 } as const;
export const PAD = 20;
export const GAP = 12;

/** Alexandria (Arabic + Latin, geometric). Loaded in the root layout. */
export const F = {
  thin: 'Alexandria-200',
  light: 'Alexandria-300',
  regular: 'Alexandria-400',
  medium: 'Alexandria-500',
  semibold: 'Alexandria-600',
  bold: 'Alexandria-700',
} as const;

export const FONT_FILES = {
  'Alexandria-200': require('@/assets/fonts/Alexandria-200.ttf'),
  'Alexandria-300': require('@/assets/fonts/Alexandria-300.ttf'),
  'Alexandria-400': require('@/assets/fonts/Alexandria-400.ttf'),
  'Alexandria-500': require('@/assets/fonts/Alexandria-500.ttf'),
  'Alexandria-600': require('@/assets/fonts/Alexandria-600.ttf'),
  'Alexandria-700': require('@/assets/fonts/Alexandria-700.ttf'),
};

/** Type scale. Arabic needs generous line height or marks get clipped. */
export const TYPE = {
  /** huge thin numerals (scores) */
  numXL: { fontFamily: F.thin, fontSize: 76, lineHeight: 86, letterSpacing: -1 },
  numL: { fontFamily: F.thin, fontSize: 52, lineHeight: 60, letterSpacing: -0.5 },
  numM: { fontFamily: F.light, fontSize: 34, lineHeight: 42 },
  numS: { fontFamily: F.light, fontSize: 22, lineHeight: 30 },
  display: { fontFamily: F.semibold, fontSize: 32, lineHeight: 46 },
  title: { fontFamily: F.semibold, fontSize: 24, lineHeight: 36 },
  heading: { fontFamily: F.medium, fontSize: 20, lineHeight: 31 },
  label: { fontFamily: F.medium, fontSize: 16, lineHeight: 25 },
  body: { fontFamily: F.regular, fontSize: 15, lineHeight: 25 },
  sub: { fontFamily: F.regular, fontSize: 13, lineHeight: 21 },
  cap: { fontFamily: F.medium, fontSize: 11.5, lineHeight: 17 },
  /** wide-tracked Latin caps, like the SYRA wordmark */
  track: { fontFamily: F.light, fontSize: 11, lineHeight: 16, letterSpacing: 3.2 },
} as const;
export type TypeVariant = keyof typeof TYPE;

/** Motion: three springs, used consistently. */
export const spring = {
  /** taps, toggles, chips */
  snap: { damping: 22, stiffness: 420, mass: 0.7 },
  /** panels, cards, steps */
  flow: { damping: 24, stiffness: 210, mass: 0.9 },
  /** hero moments */
  cine: { damping: 20, stiffness: 90, mass: 1 },
} as const;
export const ease = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.5, 0, 0.9, 0.3),
};
export const dur = { fast: 180, base: 320, slow: 520, cine: 900 } as const;
export const STAGGER = 55;

const canHaptic = Platform.OS === 'ios' || Platform.OS === 'android';
const safe = (fn: () => Promise<unknown>) => () => {
  if (canHaptic) fn().catch(() => {});
};
export const haptic = {
  tap: safe(() => Haptics.selectionAsync()),
  light: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  heavy: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  rigid: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)),
  success: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
