import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type Href, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CLUB_BY_ID } from '@/data/clubs';
import { POSITION_BY_ID } from '@/data/geo';
import { OPP_BY_ID } from '@/data/opportunities';
import { LEVELS, PRO_THRESHOLD, SKILL_BY_ID } from '@/data/skills';
import { MePlayerRow } from '@/features/look/MeEntry';
import { FIGURE_FRAME, FIGURE_TURN, posterOf } from '@/features/me/art';
import { CountTxt, Dot, Group, LinkRow, PlusTag, ProMeter, SectionHead, to100 } from '@/features/me/bits';
import { APP_GOOD, APP_STATUS, POST_STATUS } from '@/features/me/copy';
import { Khatam } from '@/features/me/Ornament';
import { useSeen } from '@/features/me/seen';
import { ScoreRing } from '@/features/me/StageRing';
import { Turntable } from '@/features/me/Turntable';
import { useI18n } from '@/i18n';
import { REPORT_MIN_SKILLS, skillsTotal, strongest } from '@/logic/me/derive';
import { useApp } from '@/store';
import { captionOf, usePlayer } from '@/store/selectors';
import { makeStyles, PAD, useTheme } from '@/theme';
import type { Post } from '@/types';
import { Crest, Glass, GlassCircle, HScroll, Icon, irisPush, LimeButton, Panel, Press, Rise, Row, Screen, TABBAR_HEIGHT, Txt, Well, Window, withAlpha } from '@/ui';

/**
 * Me: the player's own stage. The figure stands in the ring that is his Score; under it his nameplate (it opens the
 * player card), his strongest skills, his matches, and two rows. One control on the stage (settings), no button:
 * the nameplate is what you tap (docs/UX_SIMPLIFY.md 3.7). Pearl: the stage is the screen's one petrol window.
 */
export default function Me() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { tx, L, lang, isRTL, forwardChevron, start, end } = useI18n();
  const { C, isLight } = useTheme();
  const s = useStyles();
  const p = usePlayer();
  const skills = useApp((st) => st.skills);
  const posts = useApp((st) => st.posts);
  const applications = useApp((st) => st.applications);
  const isPlus = useApp((st) => st.isPlus);
  /** "drag to turn" is shown on the first visit only, and goes as soon as he turns the figure */
  const turnSeen = useSeen((st) => st.turnHint);
  const see = useSeen((st) => st.see);
  const [hint, setHint] = useState(!turnSeen);
  useEffect(() => {
    if (!turnSeen) see('turnHint');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const level = LEVELS[p.level - 1];
  const name = (lang === 'en' && p.profile.nameEn) || p.profile.name || tx('لاعب جديد', 'New player');
  const pos = p.profile.positions[0] ? POSITION_BY_ID[p.profile.positions[0]] : undefined;
  const where = [pos ? L(pos.name) : null, p.governorate ? L(p.governorate.name) : null].filter(Boolean).join(' · ');
  const top3 = useMemo(() => strongest(skills, p.line, 3), [skills, p.line]);
  const total = skillsTotal(p.line);

  // the stage: the rendered frame is black to its edges, so it is laid larger than its box and only black is lost.
  // From his head to the end of the floor reflection fills the stage; the ring lies where the render put it.
  // Pearl: the same stage inside the petrol window, 8 in from each side (1.5 of gold rim).
  const stageH = skills.length ? Math.min(480, Math.round(height * 0.555)) : Math.round(height * 0.44);
  const boxW = isLight ? width - 16 - 3 : width;
  const figH = stageH - 62;
  const frameH = Math.min((figH + 8) / (FIGURE_FRAME.bottom - FIGURE_FRAME.top), boxW / FIGURE_TURN[0].ratio);
  const frameW = frameH * FIGURE_TURN[0].ratio;
  const frame = { position: 'absolute' as const, top: (isLight ? 14 : 6) - FIGURE_FRAME.top * frameH, left: (boxW - frameW) / 2, width: frameW, height: frameH };
  const floorY = frame.top + FIGURE_FRAME.ring.cy * frameH;

  const best = applications.find((a) => APP_GOOD.includes(a.status)) ?? applications[0];
  const bestClub = best ? CLUB_BY_ID[OPP_BY_ID[best.opportunityId]?.clubId] : undefined;
  const appsLine = !applications.length
    ? tx('لسه ما قدّمتش على فرصة', 'No applications yet')
    : [String(applications.length), best ? L(APP_STATUS[best.status]) : null, bestClub ? L(bestClub.name) : null].filter(Boolean).join(' · ');
  const reportReady = skills.length >= REPORT_MIN_SKILLS;

  const stage = (
    <>
      {/* Pearl: gold line work behind the figure, on the side of the window that holds no words */}
      <Khatam size={220} style={[{ position: 'absolute', top: 60 }, end(-20)]} />
      {/* the frames are rendered on black; on the petrol window the black gives way and the figure stays */}
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, isLight ? BLEND : null]}>
        <Turntable testID="me-figure" frames={FIGURE_TURN.map((f) => f.src)} onFirstSpin={() => setHint(false)} style={frame} />
        {/* the ring he stands in is his Score: lit as far round as the number, the rest of the tube unlit */}
        {p.score ? <ScoreRing width={frameW} height={frameH} score={p.score} style={frame} /> : null}
      </View>
      {p.score ? (
        <View pointerEvents="none" style={[{ position: 'absolute', top: floorY - 150 }, start(PAD + 4)]}>
          <CountTxt v="numXL" value={p.score} delay={300} duration={1700} color={isLight ? C.goldHi : C.onImage} />
          <Txt v="track" color={isLight ? C.onImage2 : C.text3} style={{ marginTop: -6 }}>
            SCORE
          </Txt>
        </View>
      ) : null}
      <Rise>
        <Row justify="flex-end" style={{ paddingHorizontal: isLight ? 12 : 16, paddingTop: isLight ? 12 : 6 }}>
          <GlassCircle icon="gearshape" testID="me-settings" label={tx('الإعدادات', 'Settings')} onPress={(e) => irisPush('/settings', e)} />
        </Row>
      </Rise>
      {/* the hint is plain text (no glass), so it may fade away once he has turned the figure */}
      {FIGURE_TURN.length > 1 && hint ? (
        <Animated.View exiting={FadeOut.duration(320)} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: stageH - 50 }}>
          <Row gap={6} justify="center">
            <Icon name="rotate.3d" size={13} color={isLight ? C.onImage2 : C.text3} />
            <Txt v="cap" color={isLight ? C.onImage2 : C.text3}>
              {tx('اسحب ولفّه', 'Drag to turn')}
            </Txt>
          </Row>
        </Animated.View>
      ) : null}
    </>
  );

  return (
    // Night: no ambient arcs, the stage is a rendered picture that is black to its edges and must meet pure black
    <Screen ambient={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: TABBAR_HEIGHT + insets.bottom + 70 }}>
        {isLight ? <Window style={{ height: stageH, marginHorizontal: 8, marginTop: 4 }}>{stage}</Window> : <View style={{ height: stageH }}>{stage}</View>}

        {/* the nameplate: who he is; tapping it opens his card */}
        <Rise i={1} style={{ paddingHorizontal: PAD, marginTop: isLight ? 12 : -30 }}>
          <Panel interactive radius={32} pad={0}>
            <Press testID="me-card" scale={0.99} onPress={(e) => irisPush(p.basicComplete ? '/player-card' : '/setup', e)} style={{ padding: 20 }}>
              <Row gap={12}>
                <View style={{ flex: 1 }}>
                  <Txt v="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {name}
                  </Txt>
                  <Txt v="sub" color={C.text2} numberOfLines={1}>
                    {where || tx('كمّل بروفايلك الأول', 'Finish your profile first')}
                  </Txt>
                  {/* room for the level line, which lies over this spot as its own way in */}
                  <View style={{ height: 29 }} />
                </View>
                <Icon name={forwardChevron} size={14} color={C.text3} />
              </Row>
            </Press>
            {/* the level line opens the levels (a sibling of the card press, never inside it) */}
            <Press testID="me-level" scale={0.97} onPress={(e) => irisPush(p.basicComplete ? '/levels' : '/setup', e)} style={[{ position: 'absolute', bottom: 8, height: 44, justifyContent: 'center' }, start(20)]}>
              <Row gap={8}>
                <Txt v="sub" color={C.text2}>
                  {tx(`${level.name.ar} · المستوى ${p.level}`, `${level.name.en} · Level ${p.level}`)}
                </Txt>
                <Row gap={4}>
                  {LEVELS.map((l) => (
                    <Dot key={l.level} on={l.level <= p.level} size={6} />
                  ))}
                </Row>
              </Row>
            </Press>
          </Panel>
        </Rise>

        {/* skills: the strongest three */}
        <Rise i={2} style={{ paddingHorizontal: PAD, marginTop: 24 }}>
          <SectionHead title={tx('أقوى مهاراتك', 'Your strongest')} link={top3.length ? tx(`الـ ${total} مهارة`, `All ${total} skills`) : undefined} testID="me-skills-all" onLink={(e) => irisPush('/skills', e)} />
          {top3.length ? (
            <Press testID="me-skills" scale={0.985} onPress={(e) => irisPush('/skills', e)}>
              <Panel interactive radius={28} pad={8}>
                <Row gap={8}>
                  {top3.map((sk, i) => {
                    const v = to100(sk.value);
                    return (
                      <Well key={sk.skillId} pad={12} style={{ flex: 1, height: 136 }}>
                        <CountTxt v="numL" value={v} delay={350 + i * 130} />
                        <Row gap={6}>
                          {i === 0 ? <Dot on size={6} /> : null}
                          <Txt v="sub" color={i === 0 ? C.text : C.text2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flexShrink: 1 }}>
                            {L(SKILL_BY_ID[sk.skillId].name)}
                          </Txt>
                        </Row>
                        <View style={{ flex: 1 }} />
                        <ProMeter value={v} delay={350 + i * 130} />
                      </Well>
                    );
                  })}
                </Row>
                <Row gap={8} justify="center" style={{ paddingTop: 8, paddingBottom: 4 }}>
                  <View style={s.tick} />
                  <Txt v="cap" color={C.text3}>
                    {tx(`خط المحترف ${PRO_THRESHOLD}`, `Pro line ${PRO_THRESHOLD}`)}
                  </Txt>
                </Row>
              </Panel>
            </Press>
          ) : (
            <Panel radius={28} pad={20}>
              <Txt v="label">{tx('مهاراتك هتظهر هنا', 'Your skills will show here')}</Txt>
              <Txt v="sub" color={C.text2} style={{ marginTop: 4 }}>
                {tx(`ارفع ماتش والمحللين هيقيّموا ${total} مهارة.`, `Upload a match and analysts rate ${total} skills.`)}
              </Txt>
              <LimeButton testID="me-upload" label={tx('ارفع أول ماتش', 'Upload your first match')} icon="video" style={{ marginTop: 16 }} onPress={(e) => irisPush(p.basicComplete ? '/upload' : '/setup', e)} />
            </Panel>
          )}
        </Rise>

        {/* his matches */}
        {posts.length ? (
          <Rise i={3} style={{ marginTop: 24 }}>
            <SectionHead title={tx('ماتشاتك', 'Your matches')} link={tx('ارفع', 'Upload')} testID="me-videos-add" onLink={(e) => irisPush('/upload', e)} style={{ paddingHorizontal: PAD }} />
            <HScroll gap={12} testID="me-videos">
              {posts.map((post) => (
                <VideoTile key={post.id} post={post} />
              ))}
            </HScroll>
          </Rise>
        ) : null}

        {/* rows: his 3D player, his applications, and the one standing way into Plus (docs/UX_SIMPLIFY.md M8) */}
        <Rise i={4} style={{ paddingHorizontal: PAD, marginTop: 24 }}>
          <Group>
            <MePlayerRow />
            <LinkRow
              testID="me-applications"
              title={tx('تقديماتك', 'Your applications')}
              sub={appsLine}
              dot={!!best && APP_GOOD.includes(best.status)}
              leading={
                applications.length ? (
                  <Row style={{ width: 28 + (Math.min(applications.length, 3) - 1) * 18 }}>
                    {applications.slice(0, 3).map((a, i) => (
                      <Glass key={a.id} radius={14} style={[s.crest, i ? (isRTL ? { marginRight: -10 } : { marginLeft: -10 }) : null]}>
                        <Crest id={OPP_BY_ID[a.opportunityId]?.clubId ?? ''} size={22} />
                      </Glass>
                    ))}
                  </Row>
                ) : undefined
              }
              onPress={(e) => (applications.length ? irisPush('/applications', e) : router.navigate('/(tabs)/opportunities'))}
            />
            <LinkRow
              testID="me-plus"
              title={tx('حرّيف بلس', 'Hareef Plus')}
              sub={isPlus ? (reportReady ? tx('تقريرك جاهز تبعته لأي نادي', 'Your report is ready for any club') : tx('اشتراكك شغّال', 'Your membership is active')) : tx('التقرير الكامل والمقارنات', 'The full report and comparisons')}
              trailing={<PlusTag />}
              onPress={(e) => (isPlus ? irisPush('/report', e) : irisPush('/plus', e, { rim: C.plus }))}
            />
          </Group>
        </Rise>
      </ScrollView>
    </Screen>
  );
}

/** "lighten" blend: the black of the render gives way to the window under it, the figure keeps its own light (RN 0.77+ and the web). */
const BLEND = { mixBlendMode: 'lighten' } as ViewStyle;

/** A frame of his match. The words sit on the picture's own shade, in the light colours of text on imagery. */
function VideoTile({ post }: { post: Post }) {
  const { tx, L, lang, end } = useI18n();
  const { C, isLight } = useTheme();
  const s = useStyles();
  const rated = post.status === 'rated' && !!post.rating;
  const waiting = post.status === 'needs_tag';
  const bad = post.status === 'dismissed';
  const meta = [rated ? tx(`${post.rating!.overall.toFixed(1)} من 5`, `${post.rating!.overall.toFixed(1)} of 5`) : L(POST_STATUS[post.status]), post.kind === 'match' ? tx('ماتش', 'Match') : tx('تمرين', 'Training')].join(' · ');
  return (
    <View style={{ width: 236 }}>
      <Press testID={`me-video-${post.id}`} scale={0.97} onPress={(e) => irisPush(`/video/${post.id}` as Href, e)}>
        <View style={s.video}>
          <Image source={posterOf(post.video)} contentFit="cover" style={StyleSheet.absoluteFill} />
          <LinearGradient pointerEvents="none" colors={[withAlpha(C.ink, 0), withAlpha(C.ink, 0.62)]} style={s.shade} />
          <View style={{ flex: 1 }} />
          <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
            <Txt v="label" color={C.onImage} numberOfLines={1}>
              {captionOf(post, lang)}
            </Txt>
            <Row gap={6}>
              {rated ? null : <Dot on size={6} color={bad ? C.alert : waiting ? (isLight ? C.goldHi : C.lime) : C.onImage2} />}
              <Txt v="cap" color={C.onImage2} numberOfLines={1}>
                {meta}
              </Txt>
            </Row>
          </View>
        </View>
      </Press>
      {rated ? <GlassCircle icon="sparkles" size={36} testID={`me-reveal-${post.id}`} label={tx('شوف التقييم تاني', 'Replay the reveal')} style={[{ position: 'absolute', top: 8 }, end(8)]} onPress={(e) => irisPush(`/reveal/${post.id}` as Href, e)} /> : null}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  video: { height: 158, borderRadius: 20, overflow: 'hidden', backgroundColor: C.base, borderWidth: 1, borderColor: C.line },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '64%' },
  crest: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 2, height: 12, borderRadius: 1, backgroundColor: C.text },
}));

