import { type ReactNode, useEffect, useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';

import { useCardTilt } from '@/features/me/useCardTilt';
import { useI18n } from '@/i18n';
import { BackFace, FrontFace } from './Face';
import { FAMILY_INFO, METAL_INFO, metalFor } from './family';
import { CARD_RATIO } from './geometry';
import { materialOf } from './materials';
import { useSkiaReady } from './skiaReady';
import { SvgCard } from './skin/SvgCard';
import type { CardData, CardDrive, CardFamily, CardMetal, CardTilt, FamilyPick } from './types';

export interface HCardProps {
  data: CardData;
  family: CardFamily;
  /** Level only; default: from the Score band */
  metal?: CardMetal;
  /** points; the card is width x width * 1.42 (legible from 150 to 340) */
  width: number;
  side?: 'front' | 'back';
  /** the family's idle animation (default true). Off for lists and thumbnails. */
  animated?: boolean;
  /** true = follows the phone's tilt (gravity sensor); or pass your own shared values (-1..1) */
  tilt?: boolean | CardTilt;
  /** reveal moments: Score count-up, upgrade spin, picture and stats landing (see useCardDrive) */
  drive?: CardDrive;
  /** what the card was before the upgrade spin (shown until drive.upgrade passes edge-on) */
  upgradeFrom?: FamilyPick;
  /** called when the upgrade spin lands (drive.upgrade reaches 1), with the burst */
  onUpgradeLand?: () => void;
  /** content for the back, over the medallion (e.g. the scout QR code) */
  back?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Room the drawn card needs around its box, in card units (shadow, the elite cage, the landing burst). */
function bleedFor(family: CardFamily, driven: boolean): number {
  if (driven) return 22;
  return family === 'elite' ? 13 : 7;
}

/**
 * HAREEF's collectible player card, in five families (see family.ts and docs/DIRECTION_1219.md section 3).
 * Its box is `width` x `width * 1.42`; light, the cage and the burst may draw a little outside it.
 */
export function HCard(props: HCardProps) {
  if (props.tilt === true) return <SensorCard {...props} />;
  return <CardInner {...props} tiltValues={typeof props.tilt === 'object' ? props.tilt : undefined} />;
}

function SensorCard(props: HCardProps) {
  const t = useCardTilt(1);
  return <CardInner {...props} tiltValues={t} />;
}

function CardInner({ data, family, metal, width, side = 'front', animated = true, drive, upgradeFrom, onUpgradeLand, back, style, testID, tiltValues }: HCardProps & { tiltValues?: CardTilt }) {
  const { isRTL, lang } = useI18n();
  const skia = useSkiaReady();
  const h = width * CARD_RATIO;

  const zero = useSharedValue(0);
  const one = useSharedValue(1);
  const tx = tiltValues?.x ?? zero;
  const ty = tiltValues?.y ?? zero;
  const artIn = drive?.art ?? one;
  const statsIn = drive?.stats ?? one;
  const up = drive?.upgrade;
  const scoreSV = drive?.score;

  // one clock per card, running only while it animates
  const clock = useSharedValue(0);
  const frame = useFrameCallback((f) => {
    clock.value = f.timeSinceFirstFrame;
  }, false);
  useEffect(() => {
    frame.setActive(animated);
    return () => frame.setActive(false);
  }, [animated, frame]);

  // the upgrade spin: 0 = the old family, 1 = its back while turned away, 2 = landed as its own family
  const [phase, setPhase] = useState(up ? 0 : 2);
  const burst = useSharedValue(0);
  useAnimatedReaction(
    () => (up ? (up.value < 0.25 ? 0 : up.value < 0.75 ? 1 : 2) : 2),
    (p, prev) => {
      if (p !== prev) runOnJS(setPhase)(p);
    },
  );
  const land = () => onUpgradeLand?.();
  useAnimatedReaction(
    () => (up ? up.value : 0),
    (v, prev) => {
      if (prev != null && prev < 0.999 && v >= 0.999) {
        burst.value = 0;
        burst.value = withTiming(1, { duration: 1400 });
        runOnJS(land)();
      }
    },
    [onUpgradeLand],
  );

  // the Score text follows drive.score point by point
  const [shown, setShown] = useState(data.score);
  useAnimatedReaction(
    () => (scoreSV ? Math.round(scoreSV.value) : -1),
    (n, prev) => {
      if (n >= 0 && n !== prev) runOnJS(setShown)(n);
    },
  );
  const score = scoreSV ? shown : data.score;

  const ownMetal = metal ?? metalFor(data.score);
  const fam = phase === 0 && upgradeFrom ? upgradeFrom.family : family;
  const met = phase === 0 && upgradeFrom ? (upgradeFrom.metal ?? metalFor(data.score)) : ownMetal;
  const face = phase === 1 ? (side === 'front' ? 'back' : 'front') : side;
  const m = materialOf(fam, met);
  const bleed = bleedFor(fam, !!up);
  const info = FAMILY_INFO[fam];

  const spinStyle = useAnimatedStyle(() => {
    const u = up ? up.value : 0;
    return {
      transform: [
        { perspective: 1100 },
        { rotateY: `${u * 360 + tx.value * 12}deg` },
        { rotateX: `${-ty.value * 9}deg` },
        { scale: 1 + Math.sin(u * Math.PI) * 0.06 },
      ],
    };
  });

  const SkiaCard = skia === 'ready' ? (require('./skin/SkiaCard') as typeof import('./skin/SkiaCard')).SkiaCard : null;
  const skinProps = { w: width, family: fam, metal: met, side: face, rtl: isRTL, art: data.art, artFit: data.artFit ?? 'figure', artBottom: data.artBottom, bleed } as const;

  return (
    <Animated.View testID={testID} style={[{ width, height: h }, style, spinStyle]}>
      <View style={[{ width, height: h }, phase === 1 ? { transform: [{ scaleX: -1 }] } : null]}>
        {SkiaCard ? (
          <SkiaCard {...skinProps} live={animated || !!up} clock={clock} tiltX={tx} tiltY={ty} artIn={artIn} burst={burst} />
        ) : (
          <SvgCard {...skinProps} />
        )}
        {face === 'front' ? (
          <FrontFace w={width} data={data} m={m} rtl={isRTL} score={score} artIn={artIn} statsIn={statsIn} />
        ) : (
          <BackFace
            w={width}
            m={m}
            title={fam === 'elite' && lang === 'ar' ? 'النخبة' : info.name[lang]}
            second={lang === 'ar' ? (fam === 'level' ? `${info.latin} · ${met.toUpperCase()}` : info.latin) : fam === 'level' ? `${info.name.ar} · ${METAL_INFO[met].name.ar}` : info.name.ar}
            secondLatin={lang === 'ar'}
            name={`${data.name}  ·  ${data.governorate}`}
            slot={back}
          />
        )}
      </View>
    </Animated.View>
  );
}
