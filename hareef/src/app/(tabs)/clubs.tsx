import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CLUBS } from '@/data/clubs';
import { rowHeight, StadiumRow } from '@/features/clubs/StadiumRow';
import { BELL_ALPHA } from '@/features/opps/media';
import { EmptyState } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { clubOpps, clubRegion, REGION_ORDER } from '@/logic/opps/logic';
import { useApp } from '@/store';
import { PAD } from '@/theme';
import type { Governorate } from '@/types';
import { Chip, HScroll, LimeButton, Rise, riseIn, Row, Screen, springLayout, TABBAR_HEIGHT, Txt } from '@/ui';

type Region = Governorate['region'];
type Filter = 'all' | 'following' | Region;

const REGION_LABEL: Record<Region, [string, string]> = {
  greater_cairo: ['القاهرة الكبرى', 'Greater Cairo'],
  alexandria: ['الإسكندرية', 'Alexandria'],
  delta: ['الدلتا', 'Delta'],
  canal: ['القناة', 'Canal'],
  upper: ['الصعيد', 'Upper Egypt'],
  frontier: ['البحر الأحمر والحدود', 'Red Sea & frontier'],
};

/** Air between two stadiums in the list (the stadiums are objects on the page: they need room around them). */
const GAP_Y = 30;

/**
 * The clubs (round B): every club is its stadium. The title, one row of filters, then the stadiums themselves
 * standing on the page, no cards: each lit in its club's colours with its crest in 3D over the gate and the light
 * it throws on the ground, with three facts in plain words under it (name, city, what is open). Clubs with something
 * open come first. Browsing: no primary button. Tapping a stadium goes inside.
 */
export default function Clubs() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { tx } = useI18n();
  const followed = useApp((s) => s.followedClubs);
  const [filter, setFilter] = useState<Filter>('all');
  const [listY, setListY] = useState(0);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const { open, regions, order } = useMemo(() => {
    const open: Record<string, number> = {};
    CLUBS.forEach((c) => {
      open[c.id] = clubOpps(c.id).length;
    });
    // what is open first, then the clubs players know best (the data order)
    const order = [...CLUBS].sort((a, b) => Number(open[b.id] > 0) - Number(open[a.id] > 0));
    return { open, order, regions: REGION_ORDER.filter((r) => CLUBS.some((c) => clubRegion(c) === r)) };
  }, []);

  const list = order.filter((c) => (filter === 'all' ? true : filter === 'following' ? followed.includes(c.id) : clubRegion(c) === filter));
  const rowW = width - PAD * 2;
  // the stadium spans the screen, a little past the content edges (it has air of its own round it)
  const objW = width + 8;
  const tops: number[] = [];
  let y = listY;
  list.forEach((c) => {
    tops.push(y);
    y += rowHeight(c.id, objW) + GAP_Y;
  });

  return (
    <Screen>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: TABBAR_HEIGHT + insets.bottom + 70 }}>
        <Rise fade>
          <Row style={{ paddingTop: 8, minHeight: 52 }}>
            <Txt v="display">{tx('الأندية', 'Clubs')}</Txt>
          </Row>
        </Rise>

        {/* one row of filters that scrolls sideways, bleeding to the screen edges */}
        <Rise i={1}>
          <HScroll testID="clubs-filters" gap={8} style={{ marginTop: 12, marginHorizontal: -PAD }}>
            <Chip testID="clubs-f-all" label={tx('الكل', 'All')} selected={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip testID="clubs-f-following" icon="bell.fill" label={tx(`بتابعها ${followed.length || ''}`.trim(), `Following ${followed.length || ''}`.trim())} selected={filter === 'following'} onPress={() => setFilter('following')} />
            {regions.map((r) => (
              <Chip key={r} testID={`clubs-f-${r}`} label={tx(REGION_LABEL[r][0], REGION_LABEL[r][1])} selected={filter === r} onPress={() => setFilter(r)} />
            ))}
          </HScroll>
        </Rise>

        {/*
          The stadiums re-flow when the filter changes: those that stay slide to their new places with the flow
          spring, new ones rise in (transform only: the follow bell by each stadium is glass and must not be faded).
        */}
        <View style={{ marginTop: 18 }} onLayout={(e) => setListY(e.nativeEvent.layout.y)}>
          {list.length ? (
            <View style={{ gap: GAP_Y }}>
              {list.map((c, i) => (
                <Animated.View key={c.id} entering={riseIn(i < 3 ? i : 0)} layout={springLayout}>
                  <StadiumRow club={c} open={open[c.id]} index={i} width={rowW} objW={objW} top={tops[i]} scrollY={scrollY} viewH={height} />
                </Animated.View>
              ))}
            </View>
          ) : (
            // the lime button inside is Liquid Glass: the block rises, it does not fade
            <Animated.View key="empty" entering={riseIn(0)} style={{ marginTop: 40 }}>
              <EmptyState object={BELL_ALPHA} title={tx('لسه مش متابع أي نادي', 'You are not following a club yet')} body={tx('دوس على الجرس فوق أي نادي، وهنبلّغك أول ما يفتح فرصة.', 'Tap the bell on any club and we will tell you when it opens a trial.')}>
                <LimeButton testID="clubs-empty-cta" label={tx('شوف كل الأندية', 'See all clubs')} onPress={() => setFilter('all')} style={{ alignSelf: 'stretch', marginTop: 24 }} />
              </EmptyState>
            </Animated.View>
          )}
        </View>
      </Animated.ScrollView>
    </Screen>
  );
}
