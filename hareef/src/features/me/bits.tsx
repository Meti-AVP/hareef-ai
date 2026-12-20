import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Children, type ReactNode, useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { PRO_THRESHOLD } from '@/data/skills';
import { useI18n } from '@/i18n';
import { ease, spring, useTheme } from '@/theme';
import { Glass, Hairline, hasLiquidGlass, Icon, NativeSwitch, Panel, Press, Row, Txt, type TxtProps, Well, withAlpha } from '@/ui';
import type { Art } from './art';

/** 1–5 analyst rating on the 0–100 scale of the Score (so the professional line, 65, means the same everywhere). */
export { to100 } from '@/data/skills';

/** The UI carries no emoji (design rule); demo copy and the assistant brain still do, so strip them at the edge. */
export const stripEmoji = (s: string) =>
  s
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FF}\u{231A}\u{231B}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .trim();

/** A number that counts up to its value (thin numerals arrive, they do not pop). */
export function CountTxt({ value, duration = 900, delay = 0, format, ...p }: TxtProps & { value: number; duration?: number; delay?: number; format?: (n: number) => string }) {
  const [n, setN] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    let raf = 0;
    let t0 = 0;
    const a = cur.current;
    const timer = setTimeout(() => {
      const step = (ts: number) => {
        if (!t0) t0 = ts;
        const k = Math.min(1, (ts - t0) / duration);
        const e = 1 - Math.pow(1 - k, 3);
        cur.current = Math.round(a + (value - a) * e);
        setN(cur.current);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, duration, delay]);
  return <Txt {...p}>{format ? format(n) : n}</Txt>;
}

/**
 * A render in a box. Transparent renders sit straight on the surface; light-studio ones get their backdrop.
 * An opaque dark render is never perfectly black at its border, so `melt` fades its four edges into the colour
 * behind it (black by default) and the picture has no frame. It does nothing for transparent or light renders.
 */
export function ArtView({ art, style, fit, radius = 0, melt }: { art: Art; style?: StyleProp<ViewStyle>; fit?: 'contain' | 'cover'; radius?: number; melt?: boolean | string }) {
  const { C } = useTheme();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const mode = fit ?? (art.tone === 'light' ? 'cover' : 'contain');
  let rect: { left: number; top: number; width: number; height: number } | null = null;
  if (melt && art.tone === 'dark' && box) {
    const ih = mode === 'contain' ? Math.min(box.h, box.w / art.ratio) : box.h;
    const iw = mode === 'contain' ? ih * art.ratio : box.w;
    rect = { left: (box.w - iw) / 2, top: (box.h - ih) / 2, width: iw, height: ih };
  }
  const to = typeof melt === 'string' ? melt : '#000000';
  const clear = to + '00';
  return (
    <View
      pointerEvents="none"
      onLayout={melt ? (e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }) : undefined}
      style={[{ overflow: 'hidden', borderRadius: radius, backgroundColor: art.tone === 'light' ? C.studio : 'transparent' }, style]}>
      <Image source={art.src} contentFit={mode} transition={{ duration: 420, effect: 'cross-dissolve' }} style={StyleSheet.absoluteFill} />
      {rect ? (
        <View style={[{ position: 'absolute' }, rect]}>
          <LinearGradient colors={[to, clear]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', left: -1, top: 0, bottom: 0, width: rect.width * 0.2 }} />
          <LinearGradient colors={[clear, to]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', right: -1, top: 0, bottom: 0, width: rect.width * 0.2 }} />
          <LinearGradient colors={[to, clear]} style={{ position: 'absolute', left: 0, right: 0, top: -1, height: rect.height * 0.16 }} />
          <LinearGradient colors={[clear, to]} style={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: rect.height * 0.16 }} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * A glass plate for words that sit on a picture (design rule 4: pictures stay pictures, their text goes on glass).
 * `onLight` when the picture under it is a light studio render; `solid` for regular glass where the picture is busy.
 */
export function Plate({ children, style, radius = 18, onLight, solid, interactive }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number; onLight?: boolean; solid?: boolean; interactive?: boolean }) {
  return (
    <Glass clear={!solid} onLight={onLight} interactive={interactive} radius={radius} style={[{ paddingHorizontal: 12, paddingVertical: 8 }, style]}>
      {children}
    </Glass>
  );
}

/**
 * Section title (`heading`), with an optional quiet link at the end. Same shape as the opportunities area's
 * SectionHead (docs/UX_SIMPLIFY.md 1.3): 24 above a section is the caller's margin, the row is 44 high so the
 * link is a full tap target.
 */
export function SectionHead({ title, link, onLink, testID, right, style }: { title: string; link?: string; onLink?: (e: GestureResponderEvent) => void; testID?: string; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { forwardChevron } = useI18n();
  const { C } = useTheme();
  return (
    <Row justify="space-between" style={[{ minHeight: 44, marginBottom: 4 }, style]}>
      <Txt v="heading">{title}</Txt>
      {link ? (
        <Press testID={testID} onPress={onLink} hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Row gap={4}>
            <Txt v="sub" color={C.text2}>
              {link}
            </Txt>
            <Icon name={forwardChevron} size={12} color={C.text3} />
          </Row>
        </Press>
      ) : (
        right ?? null
      )}
    </Row>
  );
}

/** Meter with the professional line marked on it as a tick (no label). The track is a groove of clear glass; the light fills it. */
export function ProMeter({ value, color, delay = 0, height = 4, pro = PRO_THRESHOLD, dim }: { value: number; color?: string; delay?: number; height?: number; pro?: number; dim?: boolean }) {
  const { isRTL } = useI18n();
  const { C } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, value / 100)), { duration: 900, easing: ease.out }));
  }, [value, delay, p]);
  const fill = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  const h = Math.max(height, 6);
  return (
    <View style={{ height: 14, justifyContent: 'center' }}>
      {/* a faint tint so the empty part of so thin a groove still reads on clear glass; no border at this size */}
      <Glass clear tint={C.line} radius={h / 2} style={{ height: h, borderWidth: 0 }}>
        <Animated.View style={[{ height: h, borderRadius: h / 2, backgroundColor: color ?? C.lime }, fill]} />
      </Glass>
      <View style={[{ position: 'absolute', top: 1, width: 2, height: 12, borderRadius: 1, backgroundColor: dim ? C.text4 : C.text }, isRTL ? { right: `${pro}%` } : { left: `${pro}%` }]} />
    </View>
  );
}

/** The paid-tier mark: a small tag of gold glass. The one place the paid colour sits outside the paid screens. */
export function PlusTag({ label = 'PLUS', color, height = 22, style }: { label?: string; color?: string; height?: number; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  return (
    <Glass tint={color ?? C.plus} radius={height / 2} style={[{ height, paddingHorizontal: Math.round(height * 0.42), alignItems: 'center', justifyContent: 'center' }, style]}>
      <Txt v="cap" color={C.plusInk} align="center" style={{ letterSpacing: 1.2 }}>
        {label}
      </Txt>
    </Glass>
  );
}

/**
 * A row inside a panel, as its own tile of clear glass. Since the 2026-12-19 simplification lists use `Group`
 * (rows divided by hairlines); this tile is kept for the one place a single row stands on its own.
 */
export function RowTile({ children, interactive, selected, glowColor, style }: { children: ReactNode; interactive?: boolean; selected?: boolean; glowColor?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Well interactive={interactive} selected={selected} glowColor={glowColor} pad={0} radius={20} style={[{ paddingHorizontal: 16, paddingVertical: 10, minHeight: 64, justifyContent: 'center' }, style]}>
      {children}
    </Well>
  );
}

/**
 * Rows grouped in one calm panel, divided by hairlines (docs/UX_SIMPLIFY.md 3.21): the panel is the only surface,
 * the rows carry none. Falsy children are skipped, so rows can come and go.
 */
export function Group({ children, style, radius = 28 }: { children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number }) {
  const rows = Children.toArray(children);
  return (
    <Panel radius={radius} pad={0} style={style} inner={{ paddingVertical: 2 }}>
      {rows.map((c, i) => (
        <View key={i}>
          {i ? <Hairline style={{ marginHorizontal: 16 }} /> : null}
          {c}
        </View>
      ))}
    </Panel>
  );
}

/**
 * One row of a Group: title, one quiet line, chevron. `dot` puts the signal colour in a 6 pt dot before the line
 * (never in the words themselves). `danger` is for the destructive rows at the bottom of Settings.
 */
export function LinkRow({ title, sub, subColor, dot, leading, trailing, onPress, testID, chevron = true, danger }: { title: string; sub?: string; subColor?: string; dot?: boolean; leading?: ReactNode; trailing?: ReactNode; onPress?: (e: GestureResponderEvent) => void; testID?: string; chevron?: boolean; danger?: boolean }) {
  const { forwardChevron } = useI18n();
  const { C } = useTheme();
  return (
    <Press testID={testID} onPress={onPress} scale={0.985} disabled={!onPress}>
      <Row gap={12} style={{ minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 }}>
        {leading}
        <View style={{ flex: 1 }}>
          <Txt v="label" numberOfLines={1} color={danger ? C.alert : C.text}>
            {title}
          </Txt>
          {sub ? (
            <Row gap={6}>
              {dot ? <Dot on size={6} /> : null}
              <Txt v="sub" color={subColor ?? C.text2} numberOfLines={1} style={{ flexShrink: 1 }}>
                {sub}
              </Txt>
            </Row>
          ) : null}
        </View>
        {trailing}
        {chevron && onPress ? <Icon name={forwardChevron} size={14} color={C.text3} /> : null}
      </Row>
    </Press>
  );
}

/** On/off. iOS 26: Apple's own switch. Elsewhere a small track that fills with the signal colour when on (no glow). */
export function Toggle(props: { value: boolean; onChange: (v: boolean) => void; testID?: string; color?: string }) {
  // iOS 26: Apple's own switch (its knob becomes a glass lens while dragged)
  if (hasLiquidGlass()) return <NativeSwitch value={props.value} onChange={props.onChange} color={props.color} />;
  return <FallbackToggle {...props} />;
}

function FallbackToggle({ value, onChange, testID, color }: { value: boolean; onChange: (v: boolean) => void; testID?: string; color?: string }) {
  const { sign } = useI18n();
  const { C } = useTheme();
  const x = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    x.value = withSpring(value ? 1 : 0, spring.snap);
  }, [value, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: sign * x.value * 22 }] }));
  return (
    <Press testID={testID} onPress={() => onChange(!value)} hitSlop={8} scale={0.94} feedback="light">
      <View style={{ width: 54, height: 32, borderRadius: 16, backgroundColor: value ? (color ?? C.lime) : C.well, borderWidth: 1, borderColor: value ? 'transparent' : C.lineStrong, overflow: 'hidden', justifyContent: 'center', paddingHorizontal: 4 }}>
        <Animated.View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: value ? C.limeInk : C.text3 }, knob]} />
      </View>
    </Press>
  );
}

/** The symbol's ring as a list marker: filled when on. */
export function Dot({ on, color, size = 9 }: { on?: boolean; color?: string; size?: number }) {
  const { C } = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: on ? (color ?? C.lime) : C.text4 }} />;
}

/** Softens the edge where a list scrolls under the top bar (the stage has no hard lines). */
export function TopFade({ height = 22 }: { height?: number }) {
  const { C } = useTheme();
  return <LinearGradient pointerEvents="none" colors={[C.bg, withAlpha(C.bg, 0)]} style={{ position: 'absolute', top: 0, left: 0, right: 0, height }} />;
}

/** The small DEMO tag (docs/UX_SIMPLIFY.md 1.9): cap text in a 1 pt dashed outline, never lime, never a button. */
export function DemoTag({ style }: { style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  return (
    <View style={[{ paddingHorizontal: 6, borderRadius: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineStrong, alignSelf: 'center' }, style]}>
      <Txt v="cap" color={C.text3}>
        DEMO
      </Txt>
    </View>
  );
}
