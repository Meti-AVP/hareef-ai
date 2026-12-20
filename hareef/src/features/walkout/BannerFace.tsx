import { Image, type ImageSource } from 'expo-image';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { F } from '@/theme';
import { Txt } from '@/ui';
import { capitalAt, EGYPT_PATH, NILE_PATH } from './egypt';

const ACircle = Animated.createAnimatedComponent(Circle);

/** What a banner carries: who he is, in three clues. Drawn in light on the dark satin of the cloth. */
export type BannerContent =
  | { kind: 'position'; code: string; name: string }
  | { kind: 'gov'; id?: string; name: string }
  | { kind: 'club'; name: string; crest?: ImageSource | number }
  /** his age group: the birth year Egyptian youth football is organised by, and the band it plays in (U17) */
  | { kind: 'age'; year: number; band: string; label: string };

const INK = '#FFFFFF';
const INK2 = 'rgba(255,255,255,0.62)';

export function BannerFace({ content, width, height, accent }: { content: BannerContent; width: number; height: number; accent: string }) {
  if (content.kind === 'position') {
    return (
      <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="numXL" align="center" color={INK} style={{ fontFamily: F.light, fontSize: width * 0.42, lineHeight: width * 0.5, letterSpacing: 2 }}>
          {content.code}
        </Txt>
        <View style={{ width: width * 0.22, height: 2, borderRadius: 1, backgroundColor: accent, marginVertical: 8 }} />
        <Txt v="heading" align="center" color={INK2}>
          {content.name}
        </Txt>
      </View>
    );
  }
  if (content.kind === 'gov') return <GovFace id={content.id} name={content.name} width={width} height={height} accent={accent} />;
  if (content.kind === 'age') {
    return (
      <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="numXL" align="center" color={INK} style={{ fontFamily: F.light, fontSize: width * 0.36, lineHeight: width * 0.44, letterSpacing: 1 }}>
          {content.band}
        </Txt>
        <View style={{ width: width * 0.22, height: 2, borderRadius: 1, backgroundColor: accent, marginVertical: 8 }} />
        <Txt v="heading" align="center" color={INK2}>
          {content.label}
        </Txt>
        <Txt v="numS" align="center" color={INK} style={{ fontFamily: F.semibold, fontSize: width * 0.13, lineHeight: width * 0.17, marginTop: 2 }}>
          {String(content.year)}
        </Txt>
      </View>
    );
  }
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      {content.crest ? (
        <Image source={content.crest} contentFit="contain" style={{ width: width * 0.62, height: width * 0.62 }} />
      ) : (
        <Shield name={content.name} size={width * 0.6} accent={accent} />
      )}
      <Txt v="label" align="center" color={INK} numberOfLines={2} style={{ paddingHorizontal: 6 }}>
        {content.name}
      </Txt>
    </View>
  );
}

/** Egypt in fine line-work, the Nile in the accent, and a pulse on his governorate. */
function GovFace({ id, name, width, height, accent }: { id?: string; name: string; width: number; height: number; accent: string }) {
  const [x, y] = capitalAt(id);
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.cubic) }), -1, false);
  }, [pulse]);
  const ring = useAnimatedProps(() => ({ r: 2 + pulse.value * 9, strokeOpacity: 0.9 * (1 - pulse.value) }));
  const s = width * 0.86;
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      <Svg width={s} height={s} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="eg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.03} />
          </LinearGradient>
        </Defs>
        <Path d={EGYPT_PATH} fill="url(#eg)" stroke="rgba(255,255,255,0.7)" strokeWidth={0.7} strokeLinejoin="round" />
        <Path d={NILE_PATH} fill="none" stroke={accent} strokeOpacity={0.75} strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round" />
        <ACircle cx={x} cy={y} fill="none" stroke={accent} strokeWidth={0.8} animatedProps={ring} />
        <Circle cx={x} cy={y} r={2.2} fill={accent} />
        <Circle cx={x} cy={y} r={0.9} fill="#FFFFFF" />
      </Svg>
      <Txt v="title" align="center" color={INK} numberOfLines={1}>
        {name}
      </Txt>
    </View>
  );
}

/** A drawn crest for clubs and youth centres that have none of their own: a shield, a ring, and the initial. */
function Shield({ name, size, accent }: { name: string; size: number; accent: string }) {
  const initial = (name.replace(/^(مركز شباب|نادي|أكاديمية)\s+/, '').trim()[0] ?? 'H').toUpperCase();
  return (
    <View style={{ width: size, height: size * 1.12, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size * 1.12} viewBox="0 0 100 112" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="sh" x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor="#F1DDA4" />
            <Stop offset="0.55" stopColor="#C9A35C" />
            <Stop offset="1" stopColor="#8C6A35" />
          </LinearGradient>
        </Defs>
        <Path d="M50 4 L92 18 V54 C92 82 72 100 50 108 C28 100 8 82 8 54 V18 Z" fill="rgba(255,255,255,0.05)" stroke="url(#sh)" strokeWidth={3} strokeLinejoin="round" />
        <Path d="M50 14 L83 25 V54 C83 76 67 91 50 98 C33 91 17 76 17 54 V25 Z" fill="none" stroke={accent} strokeOpacity={0.55} strokeWidth={1} strokeLinejoin="round" />
      </Svg>
      <Txt v="numL" align="center" color={INK} style={{ fontFamily: F.semibold, fontSize: size * 0.4, lineHeight: size * 0.5, marginTop: -size * 0.04 }}>
        {initial}
      </Txt>
    </View>
  );
}
