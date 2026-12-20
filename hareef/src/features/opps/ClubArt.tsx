import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { clubTint } from '@/data/clubMedia';
import { useI18n } from '@/i18n';
import { ease, R, useTheme } from '@/theme';
import { Crest, Rimmed, withAlpha } from '@/ui';
import { CARD_ART_MASK } from './media';

/**
 * Text colours for whatever sits on a ClubArt: fixed light on the dark art (Night, and the petrol window in Pearl),
 * ink on Pearl's light tiles. `dot` is for the small separators of a facts line.
 */
export function useArtInk(window = false) {
  const { C, isLight } = useTheme();
  return !isLight || window ? { ink: C.onImage, ink2: C.onImage2, dot: 'rgba(255,255,255,0.4)' } : { ink: C.text, ink2: C.text2, dot: C.text4 };
}

/**
 * The crest a hero stands on: the real crest, nothing around it in Night (no halo: light lives on the edges). In
 * Pearl one fine gold ring sits behind it, the drawn line-work of the white look (UX_SIMPLIFY 4.4: one arc, 1 pt).
 */
export function HeroCrest({ id, size }: { id: string; size: number }) {
  const { C, isLight } = useTheme();
  const box = Math.round(size * 1.9);
  const off = (size - box) / 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {isLight ? (
        <Svg pointerEvents="none" width={box} height={box} style={{ position: 'absolute', left: off, top: off }}>
          <Circle cx={box / 2} cy={box / 2} r={box / 2 - 2} stroke={C.gold} strokeOpacity={0.16} strokeWidth={1} fill="none" />
          <Circle cx={box / 2} cy={box / 2} r={box / 2 - 16} stroke={C.lime} strokeOpacity={0.06} strokeWidth={1} fill="none" />
        </Svg>
      ) : null}
      <Crest id={id} size={size} />
    </View>
  );
}

export interface ClubArtProps {
  /** the club: its colour enters on the rim */
  id?: string;
  /** a colour for the rim instead of the club's (the Home hero uses the signal colour) */
  tint?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  /** a hero that bleeds off the top of the screen: square top corners, the edge light only on its bottom curve */
  hero?: boolean;
  /** no rim of its own (inside a Stage hero, which clips its own corners) */
  bare?: boolean;
  /** the one dark window of the screen: matte graphite in Night, petrol green with gold in Pearl, 1.5 pt rim */
  window?: boolean;
  /** @deprecated cards no longer glow (UX_SIMPLIFY L1); ignored */
  glow?: number;
  /** @deprecated ignored */
  art?: number;
}

/**
 * The picture behind a club: the ribbed pitch art, matte (UX_SIMPLIFY 2.3). The club's colour is no longer painted
 * across the card; it enters on the rim at the leading top corner (recipe 'club') and fades along the edge.
 *  - Night: near-black base, graphite ribs (#3A3A3F at 0.55 under the art mask), settled to near-black at the
 *    bottom so the words sit on black.
 *  - Pearl tiles: white, the ribs embossed in ink at 4 %, ink words. Pearl heroes: the light studio.
 *  - Pearl window: petrol green, the ribs catching gold at 0.16, a 1.5 pt rim and a soft petrol shadow.
 * The ribs come up once the mask has loaded (a plain layer that holds nothing, so it may fade).
 */
export function ClubArt({ id, tint: tintProp, children, style, radius = R.xl, hero, bare, window: win }: ClubArtProps) {
  const { C, isLight } = useTheme();
  const { isRTL } = useI18n();
  const tint = tintProp ?? (id ? clubTint(id) : C.lime);
  const kind: Fill = !isLight ? 'night' : win ? 'petrol' : hero || bare ? 'studio' : 'paper';
  const fill = <ArtFill kind={kind} isRTL={isRTL} hero={!!hero || !!bare} />;

  if (bare) {
    return <View style={[{ overflow: 'hidden' }, style]}>{fill}{children}</View>;
  }

  if (hero) {
    // the light runs along the bottom curve, entering in the club's colour at the leading corner
    const edge = isLight ? [withAlpha(tint, 0.55), 'rgba(184,147,90,0.20)', 'rgba(184,147,90,0.06)', 'rgba(184,147,90,0.14)'] : [withAlpha(tint, 0.7), 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.06)'];
    const corners = { borderBottomLeftRadius: radius, borderBottomRightRadius: radius };
    return (
      <LinearGradient
        colors={edge as unknown as readonly [string, string, ...string[]]}
        locations={[0, 0.3, 0.62, 1]}
        start={{ x: isRTL ? 1 : 0, y: 0.5 }}
        end={{ x: isRTL ? 0 : 1, y: 0.5 }}
        style={[corners, { paddingBottom: 1.5 }, style]}>
        <View style={[corners, { flex: 1, overflow: 'hidden' }]}>
          {fill}
          {children}
        </View>
      </LinearGradient>
    );
  }

  const lift: ViewStyle | null = !isLight
    ? null
    : win
      ? { shadowColor: 'rgba(20,44,38,1)', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 4 }
      : { shadowColor: C.shadow, shadowOpacity: 0.8, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 3 };
  return (
    <Rimmed recipe="club" tint={tint} radius={radius} width={win ? 1.5 : 1} style={[lift, style]}>
      {fill}
      {children}
    </Rimmed>
  );
}

type Fill = 'night' | 'paper' | 'studio' | 'petrol';

function ArtFill({ kind, isRTL, hero }: { kind: Fill; isRTL: boolean; hero: boolean }) {
  const { C } = useTheme();
  const lit = useSharedValue(0);
  const target = kind === 'night' ? 0.55 : kind === 'petrol' ? 0.16 : 1;
  const ribs = useAnimatedStyle(() => ({ opacity: lit.value * target }));
  const flip = { transform: [{ scaleX: isRTL ? 1 : -1 }] };
  const onLoad = () => {
    lit.value = withTiming(1, { duration: 700, easing: ease.out });
  };

  if (kind === 'paper' || kind === 'studio') {
    // light: the art is only an emboss, ink at 4 %
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LinearGradient colors={kind === 'paper' ? [C.panelTop, C.panelBot] : [C.studio, C.bg]} style={StyleSheet.absoluteFill} />
        {CARD_ART_MASK ? (
          <Animated.View style={[StyleSheet.absoluteFill, ribs]}>
            <Image source={CARD_ART_MASK} tintColor={C.ink} contentFit="cover" contentPosition="right" onLoad={onLoad} style={[StyleSheet.absoluteFill, flip, { opacity: 0.045 }]} />
          </Animated.View>
        ) : null}
      </View>
    );
  }

  // dark: a coloured layer shows through where the art is light (the ribs); the mask darkens the rest
  const base = kind === 'petrol' ? ['#0F544D', '#0A3B36'] : ['#0B0B0C', '#0B0B0C'];
  const under = kind === 'petrol' ? C.goldHi : '#3A3A3F';
  const cover = kind === 'petrol' ? '#0C4842' : '#000000';
  const settle = kind === 'petrol' ? '10,59,54' : '11,11,12';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={base as [string, string]} style={StyleSheet.absoluteFill} />
      {CARD_ART_MASK ? (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: under }, ribs]} />
          <Image source={CARD_ART_MASK} tintColor={kind === 'petrol' ? cover : undefined} contentFit="cover" contentPosition="right" onLoad={onLoad} style={[StyleSheet.absoluteFill, flip]} />
        </>
      ) : null}
      {/* part of the picture: it settles to near-black at the bottom (words) and, on a hero, at the top (status bar) */}
      <LinearGradient
        colors={hero ? [`rgba(${settle},0.45)`, `rgba(${settle},0)`, `rgba(${settle},0)`, `rgba(${settle},0.6)`] : [`rgba(${settle},0)`, `rgba(${settle},0)`, `rgba(${settle},0.92)`]}
        locations={hero ? [0, 0.3, 0.7, 1] : [0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
