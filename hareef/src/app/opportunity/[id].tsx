import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { type GestureResponderEvent, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clubTint } from '@/data/clubMedia';
import { OPP_BY_ID } from '@/data/opportunities';
import { Checklist } from '@/features/opps/Checklist';
import { ClubArt, HeroCrest } from '@/features/opps/ClubArt';
import { useOppCopy } from '@/features/opps/copy';
import { EmptyState, FactRow, GlassToggle, MoreToggle, PINNED_SPACE, PinnedBar, SectionHead, Verified } from '@/features/opps/parts';
import { applicationHref, applyHref, clubHref, OPPS_TAB } from '@/features/opps/routes';
import { useI18n } from '@/i18n';
import { deadlineInfo, roleOf, TODAY } from '@/logic/opps/logic';
import { FREE_APPLICATIONS_PER_MONTH, useApp } from '@/store';
import { checkEligibility, clubOf, usePlayer } from '@/store/selectors';
import { PAD, useTheme } from '@/theme';
import { GlassCircle, Icon, irisBack, irisPush, LimeButton, Press, Rise, Row, Screen, toast, TopBar, TopScrim, Txt, useTopScrim } from '@/ui';

interface Cta {
  label: string;
  icon?: string;
  tone?: 'lime' | 'white';
  note?: string;
  go: (e: GestureResponderEvent) => void;
}

const HERO = 268;

/**
 * One opportunity (UX_SIMPLIFY 3.3, pattern B): the hero carries only the crest; the role as the title and one line
 * (club and birth years) that leads to the club; three facts (deadline, trial, places); "is it for you?" answered in
 * one line; the club's words, three lines then "read more"; one trust line. The quota is said in the dock (D5).
 */
export default function OpportunityPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { tx, L, date, start, end, backChevron, forwardChevron } = useI18n();
  const { C } = useTheme();
  const c = useOppCopy();
  const p = usePlayer();
  const app = useApp((s) => s.applications.find((a) => a.opportunityId === id));
  const saved = useApp((s) => s.savedOpportunities.includes(id));
  const toggleSave = useApp((s) => s.toggleSaveOpportunity);
  const [more, setMore] = useState(false);

  // once the hero has scrolled away, a scrim keeps content clear of the status bar and the floating buttons
  const scrim = useTopScrim(HERO - 40);
  // the checklist plays when it scrolls into view, so the player sees it resolve
  const [live, setLive] = useState(false);
  const viewH = useSharedValue(0);
  const checkY = useSharedValue(0);
  useAnimatedReaction(
    () => viewH.value > 0 && checkY.value > 0 && scrim.y.value + viewH.value - 160 > checkY.value,
    (inView, was) => {
      if (inView && !was) runOnJS(setLive)(true);
    },
  );

  const o = OPP_BY_ID[id];
  if (!o) {
    return (
      <Screen top={false}>
        <TopBar onBack={() => irisBack(OPPS_TAB)} />
        <EmptyState style={{ marginTop: 40 }} title={tx('الفرصة دي مش موجودة', 'This opportunity is gone')} body={tx('ممكن تكون اتقفلت. شوف المفتوح دلوقتي.', 'It may have closed. See what is open now.')} />
        <PinnedBar>
          <LimeButton testID="opp-cta" label={tx('شوف الفرص المفتوحة', 'See open opportunities')} onPress={(e) => irisBack(OPPS_TAB, e)} />
        </PinnedBar>
      </Screen>
    );
  }

  const club = clubOf(o);
  const tint = clubTint(club.id);
  const d = deadlineInfo(o);
  const reason = checkEligibility(o, p, { alreadyApplied: !!app, today: TODAY });
  const fit = c.fit({ o, reason }, app?.status);
  const trial = new Date(o.trialDate);
  const years = o.birthYears[0] === o.birthYears[1] ? `${o.birthYears[0]}` : `${o.birthYears[0]}–${String(o.birthYears[1]).slice(2)}`;
  const left = p.quotaLeft;
  // D5: the monthly quota, said where it matters
  const quota = p.isPlus
    ? tx('بلس: تقديمات بلا حدود', 'Plus: unlimited applications')
    : left === 1
      ? tx(`فاضلك تقديم واحد من ${FREE_APPLICATIONS_PER_MONTH} الشهر ده`, `1 of ${FREE_APPLICATIONS_PER_MONTH} applications left this month`)
      : left === 2
        ? tx(`فاضلك تقديمين من ${FREE_APPLICATIONS_PER_MONTH} الشهر ده`, `2 of ${FREE_APPLICATIONS_PER_MONTH} applications left this month`)
        : tx(`فاضلك ${left} من ${FREE_APPLICATIONS_PER_MONTH} تقديمات الشهر ده`, `${left} of ${FREE_APPLICATIONS_PER_MONTH} applications left this month`);

  // one primary, always the signal colour (a Plus upsell here is not a paid screen: UX_SIMPLIFY 1.5)
  const cta: Cta =
    reason === 'ok'
      ? { label: tx('قدّم', 'Apply'), icon: 'paperplane.fill', note: quota, go: (e) => irisPush(applyHref(o.id), e, { rim: tint }) }
      : reason === 'applied' && app
        ? { label: tx('تابع تقديمك', 'Track your application'), icon: 'scope', note: tx(`قدّمت يوم ${date(app.createdAt)} · ${c.status(app.status)}`, `Applied ${date(app.createdAt)} · ${c.status(app.status)}`), go: (e) => irisPush(applicationHref(app.id), e, { rim: tint }) }
        : reason === 'video'
          ? { label: tx('ارفع ماتش علشان تقدّم', 'Upload a match to apply'), icon: 'video.fill', note: tx('خطوة واحدة وتقدر تقدّم', 'One step and you can apply'), go: (e) => irisPush('/upload', e) }
          : reason === 'profile'
            ? { label: tx('كمّل بروفايلك علشان تقدّم', 'Finish your profile to apply'), icon: 'person.fill', note: tx('خطوة واحدة وتقدر تقدّم', 'One step and you can apply'), go: (e) => irisPush('/setup', e) }
            : reason === 'guardian'
              ? { label: tx('تابع موافقة ولي أمرك', 'Check your guardian’s approval'), icon: 'person.2.fill', note: tx('ولي أمرك لازم يوافق الأول', 'Your guardian has to approve first'), go: (e) => irisPush('/guardian', e) }
              : reason === 'plus'
                ? { label: tx('اشترك في بلس وقدّم', 'Join Plus and apply'), icon: 'star.fill', note: tx('الفرصة دي لمشتركي حرّيف بلس', 'This one is for Hareef Plus members'), go: (e) => irisPush('/plus', e, { rim: C.plus }) }
                : reason === 'quota'
                  ? { label: tx('قدّم بلا حدود مع بلس', 'Apply without limits on Plus'), icon: 'star.fill', note: tx('خلّصت تقديماتك المجانية الشهر ده', 'You have used this month’s free applications'), go: (e) => irisPush('/plus', e, { rim: C.plus }) }
                  : { tone: 'white', label: tx('ارجع للفرص', 'Back to opportunities'), note: fit.text, go: (e) => irisBack(OPPS_TAB, e) };

  return (
    <Screen top={false} ambient={false}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={scrim.onScroll}
        onLayout={(e) => {
          viewH.value = e.nativeEvent.layout.height;
        }}
        contentContainerStyle={{ paddingBottom: PINNED_SPACE + insets.bottom }}>
        {/* the hero carries the crest and nothing else (D1) */}
        <ClubArt hero id={club.id} radius={40} style={{ height: insets.top + HERO }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top + 8 }}>
            <Rise from={26} fade>
              <HeroCrest id={club.id} size={132} />
            </Rise>
          </View>
        </ClubArt>

        <View style={{ paddingHorizontal: PAD }}>
          {/* words only: this block may fade */}
          <Rise i={1} fade>
            <Txt v="title" numberOfLines={2} style={{ marginTop: 20 }}>
              {L(roleOf(o))}
            </Txt>
            <Press testID="opp-club" hitSlop={8} onPress={(e) => irisPush(clubHref(club.id), e, { rim: tint })} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
              <Row gap={6}>
                <Txt v="sub" color={C.text2} numberOfLines={1}>
                  {`${L(club.name)} · ${tx(`مواليد ${years}`, `born ${years}`)}`}
                </Txt>
                {club.verified ? <Verified size={13} color={C.text2} /> : null}
                <Icon name={forwardChevron} size={11} color={C.text3} />
              </Row>
            </Press>
          </Rise>

          {/* three facts, one panel (D2) */}
          <Rise i={2} style={{ marginTop: 16 }}>
            <FactRow
              items={[
                d.closed
                  ? { label: tx('التقديم', 'Applying'), value: tx('قفل', 'Closed'), word: true, sub: date(o.deadline, { day: 'numeric', month: 'long' }) }
                  : { label: tx('فاضل على التقديم', 'Left to apply'), value: d.days, unit: c.dayUnit(d.days), sub: tx(`لحد ${date(o.deadline, { day: 'numeric', month: 'long' })}`, `until ${date(o.deadline, { day: 'numeric', month: 'long' })}`) },
                { label: tx('الاختبار', 'The trial'), value: trial.getDate(), unit: date(o.trialDate, { month: 'long' }), sub: L(o.trialVenue) },
                { label: tx('الأماكن', 'Places'), value: o.spots, unit: o.spots === 1 ? tx('لاعب', 'player') : tx('لاعيبة', 'players') },
              ]}
            />
          </Rise>

          {/* is it for you? one line; born and positions are its rows (D2, D3) */}
          <View
            style={{ marginTop: 12 }}
            onLayout={(e) => {
              checkY.value = e.nativeEvent.layout.y + insets.top + HERO;
            }}>
            <Rise i={3}>
              <Checklist o={o} p={p} live={live} />
            </Rise>
          </View>

          {/* what the club says: three lines, then one tap (D4); then the one trust line */}
          <Rise i={4} fade>
            <SectionHead title={tx('عن الفرصة', 'About this opportunity')} />
            <Txt v="body" color={C.text2} numberOfLines={more ? undefined : 3}>
              {L(o.description)}
            </Txt>
            {L(o.description).length > 110 ? <MoreToggle testID="opp-more" open={more} onPress={() => setMore(!more)} label={[tx('اقرا أكتر', 'Read more'), tx('أقل', 'Less')]} /> : null}
            <Row gap={10} align="flex-start" style={{ marginTop: 16 }}>
              <Icon name="checkmark.shield.fill" size={16} color={C.text3} style={{ marginTop: 2 }} />
              <Txt v="sub" color={C.text3} style={{ flex: 1 }}>
                {o.cost
                  ? tx(`الاختبار بـ ${o.cost} ج.م تدفعهم للنادي هناك. محدش من حرّيف هيطلب منك فلوس.`, `The trial costs ${o.cost} EGP, paid to the club there. Nobody at Hareef will ask you for money.`)
                  : tx('مجاني. محدش من حرّيف هيطلب منك فلوس.', 'Free. Nobody at Hareef will ask you for money.')}
              </Txt>
            </Row>
          </Rise>
        </View>
      </Animated.ScrollView>

      {/* floating controls, over the scrim (a sibling under them, never their parent) */}
      <TopScrim scrim={scrim} />
      <View pointerEvents="box-none" style={[{ position: 'absolute', top: insets.top + 8 }, start(16)]}>
        <GlassCircle testID="opp-back" icon={backChevron} label={tx('رجوع', 'Back')} onPress={(e) => irisBack(OPPS_TAB, e)} />
      </View>
      <View pointerEvents="box-none" style={[{ position: 'absolute', top: insets.top + 8 }, end(16)]}>
        <GlassToggle
          testID="opp-save"
          label={tx('احفظ الفرصة', 'Save this opportunity')}
          on={saved}
          icon="bookmark"
          iconOn="bookmark.fill"
          onPress={() => {
            toggleSave(o.id);
            toast({ message: saved ? tx('اتشالت من المحفوظ', 'Removed from saved') : tx('اتحفظت. هتلاقيها في "المحفوظ"', 'Saved. You will find it under Saved'), tone: saved ? 'plain' : 'lime', icon: saved ? 'bookmark' : 'bookmark.fill' });
          }}
        />
      </View>

      <PinnedBar note={cta.note}>
        <LimeButton testID="opp-cta" label={cta.label} icon={cta.icon} tone={cta.tone} onPress={cta.go} />
      </PinnedBar>
    </Screen>
  );
}
