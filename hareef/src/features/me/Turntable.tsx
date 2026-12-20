import { Image, type ImageSource } from 'expo-image';
import { useEffect } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, runOnJS, type SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withDecay, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';

import { ease, haptic, spring } from '@/theme';

export interface TurntableProps {
  /** rendered frames of one full turn, in order (24 is plenty). One frame = a still that only leans under the finger. */
  frames: (ImageSource | number)[];
  /** finger travel, in points, for one full turn */
  pxPerTurn?: number;
  fit?: 'contain' | 'cover';
  /** turn into place when it first appears */
  intro?: boolean;
  introDelay?: number;
  /** tick lightly as frames pass under the finger */
  ticks?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** called once, the first time the player turns it */
  onFirstSpin?: () => void;
}

/**
 * A 3D object you can spin: pre-rendered frames switched under a horizontal drag, with inertia.
 * All frames stay mounted and only their opacity changes on the UI thread, so it never flickers or re-renders.
 * Vertical drags are left to the scroll view around it.
 */
export function Turntable({ frames, pxPerTurn = 460, fit = 'contain', intro = true, introDelay = 150, ticks = true, style, testID, onFirstSpin }: TurntableProps) {
  const n = frames.length;
  const multi = n > 1;
  /** position in frames, unbounded */
  const pos = useSharedValue(multi && intro ? -n * 0.42 : 0);
  const from = useSharedValue(0);
  const lean = useSharedValue(0);
  const spun = useSharedValue(0);

  useEffect(() => {
    if (multi && intro) pos.value = withDelay(introDelay, withTiming(0, { duration: 1500, easing: ease.out }));
  }, [multi, intro, introDelay, pos]);

  const index = useDerivedValue(() => (multi ? ((Math.round(pos.value) % n) + n) % n : 0));

  const tick = () => haptic.tap();
  const first = () => onFirstSpin?.();
  useAnimatedReaction(
    () => index.value,
    (now, before) => {
      if (before == null || now === before || !spun.value || !ticks) return;
      if (now % 3 === 0) runOnJS(tick)();
    },
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-16, 16])
    .onStart(() => {
      cancelAnimation(pos);
      from.value = pos.value;
      if (!spun.value) {
        spun.value = 1;
        runOnJS(first)();
      }
    })
    .onUpdate((e) => {
      if (multi) pos.value = from.value + (e.translationX / pxPerTurn) * n;
      else lean.value = Math.max(-1, Math.min(1, e.translationX / 160));
    })
    .onEnd((e) => {
      if (multi) pos.value = withDecay({ velocity: (e.velocityX / pxPerTurn) * n, deceleration: 0.9965 });
      else lean.value = withSpring(0, spring.flow);
    });

  const still = useAnimatedStyle(() => ({ transform: [{ translateX: lean.value * 14 }, { rotateZ: `${lean.value * 1.6}deg` }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View testID={testID} style={[style, multi ? null : still]}>
        {frames.map((src, i) => (
          <Frame key={i} i={i} index={index} src={src} fit={fit} />
        ))}
        {/* keeps the gesture area solid on web even where frames are transparent */}
        <View style={StyleSheet.absoluteFill} />
      </Animated.View>
    </GestureDetector>
  );
}

function Frame({ i, index, src, fit }: { i: number; index: SharedValue<number>; src: ImageSource | number; fit: 'contain' | 'cover' }) {
  const a = useAnimatedStyle(() => ({ opacity: index.value === i ? 1 : 0 }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, a]}>
      <Image source={src} contentFit={fit} style={StyleSheet.absoluteFill} cachePolicy="memory-disk" />
    </Animated.View>
  );
}
