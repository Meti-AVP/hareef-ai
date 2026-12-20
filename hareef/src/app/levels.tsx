import { LinearGradient } from 'expo-linear-gradient';
import { type GestureResponderEvent, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LEVELS, PRO_THRESHOLD, TALENT_THRESHOLD } from '@/data/skills';
import { type Art, STAMP_APPS, STAMP_SKILLS, STAMP_VIDEOS, TROPHY } from '@/features/me/art';
import { ArtView, Dot, SectionHead, TopFade } from '@/features/me/bits';
import { LevelRing } from '@/features/me/LevelRing';
import { useI18n } from '@/i18n';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { PAD, useTheme } from '@/theme';
import type { L10n } from '@/types';
import { HScroll, Icon, irisPush, irisReset, LimeButton, Meter, Panel, Press, Rise, Row, Screen, TopBar, Txt, Well, withAlpha } from '@/ui';

/** What each level opens for the player. */
const UNLOCKS: L10n[] = [
  { ar: 'تتصفّح الفرص والأندية', en: 'Browse opportunities and clubs' },
  { ar: 'ترفع ماتشاتك وتعلّم نفسك فيها', en: 'Upload matches and tag yourself' },
  { ar: 'سكور حرّيف وتقدّم على الفرص', en: 'Your Hareef Score, and you can apply' },
  { ar: 'أولوية في التقييم والأندية تشوف سكورك', en: 'Priority rating, clubs see your Score' },
  { ar: 'المحللين يرشّحوك للأندية مباشرة', en: 'Analysts refer you straight to clubs' },
];

/**
 * Levels (docs/UX_SIMPLIFY.md 3.18, pattern C): the level's name in the bar and "level 4 of 5" once under it; the
 * ring with his stop; exactly what the next level takes; his progress stamps (moved here from Home); the levels
 * behind him folded into one line. One primary: upload a match.
 */
export default function Levels() {
  const insets = useSafeAreaInsets();
  const { tx, L } = useI18n();
  const { C } = useTheme();
  const p = usePlayer();
  const applications = useApp((s) => s.applications);
  const appliedThisMonth = useApp((s) => s.appliedThisMonth);
  const level = LEVELS[p.level - 1];
  const next = p.level < 5 ? LEVELS[p.level] : null;
  const rated = p.ratedMatchPosts.length;

  // what the next level takes, from the same rules that compute the level (store/selectors)
  const needs: { key: string; label: string; have: number; of: number }[] = [];
  if (p.level === 1) needs.push({ key: 'profile', label: tx('كمّل بروفايلك الأساسي', 'Finish your basic profile'), have: 0, of: 1 });
  if (p.level === 2) needs.push({ key: 'videos', label: tx('أول ماتش ليك يتقيّم', 'Your first match gets rated'), have: rated, of: 1 });
  if (p.level === 3) {
    needs.push({ key: 'videos', label: tx('ماتشين متقيّمين', '2 rated matches'), have: rated, of: 2 });
    needs.push({ key: 'score', label: tx(`سكور ${TALENT_THRESHOLD} أو أكتر`, `A Score of ${TALENT_THRESHOLD} or more`), have: p.score, of: TALENT_THRESHOLD });
  }
  if (p.level === 4) {
    needs.push({ key: 'videos', label: tx('3 ماتشات متقيّمة', '3 rated matches'), have: rated, of: 3 });
    needs.push({ key: 'score', label: tx(`سكور ${PRO_THRESHOLD} أو أكتر`, `A Score of ${PRO_THRESHOLD} or more`), have: p.score, of: PRO_THRESHOLD });
  }
  const cta =
    p.level === 1
      ? { label: tx('كمّل بروفايلك', 'Finish your profile'), route: '/setup' as const, icon: 'person' }
      : p.level < 5
        ? { label: tx('ارفع ماتش', 'Upload a match'), route: '/upload' as const, icon: 'video' }
        : { label: tx('شوف الفرص', 'See opportunities'), route: '/(tabs)/opportunities' as const, icon: 'scope' };

  // the progress stamps (from Home, H8); a stamp whose count the next-level panel already shows is not repeated
  const stamps: { id: string; title: string; done: number; of: number; art: Art; go: (e: GestureResponderEvent) => void }[] = [
    { id: 'videos', title: tx('ماتشات متقيّمة', 'Rated matches'), done: Math.min(3, rated), of: 3, art: STAMP_VIDEOS, go: (e: GestureResponderEvent) => (p.ratedMatchPosts[0] ? irisPush(`/video/${p.ratedMatchPosts[0].id}`, e) : irisPush('/upload', e)) },
    { id: 'apps', title: tx('تقديمات الشهر', 'Applications'), done: Math.min(3, appliedThisMonth), of: 3, art: STAMP_APPS, go: (e: GestureResponderEvent) => (applications.length ? irisPush('/applications', e) : irisReset('/(tabs)/opportunities', e)) },
    { id: 'skills', title: tx('مهارات اتقيّمت', 'Skills rated'), done: Math.min(5, Math.round(p.ratedSkillsCount / 5)), of: 5, art: STAMP_SKILLS, go: (e: GestureResponderEvent) => irisPush('/skills', e) },
  ].filter((s) => !needs.some((n) => n.key === s.id));
  const behind = LEVELS.filter((l) => l.level < p.level);

  return (
    <Screen top={false}>
      <TopBar title={L(level.name)} />
      <Txt v="sub" align="center" color={C.text2} style={{ marginTop: -4 }}>
        {tx(`المستوى ${p.level} من 5`, `Level ${p.level} of 5`)}
      </Txt>
      <View style={{ flex: 1, marginTop: 8 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 112 }}>
          {/* the ring (a drawing and a render, no glass: it may fade in) */}
          <Rise fade style={{ alignItems: 'center', marginTop: 4 }}>
            <LevelRing size={300} level={p.level}>
              <ArtView art={TROPHY} style={{ width: 168, height: 168, marginTop: -6 }} />
            </LevelRing>
            <Txt v="sub" align="center" color={C.text2} style={{ marginTop: -36, paddingHorizontal: 40 }}>
              {L(UNLOCKS[p.level - 1])}
            </Txt>
          </Rise>

          {/* what the next one takes */}
          {next ? (
            <Rise i={1} style={{ paddingHorizontal: PAD, marginTop: 24 }}>
              <Panel radius={32} pad={20}>
                <Txt v="cap" color={C.text3}>
                  {tx('المستوى الجاي', 'Next level')}
                </Txt>
                <Txt v="heading">{L(next.name)}</Txt>
                <Txt v="sub" color={C.text2}>
                  {L(UNLOCKS[next.level - 1])}
                </Txt>
                <View style={{ gap: 8, marginTop: 16 }}>
                  {needs.map((n, i) => {
                    const done = n.have >= n.of;
                    return (
                      <Well key={n.key} pad={16}>
                        <Row justify="space-between">
                          <Row gap={8} style={{ flex: 1 }}>
                            {done ? <Icon name="checkmark.circle.fill" size={16} color={C.lime} /> : null}
                            <Txt v="label" style={{ flexShrink: 1 }} color={done ? C.text2 : C.text}>
                              {n.label}
                            </Txt>
                          </Row>
                          <Txt v="numS">
                            {Math.min(n.have, n.of)}
                            <Txt v="sub" color={C.text3}>
                              {`  /  ${n.of}`}
                            </Txt>
                          </Txt>
                        </Row>
                        <View style={{ marginTop: 8 }}>
                          <Meter value={Math.min(n.have, n.of)} max={n.of} delay={500 + i * 120} />
                        </View>
                      </Well>
                    );
                  })}
                </View>
              </Panel>
            </Rise>
          ) : null}

          {/* his progress */}
          {stamps.length ? (
            <Rise i={2} style={{ marginTop: 24 }}>
              <SectionHead title={tx('تقدّمك', 'Your progress')} style={{ paddingHorizontal: PAD }} />
              <HScroll gap={12} testID="levels-stamps">
                {stamps.map((s) => (
                  <Press key={s.id} testID={`levels-stamp-${s.id}`} onPress={s.go} scale={0.97}>
                    <Panel radius={28} pad={0} style={{ width: 200 }}>
                      <Row justify="space-between" style={{ paddingHorizontal: 16, height: 84 }}>
                        <View>
                          <Txt v="label">{s.title}</Txt>
                          <Row gap={6} style={{ marginTop: 8 }}>
                            {Array.from({ length: s.of }).map((_, i) => (
                              <Dot key={i} on={i < s.done} size={8} />
                            ))}
                          </Row>
                        </View>
                        <ArtView art={s.art} style={{ width: 56, height: 56 }} />
                      </Row>
                    </Panel>
                  </Press>
                ))}
              </HScroll>
            </Rise>
          ) : null}

          {/* the levels behind him, folded into one line */}
          {behind.length ? (
            <Rise i={3} fade style={{ paddingHorizontal: PAD, marginTop: 24 }}>
              <Row gap={8} justify="center">
                <Icon name="checkmark" size={14} color={C.text3} />
                <Txt v="sub" color={C.text3} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {tx('عدّيت: ', 'Done: ')}
                  {behind.map((l) => L(l.name)).join(tx('، ', ', '))}
                </Txt>
              </Row>
            </Rise>
          ) : null}
        </ScrollView>
        <TopFade />
      </View>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: PAD, paddingBottom: Math.max(insets.bottom, 12) + 6, paddingTop: 32 }}>
        <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), withAlpha(C.bg, 0.9), C.bg]} locations={[0, 0.45, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <LimeButton testID="levels-cta" label={cta.label} icon={cta.icon} onPress={(e) => (cta.route === '/(tabs)/opportunities' ? irisReset(cta.route, e) : irisPush(cta.route, e))} />
      </View>
    </Screen>
  );
}
