import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import { ease, makeStyles, useTheme } from '@/theme';
import { Glass, Press, Row, Txt, withAlpha } from '@/ui';
import type { FootStats } from '@/types';
import { type Art, BOOTS_CHALK, FEET_PAIR } from './art';
import { CountTxt, Dot } from './bits';

export type Side = 'left' | 'right';
export const strongerFoot = (f: FootStats): Side => (f.rightPct >= f.leftPct ? 'right' : 'left');

/* Feet are physical: the left foot is always drawn on the left, in Arabic too. Rows here are locked to LTR. */
const LTR = { direction: 'ltr' as const };

/** The preview on the Me tab: two thin numbers and one split line. */
export function FeetLine({ foot, delay = 0, center, room = 0 }: { foot: FootStats; delay?: number; /** a render standing between the two numbers (the boot to spin, the figure with one leg lit) */ center?: ReactNode; /** height kept for it */ room?: number }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const strong = strongerFoot(foot);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 1000, easing: ease.out }));
  }, [t, delay]);
  const l = useAnimatedStyle(() => ({ flex: 50 + (foot.leftPct - 50) * t.value }));
  const r = useAnimatedStyle(() => ({ flex: 50 + (foot.rightPct - 50) * t.value }));
  return (
    <View style={LTR}>
      <Row justify="space-between" align="flex-end" style={{ minHeight: room }}>
        {center ? (
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            {center}
          </View>
        ) : null}
        <View>
          <Txt v="sub" color={strong === 'left' ? C.text : C.text3} style={{ textAlign: 'left' }}>
            {tx('الشمال', 'Left')}
          </Txt>
          <Row gap={3} align="baseline">
            <CountTxt v="numL" value={foot.leftPct} delay={delay} color={strong === 'left' ? C.text : C.text3} />
            <Txt v="cap" color={C.text3}>
              %
            </Txt>
          </Row>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt v="sub" color={strong === 'right' ? C.text : C.text3} style={{ textAlign: 'right' }}>
            {tx('اليمين', 'Right')}
          </Txt>
          <Row gap={3} align="baseline">
            <CountTxt v="numL" value={foot.rightPct} delay={delay} color={strong === 'right' ? C.text : C.text3} />
            <Txt v="cap" color={C.text3}>
              %
            </Txt>
          </Row>
        </View>
      </Row>
      <View style={{ flexDirection: 'row', gap: 5, height: 6, marginTop: 8 }}>
        <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: strong === 'left' ? C.lime : C.text4 }, l]} />
        <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: strong === 'right' ? C.lime : C.text4 }, r]} />
      </View>
    </View>
  );
}

const CAP_W = 76;
const CAP_H = 168;

/** One tall capsule of clear glass that fills with lime to the share of touches this foot takes (the fallback gauge). */
function Capsule({ pct, on, delay }: { pct: number; on: boolean; delay: number }) {
  const { C } = useTheme();
  const styles = useStyles();
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = withDelay(delay, withTiming(pct / 100, { duration: 1300, easing: ease.out }));
  }, [h, pct, delay]);
  const fill = useAnimatedStyle(() => ({ height: Math.max(2, h.value * (CAP_H - 2)) }));
  return (
    <Glass clear radius={CAP_W / 2} style={styles.capsule}>
      <Animated.View style={[styles.fill, fill]}>
        <LinearGradient colors={on ? [withAlpha(C.lime, 0.62), withAlpha(C.lime, 0.3), withAlpha(C.lime, 0.16)] : [withAlpha(C.lime, 0.3), withAlpha(C.lime, 0.14), withAlpha(C.lime, 0.07)]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
        <View style={[styles.surface, { backgroundColor: on ? C.lime : withAlpha(C.lime, 0.6) }]} />
      </Animated.View>
      {/* the glass of the capsule catching light down one side */}
      <LinearGradient pointerEvents="none" colors={[C.lineStrong, withAlpha(C.bg, 0)]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: CAP_W * 0.42 }} />
      {/* measuring marks */}
      {[0.25, 0.5, 0.75].map((m) => (
        <View key={m} pointerEvents="none" style={[styles.mark, { bottom: m * CAP_H - 1, width: m === 0.5 ? 14 : 8 }]} />
      ))}
    </Glass>
  );
}

/** The number, the name and the touches of one foot, set under its boot. */
function FootFigures({ foot, side, on, play, delay }: { foot: FootStats; side: Side; on: boolean; play: boolean; delay: number }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const pct = play ? (side === 'left' ? foot.leftPct : foot.rightPct) : 0;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2 }}>
        <CountTxt v="numL" value={pct} delay={delay + 150} duration={1300} color={on ? C.text : C.text3} />
        <Txt v="cap" color={C.text3}>
          %
        </Txt>
      </View>
      <Txt v="label" align="center" color={on ? C.text : C.text3} style={{ marginTop: -4 }}>
        {side === 'left' ? tx('الشمال', 'Left') : tx('اليمين', 'Right')}
      </Txt>
      <Txt v="sub" align="center" color={C.text3}>
        {tx(`${foot.touches[side]} لمسة`, `${foot.touches[side]} touches`)}
      </Txt>
    </View>
  );
}

/** Final K1: one half of the lit render, clipped from the sole upward to this foot's share. */
function LitHalf({ lit, width, height, half, share, sole, top, on, delay }: { lit: Art; width: number; height: number; half: 'left' | 'right'; share: number; sole: number; top: number; on: boolean; delay: number }) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = withDelay(delay, withTiming(share, { duration: 1300, easing: ease.out }));
  }, [h, share, delay]);
  const below = (1 - sole) * height;
  const span = (sole - top) * height;
  const win = useAnimatedStyle(() => ({ height: h.value * span }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: half === 'left' ? 0 : width / 2, width: width / 2, bottom: below, overflow: 'hidden' }, win]}>
      <Image source={lit.src} contentFit="contain" style={{ position: 'absolute', left: half === 'left' ? 0 : -width / 2, bottom: -below, width, height, opacity: on ? 1 : 0.72 }} />
    </Animated.View>
  );
}

/**
 * Right foot versus left foot, in one picture. Left is on the left, as the player sees his own feet in a mirror.
 * The boots are the gauges (FEET_PAIR): the lit render rises inside each boot to its share of touches.
 * Fallback (FEET_PAIR null): the white pair on a light card with a capsule under each boot.
 * Tapping a foot names it; the numbers sit under the boots, outside the picture.
 */
export function FeetHero({ foot, selected, onSelect, width, delay = 0, play = true }: { foot: FootStats; /** null = neither yet (the moment before the stronger foot is named) */ selected: Side | null; onSelect: (s: Side) => void; /** inner width of the panel */ width: number; delay?: number; /** false holds everything empty (until it scrolls into view) */ play?: boolean }) {
  const { C } = useTheme();
  const pair = FEET_PAIR;
  const share = (s: Side) => (play ? (s === 'left' ? foot.leftPct : foot.rightPct) / 100 : 0);
  /** a facing-view pair is flipped to the mirror view; which half of the picture a foot is in, before that flip */
  const flip = !!pair && !pair.mirror;
  const halfOf = (s: Side): 'left' | 'right' => (flip ? (s === 'left' ? 'right' : 'left') : s);
  /** the numbers of each foot, each set centred under its boot (col = the width of one column, both hug the edges) */
  const figures = (col?: number) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
      <View style={col ? { width: col } : { flex: 1 }}>
        <FootFigures foot={foot} side="left" on={selected === 'left'} play={play} delay={delay} />
      </View>
      <View style={col ? { width: col } : { flex: 1 }}>
        <FootFigures foot={foot} side="right" on={selected === 'right'} play={play} delay={delay + 120} />
      </View>
    </View>
  );

  if (pair) {
    const w = Math.min(width, 340);
    const h = w / pair.base.ratio;
    /** the boots stand nearer the edges than the quarter lines: a column twice as wide as a boot's distance from its edge is centred under it */
    const col = 2 * w * Math.min(pair.leftX, 1 - pair.rightX);
    return (
      <View style={[LTR, { width: w, alignSelf: 'center' }]}>
        <View style={[{ width: w, height: h }, flip ? { transform: [{ scaleX: -1 }] } : null]}>
          <Image source={pair.base.src} contentFit="contain" style={StyleSheet.absoluteFill} />
          {(['left', 'right'] as Side[]).map((s, i) => (
            <LitHalf key={s} lit={pair.lit} width={w} height={h} half={halfOf(s)} share={share(s)} sole={pair.sole} top={pair.top} on={selected === s || selected == null} delay={delay + i * 120} />
          ))}
          {(['left', 'right'] as Side[]).map((s) => (
            <Press key={s} testID={`foot-${s}`} feedback="light" scale={1} onPress={() => onSelect(s)} style={{ position: 'absolute', top: 0, bottom: 0, width: w / 2, left: halfOf(s) === 'left' ? 0 : w / 2 }} />
          ))}
        </View>
        {figures(col)}
      </View>
    );
  }

  // fallback: the chalk pair, drawn so each boot stands over the middle of its own column
  const c = BOOTS_CHALK;
  const studio = C.studio;
  const img = (width * 0.5) / (c.rightX - c.leftX);
  const cardH = Math.round(img * 0.52);
  const left = width / 2 - ((c.leftX + c.rightX) / 2) * img;
  return (
    <View style={LTR}>
      <View pointerEvents="none" style={{ height: cardH, borderRadius: 28, overflow: 'hidden', backgroundColor: studio }}>
        <Image source={c.art.src} contentFit="cover" style={{ position: 'absolute', left, top: cardH / 2 - c.midY * img, width: img, height: img }} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 14 }}>
        {(['left', 'right'] as Side[]).map((s, i) => (
          <View key={s} style={{ flex: 1, alignItems: 'center' }}>
            <Press testID={`foot-${s}`} onPress={() => onSelect(s)} scale={0.97} feedback="light">
              <Capsule pct={share(s) * 100} on={selected === s} delay={delay + i * 120} />
            </Press>
          </View>
        ))}
      </View>
      {figures()}
    </View>
  );
}

function Bar({ value, max, on, from, delay }: { value: number; max: number; on: boolean; from: 'left' | 'right'; delay: number }) {
  const { C } = useTheme();
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withDelay(delay, withTiming(max ? value / max : 0, { duration: 900, easing: ease.out }));
  }, [w, value, max, delay]);
  const a = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: C.line, flexDirection: 'row', justifyContent: from === 'right' ? 'flex-end' : 'flex-start' }}>
      <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: on ? C.lime : C.text3 }, a]} />
    </View>
  );
}

/** The comparison (paid tier): each number for the left foot against the right, mirrored around the label. */
export function FootCompare({ foot, masked, delay = 0 }: { foot: FootStats; /** ghost version shown behind the locked state */ masked?: boolean; delay?: number }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const rows: { key: string; label: string; l: number; r: number }[] = [
    { key: 'touches', label: tx('لمسات', 'Touches'), l: foot.touches.left, r: foot.touches.right },
    { key: 'passes', label: tx('تمريرات', 'Passes'), l: foot.passes.left, r: foot.passes.right },
    { key: 'shots', label: tx('تسديدات', 'Shots'), l: foot.shots.left, r: foot.shots.right },
    { key: 'quality', label: tx('الدقة من 100', 'Accuracy /100'), l: foot.quality.left, r: foot.quality.right },
  ];
  return (
    <View style={[LTR, { gap: 12 }]}>
      {rows.map((x, i) => {
        const max = Math.max(x.l, x.r, 1);
        return (
          <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt v="numS" color={x.l >= x.r ? C.text : C.text2} style={{ width: 44, textAlign: 'left' }}>
              {masked ? '··' : x.l}
            </Txt>
            <Bar value={masked ? max * (0.35 + 0.1 * i) : x.l} max={max} on={!masked && x.l >= x.r} from="right" delay={delay + i * 70} />
            <Txt v="cap" color={C.text2} align="center" numberOfLines={1} style={{ width: 88, textAlign: 'center' }}>
              {x.label}
            </Txt>
            <Bar value={masked ? max * (0.7 - 0.08 * i) : x.r} max={max} on={!masked && x.r > x.l} from="left" delay={delay + i * 70} />
            <Txt v="numS" color={x.r > x.l ? C.text : C.text2} style={{ width: 44, textAlign: 'right' }}>
              {masked ? '··' : x.r}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

/** Weak-foot grade as five of the brand's dots. */
export function WeakFoot({ foot }: { foot: FootStats }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const weak: Side = strongerFoot(foot) === 'right' ? 'left' : 'right';
  return (
    <Row justify="space-between">
      <Txt v="sub" color={C.text2}>
        {weak === 'left' ? tx('الرجل الضعيفة (الشمال)', 'Weak foot (left)') : tx('الرجل الضعيفة (اليمين)', 'Weak foot (right)')}
      </Txt>
      <Row gap={6}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Dot key={i} on={i <= foot.weakFoot} />
        ))}
        <Txt v="sub" color={C.text2} style={{ marginHorizontal: 4 }}>
          {foot.weakFoot}/5
        </Txt>
      </Row>
    </Row>
  );
}

const useStyles = makeStyles((C) => ({
  capsule: { width: CAP_W, height: CAP_H, justifyContent: 'flex-end' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  surface: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
  mark: { position: 'absolute', alignSelf: 'center', height: 1.5, borderRadius: 1, backgroundColor: C.lineStrong },
}));
