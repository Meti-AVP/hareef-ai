import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { Platform, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { POSITION_BY_ID } from '@/data/geo';
import { GROUPS, LEVELS, PRO_THRESHOLD, SKILL_BY_ID, TALENT_THRESHOLD, to100 } from '@/data/skills';
import { FEET_MIRROR, FOOTMAP_LEFT, FOOTMAP_RIGHT } from '@/features/me/art';
import { ArtView, CountTxt, ProMeter, TopFade } from '@/features/me/bits';
import { DRILLS } from '@/features/me/copy';
import { FeetLine, strongerFoot } from '@/features/me/Feet';
import { LockLens, useUnlockMoment } from '@/features/me/Locked';
import { playerCode } from '@/features/me/PlayerCard';
import { useI18n } from '@/i18n';
import { gaps, groupScores, REPORT_MIN_SKILLS, strongest, topPercent } from '@/logic/me/derive';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { PAD, useTheme } from '@/theme';
import { GlassCircle, Hairline, irisPush, LimeButton, Meter, Panel, Ring, Rise, Row, Screen, toast, TopBar, Txt, withAlpha, Wordmark } from '@/ui';

/** the average Score of players of his position and age on Hareef (demo figure: the Talent threshold) */
const AGE_AVERAGE = TALENT_THRESHOLD;

/**
 * The scouting report (docs/UX_SIMPLIFY.md 3.21, pattern C): the document a club receives. Letterhead, number and date, who rated him, his matches,
 * where he stands for his age, what he is good at, three drills, and where he is heading. Paid; a free player
 * sees its head and its shape.
 */
export default function Report() {
  const insets = useSafeAreaInsets();
  const { tx, L, lang, date } = useI18n();
  const { C } = useTheme();
  const p = usePlayer();
  const skills = useApp((s) => s.skills);
  const foot = useApp((s) => s.footStats);
  const posts = useApp((s) => s.posts);
  const isPlus = p.isPlus;
  const phase = useUnlockMoment(isPlus);
  const ready = skills.length >= REPORT_MIN_SKILLS;
  const masked = phase !== 'open';

  const name = (lang === 'en' && p.profile.nameEn) || p.profile.name || tx('لاعب جديد', 'New player');
  const pos = p.profile.positions[0] ? POSITION_BY_ID[p.profile.positions[0]] : undefined;
  const where = [pos ? L(pos.name) : null, p.governorate ? L(p.governorate.name) : null, p.profile.birthYear].filter(Boolean).join('  ·  ');
  const body = [p.profile.heightCm ? tx(`${p.profile.heightCm} سم`, `${p.profile.heightCm} cm`) : null, p.profile.weightKg ? tx(`${p.profile.weightKg} كجم`, `${p.profile.weightKg} kg`) : null, p.profile.currentClub].filter(Boolean).join('  ·  ');
  const scores = useMemo(() => groupScores(skills), [skills]);
  const best = useMemo(() => strongest(skills, p.line, 3), [skills, p.line]);
  const weak = useMemo(() => gaps(skills, p.line, 3), [skills, p.line]);
  const matches = useMemo(() => posts.filter((x) => x.kind === 'match' && x.rating).sort((a, b) => +new Date(a.rating!.ratedAt) - +new Date(b.rating!.ratedAt)), [posts]);
  const last = matches[matches.length - 1]?.rating;
  const groups = GROUPS.filter((g) => (p.line === 'gk' ? true : g.id !== 'goalkeeper') && scores[g.id] != null);
  const n = (v: number | string) => (masked ? '··' : String(v));
  const reportNo = `R-${playerCode(p.profile.username, p.profile.birthYear).replace('HRF-', '')}`;
  const next = p.level < 5 ? LEVELS[p.level] : null;

  const share = async () => {
    const msg = tx(
      `تقرير كشّاف حرّيف رقم ${reportNo}\n${name} · ${where}\nالسكور ${p.score} · ضمن أفضل ${topPercent(p.score)}% في سنّه ومركزه\nhttps://hareef.app/r/${reportNo}`,
      `Hareef scouting report ${reportNo}\n${name} · ${where}\nScore ${p.score} · top ${topPercent(p.score)}% for his age and position\nhttps://hareef.app/r/${reportNo}`,
    );
    try {
      if (Platform.OS === 'web') throw new Error('copy instead');
      await Share.share({ message: msg });
    } catch {
      await Clipboard.setStringAsync(msg).catch(() => {});
      toast({ message: tx('لينك التقرير اتنسخ', 'Report link copied'), icon: 'square.and.arrow.up' });
    }
  };

  if (!ready) {
    return (
      <Screen top={false}>
        <TopBar title={tx('تقرير الكشّاف', 'Scouting report')} />
        <View style={{ flex: 1, paddingHorizontal: PAD, paddingBottom: Math.max(insets.bottom, 12) + 6 }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Ring size={170} stroke={6} value={skills.length} max={REPORT_MIN_SKILLS}>
              <Txt v="numL" align="center">
                {skills.length}
                <Txt v="numS" color={C.text3}>
                  {`  /  ${REPORT_MIN_SKILLS}`}
                </Txt>
              </Txt>
            </Ring>
            <Txt v="heading" align="center" style={{ marginTop: 22 }}>
              {tx(`فاضل ${REPORT_MIN_SKILLS - skills.length} مهارة متقيّمة`, `${REPORT_MIN_SKILLS - skills.length} more rated skills to go`)}
            </Txt>
            <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4, paddingHorizontal: 30 }}>
              {tx('التقرير بيتكتب لما المحللين يقيّموا 12 مهارة على الأقل. كل ماتش بترفعه بيقرّبك.', 'The report is written once analysts have rated at least 12 skills. Every match you upload gets you closer.')}
            </Txt>
          </View>
          <LimeButton testID="report-upload" label={tx('ارفع ماتش', 'Upload a match')} icon="video" onPress={(e) => irisPush('/upload', e)} />
        </View>
      </Screen>
    );
  }

  const doc = (
    <View style={{ gap: 12 }}>
      {/* letterhead and the player */}
      <Rise>
        <Panel radius={32} pad={20}>
          <Row justify="space-between" align="flex-start">
            <View>
              <Wordmark height={22} />
              <Txt v="cap" color={C.text3} style={{ marginTop: 4 }}>
                {tx('تقرير كشّاف', 'Scouting report')}
              </Txt>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt v="track" testID="report-no">
                {reportNo}
              </Txt>
              <Txt v="cap" color={C.text3} style={{ marginTop: 4 }}>
                {date(last?.ratedAt ?? '2026-12-07', { day: 'numeric', month: 'long', year: 'numeric' })}
              </Txt>
            </View>
          </Row>
          <Hairline style={{ marginVertical: 16 }} />
          <Row gap={16}>
            <Ring size={84} stroke={4} value={p.score} delay={200}>
              <CountTxt v="numM" value={p.score} delay={200} align="center" />
            </Ring>
            <View style={{ flex: 1 }}>
              <Txt v="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {name}
              </Txt>
              <Txt v="sub" color={C.text2} numberOfLines={1}>
                {where}
              </Txt>
              {body ? (
                <Txt v="cap" color={C.text3} numberOfLines={1}>
                  {body}
                </Txt>
              ) : null}
            </View>
          </Row>
          {last ? (
            <Txt v="cap" color={C.text3} style={{ marginTop: 16 }}>
              {tx('قيّمه: ', 'Rated by: ')}
              {L(last.analyst)}
            </Txt>
          ) : null}
        </Panel>
      </Rise>

      {/* where he stands for his age */}
      <Rise i={1}>
        <Panel radius={32} pad={20}>
          <Txt v="label">{tx('مكانه وسط سنّه ومركزه', 'Where he stands for his age and position')}</Txt>
          <View style={{ marginTop: 16 }}>
            <Meter value={masked ? 0 : p.score} height={5} delay={300} />
            <Mark at={AGE_AVERAGE} tone={C.text3} />
            <Mark at={PRO_THRESHOLD} tone={C.text} />
          </View>
          {/* his own Score is in the letterhead; here only what it is measured against */}
          <Row justify="space-between" style={{ marginTop: 12 }}>
            <Stat label={tx('متوسط سنّه', 'Average for his age')} value={n(AGE_AVERAGE)} />
            <Stat label={tx('خط المحترف', 'Pro line')} value={String(PRO_THRESHOLD)} />
            <Stat label={tx('ترتيبه', 'Rank')} value={masked ? '··' : tx(`أفضل ${topPercent(p.score)}%`, `Top ${topPercent(p.score)}%`)} />
          </Row>
        </Panel>
      </Rise>

      {/* his matches */}
      {matches.length ? (
        <Rise i={2}>
          <Panel radius={32} pad={20}>
            <Txt v="label">{tx('ماتشاته المتقيّمة', 'His rated matches')}</Txt>
            <View style={{ gap: 12, marginTop: 12 }}>
              {matches.map((x, i) => (
                <Row key={x.id} gap={12}>
                  <Txt v="sub" color={C.text2} style={{ width: 70 }}>
                    {date(x.createdAt)}
                  </Txt>
                  <View style={{ flex: 1 }}>
                    <Meter value={masked ? 0 : x.rating!.overall} max={5} delay={300 + i * 90} />
                  </View>
                  <Txt v="numS" color={masked ? C.text3 : C.text}>
                    {masked ? '··' : x.rating!.overall.toFixed(1)}
                    <Txt v="cap" color={C.text3}>
                      {' / 5'}
                    </Txt>
                  </Txt>
                </Row>
              ))}
            </View>
          </Panel>
        </Rise>
      ) : null}

      {/* the picture */}
      <Rise i={3}>
        <Panel radius={32} pad={20}>
          <Txt v="label">{tx('الصورة العامة', 'The overall picture')}</Txt>
          <View style={{ gap: 12, marginTop: 12 }}>
            {groups.map((g, i) => (
              <Row key={g.id} gap={12}>
                <Txt v="sub" color={C.text2} style={{ width: 62 }}>
                  {L(g.name)}
                </Txt>
                <View style={{ flex: 1 }}>{masked ? <ProMeter value={0} dim /> : <ProMeter value={to100(scores[g.id]!)} delay={300 + i * 90} />}</View>
                <Txt v="numS" style={{ width: 36 }} color={masked ? C.text3 : C.text}>
                  {n(to100(scores[g.id]!))}
                </Txt>
              </Row>
            ))}
          </View>
          <Hairline style={{ marginVertical: 16 }} />
          <Txt v="cap" color={C.text2}>
            {tx('أقوى ما فيه', 'Strongest')}
          </Txt>
          <Txt v="body" color={masked ? C.text3 : C.text} style={{ marginTop: 2 }}>
            {masked ? '· · · · · · · · · · · · · · · · ·' : best.map((s) => `${L(SKILL_BY_ID[s.skillId].name)} ${to100(s.value)}`).join(tx('  ·  ', '  ·  '))}
          </Txt>
        </Panel>
      </Rise>

      {/* feet */}
      {foot ? (
        <Rise i={4}>
          <Panel radius={32} pad={20}>
            <Txt v="label" style={{ marginBottom: 8 }}>
              {tx('يمين ولا شمال', 'Right or left')}
            </Txt>
            <FeetLine
              foot={foot}
              delay={500}
              room={150}
              center={<ArtView art={strongerFoot(foot) === 'right' ? FOOTMAP_RIGHT : FOOTMAP_LEFT} style={[{ height: 168, aspectRatio: FOOTMAP_RIGHT.ratio, marginTop: -8 }, FEET_MIRROR ? { transform: [{ scaleX: -1 }] } : null]} />}
            />
          </Panel>
        </Rise>
      ) : null}

      {/* the analyst, and three drills */}
      <Rise i={5}>
        <Panel radius={32} pad={20}>
          <Txt v="label">{tx('رأي المحلل', 'The analyst says')}</Txt>
          {last ? (
            <Txt v="body" color={masked ? C.text3 : C.text} style={{ marginTop: 8 }}>
              {masked ? '· · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · · ·' : L(last.note)}
            </Txt>
          ) : null}
          <Hairline style={{ marginVertical: 16 }} />
          <Txt v="cap" color={C.text2}>
            {tx('3 تمارين للشهر الجاي', 'Three drills for the next month')}
          </Txt>
          <View style={{ gap: 10, marginTop: 10 }}>
            {weak.map((s, i) => {
              const drill = DRILLS[s.skillId];
              return (
                <Row key={s.skillId} gap={12} align="flex-start">
                  <Txt v="label" color={C.text3} style={{ width: 16 }}>
                    {i + 1}
                  </Txt>
                  <View style={{ flex: 1 }}>
                    <Txt v="label">
                      {L(SKILL_BY_ID[s.skillId].name)}
                      <Txt v="sub" color={C.text3}>
                        {`   ${n(to100(s.value))}`}
                      </Txt>
                    </Txt>
                    <Txt v="sub" color={masked ? C.text3 : C.text2}>
                      {masked ? '· · · · · · · · · · · · · · · · · · · ·' : drill ? L(drill) : tx('15 دقيقة، 3 مرات في الأسبوع.', '15 minutes, three times a week.')}
                    </Txt>
                  </View>
                </Row>
              );
            })}
          </View>
        </Panel>
      </Rise>

      {/* where he is heading */}
      {next ? (
        <Rise i={6}>
          <Panel radius={32} pad={20}>
            <Txt v="cap" color={C.text2}>
              {tx('ماشي ناحية', 'Heading for')}
            </Txt>
            <Row justify="space-between" align="flex-end">
              <Txt v="heading">{L(next.name)}</Txt>
              <Txt v="sub" color={C.text3}>
                {tx(`المستوى ${next.level}`, `Level ${next.level}`)}
              </Txt>
            </Row>
            <Txt v="sub" color={C.text2} style={{ marginTop: 2 }}>
              {p.score >= PRO_THRESHOLD
                ? tx('سكوره فوق خط المحترف. ناقصه ماتشات متقيّمة تأكّد المستوى.', 'His Score is above the pro line. He needs more rated matches to confirm it.')
                : tx(`ناقصه ${Math.max(0, (next.level === 5 ? PRO_THRESHOLD : TALENT_THRESHOLD) - p.score)} نقط على السكور المطلوب، وماتش متقيّم كمان.`, `He is ${Math.max(0, (next.level === 5 ? PRO_THRESHOLD : TALENT_THRESHOLD) - p.score)} points from the Score it takes, and one more rated match.`)}
            </Txt>
          </Panel>
        </Rise>
      ) : null}
    </View>
  );

  return (
    <Screen top={false}>
      <TopBar title={tx('تقرير الكشّاف', 'Scouting report')} right={phase === 'open' ? <GlassCircle icon="square.and.arrow.up" testID="report-share-top" label={tx('شارك', 'Share')} onPress={share} /> : undefined} />
      <View style={{ flex: 1 }}>
        <ScrollView scrollEnabled={phase === 'open'} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + 120 }}>
          {doc}
        </ScrollView>
        <TopFade />
      </View>

      {phase === 'open' ? (
        <View pointerEvents="box-none" style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
          <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), withAlpha(C.bg, 0.9), C.bg]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
          <LimeButton testID="report-share" label={tx('ابعت التقرير لنادي', 'Send the report to a club')} icon="square.and.arrow.up" onPress={share} />
        </View>
      ) : (
        <View pointerEvents="box-none" style={[styles.veil, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
          <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), withAlpha(C.bg, 0.9), C.bg]} locations={[0, 0.3, 0.48]} style={StyleSheet.absoluteFill} />
          <View style={{ flex: 1 }} />
          <Rise i={4} style={{ alignItems: 'center' }}>
            <LockLens size={84} opening={phase === 'opening'} />
            <Txt v="heading" align="center" style={{ marginTop: 16 }}>
              {phase === 'opening' ? tx('تقريرك اتفتح', 'Your report is open') : tx('تقريرك مكتوب وجاهز', 'Your report is written and ready')}
            </Txt>
            <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4, marginBottom: 20, paddingHorizontal: 24 }}>
              {tx('ده اللي النادي بيستلمه عنك: مكانك وسط سنّك، ماتشاتك، رأي المحلل، و3 تمارين.', 'This is what a club receives about you: where you stand for your age, your matches, the analyst’s view and three drills.')}
            </Txt>
          </Rise>
          {phase === 'opening' ? <View style={{ height: 56 }} /> : <LimeButton testID="report-plus" tone="plus" label={tx('افتح تقريري مع بلس', 'Open my report with Plus')} onPress={(e) => irisPush('/plus', e, { rim: C.plus })} />}
        </View>
      )}
    </Screen>
  );
}

/** A tick on the scale (the average for his age, the pro line). */
function Mark({ at, tone }: { at: number; tone: string }) {
  const { isRTL } = useI18n();
  return <View style={[{ position: 'absolute', top: -4, width: 2, height: 13, borderRadius: 1, backgroundColor: tone }, isRTL ? { right: `${at}%` } : { left: `${at}%` }]} />;
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const { C } = useTheme();
  return (
    <View style={{ flexShrink: 1 }}>
      <Txt v="label" color={tone ?? C.text} numberOfLines={1}>
        {value}
      </Txt>
      <Txt v="cap" color={C.text3} numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: PAD, paddingTop: 30 },
  veil: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%', paddingHorizontal: PAD },
});
