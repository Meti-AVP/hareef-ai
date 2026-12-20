import { LinearGradient } from 'expo-linear-gradient';
import { type Href, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer } from 'expo-video';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useDerivedValue, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isDemoVideo, videoSource } from '@/data/media';
import { ClipStage, frameFit, regionScale } from '@/features/video/ClipStage';
import { Brackets, type Rect, Sweep, YouRing } from '@/features/video/overlays';
import { usePlayhead } from '@/features/video/playhead';
import { RENDER } from '@/features/video/renders';
import { OPEN_AT, playersLabel, scanFrame, trimDrift } from '@/features/video/scan';
import { textIn } from '@/features/video/Smooth';
import { AiReadout, type AiState, TapPulse, Transport } from '@/features/video/TagParts';
import { useI18n } from '@/i18n';
import { resolveVideoUri } from '@/services/ai/frames';
import { type AiMode, demoDuration, detectAtTap, trackSegment } from '@/services/ai/tagging';
import { type Box, boxAt, type PickResult, trackCoverage } from '@/services/ai/tracker';
import { useVision } from '@/services/ai/vision';
import { VisionHost } from '@/services/ai/VisionHost';
import { useApp } from '@/store';
import { ease, F, haptic, makeStyles, spring, useTheme } from '@/theme';
import type { Post, TrackPoint } from '@/types';
import { irisBack, irisPush, Meter, Press, Row, Stage, type StageChip, Txt, Well } from '@/ui';

const HERO = 0.48;

/** Tag yourself: the model finds the people in the frame, the player taps himself, the ring locks on and follows. */
export default function TaggingRoute() {
  const { postId, sim } = useLocalSearchParams<{ postId: string; sim?: string }>();
  const post = useApp((s) => s.posts.find((p) => p.id === postId));
  const { tx } = useI18n();
  if (!post || post.status === 'uploading' || post.status === 'processing') {
    const waiting = !!post;
    return (
        <Stage
          hero={RENDER.phoneTripod}
          heroObject={0.7}
          topLabel={tx('علّم نفسك', 'Tag yourself')}
          title={waiting ? tx('الفيديو لسه بيترفع', 'Still uploading') : tx('الفيديو مش موجود', 'Video not found')}
          subtitle={waiting ? tx('أول ما يجهز هتقدر تعلّم نفسك فيه.', 'You can tag yourself as soon as it is ready.') : tx('يمكن اتمسح. ارفع ماتش وعلّم نفسك فيه.', 'It may have been deleted. Upload a match and tag yourself in it.')}
          onClose={(e?: GestureResponderEvent) => irisBack('/', e)}
          cta={waiting ? { label: tx('ارجع', 'Go back'), onPress: (e) => irisBack('/', e), testID: 'tag-back' } : { label: tx('ارفع ماتش', 'Upload a match'), icon: 'video', onPress: (e) => irisPush('/upload', e, { replace: true }), testID: 'tag-upload' }}
        />
    );
  }
  return <Tagger key={post.id} post={post} sim={Platform.OS === 'web' ? sim : undefined} />;
}

interface Scan {
  state: 'idle' | 'scanning' | 'done';
  boxes: Box[];
  mode: AiMode;
  ms?: number;
}
interface Pick {
  box: Box;
  t0: number;
  tap: { x: number; y: number };
}
type Hint = 'none' | 'multiple' | 'nobody' | 'lost';

function Tagger({ post, sim }: { post: Post; sim?: string }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const heroH = Math.round(height * HERO);
  const updatePost = useApp((s) => s.updatePost);
  const vision = useVision((s) => s.status);
  const demo = isDemoVideo(post.video);

  const player = useVideoPlayer(videoSource(post.video), (pl) => {
    pl.loop = false;
    pl.muted = true;
  });
  const head = usePlayhead(player);

  const [step, setStep] = useState(0);
  const [scan, setScan] = useState<Scan>({ state: 'idle', boxes: [], mode: demo ? 'demo' : 'manual' });
  const [hot, setHot] = useState<Box[]>([]);
  const [hint, setHint] = useState<Hint>('none');
  const [pick, setPick] = useState<Pick | null>(null);
  const [track, setTrack] = useState<TrackPoint[] | null>(null);
  const [pct, setPct] = useState(0);
  const [frames, setFrames] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const [dur, setDur] = useState(demo ? demoDuration(post.video as never) : 0);
  const [aspect, setAspect] = useState(16 / 9);
  const [tapAt, setTapAt] = useState<{ x: number; y: number } | null>(null);
  const [tapToken, setTapToken] = useState(0);
  const [thinking, setThinking] = useState(false);
  const openAt = OPEN_AT[post.video] ?? 0;
  const [cued, setCued] = useState(openAt === 0);

  const seq = useRef(0);
  const busy = useRef(false);
  const cancelled = useRef(false);
  const precise = useRef(false);
  const uri = useRef<string | null>(null);

  const zoom = useSharedValue(0);
  const lock = useSharedValue(0);
  const ping = useSharedValue(0);
  const progress = useSharedValue(1);
  const fixed = useSharedValue<Rect | null>(null);
  const region = useSharedValue<Rect | null>(null);
  const focus = useDerivedValue<Rect | null>(() => (track ? boxAt(track, head.time.value) : fixed.value), [track]);

  // before the lock the camera frames everyone the model found (or the two it could not tell apart), so each
  // player is big enough to tap; while the clip plays, or before the first look, it shows the whole frame
  const group = hot.length ? hot : scan.boxes;
  const framed = step === 0 && scan.state === 'done' && !playing && group.length ? unionOf(group) : null;
  const fk = framed ? `${framed.x},${framed.y},${framed.w},${framed.h}` : '';
  useEffect(() => {
    // after the lock the camera pushes in from where it stands: it must not pull back to the whole frame first
    if (step === 0) region.value = framed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fk, step]);

  const now0 = () => {
    try {
      return player.currentTime || 0;
    } catch {
      return 0;
    }
  };

  /* look at the frame on screen: who is in it? */
  const runScan = useEffectEvent(async () => {
    const my = ++seq.current;
    setHot([]);
    setScan((s) => ({ ...s, state: 'scanning', boxes: [] }));
    if (sim === 'loading') return;
    const r = await scanFrame({ video: post.video, videoUri: uri.current, player, t: now0() });
    if (my !== seq.current) return;
    setScan({ state: 'done', boxes: r.boxes, mode: r.mode, ms: sim === 'live' ? 38 : r.ms });
    if (__DEV__ && r.ms) console.log(`[tagging] ${r.mode} scan: ${r.boxes.length} players in ${r.ms} ms`);
    if (r.boxes.length) haptic.light();
  });

  useEffect(() => {
    resolveVideoUri(post.video).then((u) => (uri.current = u)).catch(() => {});
    const subs = [
      player.addListener('playingChange', (e) => setPlaying(e.isPlaying)),
      player.addListener('timeUpdate', (e) => setNow(e.currentTime)),
      player.addListener('sourceLoad', (e) => {
        if (e.duration > 0) setDur(e.duration);
      }),
    ];
    // open on a moment where the players are clear, let the iris lift, then the model takes its first look
    let t: ReturnType<typeof setTimeout> | undefined;
    let started = false;
    const begin = () => {
      if (started) return;
      started = true;
      try {
        if (openAt > 0) {
          player.currentTime = openAt;
          head.sync(openAt);
          setNow(openAt);
        }
      } catch {
        // player released
      }
      t = setTimeout(() => {
        setCued(true);
        runScan();
      }, 520);
    };
    if (player.status === 'readyToPlay') begin();
    subs.push(player.addListener('statusChange', (e) => e.status === 'readyToPlay' && begin()));
    const late = setTimeout(begin, 2500); // never wait on the player forever
    return () => {
      clearTimeout(late);
      clearTimeout(t);
      cancelled.current = true;
      seq.current++;
      subs.forEach((s) => s.remove());
    };
  }, [player, post.video]);

  // the model finished loading after we had already shown cached detections: look again with the real thing
  useEffect(() => {
    if (vision === 'ready' && step === 0 && scan.state === 'done' && scan.mode !== 'live' && !busy.current) runScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vision]);

  // confirm: loop over the part the ring covers
  const loopBack = useEffectEvent((t: number, ended: boolean) => {
    if (step !== 2 || !pick || !track?.length) return;
    const end = track[track.length - 1].t;
    if (!ended && t < end - 0.12) return;
    try {
      player.currentTime = pick.t0;
      head.sync(pick.t0);
      player.play();
    } catch {
      // player released
    }
  });
  useEffect(() => {
    const subs = [player.addListener('timeUpdate', (e) => loopBack(e.currentTime, false)), player.addListener('playToEnd', () => loopBack(0, true))];
    return () => subs.forEach((s) => s.remove());
  }, [player]);

  /* transport (step 0): find a moment where you are clearly in the frame */
  const toggle = () => {
    if (step !== 0) return;
    if (playing) {
      player.pause();
      setTimeout(() => runScan(), 120);
    } else {
      seq.current++;
      setScan((s) => ({ ...s, state: 'idle', boxes: [] }));
      setHint('none');
      if (dur > 0 && now0() >= dur - 0.15) {
        player.currentTime = 0;
        head.sync(0);
      }
      player.play();
    }
  };
  const seek = (ratio: number) => {
    if (step !== 0 || dur <= 0) return;
    if (playing) player.pause();
    seq.current++;
    if (scan.state !== 'idle') setScan((s) => ({ ...s, state: 'idle', boxes: [] }));
    const t = ratio * dur;
    player.currentTime = t;
    head.sync(t);
    setNow(t);
  };

  /* the tap: "this is me" */
  const lockTo = async (box: Box, t0: number, tap: { x: number; y: number }, mode: AiMode) => {
    cancelled.current = false;
    precise.current = false;
    setHot([]);
    setHint('none');
    setPick({ box, t0, tap });
    setTrack(null);
    setPct(0);
    setFrames(0);
    fixed.value = { x: box.x, y: box.y, w: box.w, h: box.h };
    progress.value = 0;
    lock.value = 0;
    lock.value = withSpring(1, spring.snap);
    ping.value = 0;
    ping.value = withDelay(120, withTiming(1, { duration: 720, easing: ease.out }));
    zoom.value = withDelay(280, withTiming(1, { duration: 1400, easing: ease.inOut }));
    haptic.rigid();
    setStep(1);
    let n = 0;
    const colours: (number[] | undefined)[] = [box.c];
    const res = await trackSegment({
      video: post.video, videoUri: uri.current ?? '', player, mode, init: box, t0, tEnd: dur > 0 ? dur : t0 + 8, aspect,
      onStep: (s) => {
        n += 1;
        if (s.box) colours.push(s.box.c);
        progress.value = withTiming(s.progress, { duration: 150 });
        setPct(Math.round(s.progress * 100));
        setFrames(n);
      },
      isCancelled: () => cancelled.current,
    });
    if (cancelled.current) return;
    const points = res.mode === 'manual' ? res.points : trimDrift(res.points, colours);
    if (points.length < 3 && res.mode !== 'manual') {
      haptic.warning();
      unlock('lost');
      return;
    }
    progress.value = withTiming(1, { duration: 220 });
    setPct(100);
    setTrack(points);
    haptic.success();
    setStep(2);
    try {
      player.currentTime = t0;
      head.sync(t0);
      player.play();
    } catch {
      // player released
    }
  };

  const unlock = (why: Hint = 'none') => {
    cancelled.current = true;
    try {
      player.pause();
      if (pick) {
        player.currentTime = pick.t0;
        head.sync(pick.t0);
        setNow(pick.t0);
      }
    } catch {
      // player released
    }
    // the ring lets go on the same spring it locked on with
    lock.value = withSpring(0, spring.snap);
    zoom.value = withTiming(0, { duration: 760, easing: ease.inOut });
    setTrack(null);
    setPick(null);
    setHint(why);
    setStep(0);
    setTimeout(() => {
      fixed.value = null;
      runScan();
    }, 560);
  };

  const onTap = async (e: GestureResponderEvent, fw: number, fh: number) => {
    if (step !== 0 || busy.current) return;
    if (playing) return toggle(); // a tap freezes the picture first
    if (scan.state !== 'done') return;
    // native reports the touch in the frame's own space; the web click carries offsetX / offsetY instead
    const ne = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const locationX = ne.locationX ?? ne.offsetX ?? fw / 2;
    const locationY = ne.locationY ?? ne.offsetY ?? fh / 2;
    const tap = { x: locationX / fw, y: locationY / fh };
    setTapAt({ x: locationX, y: locationY });
    setTapToken((k) => k + 1);
    haptic.tap();
    busy.current = true;
    setThinking(true);
    setHint('none');
    const t0 = now0();
    let res: PickResult = { kind: 'none', others: [] };
    let mode = scan.mode;
    try {
      const r = await detectAtTap({ video: post.video, videoUri: uri.current ?? '', player, t: t0, tap, aspect, precise: precise.current, waitMs: 300 });
      res = r.pick;
      mode = r.mode;
    } catch {
      // keep "none"
    }
    if (res.kind === 'none') {
      // every bracket is a 44 pt target on screen, however small the player is in the frame
      const scale = regionScale(framed, fw, fh, width, heroH, frameFit(width, heroH, aspect).cover);
      const half = 22 / scale;
      let best: Box | null = null;
      let bestD = Infinity;
      scan.boxes.forEach((b) => {
        const cx = (b.x + b.w / 2) * fw;
        const cy = (b.y + b.h / 2) * fh;
        const hw = Math.max((b.w * fw) / 2, half);
        const hh = Math.max((b.h * fh) / 2, half);
        const dx = Math.abs(locationX - cx) / hw;
        const dy = Math.abs(locationY - cy) / hh;
        if (dx <= 1 && dy <= 1 && dx + dy < bestD) {
          bestD = dx + dy;
          best = b;
        }
      });
      if (best) res = { kind: 'ok', box: best, others: [] };
    }
    busy.current = false;
    setThinking(false);
    if (res.kind === 'ok') return lockTo(res.box, t0, tap, mode);
    haptic.warning();
    if (res.kind === 'multiple') {
      precise.current = true;
      setScan((s) => ({ ...s, boxes: [...res.candidates, ...res.others] }));
      setHot(res.candidates);
      setHint('multiple');
    } else setHint('nobody');
  };

  const send = (e: GestureResponderEvent) => {
    if (!pick || !track) return;
    const again = post.status === 'rated' || post.status === 'in_review';
    updatePost(post.id, { tagged: true, track, markers: [{ t: pick.t0, x: pick.tap.x, y: pick.tap.y }], status: again ? post.status : 'in_review' });
    haptic.success();
    irisPush(`/video/${post.id}` as Href, e, { replace: true });
  };

  /* what the screen says */
  const loadingModel = sim === 'loading' || (vision === 'loading' && scan.state !== 'done');
  const live = sim === 'live' || vision === 'ready' || scan.mode === 'live';
  const ai: AiState = loadingModel ? 'loading' : live ? 'live' : demo ? 'offline' : 'manual';
  const aiText =
    ai === 'loading' ? tx('بنحمّل الموديل على موبايلك', 'Loading the model on your phone')
    : ai === 'live' ? tx('الموديل شغّال على موبايلك', 'The model runs on your phone')
    : ai === 'offline' ? tx('علّم نفسك', 'Tag yourself')
    : tx('من غير موديل · الدايرة مكان دوستك', 'No model · the ring goes where you tap');

  const n = scan.boxes.length;
  const sub0 =
    hint === 'multiple' ? tx('في اتنين جنب بعض. دوس على جسمك انت بالظبط.', 'Two players overlap. Tap right on your own body.')
    : hint === 'nobody' ? tx('مفيش لاعب مكان دوستك. دوس على جسمك نفسه.', 'Nobody under that tap. Tap on your body.')
    : hint === 'lost' ? tx('الموديل تاه عنك بسرعة. جرّب لحظة تانية انت باين فيها.', 'The model lost you quickly. Try a moment where you are clearer.')
    : playing ? tx('وقّف الفيديو على لحظة انت باين فيها', 'Pause on a moment where you are clearly visible')
    : scan.state !== 'done' ? (loadingModel ? tx('ثواني والموديل يجهز. أول مرة بس.', 'The model is almost ready. First time only.') : tx('الموديل بيدوّر على اللاعيبة في الكادر', 'The model is finding the players in the frame'))
    : n ? tx(`الموديل لقى ${playersLabel(n, 'ar')}. انت مين فيهم؟`, `The model found ${playersLabel(n, 'en')}. Which one is you?`)
    : ai === 'manual' ? tx('دوس على نفسك وهنحط الدايرة مكان دوستك', 'Tap yourself and the ring goes where you tap')
    : tx('مفيش حد باين هنا. حرّك الفيديو للحظة انت باين فيها.', 'Nobody is visible here. Move to a moment where you are.');

  const copy = [
    { title: tx('دوس على نفسك', 'Tap yourself'), sub: sub0 },
    { title: tx('الموديل بيحفظك', 'Locking on to you'), sub: tx('بيتابعك لقطة بلقطة لحد آخر اللعبة', 'Following you, frame by frame') },
    { title: tx('ده انت؟', 'Is this you?'), sub: tx('الدايرة هتفضل تحتك، والمحللين هيقيّموك انت بس', 'The ring stays on you. Analysts rate only you') },
  ][step];

  const chips: StageChip[] = [];
  if (step >= 1) chips.push({ title: tx('الدايرة', 'Ring'), value: tx('اتقفلت عليك', 'Locked on you') });
  if (step === 2 && track) chips.push({ title: tx('متابعة', 'Tracked'), value: `${trackCoverage(track).toFixed(1)} ${tx('ث', 's')}` });

  return (
    <>
      {Platform.OS !== 'web' ? <VisionHost /> : null}
      <Stage
        step={step}
        count={3}
        title={copy.title}
        subtitle={copy.sub}
        heroHeight={HERO}
        heroKey="clip"
        heroTone="dark"
        chips={chips}
        onClose={(e?: GestureResponderEvent) => irisBack('/', e)}
        onBack={step > 0 ? () => unlock() : undefined}
        heroNode={
          <View style={StyleSheet.absoluteFill}>
            <ClipStage video={post.video} player={player} width={width} height={heroH} zoom={zoom} focus={focus} region={region} onAspect={setAspect} hold={!cued} still={openAt === 0} dy={18}>
              {(fw, fh) => (
                <>
                  <Sweep on={step === 0 && (scan.state === 'scanning' || thinking)} fw={fw} fh={fh} />
                  <Brackets boxes={scan.boxes} fw={fw} fh={fh} show={step === 0 && scan.state === 'done' && !playing} hot={hot} />
                  <YouRing box={focus} fw={fw} fh={fh} lock={lock} progress={progress} ping={ping} />
                  <TapPulse at={tapAt} token={tapToken} />
                  {step === 0 ? <Press testID="tag-frame" scale={1} feedback={false} onPress={(e) => onTap(e, fw, fh)} style={StyleSheet.absoluteFill} /> : null}
                </>
              )}
            </ClipStage>
            <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.62)', 'rgba(0,0,0,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 130 }} />
            <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 }} />
            <AiReadout state={ai} busy={loadingModel || scan.state === 'scanning' || thinking || step === 1} text={aiText} top={insets.top + 7} />
          </View>
        }
        cta={{ label: tx('أيوه، ده أنا', 'Yes, that is me'), icon: 'checkmark', onPress: send, disabled: step !== 2, testID: 'tag-confirm' }}
        footer={
          // plain text inside the glass panel: the new line fades in where the old one was
          step === 2 ? (
            <Animated.View key="retry" entering={textIn()}>
              <Press testID="tag-retry" onPress={() => unlock()} hitSlop={6} style={styles.foot}>
                <Txt v="sub" color={C.text2} align="center">
                  {tx('مش أنا، اختار تاني', 'Not me, pick again')}
                </Txt>
              </Press>
            </Animated.View>
          ) : (
            <Animated.View key="privacy" entering={textIn()} style={styles.foot}>
              <Txt v="cap" color={C.text4} align="center">
                {tx('فيديوك مابيطلعش من موبايلك في الخطوة دي', 'Your video does not leave your phone in this step')}
              </Txt>
            </Animated.View>
          )
        }>
        {step === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
            <Transport playing={playing} time={now} duration={dur} onToggle={toggle} onSeek={seek} onSeekEnd={() => runScan()} />
            <Txt v="cap" color={C.text3} align="center">
              {tx('مش باين كويس؟ حرّك الفيديو ووقّفه على لحظة أوضح', 'Not clear? Scrub to a moment where you stand out')}
            </Txt>
          </View>
        ) : null}

        {step === 1 ? (
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 6 }}>
            <Row justify="space-between" align="flex-end" style={{ marginBottom: 10 }}>
              <Row gap={2} align="flex-end" style={{ direction: 'ltr' }}>
                <Txt v="numL">{pct}</Txt>
                <Txt v="numS" color={C.text3} style={{ fontSize: 16, marginBottom: 7 }}>
                  %
                </Txt>
              </Row>
              <Txt v="cap" color={C.text3} style={{ marginBottom: 9 }}>
                {tx(`${frames} لقطة اتحللت`, `${frames} frames analysed`)}
              </Txt>
            </Row>
            <Meter value={pct} />
          </View>
        ) : null}

        {step === 2 && track ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Well pad={0} radius={24}>
              <Row>
                <Stat value={trackCoverage(track).toFixed(1)} unit={tx('ث', 's')} label={tx('الدايرة معاك', 'Ring on you')} />
                <View style={styles.rule} />
                <Stat value={`${track.length}`} label={tx('لقطة اتحللت', 'Frames analysed')} />
                <View style={styles.rule} />
                <Stat value="0" unit={tx('م.ب', 'MB')} label={tx('اتبعت من موبايلك', 'Sent off device')} />
              </Row>
            </Well>
          </View>
        ) : null}
      </Stage>
    </>
  );
}

/** The box that contains every given box. */
function unionOf(boxes: Rect[]): Rect {
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  boxes.forEach((b) => {
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  });
  return { x: Math.max(0, x0), y: Math.max(0, y0), w: Math.min(1, x1) - Math.max(0, x0), h: Math.min(1, y1) - Math.max(0, y0) };
}

function Stat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  const { C } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 10 }}>
      <Row gap={3} align="flex-end" style={{ direction: 'ltr' }}>
        <Txt v="numS" style={{ fontFamily: F.light, fontSize: 24, lineHeight: 30 }}>
          {value}
        </Txt>
        {unit ? (
          <Txt v="cap" color={C.text3} style={{ marginBottom: 4 }}>
            {unit}
          </Txt>
        ) : null}
      </Row>
      <Txt v="cap" color={C.text3} align="center" numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  foot: { height: 40, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  rule: { width: StyleSheet.hairlineWidth * 2, height: 34, backgroundColor: C.line },
}));
