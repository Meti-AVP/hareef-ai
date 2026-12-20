import { Image } from 'expo-image';
import { useEffect } from 'react';
import { type GestureResponderEvent, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { ease, haptic, spring, useTheme } from '@/theme';
import { GlassCircle, GlassPill, GlassTag, LimeButton, Rise, Row, type StageChip, Txt } from '@/ui';

import { FINISH } from './assets';

/**
 * The last moment of sign-up: the panel gives way to one full-screen picture of the night pitch (FINISH in
 * assets.ts: nothing is composited on top of it). The player's name is in the dark above the floodlights, and
 * one button is the way in. The picture is the same in both looks, so its words use the on-image colours.
 * The picture dissolves in over the last step; glass and lime never fade, they slide in from the edges.
 */
export function Finish({ name, handle, chips, guardian, onBack, onEnter, onGuardian }: { name: string; handle: string; chips: StageChip[]; guardian?: 'waiting' | 'approved'; onBack: () => void; onEnter: (e: GestureResponderEvent) => void; onGuardian: (e: GestureResponderEvent) => void }) {
  const insets = useSafeAreaInsets();
  const { tx, isRTL, backChevron } = useI18n();
  const { C } = useTheme();
  const show = useSharedValue(0);
  const ctl = useSharedValue(0);
  useEffect(() => {
    show.value = withTiming(1, { duration: 760, easing: ease.out });
    ctl.value = withDelay(520, withSpring(1, spring.flow));
    const t = setTimeout(() => haptic.success(), 260);
    return () => clearTimeout(t);
  }, [show, ctl]);

  const picture = useAnimatedStyle(() => ({ opacity: Math.min(1, show.value * 1.25) }));
  const camera = useAnimatedStyle(() => ({ transform: [{ scale: 1.16 - show.value * 0.16 }] }));
  const fromTop = useAnimatedStyle(() => ({ transform: [{ translateY: (ctl.value - 1) * (insets.top + 90) }] }));
  const fromBottom = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - ctl.value) * 220 }] }));

  return (
    <View style={[StyleSheet.absoluteFill, { direction: isRTL ? 'rtl' : 'ltr' }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000000', overflow: 'hidden' }, picture]}>
        <Animated.View style={[StyleSheet.absoluteFill, { top: -FINISH.lift, bottom: FINISH.lift }, camera]}>
          <Image source={FINISH.image} contentFit="cover" contentPosition="bottom" style={StyleSheet.absoluteFill} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[{ position: 'absolute', left: 16, right: 16, top: insets.top + 4 }, fromTop]}>
        <Row justify="space-between">
          <GlassCircle icon={backChevron} onPress={onBack} testID="finish-back" label={tx('رجوع', 'Back')} />
          {guardian ? (
            <GlassPill
              testID="setup-guardian"
              height={44}
              icon={guardian === 'approved' ? 'checkmark.shield.fill' : 'shield'}
              label={guardian === 'approved' ? tx('ولي أمرك وافق', 'Guardian approved') : tx('موافقة ولي الأمر', 'Guardian consent')}
              onPress={onGuardian}
            />
          ) : null}
        </Row>
      </Animated.View>

      <View pointerEvents="none" style={{ position: 'absolute', left: 18, right: 18, top: insets.top + 56, alignItems: 'center' }}>
        <Rise fade delay={420}>
          <Txt v="label" align="center" color={C.onImage2}>
            {tx('الملعب مستنيك', 'The pitch is waiting')}
          </Txt>
        </Rise>
        <Rise fade delay={420} i={2} from={26} style={{ alignSelf: 'stretch' }}>
          <Txt v="display" align="center" color={C.onImage} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {name}
          </Txt>
        </Rise>
        {handle ? (
          <Rise fade delay={420} i={4}>
            <Txt v="cap" align="center" color={C.onImage2} style={{ writingDirection: 'ltr' }}>
              @{handle}
            </Txt>
          </Rise>
        ) : null}
        {/* the choices land one after another as the name arrives */}
        <Row gap={6} wrap justify="center" style={{ marginTop: 8 }}>
          {chips.map((c, k) => (
            <Rise key={c.title} glass from={14} delay={760 + k * 120}>
              <GlassTag title={c.title} value={c.value} onImage={false} />
            </Rise>
          ))}
        </Row>
      </View>

      <Animated.View style={[{ position: 'absolute', left: 20, right: 20, bottom: Math.max(insets.bottom, 12) + 8 }, fromBottom]}>
        <LimeButton testID="setup-finish" label={tx('ادخل الملعب', 'Step onto the pitch')} onPress={onEnter} />
      </Animated.View>
    </View>
  );
}
