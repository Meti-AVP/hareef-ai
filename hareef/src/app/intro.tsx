import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolateColor, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MARK_FILM, MARK_GEO, MARK_RING, MARK_SPHERE, OPENING } from '@/features/arrival/assets';
import { Vignette } from '@/features/arrival/Vignette';
import { useI18n } from '@/i18n';
import { useApp } from '@/store';
import { ease, haptic, spring, useTheme } from '@/theme';
import { Ambient, Glass, GlassPill, irisPush, LimeButton, Press, Rise, Row, Screen, Txt, Wordmark } from '@/ui';

/**
 * The full opening plays once per launch (every cold start of a signed-out app gets it, which is what a demo
 * wants); coming back to this screen in the same launch, after signing out, gets the short logo animation.
 */
let opened = false;

/** diameter of the ring once the symbol has settled */
const RING = 156;
const WORDMARK_H = 60;

const BEATS = [
  { ar: 'ارفع ماتشك', en: 'Upload your match', subAr: 'كام دقيقة من ماتش حقيقي وانت باين فيه', subEn: 'A few minutes of a real match, with you in it' },
  { ar: 'محللين معتمدين يقيّموك', en: 'Certified analysts rate you', subAr: '24 مهارة وسكور واحد يقول انت فين', subEn: '24 skills and one Score that says where you stand' },
  { ar: 'الأندية تشوفك', en: 'Clubs see you', subAr: 'اختبارات حقيقية في أندية موثّقة', subEn: 'Real trials at verified clubs' },
];

/**
 * The opening. A short film plays once and ends looking straight down at the ball in the centre circle; the
 * circle lights up as the ring, the ball rises into the sphere, and the symbol settles upward. Then the name
 * rises, three beats say what the app does, and the controls slide in. Tapping anywhere skips the film.
 * The demo pill is on screen from the first frame. Coming back in the same launch gets the short logo animation instead.
 * The language is one small glass circle at the top trailing corner (UX_SIMPLIFY I1); the mark sits on matte, no
 * light behind it (I2). The money promise lives on the phone step, where the worry is (I3).
 */
export default function Intro() {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { tx, lang, end } = useI18n();
  const { C } = useTheme();
  const setLang = useApp((s) => s.setLang);

  const [seen] = useState(() => opened);
  const [filmOn, setFilmOn] = useState(true);
  const [title, setTitle] = useState(false);
  const ended = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // layout of the settled screen
  const bottomPad = Math.max(insets.bottom, 12) + 8;
  /** where the beats block may end: above the demo pill and the button */
  const trustTop = H - bottomPad - 56 - 12 - 46 - 18 - 22;
  const topEdge = insets.top + 6 + 46;
  const blockH = RING + 30 + WORDMARK_H + 10 + 36 + 34 + 86;
  const blockTop = Math.max(topEdge + 24, (topEdge + trustTop) / 2 - blockH / 2);
  const restY = blockTop + RING / 2;

  // the film frame on this screen, and where it leaves the ring and the ball
  const film = seen ? MARK_FILM : OPENING;
  const RING_MID = (RING * MARK_GEO.mid) / MARK_GEO.ring; // the middle of the ring's stroke: that is what lands on the painted circle
  const DW = seen ? RING_MID / film.circle : film.scale ? W * film.scale : Math.max(W, H * film.aspect);
  const DH = DW / film.aspect;
  const frameY = seen ? restY : H / 2;
  const endX = W / 2 + (film.cx - 0.5) * DW;
  const endY = frameY + (film.cy - 0.5) * DH;
  const k0 = (film.circle * DW) / RING_MID; // scale of the symbol when it takes over from the film
  const S = RING / MARK_GEO.ring; // layer image size at rest
  const ball0 = Math.min(1, (film.ball * DW) / (MARK_GEO.sphere * S * k0)); // the ball in the film against the sphere of the symbol
  const moving = !film.video; // only a still so far: it is moved like a camera
  const cut = film.end === 'cut';

  const vid = useSharedValue(1);
  const still = useSharedValue(0); // the held last frame stays dark until it is needed, so it can never flash before the film paints
  const drift = useSharedValue(moving ? 0 : 1);
  const ringIn = useSharedValue(0);
  const ballIn = useSharedValue(0);
  const grow = useSharedValue(cut ? 1 : 0);
  const settle = useSharedValue(0);
  const ctl = useSharedValue(0);

  /** the name, the beats and the controls */
  const reveal = useCallback(
    (at: number) => {
      timers.current.push(setTimeout(() => setTitle(true), at));
      ctl.value = withDelay(at + 680, withSpring(1, spring.flow));
    },
    [ctl],
  );

  /** the film hands the screen to the symbol */
  const handover = useCallback(
    (skipped: boolean) => {
      if (ended.current) return;
      ended.current = true;
      opened = true;
      useApp.getState().setIntroSeen();
      const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
      const d = skipped ? 260 : 0;
      let settleAt: number;
      if (cut) {
        // the logo film already ends on the symbol: bring the layers in over it, then let it go
        ringIn.value = withTiming(1, { duration: 200 });
        ballIn.value = withTiming(1, { duration: 200 });
        vid.value = withDelay(200, withTiming(0, { duration: 240 }));
        settleAt = 420;
      } else {
        // straight down on the ball in the centre circle: the circle lights up as the ring,
        // the ball rises into the sphere, the grass falls to black
        if (moving) {
          // skipped while the still was drifting: finish the move quickly, then let it go
          drift.value = withTiming(1, { duration: 260 });
          still.value = withSequence(withTiming(1, { duration: 200 }), withDelay(d + 60, withTiming(0, { duration: 900, easing: ease.inOut })));
        } else {
          // the film gives way to its own last frame (a skip jumps there), which then falls to black
          still.value = 1;
          still.value = withDelay(d + 260, withTiming(0, { duration: 900, easing: ease.inOut }));
          vid.value = withTiming(0, { duration: skipped ? 260 : 60 });
        }
        ringIn.value = withDelay(d, withTiming(1, { duration: 700, easing: ease.inOut }));
        ballIn.value = withDelay(d + 80, withTiming(1, { duration: 380 }));
        grow.value = withDelay(d + 220, withTiming(1, { duration: 950, easing: ease.inOut }));
        settleAt = d + 1150;
      }
      later(() => haptic.light(), settleAt);
      settle.value = withDelay(settleAt, withSpring(1, spring.cine));
      later(() => setFilmOn(false), settleAt + 1000);
      if (!seen) reveal(settleAt + 520);
    },
    [cut, seen, reveal, vid, still, drift, ringIn, ballIn, grow, settle],
  );

  useEffect(() => {
    const pending = timers.current;
    if (seen) reveal(320);
    if (moving) {
      // the floodlights come on and the camera sinks toward the centre circle
      still.value = withTiming(1, { duration: 800, easing: ease.out });
      drift.value = withTiming(1, { duration: film.ms, easing: ease.inOut });
      pending.push(setTimeout(() => handover(false), film.ms));
    }
    return () => pending.forEach(clearTimeout);
  }, [seen, moving, film.ms, reveal, handover, still, drift]);

  const vidStyle = useAnimatedStyle(() => ({ opacity: vid.value }));
  const stillStyle = useAnimatedStyle(() => ({ opacity: still.value, transform: [{ scale: 1.24 - drift.value * 0.24 }] }));
  const markStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - settle.value) * (endX - W / 2) }, { translateY: (1 - settle.value) * (endY - restY) }, { scale: k0 + (1 - k0) * settle.value }],
  }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: ringIn.value }));
  // the ring's own haze must melt into black, but only once the grass under it has gone: over the grass a
  // black edge would read as a dark disc around the ring
  const meltStyle = useAnimatedStyle(() => ({ opacity: 1 - still.value }));
  const sphereStyle = useAnimatedStyle(() => ({ opacity: ballIn.value, transform: [{ scale: ball0 + (1 - ball0) * grow.value }] }));
  const ambientStyle = useAnimatedStyle(() => ({ opacity: ctl.value }));
  const langStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (ctl.value - 1) * (insets.top + 90) }] }));
  const other = lang === 'ar' ? 'en' : 'ar';
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - ctl.value) * 68 }] }));
  const startStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - ctl.value) * 190 }] }));

  const frame = { position: 'absolute' as const, left: (W - DW) / 2, top: frameY - DH / 2, width: DW, height: DH };

  return (
    <Screen top={false} ambient={false}>
      {/* the film; under it its last frame, held while the symbol takes over */}
      {filmOn && film.still ? (
        <Animated.View pointerEvents="none" style={[frame, stillStyle]}>
          <Image source={film.still} contentFit="cover" style={StyleSheet.absoluteFill} />
          {film.melt ? <Vignette clear={0.37} color={C.bg} style={{ left: -2, right: -2, top: -2, bottom: -2 }} /> : null}
        </Animated.View>
      ) : null}
      {filmOn && film.video ? (
        <Animated.View pointerEvents="none" style={[frame, { backgroundColor: C.bg }, vidStyle]}>
          <Film source={film.video} ms={film.ms} onEnd={() => handover(false)} />
          {film.melt ? <Vignette clear={0.4} color={C.bg} style={{ left: -2, right: -2, top: -2, bottom: -2 }} /> : null}
        </Animated.View>
      ) : null}

      {/* the symbol: takes over exactly where the film left the circle and the ball, then settles */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (W - S) / 2, top: restY - S / 2, width: S, height: S }, markStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: S / 2, overflow: 'hidden' }, ringStyle]}>
          <Image source={MARK_RING} contentFit="contain" style={StyleSheet.absoluteFill} />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, meltStyle]}>
            <Vignette clear={0.4} color={C.bg} style={{ left: -1, right: -1, top: -1, bottom: -1 }} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, sphereStyle]}>
          <Image source={MARK_SPHERE} contentFit="contain" style={StyleSheet.absoluteFill} />
        </Animated.View>
      </Animated.View>

      {title ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, ambientStyle]}>
          <Ambient />
        </Animated.View>
      ) : null}

      {title ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: blockTop + RING + 30, alignItems: 'center' }}>
          {/* the name, the line and the beats are plain text and images: they rise and fade (no glass in them) */}
          <Rise fade from={26}>
            <Wordmark height={WORDMARK_H} />
          </Rise>
          <Rise fade i={3} style={{ marginTop: 10 }}>
            <Txt v="title" align="center">
              {tx('ورّيهم إنك حرّيف', 'Show them you can play')}
            </Txt>
          </Rise>
          <Rise fade i={7} style={{ marginTop: 34, alignSelf: 'stretch' }}>
            <Beats />
          </Rise>
        </View>
      ) : null}

      {/* tap anywhere to skip the film */}
      {filmOn && !title && !seen ? <Pressable testID="intro-skip" accessibilityLabel={tx('تخطّي', 'Skip')} onPress={() => handover(true)} style={StyleSheet.absoluteFill} /> : null}

      {/* controls: glass and lime never fade, they slide in from the edges */}
      <Animated.View style={[{ position: 'absolute', top: insets.top + 6 }, end(16), langStyle]}>
        {/* one tap switches the whole app; it shows the language it switches to */}
        <Press testID="intro-lang" accessibilityLabel={other === 'en' ? 'English' : 'عربي'} hitSlop={8} feedback="tap" onPress={() => setLang(other)}>
          <Glass interactive radius={22} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="label" align="center" color={C.text}>
              {other === 'en' ? 'EN' : 'ع'}
            </Txt>
          </Glass>
        </Press>
      </Animated.View>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: bottomPad }}>
        <Animated.View style={[{ alignSelf: 'center', marginBottom: 12 }, pillStyle]}>
          <GlassPill
            testID="intro-demo"
            icon="play.fill"
            label={tx('جرّب كـ يوسف', 'Try as Youssef')}
            onPress={(e) => {
              useApp.getState().startDemo();
              irisPush('/(tabs)', e, { replace: true });
            }}
          />
        </Animated.View>
        <Animated.View style={startStyle}>
          <LimeButton testID="intro-start" label={tx('ابدأ', 'Get started')} onPress={(e) => irisPush('/auth', e)} />
        </Animated.View>
      </View>
    </Screen>
  );
}

/**
 * Plays once, muted, and reports the end. A failure counts as the end, and so does a film that never starts
 * (4 s) or stops moving (2 s): the watchdog follows the film's own clock, so a slow start never cuts it short.
 */
function Film({ source, ms, onEnd }: { source: number; ms: number; onEnd: () => void }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    p.muted = true;
    p.timeUpdateEventInterval = 0.25;
    p.play();
  });
  const end = useRef(onEnd);
  const moved = useRef({ at: 0, time: 0 }); // when the film's clock last advanced, and to where
  useEffect(() => {
    end.current = onEnd;
  });
  useEventListener(player, 'playToEnd', () => end.current());
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') end.current();
    if (status === 'readyToPlay' && !player.playing) player.play();
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (currentTime > moved.current.time) moved.current = { at: Date.now(), time: currentTime };
    if (currentTime >= ms / 1000 - 0.04) end.current();
  });
  useEffect(() => {
    // On the web a player can only start once its view exists, so play() in the setup above does nothing there:
    // start it again now that the view is mounted (a second play() on the phone is harmless).
    player.play();
    const born = Date.now();
    const watch = setInterval(() => {
      const m = moved.current;
      if (m.time <= 0 ? Date.now() - born > 4000 : Date.now() - m.at > 2000) end.current();
    }, 500);
    return () => clearInterval(watch);
  }, [player]);
  return <VideoView player={player} nativeControls={false} contentFit="cover" allowsPictureInPicture={false} fullscreenOptions={{ enable: false }} playsInline style={StyleSheet.absoluteFill} />;
}

/** What the app does, one beat after another in the same place. Tap to step through again. */
function Beats() {
  const { tx } = useI18n();
  const [i, setI] = useState(0);
  const auto = useRef(true);
  const pos = useSharedValue(0);
  useEffect(() => {
    const a = setTimeout(() => auto.current && setI(1), 2500);
    const b = setTimeout(() => auto.current && setI(2), 4900);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  useEffect(() => {
    pos.value = withSpring(i, spring.flow);
  }, [i, pos]);
  return (
    <Press
      testID="intro-beats"
      scale={0.98}
      onPress={() => {
        auto.current = false;
        setI((v) => (v + 1) % BEATS.length);
      }}
      style={{ paddingVertical: 6 }}>
      <Row gap={7} justify="center">
        {BEATS.map((b, k) => (
          <BeatDot key={b.en} k={k} pos={pos} />
        ))}
      </Row>
      <View style={{ height: 62, marginTop: 12 }}>
        {BEATS.map((b, k) => (
          <Beat key={b.en} k={k} pos={pos} title={tx(b.ar, b.en)} sub={tx(b.subAr, b.subEn)} />
        ))}
      </View>
    </Press>
  );
}

/**
 * The step dots of the beats, driven by the same position as the beats themselves: the long lime dot travels
 * with the text instead of jumping (the kit's StepDots, made continuous).
 */
function BeatDot({ k, pos }: { k: number; pos: SharedValue<number> }) {
  const { C } = useTheme();
  const quiet = C.text4;
  const signal = C.lime;
  const a = useAnimatedStyle(() => {
    const here = Math.max(0, 1 - Math.abs(pos.value - k));
    const lit = Math.min(1, Math.max(0, pos.value - k + 1));
    return { width: 6 + here * 12, backgroundColor: interpolateColor(lit, [0, 1], [quiet, signal]) };
  });
  return <Animated.View style={[{ height: 6, borderRadius: 3 }, a]} />;
}

function Beat({ k, pos, title, sub }: { k: number; pos: SharedValue<number>; title: string; sub: string }) {
  const { C } = useTheme();
  const a = useAnimatedStyle(() => {
    const d = pos.value - k;
    return { opacity: Math.max(0, 1 - Math.abs(d) * 1.7), transform: [{ translateY: -d * 22 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', paddingHorizontal: 24, opacity: k === 0 ? 1 : 0 }, a]}>
      <Txt v="heading" align="center" numberOfLines={1}>
        {title}
      </Txt>
      <Txt v="sub" color={C.text2} align="center" numberOfLines={1} style={{ marginTop: 2 }}>
        {sub}
      </Txt>
    </Animated.View>
  );
}
