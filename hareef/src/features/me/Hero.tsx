import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect } from 'react';
import { type GestureResponderEvent, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { dur, ease, spring, useTheme } from '@/theme';
import { Glass, GlassCircle, hasLiquidGlass, irisBack, Row, TopScrim, Txt, type useTopScrim, withAlpha } from '@/ui';
import type { Art } from './art';
import { ArtView } from './bits';

/**
 * The render at the top of a pushed screen. A dark or transparent render sits on the stage and melts into it; a
 * light-studio render gets the rounded studio card of `Stage`. It settles from a slight zoom whenever `zoomKey`
 * changes (1.04 to 1, docs/UX_SIMPLIFY.md 1.10), so swapping the pose is felt even before the picture changes.
 */
export function HeroArt({ art, height, headroom = 0, zoomKey, children, fit, fade = 96, style }: { art: Art; height: number; /** space kept clear above the picture (status bar): the backdrop simply continues there */ headroom?: number; zoomKey?: string | number; children?: ReactNode; fit?: 'contain' | 'cover'; fade?: number; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const light = art.tone === 'light';
  const zoom = useSharedValue(1.04);
  useEffect(() => {
    zoom.value = 1.04;
    zoom.value = withTiming(1, { duration: dur.cine, easing: ease.out });
  }, [zoomKey, zoom]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  return (
    <View style={[{ height, overflow: 'hidden', backgroundColor: light ? (art.top ?? C.studio) : C.bg }, light ? styles.card : null, style]}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, top: headroom }, a]}>
        <ArtView art={art} fit={fit} melt style={StyleSheet.absoluteFill} />
      </Animated.View>
      {light && headroom && art.top ? <LinearGradient pointerEvents="none" colors={[art.top, art.top + '00']} style={{ position: 'absolute', left: 0, right: 0, top: headroom - 2, height: 36 }} /> : null}
      {!light && fade ? <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), C.bg]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: fade }} /> : null}
      {children}
    </View>
  );
}

/** Floating row over a hero: glass back button (the iris grows from it), an optional small glass label and action. */
export function HeroBar({ label, onLight, right, close, onBack }: { label?: string; onLight?: boolean; right?: ReactNode; close?: boolean; onBack?: (e: GestureResponderEvent) => void }) {
  const insets = useSafeAreaInsets();
  const { backChevron } = useI18n();
  return (
    <Row justify="space-between" style={{ paddingTop: insets.top + 4, paddingHorizontal: 16 }}>
      <GlassCircle icon={close ? 'xmark' : backChevron} onLight={onLight} testID="topbar-back" onPress={onBack ?? ((e) => irisBack('/', e))} />
      {label ? (
        <Glass onLight={onLight} clear radius={22} style={{ paddingHorizontal: 16, paddingVertical: 8, maxWidth: '62%' }}>
          <Txt v="cap" align="center" numberOfLines={1}>
            {label}
          </Txt>
        </Glass>
      ) : (
        <View />
      )}
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </Row>
  );
}

/**
 * The same bar pinned over a scrolling screen. Pass the page's `useTopScrim()` and the kit's solid scrim sits
 * under the glass (a sibling, never its parent), so nothing scrolls into the clock or the back button.
 */
export function FloatBar({ scrim, ...props }: Parameters<typeof HeroBar>[0] & { scrim?: ReturnType<typeof useTopScrim> }) {
  return (
    <>
      {scrim ? <TopScrim scrim={scrim} /> : null}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <HeroBar {...props} />
      </View>
    </>
  );
}

/**
 * Content that slides in along the reading direction whenever `k` changes (a step, a tab, a group): 24 pt with the
 * flow spring. The content holds glass tiles, so on iOS 26 it only slides (the tiles rise in by themselves);
 * elsewhere it also fades.
 */
export function Swap({ k, dir = 1, children, style }: { k: string | number; dir?: 1 | -1; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { sign } = useI18n();
  const t = useSharedValue(0);
  const from = useSharedValue(0);
  useEffect(() => {
    from.value = dir * sign * 24;
    t.value = 0;
    t.value = withSpring(1, spring.flow);
  }, [k, dir, sign, t, from]);
  const noFade = hasLiquidGlass();
  const a = useAnimatedStyle(() => ({ opacity: noFade ? 1 : Math.min(1, t.value * 1.5), transform: [{ translateX: (1 - t.value) * from.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  card: { borderBottomLeftRadius: 40, borderBottomRightRadius: 40 },
});
