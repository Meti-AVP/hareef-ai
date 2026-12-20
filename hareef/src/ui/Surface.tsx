import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useI18n } from '@/i18n';
import { type Palette, R, spring, useTheme } from '@/theme';
import { Glass, hasLiquidGlass, withAlpha } from './Glass';

/**
 * Light pooled at one edge. Since the 2026-12-19 direction it is ONLY for selected things (a chosen tile, the active
 * step): small, gathered at one end, never a halo around a card. Surfaces get their light from the rim (see Panel).
 */
export function Glow({ color, intensity = 0.38, from = 'bottom', spread = 0.85, style }: { color?: string; intensity?: number; from?: 'bottom' | 'top' | 'center'; spread?: number; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const id = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const cy = from === 'bottom' ? 112 : from === 'top' ? -12 : 50;
  const c = color ?? C.lime;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={id} cx="50" cy={cy} rx={62 * spread} ry={74 * spread} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={c} stopOpacity={intensity} />
            <Stop offset="0.55" stopColor={c} stopOpacity={intensity * 0.28} />
            <Stop offset="1" stopColor={c} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/**
 * Very quiet depth behind every screen. Night: large dark arcs, like stage rigging out of focus.
 * Pearl: fine drawn line-work (pitch geometry) in petrol and gold, barely there.
 */
export function Ambient() {
  const { C, isLight } = useTheme();
  if (isLight) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <Circle cx="390" cy="96" r="150" stroke={C.lime} strokeOpacity={0.07} strokeWidth={1} fill="none" />
          <Circle cx="390" cy="96" r="112" stroke={C.gold} strokeOpacity={0.16} strokeWidth={0.8} fill="none" />
          <Path d="M240 96 H540 M390 -54 V246" stroke={C.lime} strokeOpacity={0.05} strokeWidth={1} />
          <Circle cx="-20" cy="800" r="180" stroke={C.gold} strokeOpacity={0.12} strokeWidth={0.8} fill="none" />
          <Circle cx="-20" cy="800" r="140" stroke={C.lime} strokeOpacity={0.06} strokeWidth={1} fill="none" />
        </Svg>
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Circle cx="430" cy="120" r="330" stroke="#FFFFFF" strokeOpacity={0.028} strokeWidth={70} fill="none" />
        <Circle cx="-60" cy="760" r="300" stroke="#FFFFFF" strokeOpacity={0.022} strokeWidth={46} fill="none" />
      </Svg>
    </View>
  );
}

export interface ScreenProps {
  children: ReactNode;
  /** pad the top safe area (default true) */
  top?: boolean;
  bottom?: boolean;
  ambient?: boolean;
  bg?: string;
  style?: StyleProp<ViewStyle>;
}

/** Root of every screen: the stage colour of the current look, reading direction, safe area. */
export function Screen({ children, top = true, bottom = false, ambient = true, bg, style }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { isRTL } = useI18n();
  const { C, isLight } = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: bg ?? C.bg, direction: isRTL ? 'rtl' : 'ltr', paddingTop: top ? insets.top : 0, paddingBottom: bottom ? insets.bottom : 0 }, style]}>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      {ambient ? <Ambient /> : null}
      {children}
    </View>
  );
}

/** Where the rim light enters (the leading top corner) and where it leaves, for the reading direction. */
function rimAxis(isRTL: boolean) {
  return isRTL ? { start: { x: 1, y: 0 }, end: { x: 0.15, y: 1 } } : { start: { x: 0, y: 0 }, end: { x: 0.85, y: 1 } };
}
const rimStops = (C: Palette) => [C.rim, withAlphaRgba(C.rim, 0.35), C.rimSoft, withAlphaRgba(C.rim, 0.28)] as const;
/** 'rgba(r,g,b,a)' scaled by k (other formats unchanged) */
function withAlphaRgba(color: string, k: number) {
  const m = /^rgba\(([^,]+),([^,]+),([^,]+),\s*([\d.]+)\)$/.exec(color.replace(/\s/g, ''));
  return m ? `rgba(${m[1]},${m[2]},${m[3]},${(+m[4] * k).toFixed(3)})` : color;
}

export interface PanelProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
  radius?: number;
  pad?: number;
  /**
   * @deprecated Panels no longer glow (2026-12-19: "light only on the edges"). Kept so old call sites compile;
   * it is ignored. Put a selected state on a Well instead.
   */
  glow?: boolean | string;
  /** @deprecated ignored, see `glow` */
  glowIntensity?: number;
  /** glass tint (iOS 26); by default the glass gets the look's matte tint */
  tint?: string;
  /** the whole panel is tappable: the glass reacts to the finger (iOS 26) */
  interactive?: boolean;
}

/**
 * The big card. Matte and calm; the light lives on its rim (brightest on the leading top corner, fading along the
 * sides), never as a colour filling it. iOS 26: Apple Liquid Glass with a matte tint (the material draws its own
 * edge highlights). Elsewhere: a solid gradient body inside a gradient rim. Pearl adds a soft shadow.
 */
export function Panel({ children, style, inner, radius = R.xl, pad = 20, tint, interactive }: PanelProps) {
  const { C, isLight } = useTheme();
  const { isRTL } = useI18n();
  if (hasLiquidGlass()) {
    return (
      <Glass radius={radius} tint={tint ?? (isLight ? 'rgba(255,255,255,0.55)' : 'rgba(12,12,14,0.62)')} interactive={interactive} style={[isLight ? shadowOf(C) : null, style]}>
        <View style={[{ padding: pad, flexGrow: 1 }, inner]}>{children}</View>
      </Glass>
    );
  }
  const axis = rimAxis(isRTL);
  return (
    <LinearGradient colors={rimStops(C)} locations={[0, 0.3, 0.62, 1]} start={axis.start} end={axis.end} style={[{ borderRadius: radius, padding: 1 }, isLight ? shadowOf(C) : null, style]}>
      <View style={{ borderRadius: radius - 1, overflow: 'hidden', flexGrow: 1 }}>
        <LinearGradient colors={[C.panelTop, C.panelBot]} style={StyleSheet.absoluteFill} />
        {tint ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.35 }]} /> : null}
        <View style={[{ padding: pad, flexGrow: 1 }, inner]}>{children}</View>
      </View>
    </LinearGradient>
  );
}

const shadowOf = (C: Palette): ViewStyle => ({ shadowColor: C.shadow, shadowOpacity: 0.8, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 3 });

/** Rim recipes (docs/UX_SIMPLIFY.md 2.4). Night: white light; Pearl: gold. */
export type RimRecipe = 'top' | 'side' | 'club';
function rimOf(recipe: RimRecipe, isLight: boolean, isRTL: boolean, tint?: string) {
  const mirror = (p: { x: number; y: number }) => (isRTL ? { x: 1 - p.x, y: p.y } : p);
  const col = (a: number) => (isLight ? `rgba(184,147,90,${a})` : `rgba(255,255,255,${a})`);
  if (recipe === 'side') {
    const a = isLight ? [0.7, 0.22, 0.06, 0.22, 0.45] : [0.3, 0.08, 0.03, 0.08, 0.2];
    return { colors: a.map(col), locations: [0, 0.18, 0.5, 0.82, 1], start: mirror({ x: 0, y: 0.5 }), end: mirror({ x: 1, y: 0.5 }) };
  }
  const a = isLight ? [0.55, 0.2, 0.06, 0.14] : [0.26, 0.09, 0.04, 0.07];
  const colors = a.map(col);
  if (recipe === 'club' && tint) colors[0] = withAlpha(tint, isLight ? 0.55 : 0.7);
  if (recipe === 'club' && !isLight) {
    colors[1] = col(0.08);
    colors[2] = col(0.03);
    colors[3] = col(0.06);
  }
  return { colors, locations: [0, 0.3, 0.62, 1], start: mirror({ x: 0, y: 0 }), end: mirror({ x: 0.85, y: 1 }) };
}

/**
 * The gradient-border wrapper every lit-on-the-edge surface uses: a 1 pt rim (1.5 for heroes) whose light enters at
 * the leading top corner ('top'), runs along a capsule's sides ('side'), or starts in the club's colour ('club').
 * The child fills the inside; give it the fill. Example: <Rimmed recipe=club tint={clubTint} radius={28}>...</Rimmed>
 */
export function Rimmed({ recipe = 'top', tint, radius, width = 1, children, style, fill }: { recipe?: RimRecipe; tint?: string; radius: number; width?: number; children?: ReactNode; style?: StyleProp<ViewStyle>; fill?: string }) {
  const { isLight } = useTheme();
  const { isRTL } = useI18n();
  const r = rimOf(recipe, isLight, isRTL, tint);
  return (
    <LinearGradient colors={r.colors as unknown as readonly [string, string, ...string[]]} locations={r.locations as unknown as readonly [number, number, ...number[]]} start={r.start} end={r.end} style={[{ borderRadius: radius, padding: width }, style]}>
      <View style={{ borderRadius: radius - width, overflow: 'hidden', flexGrow: 1, backgroundColor: fill }}>{children}</View>
    </LinearGradient>
  );
}

/**
 * The one dark hero of a screen (Home hero, Me stage, the featured opportunity, the card stage). Night: a matte
 * graphite window with a top rim. Pearl: a petrol-green window with a 1.5 pt gold rim and a soft shadow, the place
 * where gold line ornaments may live (docs/UX_SIMPLIFY.md 4.2, 4.3). Text inside uses C.onImage / C.onImage2.
 */
export function Window({ children, style, inner, radius = 32, pad = 0 }: { children?: ReactNode; style?: StyleProp<ViewStyle>; inner?: StyleProp<ViewStyle>; radius?: number; pad?: number }) {
  const { C, isLight } = useTheme();
  const { isRTL } = useI18n();
  const mirror = (p: { x: number; y: number }) => (isRTL ? { x: 1 - p.x, y: p.y } : p);
  const rim = isLight ? ['rgba(233,210,154,0.70)', 'rgba(233,210,154,0.18)', 'rgba(233,210,154,0.06)', 'rgba(233,210,154,0.22)'] : rimStops(C);
  return (
    <LinearGradient
      colors={rim as unknown as readonly [string, string, ...string[]]}
      locations={[0, 0.3, 0.62, 1]}
      start={mirror({ x: 0, y: 0 })}
      end={mirror({ x: 0.85, y: 1 })}
      style={[{ borderRadius: radius, padding: 1.5 }, isLight ? { shadowColor: 'rgba(20,44,38,1)', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 4 } : null, style]}>
      <View style={[{ borderRadius: radius - 1.5, overflow: 'hidden', flexGrow: 1, padding: pad }, inner]}>
        <LinearGradient colors={isLight ? ['#0F544D', '#0A3B36'] : ['#121214', '#0A0A0B']} style={StyleSheet.absoluteFill} />
        {children}
      </View>
    </LinearGradient>
  );
}

export interface WellProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  pad?: number;
  selected?: boolean;
  glowColor?: string;
  /** the tile is tappable: the glass reacts to the finger (iOS 26) */
  interactive?: boolean;
}

/** An inset tile inside a panel. Selected = a small pool of light gathers at its bottom edge. */
export function Well({ children, style, radius = R.md, pad = 14, selected, glowColor, interactive }: WellProps) {
  const { C, isLight } = useTheme();
  const glow = glowColor ?? C.lime;
  const on = useSharedValue(selected ? 1 : 0);
  const [ever, setEver] = useState(!!selected);
  useEffect(() => {
    if (selected) setEver(true);
    on.value = withSpring(selected ? 1 : 0, spring.snap);
  }, [selected, on]);
  const rise = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ translateY: (1 - on.value) * 22 }] }));
  const glowLayer = ever ? (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, rise]}>
      <Glow color={glow} intensity={isLight ? 0.18 : 0.34} spread={0.72} />
    </Animated.View>
  ) : null;
  if (hasLiquidGlass()) {
    // clear glass inside the panel; selected = regular glass and the pooled light at its bottom edge (no tint)
    return (
      <Glass radius={radius} clear={!selected} interactive={interactive} style={[{ padding: pad }, style]}>
        {glowLayer}
        {children}
      </Glass>
    );
  }
  return (
    <View
      style={[
        {
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: selected ? C.wellUp : C.well,
          borderWidth: 1,
          borderColor: selected ? (isLight ? withAlpha(glow, 0.45) : 'rgba(255,255,255,0.18)') : C.line,
          borderTopColor: selected ? undefined : isLight ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.10)',
          padding: pad,
        },
        style,
      ]}
    >
      {glowLayer}
      {children}
    </View>
  );
}

/**
 * Top scrim for a scrolling detail page: once the hero has scrolled away, a soft bar in the stage colour keeps content
 * from colliding with the status bar and the floating glass buttons. It is a sibling under those buttons, never their
 * parent. Usage: const scrim = useTopScrim(); <Animated.ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16}> ...
 * </Animated.ScrollView> <TopScrim scrim={scrim} /> then the floating buttons.
 */
export function useTopScrim(after = 150) {
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const style = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [after * 0.45, after], [0, 1], 'clamp') }));
  return { onScroll, style, y };
}
export function TopScrim({ scrim, height = 64 }: { scrim: ReturnType<typeof useTopScrim>; height?: number }) {
  const insets = useSafeAreaInsets();
  const { C } = useTheme();
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + height + 26 }, scrim.style]}>
      <LinearGradient colors={[C.bg, withAlpha(C.bg, 0.88), withAlpha(C.bg, 0)]} locations={[0, 0.62, 1]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

export const Hairline = ({ style }: { style?: StyleProp<ViewStyle> }) => {
  const { C } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: C.line }, style]} />;
};
