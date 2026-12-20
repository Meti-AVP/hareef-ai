import { Image } from 'expo-image';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

const WORDMARK = require('@/assets/brand/wordmark_ar_white.png');
const WORDMARK_RATIO = 2.203; // width / height of the trimmed PNG (updated by scripts/brand if the art changes)

/** The symbol: a ball inside a ring. Drawn with views so it can animate and scale anywhere. */
export function Mark({ size = 40, ring: ringProp, ball: ballProp, style }: { size?: number; ring?: string; ball?: string; style?: StyleProp<ViewStyle> }) {
  const { C } = useTheme();
  const ring = ringProp ?? C.lime;
  const ball = ballProp ?? C.text;
  const stroke = Math.max(2, size * 0.105);
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <View style={{ position: 'absolute', width: size * 0.9, height: size * 0.9, borderRadius: size, borderWidth: stroke, borderColor: ring }} />
      <View style={{ width: size * 0.34, height: size * 0.34, borderRadius: size, backgroundColor: ball }} />
    </View>
  );
}

/** The Arabic wordmark حرّيف (white, the dot of the last letter in lime). */
export function Wordmark({ height = 30, style, onDark }: { height?: number; style?: StyleProp<ViewStyle>; onDark?: boolean }) {
  const { C, isLight } = useTheme();
  // the art is white with a lime dot; on Pearl surfaces it is drawn in ink (onDark keeps it white over dark imagery)
  return <Image source={WORDMARK} tintColor={isLight && !onDark ? C.text : undefined} contentFit="contain" style={[{ height, width: height * WORDMARK_RATIO }, style as never]} />;
}
