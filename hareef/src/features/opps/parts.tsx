import { Image } from 'expo-image';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { type Palette, spring, useTheme } from '@/theme';
import { Glass, Icon, Panel, Press, Ring, Row, Txt, type TxtProps, useCountUp } from '@/ui';
import type { Fit, FitTone } from './copy';
import { MARK_3D } from './media';

/** The dot colour of a fit, built from the live palette (never at module load, so Pearl follows). */
const toneOf = (C: Palette, t: FitTone) => ({ lime: C.lime, plus: C.plus, text: C.text3, dim: C.text4 })[t];

/** A number that rolls up to its value (thin numerals that matter). */
export function CountUp({ to, delay = 0, duration = 900, suffix = '', ...p }: { to: number; delay?: number; duration?: number; suffix?: string } & TxtProps) {
  const v = useCountUp(to, duration, delay);
  const [n, setN] = useState(0);
  useAnimatedReaction(
    () => Math.round(v.value),
    (now, before) => {
      if (now !== before) runOnJS(setN)(now);
    },
  );
  return (
    <Txt {...p}>
      {n}
      {suffix}
    </Txt>
  );
}

/** A small round mark before a line (a fit, a status, what is new). Colour carries the meaning; the words stay quiet. */
export function Dot({ color, size = 6 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/**
 * Small tag for a fact or a state: a plate of clear Liquid Glass. Never on a hero (UX_SIMPLIFY 1.7).
 * `dot` marks it; the words stay quiet (lime is never body text).
 */
export function Tag({ label, color, dot, tint }: { label: string; color?: string; dot?: string; tint?: string }) {
  const { C } = useTheme();
  return (
    <Glass clear={!tint} tint={tint} radius={13}>
      <Row gap={6} style={{ height: 26, paddingHorizontal: 10 }}>
        {dot ? <Dot color={dot} /> : null}
        <Txt v="cap" color={color ?? C.text2} numberOfLines={1}>
          {label}
        </Txt>
      </Row>
    </Glass>
  );
}

/**
 * Facts as one quiet line of words ("fits your position · born 2010–11 · 6 days left"). `lead` puts the honest
 * fit first, marked by its dot. `color`/`sep` for words that sit on art (useArtInk).
 */
export function FactsLine({ items, lead, style, color, sep }: { items: string[]; lead?: Fit; style?: StyleProp<ViewStyle>; color?: string; sep?: string }) {
  const { C } = useTheme();
  const c = color ?? C.text2;
  const s = sep ?? C.text4;
  return (
    <Row gap={7} wrap style={[{ rowGap: 2 }, style]}>
      {lead ? (
        <Row gap={6} style={{ flexShrink: 1 }}>
          <Dot color={toneOf(C, lead.tone)} />
          <Txt v="cap" color={lead.tone === 'dim' ? C.text3 : c} numberOfLines={1} style={{ flexShrink: 1 }}>
            {lead.text}
          </Txt>
        </Row>
      ) : null}
      {items.map((x, i) => (
        <Row key={`${i}-${x}`} gap={7}>
          {i || lead ? <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: s }} /> : null}
          <Txt v="cap" color={c} numberOfLines={1}>
            {x}
          </Txt>
        </Row>
      ))}
    </Row>
  );
}

/** The verified mark next to a club name. (SF "seal" on iOS; the web preview has no seal glyph.) */
export function Verified({ size = 15, color }: { size?: number; color?: string }) {
  const { C } = useTheme();
  return <Icon name={Platform.OS === 'ios' ? 'checkmark.seal.fill' : 'checkmark.circle.fill'} size={size} color={color ?? C.text} />;
}

/** The honest answer to "is this for me?", as one quiet line: a coloured dot, the words in text2 (UX_SIMPLIFY L14). */
export function FitLine({ fit, style, color }: { fit: Fit; style?: StyleProp<ViewStyle>; color?: string }) {
  const { C } = useTheme();
  return (
    <Row gap={6} style={style}>
      <Dot color={toneOf(C, fit.tone)} />
      <Txt v="cap" color={fit.tone === 'dim' ? C.text3 : (color ?? C.text2)} numberOfLines={1} style={{ flexShrink: 1 }}>
        {fit.text}
      </Txt>
    </Row>
  );
}

/** Days left, drawn as a small ring that empties as the deadline comes. The only place a row says its days. */
export function DaysRing({ days, unit, closed, size = 46, delay = 0 }: { days: number; unit: string; closed?: boolean; size?: number; delay?: number }) {
  const { C } = useTheme();
  const urgent = !closed && days <= 2;
  const color = closed ? C.text4 : urgent ? C.alert : C.text;
  return (
    <View style={{ alignItems: 'center', width: size + 4 }}>
      <Ring size={size} stroke={3} value={closed ? 0 : Math.max(1.2, Math.min(30, days))} max={30} color={color} delay={delay}>
        {closed ? (
          <Icon name="lock.fill" size={15} color={C.text3} />
        ) : (
          <Txt v="numS" align="center" color={color}>
            {days}
          </Txt>
        )}
      </Ring>
      <Txt v="cap" align="center" color={C.text3} style={{ marginTop: 2 }}>
        {unit}
      </Txt>
    </View>
  );
}

export interface FactItem {
  label: string;
  value: string | number;
  unit?: string;
  sub?: string;
  /** the value is a word ("قفل"), not a number */
  word?: boolean;
}

/**
 * Up to three facts side by side on one matte panel, split by hairlines (the arcone "total" panel): a quiet label,
 * one thin numeral with its unit, one line under it. One surface, so it reads as one block.
 */
export function FactRow({ items, style }: { items: FactItem[]; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  return (
    <Panel radius={28} pad={0} style={style}>
      <Row align="stretch">
        {items.map((f, i) => (
          <Row key={f.label} align="stretch" style={{ flex: 1 }}>
            {i ? <View style={{ width: 1, backgroundColor: C.line, marginVertical: 16 }} /> : null}
            <View style={{ flex: 1, paddingVertical: 16, paddingHorizontal: 14 }}>
              <Txt v="cap" color={C.text3} numberOfLines={1}>
                {f.label}
              </Txt>
              <Row gap={5} align="baseline" style={{ marginTop: 4 }}>
                <Txt v={f.word ? 'label' : 'numM'} numberOfLines={1}>
                  {f.value}
                </Txt>
                {f.unit ? (
                  <Txt v="sub" color={C.text2} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {f.unit}
                  </Txt>
                ) : null}
              </Row>
              {f.sub ? (
                <Txt v="cap" color={C.text3} numberOfLines={1}>
                  {f.sub}
                </Txt>
              ) : null}
            </View>
          </Row>
        ))}
      </Row>
    </Panel>
  );
}

/**
 * Progress as a short bar of segments, 4 pt high with 4 pt gaps (UX_SIMPLIFY AP3). Done segments take `doneColor`
 * (the signal by default), the current one the signal (or alert when `missed`), the rest the hairline colour.
 */
export function Segments({ count, done, current = -1, doneColor, missed, height = 4 }: { count: number; done: number; current?: number; doneColor?: string; missed?: boolean; height?: number }) {
  const { C } = useTheme();
  return (
    <Row gap={4}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ flex: 1, height, borderRadius: height / 2, backgroundColor: i === current ? (missed ? C.alert : C.lime) : i < done ? (doneColor ?? C.lime) : C.lineStrong }} />
      ))}
    </Row>
  );
}

/** Section heading inside a scrolling page: 24 above it (the section gap), 12 to its content. */
export function SectionHead({ title, right, style }: { title: string; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Row justify="space-between" style={[{ marginTop: 24, marginBottom: 12, minHeight: 31 }, style]}>
      <Txt v="heading" style={{ flexShrink: 1 }}>
        {title}
      </Txt>
      {right}
    </Row>
  );
}

/**
 * Empty state (UX_SIMPLIFY 1.8): one object render at 96 pt, a heading, one line, and at most one action that fixes
 * the emptiness. No surface of its own. In Pearl one faint ring sits behind the object.
 */
export function EmptyState({ title, body, style, children, object }: { title: string; body: string; style?: StyleProp<ViewStyle>; children?: ReactNode; object?: number }) {
  const { C, isLight } = useTheme();
  return (
    <View style={[{ alignItems: 'center', paddingHorizontal: 28, paddingTop: 8 }, style]}>
      <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
        {isLight ? (
          <Svg pointerEvents="none" width={120} height={120} style={{ position: 'absolute' }}>
            <Circle cx={60} cy={60} r={58} stroke={C.gold} strokeOpacity={0.14} strokeWidth={1} fill="none" />
            <Circle cx={60} cy={60} r={46} stroke={C.lime} strokeOpacity={0.08} strokeWidth={1} fill="none" />
          </Svg>
        ) : null}
        <Image source={object ?? MARK_3D} contentFit="contain" style={{ width: 96, height: 96 }} />
      </View>
      <Txt v="heading" align="center">
        {title}
      </Txt>
      <Txt v="body" align="center" color={C.text2} numberOfLines={2} style={{ marginTop: 4 }}>
        {body}
      </Txt>
      {children}
    </View>
  );
}

/**
 * The one primary action of a pushed page, in a dock of Liquid Glass that floats over the content: the page
 * scrolls behind it and the glass carries its light. The note and the optional quiet control sit in the same dock.
 */
export function PinnedBar({ children, note, noteColor, above }: { children: ReactNode; note?: string; noteColor?: string; /** a quiet control over the button (the DEMO control) */ above?: ReactNode | null }) {
  const insets = useSafeAreaInsets();
  const { C } = useTheme();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 8, right: 8, bottom: Math.max(insets.bottom, 10) }}>
      <Glass radius={38} style={{ paddingHorizontal: 10, paddingBottom: 10, paddingTop: 10 }}>
        {/* pass `null` (not undefined) when the control can come and go: the dock then folds it away with a spring */}
        {above === undefined ? null : (
          <Collapse open={!!above} lift={8}>
            {above}
          </Collapse>
        )}
        {note ? (
          // the words change with the state (followed, quota, closed): they dissolve, inside the glass
          <Animated.View key={note} entering={FadeIn.duration(260)}>
            <Txt v="cap" align="center" color={noteColor ?? C.text2} numberOfLines={1} style={{ marginBottom: 8, marginTop: 2 }}>
              {note}
            </Txt>
          </Animated.View>
        ) : null}
        {children}
      </Glass>
    </View>
  );
}
/** Scroll padding that clears a PinnedBar (the caller adds the bottom inset). */
export const PINNED_SPACE = 150;

/**
 * The quiet control that plays a part the demo has no one to play (an analyst, a club). UX_SIMPLIFY 1.9: cap words
 * over a 1 pt dashed line, never lime and never shaped like a button.
 */
export function DemoControl({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const { C } = useTheme();
  return (
    <Press testID={testID} scale={0.97} onPress={onPress} style={{ alignSelf: 'center' }}>
      <View style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' }}>
        <Animated.View key={label} entering={FadeIn.duration(260)}>
          <Row gap={6} justify="center">
            <Txt v="cap" color={C.text3}>
              DEMO
            </Txt>
            <Txt v="cap" color={C.text2}>
              {label}
            </Txt>
          </Row>
        </Animated.View>
        {/* dashed rule (a one-sided dashed border does not draw on iOS: clip a dashed box to its top edge) */}
        <View style={{ alignSelf: 'stretch', height: 1, overflow: 'hidden', marginTop: 3 }}>
          <View style={{ height: 3, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineStrong, borderRadius: 1 }} />
        </View>
      </View>
    </Press>
  );
}

/**
 * Opens and closes its content by animating its height with the flow spring, so everything under it moves with it
 * (nothing jumps). Safe inside glass: only a height changes, never an opacity.
 */
export function Collapse({ open, children, lift = 0 }: { open: boolean; children: ReactNode; /** points it moves up into the padding above it while open */ lift?: number }) {
  const h = useSharedValue(0);
  const p = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    p.value = withSpring(open ? 1 : 0, spring.flow);
  }, [open, p]);
  const a = useAnimatedStyle(() => ({ height: Math.max(0, h.value * p.value), marginTop: -lift * Math.max(0, Math.min(1, p.value)) }));
  return (
    <Animated.View style={[{ overflow: 'hidden' }, a]}>
      <View
        style={{ position: 'absolute', left: 0, right: 0, top: 0 }}
        onLayout={(e) => {
          // first measure: take it; later (a row grew to show its reason): grow with the same spring
          const next = e.nativeEvent.layout.height;
          h.value = h.value === 0 ? next : withSpring(next, spring.flow);
        }}>
        {children}
      </View>
    </Animated.View>
  );
}

/** "Read more" for a block of text: a quiet line with a turning chevron. */
export function MoreToggle({ open, onPress, label, testID }: { open: boolean; onPress: () => void; label: [string, string]; testID: string }) {
  const { C } = useTheme();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = withSpring(open ? 1 : 0, spring.snap);
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  return (
    <Press testID={testID} hitSlop={6} scale={0.97} onPress={onPress} style={{ alignSelf: 'flex-start' }}>
      <Row gap={6} style={{ minHeight: 44 }}>
        <Txt v="sub" color={C.text2}>
          {open ? label[1] : label[0]}
        </Txt>
        <Animated.View style={chevron}>
          <Icon name="chevron.down" size={12} color={C.text2} />
        </Animated.View>
      </Row>
    </Press>
  );
}

/**
 * Answers a change with a small spring: when `on` changes (saved, followed, a status moved) the content pops.
 * Transform only, so it may wrap glass. It does not move when it first appears.
 */
export function Pop({ on, children, style, amount = 1.14 }: { on: unknown; children: ReactNode; style?: StyleProp<ViewStyle>; amount?: number }) {
  const s = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    s.value = withSequence(withTiming(amount, { duration: 110 }), withSpring(1, spring.snap));
  }, [on, amount, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/**
 * A round toggle of Liquid Glass (follow a club, save an opportunity). One tap: the disc pops and the outline icon
 * dissolves into the filled one in the signal colour. No glow (it is a control, not a selected tile). The icons
 * fade inside the glass; the glass itself only scales.
 */
export function GlassToggle({ on, onPress, icon, iconOn, size = 44, testID, label }: { on: boolean; onPress: () => void; icon: string; iconOn: string; size?: number; testID?: string; label?: string }) {
  const { C, isLight } = useTheme();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withSpring(on ? 1 : 0, spring.snap);
  }, [on, v]);
  const lit = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.6 + v.value * 0.4 }] }));
  const dim = useAnimatedStyle(() => ({ opacity: 1 - v.value }));
  // the plate is dark in Night (white icon) and white frost in Pearl (ink icon), like the kit GlassCircle onLight
  return (
    <Press testID={testID} accessibilityLabel={label} feedback="medium" scale={0.86} hitSlop={size < 44 ? (44 - size) / 2 + 4 : 8} onPress={onPress}>
      <Pop on={on} amount={1.2}>
        <Glass clear onLight interactive radius={size / 2} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute' }, dim]}>
            <Icon name={icon} size={size * 0.44} color={isLight ? C.text : C.onImage} />
          </Animated.View>
          <Animated.View style={lit}>
            <Icon name={iconOn} size={size * 0.44} color={C.lime} />
          </Animated.View>
        </Glass>
      </Pop>
    </Press>
  );
}

/**
 * The player's face on the apply sheet: his photo, or his first letter on the pill colour (light on Night, ink on
 * Pearl). Stands in for the kit Avatar, which draws ink on ink in Pearl.
 */
export function PlayerFace({ name, uri, size = 50 }: { name: string; uri?: string; size?: number }) {
  const { C } = useTheme();
  const c = (name || '').trim().slice(0, 1) || '•';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {uri ? (
        <Image source={{ uri }} contentFit="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      ) : (
        <Txt v={size >= 44 ? 'title' : 'label'} align="center" color={C.pillInk}>
          {c === 'ه' ? 'هـ' : c}
        </Txt>
      )}
    </View>
  );
}
