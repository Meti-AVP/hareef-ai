import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { haptic, R, spring, useTheme } from '@/theme';
import { Glass, Icon, Txt } from '@/ui';

const H = 64;
const KNOB = 54;
const PADDING = 5;

/**
 * Slide to open (the card box). The knob always travels left to right, as in the reference, in both languages.
 * Past 82% it completes by itself; short of that it springs home. A tick at every quarter, a success at the end.
 */
export function SlideToOpen({ label, onOpen, testID = 'slide-open' }: { label: string; onOpen: () => void; testID?: string }) {
  const { C, isLight } = useTheme();
  const [w, setW] = useState(0);
  const max = Math.max(1, w - KNOB - PADDING * 2);
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const quarter = useSharedValue(0);
  const done = useSharedValue(0);
  const hint = useSharedValue(0);

  // an idle nudge so the gesture is discovered: the knob leans right twice, then rests
  useEffect(() => {
    hint.value = withRepeat(withSequence(withTiming(0, { duration: 1200 }), withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }), withSpring(0, spring.snap)), -1, false);
  }, [hint]);

  const tick = (q: number) => (q === 4 ? haptic.success() : haptic.light());
  const finish = () => onOpen();

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .onBegin(() => {
      start.value = x.value;
    })
    .onUpdate((e) => {
      if (done.value) return;
      x.value = Math.max(0, Math.min(max, start.value + e.translationX));
      const q = Math.floor((x.value / max) * 4);
      if (q > quarter.value && q < 4) {
        quarter.value = q;
        runOnJS(tick)(q);
      }
    })
    .onEnd((e) => {
      if (done.value) return;
      if (x.value / max > 0.82 || (e.velocityX > 900 && x.value / max > 0.45)) {
        done.value = 1;
        x.value = withTiming(max, { duration: 160, easing: Easing.out(Easing.cubic) }, () => runOnJS(finish)());
        runOnJS(tick)(4);
      } else {
        quarter.value = 0;
        x.value = withSpring(0, spring.flow);
      }
    });

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value + (x.value === 0 ? hint.value * 10 : 0) }] }));
  const text = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, max * 0.5], [1, 0], 'clamp') }));
  const trail = useAnimatedStyle(() => ({ width: x.value + KNOB, opacity: interpolate(x.value, [0, max * 0.3], [0, 1], 'clamp') }));

  return (
    <View testID={testID} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: H, direction: 'ltr' }}>
      <Glass radius={R.pill} style={StyleSheet.absoluteFill}>
        <Animated.View pointerEvents="none" style={[styles.label, text]}>
          <Txt v="label" align="center" color={C.text2}>
            {label}
          </Txt>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.trail, trail]}>
          <LinearGradient colors={[C.limeSoft, isLight ? 'rgba(12,74,68,0.22)' : 'rgba(33,163,65,0.30)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </Glass>
      <GestureDetector gesture={pan}>
        <Animated.View testID={`${testID}-knob`} style={[styles.knob, knob]}>
          <LinearGradient colors={isLight ? ['#176258', '#0C4A44'] : ['#34C85A', '#1B8C37']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: KNOB / 2 }]} />
          <View pointerEvents="none" style={styles.knobRim} />
          <Icon name="chevron.right" size={20} color={C.limeInk} weight="bold" />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingLeft: KNOB },
  trail: { position: 'absolute', left: PADDING, top: PADDING, bottom: PADDING, borderRadius: KNOB / 2, overflow: 'hidden' },
  knob: { position: 'absolute', left: PADDING, top: PADDING, width: KNOB, height: KNOB, borderRadius: KNOB / 2, alignItems: 'center', justifyContent: 'center' },
  knobRim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: KNOB / 2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)', borderBottomColor: 'rgba(255,255,255,0.08)' },
});
