import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useAnimatedReaction, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CLUB_LOGO } from '@/data/clubMedia';
import { GOV_BY_ID, POSITION_BY_ID } from '@/data/geo';
import { CARD_RATIO, type CardData, type CardFamily, type CardMetal, FAMILY_INFO, HCard, METAL_INFO, metalFor, useCardDrive } from '@/features/card';
import { FIGURE_STAND } from '@/features/me/art';
import { usePhotoArt } from '@/features/photo/store';
import { useI18n } from '@/i18n';
import { CARD_STATS } from '@/logic/me/derive';
import { haptic, PAD, PEARL, spring, useTheme } from '@/theme';
import { Chip, GlassCircle, HScroll, LimeButton, Row, Screen, TopBar, Txt } from '@/ui';
import type { L10n, PositionId } from '@/types';

/**
 * Review gallery for the card families (not linked from the app).
 *   /cards                         one card at a time: pick the family, flip it, play the reveal
 *   /cards?v=elite&w=340&side=back one card alone (screenshots); &play=1 holds the reveal's first frame, then
 *                                  eval:window.__cardPlay() plays it (window.__cardDrive is the drive)
 *   /cards?sheet=1&w=150           every family, front and back, still (contact sheets; use a wide window)
 *   &bg=pearl                      on the Pearl stage
 *   /cards?photos=1&w=170          every family with test cut-outs (web preview: the screenshot tool injects
 *                                  window.__hareefTestPhotos = [{ uri, bottom }]; otherwise his own card photo);
 *                                  &v=elite,gold keeps only those variants
 */
const FIG = {
  stand: FIGURE_STAND.src,
  dribble: require('@/assets/render/player/figure_dribble_dark.webp') as number,
  strike: require('@/assets/render/player/figure_strike_r_dark.webp') as number,
  celebrate: require('@/assets/render/player/figure_celebrate_dark.webp') as number,
  tackle: require('@/assets/render/player/figure_tackle_dark.webp') as number,
};

interface Variant {
  key: string;
  family: CardFamily;
  metal?: CardMetal;
  score: number;
  pos: PositionId;
  gov: string;
  club: string;
  art: number;
  name: L10n;
  stats: number[];
  /** other positions (chips) */
  more?: PositionId[];
}
const VARIANTS: Variant[] = [
  { key: 'copper', family: 'level', metal: 'copper', score: 44, pos: 'RB', more: ['RCB'], gov: 'sohag', club: 'tanta', art: FIG.tackle, name: { ar: 'كريم سامي', en: 'Karim Samy' }, stats: [52, 38, 31, 44, 49, 47] },
  { key: 'silver', family: 'level', metal: 'silver', score: 58, pos: 'LCM', more: ['RCM', 'DM'], gov: 'minya', club: 'mokawloon', art: FIG.dribble, name: { ar: 'مازن حسن', en: 'Mazen Hassan' }, stats: [61, 63, 48, 66, 47, 55] },
  { key: 'gold', family: 'level', metal: 'gold', score: 71, pos: 'LW', more: ['RW', 'ST'], gov: 'assiut', club: 'zed', art: FIG.stand, name: { ar: 'يوسف عادل', en: 'Youssef Adel' }, stats: [84, 77, 66, 70, 41, 63] },
  { key: 'rising', family: 'rising', score: 66, pos: 'LW', more: ['RW'], gov: 'assiut', club: 'zed', art: FIG.celebrate, name: { ar: 'يوسف عادل', en: 'Youssef Adel' }, stats: [82, 75, 63, 68, 40, 61] },
  { key: 'match', family: 'match', score: 74, pos: 'ST', more: ['LW'], gov: 'alexandria', club: 'smouha', art: FIG.strike, name: { ar: 'علي الشناوي', en: 'Ali El Shenawy' }, stats: [79, 72, 81, 64, 38, 70] },
  { key: 'scout', family: 'scout', score: 77, pos: 'RW', more: ['LW', 'ST'], gov: 'port_said', club: 'masry', art: FIG.dribble, name: { ar: 'أدهم فتحي', en: 'Adham Fathy' }, stats: [88, 83, 71, 69, 35, 60] },
  { key: 'elite', family: 'elite', score: 88, pos: 'DM', more: ['LCM', 'RCM'], gov: 'cairo', club: 'ahly', art: FIG.stand, name: { ar: 'عمر عبد الرحمن', en: 'Omar Abdelrahman' }, stats: [76, 82, 74, 89, 87, 84] },
];

function useCardData(v: Variant): CardData {
  const { L, lang } = useI18n();
  return useMemo(
    () => ({
      score: v.score,
      position: { code: v.pos, label: L(POSITION_BY_ID[v.pos].name) },
      positions: v.more,
      name: L(v.name),
      stats: CARD_STATS.map((s, i) => ({ label: lang === 'ar' ? s.label.ar : s.label.en, value: v.stats[i] })),
      crest: CLUB_LOGO[v.club],
      governorate: L(GOV_BY_ID[v.gov].name),
      art: v.art,
    }),
    [v, L, lang],
  );
}

export default function CardsGallery() {
  const q = useLocalSearchParams<{ v?: string; w?: string; side?: string; sheet?: string; bg?: string; play?: string; live?: string; photos?: string }>();
  const bg = q.bg === 'pearl' ? PEARL.bg : undefined;
  if (q.photos) return <PhotoSheet w={Number(q.w) || 170} bg={bg} only={q.v ? q.v.split(',') : undefined} />;
  if (q.sheet) return <Sheet w={Number(q.w) || 150} bg={bg} live={!!q.live} />;
  if (q.v) {
    const v = VARIANTS.find((x) => x.key === q.v) ?? VARIANTS[2];
    return <Solo v={v} w={Number(q.w) || 300} side={q.side === 'back' ? 'back' : 'front'} bg={bg} play={!!q.play} />;
  }
  return <Browse bg={bg} />;
}

/* one card at a time ------------------------------------------------------------------------------------------ */
function Browse({ bg }: { bg?: string }) {
  const { tx, L } = useI18n();
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [key, setKey] = useState('gold');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const v = VARIANTS.find((x) => x.key === key) ?? VARIANTS[2];
  const w = Math.round(Math.min(width - 96, (height - insets.top - insets.bottom - 330) / CARD_RATIO, 320));
  const info = FAMILY_INFO[v.family];
  const title = v.family === 'level' ? `${L(info.name)} · ${L(METAL_INFO[v.metal ?? 'gold'].name)}` : L(info.name);
  const rule = v.family === 'level' ? tx(`سكور ${METAL_INFO[v.metal ?? 'gold'].band}`, `Score ${METAL_INFO[v.metal ?? 'gold'].band}`) : L(info.rule);
  return (
    <Screen top={false} bg={bg}>
      <TopBar title={tx('كروت حرّيف', 'HAREEF cards')} right={<GlassCircle testID="cards-flip" icon="arrow.left.arrow.right" label={tx('اقلب الكارت', 'Flip the card')} onPress={() => { haptic.medium(); setSide((s) => (s === 'front' ? 'back' : 'front')); }} />} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Hero key={v.key} v={v} w={w} side={side} />
      </View>
      <View style={{ paddingBottom: insets.bottom + 16, gap: 16 }}>
        <View style={{ paddingHorizontal: PAD, alignItems: 'center' }}>
          <Txt v="heading" align="center">
            {title}
          </Txt>
          <Txt v="sub" align="center" color={C.text2}>
            {rule}
          </Txt>
        </View>
        <HScroll gap={8} testID="cards-variants">
          {VARIANTS.map((x) => (
            <Chip key={x.key} testID={`cards-v-${x.key}`} selected={x.key === key} label={x.family === 'level' ? L(METAL_INFO[x.metal ?? 'gold'].name) : L(FAMILY_INFO[x.family].name)} onPress={() => setKey(x.key)} />
          ))}
        </HScroll>
      </View>
    </Screen>
  );
}

/** The card that follows the finger (and the phone), and plays the reveal on demand. */
function Hero({ v, w, side, play, onPlayed }: { v: Variant; w: number; side: 'front' | 'back'; play?: boolean; onPlayed?: () => void }) {
  const data = useCardData(v);
  const { tx } = useI18n();
  const drive = useCardDrive({ score: v.score });
  const [from, setFrom] = useState<{ family: CardFamily; metal?: CardMetal } | undefined>();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      x.value = Math.max(-1, Math.min(1, e.translationX / 130));
      y.value = Math.max(-1, Math.min(1, e.translationY / 170));
    })
    .onEnd(() => {
      x.value = withSpring(0, spring.flow);
      y.value = withSpring(0, spring.flow);
    });
  // one tick per point while the Score climbs
  useAnimatedReaction(
    () => Math.round(drive.score.value),
    (n, prev) => {
      if (prev != null && n !== prev) runOnJS(haptic.tap)();
    },
  );
  const run = () => {
    const start = Math.max(30, Math.round(v.score * 0.64));
    setFrom(v.family === 'level' ? undefined : { family: 'level', metal: metalFor(v.score) });
    drive.reset(start, false);
    drive.showStats({ delay: 250 });
    drive.countTo([Math.round((start + v.score) / 2), v.score - 3, v.score], { delay: 900, duration: 650, pause: 300 });
    drive.showArt({ delay: 3500 });
    if (v.family !== 'level') drive.spin({ delay: 4500, duration: 1600 });
    onPlayed?.();
  };
  useEffect(() => {
    // the screenshot tool starts the reveal itself (eval:window.__cardPlay()), so a slow page load cannot eat it
    const g = globalThis as { __cardPlay?: () => void; __cardDrive?: unknown; __cardFrom?: () => void };
    g.__cardPlay = run;
    g.__cardDrive = drive;
    g.__cardFrom = () => setFrom(v.family === 'level' ? undefined : { family: 'level', metal: metalFor(v.score) });
    if (play) {
      // hold the start of the reveal (stats hidden, Score at its old number) until it is played
      setFrom(v.family === 'level' ? undefined : { family: 'level', metal: metalFor(v.score) });
      drive.reset(Math.max(30, Math.round(v.score * 0.64)), false);
    }
    return () => {
      if (g.__cardPlay === run) g.__cardPlay = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);
  return (
    <View style={{ alignItems: 'center', gap: 22 }}>
      <GestureDetector gesture={pan}>
        <View testID="cards-hero">
          <HCard data={data} family={v.family} metal={v.metal} width={w} side={side} tilt={{ x, y }} drive={drive} upgradeFrom={from} onUpgradeLand={() => haptic.heavy()} />
        </View>
      </GestureDetector>
      {play === undefined ? <LimeButton testID="cards-play" label={tx('شغّل الكشف', 'Play the reveal')} icon="play.fill" onPress={run} style={{ width: 220 }} /> : null}
    </View>
  );
}

/* one card alone, for screenshots ---------------------------------------------------------------------------- */
function Solo({ v, w, side, bg, play }: { v: Variant; w: number; side: 'front' | 'back'; bg?: string; play: boolean }) {
  return (
    <Screen bg={bg}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Hero v={v} w={w} side={side} play={play} />
      </View>
    </Screen>
  );
}

/* every family, still ---------------------------------------------------------------------------------------- */
function Sheet({ w, bg, live }: { w: number; bg?: string; live: boolean }) {
  return (
    <Screen bg={bg} top={false}>
      <ScrollView horizontal contentContainerStyle={{ padding: 28, gap: Math.round(w * 0.16) }}>
        {VARIANTS.map((v) => (
          <SheetColumn key={v.key} v={v} w={w} live={live} />
        ))}
      </ScrollView>
    </Screen>
  );
}

function SheetColumn({ v, w, live }: { v: Variant; w: number; live: boolean }) {
  const data = useCardData(v);
  const { L } = useI18n();
  const { C } = useTheme();
  const label = v.family === 'level' ? `${L(FAMILY_INFO.level.name)} · ${L(METAL_INFO[v.metal ?? 'gold'].name)}` : L(FAMILY_INFO[v.family].name);
  return (
    <View style={{ width: w, gap: Math.round(w * 0.14) }}>
      <Row justify="center">
        <Txt v="cap" color={C.text2} align="center">
          {label}
        </Txt>
      </Row>
      <HCard data={data} family={v.family} metal={v.metal} width={w} animated={live} />
      <HCard data={data} family={v.family} metal={v.metal} width={w} side="back" animated={live} />
    </View>
  );
}

/* every family with photos (contact sheets) ------------------------------------------------------------------- */
type TestPhoto = { uri: string; bottom?: number };
function PhotoSheet({ w, bg, only }: { w: number; bg?: string; only?: string[] }) {
  const mine = usePhotoArt();
  const injected = (globalThis as { __hareefTestPhotos?: TestPhoto[] }).__hareefTestPhotos;
  const photos: TestPhoto[] = injected?.length ? injected : mine ? [{ uri: mine.art.uri, bottom: mine.bottom }] : [];
  return (
    <Screen bg={bg} top={false}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: Math.round(w * 0.12) }}>
        {photos.map((p, i) => (
          <View key={i} testID={`photos-row-${i}`} style={{ flexDirection: 'row', gap: Math.round(w * 0.1) }}>
            {VARIANTS.filter((v) => !only || only.includes(v.key)).map((v) => (
              <PhotoCell key={v.key} v={v} w={w} photo={p} />
            ))}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

function PhotoCell({ v, w, photo }: { v: Variant; w: number; photo: TestPhoto }) {
  const base = useCardData(v);
  const data = useMemo<CardData>(() => ({ ...base, art: { uri: photo.uri }, artFit: 'photo', artBottom: photo.bottom }), [base, photo]);
  return <HCard data={data} family={v.family} metal={v.metal} width={w} animated={false} />;
}
