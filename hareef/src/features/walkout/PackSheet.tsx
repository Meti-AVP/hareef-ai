import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { haptic, PAD, useTheme } from '@/theme';
import { Ambient, GlassCircle, Panel, Txt } from '@/ui';
import { PACK, PACK_OPEN, PACK_OPEN_MS } from './assets';
import { SlideToOpen } from './SlideToOpen';

/**
 * Before the walkout: his card box. The box floats over the page; one sheet under it says what is inside and
 * holds the slide-to-open track. Opening plays the box's own animation (the lid lifts, light fills the frame), the
 * light covers the screen, and `onOpened` hands over to the walkout under that white.
 */
export function PackSheet({ line, onOpened, onClose }: { line: string; onOpened: () => void; onClose: (e: GestureResponderEvent) => void }) {
  const { tx } = useI18n();
  const { C, mode, isLight } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const [opening, setOpening] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openFilm = PACK_OPEN[mode];

  // the box breathes while it waits: a slow float and a little turn
  const idle = useSharedValue(0);
  useEffect(() => {
    idle.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [idle]);
  const box = useAnimatedStyle(() => ({ transform: [{ translateY: -6 + idle.value * 12 }, { rotate: `${-1.2 + idle.value * 2.4}deg` }] }));

  // opening: the box comes forward, the sheet sinks away, the white rises
  const open = useSharedValue(0);
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: 1 + open.value * (openFilm ? 0.18 : 0.32) }] }));
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: open.value * 340 }] }));
  const white = useSharedValue(0);
  const whiteStyle = useAnimatedStyle(() => ({ opacity: white.value }));

  const start = () => {
    if (opening) return;
    setOpening(true);
    haptic.heavy();
    open.value = withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) });
    const flashAt = openFilm ? PACK_OPEN_MS - 260 : 520;
    white.value = withSequence(withTiming(0, { duration: flashAt }), withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }));
    timer.current = setTimeout(onOpened, flashAt + 280);
  };

  // web preview: the screenshot tool cannot drag the track, so it opens the box through this hook
  if (__DEV__ && Platform.OS === 'web') (globalThis as { __hareefOpenPack?: () => void }).__hareefOpenPack = start;

  const size = Math.min(W * 0.96, 440);
  // the box sits in the middle of the room the sheet leaves
  const [sheetH, setSheetH] = useState(250);
  const room = H - Math.max(insets.bottom, 10) - sheetH - insets.top - 56;
  const top = insets.top + 56 + Math.max(0, (room - size) / 2) - size * 0.04;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]}>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <Ambient />
      <Animated.View style={[{ position: 'absolute', left: (W - size) / 2, top, width: size, height: size }, lift]}>
        <Animated.View style={[StyleSheet.absoluteFill, opening ? null : box]}>
          {opening && openFilm ? (
            // the film frames the box smaller and lower than the still: match them so the swap does not jump
            <Image source={openFilm} contentFit="contain" autoplay style={[StyleSheet.absoluteFill, { transform: [{ translateY: -size * 0.14 }, { scale: 1.45 }] }]} />
          ) : (
            <Image source={PACK[mode]} contentFit="contain" style={StyleSheet.absoluteFill} />
          )}
        </Animated.View>
      </Animated.View>

      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 4, right: 16 }}>
        <GlassCircle icon="xmark" onLight={isLight} testID="pack-close" label={tx('اقفل', 'Close')} onPress={onClose} />
      </View>

      <Animated.View onLayout={(e) => setSheetH(e.nativeEvent.layout.height)} style={[{ position: 'absolute', left: 8, right: 8, bottom: Math.max(insets.bottom, 10) }, sink]}>
        <Panel radius={38} pad={22}>
          <Txt v="track" align="center" color={isLight ? C.plus : C.text3} style={{ fontSize: 11, letterSpacing: 3 }}>
            {tx('تقييم جديد', 'NEW RATING')}
          </Txt>
          <Txt v="title" align="center" style={{ marginTop: 6 }}>
            {tx('صندوق كارتك', 'Your card box')}
          </Txt>
          <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 6, marginBottom: 18, paddingHorizontal: PAD - 8 }}>
            {line}
          </Txt>
          <SlideToOpen label={tx('اسحب لفتح الصندوق', 'Slide to open the box')} onOpen={start} testID="pack-slide" />
        </Panel>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }, whiteStyle]} />
    </View>
  );
}
