import { useEffect, useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import { ease, haptic, spring, TYPE, useTheme } from '@/theme';
import { Glass, hasLiquidGlass, Icon, Txt, type TxtProps, withAlpha } from '@/ui';

/** Egyptian mobile number after +20: ten digits, 10 / 11 / 12 / 15. */
export const PHONE_LEN = 10;
export const phoneValid = (d: string) => /^1[0125]\d{8}$/.test(d);
export const phoneBadPrefix = (d: string) => (d.length >= 1 && d[0] !== '1') || (d.length >= 2 && !/^1[0125]/.test(d));
/** 1012345678 → "+20 101 234 5678" */
export const formatPhone = (d: string) => `+20 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`.trim();

const c01 = (x: number) => {
  'worklet';
  return Math.min(1, Math.max(0, x));
};

/**
 * Text whose colour glides when `on` changes (the label of a tile that gets selected, a point that is reached):
 * the two colours cross-dissolve on the snap spring. Text only, so it is safe inside glass.
 * Layout styles (position, flex, margins) go in `box`; `style` is for the text itself.
 */
export function GlideTxt({ on, color, offColor, box, ...p }: TxtProps & { on: boolean; offColor?: string; box?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withSpring(on ? 1 : 0, spring.snap);
  }, [on, v]);
  const offA = useAnimatedStyle(() => ({ opacity: 1 - c01(v.value) }));
  const onA = useAnimatedStyle(() => ({ opacity: c01(v.value) }));
  return (
    <View style={box}>
      <Animated.View style={offA}>
        <Txt {...p} color={offColor ?? C.text2} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, onA]}>
        <Txt {...p} color={color ?? C.text} />
      </Animated.View>
    </View>
  );
}

/** The one thing waiting for the player: a thin bar in the signal colour that breathes. */
function Caret({ height }: { height: number }) {
  const { C } = useTheme();
  const o = useSharedValue(1);
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(0.12, { duration: 560, easing: ease.inOut }), withTiming(1, { duration: 560, easing: ease.inOut })), -1);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View pointerEvents="none" style={[{ width: 2, height, borderRadius: 1, backgroundColor: C.lime }, a]} />;
}

/**
 * +20, fixed, then the ten digits in thin numerals (numM in the big field, numS in the small one). No light in the
 * field (UX_SIMPLIFY L12): the digits brighten as they are typed and the edge turns red on a wrong prefix.
 * On iOS 26 the field is a tile of clear Liquid Glass (a wrong prefix tints it red); elsewhere the well, its edge
 * and fill gliding as the number starts and as it goes wrong.
 */
export function PhoneField({ digits, bad, size = 30, height = 76, onDelete, onClear }: { digits: string; bad?: boolean; /** 28 or more: the big field (numM); less: the small one (numS) */ size?: number; height?: number; /** shows a delete key at the end of the field (for the two-row keypad, which has none) */ onDelete?: () => void; onClear?: () => void }) {
  const { tx } = useI18n();
  const { C, isLight } = useTheme();
  const liquid = hasLiquidGlass();
  const filled = digits.length > 0;
  const lifted = isLight ? withAlpha(C.lime, 0.45) : 'rgba(255,255,255,0.18)';
  const has = useSharedValue(filled ? 1 : 0);
  const wrong = useSharedValue(bad ? 1 : 0);
  useEffect(() => {
    has.value = withSpring(filled ? 1 : 0, spring.snap);
  }, [filled, has]);
  useEffect(() => {
    wrong.value = withSpring(bad ? 1 : 0, spring.snap);
  }, [bad, wrong]);
  // fallback only: the well lifts once there is a number, its edge turns red on a wrong prefix
  const frame = useAnimatedStyle(() => {
    const edge = interpolateColor(c01(has.value), [0, 1], [C.line, lifted]);
    return {
      backgroundColor: interpolateColor(c01(has.value) * (1 - c01(wrong.value)), [0, 1], [C.well, C.wellUp]),
      borderColor: interpolateColor(c01(wrong.value), [0, 1], [edge, C.alert]),
    };
  });
  /** the digits: numM in the big field, numS in the small one (no size outside TYPE) */
  const big = size >= 28;
  const digitType = big ? TYPE.numM : TYPE.numS;
  const slot = digitType.fontSize * 0.64;

  const content = (
    <>
      <View style={{ alignItems: 'center', width: 58 }}>
        <Txt v="cap" align="center" color={C.text3}>
          {tx('مصر', 'Egypt')}
        </Txt>
        <Txt v={big ? 'numS' : 'label'} align="center" color={C.text2}>
          +20
        </Txt>
      </View>
      <View style={{ width: 1, height: height * 0.46, backgroundColor: C.lineStrong, marginHorizontal: 6 }} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {Array.from({ length: PHONE_LEN }).map((_, i) => (
          <View key={i} style={{ width: slot, height: digitType.lineHeight, marginLeft: i === 3 || i === 6 ? digitType.fontSize * 0.3 : 0, alignItems: 'center', justifyContent: 'center' }}>
            <GlideTxt on={i < digits.length} offColor={C.text4} v={big ? 'numM' : 'numS'} align="center">
              {digits[i] ?? '0'}
            </GlideTxt>
            {i === digits.length ? (
              <View style={{ position: 'absolute', left: -1, top: (digitType.lineHeight - digitType.fontSize) / 2 }}>
                <Caret height={digitType.fontSize} />
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {onDelete ? (
        <Pressable
          testID="key-del"
          accessibilityRole="button"
          accessibilityLabel="delete"
          hitSlop={6}
          onPress={() => {
            haptic.tap();
            onDelete();
          }}
          onLongPress={onClear}
          style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="delete.left" size={21} color={digits.length ? C.text2 : C.text4} />
        </Pressable>
      ) : null}
    </>
  );

  if (liquid) {
    return (
      <Glass radius={22} clear={!bad} tint={bad ? withAlpha(C.alert, 0.25) : undefined} style={[styles.fieldBox, { height, direction: 'ltr' }]}>
        {content}
      </Glass>
    );
  }
  return <Animated.View style={[styles.field, { height, direction: 'ltr' }, frame]}>{content}</Animated.View>;
}

export type CodeState = 'idle' | 'checking' | 'wrong' | 'ok';

/** Six cells that fill as you type. Wrong shakes and turns red; right turns each edge to the signal colour, cell by cell. */
export function CodeCells({ code, state, length = 6 }: { code: string; state: CodeState; length?: number }) {
  const shake = useSharedValue(0);
  useEffect(() => {
    if (state === 'wrong') {
      shake.value = withSequence(
        withTiming(-11, { duration: 55 }),
        withTiming(11, { duration: 70 }),
        withTiming(-8, { duration: 70 }),
        withTiming(8, { duration: 70 }),
        withTiming(-4, { duration: 60 }),
        withSpring(0, spring.snap),
      );
    }
  }, [state, shake]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  return (
    <Animated.View style={[{ direction: 'ltr', flexDirection: 'row', justifyContent: 'center', gap: 8 }, a]}>
      {Array.from({ length }).map((_, i) => (
        <Cell key={i} i={i} ch={code[i]} active={state === 'idle' && i === code.length} state={state} gapBefore={i === length / 2} />
      ))}
    </Animated.View>
  );
}

/**
 * One code cell. On iOS 26 a tile of Liquid Glass: clear while empty, a faint signal tint once it is waiting or
 * filled, red on a wrong code. No light inside it (UX_SIMPLIFY L12): the caret, the edge and the digit carry the
 * state, gliding on the springs; the glass itself is never faded.
 */
function Cell({ i, ch, active, state, gapBefore }: { i: number; ch?: string; active: boolean; state: CodeState; gapBefore: boolean }) {
  const { C, isLight } = useTheme();
  const liquid = hasLiquidGlass();
  const wrong = state === 'wrong';
  const lit = active || !!ch;
  const quietEdge = isLight ? C.line : 'rgba(255,255,255,0.075)';
  const litEdge = isLight ? withAlpha(C.lime, 0.45) : 'rgba(255,255,255,0.20)';
  // the last digit stays drawn while it shrinks away (delete, or the reset after a wrong code)
  const [last, setLast] = useState(ch ?? '');
  if (ch && ch !== last) setLast(ch);

  const ok = useSharedValue(0);
  const pop = useSharedValue(ch ? 1 : 0);
  const pulse = useSharedValue(1);
  const on = useSharedValue(lit ? 1 : 0);
  const bad = useSharedValue(wrong ? 1 : 0);
  useEffect(() => {
    ok.value = state === 'ok' ? withDelay(i * 70, withSpring(1, spring.flow)) : withSpring(0, spring.snap);
  }, [state, i, ok]);
  useEffect(() => {
    pop.value = withSpring(ch ? 1 : 0, spring.snap);
  }, [ch, pop]);
  useEffect(() => {
    pulse.value = state === 'checking' ? withDelay(i * 90, withRepeat(withSequence(withTiming(0.45, { duration: 320 }), withTiming(1, { duration: 320 })), -1)) : withSpring(1, spring.snap);
  }, [state, i, pulse]);
  useEffect(() => {
    on.value = withSpring(lit ? 1 : 0, spring.snap);
  }, [lit, on]);
  useEffect(() => {
    bad.value = withSpring(wrong ? 1 : 0, spring.snap);
  }, [wrong, bad]);

  // fallback only: the well and its edge
  const frame = useAnimatedStyle(() => {
    const edge = interpolateColor(c01(on.value), [0, 1], [quietEdge, litEdge]);
    const warned = interpolateColor(c01(bad.value), [0, 1], [edge, C.alert]);
    return {
      backgroundColor: interpolateColor(c01(on.value), [0, 1], [C.well, C.wellUp]),
      borderColor: interpolateColor(c01(ok.value), [0, 1], [warned, C.lime]),
    };
  });
  const digit = useAnimatedStyle(() => ({ opacity: c01(pop.value) * pulse.value, transform: [{ scale: 0.6 + c01(pop.value) * 0.4 }, { translateY: (1 - c01(pop.value)) * 8 }] }));

  const content = (
    <>
      {active ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Caret height={26} />
        </View>
      ) : null}
      <Animated.View style={digit}>
        <Txt v="numM" align="center" color={state === 'ok' ? C.lime : C.text}>
          {ch ?? last}
        </Txt>
      </Animated.View>
    </>
  );

  if (liquid) {
    const tint = wrong ? withAlpha(C.alert, 0.25) : lit ? withAlpha(C.lime, 0.12) : undefined;
    return (
      <Glass radius={17} clear={!tint} tint={tint} style={[styles.cellBox, { marginLeft: gapBefore ? 8 : 0 }]}>
        {content}
      </Glass>
    );
  }
  return <Animated.View style={[styles.cell, { marginLeft: gapBefore ? 8 : 0 }, frame]}>{content}</Animated.View>;
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, overflow: 'hidden', borderWidth: 1, paddingHorizontal: 10 },
  fieldBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  cell: { width: 46, height: 64, borderRadius: 17, overflow: 'hidden', borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cellBox: { width: 46, height: 64, alignItems: 'center', justifyContent: 'center' },
});
