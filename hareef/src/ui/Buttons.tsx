import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useRef } from 'react';
import { ActivityIndicator, type GestureResponderEvent, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import { F, haptic, makeStyles, R, spring, useTheme } from '@/theme';
import { Glass, hasLiquidGlass } from './Glass';
import { Icon } from './Icon';
import { Press } from './Press';
import { Row, Txt } from './Txt';

type OnPress = (e: GestureResponderEvent) => void;

/** THE primary action. One per screen, always the lime pill, always at the bottom of the panel. */
export function LimeButton({ label, onPress, icon, disabled, loading, style, testID, tone = 'lime' }: { label: string; onPress?: OnPress; icon?: string; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; testID?: string; tone?: 'lime' | 'plus' | 'white' }) {
  const { C, isLight } = useTheme();
  const styles = useStyles();
  const color = tone === 'plus' ? C.plus : tone === 'white' ? C.pill : C.lime;
  const ink = tone === 'plus' ? C.plusInk : tone === 'white' ? C.pillInk : C.limeInk;
  const off = disabled || loading;
  // the moment it becomes available: a small spring and a tick, so the switch from plain glass to lime is felt, not snapped
  const wake = useSharedValue(1);
  const was = useRef(disabled);
  useEffect(() => {
    if (was.current && !disabled) {
      wake.value = withSequence(withTiming(0.94, { duration: 90 }), withSpring(1, spring.snap));
      haptic.light();
    }
    was.current = disabled;
  }, [disabled, wake]);
  const wakeStyle = useAnimatedStyle(() => ({ transform: [{ scale: wake.value }] }));
  const content = (
    <Row gap={8} justify="center" style={{ height: 56, paddingHorizontal: 24 }}>
      {loading ? <ActivityIndicator color={ink} /> : null}
      {!loading && icon ? <Icon name={icon} size={19} color={disabled ? C.text3 : ink} weight="semibold" /> : null}
      {!loading ? (
        <Txt v="label" align="center" color={disabled ? C.text3 : ink} style={{ fontFamily: F.semibold, fontSize: 17 }}>
          {label}
        </Txt>
      ) : null}
    </Row>
  );
  if (disabled) {
    if (hasLiquidGlass()) {
      return (
        <View testID={testID} style={style}>
          <Glass radius={R.pill}>{content}</Glass>
        </View>
      );
    }
    return (
      <View testID={testID} style={[styles.limeOff, style]}>
        {content}
      </View>
    );
  }
  return (
    <Animated.View style={[style, wakeStyle]}>
    <Press testID={testID} onPress={off ? undefined : onPress} feedback="medium" scale={0.97} style={tone === 'lime' ? styles.limeShadow : null}>
      {hasLiquidGlass() ? (
        <Glass tint={color} interactive radius={R.pill}>
          {content}
        </Glass>
      ) : (
        <LinearGradient colors={fillOf(tone, isLight)} style={styles.lime}>
          <View pointerEvents="none" style={styles.limeSheen} />
          {content}
        </LinearGradient>
      )}
    </Press>
    </Animated.View>
  );
}

/** Secondary action in glass. onLight when it sits on a light studio render. */
export function GlassPill({ label, onPress, icon, onLight, style, height = 46, testID, trailing }: { label: string; onPress?: OnPress; icon?: string; onLight?: boolean; style?: StyleProp<ViewStyle>; height?: number; testID?: string; trailing?: ReactNode }) {
  const { C, isLight } = useTheme();
  const fg = onLight && !isLight ? '#FFFFFF' : C.text;
  return (
    <Press testID={testID} onPress={onPress} style={style}>
      <Glass interactive onLight={onLight} radius={R.pill}>
        <Row gap={8} justify="center" style={{ height, paddingHorizontal: 18 }}>
          {icon ? <Icon name={icon} size={18} color={fg} /> : null}
          <Txt v="label" align="center" color={fg} style={{ fontSize: 15 }}>
            {label}
          </Txt>
          {trailing}
        </Row>
      </Glass>
    </Press>
  );
}

/** Round glass button: back, close, bell, share. */
export function GlassCircle({ icon, onPress, size = 44, onLight, badge, style, testID, label }: { icon: string; onPress?: OnPress; size?: number; onLight?: boolean; badge?: number; style?: StyleProp<ViewStyle>; testID?: string; label?: string }) {
  const { end } = useI18n();
  const { C, isLight } = useTheme();
  const styles = useStyles();
  return (
    <Press testID={testID} accessibilityLabel={label} onPress={onPress} hitSlop={8} style={style}>
      <Glass interactive onLight={onLight} radius={size / 2} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={size * 0.44} color={onLight && !isLight ? '#FFFFFF' : C.text} />
      </Glass>
      {badge ? (
        <View style={[styles.badge, end(-3)]}>
          <Txt v="cap" align="center" color={C.white} style={{ fontSize: 10, lineHeight: 13 }}>
            {badge > 9 ? '9+' : badge}
          </Txt>
        </View>
      ) : null}
    </Press>
  );
}

/** Solid white pill for the one number that matters (score, price). */
export function WhitePill({ children, style, height = 46 }: { children: ReactNode; style?: StyleProp<ViewStyle>; height?: number }) {
  const styles = useStyles();
  if (hasLiquidGlass()) {
    return (
      <Glass radius={R.pill} tint="rgba(255,255,255,0.94)" interactive style={style}>
        <Row gap={8} justify="center" style={{ height, paddingHorizontal: 18 }}>
          {children}
        </Row>
      </Glass>
    );
  }
  return (
    <Row gap={8} justify="center" style={[{ height, paddingHorizontal: 18 }, styles.whitePill, style]}>
      {children}
    </Row>
  );
}

/** Filter / choice chip. */
export function Chip({ label, selected, onPress, icon, style, testID }: { label: string; selected?: boolean; onPress?: OnPress; icon?: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { C } = useTheme();
  const styles = useStyles();
  return (
    <Press testID={testID} onPress={onPress} scale={0.94} hitSlop={4} style={style}>
      {hasLiquidGlass() ? (
        <Glass radius={R.pill} clear={!selected} interactive tint={selected ? C.pill : undefined}>
          <Row gap={6} style={{ height: 40, paddingHorizontal: 15 }}>
            {icon ? <Icon name={icon} size={14} color={selected ? C.pillInk : C.text2} /> : null}
            <Txt v="sub" color={selected ? C.pillInk : C.text} style={{ fontFamily: F.medium }}>
              {label}
            </Txt>
          </Row>
        </Glass>
      ) : (
        <Row gap={6} style={[styles.chip, selected ? styles.chipOn : null]}>
          {icon ? <Icon name={icon} size={14} color={selected ? C.pillInk : C.text2} /> : null}
          <Txt v="sub" color={selected ? C.pillInk : C.text2} style={{ fontFamily: F.medium }}>
            {label}
          </Txt>
        </Row>
      )}
    </Press>
  );
}

/** Small glass tag that sits on imagery (summary chips over a hero render). */
export function GlassTag({ title, value, onImage = true, style }: { title?: string; value: string; /** false when it sits on the page, not on a picture */ onImage?: boolean; style?: StyleProp<ViewStyle> }) {
  // on imagery: a dark plate and white text in both looks; on the page: plain glass and theme text
  const { C } = useTheme();
  return (
    <Glass onImage={onImage} clear radius={22} style={[{ paddingHorizontal: 14, paddingVertical: 7, alignItems: 'center', minWidth: 62 }, style]}>
      {title ? (
        <Txt v="cap" align="center" color={onImage ? C.onImage2 : C.text3}>
          {title}
        </Txt>
      ) : null}
      <Txt v="cap" align="center" color={onImage ? C.onImage : C.text}>
        {value}
      </Txt>
    </Glass>
  );
}

/** Progress through a flow: lime for done and current, grey ahead. */
export function StepDots({ count, index, color }: { count: number; index: number; color?: string }) {
  const { C } = useTheme();
  const on = color ?? C.lime;
  return (
    <Row gap={7} justify="center">
      {Array.from({ length: count }).map((_, i) => (
        <Dot key={i} active={i === index} done={i <= index} on={on} off={C.text4} />
      ))}
    </Row>
  );
}

/** one step dot: the current one stretches to a pill with a spring, colour follows */
function Dot({ active, done, on, off }: { active: boolean; done: boolean; on: string; off: string }) {
  const w = useSharedValue(active ? 18 : 6);
  useEffect(() => {
    w.value = withSpring(active ? 18 : 6, spring.snap);
  }, [active, w]);
  const a = useAnimatedStyle(() => ({ width: w.value }));
  return <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: done ? on : off }, a]} />;
}

/** The primary pill's body when there is no Liquid Glass: lime (Night) or petrol (Pearl); gold for the paid tier. */
function fillOf(tone: 'lime' | 'plus' | 'white', isLight: boolean): [string, string] {
  if (tone === 'plus') return isLight ? ['#D8BC83', '#B8935A'] : ['#E6EE6A', '#CFDA2E'];
  if (tone === 'white') return isLight ? ['#1C2B27', '#0E1A17'] : ['#FFFFFF', '#E9E9EC'];
  return isLight ? ['#155E57', '#0C4A44'] : ['#2BB04C', '#1D963B'];
}

const useStyles = makeStyles((C, mode) => ({
  lime: { borderRadius: R.pill, overflow: 'hidden' },
  // the top edge catches the light: white in Night, a gold hairline in Pearl
  limeSheen: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: mode === 'pearl' ? 'rgba(233,210,154,0.55)' : 'rgba(255,255,255,0.45)' },
  // no coloured haze under the primary in Night (light lives on edges); a soft petrol shadow on Pearl paper
  limeShadow: mode === 'pearl' ? { borderRadius: R.pill, shadowColor: '#0C4A44', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } } : { borderRadius: R.pill },
  limeOff: { borderRadius: R.pill, backgroundColor: C.wellUp, borderWidth: 1, borderColor: C.line },
  badge: { position: 'absolute', top: -3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: C.alert, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.bg },
  chip: { height: 40, paddingHorizontal: 15, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.well },
  chipOn: { backgroundColor: C.pill, borderColor: C.pill },
  whitePill: mode === 'pearl'
    ? { borderRadius: R.pill, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(184,147,90,0.35)', shadowColor: C.shadow, shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }
    : { borderRadius: R.pill, backgroundColor: C.white },
}));
