import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { type GestureResponderEvent, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clubTint } from '@/data/clubMedia';
import { OPP_BY_ID } from '@/data/opportunities';
import { SKILL_BY_ID } from '@/data/skills';
import { ClubArt, HeroCrest } from '@/features/opps/ClubArt';
import { useOppCopy } from '@/features/opps/copy';
import { posterOf } from '@/features/opps/media';
import { Collapse, DemoControl, EmptyState, MoreToggle, PINNED_SPACE, PinnedBar, Pop, SectionHead } from '@/features/opps/parts';
import { clubHref, oppHref, OPPS_TAB } from '@/features/opps/routes';
import { Standing } from '@/features/opps/Standing';
import { Timeline } from '@/features/opps/Timeline';
import { useI18n } from '@/i18n';
import { advanceApplication, cancelApplication, nextStatus, useSent } from '@/logic/opps/apply';
import { canCancel, roleOf } from '@/logic/opps/logic';
import { useApp } from '@/store';
import { captionOf, clubOf, usePlayer } from '@/store/selectors';
import { haptic, PAD, useTheme } from '@/theme';
import type { ApplicationStatus } from '@/types';
import { ActionSheet, ConfirmSheet, GlassCircle, Icon, irisBack, irisPush, irisReset, LimeButton, Panel, Press, Rise, Row, Screen, springLayout, TopBar, TopScrim, Txt, useTopScrim, Well } from '@/ui';

const HERO = 240;

/**
 * One application (UX_SIMPLIFY 3.10, pattern B): the hero carries only the crest; the status is the title and one
 * line (club and role) leads to the opportunity; the journey is the content, its current node saying what happens
 * next and the invitation node carrying the trial. Where he stands is one sentence. Withdrawing is behind the
 * ellipsis and always confirms.
 */
export default function ApplicationPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { tx, L, lang, date, start, end, backChevron, forwardChevron } = useI18n();
  const { C } = useTheme();
  const c = useOppCopy();
  const p = usePlayer();
  const app = useApp((s) => s.applications.find((a) => a.id === id));
  const posts = useApp((s) => s.posts);
  const sent = useSent((s) => s.byApp[id]);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [showSent, setShowSent] = useState(false);
  // once the hero has scrolled away, a scrim keeps content clear of the status bar and the back button
  const scrim = useTopScrim(HERO - 40);

  const o = app ? OPP_BY_ID[app.opportunityId] : undefined;
  if (!app || !o) {
    return (
      <Screen top={false}>
        <TopBar onBack={(e) => irisBack('/applications', e)} />
        <EmptyState style={{ marginTop: 40 }} title={tx('التقديم ده مش موجود', 'This application is not here')} body={tx('ممكن يكون اتلغى. شوف كل تقديماتك.', 'It may have been withdrawn. See all your applications.')} />
        <PinnedBar>
          <LimeButton testID="app-cta" label={tx('كل تقديماتي', 'All my applications')} onPress={(e) => irisBack('/applications', e)} />
        </PinnedBar>
      </Screen>
    );
  }

  const club = clubOf(o);
  const tint = clubTint(club.id);
  const post = posts.find((x) => x.id === sent?.postId);
  const gap = app.mainGap ? L(SKILL_BY_ID[app.mainGap]?.name) : undefined;
  const trialDate = app.trial?.date ?? o.trialDate;
  const trialLine = `${date(trialDate, { day: 'numeric', month: 'long' })} · ${L(app.trial?.venue ?? o.trialVenue)}`;

  const next: Record<ApplicationStatus, { body: string; cta: string; icon: string; go: (e: GestureResponderEvent) => void }> = {
    applied: {
      body: tx('المحللين هيبدأوا يراجعوا ملفك خلال 48 ساعة. ماتش جديد دلوقتي بيقوّي فرصتك.', 'Analysts start on your file within 48 hours. A new match now makes your case stronger.'),
      cta: tx('قوّي ملفك بماتش جديد', 'Add a new match'), icon: 'video.fill', go: (e) => irisPush('/upload', e),
    },
    review: {
      body: gap ? tx(`بيقارنوك بباقي المتقدمين. أكتر حاجة هتفرق معاك دلوقتي: ${gap}.`, `They are comparing you with the other applicants. What would help most right now: ${gap}.`) : tx('بيقارنوك بباقي المتقدمين. ماتش جديد ممكن يفرق.', 'They are comparing you with the other applicants. A new match can make the difference.'),
      cta: tx('قوّي ملفك بماتش جديد', 'Add a new match'), icon: 'video.fill', go: (e) => irisPush('/upload', e),
    },
    shortlisted: {
      body: tx('المحللين بيختاروا مين يترشّح للنادي. اشتغل على نقط ضعفك الأيام دي.', 'Analysts are choosing who gets referred. Work on your weak spots these days.'),
      cta: tx('شوف مهاراتك', 'See your skills'), icon: 'chart.bar.fill', go: (e) => irisPush('/skills', e),
    },
    referred: {
      body: tx(`ملفك عند ${L(club.name)}. لو اختارك هيبعتلك دعوة الاختبار هنا.`, `Your file is with ${L(club.name)}. If it picks you, the invitation lands here.`),
      cta: tx('شوف التقرير اللي النادي بيقراه', 'See the report the club reads'), icon: 'doc.text.fill', go: (e) => irisPush('/report', e),
    },
    invited: {
      body: tx('اوصل قبل الميعاد بنص ساعة، ومعاك جزمة الملعب وشهادة الميلاد.', 'Arrive half an hour early, with your boots and your birth certificate.'),
      cta: tx('جهّز كارت اللاعب', 'Get your player card ready'), icon: 'qrcode', go: (e) => irisPush('/player-card', e),
    },
    signed: {
      body: tx(`${L(club.name)} اختارك. فريق حرّيف هيكلّمك انت وولي أمرك بالخطوات الجاية.`, `${L(club.name)} picked you. The Hareef team will call you and your guardian with the next steps.`),
      cta: tx('شارك كارت اللاعب', 'Share your player card'), icon: 'square.and.arrow.up', go: (e) => irisPush('/player-card', e),
    },
    not_selected: {
      body: gap ? tx(`ده مش آخر الطريق. ركّز على ${gap} وقدّم تاني.`, `This is not the end of the road. Work on ${gap} and apply again.`) : tx('ده مش آخر الطريق. قدّم على فرصة تانية.', 'This is not the end of the road. Apply to another one.'),
      cta: tx('شوف الفرص اللي ليك', 'See what fits you'), icon: 'scope', go: (e) => irisReset(OPPS_TAB, e),
    },
  };
  const n = next[app.status];
  // DEMO: who moves next, and what playing their part is called
  const upNext = nextStatus(app.status);
  const demoLabel: Partial<Record<ApplicationStatus, string>> = {
    review: tx('جرّب مراجعة المحللين', 'Play the analysts’ review'),
    shortlisted: tx('جرّب القايمة القصيرة', 'Play the shortlist'),
    referred: tx('جرّب ترشيح المحللين', 'Play the referral'),
    invited: tx('جرّب دعوة النادي', 'Play the club’s invitation'),
    signed: tx('جرّب قرار النادي', 'Play the club’s decision'),
  };

  return (
    <Screen top={false} ambient={false}>
      <Animated.ScrollView showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={scrim.onScroll} contentContainerStyle={{ paddingBottom: PINNED_SPACE + insets.bottom + (upNext ? 48 : 0) }}>
        <ClubArt hero id={club.id} radius={40} style={{ height: insets.top + HERO }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top + 8 }}>
            <Rise from={22} fade>
              <HeroCrest id={club.id} size={112} />
            </Rise>
          </View>
        </ClubArt>

        <View style={{ paddingHorizontal: PAD }}>
          <Rise i={1} fade>
            <Animated.View key={app.status} entering={FadeIn.duration(360)}>
              <Txt v="title" numberOfLines={2} style={{ marginTop: 20 }}>
                {c.status(app.status)}
              </Txt>
            </Animated.View>
            <Press testID="app-opp" hitSlop={8} onPress={(e) => irisPush(oppHref(o.id), e, { rim: tint })} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
              <Row gap={6}>
                <Txt v="sub" color={C.text2} numberOfLines={1}>
                  {`${L(club.name)} · ${L(roleOf(o))}`}
                </Txt>
                <Icon name={forwardChevron} size={11} color={C.text3} />
              </Row>
            </Press>
          </Rise>

          {/* the journey: the current node says what happens next (P3), the invitation carries the trial (P4) */}
          <Animated.View layout={springLayout}>
            <Rise i={2} style={{ marginTop: 16 }}>
              <Pop on={app.status} amount={1.02}>
                <Panel radius={32} pad={20}>
                  <Timeline app={app} nowLine={n.body} lines={{ 4: app.trial ? trialLine : tx(`المتوقع ${trialLine}`, `Expected ${trialLine}`) }} />
                </Panel>
              </Pop>
            </Rise>
          </Animated.View>

          {/* where he stands, once (P5); the comparison is one quiet Plus row (P6) */}
          <Animated.View layout={springLayout}>
            <Rise i={3}>
              <SectionHead title={tx('انت والباقيين', 'You and the others')} />
              <Standing app={app} p={p} />
            </Rise>
          </Animated.View>

          {/* what he sent (applications made in this session), folded (P7) */}
          {post || sent?.note ? (
            <Animated.View layout={springLayout} style={{ marginTop: 16 }}>
              <MoreToggle testID="app-sent" open={showSent} onPress={() => setShowSent(!showSent)} label={[tx('اللي بعتّه', 'What you sent'), tx('اللي بعتّه', 'What you sent')]} />
              <Collapse open={showSent}>
                <Well radius={20} pad={16}>
                  {post ? (
                    <Row gap={12}>
                      <Image source={posterOf(post.video)} contentFit="cover" style={{ width: 52, height: 52, borderRadius: 14 }} />
                      <View style={{ flex: 1 }}>
                        <Txt v="label" numberOfLines={1}>
                          {captionOf(post, lang)}
                        </Txt>
                        {post.rating ? (
                          <Txt v="sub" color={C.text2}>
                            {tx(`تقييم المحلل ${post.rating.overall.toFixed(1)} من 5`, `Analyst rating ${post.rating.overall.toFixed(1)} of 5`)}
                          </Txt>
                        ) : null}
                      </View>
                    </Row>
                  ) : null}
                  {sent?.note ? (
                    <Txt v="body" color={C.text2} style={{ marginTop: post ? 12 : 0 }}>
                      {`“${sent.note}”`}
                    </Txt>
                  ) : null}
                </Well>
              </Collapse>
            </Animated.View>
          ) : null}
        </View>
      </Animated.ScrollView>

      <TopScrim scrim={scrim} />
      <View pointerEvents="box-none" style={[{ position: 'absolute', top: insets.top + 8 }, start(16)]}>
        <GlassCircle testID="app-back" icon={backChevron} label={tx('رجوع', 'Back')} onPress={(e) => irisBack('/applications', e)} />
      </View>
      {/* the one other action: the ellipsis menu; withdrawing never sits on the first level (P8) */}
      <View pointerEvents="box-none" style={[{ position: 'absolute', top: insets.top + 8 }, end(16)]}>
        <GlassCircle testID="app-more" icon="ellipsis" label={tx('المزيد', 'More')} onPress={() => setMenu(true)} />
      </View>

      {/* one action, and over it the quiet control that plays the analysts' or the club's next move */}
      <PinnedBar
        above={
          !upNext ? null : (
            <DemoControl
              testID="app-demo"
              label={demoLabel[upNext] ?? ''}
              onPress={() => {
                advanceApplication(app.id);
                haptic.success();
              }}
            />
          )
        }>
        <Pop on={app.status} amount={1.04}>
          <LimeButton testID="app-cta" label={n.cta} icon={n.icon} onPress={n.go} />
        </Pop>
      </PinnedBar>

      <ActionSheet
        open={menu}
        testID="app-menu"
        title={L(club.name)}
        cancel={tx('إلغاء', 'Cancel')}
        onClose={() => setMenu(false)}
        actions={[
          { id: 'opp', label: tx('شوف الفرصة', 'See the opportunity'), icon: 'scope', onPress: (e) => irisPush(oppHref(o.id), e, { rim: tint }) },
          { id: 'club', label: tx('شوف النادي', 'See the club'), icon: 'shield.fill', onPress: (e) => irisPush(clubHref(club.id), e, { rim: tint }) },
          ...(canCancel(app.status) ? [{ id: 'withdraw', label: tx('الغي التقديم', 'Withdraw application'), icon: 'arrow.counterclockwise', destructive: true, onPress: () => setConfirm(true) }] : []),
        ]}
      />

      <ConfirmSheet
        open={confirm}
        icon="arrow.counterclockwise"
        title={tx('تلغي التقديم ده؟', 'Withdraw this application?')}
        body={tx(`طلبك لـ ${L(club.name)} هيتشال، وهيرجعلك تقديم من رصيد الشهر.`, `Your application to ${L(club.name)} is removed and you get this month’s slot back.`)}
        confirm={tx('الغي التقديم', 'Withdraw it')}
        cancel={tx('خلّيه', 'Keep it')}
        onConfirm={(e) => {
          setConfirm(false);
          irisBack('/applications', e);
          // remove it once the iris has covered the page, so the page never shows itself empty
          setTimeout(() => cancelApplication(app.id), 320);
        }}
        onClose={() => setConfirm(false)}
        testID="app-confirm"
      />
    </Screen>
  );
}
