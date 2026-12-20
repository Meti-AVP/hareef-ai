import { LinearGradient } from 'expo-linear-gradient';
import { type Tabs } from 'expo-router';
import { type ComponentProps, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { haptic, makeStyles, spring, useTheme } from '@/theme';
import { Glass, withAlpha } from './Glass';
import { Icon } from './Icon';
import { irisPush } from './Iris';
import { Press } from './Press';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const SLOT = 56;
const PADX = 7;
export const TABBAR_HEIGHT = 64;

/** route name -> [outline icon, filled icon] */
const ICONS: Record<string, [string, string]> = {
  index: ['house', 'house.fill'],
  opportunities: ['scope', 'scope'],
  clubs: ['shield', 'shield.fill'],
  me: ['person', 'person.fill'],
};
/** slot order in reading direction; null = the record button (the brand mark) */
const ORDER: (string | null)[] = ['index', 'opportunities', null, 'clubs', 'me'];

/**
 * Floating glass capsule, icons only. The centre is the brand mark itself: the ring is a record button,
 * so "upload a match" is always one tap away and never needs a second bar.
 */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { isRTL, sign, tx, start } = useI18n();
  const { C } = useTheme();
  const styles = useStyles();
  const active = state.routes[state.index]?.name;
  const slot = Math.max(0, ORDER.indexOf(active));
  const x = useSharedValue(slot * SLOT);
  const pulse = useSharedValue(1);
  useEffect(() => {
    x.value = withSpring(slot * SLOT, spring.flow);
  }, [slot, x]);
  const bubble = useAnimatedStyle(() => ({ transform: [{ translateX: sign * x.value }] }));
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) + 4, direction: isRTL ? 'rtl' : 'ltr' }]}>
      <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), withAlpha(C.bg, 0.86), C.bg]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <Glass radius={TABBAR_HEIGHT / 2} style={styles.bar}>
        <Animated.View pointerEvents="none" style={[styles.bubble, isRTL ? styles.bubbleRimRTL : styles.bubbleRim, start(PADX + 3), bubble]} />
        {ORDER.map((name) => {
          if (name === null) {
            return (
              <Press
                key="record"
                testID="tab-record"
                accessibilityLabel={tx('ارفع ماتش', 'Upload a match')}
                feedback="medium"
                scale={0.88}
                onPress={(e) => {
                  pulse.value = withSequence(withTiming(1.25, { duration: 140 }), withSpring(1, spring.snap));
                  irisPush('/upload', e);
                }}
                style={styles.slot}>
                <Animated.View style={[styles.recRing, ring]} />
                <View style={styles.recBall} />
              </Press>
            );
          }
          const on = name === active;
          const [off, filled] = ICONS[name] ?? ['circle', 'circle.fill'];
          return (
            <Press
              key={name}
              testID={`tab-${name}`}
              accessibilityLabel={name}
              feedback={false}
              scale={0.9}
              onPress={() => {
                if (on) return;
                haptic.light();
                const key = state.routes.find((r) => r.name === name)?.key;
                if (key) navigateToTab(key);
              }}
              style={styles.slot}>
              <Icon name={on ? filled : off} size={24} color={on ? C.text : C.text3} weight={on ? 'semibold' : 'regular'} />
            </Press>
          );
        })}
      </Glass>
    </View>
  );
}

const useStyles = makeStyles((C, mode) => ({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingTop: 34 },
  bar: { height: TABBAR_HEIGHT, paddingHorizontal: PADX, flexDirection: 'row', alignItems: 'center' },
  slot: { width: SLOT, height: TABBAR_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  // the lens: nearly clear, its light on the rim (brightest on the leading edge), like the reference tab bar
  bubble: {
    position: 'absolute', top: 7, width: SLOT - 6, height: TABBAR_HEIGHT - 14, borderRadius: 26, borderWidth: 1,
    backgroundColor: mode === 'pearl' ? 'rgba(12,74,68,0.07)' : 'rgba(255,255,255,0.06)',
    borderColor: mode === 'pearl' ? 'rgba(184,147,90,0.30)' : 'rgba(255,255,255,0.10)',
  },
  bubbleRim: { borderLeftColor: mode === 'pearl' ? 'rgba(184,147,90,0.70)' : 'rgba(255,255,255,0.55)', borderTopColor: mode === 'pearl' ? 'rgba(184,147,90,0.55)' : 'rgba(255,255,255,0.26)' },
  bubbleRimRTL: { borderRightColor: mode === 'pearl' ? 'rgba(184,147,90,0.70)' : 'rgba(255,255,255,0.55)', borderTopColor: mode === 'pearl' ? 'rgba(184,147,90,0.55)' : 'rgba(255,255,255,0.26)' },
  recRing: { position: 'absolute', width: 40, height: 40, borderRadius: 20, borderWidth: 4.5, borderColor: C.lime },
  recBall: { width: 15, height: 15, borderRadius: 8, backgroundColor: C.text },
}));
