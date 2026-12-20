import { type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { ease, useTheme } from '@/theme';
import { Txt } from '@/ui';

const APath = Animated.createAnimatedComponent(Path);

const START = 135; // degrees, clockwise from 3 o'clock: bottom-left
const SWEEP = 270;

/**
 * The five levels as stops on the ring. The light has travelled as far as the player's level; his stop is a filled
 * node in the signal colour inside a thin ring (no halo, no breathing: docs/UX_SIMPLIFY.md L10), the ones ahead are
 * empty rings. A dial, so it does not mirror.
 */
export function LevelRing({ size = 300, level, count = 5, children, delay = 200 }: { size?: number; level: number; count?: number; children?: ReactNode; delay?: number }) {
  const { C } = useTheme();
  const c = size / 2;
  const r = size / 2 - 28;
  const at = (i: number) => {
    const a = ((START + (i * SWEEP) / (count - 1)) * Math.PI) / 180;
    return { x: c + r * Math.cos(a), y: c + r * Math.sin(a), a };
  };
  const p0 = at(0);
  const p1 = at(count - 1);
  const d = `M ${p0.x} ${p0.y} A ${r} ${r} 0 1 1 ${p1.x} ${p1.y}`;
  const len = (r * SWEEP * Math.PI) / 180;
  const frac = Math.max(0, Math.min(1, (level - 1) / (count - 1)));

  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(frac, { duration: 1500, easing: ease.out }));
  }, [t, frac, delay]);
  const prog = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - t.value) }));

  return (
    <View style={{ width: size, height: size, direction: 'ltr' }}>
      <Svg width={size} height={size}>
        <Path d={d} stroke={C.lineStrong} strokeWidth={3} strokeLinecap="round" fill="none" />
        <APath d={d} stroke={C.lime} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={`${len} ${len}`} animatedProps={prog} />
        {Array.from({ length: count }).map((_, i) => {
          const p = at(i);
          if (i + 1 === level) {
            // his stop: the symbol, quiet (a ring and the ball in it)
            return (
              <G key={i}>
                <Circle cx={p.x} cy={p.y} r={10} fill={C.bg} stroke={C.lime} strokeWidth={2} />
                <Circle cx={p.x} cy={p.y} r={5} fill={C.lime} />
              </G>
            );
          }
          return i + 1 < level ? <Circle key={i} cx={p.x} cy={p.y} r={4.5} fill={C.lime} /> : <Circle key={i} cx={p.x} cy={p.y} r={5.5} fill={C.bg} stroke={C.text3} strokeWidth={1.5} />;
        })}
      </Svg>
      {/* numbers outside the ring */}
      {Array.from({ length: count }).map((_, i) => {
        const p = at(i);
        const ox = Math.cos(p.a) * 26;
        const oy = Math.sin(p.a) * 26;
        return (
          <View key={i} pointerEvents="none" style={{ position: 'absolute', left: p.x + ox - 12, top: p.y + oy - 11, width: 24, height: 22, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="cap" align="center" color={i + 1 === level ? C.text : i + 1 < level ? C.text2 : C.text4}>
              {i + 1}
            </Txt>
          </View>
        );
      })}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}
