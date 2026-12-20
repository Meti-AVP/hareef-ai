import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { runOnJS, type SharedValue, useAnimatedReaction } from 'react-native-reanimated';

import { F } from '@/theme';
import { Txt } from '@/ui';

/**
 * What the stage's two tall LED screens show (drawn by the app, laid onto the screens in the film):
 * the left one his Score (it counts with the card) and position, the right one his club and governorate.
 * Light on black, like a lit panel: the content glows a little in the look's signal colour.
 */
export type ScreenContent =
  | { kind: 'score'; score: SharedValue<number>; code: string; name: string }
  | { kind: 'club'; name: string; crest?: ImageSource | number; gov: string };

export function ScreenFace({ content, width, height, accent }: { content: ScreenContent; width: number; height: number; accent: string }) {
  const glow = { textShadowColor: accent, textShadowRadius: width * 0.08, textShadowOffset: { width: 0, height: 0 } };
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <LinearGradient colors={['rgba(0,0,0,0)', withAlpha(accent, 0.16)]} style={StyleSheet.absoluteFill} />
      {content.kind === 'score' ? (
        <>
          <Score sv={content.score} size={width * 0.5} glow={glow} />
          <View style={{ width: width * 0.36, height: 2, backgroundColor: accent, marginVertical: height * 0.03, borderRadius: 1 }} />
          <Txt v="numL" align="center" color="#FFFFFF" style={[{ fontFamily: F.semibold, fontSize: width * 0.3, lineHeight: width * 0.36 }, glow]}>
            {content.code}
          </Txt>
          <Txt v="cap" align="center" color="rgba(255,255,255,0.75)" numberOfLines={1} style={{ fontSize: width * 0.12, lineHeight: width * 0.17, marginTop: 2 }}>
            {content.name}
          </Txt>
        </>
      ) : (
        <>
          {content.crest ? (
            <Image source={content.crest} contentFit="contain" style={{ width: width * 0.66, height: width * 0.66 }} />
          ) : (
            <View style={{ width: width * 0.62, height: width * 0.7, borderRadius: width * 0.12, borderWidth: 2, borderColor: accent, alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="numL" color="#FFFFFF" style={[{ fontFamily: F.semibold, fontSize: width * 0.32, lineHeight: width * 0.4 }, glow]}>
                {initialOf(content.name)}
              </Txt>
            </View>
          )}
          <Txt v="label" align="center" color="#FFFFFF" numberOfLines={2} style={[{ fontSize: width * 0.13, lineHeight: width * 0.18, marginTop: height * 0.04, paddingHorizontal: 4 }, glow]}>
            {content.name}
          </Txt>
          <View style={{ width: width * 0.3, height: 1.5, backgroundColor: accent, marginVertical: height * 0.025, borderRadius: 1 }} />
          <Txt v="cap" align="center" color="rgba(255,255,255,0.78)" numberOfLines={1} style={{ fontSize: width * 0.12, lineHeight: width * 0.17 }}>
            {content.gov}
          </Txt>
        </>
      )}
    </View>
  );
}

function Score({ sv, size, glow }: { sv: SharedValue<number>; size: number; glow: object }) {
  const [n, setN] = useState(Math.round(sv.value));
  useAnimatedReaction(
    () => Math.round(sv.value),
    (v, prev) => {
      if (v !== prev) runOnJS(setN)(v);
    },
  );
  return (
    <Txt v="numXL" align="center" color="#FFFFFF" style={[{ fontFamily: F.light, fontSize: size, lineHeight: size * 1.15 }, glow]}>
      {String(n)}
    </Txt>
  );
}

function initialOf(name: string) {
  return name.replace(/^(نادي|مركز شباب|أكاديمية)\s+/, '').trim().slice(0, 1);
}

function withAlpha(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
