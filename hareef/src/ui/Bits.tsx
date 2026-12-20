import { Image } from 'expo-image';
import { Children, type ReactNode, useEffect } from 'react';
import { type GestureResponderEvent, ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { create } from 'zustand';

import { CLUB_LOGO } from '@/data/clubMedia';
import { useI18n } from '@/i18n';
import { ease, F, haptic, PAD, spring, useTheme } from '@/theme';
import { GlassCircle } from './Buttons';
import { Glass, hasLiquidGlass } from './Glass';
import { NativeSegmented } from './Native';
import { Icon } from './Icon';
import { irisBack } from './Iris';
import { Press } from './Press';
import { Row, Txt } from './Txt';

const ACircle = Animated.createAnimatedComponent(Circle);

/** Top bar of a pushed screen: glass back button in the reading-start corner, centred title, optional action. */
export function TopBar({ title, onBack, right, onLight, close }: { title?: string; onBack?: (e: GestureResponderEvent) => void; right?: ReactNode; onLight?: boolean; close?: boolean }) {
  const insets = useSafeAreaInsets();
  const { backChevron } = useI18n();
  return (
    <Row justify="space-between" style={{ paddingTop: insets.top + 4, paddingHorizontal: 16, paddingBottom: 8 }}>
      <GlassCircle icon={close ? 'xmark' : backChevron} onLight={onLight} onPress={onBack ?? ((e) => irisBack('/', e))} testID="topbar-back" />
      {title ? (
        <Txt v="label" align="center" numberOfLines={1} style={{ flex: 1, marginHorizontal: 10 }}>
          {title}
        </Txt>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </Row>
  );
}

/**
 * Horizontal scroller that starts at the reading side in both languages on every platform. In Arabic the scroller
 * is mirrored and each child mirrored back, so offset 0 is the right edge without relying on native RTL.
 * Pass the items as direct children (not inside a fragment). Use this, never a raw horizontal ScrollView.
 */
export function HScroll({ children, gap = 10, pad = PAD, style, contentStyle, testID }: { children: ReactNode; gap?: number; pad?: number; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle>; testID?: string }) {
  const { isRTL } = useI18n();
  const flip = isRTL ? { transform: [{ scaleX: -1 as const }] } : null;
  return (
    <View style={[{ direction: 'ltr', flexGrow: 0 }, flip, style]}>
      <ScrollView testID={testID} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[{ flexDirection: 'row', paddingHorizontal: pad, gap }, contentStyle]}>
        {Children.map(children, (c) => (c == null || c === false ? null : <View style={[{ direction: isRTL ? 'rtl' : 'ltr' }, flip]}>{c}</View>))}
      </ScrollView>
    </View>
  );
}

/** A real club crest. */
export function Crest({ id, size = 48, style }: { id: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const src = CLUB_LOGO[id];
  if (!src) {
    return (
      <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.wellUp, alignItems: 'center', justifyContent: 'center' }, style]}>
        <Icon name="shield.fill" size={size * 0.5} color={C.text3} />
      </View>
    );
  }
  return <Image source={src} contentFit="contain" style={[{ width: size, height: size }, style as never]} />;
}

/** First letter of a name. An isolated Arabic heh looks like the digit 5, so it is drawn in its joined form. */
const initial = (name: string) => {
  const c = (name || '').trim().slice(0, 1) || '•';
  return c === 'ه' ? 'هـ' : c;
};

/** Player avatar: photo if there is one, otherwise the initial on white. */
export function Avatar({ name, uri, size = 44, ring }: { name: string; uri?: string; size?: number; ring?: boolean }) {
  const { C } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: ring ? 2 : 0, borderColor: C.lime }}>
      {uri ? (
        <Image source={{ uri }} contentFit="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <Txt v="label" align="center" color={C.pillInk} style={{ fontFamily: F.semibold, fontSize: size * 0.4, lineHeight: size * 0.6 }}>
          {initial(name)}
        </Txt>
      )}
    </View>
  );
}

/** The ring: progress drawn as light. value 0..max. Children sit in the centre. */
export function Ring({ size = 120, stroke = 8, value, max = 100, color, track, children, delay = 0 }: { size?: number; stroke?: number; value: number; max?: number; color?: string; track?: string; children?: ReactNode; delay?: number }) {
  const { C } = useTheme();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, value / max)), { duration: 1100, easing: ease.out }));
  }, [value, max, delay, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? C.line} strokeWidth={stroke} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={color ?? C.lime} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${len} ${len}`} animatedProps={props} />
      </Svg>
      {children}
    </View>
  );
}

/** Thin horizontal meter. */
export function Meter({ value, max = 100, color, height = 4, delay = 0 }: { value: number; max?: number; color?: string; height?: number; delay?: number }) {
  const { C } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, value / max)), { duration: 900, easing: ease.out }));
  }, [value, max, delay, p]);
  const a = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: C.line, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color ?? C.lime }, a]} />
    </View>
  );
}

/** Glass segmented control with a sliding bubble (same language as the tab bar). */
export function Segmented<T extends string>(props: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  // iOS 26: Apple's own segmented control, glass lens included
  if (hasLiquidGlass()) return <NativeSegmented {...props} />;
  return <GlassSegmented {...props} />;
}

function GlassSegmented<T extends string>({ options, value, onChange, style }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const { sign, start } = useI18n();
  const w = useSharedValue(0);
  const idx = Math.max(0, options.findIndex((o) => o.id === value));
  const x = useSharedValue(idx);
  useEffect(() => {
    x.value = withSpring(idx, spring.flow);
  }, [idx, x]);
  const bubble = useAnimatedStyle(() => ({ width: w.value, transform: [{ translateX: sign * x.value * w.value }] }));
  return (
    <Glass radius={24} style={[{ height: 46, padding: 4 }, style]}>
      <View style={{ flex: 1, flexDirection: 'row' }} onLayout={(e) => (w.value = e.nativeEvent.layout.width / options.length)}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, borderRadius: 20, backgroundColor: C.pill }, start(0), bubble]} />
        {options.map((o) => (
          <Press key={o.id} testID={`seg-${o.id}`} feedback="tap" scale={0.96} onPress={() => onChange(o.id)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="sub" align="center" color={o.id === value ? C.pillInk : C.text2} style={{ fontFamily: F.medium }}>
              {o.label}
            </Txt>
          </Press>
        ))}
      </View>
    </Glass>
  );
}

/* toast -------------------------------------------------------------------------------------- */
type Tone = 'lime' | 'plus' | 'alert' | 'plain';
interface ToastState { id: number; message: string; title?: string; tone: Tone; icon?: string }
export const useToast = create<ToastState>(() => ({ id: 0, message: '', tone: 'lime' }));
/** toast({ message }) from anywhere. A glass pill that drops from the top. */
export function toast(t: { message: string; title?: string; tone?: Tone; icon?: string }) {
  if (t.tone === 'alert') haptic.warning();
  else haptic.success();
  useToast.setState((s) => ({ id: s.id + 1, tone: 'lime', title: undefined, icon: undefined, ...t }));
}
export function ToastHost() {
  const { C } = useTheme();
  const { id, message, title, tone, icon } = useToast();
  const insets = useSafeAreaInsets();
  const { isRTL } = useI18n();
  const y = useSharedValue(-140);
  useEffect(() => {
    if (!message) return;
    y.value = withSpring(0, spring.flow);
    const t = setTimeout(() => {
      y.value = withTiming(-140, { duration: 260 });
    }, 2600);
    return () => clearTimeout(t);
  }, [id, message, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (!message) return null;
  const color = tone === 'alert' ? C.alert : tone === 'plus' ? C.plus : tone === 'lime' ? C.lime : C.text;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 16, right: 16, top: insets.top + 6, alignItems: 'center', zIndex: 10000, direction: isRTL ? 'rtl' : 'ltr' }, a]}>
      <Glass radius={26} style={{ paddingHorizontal: 18, paddingVertical: 11 }}>
        <Row gap={10}>
          <Icon name={icon ?? (tone === 'alert' ? 'exclamationmark.triangle.fill' : 'checkmark.circle.fill')} size={20} color={color} />
          <View style={{ flexShrink: 1 }}>
            {title ? <Txt v="label">{title}</Txt> : null}
            <Txt v="sub" color={title ? C.text2 : C.text}>
              {message}
            </Txt>
          </View>
        </Row>
      </Glass>
    </Animated.View>
  );
}
