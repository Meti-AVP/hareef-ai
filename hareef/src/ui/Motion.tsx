import { type ReactNode, useEffect } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { spring, STAGGER } from '@/theme';
import { hasLiquidGlass } from './Glass';

/**
 * Entrance for a block of content: rises into place, staggered by `i` in reading order.
 * On iOS 26 nearly every block contains Liquid Glass, and UIKit stops drawing glass while a parent's alpha is
 * below 1, so there the block moves and scales only and the glass inside materializes itself. Pass `fade` for a
 * block that holds no glass at all (plain text, an image) to fade it as well.
 */
export function Rise({ children, i = 0, from = 18, fade = false, style, delay = 0 }: { children: ReactNode; i?: number; from?: number; fade?: boolean; /** @deprecated kept for older call sites: glass is the default now */ glass?: boolean; style?: StyleProp<ViewStyle>; delay?: number }) {
  const p = useSharedValue(0);
  const noFade = hasLiquidGlass() && !fade;
  useEffect(() => {
    p.value = withDelay(delay + i * STAGGER, withSpring(1, spring.flow));
  }, [p, i, delay]);
  const a = useAnimatedStyle(() => ({
    opacity: noFade ? 1 : Math.min(1, p.value * 1.6),
    transform: [{ translateY: (1 - p.value) * from }, { scale: noFade ? 0.94 + p.value * 0.06 : 0.985 + p.value * 0.015 }],
  }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/**
 * Glass-safe entering animation for items that appear in a list (a filter changes, a row is added):
 * `<Animated.View entering={riseIn(i)} layout={springLayout}>`. Transform only, staggered.
 */
export function riseIn(i = 0) {
  const d = Math.min(i, 8) * STAGGER;
  return () => {
    'worklet';
    return {
      initialValues: { transform: [{ translateY: 16 }, { scale: 0.95 }] },
      animations: { transform: [{ translateY: withDelay(d, withSpring(0, spring.flow)) }, { scale: withDelay(d, withSpring(1, spring.flow)) }] },
    };
  };
}

/** Items that stay slide to their new place with the same spring when the list around them changes. */
export const springLayout = LinearTransition.springify().damping(spring.flow.damping).stiffness(spring.flow.stiffness).mass(spring.flow.mass);

/** Number that rolls up to its value. */
export function useCountUp(target: number, duration = 900, delay = 0) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withTiming(target, { duration }));
  }, [target, duration, delay, v]);
  return v;
}
