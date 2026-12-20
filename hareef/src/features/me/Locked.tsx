import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { ease, haptic, spring, useTheme } from '@/theme';
import { Glass } from '@/ui';
import { PADLOCK, PADLOCK_OPEN } from './art';
import { ArtView } from './bits';

export type UnlockPhase = 'locked' | 'opening' | 'open';
/** how long the lock takes to open in front of the player */
export const UNLOCK_MS = 1500;

/**
 * The moment he paid for. A screen that showed something locked keeps it locked while checkout is on top; when he
 * comes back as a member it plays 'opening' once (the padlock swings and lets go), then it is 'open'.
 */
export function useUnlockMoment(isPlus: boolean): UnlockPhase {
  const [phase, setPhase] = useState<UnlockPhase>(isPlus ? 'open' : 'locked');
  const now = useRef(phase);
  now.current = phase;
  useFocusEffect(
    useCallback(() => {
      if (isPlus && now.current === 'locked') {
        setPhase('opening');
        haptic.success();
        const t = setTimeout(() => setPhase('open'), UNLOCK_MS);
        return () => clearTimeout(t);
      }
      if (!isPlus && now.current !== 'locked') setPhase('locked');
      return undefined;
    }, [isPlus]),
  );
  return phase;
}

/**
 * The padlock in its lens of clear glass. `opening` makes it swing, grow and change to the open render, and a thin
 * ring in the paid colour draws itself on the lens edge (light on the edge, never a halo). Only transforms move
 * the glass; the ring fades inside it.
 */
export function LockLens({ size = 48, opening }: { size?: number; opening?: boolean }) {
  const { C } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!opening) return;
    t.value = withSequence(withTiming(-1, { duration: 130 }), withTiming(1, { duration: 200 }), withTiming(-0.6, { duration: 170 }), withSpring(0, spring.snap));
  }, [opening, t]);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (opening) pop.value = withSequence(withTiming(1.22, { duration: 520, easing: ease.out }), withSpring(1, spring.flow));
  }, [opening, pop]);
  const lit = useSharedValue(0);
  useEffect(() => {
    lit.value = withTiming(opening ? 1 : 0, { duration: 520, easing: ease.out });
  }, [opening, lit]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.value * 16}deg` }, { scale: pop.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: lit.value }));
  const inset = Math.round(size * 0.1);
  return (
    <Animated.View style={[{ width: size, height: size }, a]}>
      <Glass clear radius={size / 2} style={{ width: size, height: size }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 1.5, borderColor: C.plus }, ring]} />
        <ArtView art={opening && PADLOCK_OPEN ? PADLOCK_OPEN : PADLOCK} style={{ position: 'absolute', top: inset, left: inset, right: inset, bottom: inset }} />
      </Glass>
    </Animated.View>
  );
}
