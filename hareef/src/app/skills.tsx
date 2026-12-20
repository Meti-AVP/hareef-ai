import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedRef, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GROUPS, PRO_THRESHOLD, SKILL_BY_ID, SKILLS, to100 } from '@/data/skills';
import { type Art, POSE_CELEBRATE, POSE_SPRINT, POSE_STAND, POSE_STRIKE_L, POSE_STRIKE_R, POSE_TACKLE } from '@/features/me/art';
import { CountTxt, Dot, Group, PlusTag, ProMeter } from '@/features/me/bits';
import { FeetHero, FootCompare, type Side, strongerFoot, WeakFoot } from '@/features/me/Feet';
import { FloatBar, HeroArt, HeroBar, Swap } from '@/features/me/Hero';
import { LockLens, useUnlockMoment } from '@/features/me/Locked';
import { useI18n } from '@/i18n';
import { groupScores, skillsInGroup, skillsTotal, strongest } from '@/logic/me/derive';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { haptic, useTheme } from '@/theme';
import type { SkillGroup, SkillId } from '@/types';
import { Hairline, Icon, irisPush, LimeButton, Panel, Press, Rise, riseIn, Row, Screen, Segmented, springLayout, Txt, useTopScrim, Well } from '@/ui';

/** How a glass tile leaves: it lets go and shrinks away. Transform only (a fade would switch its glass off first). */
const letGo = () => {
  'worklet';
  return { initialValues: { transform: [{ scale: 1 }] }, animations: { transform: [{ scale: withTiming(0, { duration: 260 }) }] } };
};

/** under, on or above the professional line (the free tier's three steps) */
const stepOf = (v: number): 0 | 1 | 2 => (v < PRO_THRESHOLD - 5 ? 0 : v <= PRO_THRESHOLD + 5 ? 1 : 2);

/**
 * Skills (docs/UX_SIMPLIFY.md 3.8). The pose changes with the group. One panel: title, one line, the groups, the
 * group's number and where it stands against the pro line, the tiles. Then the feet (moved here from Me), and one
 * quiet Plus row at the end. A reading screen: no primary button.
 */
export default function Skills() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { tx, L } = useI18n();
  const { C } = useTheme();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const p = usePlayer();
  const skills = useApp((s) => s.skills);
  const foot = useApp((s) => s.footStats);
  const posts = useApp((s) => s.posts);
  const isPlus = p.isPlus;
  const keeper = p.line === 'gk';
  /** the lock he tapped opens once, in front of him, when he comes back from paying */
  const phase = useUnlockMoment(isPlus);
  const open = phase === 'open';

  const groups = useMemo(() => GROUPS.filter((g) => keeper || g.id !== 'goalkeeper'), [keeper]);
  const [group, setGroup] = useState<SkillGroup>(keeper ? 'goalkeeper' : 'offense');
  const order = groups.map((g) => g.id);
  const prev = useRef(group);
  const dir = order.indexOf(group) >= order.indexOf(prev.current) ? 1 : -1;
  useEffect(() => {
    prev.current = group;
  }, [group]);

  const strong: Side = foot ? strongerFoot(foot) : p.profile.foot === 'left' ? 'left' : 'right';
  /** neither foot is named until the gauges have filled; then the stronger one is */
  const [side, setSide] = useState<Side | null>(null);
  /** the feet play when they scroll into view, not while they are still below the fold */
  const [feetOn, setFeetOn] = useState(false);
  useEffect(() => {
    if (!feetOn) return;
    const t = setTimeout(() => setSide((s) => s ?? strong), 1500);
    return () => clearTimeout(t);
  }, [strong, feetOn]);

  const top = useMemo(() => strongest(skills, p.line, 3), [skills, p.line]);
  const topIds = useMemo(() => new Set(top.map((s) => s.skillId)), [top]);
  const scores = useMemo(() => groupScores(skills), [skills]);
  /** where each skill went in his latest rated match, against his overall number (Plus) */
  const trend = useMemo(() => {
    const out: Partial<Record<SkillId, number>> = {};
    const byId = new Map(skills.map((s) => [s.skillId, s.value]));
    [...posts]
      .filter((x) => x.rating)
      .sort((a, b) => +new Date(a.rating!.ratedAt) - +new Date(b.rating!.ratedAt))
      .forEach((x) => x.rating!.skills.forEach((r) => byId.has(r.skillId) && (out[r.skillId] = to100(r.value) - to100(byId.get(r.skillId)!))));
    return out;
  }, [posts, skills]);
  const rated = skillsInGroup(skills, group);
  const unrated = SKILLS.filter((s) => s.group === group && !rated.some((r) => r.skillId === s.id));
  const avg = scores[group] != null ? to100(scores[group]!) : null;
  const delta = avg != null ? avg - PRO_THRESHOLD : 0;
  const g = GROUPS.find((x) => x.id === group)!;
  const total = skillsTotal(p.line);

  const POSE: Record<SkillGroup, Art> = {
    offense: strong === 'left' ? POSE_STRIKE_L : POSE_STRIKE_R,
    defense: POSE_TACKLE,
    physical: POSE_SPRINT,
    mental: POSE_CELEBRATE,
    goalkeeper: POSE_STAND,
  };
  const pose = POSE[group];
  const light = pose.tone === 'light';
  /** the square pose render starts under the status bar, so the head is never behind it */
  const headroom = Math.max(0, insets.top - 14);
  const heroH = headroom + Math.round(Math.min(width, height * 0.47));

  const scroller = useAnimatedRef<Animated.ScrollView>();
  const scrim = useTopScrim();
  const feetAt = useSharedValue(100000);
  useAnimatedReaction(
    () => scrim.y.value + height * 0.66 > feetAt.value,
    (now, before) => {
      if (now && !before) runOnJS(setFeetOn)(true);
    },
  );
  // the clock and battery stay dark while the light studio is under them
  const [barDark, setBarDark] = useState(true);
  const heroGone = heroH - insets.top - 10;
  useAnimatedReaction(
    () => scrim.y.value < heroGone,
    (now, before) => {
      if (now !== before) runOnJS(setBarDark)(now);
    },
  );
  // arriving from Me (or the analyst's note on the feet): land on the feet
  const feetY = useRef(-1);
  useEffect(() => {
    if (focus !== 'feet') return;
    const t = setTimeout(() => feetY.current >= 0 && scroller.current?.scrollTo({ y: Math.max(0, feetY.current - insets.top - 62), animated: true }), 650);
    return () => clearTimeout(t);
  }, [focus, insets.top, scroller]);

  if (!skills.length) {
    return (
      <Screen top={false}>
        {POSE_STAND.tone === 'light' ? <StatusBar style="dark" /> : null}
        <HeroArt art={POSE_STAND} headroom={headroom} height={heroH}>
          <HeroBar onLight={POSE_STAND.tone === 'light'} />
        </HeroArt>
        <Panel radius={36} pad={24} style={{ flex: 1, marginHorizontal: 8, marginTop: 8, marginBottom: Math.max(insets.bottom, 10) }}>
          <Txt v="heading" align="center">
            {tx('لسه مفيش تقييم', 'No rating yet')}
          </Txt>
          <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4 }}>
            {tx(`ارفع ماتش والمحللين هيقيّموا ${total} مهارة ورجليك الاتنين.`, `Upload a match. Analysts rate ${total} skills and both feet.`)}
          </Txt>
          <View style={{ flex: 1 }} />
          <LimeButton testID="skills-upload" label={tx('ارفع ماتش', 'Upload a match')} icon="video" onPress={(e) => irisPush('/upload', e)} />
        </Panel>
      </Screen>
    );
  }

  return (
    <Screen top={false}>
      {light ? <StatusBar style={barDark ? 'dark' : 'light'} animated /> : null}
      <Animated.ScrollView ref={scroller} showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={scrim.onScroll} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <HeroArt art={pose} headroom={headroom} height={heroH} zoomKey={group} />

        {/* the groups */}
        <Rise style={{ paddingHorizontal: 8, marginTop: 8 }}>
          <Panel radius={36} pad={0} inner={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 }}>
            <Txt v="heading" align="center">
              {tx('مهاراتك', 'Your skills')}
            </Txt>
            <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4, marginBottom: 16 }}>
              {tx(`متقيّم في ${skills.length} مهارة`, `Rated in ${skills.length} skills`)}
            </Txt>
            <Segmented
              options={groups.map((x) => ({ id: x.id, label: L(x.short) }))}
              value={group}
              onChange={(v) => {
                haptic.light();
                setGroup(v);
              }}
            />
            <Swap k={group} dir={dir}>
              <Row gap={16} style={{ marginTop: 20, paddingHorizontal: 4 }}>
                {avg != null ? (
                  <CountTxt key={group} v="numXL" value={avg} duration={800} />
                ) : (
                  <Txt v="numXL" color={C.text4}>
                    –
                  </Txt>
                )}
                <View style={{ flex: 1 }}>
                  <Txt v="heading">{L(g.name)}</Txt>
                  <Row gap={6}>
                    {avg != null && delta > 0 ? <Dot on size={6} /> : null}
                    <Txt v="sub" color={C.text2}>
                      {avg == null ? tx('لسه متقيّمتش', 'Not rated yet') : delta > 0 ? tx(`فوق خط المحترف بـ ${delta}`, `${delta} above the pro line`) : delta === 0 ? tx('على خط المحترف', 'On the pro line') : tx(`فاضل ${-delta} على خط المحترف`, `${-delta} to the pro line`)}
                    </Txt>
                  </Row>
                </View>
              </Row>
              {/* the pro line is the tick on the meter; the line above already names it */}
              {avg != null ? (
                <View style={{ paddingHorizontal: 4, marginTop: 4 }}>
                  <ProMeter key={group} value={avg} height={5} />
                </View>
              ) : null}

              {rated.length ? (
                <Row gap={8} wrap style={{ marginTop: 16 }}>
                  {rated.map((s, i) => {
                    const numbered = open || topIds.has(s.skillId);
                    return (
                      <SkillTile
                        key={`${s.skillId}-${numbered ? 'n' : 'l'}`}
                        entering={riseIn(Math.min(i, 5))}
                        name={L(SKILL_BY_ID[s.skillId].name)}
                        value={to100(s.value)}
                        i={i}
                        best={top[0]?.skillId === s.skillId}
                        numbered={numbered}
                        plus={open}
                        trend={open ? trend[s.skillId] : undefined}
                        wide={rated.length % 2 === 1 && i === 0}
                        onLocked={(e) => irisPush('/plus', e, { rim: C.plus })}
                      />
                    );
                  })}
                </Row>
              ) : null}

              {unrated.length && open ? (
                <Txt v="cap" color={C.text3} style={{ marginTop: 12, paddingHorizontal: 4 }}>
                  {tx('لسه متقيّمتش: ', 'Not rated yet: ')}
                  {unrated.map((s) => L(s.name)).join(tx('، ', ', '))}
                </Txt>
              ) : null}
            </Swap>
          </Panel>
        </Rise>

        {/* the feet (moved here from Me, docs/UX_SIMPLIFY.md S5) */}
        {foot ? (
          <Animated.View
            testID="skills-feet"
            layout={springLayout}
            onLayout={(e) => {
              feetY.current = e.nativeEvent.layout.y;
              feetAt.value = e.nativeEvent.layout.y;
              if (e.nativeEvent.layout.y < height * 0.66) setFeetOn(true);
            }}>
            <Rise i={1} style={{ paddingHorizontal: 8, marginTop: 8 }}>
              <Panel radius={36} pad={0} inner={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 20 }}>
                <Txt v="heading" align="center">
                  {tx('يمين ولا شمال', 'Right or left')}
                </Txt>
                <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4, marginBottom: 16, paddingHorizontal: 8 }}>
                  {strong === 'right' ? tx('10 دقايق بالشمال كل يوم هتفرق مع الأندية', 'Ten minutes a day with your left shows to clubs') : tx('10 دقايق باليمين كل يوم هتفرق مع الأندية', 'Ten minutes a day with your right shows to clubs')}
                </Txt>
                <FeetHero foot={foot} selected={side} onSelect={setSide} width={width - 16 - 32} play={feetOn} delay={150} />
                {open ? (
                  <Rise from={12} fade>
                    <Hairline style={{ marginVertical: 16 }} />
                    <View style={{ paddingHorizontal: 4, gap: 16 }}>
                      <FootCompare foot={foot} delay={200} />
                      <WeakFoot foot={foot} />
                    </View>
                  </Rise>
                ) : null}
              </Panel>
            </Rise>
          </Animated.View>
        ) : null}

        {/* the one quiet Plus row at the end (S4, S5): it lets go when he comes back a member */}
        {!open ? (
          <Animated.View layout={springLayout} exiting={letGo} style={{ paddingHorizontal: 8, marginTop: 8 }}>
            <Group radius={36}>
              <Press testID="skills-locked" scale={0.985} disabled={phase === 'opening'} onPress={(e) => irisPush('/plus', e, { rim: C.plus })}>
                <Row gap={12} style={{ minHeight: 72, paddingHorizontal: 16, paddingVertical: 12 }}>
                  <LockLens size={44} opening={phase === 'opening'} />
                  <View style={{ flex: 1 }}>
                    <Txt v="label" numberOfLines={1}>
                      {phase === 'opening' ? tx('أرقامك كلها اتفتحت', 'Every number is open') : tx('كل الأرقام', 'Every number')}
                    </Txt>
                    {phase === 'opening' ? null : (
                      <Txt v="sub" color={C.text2} numberOfLines={1}>
                        {tx(`الـ ${total} مهارة ومقارنة الرجلين`, `All ${total} skills and the foot comparison`)}
                      </Txt>
                    )}
                  </View>
                  {phase === 'opening' ? null : <PlusTag />}
                </Row>
              </Press>
            </Group>
          </Animated.View>
        ) : null}
      </Animated.ScrollView>

      <FloatBar onLight={light} scrim={scrim} />
    </Screen>
  );
}

/**
 * One skill. Numbered: its name, a big thin number, a meter against the professional line (Plus adds the distance
 * to the line and the trend). Not numbered (free): its name and three steps, under, on or above the line. The top
 * skill carries the signal dot; no tile is lit (nothing here is a choice).
 */
function SkillTile({ name, value, i, best, wide, numbered, plus, trend, onLocked, entering }: { name: string; value: number; i: number; best?: boolean; wide?: boolean; numbered: boolean; plus: boolean; trend?: number; onLocked: (e: Parameters<typeof irisPush>[1]) => void; /** how the tile arrives when its group is chosen or its number opens (transform only: it is glass) */ entering?: ReturnType<typeof riseIn> }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const d = value - PRO_THRESHOLD;
  const step = stepOf(value);
  const bar = step === 2 ? C.lime : step === 1 ? C.text2 : C.text3;
  const head = (
    <Row gap={6} style={{ flex: 1 }}>
      {best ? <Dot on size={6} /> : null}
      <Txt v="sub" color={best ? C.text : C.text2} numberOfLines={1} style={{ flexShrink: 1 }}>
        {name}
      </Txt>
    </Row>
  );
  const body = numbered ? (
    <Well pad={16} style={{ height: 128 }}>
      <Row justify="space-between" align="flex-start" gap={6}>
        {head}
        {plus ? (
          <Txt v="cap" color={d >= 0 ? C.text2 : C.text3}>
            {d > 0 ? `+${d}` : d === 0 ? '0' : `−${-d}`}
          </Txt>
        ) : null}
      </Row>
      <Row gap={8} align="baseline">
        <CountTxt v="numL" value={value} delay={120 + Math.min(i, 5) * 70} duration={700} />
        {plus && trend ? (
          <Row gap={2}>
            <Icon name={trend > 0 ? 'arrow.up' : 'arrow.down'} size={11} color={trend > 0 ? C.lime : C.text3} />
            <Txt v="cap" color={C.text2}>
              {Math.abs(trend)}
            </Txt>
          </Row>
        ) : null}
      </Row>
      <View style={{ flex: 1 }} />
      <ProMeter value={value} delay={120 + Math.min(i, 5) * 70} />
    </Well>
  ) : (
    <Well interactive pad={16} style={{ height: 128 }}>
      {head}
      <View style={{ flex: 1 }} />
      <Txt v="label" color={step ? C.text : C.text3} numberOfLines={1}>
        {step === 2 ? tx('فوق الخط', 'Above the line') : step === 1 ? tx('على الخط', 'On the line') : tx('تحت الخط', 'Under the line')}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 8, marginBottom: 4 }}>
        {[0, 1, 2].map((k) => (
          <View key={k} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: k <= step ? bar : C.line }} />
        ))}
      </View>
    </Well>
  );
  return (
    <Animated.View entering={entering} layout={springLayout} style={{ width: wide ? '100%' : '48.6%' }}>
      {numbered ? (
        body
      ) : (
        <Press scale={0.97} onPress={onLocked}>
          {body}
        </Press>
      )}
    </Animated.View>
  );
}
