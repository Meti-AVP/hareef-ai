import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type GestureResponderEvent, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clubTint } from '@/data/clubMedia';
import { OPPORTUNITIES } from '@/data/opportunities';
import { LEVELS } from '@/data/skills';
import { ClubArt, useArtInk } from '@/features/opps/ClubArt';
import { CountUp, Dot, Segments } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { useApp } from '@/store';
import { checkEligibility, clubOf, daysLeft, usePlayer } from '@/store/selectors';
import { F, PAD, useTheme } from '@/theme';
import { Crest, GlassCircle, HScroll, Icon, irisPush, LimeButton, Panel, Press, Rise, Row, Screen, TABBAR_HEIGHT, Txt, WhitePill } from '@/ui';

const FIGURE = require('@/assets/render/player/figure_stand_dark.webp');
const STAMP = {
  videos: require('@/assets/render/objects/phone_tripod_alpha.webp'),
  apps: require('@/assets/render/objects/envelope_alpha.webp'),
  skills: require('@/assets/render/objects/stopwatch_alpha.webp'),
};
/** things waiting on the player that the next-step card names first */
const PENDING = ['profile', 'guardian', 'tag', 'review', 'upload'];

/**
 * Home (UX_SIMPLIFY 3.1): four blocks. The greeting and the bell; the hero (the screen's one dark window: the player,
 * his level, his Score); the one next step with its stamp and the one lime button; the opportunities that fit him.
 */
export default function Home() {
  const insets = useSafeAreaInsets();
  const { tx, L, lang, end, forwardChevron } = useI18n();
  const { C, isLight } = useTheme();
  const art = useArtInk(true);
  const p = usePlayer();
  const unread = useApp((s) => s.notifications.filter((n) => !n.read).length);
  const applications = useApp((s) => s.applications);
  const appliedThisMonth = useApp((s) => s.appliedThisMonth);
  const level = LEVELS[p.level - 1];
  const fullName = (lang === 'en' && p.profile.nameEn) || p.profile.name;
  const first = fullName.split(' ')[0] || '';
  /** tabs cross-fade; only pushed screens use the iris */
  const tab = (name: 'opportunities' | 'clubs' | 'me') => router.navigate(`/(tabs)/${name}`);

  const ranked = OPPORTUNITIES.map((o) => ({ o, why: checkEligibility(o, p, { alreadyApplied: applications.some((a) => a.opportunityId === o.id) }) }));
  const open = ranked.filter((x) => x.why === 'ok' || x.why === 'quota');
  /** fits him except that he has no rated match yet: shows what the first upload unlocks */
  const locked = ranked.filter((x) => x.why === 'video' || x.why === 'plus');
  /** blocked only by something he still has to do (guardian, profile): match on age and position ourselves */
  const by = p.profile.birthYear;
  const waiting = ranked.filter((x) => (x.why === 'guardian' || x.why === 'profile') && (!by || (by >= x.o.birthYears[0] && by <= x.o.birthYears[1])) && (!p.profile.positions.length || p.profile.positions.some((pos) => x.o.positions.includes(pos))));
  const forYou = (open.length ? open : locked.length ? locked : waiting).slice(0, 5);

  // the stamps (H8): the card shows the one that is next, with its render and its meter
  const stamps = [
    { id: 'videos' as const, done: Math.min(3, p.ratedMatchPosts.length), of: 3, words: (n: number, of: number) => tx(`${n} من ${of} ماتشات متقيّمة`, `${n} of ${of} rated matches`) },
    { id: 'apps' as const, done: Math.min(3, appliedThisMonth), of: 3, words: (n: number, of: number) => tx(`${n} من ${of} تقديمات الشهر ده`, `${n} of ${of} applications this month`) },
    { id: 'skills' as const, done: Math.min(5, Math.round(p.ratedSkillsCount / 5)), of: 5, words: () => tx(`${p.ratedSkillsCount} مهارة اتقيّمت`, `${p.ratedSkillsCount} skills rated`) },
  ];
  const stamp = stamps.find((s) => s.done < s.of) ?? stamps[0];
  const pending = PENDING.includes(p.next.id);
  const next = pending
    ? { title: L(p.next.title), body: L(p.next.body), cta: L(p.next.cta), go: (e: GestureResponderEvent) => irisPush(p.next.route as never, e) }
    : { title: tx('ارفع ماتش جديد', 'Upload a new match'), body: tx('كل ماتش متقيّم بيقرّبك من المستوى الجاي', 'Every rated match brings the next level closer'), cta: tx('ارفع ماتش', 'Upload a match'), go: (e: GestureResponderEvent) => irisPush('/upload', e) };

  const tileNote = (why: string, days: number) =>
    why === 'guardian' ? tx('بعد موافقة ولي أمرك', 'After guardian consent')
    : why === 'profile' ? tx('كمّل بروفايلك', 'Finish your profile')
    : why === 'video' ? tx('محتاج ماتش متقيّم', 'Needs a rated match')
    : why === 'plus' ? tx('لمشتركي بلس', 'Plus only')
    : tx(days === 1 ? 'باقي يوم' : days === 2 ? 'باقي يومين' : `باقي ${days} ${days <= 10 ? 'أيام' : 'يوم'}`, `${days} ${days === 1 ? 'day' : 'days'} left`);

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: TABBAR_HEIGHT + insets.bottom + 70 }}>
        {/* header (pattern A): the greeting and the one circle */}
        <Rise>
          <Row justify="space-between" style={{ paddingHorizontal: PAD, paddingTop: 8, minHeight: 52 }}>
            <Txt v="title" numberOfLines={1} style={{ flex: 1 }}>
              {first ? tx(`أهلاً يا ${first}`, `Hi, ${first}`) : tx('أهلاً يا حرّيف', 'Hi there')}
            </Txt>
            <GlassCircle icon="bell" badge={unread} testID="home-bell" label={tx('الإشعارات', 'Notifications')} onPress={(e) => irisPush('/notifications', e)} />
          </Row>
        </Rise>

        {/* the hero: the one dark window (graphite in Night, petrol in Pearl), the light only on its rim */}
        <Rise i={1} style={{ paddingHorizontal: PAD, marginTop: 16 }}>
          <ClubArt window tint={isLight ? C.goldHi : C.lime} radius={32} style={{ height: 280 }}>
            <Rise i={3} from={36} style={[{ position: 'absolute', top: -10 }, end(-78)]}>
              <Image source={FIGURE} contentFit="contain" style={{ width: 300, height: 376 }} />
            </Rise>
            <Row gap={8} style={{ paddingHorizontal: 20, paddingTop: 22 }}>
              <Dot color={isLight ? C.goldHi : C.lime} />
              <Txt v="track" color={art.ink2}>
                {level.name.en.toUpperCase()} · LV {p.level}
              </Txt>
            </Row>
            <View style={{ flex: 1 }} />
            <Row style={{ padding: 14 }}>
              <Press testID="home-score" scale={0.97} onPress={(e) => (p.score ? irisPush('/skills', e) : irisPush('/upload', e))}>
                <WhitePill height={48}>
                  <Txt v="label" color={isLight ? C.lime : C.ink}>
                    {p.score ? tx('سكورك', 'Score') : tx('سكورك لسه', 'No Score yet')}
                  </Txt>
                  {p.score ? <CountUp to={p.score} delay={500} duration={1100} v="label" color={isLight ? C.lime : C.ink} style={{ fontFamily: F.semibold }} /> : null}
                  <Icon name={forwardChevron} size={12} color={isLight ? C.lime : C.ink} weight="semibold" />
                </WhitePill>
              </Press>
            </Row>
          </ClubArt>
        </Rise>

        {/* the one next step: its stamp, how far along it is, and the one lime button */}
        <Rise i={2} style={{ paddingHorizontal: PAD, marginTop: 12 }}>
          <Panel radius={32} pad={20}>
            <Row gap={14}>
              <Image source={STAMP[stamp.id]} contentFit="contain" style={{ width: 72, height: 72 }} />
              <View style={{ flex: 1 }}>
                <Txt v="label" numberOfLines={2}>
                  {next.title}
                </Txt>
                <Txt v="sub" color={C.text2} numberOfLines={2}>
                  {next.body}
                </Txt>
              </View>
            </Row>
            <Row gap={12} style={{ marginTop: 14 }}>
              <View style={{ flex: 1 }}>
                <Segments count={stamp.of} done={stamp.done} />
              </View>
              <Txt v="sub" color={C.text2}>
                {stamp.words(stamp.done, stamp.of)}
              </Txt>
            </Row>
            <LimeButton testID="home-next" label={next.cta} onPress={next.go} style={{ marginTop: 16 }} />
          </Panel>
        </Rise>

        {/* opportunities that fit: matte tiles, the club colour only on the rim */}
        {forYou.length ? (
          <Rise i={3}>
            <Row justify="space-between" style={{ paddingHorizontal: PAD, marginTop: 24, marginBottom: 12 }}>
              <Txt v="heading">{tx('فرص ليك', 'For you')}</Txt>
              <Press testID="home-all-opps" onPress={() => tab('opportunities')} hitSlop={12}>
                <Txt v="sub" color={C.text2}>
                  {tx('الكل', 'See all')}
                </Txt>
              </Press>
            </Row>
            <HScroll testID="home-foryou" gap={12}>
              {forYou.map(({ o, why }) => (
                <ForYouTile key={o.id} id={o.id} clubId={clubOf(o).id} club={L(clubOf(o).name)} role={L(o.title).split(' — ')[0]} note={tileNote(why, daysLeft(o.deadline))} urgent={why === 'video'} />
              ))}
            </HScroll>
          </Rise>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function ForYouTile({ id, clubId, club, role, note, urgent }: { id: string; clubId: string; club: string; role: string; note: string; urgent: boolean }) {
  const { C } = useTheme();
  const ink = useArtInk();
  return (
    <Press testID={`home-opp-${id}`} onPress={(e) => irisPush(`/opportunity/${id}`, e, { rim: clubTint(clubId) })} scale={0.97}>
      <ClubArt id={clubId} radius={28} style={{ width: 158, height: 200 }}>
        <View style={{ padding: 16 }}>
          <Crest id={clubId} size={48} />
        </View>
        <View style={{ flex: 1 }} />
        <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          <Txt v="sub" color={ink.ink2} numberOfLines={1}>
            {club}
          </Txt>
          <Txt v="label" color={ink.ink} numberOfLines={1}>
            {role}
          </Txt>
          <Row gap={6} style={{ marginTop: 2 }}>
            <Dot color={urgent ? C.lime : ink.dot} />
            <Txt v="sub" color={ink.ink2} numberOfLines={1} style={{ flexShrink: 1 }}>
              {note}
            </Txt>
          </Row>
        </View>
      </ClubArt>
    </Press>
  );
}
