import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { runOnJS, type SharedValue, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { dur, ease, spring, useTheme } from '@/theme';
import { GlassCircle, GlassTag, LimeButton, StepDots } from './Buttons';
import { Glass, hasLiquidGlass } from './Glass';
import { Icon } from './Icon';
import { Rise } from './Motion';
import { Press } from './Press';
import { Panel } from './Surface';
import { Row, Txt } from './Txt';

const STUDIO_CLEAR = 'rgba(226,226,228,0)';

/**
 * A light-studio object render that must not fill the hero (its top would sit under the Dynamic Island, the
 * label and the chips). The square render sits at the foot of the hero, smaller, with its top and side edges
 * feathered into the studio backdrop so no seam shows.
 */
export function StudioHero({ source, width, height, size = 0.78, lift = 0 }: { source: ImageSource | number; width: number; height: number; /** side of the render as a share of the hero height */ size?: number; /** raise the render from the bottom edge (room for chips) */ lift?: number }) {
  const { C } = useTheme();
  const s = Math.round(height * size);
  const left = Math.round((width - s) / 2);
  const top = height - s - lift;
  return (
    <View style={{ width, height, backgroundColor: C.studio }}>
      <Image source={source} contentFit="cover" style={{ position: 'absolute', left, top, width: s, height: s }} />
      <LinearGradient pointerEvents="none" colors={[C.studio, STUDIO_CLEAR]} style={{ position: 'absolute', left: 0, right: 0, top: top - 1, height: 40 }} />
      <LinearGradient pointerEvents="none" colors={[C.studio, STUDIO_CLEAR]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', left: left - 1, top: 0, bottom: 0, width: 72 }} />
      <LinearGradient pointerEvents="none" colors={[STUDIO_CLEAR, C.studio]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', left: left + s - 71, top: 0, bottom: 0, width: 72 }} />
      {lift ? <LinearGradient pointerEvents="none" colors={[STUDIO_CLEAR, C.studio]} style={{ position: 'absolute', left: 0, right: 0, top: top + s - 30, height: 31 }} /> : null}
    </View>
  );
}

export interface StageChip {
  title?: string;
  value: string;
}
export interface StageProps {
  /** current step (0-based) and how many there are; omit count for a single-step stage */
  step?: number;
  count?: number;
  title: string;
  subtitle?: string;
  /** the render shown in the hero for this step (a light studio render, or a dark one with heroTone="dark") */
  hero?: ImageSource | number;
  /** anything instead of an image: a video, the pitch board, a live preview */
  heroNode?: ReactNode;
  /** identity of the hero content; when it changes the old hero dissolves into the new one (default: the step) */
  heroKey?: string | number;
  heroTone?: 'light' | 'dark';
  /** share of the screen height the hero takes (default 0.44). The height animates when it changes: prefer one value for a whole flow. */
  heroHeight?: number;
  heroFit?: 'cover' | 'contain';
  /** the hero image is a single object on the light studio: draw it inset, clear of the label and chips (true, or the size as a share of the hero height) */
  heroObject?: boolean | number;
  /** small glass label over the top of the hero (context: what this flow is) */
  topLabel?: string;
  /** summary of choices made so far; grows as the player advances */
  chips?: StageChip[];
  /** both receive the press event: pass it on to irisBack so the iris grows from the control */
  onBack?: (e: GestureResponderEvent) => void;
  onClose?: (e: GestureResponderEvent) => void;
  /** element at the end of the title row */
  action?: ReactNode;
  cta?: { label: string; onPress: (e: GestureResponderEvent) => void; disabled?: boolean; loading?: boolean; icon?: string; tone?: 'lime' | 'plus' | 'white'; testID?: string };
  /** secondary line under the button (skip, help) */
  footer?: ReactNode;
  children?: ReactNode;
  scroll?: boolean;
  glow?: boolean | string;
  /** colour of the step dots (yellow inside the paid flow) */
  accent?: string;
}

interface Layer {
  key: string | number;
  node: ReactNode;
  light: boolean;
}

/** One hero picture. The incoming one settles from a slight zoom; the outgoing one stays on top and dissolves. */
function HeroLayer({ layer, out, fade, zoom }: { layer: Layer; out: boolean; fade: SharedValue<number>; zoom: SharedValue<number> }) {
  const { C } = useTheme();
  const a = useAnimatedStyle(() => ({
    opacity: out ? fade.value : 1,
    transform: [{ scale: out ? 1 + (1 - fade.value) * 0.035 : zoom.value }],
  }));
  return (
    <Animated.View pointerEvents={out ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { backgroundColor: layer.light ? C.studio : C.base, zIndex: out ? 2 : 1 }, a]}>
      {layer.node}
    </Animated.View>
  );
}

/**
 * The flow stage: one calm 3D render on top, one dark panel below with a single decision and a single lime button.
 * Steps change inside the same screen: the old hero dissolves into the new one (backdrop included), the hero
 * height springs, the summary chips land one by one, and the panel content slides in the reading direction.
 * Used for every multi-step task (sign-up, upload, apply, pay).
 */
export function Stage({ step = 0, count, title, subtitle, hero, heroNode, heroKey, heroTone = 'light', heroHeight = 0.44, heroFit = 'cover', heroObject, topLabel, chips, onBack, onClose, action, cta, footer, children, scroll, glow = true, accent }: StageProps) {
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const { sign, backChevron, isRTL } = useI18n();
  const heroH = Math.round(height * heroHeight);
  const light = heroTone === 'light';

  // panel content: slides in the reading direction on every step change
  const prevStep = useRef(step);
  const slide = useSharedValue(1);
  const from = useSharedValue(0);
  useEffect(() => {
    const dir = step >= prevStep.current ? 1 : -1;
    prevStep.current = step;
    from.value = dir * sign * 24;
    slide.value = 0;
    slide.value = withSpring(1, spring.flow);
  }, [step, sign, slide, from]);
  // glass tiles live in the panel content, so on iOS 26 the step change slides only (the new tiles materialize)
  const noFade = hasLiquidGlass();
  const contentStyle = useAnimatedStyle(() => ({ opacity: noFade ? 1 : Math.min(1, slide.value * 1.4), transform: [{ translateX: (1 - slide.value) * from.value }] }));

  // hero: height springs, pictures cross-dissolve
  const hSV = useSharedValue(heroH);
  useEffect(() => {
    hSV.value = withSpring(heroH, spring.flow);
  }, [heroH, hSV]);
  const heroBox = useAnimatedStyle(() => ({ height: hSV.value }));

  const node =
    heroNode ??
    (hero ? (
      heroObject ? (
        <StudioHero source={hero} width={width} height={heroH} size={typeof heroObject === 'number' ? heroObject : 0.78} lift={chips?.length ? 46 : 0} />
      ) : (
        <Image source={hero} contentFit={heroFit} style={StyleSheet.absoluteFill} />
      )
    ) : null);
  const current: Layer = { key: heroKey ?? step, node, light };
  const shown = useRef<Layer>(current);
  const [outgoing, setOutgoing] = useState<Layer | null>(null);
  const fade = useSharedValue(0);
  const zoom = useSharedValue(1);
  const swap = useRef(0);
  useLayoutEffect(() => {
    if (shown.current.key !== current.key) {
      const mine = ++swap.current;
      setOutgoing(shown.current);
      // safety net: drop the old picture even if the animation callback never arrives
      setTimeout(() => {
        if (swap.current === mine) setOutgoing(null);
      }, dur.slow + 220);
      fade.value = 1;
      fade.value = withTiming(0, { duration: dur.slow, easing: ease.inOut }, (f) => {
        if (f) runOnJS(setOutgoing)(null);
      });
      zoom.value = 1.04;
      zoom.value = withTiming(1, { duration: dur.cine, easing: ease.out });
    }
    shown.current = current;
  });
  const layers = outgoing && outgoing.key !== current.key ? [outgoing, current] : [current];

  const body = <Animated.View style={[{ flexGrow: 1 }, contentStyle]}>{children}</Animated.View>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, direction: isRTL ? 'rtl' : 'ltr' }}>
      <StatusBar style={light ? 'dark' : 'light'} />
      {/* hero */}
      <Animated.View style={[styles.hero, { backgroundColor: light ? C.studio : C.base }, heroBox]}>
        {layers.map((l) => (
          <HeroLayer key={l.key} layer={l} out={l !== current} fade={fade} zoom={zoom} />
        ))}
        <Row pointerEvents="box-none" justify="space-between" style={{ paddingTop: insets.top + 4, paddingHorizontal: 16, zIndex: 3 }}>
          <View style={{ width: 44 }} />
          {topLabel ? (
            <Glass onImage clear radius={22} style={{ paddingHorizontal: 16, paddingVertical: 8, maxWidth: '64%' }}>
              <Txt v="cap" align="center" numberOfLines={1} color={C.onImage}>
                {topLabel}
              </Txt>
            </Glass>
          ) : (
            <View />
          )}
          {onClose ? <GlassCircle icon="xmark" onLight={light} onPress={onClose} testID="stage-close" /> : <View style={{ width: 44 }} />}
        </Row>
        {chips?.length ? (
          <Row pointerEvents="none" gap={6} justify="center" wrap style={styles.chips}>
            {chips.map((c, i) => (
              <Rise key={`${i}-${c.value}`} glass from={10} delay={120}>
                <GlassTag title={c.title} value={c.value} />
              </Rise>
            ))}
          </Row>
        ) : null}
      </Animated.View>

      {/* panel */}
      <Panel radius={38} pad={0} style={{ flex: 1, marginHorizontal: 8, marginTop: 8, marginBottom: Math.max(insets.bottom, 10) }} inner={{ paddingTop: 16, paddingHorizontal: 18, paddingBottom: 16 }}>
        {count ? <StepDots count={count} index={step} color={accent} /> : null}
        <Row justify="space-between" style={{ marginTop: count ? 10 : 0, minHeight: 44 }}>
          {onBack ? (
            <Press onPress={onBack} hitSlop={12} testID="stage-back" style={styles.side}>
              <Icon name={backChevron} size={20} color={C.text} />
            </Press>
          ) : (
            <View style={styles.side} />
          )}
          <Animated.View style={[{ flex: 1 }, contentStyle]}>
            <Txt v="heading" align="center" numberOfLines={2}>
              {title}
            </Txt>
          </Animated.View>
          <View style={styles.side}>{action}</View>
        </Row>
        {subtitle ? (
          <Animated.View style={contentStyle}>
            <Txt v="sub" color={C.text2} align="center" style={{ marginTop: 2, paddingHorizontal: 12 }}>
              {subtitle}
            </Txt>
          </Animated.View>
        ) : null}
        <View style={{ flex: 1, marginTop: 14 }}>
          {scroll ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
              {body}
            </ScrollView>
          ) : (
            body
          )}
        </View>
        {cta ? <LimeButton testID={cta.testID ?? 'stage-cta'} label={cta.label} onPress={cta.onPress} disabled={cta.disabled} loading={cta.loading} icon={cta.icon} tone={cta.tone} style={{ marginTop: 10 }} /> : null}
        {footer}
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden' },
  chips: { position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 3 },
  side: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
