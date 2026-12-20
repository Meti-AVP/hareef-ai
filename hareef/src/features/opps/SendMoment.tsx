import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useI18n } from '@/i18n';
import { ease, haptic, spring, useTheme } from '@/theme';
import { Crest, Glass, Icon, Row, Txt } from '@/ui';
import { ENVELOPE_ALPHA } from './media';

const ACircle = Animated.createAnimatedComponent(Circle);

const RING = 244;
const STROKE = 5;
const R = (RING - STROKE) / 2;
const LEN = 2 * Math.PI * R;
const BADGE = 76;
/** from the centre of the ring to the centre of the crest badge on its lower corner */
const TO_BADGE = RING / 2 - BADGE / 2;

/**
 * The moment an application leaves. While it is being sent the ring draws itself around the envelope; when it
 * has gone, the ring closes, the club's crest appears on the ring, and the envelope shrinks into it. The haptic
 * fires on that contact, and only then the word "sent" is shown: felt before it is read.
 * The crest badge is Liquid Glass, so nothing that holds it is ever faded: the black stage fades in on a layer of
 * its own, the ring and the words fade as plain content, and the badge scales in from nothing.
 */
export function SendMoment({ clubId, sent, title, sentTitle, body }: { clubId: string; /** @deprecated the stage no longer glows in the club colour */ tint?: string; sent: boolean; title: string; sentTitle: string; body: string }) {
  const { isRTL } = useI18n();
  const { C } = useTheme();
  const show = useSharedValue(0);
  const rise = useSharedValue(0);
  const draw = useSharedValue(0);
  const fly = useSharedValue(0);
  const badge = useSharedValue(0);
  const hit = useSharedValue(1);
  const words = useSharedValue(0);

  useEffect(() => {
    show.value = withTiming(1, { duration: 260, easing: ease.out });
    rise.value = withDelay(80, withSpring(1, spring.cine));
    // the ring keeps drawing for as long as sending takes; the last stretch waits for the answer
    draw.value = withTiming(0.86, { duration: 1500, easing: ease.out });
  }, [show, rise, draw]);

  useEffect(() => {
    if (!sent) return;
    const landed = () => haptic.success();
    draw.value = withTiming(1, { duration: 220, easing: ease.out });
    badge.value = withDelay(120, withSpring(1, spring.snap));
    fly.value = withDelay(
      300,
      withTiming(1, { duration: 460, easing: ease.in }, (done) => {
        if (!done) return;
        runOnJS(landed)();
        hit.value = withSequence(withTiming(1.24, { duration: 110, easing: ease.out }), withSpring(1, spring.snap));
        words.value = withTiming(1, { duration: 260 });
      }),
    );
  }, [sent, draw, badge, fly, hit, words]);

  // the backdrop and the words are plain: they fade. The crest badge is glass: it only scales (from nothing).
  const wrap = useAnimatedStyle(() => ({ opacity: show.value }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - draw.value) }));
  // the envelope rises into the ring, then travels to the crest and shrinks into it
  const letter = useAnimatedStyle(() => ({
    opacity: Math.min(1, rise.value * 2) * (fly.value > 0.82 ? Math.max(0, 1 - (fly.value - 0.82) / 0.18) : 1),
    transform: [
      { translateX: fly.value * TO_BADGE },
      { translateY: (1 - rise.value) * 46 + fly.value * TO_BADGE },
      { scale: (0.8 + rise.value * 0.2) * (1 - fly.value * 0.86) },
      { rotate: `${(1 - rise.value) * -8 + fly.value * 10}deg` },
    ],
  }));
  const crest = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, badge.value) * hit.value }] }));
  const before = useAnimatedStyle(() => ({ opacity: show.value * (1 - words.value) }));
  const after = useAnimatedStyle(() => ({ opacity: words.value, transform: [{ translateY: (1 - words.value) * 8 }] }));

  return (
    <View testID="send-moment" style={[StyleSheet.absoluteFill, styles.wrap, { direction: isRTL ? 'rtl' : 'ltr' }]}>
      {/* the black stage comes up on its own layer, which holds no glass */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }, wrap]} />
      {/* laid out left-to-right on purpose: the envelope always flies to the same physical corner */}
      <View style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center', direction: 'ltr' }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wrap]}>
          <Svg width={RING} height={RING} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={C.line} strokeWidth={STROKE} fill="none" />
            <ACircle cx={RING / 2} cy={RING / 2} r={R} stroke={C.lime} strokeWidth={STROKE} strokeLinecap="round" fill="none" strokeDasharray={`${LEN} ${LEN}`} animatedProps={ringProps} />
          </Svg>
        </Animated.View>
        <Animated.View style={letter}>
          <Image source={ENVELOPE_ALPHA} contentFit="contain" style={{ width: RING - 62, height: RING - 62 }} />
        </Animated.View>
        {/* the club's crest on a disc of Liquid Glass: where the envelope lands */}
        <Animated.View style={[styles.badge, crest]}>
          <Glass radius={BADGE / 2} style={{ width: BADGE, height: BADGE, alignItems: 'center', justifyContent: 'center' }}>
            <Crest id={clubId} size={50} />
          </Glass>
        </Animated.View>
      </View>
      <View style={{ height: 96, marginTop: 34, alignSelf: 'stretch', alignItems: 'center' }}>
        <Animated.View style={[styles.words, before]}>
          <Txt v="title" align="center">
            {title}
          </Txt>
        </Animated.View>
        <Animated.View style={[styles.words, after]}>
          <Row gap={8} justify="center">
            <Icon name="checkmark.circle.fill" size={24} color={C.lime} />
            <Txt v="title" align="center">
              {sentTitle}
            </Txt>
          </Row>
          <Txt v="body" align="center" color={C.text2} style={{ marginTop: 4, paddingHorizontal: 36 }}>
            {body}
          </Txt>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  badge: { position: 'absolute', right: 0, bottom: 0, width: BADGE, height: BADGE },
  words: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
});
