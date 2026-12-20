import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { POSITIONS } from '@/data/geo';
import { useI18n } from '@/i18n';
import { haptic, spring, useTheme } from '@/theme';
import type { Position, PositionId } from '@/types';
import { Glass, hasLiquidGlass, Txt } from '@/ui';

import { PITCH_BOARD } from './assets';

const HIT = 46;

/**
 * Where a name sits when "centred under the dot" does not work: the two centre-backs stand close, so their names
 * lean outward; the keeper stands in front of the white goal, so his name goes beside him on the grass.
 * (The pitch is always drawn left-to-right, so these are physical offsets.)
 */
const NAME_AT: Partial<Record<PositionId, { dx?: number; beside?: boolean }>> = { RCB: { dx: 12 }, LCB: { dx: -12 }, GK: { beside: true } };

/**
 * The position picker: the rendered pitch from above with a glass dot on every position and its name under it,
 * always there, quiet. The chosen dot gets the ring in the signal colour (the ring always means "you"; on the
 * night pitch Pearl draws it in its light gold, since petrol would vanish on the grass), no glow, and its name turns into
 * a white tag (white-tinted Liquid Glass on iOS 26, growing in; it is never faded). The pitch never mirrors:
 * the left wing is on the left. Nothing else sits on the pitch.
 */
export function PitchPicker({ width, height, safeTop, selected, onToggle }: { width: number; height: number; /** the status bar and the label: only the far end of the pitch may sit under it */ safeTop: number; selected: PositionId[]; onToggle: (id: PositionId) => void }) {
  const { L, lang } = useI18n();
  const { C } = useTheme();
  const b = PITCH_BOARD;

  // the board fills the hero width and starts a little below the top edge, so the striker's dot is clear of the
  // label; whatever does not fit is cropped off the near end, behind our own goal
  const iw = width;
  const ih = iw / b.aspect;
  const top = Math.round(Math.min(10, height - ih + 20));

  return (
    <View style={{ width, height, backgroundColor: C.bg, direction: 'ltr' }}>
      <Image source={b.image} contentFit="fill" style={{ position: 'absolute', left: 0, top, width: iw, height: ih }} />
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.78)', 'rgba(0,0,0,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: safeTop + 30 }} />
      {POSITIONS.map((p) => {
        // the artist's projected spot for this position; a plain mapping if the board does not list it
        const at = b.positions[p.id] ?? { x: 0.16 + p.x * 0.68, y: b.bottom - p.y * (b.bottom - b.top) };
        // Arabic reads the whole name; English uses the codes every player knows (LW, ST)
        return <Dot key={p.id} p={p} label={lang === 'ar' ? p.name.ar : p.short.en} full={L(p.name)} x={at.x * iw} y={top + at.y * ih} on={selected.includes(p.id)} place={NAME_AT[p.id]} onPress={() => onToggle(p.id)} />;
      })}
    </View>
  );
}

function Dot({ p, label, full, x, y, on, place, onPress }: { p: Position; label: string; full: string; x: number; y: number; on: boolean; place?: { dx?: number; beside?: boolean }; onPress: () => void }) {
  const { C, isLight } = useTheme();
  const liquid = hasLiquidGlass();
  const v = useSharedValue(on ? 1 : 0);
  const press = useSharedValue(0);
  // the glass tag mounts the first time the spot is chosen (it materializes), then only grows and shrinks
  const [ever, setEver] = useState(on);
  if (on && !ever) setEver(true);
  useEffect(() => {
    v.value = withSpring(on ? 1 : 0, spring.snap);
  }, [on, v]);
  const ring = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, v.value * 1.5)), transform: [{ scale: 0.5 + v.value * 0.5 }] }));
  // fallback: the white tag fades and grows in; glass: it only grows (from nothing), never fades
  const tag = useAnimatedStyle(() => (liquid ? { transform: [{ scale: Math.max(0, v.value) }] } : { opacity: Math.max(0, Math.min(1, v.value * 1.6)), transform: [{ scale: 0.8 + v.value * 0.2 }] }));
  // the name's colour glides from quiet white to ink as the tag arrives behind it
  const inkName = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, v.value * 1.6)) }));
  const quietName = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, v.value * 1.6)) }));
  // the dot inside the glass grows and brightens
  const pip = useAnimatedStyle(() => ({ opacity: 0.78 + Math.max(0, Math.min(1, v.value)) * 0.22, transform: [{ scale: (8 + v.value * 3) / 11 }] }));
  const body = useAnimatedStyle(() => ({ transform: [{ scale: 1 - press.value * 0.1 + v.value * 0.06 }] }));
  return (
    <Pressable
      testID={`pos-${p.id}`}
      accessibilityRole="button"
      accessibilityLabel={full}
      onPressIn={() => {
        press.value = withSpring(1, spring.snap);
      }}
      onPressOut={() => {
        press.value = withSpring(0, spring.snap);
      }}
      onPress={() => {
        haptic.light();
        onPress();
      }}
      style={{ position: 'absolute', left: x - HIT / 2, top: y - HIT / 2, width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center', zIndex: on ? 2 : 1 }}>
      <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, body]}>
        <Glass clear radius={15} style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[styles.pip, pip]} />
        </Glass>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: isLight ? C.goldHi : C.lime }, ring]} />
      {/* the name: always under the dot; chosen, a white tag grows in behind it */}
      <View pointerEvents="none" style={place?.beside ? styles.nameBeside : [styles.nameBox, place?.dx ? { transform: [{ translateX: place.dx }] } : null]}>
        <View style={styles.name}>
          {liquid ? (
            ever ? (
              <Animated.View style={[StyleSheet.absoluteFill, tag]}>
                <Glass radius={9} tint="rgba(255,255,255,0.94)" style={StyleSheet.absoluteFill} />
              </Animated.View>
            ) : null
          ) : (
            <Animated.View style={[StyleSheet.absoluteFill, styles.tag, tag]} />
          )}
          <Animated.View style={quietName}>
            <Txt v="cap" align="center" color={C.onImage2} numberOfLines={1}>
              {label}
            </Txt>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.name, inkName]}>
            <Txt v="cap" align="center" color={C.ink} numberOfLines={1}>
              {label}
            </Txt>
          </Animated.View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  nameBox: { position: 'absolute', left: -44, right: -44, top: HIT - 5, alignItems: 'center' },
  nameBeside: { position: 'absolute', left: HIT - 6, width: 96, top: (HIT - 17) / 2, alignItems: 'flex-start' },
  name: { paddingHorizontal: 7, paddingVertical: 1 },
  tag: { borderRadius: 9, backgroundColor: '#FFFFFF' },
  pip: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#FFFFFF' },
});
