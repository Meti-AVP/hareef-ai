import { useEffect, useMemo, useState } from 'react';
import { type GestureResponderEvent, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { POSITION_BY_ID } from '@/data/geo';
import { useI18n } from '@/i18n';
import { buildChecklist, type CheckItem, type PlayerState } from '@/logic/opps/logic';
import { haptic, spring, useTheme } from '@/theme';
import type { Opportunity } from '@/types';
import { Glass, Hairline, Icon, irisPush, Panel, Press, Ring, Row, Txt } from '@/ui';
import { Collapse } from './parts';

const STEP_MS = 230;

interface Line {
  title: string;
  /** shown at the end of the row once it passes */
  value: string;
  /** shown under the row when it fails */
  reason: string;
  fix?: string;
}

function useLines(o: Opportunity, p: PlayerState) {
  const { tx, lang } = useI18n();
  return useMemo(() => {
    const items = buildChecklist(o, p, lang);
    const mine = p.profile.positions.find((x) => o.positions.includes(x));
    const line = (it: CheckItem): Line => {
      const q = it.params;
      switch (it.id) {
        case 'profile':
          return { title: tx('البروفايل', 'Profile'), value: tx('كامل', 'Complete'), reason: tx('ناقص بيانات أساسية: السن والمركز والمحافظة.', 'Basics are missing: age, position and governorate.'), fix: tx('كمّل بروفايلك', 'Finish profile') };
        case 'guardian':
          return { title: tx('ولي الأمر', 'Guardian'), value: tx('وافق', 'Approved'), reason: tx('لازم ولي أمرك يوافق قبل أي تقديم. ده علشان أمانك.', 'Your guardian has to approve before you apply. It keeps you safe.'), fix: tx('تابع الموافقة', 'Check approval') };
        case 'age':
          return { title: tx('السن', 'Age'), value: tx(`مواليد ${q.mine}`, `Born ${q.mine}`), reason: tx(`انت مواليد ${q.mine} والنادي طالب ${q.years}. كل دفعة بتتختبر لوحدها.`, `You were born in ${q.mine}; the club wants ${q.years}. Each year group is tried separately.`) };
        case 'division':
          return { title: tx('الفريق', 'Squad'), value: `${q.div}`.replace(/^[a-z]/, (ch) => ch.toUpperCase()), reason: tx(`الفرصة دي لفريق ال${q.div}.`, `This one is for the ${q.div} squad.`) };
        case 'region':
          return { title: tx('المحافظة', 'Governorate'), value: o.governorates === 'all' ? tx('كل المحافظات', 'All of Egypt') : `${q.mine}`, reason: tx(`متاحة للاعيبة ${q.scope} بس، وانت من ${q.mine}.`, `Open to players from ${q.scope} only, and you are in ${q.mine}.`) };
        case 'position':
          return { title: tx('المركز', 'Position'), value: mine ? POSITION_BY_ID[mine].name[lang] : `${q.list}`, reason: tx(`النادي طالب: ${q.list}.`, `The club wants: ${q.list}.`) };
        case 'video':
          return { title: tx('ماتش متقيّم', 'Rated match'), value: tx(Number(q.n) === 1 ? 'ماتش واحد' : Number(q.n) === 2 ? 'ماتشين' : `${q.n} ماتشات`, `${q.n} rated`), reason: tx('النادي لازم يشوفك في ماتش حقيقي متقيّم من المحللين.', 'The club needs to see you in a real match rated by our analysts.'), fix: tx('ارفع ماتش', 'Upload a match') };
        case 'plus':
          return { title: tx('حرّيف بلس', 'Hareef Plus'), value: tx('مشترك', 'Member'), reason: tx('الفرصة دي لمشتركي بلس بس.', 'This one is for Plus members only.'), fix: tx('شوف بلس', 'See Plus') };
        case 'quota':
        default:
          return { title: tx('تقديمات الشهر', 'This month'), value: p.isPlus ? tx('بلا حدود', 'Unlimited') : tx(`فاضلك ${q.left}`, `${q.left} left`), reason: tx('خلّصت الـ 3 تقديمات المجانية الشهر ده.', 'You have used your 3 free applications this month.'), fix: tx('بلا حدود مع بلس', 'Unlimited with Plus') };
      }
    };
    return items.map((it) => ({ it, line: line(it) }));
  }, [o, p, lang, tx]);
}

/**
 * "Is it for you?", answered live on one matte panel (UX_SIMPLIFY D3): the requirements are checked one after
 * another (starts when `live` turns true, when it scrolls into view) while a small ring fills. If all pass, the
 * answer is one line ("مناسب ليك · 4 من 4") and the rows stay folded: the whole line opens them. If one fails, the
 * rows are shown and each settles on a tick or on the plain reason with the action that fixes it. Opening them, and
 * a row growing to show its reason, both move with the flow spring. No glow: the answer is in words.
 */
export function Checklist({ o, p, live }: { o: Opportunity; p: PlayerState; live: boolean }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const rows = useLines(o, p);
  const [done, setDone] = useState(0);
  const [open, setOpen] = useState(false);
  const total = rows.length;
  const failed = rows.filter((r) => !r.it.ok);
  const allOk = !failed.length;

  useEffect(() => {
    if (!live || done >= total) return;
    const t = setTimeout(
      () => {
        const next = done + 1;
        if (next === total) (allOk ? haptic.success : haptic.warning)();
        else haptic.tap();
        setDone(next);
      },
      // with the rows folded only the ring moves, so it counts faster
      done === 0 ? 420 : allOk ? 150 : STEP_MS,
    );
    return () => clearTimeout(t);
  }, [live, done, total, allOk]);

  const passed = rows.slice(0, done).filter((r) => r.it.ok).length;
  const finished = done >= total;
  const fixable = failed.filter((r) => r.it.kind === 'route').length;
  const verdict = !finished
    ? tx('بنراجع شروط النادي', 'Checking the club’s requirements')
    : !failed.length
      ? tx(`مناسب ليك · ${total} من ${total}`, `A fit for you · ${total} of ${total}`)
      : fixable === failed.length
        ? tx(failed.length === 1 ? 'ناقصك حاجة واحدة، وحلّها في إيدك' : `ناقصك ${failed.length} حاجات، وحلّهم في إيدك`, failed.length === 1 ? 'One thing is missing, and you can fix it' : `${failed.length} things are missing, and you can fix them`)
        : tx('الفرصة دي مش ليك المرة دي', 'This one is not for you this time');

  // the chevron turns; the mark in the ring dissolves in with the verdict (plain marks, no glass)
  const turn = useSharedValue(0);
  const end = useSharedValue(0);
  useEffect(() => {
    turn.value = withSpring(open ? 1 : 0, spring.snap);
  }, [open, turn]);
  useEffect(() => {
    end.value = withSpring(finished ? 1 : 0, spring.snap);
  }, [finished, end]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  const mark = useAnimatedStyle(() => ({ opacity: end.value, transform: [{ scale: 0.5 + end.value * 0.5 }] }));
  const canOpen = allOk && finished;

  return (
    <Panel radius={28} pad={0}>
      <Press testID="check-details" disabled={!canOpen} scale={0.99} onPress={() => setOpen(!open)}>
        <Row gap={14} style={{ minHeight: 76, paddingHorizontal: 18 }}>
          <Ring size={40} stroke={3} value={passed} max={total} color={finished && !allOk ? C.alert : C.lime}>
            <Animated.View style={mark}>
              <Icon name={allOk ? 'checkmark' : 'exclamationmark.triangle.fill'} size={allOk ? 16 : 14} color={allOk ? C.lime : C.alert} weight="bold" />
            </Animated.View>
          </Ring>
          <View style={{ flex: 1 }}>
            <Txt v="cap" color={C.text3}>
              {tx('هل انت مناسب؟', 'Is it for you?')}
            </Txt>
            <Txt v="label" numberOfLines={2}>
              {verdict}
            </Txt>
          </View>
          {allOk ? (
            <Animated.View style={[chevron, { opacity: canOpen ? 1 : 0.3 }]}>
              <Icon name="chevron.down" size={13} color={C.text2} />
            </Animated.View>
          ) : null}
        </Row>
      </Press>
      <Collapse open={!allOk || open}>
        <View style={{ paddingHorizontal: 18, paddingBottom: 8 }}>
          {rows.map(({ it, line }, i) => (
            <View key={it.id}>
              <Hairline />
              <CheckRow
                line={line}
                ok={it.ok}
                resolved={i < done}
                paid={it.id === 'plus' || it.id === 'quota'}
                onFix={it.route && !it.ok ? (e) => irisPush(it.route!, e, { rim: it.id === 'plus' || it.id === 'quota' ? C.plus : undefined }) : undefined}
                testID={`check-${it.id}`}
              />
            </View>
          ))}
        </View>
      </Collapse>
    </Panel>
  );
}

/** `paid` = the thing missing is the paid tier, which is an offer and not an error: it is marked in gold with a lock. */
function CheckRow({ line, ok, resolved, onFix, testID, paid }: { line: Line; ok: boolean; resolved: boolean; onFix?: (e: GestureResponderEvent) => void; testID: string; paid?: boolean }) {
  const { forwardChevron } = useI18n();
  const { C } = useTheme();
  const off = paid ? C.plus : C.alert;
  const s = useSharedValue(0);
  useEffect(() => {
    s.value = resolved ? withSpring(1, spring.snap) : withTiming(0, { duration: 120 });
  }, [resolved, s]);
  // the marks and the words are plain views: they may fade. The fix button is glass: it only moves and scales.
  const mark = useAnimatedStyle(() => ({ opacity: s.value, transform: [{ scale: 0.4 + s.value * 0.6 }] }));
  const wait = useAnimatedStyle(() => ({ opacity: 1 - s.value }));
  const text = useAnimatedStyle(() => ({ opacity: 0.4 + s.value * 0.6 }));
  const detail = useAnimatedStyle(() => ({ opacity: s.value, transform: [{ translateY: (1 - s.value) * 4 }] }));
  const button = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - s.value) * 8 }, { scale: 0.9 + s.value * 0.1 }] }));
  const failed = resolved && !ok;
  return (
    <View testID={testID} style={{ paddingVertical: 12 }}>
      <Row gap={12}>
        <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.text4 }, wait]} />
          <Animated.View style={[{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? C.lime : 'transparent', borderWidth: ok ? 0 : 2, borderColor: off }, mark]}>
            <Icon name={ok ? 'checkmark' : paid ? 'lock.fill' : 'xmark'} size={ok ? 14 : paid ? 11 : 12} color={ok ? C.limeInk : off} weight="bold" />
          </Animated.View>
        </View>
        <Animated.View style={[{ flex: 1 }, text]}>
          <Txt v="body">{line.title}</Txt>
        </Animated.View>
        <Animated.View style={detail}>
          {ok ? (
            <Txt v="sub" color={C.text2} align="end">
              {line.value}
            </Txt>
          ) : null}
        </Animated.View>
      </Row>
      {failed ? (
        <View style={{ paddingHorizontal: 36, marginTop: 4 }}>
          <Animated.View style={detail}>
            <Txt v="sub" color={C.text2}>
              {line.reason}
            </Txt>
          </Animated.View>
          {onFix && line.fix ? (
            <Animated.View style={[{ alignSelf: 'flex-start', marginTop: 8 }, button]}>
              <Press testID={`${testID}-fix`} onPress={onFix} hitSlop={10}>
                <Glass tint={paid ? C.plus : C.pill} interactive radius={18}>
                  <Row gap={4} style={{ height: 36, paddingHorizontal: 15 }}>
                    <Txt v="cap" color={paid ? C.plusInk : C.pillInk}>
                      {line.fix}
                    </Txt>
                    <Icon name={forwardChevron} size={11} color={paid ? C.plusInk : C.pillInk} weight="semibold" />
                  </Row>
                </Glass>
              </Press>
            </Animated.View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
