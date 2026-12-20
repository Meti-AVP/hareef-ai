import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FeaturedOpp, OppRow } from '@/features/opps/OppCards';
import { STOPWATCH_ALPHA } from '@/features/opps/media';
import { EmptyState, SectionHead } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { isOpen, rankOpps, sortForPlayer } from '@/logic/opps/logic';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { PAD } from '@/theme';
import type { ApplicationStatus } from '@/types';
import { GlassCircle, irisPush, LimeButton, Rise, riseIn, Row, Screen, Segmented, springLayout, TABBAR_HEIGHT, Txt } from '@/ui';

type Filter = 'you' | 'all' | 'saved';

/**
 * The place a player checks every day (UX_SIMPLIFY 3.2): the title and one circle (his applications, with the count
 * of the live ones), the filter as the first content row, then the one featured card tapped as a whole and the rest
 * as calm rows. The monthly quota is said where it matters, on the opportunity itself.
 */
export default function Opportunities() {
  const insets = useSafeAreaInsets();
  const { tx } = useI18n();
  const p = usePlayer();
  const applications = useApp((s) => s.applications);
  const followed = useApp((s) => s.followedClubs);
  const saved = useApp((s) => s.savedOpportunities);
  const [filter, setFilter] = useState<Filter>('you');
  const live = applications.filter((a) => a.status !== 'not_selected' && a.status !== 'signed').length;

  const { list, statusOf } = useMemo(() => {
    const byOpp = new Map<string, ApplicationStatus>(applications.map((a) => [a.opportunityId, a.status]));
    const everything = sortForPlayer(rankOpps(p, applications), p, followed);
    const open = everything.filter((r) => r.applied || isOpen(r.o));
    const lists: Record<Filter, typeof open> = {
      // "for you" only means something once we know his age, position and governorate
      you: p.basicComplete ? open.filter((r) => r.fits && !r.applied) : [],
      all: open,
      // what he saved stays listed even after it closes, so he sees that it did
      saved: everything.filter((r) => saved.includes(r.o.id)),
    };
    return { list: lists[filter], statusOf: (id: string) => byOpp.get(id) };
  }, [p, applications, followed, saved, filter]);

  const [first, ...rest] = list;
  const restTitle = filter === 'you' ? tx('كمان ليك', 'More for you') : filter === 'all' ? tx('كل المفتوح', 'Everything open') : tx('باقي المحفوظ', 'Also saved');

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: TABBAR_HEIGHT + insets.bottom + 70 }}>
        <Rise>
          <Row justify="space-between" style={{ paddingTop: 8, minHeight: 52 }}>
            <Txt v="display" numberOfLines={1} style={{ flex: 1 }}>
              {tx('الفرص', 'Opportunities')}
            </Txt>
            <GlassCircle testID="opps-applications" icon="paperplane.fill" badge={live} label={tx('تقديماتي', 'My applications')} onPress={(e) => irisPush('/applications', e)} />
          </Row>
        </Rise>

        <Rise i={1} style={{ marginTop: 16 }}>
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'you', label: tx('ليك', 'For you') },
              { id: 'all', label: tx('الكل', 'All') },
              { id: 'saved', label: saved.length ? tx(`المحفوظ ${saved.length}`, `Saved ${saved.length}`) : tx('المحفوظ', 'Saved') },
            ]}
          />
        </Rise>

        {/*
          The list re-flows when the segment changes: what stays slides to its new place with the flow spring,
          what is new rises in (transform only: every card here carries glass and must not be faded).
        */}
        <View style={{ marginTop: 16 }}>
          {first ? (
            <>
              <Animated.View key={`feat-${first.o.id}`} entering={riseIn(0)} layout={springLayout}>
                <FeaturedOpp r={first} status={statusOf(first.o.id)} />
              </Animated.View>
              {rest.length ? (
                <Animated.View key={`rest-title-${filter}`} layout={springLayout}>
                  <SectionHead title={restTitle} />
                </Animated.View>
              ) : null}
              {rest.map((r, i) => (
                <Animated.View key={r.o.id} entering={riseIn(i < 4 ? i + 1 : 0)} layout={springLayout} style={{ marginBottom: 12 }}>
                  <OppRow r={r} status={statusOf(r.o.id)} i={Math.min(i, 5)} />
                </Animated.View>
              ))}
            </>
          ) : (
            // the lime button inside is Liquid Glass: the block rises, it does not fade
            <Animated.View key={`empty-${filter}`} entering={riseIn(0)} style={{ marginTop: 40 }}>
              {filter === 'saved' ? (
                <EmptyState object={STOPWATCH_ALPHA} title={tx('لسه ما حفظتش حاجة', 'Nothing saved yet')} body={tx('دوس على علامة الحفظ في أي فرصة، وهتلاقيها هنا.', 'Tap the bookmark on any opportunity and it will be here.')}>
                  <LimeButton testID="opps-empty-cta" label={tx('شوف الفرص اللي ليك', 'See what fits you')} onPress={() => setFilter('you')} style={{ alignSelf: 'stretch', marginTop: 24 }} />
                </EmptyState>
              ) : filter === 'you' && !p.basicComplete ? (
                <EmptyState title={tx('لسه ما نعرفش إيه اللي ليك', 'We do not know what fits you yet')} body={tx('قول لنا سنّك ومركزك ومحافظتك، وهنجيبلك اللي يناسبك.', 'Tell us your age, position and governorate and we will bring what suits you.')}>
                  <LimeButton testID="opps-empty-cta" label={tx('كمّل بروفايلك', 'Finish your profile')} onPress={(e) => irisPush('/setup', e)} style={{ alignSelf: 'stretch', marginTop: 24 }} />
                </EmptyState>
              ) : filter === 'you' ? (
                <EmptyState title={tx('مفيش فرصة ليك النهارده', 'Nothing for you today')} body={tx('الأندية بتنزّل فرص جديدة كل أسبوع. تابع اللي بتحبها وهنبلّغك.', 'Clubs post new trials every week. Follow the ones you like and we will tell you.')}>
                  <LimeButton testID="opps-empty-cta" label={tx('شوف كل الفرص', 'See everything open')} onPress={() => setFilter('all')} style={{ alignSelf: 'stretch', marginTop: 24 }} />
                </EmptyState>
              ) : (
                <EmptyState title={tx('مفيش فرص مفتوحة دلوقتي', 'Nothing is open right now')} body={tx('أول ما نادي يفتح اختبار هتلاقيه هنا.', 'As soon as a club opens a trial you will find it here.')} />
              )}
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
