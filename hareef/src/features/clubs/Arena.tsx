import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolate, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { haptic, useTheme } from '@/theme';
import { arenaLight, arenaOf, stadiumOf } from './stadia';
import { StadiumObject } from './StadiumObject';

/**
 * The way into a club's stadium, played once when its page opens:
 *  1. outside: the same stadium as in the list, standing on the page, a little bigger;
 *  2. the camera pushes in toward the gate under the emblem (a push, not a zoom gimmick: it accelerates, the page
 *     darkens), and cuts on the move to the inside, which keeps drifting forward;
 *  3. the stadium's LED light comes up in the club colour;
 *  4. the floodlight banks bang on one at a time, in reading order, each with a haptic;
 *  5. `onReady`: the page raises what the club needs over the pitch.
 * Tap anywhere to skip to the end. Reduce Motion: straight to the end.
 * All layers are images (expo-image) moved by Reanimated transforms and opacities: no glass in here.
 */
export interface ArenaHandle {
  skip: () => void;
}

const T = {
  hold: 380, // the native push settles
  push: 560, // the push toward the gate
  cut: 170, // the cut, on the move
  drift: 3200, // the inside keeps moving forward
  colour: 40, // after the cut: the LED light comes up at once (the inside is never a black frame)
  colourIn: 620,
  flood0: 640, // after the cut: first floodlight bank
  floodGap: 210,
  ready: 160, // after the last bank: the page raises its content
};

export const Arena = forwardRef<ArenaHandle, { clubId: string; isRTL: boolean; onReady: () => void; testID?: string }>(function Arena({ clubId, isRTL, onReady, testID }, ref) {
  const { isLight, C } = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const ext = stadiumOf(clubId, isLight);
  const inside = arenaOf(clubId, isLight);
  const tint = arenaLight(clubId);

  const push = useSharedValue(0); // 0 outside .. 1 at the gate
  const cut = useSharedValue(ext ? 0 : 1); // 0 exterior visible .. 1 inside
  const drift = useSharedValue(0);
  const colour = useSharedValue(0);
  const floods = [useSharedValue(0), useSharedValue(0), useSharedValue(0), useSharedValue(0)];
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const all: SharedValue<number>[] = [push, cut, drift, colour, ...floods];
    all.forEach((v) => cancelAnimation(v));
    push.value = withTiming(1, { duration: 120 });
    cut.value = withTiming(1, { duration: 200 });
    drift.value = withTiming(1, { duration: 400 });
    colour.value = withTiming(1, { duration: 300 });
    floods.forEach((f) => (f.value = withTiming(1, { duration: 240 })));
    onReady();
  };
  useImperativeHandle(ref, () => ({ skip: finish }));

  useEffect(() => {
    let alive = true;
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(() => alive && fn(), ms));
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        if (reduce || !inside) {
          finish();
          return;
        }
        const tCut = ext ? T.hold + T.push - 60 : 0;
        if (ext) push.value = withDelay(T.hold, withTiming(1, { duration: T.push, easing: Easing.bezier(0.55, 0, 0.85, 0.35) }));
        cut.value = withDelay(tCut, withTiming(1, { duration: T.cut, easing: Easing.out(Easing.quad) }));
        drift.value = withDelay(tCut, withTiming(1, { duration: T.drift, easing: Easing.bezier(0.16, 1, 0.3, 1) }));
        colour.value = withDelay(tCut + T.colour, withTiming(1, { duration: T.colourIn, easing: Easing.bezier(0.33, 0, 0.2, 1) }));
        // banks in reading order: the layers go left to right in the picture, and the inside is mirrored in RTL
        // (a stadium reads the same either way), so they strike right to left there. The last layer is the whole
        // lit stadium (opaque): it settles everything to the final picture.
        floods.forEach((f, k) => {
          const t = tCut + T.flood0 + k * T.floodGap;
          // a real bank strikes, dips and settles
          f.value = withDelay(t, withSequence(withTiming(1, { duration: 60 }), withTiming(0.62, { duration: 70 }), withTiming(1, { duration: 140 })));
          at(t, k === 3 ? haptic.heavy : haptic.medium);
        });
        at(tCut + T.flood0 + 3 * T.floodGap + T.ready, () => {
          done.current = true;
          onReady();
        });
      });
    return () => {
      alive = false;
      timers.current.forEach(clearTimeout);
    };
    // play once per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the stadium on the page, as in the list but spanning the screen, a little above the middle; it pushes toward
  // the gate (just under the emblem). Night: the black page darkens further as it goes. Pearl: no grey wash; over the
  // last part of the push the paper itself dissolves into the inside picture (already in place under it), so the
  // page turns into the stadium's own dusk, never into grey
  const objW = W + 8;
  const objH = ext ? objW / ext.aspect : 0;
  const objX = (W - objW) / 2;
  const objY = H * 0.42 - objH / 2;
  const px = objX + (ext ? ext.focus[0] : 0.5) * objW;
  const py = objY + (ext ? ext.focus[1] + 0.05 : 0.5) * objH;
  const S = 4.4;
  const extStyle = useAnimatedStyle(() => {
    const s = 1 + (S - 1) * push.value;
    return {
      opacity: 1 - cut.value,
      transform: [{ translateX: (px - W / 2) * (1 - s) }, { translateY: (py - H / 2) * (1 - s) }, { scale: s }],
    };
  });
  const extShade = useAnimatedStyle(() => ({ opacity: isLight ? 0 : push.value * 0.6 }));
  const paperStyle = useAnimatedStyle(() => ({ opacity: isLight ? interpolate(push.value, [0.3, 1], [1, 0], 'clamp') : 1 }));
  const topShade = useAnimatedStyle(() => ({ opacity: cut.value }));
  const flip = isRTL ? -1 : 1;
  const underPaper = isLight && !!ext; // Pearl: the inside waits, whole, under the paper
  const inStyle = useAnimatedStyle(() => ({ opacity: underPaper ? 1 : cut.value, transform: [{ scale: 1.0 + 0.075 * drift.value }, { translateY: -10 * drift.value }, { scaleX: flip }] }));
  const colourStyle = useAnimatedStyle(() => ({ opacity: colour.value }));
  const fStyles = floods.map((f) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => ({ opacity: f.value })),
  );

  return (
    <View testID={testID} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} />
      {inside ? (
        <Animated.View style={[StyleSheet.absoluteFill, inStyle]}>
          <Image source={inside.dark} contentFit="cover" style={StyleSheet.absoluteFill} />
          {inside.floods.map((src, k) => (
            <Animated.View key={k} style={[StyleSheet.absoluteFill, fStyles[k]]}>
              <Image source={src} contentFit="cover" style={StyleSheet.absoluteFill} />
            </Animated.View>
          ))}
          {inside.colour ? (
            <Animated.View style={[StyleSheet.absoluteFill, colourStyle]}>
              <Image source={inside.colour} tintColor={tint} contentFit="cover" style={StyleSheet.absoluteFill} />
            </Animated.View>
          ) : null}
        </Animated.View>
      ) : null}
      {ext ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, extStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }, paperStyle]} />
          <StadiumObject clubId={clubId} width={objW} style={{ position: 'absolute', left: objX, top: objY }} />
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, extShade]} />
        </Animated.View>
      ) : null}
      {/* part of the picture: the top settles for the status bar and the floating buttons */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 150 }, topShade]}>
        <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {/* tap anywhere to skip the way in */}
      <Pressable testID="arena-skip" accessibilityLabel="skip" onPress={finish} style={StyleSheet.absoluteFill} />
    </View>
  );
});
