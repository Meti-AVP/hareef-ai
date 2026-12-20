import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import { STATUS_STEP } from '@/logic/opps/logic';
import { spring, useTheme } from '@/theme';
import type { Application, ApplicationStatus } from '@/types';
import { Icon, riseIn, Row, springLayout, Txt } from '@/ui';
import { Segments, Tag } from './parts';

export type NodeState = 'done' | 'now' | 'ahead' | 'missed';

export const ORDER: ApplicationStatus[] = ['applied', 'review', 'shortlisted', 'referred', 'invited', 'signed'];

/** The six steps of an application, in words. */
export function useSteps() {
  const { tx } = useI18n();
  return [
    { title: tx('قدّمت', 'Applied'), hint: tx('طلبك وصل ومعاه الماتش بتاعك وسكورك.', 'Your application arrived with your match and your score.') },
    { title: tx('مراجعة المحللين', 'Analyst review'), hint: tx('المحللين بيراجعوا الماتش وبيقارنوك بباقي المتقدمين.', 'Analysts watch the match and compare you with the other applicants.') },
    { title: tx('القايمة القصيرة', 'Shortlist'), hint: tx('أحسن المتقدمين بيدخلوا القايمة القصيرة.', 'The best applicants make the shortlist.') },
    { title: tx('الترشيح للنادي', 'Referred to the club'), hint: tx('المحللين بيبعتوا ملفك للنادي.', 'Analysts send your file to the club.') },
    { title: tx('دعوة الاختبار', 'Trial invitation'), hint: tx('النادي بيبعتلك الميعاد والمكان.', 'The club sends you the date and the place.') },
    { title: tx('التعاقد', 'Signing'), hint: tx('اختبار في النادي، وبعده القرار.', 'A trial at the club, then the decision.') },
  ];
}

export const stateOf = (i: number, status: ApplicationStatus): NodeState => {
  const at = STATUS_STEP[status];
  if (status === 'not_selected') return i < at ? 'done' : i === at ? 'missed' : 'ahead';
  if (status === 'signed') return 'done';
  return i < at ? 'done' : i === at ? 'now' : 'ahead';
};

/**
 * One point of the journey, drawn with the ring. Done = a disc with a tick (signal colour). Now = the brand mark
 * itself (ball inside the ring) with a slow breathing ring: the one thing on the page allowed to loop, because it
 * is the thing waiting for the player. Ahead = an empty ring. When the state moves, the old drawing dissolves into
 * the new one with a spring (plain marks, no glass, so they may fade).
 */
export function StepNode({ state, size = 30 }: { state: NodeState; size?: number }) {
  const { C } = useTheme();
  const done = useSharedValue(state === 'done' ? 1 : 0);
  const now = useSharedValue(state === 'now' ? 1 : 0);
  const ahead = useSharedValue(state === 'ahead' ? 1 : 0);
  const missed = useSharedValue(state === 'missed' ? 1 : 0);
  const breath = useSharedValue(0);
  useEffect(() => {
    done.value = withSpring(state === 'done' ? 1 : 0, spring.snap);
    now.value = withSpring(state === 'now' ? 1 : 0, spring.snap);
    ahead.value = withSpring(state === 'ahead' ? 1 : 0, spring.snap);
    missed.value = withSpring(state === 'missed' ? 1 : 0, spring.snap);
    if (state === 'now') breath.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1, false);
    else {
      cancelAnimation(breath);
      breath.value = 0;
    }
    return () => cancelAnimation(breath);
  }, [state, done, now, ahead, missed, breath]);
  const sDone = useAnimatedStyle(() => ({ opacity: done.value, transform: [{ scale: 0.5 + done.value * 0.5 }] }));
  const sNow = useAnimatedStyle(() => ({ opacity: now.value, transform: [{ scale: 0.6 + now.value * 0.4 }] }));
  const sAhead = useAnimatedStyle(() => ({ opacity: ahead.value }));
  const sMissed = useAnimatedStyle(() => ({ opacity: missed.value, transform: [{ scale: 0.6 + missed.value * 0.4 }] }));
  const halo = useAnimatedStyle(() => ({ opacity: now.value * (1 - breath.value) * 0.4, transform: [{ scale: 1 + breath.value * 0.7 }] }));
  const d = size * 0.74;
  const layer = { position: 'absolute' as const, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={[layer, { width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: C.lime }, halo]} />
      <Animated.View style={[layer, { width: d, height: d, borderRadius: d / 2, borderWidth: 2, borderColor: C.text4 }, sAhead]} />
      <Animated.View style={[layer, { width: d, height: d, borderRadius: d / 2, borderWidth: 2, borderColor: C.alert }, sMissed]}>
        <Icon name="xmark" size={d * 0.5} color={C.alert} weight="bold" />
      </Animated.View>
      <Animated.View style={[layer, { width: d, height: d, borderRadius: d / 2, backgroundColor: C.lime }, sDone]}>
        <Icon name="checkmark" size={d * 0.56} color={C.limeInk} weight="bold" />
      </Animated.View>
      <Animated.View style={[layer, { width: size, height: size, borderRadius: size / 2, borderWidth: size * 0.12, borderColor: C.lime, backgroundColor: C.bg }, sNow]}>
        <View style={{ width: size * 0.3, height: size * 0.3, borderRadius: size, backgroundColor: C.text }} />
      </Animated.View>
    </View>
  );
}

/** The line between two points: grey, with the signal colour of a finished step growing over it. */
function Link({ lit }: { lit: boolean }) {
  const { C } = useTheme();
  const on = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    on.value = withSpring(lit ? 1 : 0, spring.flow);
  }, [lit, on]);
  const a = useAnimatedStyle(() => ({ opacity: on.value * 0.55 }));
  return (
    <View style={{ flex: 1, width: 2, minHeight: 18, marginVertical: 3 }}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 1, backgroundColor: C.text4, opacity: 0.6 }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 1, backgroundColor: C.lime }, a]} />
    </View>
  );
}

/**
 * The journey of one application: applied, in review, shortlisted, referred, invited, signed. It sits inside a
 * panel. The current node opens to say what happens next (`nowLine`, UX_SIMPLIFY P3); `lines` adds a line under any
 * node (the trial date under the invitation, P4). When the status moves (the DEMO control, or real life), the rows
 * slide with the flow spring, the "now" tag rises on the new row, and its words fade in (text, not glass).
 */
export function Timeline({ app, nowLine, lines }: { app: Application; nowLine?: string; lines?: Partial<Record<number, string>> }) {
  const { tx, L, date } = useI18n();
  const { C } = useTheme();
  const steps = useSteps();
  return (
    <View>
      {steps.map((s, i) => {
        const state = stateOf(i, app.status);
        const ev = app.timeline.find((e) => e.status === ORDER[i]);
        const last = i === steps.length - 1;
        const line = state === 'now' || state === 'missed' ? (nowLine ?? (ev?.note ? L(ev.note) : s.hint)) : state === 'done' && ev?.note ? L(ev.note) : null;
        const extra = lines?.[i];
        return (
          <Animated.View key={ORDER[i]} layout={springLayout} testID={`tl-${ORDER[i]}`} style={{ flexDirection: 'row', alignItems: 'stretch', gap: 14 }}>
            <View style={{ width: 30, alignItems: 'center' }}>
              <StepNode state={state} />
              {!last ? <Link lit={state === 'done'} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 16 }}>
              <Row justify="space-between" style={{ minHeight: 30 }}>
                <Row gap={8} style={{ flexShrink: 1 }}>
                  <Txt v="label" color={state === 'ahead' ? C.text3 : C.text} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {state === 'missed' ? tx('ما اتختارتش المرة دي', 'Not selected this time') : s.title}
                  </Txt>
                  {state === 'now' ? (
                    <Animated.View entering={riseIn()}>
                      <Tag dot={C.lime} label={tx('دلوقتي', 'Now')} />
                    </Animated.View>
                  ) : null}
                </Row>
                {ev ? (
                  <Animated.View entering={FadeIn.duration(260)}>
                    <Txt v="cap" color={C.text3}>
                      {date(ev.at)}
                    </Txt>
                  </Animated.View>
                ) : null}
              </Row>
              {line ? (
                <Animated.View key={line} entering={FadeIn.duration(320)}>
                  <Txt v="sub" color={C.text2}>
                    {line}
                  </Txt>
                </Animated.View>
              ) : null}
              {extra ? (
                <Txt v="sub" color={state === 'ahead' ? C.text3 : C.text2}>
                  {extra}
                </Txt>
              ) : null}
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** The same journey as a 6-segment bar for a list row (UX_SIMPLIFY AP3): done in text2, the current step in the signal colour. */
export function MiniTimeline({ status }: { status: ApplicationStatus }) {
  const { C } = useTheme();
  const at = STATUS_STEP[status];
  return <Segments count={ORDER.length} done={status === 'signed' ? ORDER.length : at} current={status === 'signed' ? -1 : at} doneColor={status === 'signed' ? C.lime : C.text2} missed={status === 'not_selected'} />;
}
