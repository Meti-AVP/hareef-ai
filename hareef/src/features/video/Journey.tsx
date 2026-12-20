import { type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { interpolate, interpolateColor, type SharedValue, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useI18n } from '@/i18n';
import { ease, F, spring, useTheme } from '@/theme';
import { Row, springLayout, Txt } from '@/ui';
import { textIn, useSpringTo } from './Smooth';
import { useBreath } from './TagParts';

const ACircle = Animated.createAnimatedComponent(Circle);

export interface JourneyPoint {
  label: string;
  meta?: string;
}

const SWEEP = 0.75; // the ring is open at the bottom: three quarters of a turn
const START = 135; // degrees, clockwise from 3 o'clock
/** a point changes state when the light travelling along the ring reaches it, not before */
const ARRIVE = 620;

type State = 0 | 1 | 2; // next, now, done

/**
 * A video's life as points on the ring: the light travels along it from one point to the next and waits,
 * breathing, on the current one. `at` is the index of the current point; `done` lights that one too (journey over).
 * In Arabic the ring runs the other way round, so progress still moves in the reading direction.
 * It sits inside a glass panel, so nothing here is an opaque disc: the points are drawn light and rings that let
 * the material show through, and each springs to its new state as the light arrives.
 */
export function JourneyRing({ count, at, done, size = 148, children }: { count: number; at: number; done?: boolean; size?: number; children?: ReactNode }) {
  const { C } = useTheme();
  const { isRTL } = useI18n();
  const stroke = 3;
  const r = size / 2 - 12;
  const len = 2 * Math.PI * r;
  const arc = len * SWEEP;
  const frac = count > 1 ? Math.max(0, Math.min(1, at / (count - 1))) : 1;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(260, withTiming(frac, { duration: 1300, easing: ease.out }));
  }, [frac, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: arc * (1 - p.value) }));
  const breath = useBreath(!done);

  const pos = (i: number) => {
    const f = count > 1 ? i / (count - 1) : 1;
    const a = ((START + f * SWEEP * 360) * Math.PI) / 180;
    const x = size / 2 + r * Math.cos(a);
    return { x: isRTL ? size - x : x, y: size / 2 + r * Math.sin(a) };
  };

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', direction: 'ltr' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ scaleX: isRTL ? -1 : 1 }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.09)" strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${arc} ${len}`} transform={`rotate(${START} ${size / 2} ${size / 2})`} />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={C.lime} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${arc} ${len}`} animatedProps={props} transform={`rotate(${START} ${size / 2} ${size / 2})`} />
      </Svg>
      {Array.from({ length: count }).map((_, i) => {
        const { x, y } = pos(i);
        const state: State = i < at || (done && i === at) ? 2 : i === at ? 1 : 0;
        return <RingPoint key={i} x={x} y={y} state={state} breath={breath} />;
      })}
      {children}
    </View>
  );
}

/** One point on the ring. All three looks are drawn; the spring moves the point from one to the next. */
function RingPoint({ x, y, state, breath }: { x: number; y: number; state: State; breath: SharedValue<number> }) {
  const { C } = useTheme();
  const s = useSpringTo(state, spring.flow, ARRIVE);
  const near = (v: number, k: number) => {
    'worklet';
    return Math.max(0, 1 - Math.abs(v - k));
  };
  const next = useAnimatedStyle(() => ({ opacity: near(s.value, 0), transform: [{ scale: 1 - 0.4 * Math.min(1, Math.max(0, s.value)) }] }));
  const now = useAnimatedStyle(() => ({ opacity: near(s.value, 1), transform: [{ scale: 0.55 + 0.45 * near(s.value, 1) }] }));
  const halo = useAnimatedStyle(() => ({ opacity: (0.42 - breath.value * 0.3) * near(s.value, 1), transform: [{ scale: 1 + breath.value * 0.55 }] }));
  const lit = useAnimatedStyle(() => {
    const d = Math.max(0, Math.min(1, s.value - 1));
    return { opacity: d, transform: [{ scale: 0.4 + 0.6 * d }] };
  });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 11, top: y - 11, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
      {/* ahead: a quiet hollow ring */}
      <Animated.View style={[{ position: 'absolute', width: 9, height: 9, borderRadius: 4.5, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.16)' }, next]} />
      {/* here: breathing, a lime rim around a white centre */}
      <Animated.View style={[{ position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: C.lime }, halo]} />
      <Animated.View style={[{ position: 'absolute', width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: C.lime, alignItems: 'center', justifyContent: 'center' }, now]}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.text }} />
      </Animated.View>
      {/* behind: lit */}
      <Animated.View style={[{ position: 'absolute', width: 11, height: 11, borderRadius: 5.5, backgroundColor: C.lime }, lit]} />
    </View>
  );
}

/** The same points as words, next to the ring. */
export function JourneyList({ points, at, done }: { points: JourneyPoint[]; at: number; done?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 9 }}>
      {points.map((p, i) => {
        // a finished journey ends on its last point: that one is the headline
        const state: State = i === at ? 1 : i < at ? 2 : 0;
        return <ListRow key={i} point={p} state={state} />;
      })}
    </View>
  );
}

/**
 * One line of the journey. Its dot takes its colour on a spring, the headline style and the quiet style cross-fade
 * (fonts cannot be tweened), and when the meta line appears the list makes room on a spring.
 */
function ListRow({ point, state }: { point: JourneyPoint; state: State }) {
  const { C } = useTheme();
  const s = useSpringTo(state, spring.flow, ARRIVE);
  const dot = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(s.value, [0, 1, 2], [C.text4, C.lime, C.lime]),
    opacity: interpolate(s.value, [0, 1, 2], [1, 1, 0.55], 'clamp'),
    transform: [{ scale: interpolate(s.value, [0, 1, 2], [1, 1.2, 1], 'clamp') }],
  }));
  const head = useAnimatedStyle(() => ({ opacity: interpolate(s.value, [0, 1, 2], [0, 1, 0], 'clamp') }));
  const quiet = useAnimatedStyle(() => ({ opacity: interpolate(s.value, [0, 1, 2], [0.28, 0, 0.65], 'clamp') }));
  return (
    <Animated.View layout={springLayout}>
      <Row gap={10}>
        <Animated.View style={[{ width: 7, height: 7, borderRadius: 4 }, dot]} />
        <View style={{ flex: 1 }}>
          <View style={{ height: 21, justifyContent: 'center' }}>
            <Animated.View style={[{ position: 'absolute', left: 0, right: 0 }, quiet]}>
              <Txt v="sub" numberOfLines={1} style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 21 }}>
                {point.label}
              </Txt>
            </Animated.View>
            <Animated.View style={[{ position: 'absolute', left: 0, right: 0 }, head]}>
              <Txt v="sub" numberOfLines={1} style={{ fontFamily: F.semibold, fontSize: 15, lineHeight: 21 }}>
                {point.label}
              </Txt>
            </Animated.View>
          </View>
          {point.meta && state !== 0 ? (
            <Animated.View key={point.meta} entering={textIn()}>
              <Txt v="cap" numberOfLines={1} color={C.text3} style={{ fontSize: 10.5, lineHeight: 15 }}>
                {point.meta}
              </Txt>
            </Animated.View>
          ) : null}
        </View>
      </Row>
    </Animated.View>
  );
}
