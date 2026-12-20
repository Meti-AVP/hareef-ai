import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clubTint } from '@/data/clubMedia';
import { OPP_BY_ID } from '@/data/opportunities';
import { useOppCopy } from '@/features/opps/copy';
import { ENVELOPE_ALPHA } from '@/features/opps/media';
import { EmptyState, PINNED_SPACE, PinnedBar } from '@/features/opps/parts';
import { applicationHref, OPPS_TAB } from '@/features/opps/routes';
import { MiniTimeline, useSteps } from '@/features/opps/Timeline';
import { useI18n } from '@/i18n';
import { roleOf, STATUS_STEP } from '@/logic/opps/logic';
import { FREE_APPLICATIONS_PER_MONTH, useApp } from '@/store';
import { clubOf, usePlayer } from '@/store/selectors';
import { PAD, useTheme } from '@/theme';
import { Crest, irisBack, irisPush, LimeButton, Panel, Press, Rise, riseIn, Row, Screen, springLayout, TopBar, Txt } from '@/ui';

/**
 * Every application and where it stands, most advanced first (UX_SIMPLIFY 3.11, pattern C): the bar and one line
 * that says it all (how many are moving, what is left this month); then one calm card each.
 */
export default function Applications() {
  const insets = useSafeAreaInsets();
  const { tx, L, date } = useI18n();
  const { C } = useTheme();
  const c = useOppCopy();
  const steps = useSteps();
  const p = usePlayer();
  const applications = useApp((s) => s.applications);

  const list = applications
    .map((a) => ({ a, o: OPP_BY_ID[a.opportunityId] }))
    .filter((x) => x.o)
    .sort((x, y) => STATUS_STEP[y.a.status] - STATUS_STEP[x.a.status] || y.a.createdAt.localeCompare(x.a.createdAt));
  const moving = list.filter((x) => x.a.status !== 'not_selected' && x.a.status !== 'signed').length;
  const left = p.quotaLeft;
  const status = [
    tx(moving === 1 ? 'واحد شغّال' : `${moving} شغّالين`, `${moving} active`),
    p.isPlus ? tx('بلس: بلا حدود', 'Plus: unlimited') : tx(`فاضلك ${left} من ${FREE_APPLICATIONS_PER_MONTH} الشهر ده`, `${left} of ${FREE_APPLICATIONS_PER_MONTH} left this month`),
  ].join(' · ');

  return (
    <Screen top={false}>
      <TopBar title={tx('تقديماتي', 'My applications')} onBack={(e) => irisBack(OPPS_TAB, e)} />
      {list.length ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: PINNED_SPACE + insets.bottom }}>
          <Rise fade>
            <Txt v="sub" align="center" color={C.text2} style={{ marginBottom: 16 }}>
              {status}
            </Txt>
          </Rise>
          {/* each card is one panel: it rises on its own and slides up when one above it is withdrawn */}
          <View>
            {list.map(({ a, o }, i) => {
              const club = clubOf(o);
              const step = STATUS_STEP[a.status];
              const alive = a.status !== 'not_selected' && a.status !== 'signed';
              return (
                <Animated.View key={a.id} entering={riseIn(i < 5 ? i + 1 : 0)} layout={springLayout} style={{ marginBottom: 12 }}>
                  <Press testID={`app-${a.id}`} scale={0.98} onPress={(e) => irisPush(applicationHref(a.id), e, { rim: clubTint(club.id) })}>
                    <Panel radius={28} pad={20} interactive>
                      <Row gap={12}>
                        <Crest id={club.id} size={40} />
                        <View style={{ flex: 1 }}>
                          <Txt v="cap" color={C.text3} numberOfLines={1}>
                            {`${L(club.name)} · ${tx(`قدّمت ${date(a.createdAt)}`, `applied ${date(a.createdAt)}`)}`}
                          </Txt>
                          <Txt v="label" numberOfLines={1}>
                            {L(roleOf(o))}
                          </Txt>
                        </View>
                      </Row>
                      <View style={{ marginTop: 16 }}>
                        <MiniTimeline status={a.status} />
                      </View>
                      <Row justify="space-between" gap={12} style={{ marginTop: 12 }}>
                        <Txt v="label" numberOfLines={1} style={{ flexShrink: 1 }}>
                          {c.status(a.status)}
                        </Txt>
                        {alive && step < 5 ? (
                          <Txt v="sub" color={C.text2} numberOfLines={1}>
                            {tx(`بعدها: ${steps[step + 1].title}`, `Next: ${steps[step + 1].title}`)}
                          </Txt>
                        ) : null}
                      </Row>
                    </Panel>
                  </Press>
                </Animated.View>
              );
            })}
          </View>
        </ScrollView>
      ) : (
        <Rise fade style={{ flex: 1, justifyContent: 'center', paddingBottom: PINNED_SPACE }}>
          <EmptyState object={ENVELOPE_ALPHA} title={tx('لسه ما قدّمتش على حاجة', 'No applications yet')} body={tx('اختار فرصة تناسبك وقدّم في دقيقة. هتتابعها من هنا.', 'Pick a trial that fits you and apply in a minute. Follow it from here.')} />
        </Rise>
      )}
      <PinnedBar>
        <LimeButton testID="apps-cta" label={list.length ? tx('شوف فرص تانية ليك', 'Find more that fit you') : tx('شوف الفرص اللي ليك', 'See what fits you')} icon="scope" onPress={(e) => irisBack(OPPS_TAB, e)} />
      </PinnedBar>
    </Screen>
  );
}
