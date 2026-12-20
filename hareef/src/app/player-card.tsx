import * as Clipboard from 'expo-clipboard';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Platform, Share, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { type SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LEVELS } from '@/data/skills';
import { CARD_RATIO, HCard } from '@/features/card';
import { usePlayerCard } from '@/features/me/card';
import { Code, playerCode, playerUrl } from '@/features/me/PlayerCard';
import { useCardTilt } from '@/features/me/useCardTilt';
import { PhotoHost } from '@/features/photo/PhotoHost';
import { usePhotoArt } from '@/features/photo/store';
import { useI18n } from '@/i18n';
import { usePlayer } from '@/store/selectors';
import { haptic, PAD, spring, useTheme } from '@/theme';
import { Glass, GlassCircle, Icon, irisPush, LimeButton, Press, Rise, Row, Screen, toast, TopBar, Txt, Window } from '@/ui';

/**
 * The player card: his family card (features/card) tilts with the phone and catches the light on its rim, and
 * it turns over to the code a scout scans.
 * One primary (share), one secondary (the scout code). The card is the only light: nothing glows under it (L8).
 * Pearl: the card stands in the screen's one petrol window (docs/UX_SIMPLIFY.md 4.3).
 */
export default function PlayerCardScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { tx, lang } = useI18n();
  const { C, isLight } = useTheme();
  const p = usePlayer();
  const tilt = useCardTilt(1);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const flip = useSharedValue(0);
  const [back, setBack] = useState(false);
  const { data, pick } = usePlayerCard();
  const photo = usePhotoArt();

  // the family card draws its light and burst a little outside its box: leave it room
  const w = Math.round(Math.min(width - 84, (height - insets.top - insets.bottom - 250) / CARD_RATIO, 340));
  const top = 0;
  const bottom = 0;

  useEffect(() => {
    flip.value = withSpring(back ? 1 : 0, spring.cine);
  }, [back, flip]);

  // the phone's tilt and the finger's drag, together, light the card
  const tx_ = useDerivedValue(() => Math.max(-1, Math.min(1, tilt.x.value + dx.value)));
  const ty_ = useDerivedValue(() => Math.max(-1, Math.min(1, tilt.y.value + dy.value)));
  const cardTilt = useMemo(() => ({ x: tx_ as SharedValue<number>, y: ty_ as SharedValue<number> }), [tx_, ty_]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      dx.value = Math.max(-1, Math.min(1, e.translationX / 130));
      dy.value = Math.max(-1, Math.min(1, e.translationY / 170));
    })
    .onEnd(() => {
      dx.value = withSpring(0, spring.flow);
      dy.value = withSpring(0, spring.flow);
    });

  const card = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { rotateY: `${flip.value * 180}deg` }],
  }));
  // the faces carry glass plates, and glass stops drawing under an animated opacity: the face that is turned away
  // is taken out with a transform instead (it happens while the card is edge-on, so nothing is seen)
  const front = useAnimatedStyle(() => ({ transform: [{ scale: flip.value < 0.5 ? 1 : 0 }] }));
  const rear = useAnimatedStyle(() => ({ transform: [{ rotateY: '180deg' }, { scale: flip.value >= 0.5 ? 1 : 0 }] }));

  const share = async () => {
    const name = (lang === 'en' && p.profile.nameEn) || p.profile.name;
    const url = playerUrl(p.profile.username);
    const message = tx(
      `${name} على حرّيف\nسكور حرّيف: ${p.score} · المستوى: ${LEVELS[p.level - 1].name.ar}\nكود اللاعب: ${playerCode(p.profile.username, p.profile.birthYear)}\n${url}`,
      `${name} on Hareef\nHareef Score: ${p.score} · Level: ${LEVELS[p.level - 1].name.en}\nPlayer code: ${playerCode(p.profile.username, p.profile.birthYear)}\n${url}`,
    );
    try {
      if (Platform.OS === 'web') throw new Error('copy instead');
      await Share.share({ message });
    } catch {
      await Clipboard.setStringAsync(message).catch(() => {});
      toast({ message: tx('اتنسخ. ابعته لأي نادي أو كشّاف', 'Copied. Send it to any club or scout'), icon: 'square.and.arrow.up' });
    }
  };

  return (
    <Screen top={false}>
      {/* the card-photo engine warms up here, so "put your photo on the card" has no wait */}
      <PhotoHost warmAfterMs={900} />
      <TopBar title={tx('كارت اللاعب', 'Player card')} />
      <Stand window={isLight}>
        <Rise from={36} delay={120}>
          <GestureDetector gesture={pan}>
            <Animated.View testID="card" style={[{ width: w, height: w * CARD_RATIO, marginTop: top, marginBottom: bottom }, card]}>
              <Animated.View style={[{ position: 'absolute' }, front]}>
                <HCard data={data} family={pick.family} metal={pick.metal} width={w} tilt={cardTilt} />
              </Animated.View>
              <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, rear]}>
                <HCard data={data} family={pick.family} metal={pick.metal} width={w} side="back" animated={false} back={<ScoutCode w={w} />} />
              </Animated.View>
            </Animated.View>
          </GestureDetector>
        </Rise>
      </Stand>
      <Rise i={3} style={{ paddingTop: 16, paddingBottom: insets.bottom + 18 }}>
        {/* the one way to his photo on the card: a quiet link, the share button stays the one primary */}
        <Press testID="card-photo" scale={0.97} hitSlop={8} onPress={(e) => irisPush('/photo', e)} style={{ alignSelf: 'center', marginBottom: 12 }}>
          <Row gap={6}>
            <Icon name="person.crop.circle" size={15} color={C.text2} />
            <Txt v="sub" color={C.text2}>
              {photo ? tx('غيّر صورتك', 'Change your photo') : tx('حط صورتك على الكارت', 'Put your photo on the card')}
            </Txt>
          </Row>
        </Press>
        <Row gap={10} style={{ paddingHorizontal: PAD }}>
          <LimeButton testID="card-share" label={tx('شارك الكارت', 'Share card')} icon="square.and.arrow.up" onPress={share} style={{ flex: 1 }} />
          <GlassCircle
            testID="card-qr"
            icon={back ? 'person.fill' : 'qrcode'}
            size={56}
            label={tx('كود الكشّافين', 'Scout code')}
            onPress={() => {
              haptic.medium();
              setBack((b) => !b);
            }}
          />
        </Row>
      </Rise>
    </Screen>
  );
}

/** Where the card stands: the black stage in Night, the petrol window in Pearl. */
function Stand({ window, children }: { window: boolean; children: ReactNode }) {
  if (!window) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
  return (
    <Window style={{ flex: 1, marginHorizontal: 8, marginTop: 4 }} inner={{ alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </Window>
  );
}

/** The back of the card for scouts: the QR code on its white plate (a scanner needs the quiet margin), and the code. */
function ScoutCode({ w }: { w: number }) {
  const { C } = useTheme();
  const p = usePlayer();
  return (
    <View style={{ alignItems: 'center' }}>
      <Glass tint="rgba(255,255,255,0.96)" radius={w * 0.06} style={{ padding: w * 0.04 }}>
        <Code value={playerUrl(p.profile.username)} size={w * 0.4} color={C.ink} />
      </Glass>
      <Txt v="track" align="center" color="#FFFFFF" style={{ marginTop: 8, fontSize: 11, letterSpacing: 2 }}>
        {playerCode(p.profile.username, p.profile.birthYear)}
      </Txt>
    </View>
  );
}
