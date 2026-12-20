import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { ease, spring, useTheme } from '@/theme';

import { GlideTxt } from './AuthParts';

const NODE = 38;

export interface ConsentPoint {
  label: string;
  /** small line under the label (a time, or "waiting") */
  note?: string;
}

/**
 * Three points drawn with the ring. A point that has happened is the full symbol (a ring in the signal colour, the
 * ball inside); the one we are waiting for is a 10 pt dot in the signal colour that breathes (the one thing being
 * waited on); the rest are empty rings. No glow anywhere (UX_SIMPLIFY L9). `reached` is the index of the last point
 * done (-1 = none). It lives inside a panel: everything here is content, so it may fade; the labels' colours glide.
 */
export function ConsentTimeline({ points, reached }: { points: ConsentPoint[]; reached: number }) {
  const { C } = useTheme();
  return (
    <View style={{ flexDirection: 'row' }}>
      {points.map((p, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
            <Line on={reached >= i} hidden={i === 0} delay={260} />
            <Node done={reached >= i} waiting={reached + 1 === i} />
            <Line on={reached >= i + 1} hidden={i === points.length - 1} delay={0} />
          </View>
          <GlideTxt on={reached >= i} offColor={C.text3} box={{ marginTop: 10 }} v="cap" align="center">
            {p.label}
          </GlideTxt>
          {p.note ? (
            <GlideTxt on={reached + 1 === i} color={C.text2} offColor={C.text3} v="cap" align="center">
              {p.note}
            </GlideTxt>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Line({ on, hidden, delay }: { on: boolean; hidden: boolean; delay: number }) {
  const { C } = useTheme();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = on ? withDelay(delay, withTiming(1, { duration: 260, easing: ease.inOut })) : withTiming(0, { duration: 160 });
  }, [on, delay, v]);
  const fill = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  return (
    <View style={{ flex: 1, height: 2, backgroundColor: hidden ? 'transparent' : C.lineStrong }}>
      {hidden ? null : <Animated.View style={[{ height: 2, backgroundColor: C.lime }, fill]} />}
    </View>
  );
}

function Node({ done, waiting }: { done: boolean; waiting: boolean }) {
  const { C } = useTheme();
  const v = useSharedValue(done ? 1 : 0);
  const breath = useSharedValue(0);
  const wait = useSharedValue(waiting ? 1 : 0);
  useEffect(() => {
    v.value = done ? withDelay(420, withSpring(1, spring.snap)) : withSpring(0, spring.snap);
  }, [done, v]);
  useEffect(() => {
    wait.value = withSpring(waiting ? 1 : 0, spring.flow);
    breath.value = waiting ? withRepeat(withSequence(withTiming(1, { duration: 1300, easing: ease.inOut }), withTiming(0, { duration: 1300, easing: ease.inOut })), -1) : withSpring(0, spring.flow);
  }, [waiting, breath, wait]);
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, v.value)), transform: [{ scale: 0.7 + v.value * 0.3 }] }));
  const ball = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, v.value) }] }));
  // the point being waited on: a 10 pt dot that breathes (opacity and a small scale; it is not glass)
  const dot = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, wait.value)) * (0.45 + breath.value * 0.55), transform: [{ scale: Math.max(0, wait.value) * (0.9 + breath.value * 0.1) }] }));
  const base = useAnimatedStyle(() => ({ borderColor: interpolateColor(Math.min(1, Math.max(0, wait.value)), [0, 1], [C.text4, C.text3]) }));
  return (
    <View style={styles.node}>
      <Animated.View style={[styles.ring, base]} />
      <Animated.View style={[styles.ring, { borderColor: C.lime }, ring]} />
      <Animated.View style={[styles.ball, { backgroundColor: C.text }, ball]} />
      <Animated.View style={[styles.dot, { backgroundColor: C.lime }, dot]} />
    </View>
  );
}

const styles = StyleSheet.create({
  node: { width: NODE, height: NODE, alignItems: 'center', justifyContent: 'center', marginHorizontal: 6 },
  ring: { position: 'absolute', width: NODE - 4, height: NODE - 4, borderRadius: NODE, borderWidth: 3.5 },
  ball: { width: 12, height: 12, borderRadius: 6 },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
});
