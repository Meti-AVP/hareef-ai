import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, type VideoPlayer, VideoView } from 'expo-video';
import { useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_RATIO, type CardData, type FamilyPick, familyRank, HCard } from '@/features/card';
import { useKit } from '@/features/kit/store';
import { useI18n } from '@/i18n';
import { haptic, PAD, useTheme } from '@/theme';
import { GlassCircle, GlassPill, LimeButton, Row, Txt } from '@/ui';
import { ARENA_MAIN, CORRIDOR, FILMS, type Look, POSTERS, walkinFilm, walkinStaging } from './assets';
import { BannerFace, type BannerContent } from './BannerFace';
import { type Players, type Shown, useConductor } from './conductor';
import { CardHalo, CardMesh } from './LightLayer';
import { ScreenFace } from './ScreenFace';
import { FILM, type FilmKey, inOutCubic, outCubic, plan, scoreAt, seg, type Tier, tickTimes, tierFor } from './timeline';
import { type ArenaTrack, FILM_H, FILM_W, filmMap, frameAt, quadTransform } from './track';

export interface WalkoutData {
  card: CardData;
  /** the family he lands as first (his Level card), and the one he earned (the same pick when there is no upgrade) */
  from: FamilyPick;
  to: FamilyPick;
  /** the Score he knew before this rating, and the new one */
  before: number;
  after: number;
  /** who he is, one banner at a time: position, governorate, age group, club */
  banners: [BannerContent, BannerContent, BannerContent, BannerContent];
  /** set under the card at the end: the family he earned (e.g. "صاعد"), its Latin name, and one line of what is next */
  title: string;
  latin: string;
  next: string;
}

/* the films' surfaces, flattened once for the UI thread */
const CARD_MAIN = ARENA_MAIN.rows.flatMap((r) => r.card);
const SCR_MAIN = ARENA_MAIN.rows.flatMap((r) => [...r.screens[0], ...r.screens[1]]);
const N_MAIN = ARENA_MAIN.rows.length;
/** a walk-in track, flattened the same way (each kit's film has its own staging: assets.ts walkinStaging) */
const flatWalk = (a: ArenaTrack) => ({ card: a.rows.flatMap((r) => r.card), scr: a.rows.flatMap((r) => [...r.screens[0], ...r.screens[1]]), n: a.rows.length });
/** per banner, 10 numbers a tunnel frame (quad, light, facing); NaN where the face is not on the film */
const BANNER_ROWS = CORRIDOR.banners.map((b) => b.frames.flatMap((r) => (r ? r.slice(0, 10) : new Array(10).fill(NaN))));
const N_TUNNEL = CORRIDOR.frames;
/** the banner face's design size: the content box on the cloth (width / height) */
const BW = 200;
const BH = BW / CORRIDOR.box.aspect;
/** the screen's design size (0.94 x 2.16 m panels) */
const SW = 150;
const SH = SW * (2.16 / 0.94);
const FILL = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' } as const;

/**
 * The walkout (docs/DIRECTION_1219B.md): the tunnel and its four banners, the cut to the stage, the card building
 * from lines of light, its stats, the Score climbing while the camera pulls back and the stage lights up, the side
 * screens, his picture, the upgrade spin and halo, then (full tier) he walks in and stands beside his card.
 * The films are rendered; the app draws everything that is his (banner faces, the card, the screens) onto the
 * films' surfaces, frame by frame (track.ts). One clock (`t`, ms) follows the playing film (conductor.ts).
 * Tap anywhere to run it to the end; at the end, drag sideways to turn the card. `freezeAt` pins it (web preview).
 */
export function Walkout({ data, freezeAt, tier: forced, onShare, onSkills, onClose }: { data: WalkoutData; freezeAt?: number; tier?: Tier; onShare: () => void; onSkills: (e: GestureResponderEvent) => void; onClose: (e: GestureResponderEvent) => void }) {
  const { tx } = useI18n();
  const { C, isLight, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const look: Look = mode === 'pearl' ? 'pearl' : 'night';
  const [kit] = useKit();
  const accent = C.onImageSignal;

  const upgrade = familyRank(data.to) > familyRank(data.from);
  const tier = forced ?? tierFor(data.before, data.after, upgrade);
  const P = useMemo(() => plan(tier, data.before, data.after, upgrade), [tier, data.before, data.after, upgrade]);
  const S = P.stage;
  const WI = P.walkin ?? -1;
  // his kit's walk-in film: its camera move (the track) and its staging; a hero film ends with him big and the card
  // small at the top of the trailing column, an earlier (v3) film with the card where the stage has it
  const walk = useMemo(() => {
    const st = walkinStaging(kit);
    return { hero: st.hero, ...flatWalk(st.track) };
  }, [kit]);
  const CARD_WALK = walk.card;
  const SCR_WALK = walk.scr;
  const N_WALK = walk.n;
  const HERO = WI >= 0 && walk.hero;
  const t = useSharedValue(freezeAt ?? 0);
  const [ready, setReady] = useState(freezeAt != null && freezeAt >= P.actions);

  /* the films: a player for each one this tier plays (made up front, so each is loaded before its turn) */
  const need = new Set(P.films.map((f) => f.key));
  const src = (k: FilmKey) => (!need.has(k) ? null : k === 'walkin' ? walkinFilm(kit, look) : FILMS[look][k]);
  const setup = (loop: boolean) => (p: VideoPlayer) => {
    p.muted = true;
    p.loop = loop;
  };
  const pTunnel = useVideoPlayer(src('tunnel'), setup(false));
  const pMain = useVideoPlayer(src('main'), setup(false));
  const pLoop = useVideoPlayer(src('loop'), setup(true));
  const pWalk = useVideoPlayer(src('walkin'), setup(false));
  const players: Players = {
    tunnel: need.has('tunnel') ? pTunnel : null,
    main: need.has('main') ? pMain : null,
    loop: need.has('loop') ? pLoop : null,
    walkin: need.has('walkin') ? pWalk : null,
  };
  const shown: Shown = { tunnel: useSharedValue(0), main: useSharedValue(0), loop: useSharedValue(0), walkin: useSharedValue(0) };

  /* the felt moments, on the clock */
  const events = useMemo(() => {
    const ev: { at: number; fn: () => void }[] = [];
    if (tier === 'full') {
      FILM.bannerCatch.forEach((ms) => ev.push({ at: ms, fn: haptic.medium }));
      ev.push({ at: S, fn: haptic.heavy });
    }
    ev.push({ at: P.solid[0], fn: haptic.light });
    tickTimes(P).forEach((ms) => ev.push({ at: ms, fn: haptic.light }));
    ev.push({ at: P.art[0] + 250, fn: haptic.medium });
    ev.push({ at: P.actions, fn: () => setReady(true) });
    return ev;
  }, [P, S, tier]);
  const { skip } = useConductor({ plan: P, players, t, shown, freezeAt, events });

  /* where the film is on the screen, and the card's size when the camera is tightest */
  const { k, ox, oy } = filmMap(W, H);
  const CW = Math.round((CARD_MAIN[2] - CARD_MAIN[0]) * FILM_W * k);
  const CH = CW * CARD_RATIO;
  // the hero walk-in's final hold: he stands big in the film's leading column (studio/blender/walkout_stage_check.mjs
  // checks every walk-in frame against this layout at 390x844 and 375x667; keep the two in step), so the card leaves
  // its place on the stage as the camera trucks to him and settles smaller at the top of the trailing column, under
  // the close button, the title under it
  const holdW = Math.round(Math.min(W * 0.36, (H * 0.25) / CARD_RATIO));
  const holdH = holdW * CARD_RATIO;
  const holdCx = W - 18 - holdW / 2;
  const holdCy = insets.top + 64 + holdH / 2;
  const card = useMemo(() => ({ CW, CH, k, ox, oy }), [CW, CH, k, ox, oy]);

  /** the card's rectangle on the film at clock `ms` (shares), from whichever film is up */
  const follow = P.follow;
  const cardAt = (ms: number, out: number[]) => {
    'worklet';
    let src_ = CARD_MAIN;
    let i = N_MAIN - 1;
    if (WI >= 0 && ms >= WI) {
      src_ = CARD_WALK;
      i = frameAt(ms - WI, N_WALK);
    } else if (follow && ms < S + FILM.main) {
      i = frameAt(Math.max(0, ms - S), N_MAIN);
    }
    for (let j = 0; j < 8; j++) out[j] = src_[i * 8 + j];
    return out;
  };
  const screenAt = (ms: number, which: number, out: number[]) => {
    'worklet';
    let src_ = SCR_MAIN;
    let i = N_MAIN - 1;
    if (WI >= 0 && ms >= WI) {
      src_ = SCR_WALK;
      i = frameAt(ms - WI, N_WALK);
    } else if (follow && ms < S + FILM.main) {
      i = frameAt(Math.max(0, ms - S), N_MAIN);
    }
    for (let j = 0; j < 8; j++) out[j] = src_[i * 16 + which * 8 + j];
    return out;
  };

  /* the card, driven by the clock */
  const score = useDerivedValue(() => scoreAt(t.value, P));
  const stats = useDerivedValue(() => outCubic(seg(t.value, P.stats[0], P.stats[1])));
  const art = useDerivedValue(() => outCubic(seg(t.value, P.art[0], P.art[1])));
  const spin = useDerivedValue(() => (P.spin ? inOutCubic(seg(t.value, P.spin[0], P.spin[1])) : 0));
  const drive = useMemo(
    () => ({ score: score as SharedValue<number>, stats: stats as SharedValue<number>, art: art as SharedValue<number>, upgrade: upgrade && P.spin ? (spin as SharedValue<number>) : undefined }),
    [score, stats, art, spin, upgrade, P.spin],
  );
  // drag to turn it at the end; until then (and after a drag) it sways a little on its own
  const turn = useSharedValue(0);
  const tiltX = useDerivedValue(() => Math.max(-1, Math.min(1, turn.value / 35)));
  const zero = useSharedValue(0);
  const tilt = useMemo(() => ({ x: tiltX as SharedValue<number>, y: zero }), [tiltX, zero]);

  const cardBox = useAnimatedStyle(() => {
    const q = cardAt(t.value, [0, 0, 0, 0, 0, 0, 0, 0]);
    const cx = ox + ((q[0] + q[2] + q[4] + q[6]) / 4) * FILM_W * k;
    const cy = oy + ((q[1] + q[3] + q[5] + q[7]) / 4) * FILM_H * k;
    const w = ((q[2] - q[0] + (q[4] - q[6])) / 2) * FILM_W * k;
    const visible = t.value >= P.mesh[0] - 200;
    // the walk-in: from its place on the stage to the hold, as the camera trucks to him
    const e = HERO ? inOutCubic(seg(t.value, WI + 150, WI + 1900)) : 0;
    const x = cx + (holdCx - cx) * e;
    const y = cy + (holdCy - cy) * e;
    const s = w + (holdW - w) * e;
    return { opacity: visible ? 1 : 0, transform: [{ translateX: x - CW / 2 }, { translateY: y - CH / 2 }, { scale: s / CW }] };
  });
  const cardSolid = useAnimatedStyle(() => {
    const sway = t.value > P.actions ? Math.sin((t.value - P.actions) / 1500) * 6 * seg(t.value, P.actions, P.actions + 1200) : 0;
    return {
      opacity: seg(t.value, P.solid[0], P.solid[1]),
      transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 0.75 + sway}deg` }],
    };
  });

  /* the flash: the white of the box fading, and the cut from the tunnel to the stage */
  const flash = useAnimatedStyle(() => {
    const open = 1 - seg(t.value, 0, 450);
    let cut = 0;
    if (P.flash != null) {
      const c = P.flash;
      cut = t.value < c ? seg(t.value, c - 160, c) : 1 - seg(t.value, c, c + 520);
    }
    return { opacity: Math.max(open, cut * 0.94) };
  });
  const titleIn = useAnimatedStyle(() => {
    // (hero walk-in) once the push-in has passed his arms; otherwise just before the actions
    const at = HERO ? WI + 3300 : Math.max(P.actions - 700, (P.spin ? P.spin[1] : P.art[1]) + 150);
    const e = outCubic(seg(t.value, at, at + 600));
    return { opacity: e, transform: [{ translateY: (1 - e) * 14 }] };
  });
  const actionsIn = useAnimatedStyle(() => {
    const e = outCubic(seg(t.value, P.actions, P.actions + 520));
    return { opacity: e, transform: [{ translateY: (1 - e) * 26 }] };
  });
  const hint = useAnimatedStyle(() => ({ opacity: 0.55 * seg(t.value, 1200, 1800) * (1 - seg(t.value, P.actions - 400, P.actions)) }));

  // the title sits under the card where it ends: on the stage (board, quick; beside him after a v3 walk-in), or under
  // the hold card after a hero walk-in, where it keeps to the trailing column, clear of him
  const endRow = WI >= 0 ? CARD_WALK.slice((N_WALK - 1) * 8, N_WALK * 8) : CARD_MAIN.slice((N_MAIN - 1) * 8, N_MAIN * 8);
  const endCx = HERO ? holdCx : ox + ((endRow[0] + endRow[2]) / 2) * FILM_W * k;
  const endBottom = HERO ? holdCy + holdH / 2 : oy + ((endRow[5] + endRow[7]) / 2) * FILM_H * k;
  const endW = HERO ? holdW : (endRow[2] - endRow[0]) * FILM_W * k;
  const titleW = Math.min(W - 2 * PAD, HERO ? Math.max(endW + 40, 180) : Math.max(endW * 1.25, 200));
  const titleLeft = Math.max(PAD, Math.min(W - PAD - titleW, endCx - titleW / 2));

  /* touch: a tap runs the show to its end; at the end a sideways drag turns the card and lets it spring back */
  const touch = useRef({ x: 0, moved: false });
  const onGrant = (e: GestureResponderEvent) => {
    touch.current = { x: e.nativeEvent.pageX, moved: false };
  };
  const onMove = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - touch.current.x;
    if (Math.abs(dx) > 8) touch.current.moved = true;
    if (t.value >= P.end - 1 && touch.current.moved) turn.value = Math.max(-35, Math.min(35, dx * 0.3));
  };
  const onRelease = () => {
    if (!touch.current.moved) {
      if (skip()) haptic.tap();
    } else {
      turn.value = withSpring(0, { damping: 9, stiffness: 90 });
    }
  };

  const screens = useMemo(() => {
    const pos = data.banners.find((b) => b.kind === 'position');
    const club = data.banners.find((b) => b.kind === 'club');
    const gov = data.banners.find((b) => b.kind === 'gov');
    return [
      { kind: 'score' as const, score: score as SharedValue<number>, code: pos?.kind === 'position' ? pos.code : '', name: pos?.kind === 'position' ? pos.name : '' },
      { kind: 'club' as const, name: club?.kind === 'club' ? club.name : '', crest: club?.kind === 'club' ? club.crest : undefined, gov: gov?.kind === 'gov' ? gov.name : '' },
    ];
  }, [data.banners, score]);

  // a hero walk-in pushes in on him with a shallow focus: the screens behind him go soft on the film, so their sharp
  // content fades out with the push (2.6-3.8 s into the film) instead of floating crisp over the blur
  const scrFade = useMemo(() => (HERO ? [WI + 2600, WI + 3800] : null), [HERO, WI]);
  const firstFilm = P.films[0].key;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]}>
      <StatusBar style="light" />
      <View testID="walkout-skip" accessibilityLabel={tx('تخطّي', 'Skip')} style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={onGrant} onResponderMove={onMove} onResponderRelease={onRelease}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {/* the first film's first frame, until it plays */}
          <Image source={POSTERS[look][firstFilm]} contentFit="cover" style={StyleSheet.absoluteFill} />
          {(Object.keys(players) as FilmKey[]).map((key) => (players[key] ? <FilmLayer key={key} player={players[key]!} shown={shown[key]} /> : null))}

          {tier === 'full'
            ? CORRIDOR.banners.map((b, i) => <BannerOnCloth key={b.kind} i={i} t={t} until={S} map={card} content={data.banners[i]} accent={accent} />)
            : null}

          {screens.map((sc, i) => (
            <ScreenOnFilm key={sc.kind} i={i} t={t} P={P} at={screenAt} map={card} content={sc} accent={accent} fade={scrFade} />
          ))}

          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: CW, height: CH }, cardBox]}>
            <CardMesh t={t} w={CW} draw={P.mesh} fill={P.fill} solid={P.solid} tint={accent} />
            <Animated.View style={cardSolid}>
              <HCard data={data.card} family={data.to.family} metal={data.to.metal} width={CW} drive={drive} tilt={tilt} upgradeFrom={upgrade && P.spin ? data.from : undefined} onUpgradeLand={haptic.success} testID="walkout-card" />
            </Animated.View>
            <CardHalo t={t} w={CW} at={P.halo} core={accent} glowColor={accent} />
          </Animated.View>

          <Animated.View style={[{ position: 'absolute', left: titleLeft, width: titleW, top: endBottom + 10, paddingVertical: 10, alignItems: 'center' }, titleIn]}>
            <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} locations={[0, 0.25, 0.75, 1]} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} />
            <Txt v="track" color={accent} style={{ fontSize: 11, letterSpacing: 3 }}>
              {data.latin}
            </Txt>
            <Txt v="title" align="center" color={C.onImage} style={{ marginTop: 2 }}>
              {data.title}
            </Txt>
            <Txt v="sub" align="center" color={C.onImage2} style={{ marginTop: 4 }}>
              {data.next}
            </Txt>
          </Animated.View>

          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }, flash]} />
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12) + 14, alignItems: 'center' }, hint]}>
            <Txt v="cap" color={C.onImage2}>
              {tx('دوس في أي حتة عشان تتخطّى', 'Tap anywhere to skip')}
            </Txt>
          </Animated.View>
        </View>
      </View>

      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 4, right: 16 }}>
        <GlassCircle icon="xmark" onLight testID="walkout-close" label={tx('اقفل', 'Close')} onPress={onClose} />
      </View>

      <Animated.View pointerEvents={ready ? 'box-none' : 'none'} style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, actionsIn]}>
        {/* the stage floor is bright under the buttons: a band of night behind them */}
        <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} style={StyleSheet.absoluteFill} />
        <Row gap={10} style={{ paddingHorizontal: PAD, paddingTop: 36, paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
          <GlassPill testID="walkout-share" label={tx('شارك', 'Share')} icon="square.and.arrow.up" height={56} onPress={onShare} />
          <LimeButton testID="walkout-skills" tone={isLight ? 'plus' : 'lime'} label={tx('شوف مهاراتك', 'See your skills')} onPress={onSkills} style={{ flex: 1 }} />
        </Row>
      </Animated.View>
    </View>
  );
}

/** One film, muted, shown by the conductor once it presents frames. */
function FilmLayer({ player, shown }: { player: VideoPlayer; shown: SharedValue<number> }) {
  const st = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, st]}>
      {/* width and height spelled out: on the web the view is a bare <video>, which does not stretch to left/right/top/bottom */}
      <VideoView player={player} nativeControls={false} contentFit="cover" style={FILL} />
    </Animated.View>
  );
}

type FilmMapping = { k: number; ox: number; oy: number };

/** film shares -> screen points, into `out` */
function toPts(q: number[], m: FilmMapping, out: number[]) {
  'worklet';
  for (let j = 0; j < 8; j += 2) {
    out[j] = m.ox + q[j] * FILM_W * m.k;
    out[j + 1] = m.oy + q[j + 1] * FILM_H * m.k;
  }
  return out;
}

/** A banner's face, laid on the cloth in the tunnel film frame by frame: it drops, swings and turns with it. */
function BannerOnCloth({ i, t, until, map, content, accent }: { i: number; t: SharedValue<number>; until: number; map: FilmMapping; content: BannerContent; accent: string }) {
  const rows = BANNER_ROWS[i];
  const st = useAnimatedStyle(() => {
    if (t.value >= until) return { opacity: 0 };
    const f = frameAt(t.value, N_TUNNEL);
    const b = f * 10;
    if (rows[b] !== rows[b]) return { opacity: 0 };
    const q = toPts([rows[b], rows[b + 1], rows[b + 2], rows[b + 3], rows[b + 4], rows[b + 5], rows[b + 6], rows[b + 7]], map, [0, 0, 0, 0, 0, 0, 0, 0]);
    const lum = rows[b + 8];
    const facing = rows[b + 9];
    // printed on satin: a little under full white, darker where the cloth turns from the light, gone edge-on
    const o = Math.max(0, Math.min(1, (facing - 0.12) / 0.25)) * (0.5 + 0.45 * lum);
    return { opacity: o, transform: quadTransform(q, BW, BH) };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: BW, height: BH, transformOrigin: 'left top' }, st]}>
      <BannerFace content={content} width={BW} height={BH} accent={accent} />
    </Animated.View>
  );
}

/** One of the stage's two LED screens: his Score and position on the left, his club and governorate on the right. */
function ScreenOnFilm({ i, t, P, at, map, content, accent, fade }: { i: number; t: SharedValue<number>; P: ReturnType<typeof plan>; at: (ms: number, which: number, out: number[]) => number[]; map: FilmMapping; content: Parameters<typeof ScreenFace>[0]['content']; accent: string; fade: number[] | null }) {
  const st = useAnimatedStyle(() => {
    if (t.value < P.stage) return { opacity: 0 };
    const q = toPts(at(t.value, i, [0, 0, 0, 0, 0, 0, 0, 0]), map, [0, 0, 0, 0, 0, 0, 0, 0]);
    // the screen wakes with a quick scan: a flicker, then on
    const k = seg(t.value, P.screens[0] + i * 120, P.screens[1] + i * 120);
    const o = k <= 0 ? 0 : k < 0.2 ? 0.7 : k < 0.3 ? 0.2 : k < 1 ? 0.6 + 0.4 * k : 1;
    const soft = fade ? 1 - seg(t.value, fade[0], fade[1]) : 1;
    return { opacity: o * 0.95 * soft, transform: quadTransform(q, SW, SH) };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: SW, height: SH, transformOrigin: 'left top' }, st]}>
      <ScreenFace content={content} width={SW} height={SH} accent={accent} />
    </Animated.View>
  );
}
