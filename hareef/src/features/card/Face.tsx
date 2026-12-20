import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { F } from '@/theme';
import { Txt } from '@/ui';
import { SIG_AR, SIG_LATIN, useSignatureFonts } from './fonts';
import { CARD_RATIO } from './geometry';
import type { Material } from './materials';
import type { CardData } from './types';

const WORDMARK = require('@/assets/brand/wordmark_ar_white.png');
const WORDMARK_RATIO = 2.203;
const ARABIC = /[\u0600-\u06FF]/;

/** An Arabic or Latin name, sized to fit 84% of the card on one line. */
function nameSize(name: string, u: number) {
  const per = ARABIC.test(name) ? 0.5 : 0.58;
  return Math.max(4.6 * u, Math.min(8.6 * u, (84 * u) / Math.max(1, name.length * per)));
}

interface FaceProps {
  w: number;
  data: CardData;
  m: Material;
  rtl: boolean;
  score: number;
  artIn: SharedValue<number>;
  statsIn: SharedValue<number>;
}

/**
 * The words on the front, v2 (positions measured on the founder's reference, studio/ref/round_b/fc_cards.png; units
 * are 1/100 of the card's width): the rating and the position in the leading top corner, the other positions as
 * chips down the trailing edge, the name at 97 (signed in a script on the special families), six stats in one row,
 * then the flag, the governorate and the club crest.
 */
export function FrontFace({ w, data, m, rtl, score, artIn, statsIn }: FaceProps) {
  const u = w / 100;
  const h = w * CARD_RATIO;
  const lead = (n: number) => (rtl ? { right: n } : { left: n });
  const trail = (n: number) => (rtl ? { left: n } : { right: n });
  const fonts = useSignatureFonts();
  const signed = !!m.signature && fonts;
  const arabicName = ARABIC.test(data.name);
  const name = nameSize(data.name, u);
  const artStyle = useAnimatedStyle(() => ({ opacity: artIn.value, transform: [{ translateY: (1 - artIn.value) * 3 * u }] }));
  const statsStyle = useAnimatedStyle(() => ({ opacity: statsIn.value }));
  const chips = (data.positions ?? []).filter((c) => c && c !== data.position.code).slice(0, 3);
  const showLabel = ARABIC.test(data.position.label);
  const sig = arabicName ? Math.min(12.5 * u, (150 * u) / Math.max(4, data.name.length)) : Math.min(13 * u, (190 * u) / Math.max(4, data.name.length));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      {/* the rating and the position */}
      <View style={[{ position: 'absolute', top: 11 * u, width: 30 * u, alignItems: 'center' }, lead(3.5 * u)]}>
        <Txt v="numXL" align="center" style={{ fontFamily: F.bold, fontSize: 19.5 * u, lineHeight: 22 * u, letterSpacing: -0.6 * u, color: m.ink.score }}>
          {String(score)}
        </Txt>
        <Txt v="track" align="center" style={{ fontFamily: F.semibold, fontSize: 8.4 * u, lineHeight: 10 * u, letterSpacing: 0.15 * u, color: m.ink.pos, marginTop: -1.2 * u }}>
          {data.position.code}
        </Txt>
        {showLabel ? (
          <Txt v="cap" align="center" numberOfLines={1} style={{ fontFamily: F.medium, fontSize: Math.max(5.5, 3.3 * u), lineHeight: Math.max(8, 4.8 * u), color: m.ink.label, maxWidth: 30 * u, marginTop: 0.2 * u }}>
            {data.position.label}
          </Txt>
        ) : null}
      </View>

      {/* the other positions he plays, as chips down the trailing edge */}
      {chips.length ? (
        <View style={[{ position: 'absolute', top: 22 * u, gap: 2.2 * u, alignItems: 'center' }, trail(-1.4 * u)]}>
          {chips.map((c) => (
            <View
              key={c}
              style={{ width: 14 * u, height: 14 * u, borderRadius: 7 * u, backgroundColor: m.chip.fill, borderWidth: Math.max(1, 0.9 * u), borderColor: m.chip.ring, alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="track" align="center" style={{ fontFamily: F.bold, fontSize: 4.7 * u, lineHeight: 6 * u, letterSpacing: 0, color: m.chip.text }}>
                {c}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}

      {/* the name: signed on the special families */}
      <Animated.View style={[{ position: 'absolute', left: 5 * u, right: 5 * u, top: signed ? 85 * u : 97.6 * u - name * 0.82 }, artStyle]}>
        {signed ? (
          <Txt
            align="center"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            style={{
              fontFamily: arabicName ? SIG_AR : SIG_LATIN,
              fontSize: sig,
              lineHeight: sig * (arabicName ? 1.7 : 1.45),
              color: m.signature,
              transform: [{ rotate: '-4deg' }],
              textShadowColor: m.light ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.45)',
              textShadowRadius: 1.2 * u,
              textShadowOffset: { width: 0, height: 0.3 * u },
            }}>
            {data.name}
          </Txt>
        ) : (
          <Txt align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.bold, fontSize: name, lineHeight: name * 1.5, color: m.ink.name }}>
            {data.name}
          </Txt>
        )}
      </Animated.View>

      {/* six stats in one row: the label over the value */}
      <Animated.View style={[{ position: 'absolute', left: 6 * u, right: 6 * u, top: 103.4 * u, flexDirection: 'row' }, statsStyle]}>
        {data.stats.slice(0, 6).map((s, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <Txt v="cap" align="center" numberOfLines={1} style={{ fontFamily: F.semibold, fontSize: Math.max(5.5, 3.8 * u), lineHeight: Math.max(8, 5.4 * u), color: m.ink.label }}>
              {s.label}
            </Txt>
            <Txt v="numS" align="center" style={{ fontFamily: F.bold, fontSize: Math.max(9, 7.9 * u), lineHeight: Math.max(12, 9.4 * u), color: m.ink.value, marginTop: -0.6 * u }}>
              {String(s.value)}
            </Txt>
          </View>
        ))}
      </Animated.View>

      {/* where he plays from: the flag, his governorate, his club */}
      <View style={{ position: 'absolute', left: 8 * u, right: 8 * u, top: 123.5 * u, height: 10 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2.6 * u }}>
        <Flag u={u} />
        {data.governorate ? (
          <Txt v="cap" numberOfLines={1} style={{ fontFamily: F.semibold, fontSize: Math.max(5.5, 3.7 * u), lineHeight: Math.max(8, 5.4 * u), color: m.ink.label, flexShrink: 1 }}>
            {data.governorate}
          </Txt>
        ) : null}
        {data.crest ? <Image source={data.crest} contentFit="contain" style={{ width: 8.4 * u, height: 8.4 * u }} /> : null}
      </View>
    </View>
  );
}

/** Egypt's flag, small (red, white with the gold eagle as a dot, black). */
function Flag({ u }: { u: number }) {
  const fw = 9.6 * u;
  const fh = 6.4 * u;
  return (
    <View style={{ width: fw, height: fh, borderRadius: 0.7 * u, overflow: 'hidden', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.18)' }}>
      <View style={{ flex: 1, backgroundColor: '#CE1126' }} />
      <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 1.5 * u, height: 1.5 * u, borderRadius: 0.75 * u, backgroundColor: '#C09300' }} />
      </View>
      <View style={{ flex: 1, backgroundColor: '#000000' }} />
    </View>
  );
}

/**
 * The words on the back: the wordmark, the family's name, his name. `slot` (e.g. the scout QR code) sits over the
 * medallion.
 */
export function BackFace({ w, m, title, second, secondLatin, name, slot }: { w: number; m: Material; title: string; second: string; secondLatin: boolean; name: string; slot?: ReactNode }) {
  const u = w / 100;
  const h = w * CARD_RATIO;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      {slot ? <View style={{ position: 'absolute', left: 0, right: 0, top: 22 * u, height: 72 * u, alignItems: 'center', justifyContent: 'center' }}>{slot}</View> : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 6 * u, right: 6 * u, top: 96 * u, alignItems: 'center' }}>
        <Image source={WORDMARK} contentFit="contain" tintColor={m.light ? m.ink.name : undefined} style={{ height: 8.4 * u, width: 8.4 * u * WORDMARK_RATIO }} />
        <Txt align="center" numberOfLines={1} style={{ fontFamily: F.semibold, fontSize: Math.max(8, 4.6 * u), lineHeight: Math.max(13, 7 * u), color: m.ink.pos, marginTop: 2.6 * u }}>
          {title}
        </Txt>
        {secondLatin ? (
          <Txt v="track" align="center" numberOfLines={1} style={{ fontSize: Math.max(6, 2.7 * u), lineHeight: Math.max(9, 4.4 * u), letterSpacing: 0.75 * u, color: m.ink.label }}>
            {second}
          </Txt>
        ) : (
          <Txt v="cap" align="center" numberOfLines={1} style={{ fontFamily: F.regular, fontSize: Math.max(6, 3 * u), lineHeight: Math.max(9, 4.8 * u), color: m.ink.label }}>
            {second}
          </Txt>
        )}
        <Txt v="cap" align="center" numberOfLines={1} style={{ fontFamily: F.medium, fontSize: Math.max(6, 3 * u), lineHeight: Math.max(9, 5 * u), color: m.ink.quiet, marginTop: 1.6 * u }}>
          {name}
        </Txt>
      </View>
    </View>
  );
}
