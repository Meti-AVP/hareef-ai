import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, type SharedValue, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { ease, makeStyles, spring, useTheme } from '@/theme';
import { withAlpha } from '@/ui/Glass';

const ACircle = Animated.createAnimatedComponent(Circle);

/** A box in frame space (0..1, top-left origin). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const R0 = 44; // ring radius inside the 100 x 100 drawing
const LEN = 2 * Math.PI * R0;

/**
 * The ring: "this is you". A lime circle lying on the pitch under the player's feet (drawn round, then flattened,
 * so its near and far edges thin out the way a real ring on the ground does), with a small marker over his head.
 * `lock` 0→1 is the lock-on (it drops in from wide and snaps), `progress` 0→1 draws the stroke while the model
 * learns the player, `ping` 0→1 is the ripple that confirms the lock.
 */
export function YouRing({ box, fw, fh, lock, progress, ping }: { box: SharedValue<Rect | null>; fw: number; fh: number; lock: SharedValue<number>; progress: SharedValue<number>; ping: SharedValue<number> }) {
  const { C } = useTheme();
  const styles = useStyles();
  const ring = useAnimatedStyle(() => {
    const b = box.value;
    if (!b) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scaleX: 0.01 }, { scaleY: 0.01 }] };
    const rw = Math.max(b.h * fh * 0.66, 34);
    const rh = rw * 0.34;
    const cx = (b.x + b.w / 2) * fw;
    const cy = (b.y + b.h) * fh - rh * 0.16;
    const k = 1 + (1 - lock.value) * 1.7;
    return { opacity: Math.min(1, lock.value * 2.4), transform: [{ translateX: cx - 50 }, { translateY: cy - 50 }, { scaleX: (rw / 100) * k }, { scaleY: (rh / 100) * k }] };
  });
  const ripple = useAnimatedStyle(() => {
    const b = box.value;
    if (!b || ping.value <= 0 || ping.value >= 1) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scaleX: 0.01 }, { scaleY: 0.01 }] };
    const rw = Math.max(b.h * fh * 0.66, 34);
    const rh = rw * 0.34;
    const cx = (b.x + b.w / 2) * fw;
    const cy = (b.y + b.h) * fh - rh * 0.16;
    const k = 1 + ping.value * 1.5;
    return { opacity: (1 - ping.value) * 0.7, transform: [{ translateX: cx - 50 }, { translateY: cy - 50 }, { scaleX: (rw / 100) * k }, { scaleY: (rh / 100) * k }] };
  });
  const head = useAnimatedStyle(() => {
    const b = box.value;
    if (!b) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.01 }] };
    const cx = (b.x + b.w / 2) * fw;
    const top = b.y * fh;
    return { opacity: Math.min(1, lock.value * 2.4), transform: [{ translateX: cx - 6 }, { translateY: top - 15 - (1 - lock.value) * 14 }, { scale: 1 }] };
  });
  const arc = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - Math.max(0, Math.min(1, progress.value))) }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.base, ripple]}>
        <Svg width={100} height={100}>
          <Circle cx={50} cy={50} r={R0} stroke={C.onImageSignal} strokeWidth={3} fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.base, ring]}>
        <Svg width={100} height={100}>
          <Defs>
            <RadialGradient id="youfill" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
              <Stop offset="0.35" stopColor={C.onImageSignal} stopOpacity={0} />
              <Stop offset="0.86" stopColor={C.onImageSignal} stopOpacity={0.22} />
              <Stop offset="1" stopColor={C.onImageSignal} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill="url(#youfill)" />
          <Circle cx={50} cy={50} r={R0} stroke={C.onImageSignal} strokeOpacity={0.2} strokeWidth={15} fill="none" />
          <Circle cx={50} cy={50} r={R0} stroke={C.onImageSignal} strokeOpacity={0.3} strokeWidth={7} fill="none" />
          <ACircle cx={50} cy={50} r={R0} stroke={C.onImageSignal} strokeWidth={7} strokeLinecap="round" fill="none" strokeDasharray={`${LEN} ${LEN}`} animatedProps={arc} transform="rotate(-90 50 50)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.head, head]} />
    </View>
  );
}

/** The same ring, still: lying on the floor under a figure (the player's card). */
export function GroundRing({ width }: { width: number }) {
  const { C } = useTheme();
  const h = width * 0.34;
  return (
    <View pointerEvents="none" style={{ width, height: h, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 100, height: 100, transform: [{ scaleX: width / 100 }, { scaleY: h / 100 }] }}>
        <Svg width={100} height={100}>
          <Defs>
            <RadialGradient id="groundfill" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
              <Stop offset="0.3" stopColor={C.onImageSignal} stopOpacity={0} />
              <Stop offset="0.86" stopColor={C.onImageSignal} stopOpacity={0.2} />
              <Stop offset="1" stopColor={C.onImageSignal} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill="url(#groundfill)" />
          <Circle cx={50} cy={50} r={R0} stroke={C.onImageSignal} strokeOpacity={0.18} strokeWidth={13} fill="none" />
          <Circle cx={50} cy={50} r={R0} stroke={C.onImageSignal} strokeWidth={4.5} fill="none" />
        </Svg>
      </View>
    </View>
  );
}

/** One detected person: four quiet corner marks. */
function Bracket({ r, fw, fh, i, show, hot, breath }: { r: Rect; fw: number; fh: number; i: number; show: boolean; hot: boolean; breath: SharedValue<number> }) {
  const { C } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = show ? withDelay(i * 55, withSpring(1, spring.flow)) : withTiming(0, { duration: 200 });
  }, [show, i, p]);
  const w = Math.max(r.w * fw + 8, 22);
  const h = Math.max(r.h * fh + 8, 34);
  const left = (r.x + r.w / 2) * fw - w / 2;
  const top = (r.y + r.h / 2) * fh - h / 2;
  const L = Math.max(6, Math.min(13, Math.min(w, h) * 0.26));
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 1.5) * (hot ? 1 : 0.5 + 0.38 * breath.value), transform: [{ scale: 1.22 - 0.22 * p.value }] }));
  const color = hot ? C.onImageSignal : C.onImage;
  const t = hot ? 2 : 1.5;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left, top, width: w, height: h }, a]}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: L, height: L, borderLeftWidth: t, borderTopWidth: t, borderColor: color, borderTopLeftRadius: 3 }} />
      <View style={{ position: 'absolute', right: 0, top: 0, width: L, height: L, borderRightWidth: t, borderTopWidth: t, borderColor: color, borderTopRightRadius: 3 }} />
      <View style={{ position: 'absolute', left: 0, bottom: 0, width: L, height: L, borderLeftWidth: t, borderBottomWidth: t, borderColor: color, borderBottomLeftRadius: 3 }} />
      <View style={{ position: 'absolute', right: 0, bottom: 0, width: L, height: L, borderRightWidth: t, borderBottomWidth: t, borderColor: color, borderBottomRightRadius: 3 }} />
    </Animated.View>
  );
}

/** Everyone the model found in the frame. They breathe slowly: they are the thing waiting for the player's tap. */
export function Brackets({ boxes, fw, fh, show, hot }: { boxes: Rect[]; fw: number; fh: number; show: boolean; hot?: Rect[] }) {
  const breath = useSharedValue(0);
  useEffect(() => {
    if (show) breath.value = withRepeat(withTiming(1, { duration: 1500, easing: ease.inOut }), -1, true);
    else cancelAnimation(breath);
    return () => cancelAnimation(breath);
  }, [show, breath]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {boxes.map((b, i) => (
        <Bracket key={`${i}-${b.x.toFixed(3)}-${b.y.toFixed(3)}`} r={b} fw={fw} fh={fh} i={i} show={show} hot={!!hot?.includes(b)} breath={breath} />
      ))}
    </View>
  );
}

/** A band of light crossing the frame while the model looks at it. */
export function Sweep({ on, fw, fh }: { on: boolean; fw: number; fh: number }) {
  const { C } = useTheme();
  const x = useSharedValue(0);
  const o = useSharedValue(0);
  useEffect(() => {
    if (on) {
      x.value = 0;
      x.value = withRepeat(withTiming(1, { duration: 1050, easing: Easing.bezier(0.45, 0, 0.55, 1) }), -1, false);
      o.value = withTiming(1, { duration: 160 });
    } else {
      o.value = withTiming(0, { duration: 320 }, (f) => {
        if (f) cancelAnimation(x);
      });
    }
    return () => cancelAnimation(x);
  }, [on, x, o]);
  const BAND = 110;
  const a = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: -BAND + x.value * (fw + BAND) }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: BAND, height: fh, direction: 'ltr' }, a]}>
      <LinearGradient colors={[withAlpha(C.onImageSignal, 0), withAlpha(C.onImageSignal, 0.05), withAlpha(C.onImageSignal, 0.3)]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 1.5, backgroundColor: C.onImageSignal }} />
    </Animated.View>
  );
}

const useStyles = makeStyles((C) => ({
  base: { position: 'absolute', left: 0, top: 0, width: 100, height: 100 },
  head: {
    position: 'absolute', left: 0, top: 0, width: 0, height: 0,
    borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: C.onImageSignal,
  },
}));
