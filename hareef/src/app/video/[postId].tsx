import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { type Href, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer } from 'expo-video';
import { useState } from 'react';
import { type GestureResponderEvent, Platform, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isDemoVideo, videoSource } from '@/data/media';
import { SKILL_BY_ID, to100 } from '@/data/skills';
import { ClipStage } from '@/features/video/ClipStage';
import { captionOf } from '@/store/selectors';
import { JourneyList, type JourneyPoint, JourneyRing } from '@/features/video/Journey';
import { type Rect, YouRing } from '@/features/video/overlays';
import { clock, usePlayhead } from '@/features/video/playhead';
import { textIn, textOut, useSpringTo, useStay } from '@/features/video/Smooth';
import { useI18n } from '@/i18n';
import { DEMO_CLIP_BY_KEY } from '@/logic/video/demoClips';
import { cancelUpload, rateNow } from '@/logic/video/pipeline';
import { useUpload } from '@/logic/video/uploadStore';
import { demoTrackFor } from '@/services/ai/tagging';
import { boxAt } from '@/services/ai/tracker';
import { useApp } from '@/store';
import { F, makeStyles, PAD, spring, useTheme } from '@/theme';
import type { Post } from '@/types';
import { Collapse } from '@/features/opps/parts';
import { ActionSheet, ConfirmSheet, Glass, GlassCircle, Hairline, Icon, irisBack, irisPush, LimeButton, Mark, Meter, Panel, Press, Rise, Row, Screen, type SheetAction, toast, TopBar, TopScrim, Txt, useTopScrim, Well, withAlpha } from '@/ui';

const HERO_H = 318;

/** One video: the clip with the ring on the player, where it is on its way to a rating, and what to do next. */
export default function VideoRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const post = useApp((s) => s.posts.find((p) => p.id === postId));
  const { tx } = useI18n();
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  if (!post) {
    return (
      <Screen top={false}>
        <TopBar />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 6 }}>
          <Mark size={54} ring={C.text4} ball={C.text3} />
          <Txt v="heading" align="center" style={{ marginTop: 14 }}>
            {tx('الفيديو مش موجود', 'Video not found')}
          </Txt>
          <Txt v="sub" color={C.text2} align="center">
            {tx('يمكن اتمسح. ارفع ماتش جديد وابدأ من الأول.', 'It may have been deleted. Upload a new match and start again.')}
          </Txt>
        </View>
        <LimeButton testID="video-upload" label={tx('ارفع ماتش', 'Upload a match')} icon="video" onPress={(e) => irisPush('/upload', e, { replace: true })} style={{ marginHorizontal: PAD, marginBottom: Math.max(insets.bottom, 12) + 8 }} />
      </Screen>
    );
  }
  return <VideoDetail key={post.id} post={post} />;
}

function VideoDetail({ post }: { post: Post }) {
  const { tx, L, lang, date, backChevron } = useI18n();
  const { C } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const removePost = useApp((s) => s.removePost);
  const fresh = useUpload((s) => s.revealPostId === post.id);
  const uploadingThis = useUpload((s) => s.postId === post.id && s.phase !== 'idle' && s.phase !== 'ready');
  const uploadPct = useUpload((s) => Math.round(s.progress * 100));
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);

  const player = useVideoPlayer(videoSource(post.video), (pl) => {
    pl.loop = true;
    pl.muted = true;
    pl.play();
  });
  const head = usePlayhead(player);
  const track = post.track ?? (post.tagged && isDemoVideo(post.video) ? demoTrackFor(post.video) : undefined);
  const zoom = useSharedValue(1);
  const lock = useSharedValue(1);
  const ping = useSharedValue(1);
  const full = useSharedValue(1);
  const focus = useDerivedValue<Rect | null>(() => (track ? boxAt(track, head.time.value) : null), [track]);

  // DEMO: the analyst answers when asked (two short beats so it reads as someone working), not on a hidden timer
  const [analyst, setAnalyst] = useState<'idle' | 'watching' | 'writing'>('idle');
  const scrim = useTopScrim(HERO_H - insets.top - 110);
  const playAnalyst = () => {
    if (analyst !== 'idle') return;
    setAnalyst('watching');
    setTimeout(() => setAnalyst('writing'), 1300);
    setTimeout(() => {
      rateNow(post.id);
      setAnalyst('idle');
    }, 2600);
  };

  const match = post.kind === 'match';
  const rating = post.rating;
  const rated = post.status === 'rated' && !!rating;
  const at = !match ? 1 : post.status === 'uploading' || post.status === 'processing' ? 0 : post.status === 'needs_tag' || post.status === 'tagging' ? 1 : post.status === 'rated' ? 3 : 2;
  const done = !match || post.status === 'rated';
  const pair = (i: number, did: string, doing: string) => (i < at || (done && i === at) ? did : doing);
  const points: JourneyPoint[] = match
    ? [
        { label: pair(0, tx('اترفع', 'Uploaded'), tx('بيترفع', 'Uploading')), meta: date(post.createdAt) },
        { label: pair(1, tx('انت متعلّم فيه', 'You are tagged'), tx('علّم نفسك', 'Tag yourself')), meta: at > 1 ? tx('الموديل على موبايلك', 'Model on your phone') : tx('دوسة واحدة', 'One tap') },
        { label: pair(2, tx('المحللين شافوه', 'Analysts watched it'), tx('مع المحللين', 'With the analysts')), meta: at > 2 && rating ? L(rating.analyst).split(' · ')[0] : tx('بيتفرجوا دلوقتي', 'Watching now') },
        { label: pair(3, tx('اتقيّم', 'Rated'), tx('التقييم', 'Rating')), meta: rating ? date(rating.ratedAt) : undefined },
      ]
    : [
        { label: tx('اترفع', 'Uploaded'), meta: date(post.createdAt) },
        { label: tx('في بروفايلك', 'On your profile'), meta: tx('الأندية شايفاه', 'Clubs can see it') },
      ];

  const story =
    post.status === 'dismissed' ? tx('المحللين ماقدروش يقيّموا الفيديو ده. ارفع ماتش أوضح وانت باين فيه.', 'The analysts could not rate this one. Upload a clearer match where you are visible.')
    : !match ? tx('فيديوهات التمرين بتبيّن شغلك للأندية، بس الماتشات هي اللي بتتقيّم وبتزوّد سكورك.', 'Training clips show clubs your work, but only matches get rated and move your Score.')
    : at === 0 ? tx('بنرفع الفيديو. تقدر تكمّل في التطبيق وهنبلّغك.', 'Uploading. Keep using the app, we will let you know.')
    : at === 1 ? tx('علّم نفسك عشان المحللين يعرفوا يقيّموا مين.', 'Tag yourself so the analysts know who to rate.')
    : at === 2 ? tx('المحللين بيتفرجوا على ماتشك. هنبعتلك إشعار أول ما يخلصوا.', 'The analysts are watching your match. We notify you the moment they finish.')
    : fresh ? tx('تقييمك وصل. اكشفه وشوف سكورك بقى كام.', 'Your rating is in. Reveal it and see your new Score.')
    : '';

  const share = async () => {
    const message = tx(`شوف ماتشي على حرّيف: hareef.app/v/${post.id}`, `Watch my match on Hareef: hareef.app/v/${post.id}`);
    try {
      if (Platform.OS === 'web') throw new Error('no share sheet');
      await Share.share({ message });
    } catch {
      await Clipboard.setStringAsync(message).catch(() => {});
      toast({ tone: 'plain', icon: 'checkmark.circle.fill', message: tx('اللينك اتنسخ', 'Link copied') });
    }
  };
  const remove = () => {
    setAsking(false);
    irisBack();
    // the iris covers the screen first, then the video goes
    setTimeout(() => {
      if (useUpload.getState().postId === post.id) cancelUpload();
      removePost(post.id);
      toast({ tone: 'plain', icon: 'trash', message: tx('الفيديو اتمسح', 'Video deleted') });
    }, 420);
  };

  const go = (href: Href, replace = false) => (e: GestureResponderEvent) => irisPush(href, e, { replace });
  const actions: SheetAction[] = [
    { id: 'share', label: tx('شارك', 'Share'), icon: 'square.and.arrow.up', onPress: share },
    ...(rated ? [{ id: 'replay', label: tx('عيد الكشف', 'Replay the reveal'), icon: 'arrow.counterclockwise', onPress: go(`/reveal/${post.id}` as Href) }] : []),
    ...(match && at >= 1 && post.tagged ? [{ id: 'retag', label: tx('علّم نفسك تاني', 'Tag yourself again'), icon: 'scope', onPress: go(`/tagging/${post.id}` as Href) }] : []),
    { id: 'delete', label: tx('امسح الفيديو', 'Delete video'), icon: 'trash', destructive: true, onPress: () => setAsking(true) },
  ];
  const cta: { label: string; icon?: string; onPress?: (e: GestureResponderEvent) => void; disabled?: boolean; tone?: 'lime' | 'white' } =
    post.status === 'dismissed' ? { label: tx('ارفع ماتش تاني', 'Upload another match'), icon: 'video', onPress: go('/upload', true) }
    : !match ? { label: tx('ارفع ماتش عشان تتقيّم', 'Upload a match to get rated'), icon: 'video', onPress: go('/upload') }
    : at === 0 ? { label: uploadingThis ? tx(`بيترفع ${uploadPct}%`, `Uploading ${uploadPct}%`) : tx('بنجهّز الفيديو', 'Preparing the video'), disabled: true }
    : at === 1 ? { label: tx('علّم نفسك', 'Tag yourself'), icon: 'scope', onPress: go(`/tagging/${post.id}` as Href, true) }
    : at === 2 ? { label: tx('ارفع ماتش تاني', 'Upload another match'), icon: 'video', tone: 'white', onPress: go('/upload') }
    : fresh ? { label: tx('اكشف تقييمك', 'Reveal your rating'), icon: 'sparkles', onPress: go(`/reveal/${post.id}` as Href) }
    : { label: tx('شوف مهاراتك', 'See your skills'), onPress: go('/skills') };

  const waiting = match && at === 2;
  const settled = rated && !!rating && !fresh;
  const centre = rated && rating && !fresh ? 'rated' : fresh ? 'ready' : `step-${done ? points.length : at + 1}`;
  const top = rating ? [...rating.skills].sort((a, b) => b.value - a.value).slice(0, 3) : [];
  const dur = isDemoVideo(post.video) ? DEMO_CLIP_BY_KEY[post.video].durationSec : 0;

  return (
    <Screen top={false}>
      <Animated.ScrollView onScroll={scrim.onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + (waiting ? 172 : 120) }}>
        {/* the clip, with the ring on the player */}
        <View style={styles.hero}>
          <ClipStage video={post.video} player={player} width={width} height={HERO_H} zoom={zoom} focus={focus} ambient={false}>
            {(fw, fh) => (track ? <YouRing box={focus} fw={fw} fh={fh} lock={lock} progress={full} ping={ping} /> : null)}
          </ClipStage>
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120 }} />
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 }} />
        </View>

        <Rise fade style={{ paddingHorizontal: PAD + 4, paddingTop: 18 }}>
          <Txt v="heading" numberOfLines={2}>
            {captionOf(post, lang) || tx('ماتش من غير عنوان', 'Untitled match')}
          </Txt>
          <Row gap={14} style={{ marginTop: 4 }}>
            <Txt v="cap" color={C.text3}>
              {match ? tx('ماتش', 'Match') : tx('تمرين', 'Training')}
              {dur ? ` · ${clock(dur)}` : ''}
            </Txt>
            {post.views ? (
              <Row gap={4}>
                <Icon name="eye" size={13} color={C.text3} />
                <Txt v="cap" color={C.text3}>
                  {post.views}
                </Txt>
              </Row>
            ) : null}
            {settled && rating ? (
              <Press testID="video-journey" scale={0.97} hitSlop={10} onPress={() => setJourneyOpen((o) => !o)}>
                <Row gap={5}>
                  <Txt v="cap" color={C.text2}>
                    {tx(`اتقيّم · ${rating.overall.toFixed(1)}`, `Rated · ${rating.overall.toFixed(1)}`)}
                  </Txt>
                  <Icon name={journeyOpen ? 'chevron.up' : 'chevron.down'} size={11} color={C.text3} />
                </Row>
              </Press>
            ) : null}
          </Row>
        </Rise>

        {settled ? (
          <View style={{ paddingHorizontal: PAD }}>
            <Collapse open={journeyOpen}>
              <Well pad={16} radius={24} style={{ marginTop: 14 }}>
                <JourneyList points={points} at={at} done={done} />
              </Well>
            </Collapse>
          </View>
        ) : null}

        {/* the journey, on the ring (until it is rated) */}
        {settled ? null : (
        <Rise i={1} style={{ paddingHorizontal: PAD, marginTop: 18 }}>
          <Panel radius={32} pad={18}>
            <Row gap={18}>
              <JourneyRing count={points.length} at={at} done={done}>
                {/* what the centre says changes with the journey: the new words come in as the old ones leave */}
                <Animated.View key={centre} entering={popIn} exiting={textOut} style={{ alignItems: 'center' }}>
                  {centre === 'rated' && rating ? (
                    <>
                      <Txt v="numL" align="center" style={{ fontSize: 44, lineHeight: 50 }}>
                        {rating.overall.toFixed(1)}
                      </Txt>
                      <Txt v="cap" color={C.text3} align="center">
                        {tx('من 5', 'out of 5')}
                      </Txt>
                    </>
                  ) : centre === 'ready' ? (
                    <>
                      <Mark size={38} />
                      <Txt v="cap" color={C.text2} align="center" style={{ marginTop: 6 }}>
                        {tx('جاهز', 'Ready')}
                      </Txt>
                    </>
                  ) : (
                    <>
                      <Row gap={3} align="flex-end" style={{ direction: 'ltr' }}>
                        <Txt v="numL" style={{ fontSize: 44, lineHeight: 50 }}>
                          {done ? points.length : at + 1}
                        </Txt>
                        <Txt v="numS" color={C.text3} style={{ fontSize: 17, lineHeight: 30 }}>{`/${points.length}`}</Txt>
                      </Row>
                      <Txt v="cap" color={C.text3} align="center">
                        {done ? tx('اتنشر', 'Published') : tx('في السكة', 'On its way')}
                      </Txt>
                    </>
                  )}
                </Animated.View>
              </JourneyRing>
              <JourneyList points={points} at={at} done={done} />
            </Row>
            {story ? (
              <>
                <Hairline style={{ marginTop: 16, marginBottom: 12 }} />
                <Animated.View key={story} entering={textIn()}>
                  <Txt v="sub" color={C.text2}>
                    {story}
                  </Txt>
                </Animated.View>
              </>
            ) : null}
          </Panel>
        </Rise>
        )}

        {/* what the analyst said */}
        {settled && rating ? (
          <Rise i={2} style={{ paddingHorizontal: PAD, marginTop: 18 }}>
            <Panel radius={32} pad={18}>
              <Row gap={11}>
                <Glass clear radius={20} style={styles.analyst}>
                  <Icon name="checkmark.shield.fill" size={19} color={C.text} />
                </Glass>
                <View style={{ flex: 1 }}>
                  <Txt v="label" numberOfLines={1} style={{ fontSize: 15, lineHeight: 22 }}>
                    {L(rating.analyst).split(' · ')[0]}
                  </Txt>
                  <Txt v="cap" color={C.text3} numberOfLines={1}>
                    {L(rating.analyst).split(' · ')[1] ?? tx('محلل معتمد', 'Certified analyst')}
                  </Txt>
                </View>
              </Row>
              <Txt v="body" color={C.text2} style={{ marginTop: 12 }}>
                {L(rating.note)}
              </Txt>
              {/* his best three skills of the match: a clear glass tile inside the analyst's card */}
              <Well pad={14} radius={22} style={{ marginTop: 14, gap: 12 }}>
                {top.map((s, i) => (
                  <Row key={s.skillId} gap={12}>
                    <Txt v="sub" numberOfLines={1} style={{ width: 104, fontFamily: F.medium }}>
                      {L(SKILL_BY_ID[s.skillId].name)}
                    </Txt>
                    <View style={{ flex: 1 }}>
                      <Meter value={s.value} max={5} delay={500 + i * 110} />
                    </View>
                    <Txt v="numS" style={{ width: 34, fontSize: 19, lineHeight: 26, textAlign: 'right' }}>
                      {to100(s.value)}
                    </Txt>
                  </Row>
                ))}
              </Well>
            </Panel>
          </Rise>
        ) : null}
      </Animated.ScrollView>

      {/* once the clip has scrolled away: a soft bar under the status bar and the glass controls */}
      <TopScrim scrim={scrim} />
      <Row pointerEvents="box-none" justify="space-between" style={{ position: 'absolute', left: 16, right: 16, top: insets.top + 4 }}>
        <GlassCircle icon={backChevron} testID="video-back" onPress={(e) => irisBack('/', e)} />
        <GlassCircle icon="ellipsis" testID="video-more" label={tx('المزيد', 'More')} onPress={() => setMenu(true)} />
      </Row>

      {/* the one thing to do next */}
      <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), withAlpha(C.bg, 0.9), C.bg]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
        <DemoAnalyst
          on={waiting}
          busy={analyst !== 'idle'}
          onPress={playAnalyst}
          label={analyst === 'watching' ? tx('المحلل بيتفرج على ماتشك…', 'The analyst is watching…') : analyst === 'writing' ? tx('بيكتب تقييمك…', 'Writing your rating…') : tx('جرّب رد المحلل', "Play the analyst's rating")}
        />
        <Rise key={cta.label.replace(/\d+/g, '')} from={26}>
          <LimeButton testID="video-cta" label={cta.label} icon={cta.icon} tone={cta.tone} onPress={cta.onPress} disabled={cta.disabled} />
        </Rise>
      </View>

      <ActionSheet open={menu} actions={actions} cancel={tx('إلغاء', 'Cancel')} onClose={() => setMenu(false)} testID="video-menu" />

      <ConfirmSheet
        open={asking}
        icon="trash"
        title={tx('تمسح الفيديو ده؟', 'Delete this video?')}
        body={rated ? tx('هيتشال من بروفايلك. تقييمك ومهاراتك هيفضلوا زي ما هما.', 'It leaves your profile. Your rating and skills stay as they are.') : tx('هيتشال من بروفايلك ومش هيوصل للمحللين.', 'It leaves your profile and will not reach the analysts.')}
        confirm={tx('امسح الفيديو', 'Delete video')}
        cancel={tx('خلّيه', 'Keep it')}
        onConfirm={remove}
        onClose={() => setAsking(false)}
        testID="video-confirm"
      />
    </Screen>
  );
}

/**
 * DEMO: ask the (simulated) analyst for the rating. The tag is a small glass plate; the line under the finger changes
 * as the analyst works (the words cross-fade), and once the rating is in the row shrinks away on a spring (the
 * glass is scaled, never faded) before it leaves the dock.
 */
function DemoAnalyst({ on, busy, label, onPress }: { on: boolean; busy: boolean; label: string; onPress: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const v = useSpringTo(on ? 1 : 0, spring.flow);
  const mounted = useStay(on, v);
  const row = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * 14 }, { scale: Math.max(0, v.value) }] }));
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, v.value)) }));
  if (!mounted) return null;
  return (
    <Animated.View style={[{ alignSelf: 'center' }, row]}>
      <Press testID="video-demo" scale={0.97} disabled={busy || !on} onPress={onPress}>
        <Row gap={8} justify="center" style={{ height: 44, paddingHorizontal: 12, marginBottom: 6 }}>
          <Glass radius={8} style={styles.demoTag}>
            <Txt v="track" color={C.text2} style={{ fontSize: 9, lineHeight: 13, letterSpacing: 2 }}>
              DEMO
            </Txt>
          </Glass>
          <Animated.View style={words}>
            <Animated.View key={label} entering={textIn()} exiting={textOut}>
              <Txt v="sub" color={C.text3}>
                {label}
              </Txt>
            </Animated.View>
          </Animated.View>
        </Row>
      </Press>
    </Animated.View>
  );
}

/** The ring's centre trades its words: the new ones grow in from a little smaller. Plain content inside the glass panel. */
function popIn() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.82 }] },
    animations: { opacity: withTiming(1, { duration: 320 }), transform: [{ scale: withSpring(1, spring.flow) }] },
  };
}

const useStyles = makeStyles((C) => ({
  hero: { height: HERO_H, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden', backgroundColor: C.base },
  analyst: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  demoTag: { paddingHorizontal: 7, paddingVertical: 2 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: PAD, paddingTop: 40 },
}));
