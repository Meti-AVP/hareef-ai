import { type ReactNode, useEffect, useState } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { runOnJS, type SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { dur, spring, STAGGER } from '@/theme';

/*
 * Small motion pieces for the video screens. Opacity here is only ever set on content (text, icons, images,
 * drawn marks), never on Liquid Glass or anything holding it: UIKit stops drawing the material under alpha < 1.
 */

type SpringCfg = { damping: number; stiffness: number; mass: number };

/** A value that follows `target` on a theme spring (a selection 0/1, a state index). It starts settled. */
export function useSpringTo(target: number, cfg: SpringCfg = spring.snap, delay = 0) {
  const v = useSharedValue(target);
  useEffect(() => {
    v.value = delay ? withDelay(delay, withSpring(target, cfg)) : withSpring(target, cfg);
  }, [target, v, cfg, delay]);
  return v;
}

/** Content that brightens as `v` goes 0 → 1: a smooth stand-in for a colour change from a quiet grey to white. */
export function Lit({ v, from, to = 1, style, children }: { v: SharedValue<number>; from: number; to?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const a = useAnimatedStyle(() => ({ opacity: from + (to - from) * Math.max(0, Math.min(1, v.value)) }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** Plain text arriving in place of other text: it fades and rises a little. Never around glass. */
export function textIn(i = 0) {
  const d = Math.min(i, 8) * STAGGER;
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: 8 }] },
      animations: {
        opacity: withDelay(d, withTiming(1, { duration: dur.base })),
        transform: [{ translateY: withDelay(d, withSpring(0, spring.flow)) }],
      },
    };
  };
}

/** Plain text leaving: it fades and lifts away. Never around glass. */
export function textOut() {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
    animations: {
      opacity: withTiming(0, { duration: dur.fast }),
      transform: [{ translateY: withTiming(-8, { duration: dur.fast }) }],
    },
  };
}

/**
 * Mounts its children while `on`, and keeps them mounted until `v` (the value driving their exit) has settled
 * at 0, so a glass piece can leave by shrinking away instead of vanishing.
 */
export function useStay(on: boolean, v: SharedValue<number>) {
  const [mounted, setMounted] = useState(on);
  useEffect(() => {
    if (on) setMounted(true);
  }, [on]);
  useAnimatedReaction(
    () => v.value <= 0.001,
    (gone, was) => {
      if (gone && !was && !on) runOnJS(setMounted)(false);
    },
    [on],
  );
  return mounted || on;
}

/**
 * Mounts its children once the clock `t` passes `at` (and, with `until`, unmounts them after it), so the glass
 * in them materializes on cue instead of sitting there from the first frame.
 */
export function useOnCue(t: SharedValue<number>, at: number, until?: number) {
  const [on, setOn] = useState(false);
  useAnimatedReaction(
    () => t.value >= at && (until == null || t.value < until),
    (v, prev) => {
      if (v !== prev) runOnJS(setOn)(v);
    },
    [at, until],
  );
  return on;
}
