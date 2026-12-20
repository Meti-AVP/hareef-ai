import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, runOnJS, type SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { haptic, useTheme } from '@/theme';
import { hasLiquidGlass, Txt, Well, withAlpha } from '@/ui';

const ITEM = 130;
/** width of the soft edge where the years fade out at the sides */
const EDGE = 92;

/**
 * A horizontal wheel of years in big thin numerals. The year in the middle is the chosen one; its neighbours
 * shrink and fade away to the sides. Always left-to-right (older to younger), in both languages.
 * The box is the kit's selected well (UX_SIMPLIFY 2.5: the year is the one selected thing, so the small pool of
 * light gathers at its bottom edge). On iOS 26 the years themselves fade at its edges (a gradient laid over glass
 * would show as bands); elsewhere gradients in the well's colour do it.
 */
export function YearWheel({ years, value, onChange, height = 132 }: { years: number[]; value: number; onChange: (y: number) => void; height?: number }) {
  const { C } = useTheme();
  const liquid = hasLiquidGlass();
  const ref = useRef<Animated.ScrollView>(null);
  const [w, setW] = useState(0);
  // where the wheel opens: fixed for the life of the wheel (a moving contentOffset would fight the finger)
  const [start] = useState(() => Math.max(0, years.indexOf(value)));
  const x = useSharedValue(start * ITEM);
  const last = useSharedValue(start);
  const placed = useRef(false);

  const pick = (i: number) => {
    const y = years[Math.max(0, Math.min(years.length - 1, i))];
    haptic.tap();
    onChange(y);
  };
  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
    const i = Math.round(e.contentOffset.x / ITEM);
    if (i !== last.value) {
      last.value = i;
      runOnJS(pick)(i);
    }
  });

  useEffect(() => {
    if (!w || placed.current) return;
    placed.current = true;
    // the web preview has no contentOffset prop: place the wheel once it has a width
    const t = setTimeout(() => ref.current?.scrollTo({ x: start * ITEM, animated: false }), 0);
    return () => clearTimeout(t);
  }, [w, start]);

  const side = Math.max(0, (w - ITEM) / 2);
  const inner = (
    <>
      {w ? (
        <Animated.ScrollView
          ref={ref}
          testID="year-wheel"
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={ITEM}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          contentOffset={{ x: start * ITEM, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: side, alignItems: 'center' }}>
          {years.map((y, i) => (
            <Year key={y} y={y} i={i} x={x} height={height} half={liquid ? w / 2 : 0} onPress={() => ref.current?.scrollTo({ x: i * ITEM, animated: true })} />
          ))}
        </Animated.ScrollView>
      ) : null}
      {liquid ? null : (
        <>
          <LinearGradient pointerEvents="none" colors={[C.wellUp, withAlpha(C.wellUp, 0)]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[styles.fade, { left: 0 }]} />
          <LinearGradient pointerEvents="none" colors={[withAlpha(C.wellUp, 0), C.wellUp]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[styles.fade, { right: 0 }]} />
        </>
      )}
    </>
  );

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, direction: 'ltr' }}>
      <Well selected radius={24} pad={0} style={{ flex: 1 }}>
        {inner}
      </Well>
    </View>
  );
}

/** `half`: half the box width when the years fade at the edges themselves (iOS 26); 0 when gradients do it */
function Year({ y, i, x, height, half, onPress }: { y: number; i: number; x: SharedValue<number>; height: number; half: number; onPress: () => void }) {
  const a = useAnimatedStyle(() => {
    const d = Math.abs(x.value / ITEM - i);
    const edge = half ? interpolate(d * ITEM, [half - EDGE, half + 20], [1, 0], Extrapolation.CLAMP) : 1;
    return {
      opacity: interpolate(d, [0, 1, 2, 3], [1, 0.34, 0.14, 0.05], Extrapolation.CLAMP) * edge,
      transform: [{ scale: interpolate(d, [0, 1, 2], [1, 0.5, 0.36], Extrapolation.CLAMP) }],
    };
  });
  return (
    <Pressable testID={`year-${y}`} accessibilityRole="button" accessibilityLabel={String(y)} onPress={onPress} style={{ width: ITEM, height, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ width: ITEM * 1.5, alignItems: 'center' }, a]}>
        <Txt v="numL" align="center">
          {y}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', top: 0, bottom: 0, width: EDGE },
});
