import { LinearGradient } from 'expo-linear-gradient';
import { type Href } from 'expo-router';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { to100 } from '@/data/skills';
import { BELL } from '@/features/me/art';
import { ArtView, stripEmoji } from '@/features/me/bits';
import { Dot } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { useApp } from '@/store';
import { haptic, PAD, useTheme } from '@/theme';
import type { AppNotification } from '@/types';
import { GlassCircle, Icon, irisPush, Press, riseIn, Row, Screen, springLayout, toast, TopBar, Txt, withAlpha } from '@/ui';

const ICON: Record<AppNotification['kind'], string> = {
  rating: 'star.fill',
  level: 'trophy.fill',
  opportunity: 'scope',
  application: 'sparkles',
  guardian: 'person.2.fill',
  tagging: 'viewfinder',
  report: 'doc.text.fill',
  system: 'bell.fill',
  team: 'bubble.left.fill',
};

/** the demo's "now" (data/content) */
const NOW = new Date('2026-12-07T12:00:00Z').getTime();

/**
 * Notifications (UX_SIMPLIFY 3.19, pattern C): rows straight on the background, split by hairlines (no panel, no
 * tiles). What is new carries one small dot in the signal colour at its leading edge: unread is not "selected", so
 * nothing glows. Every row opens the thing it talks about; a row that has been read slides to its place among the
 * earlier ones instead of jumping there.
 */
export default function Notifications() {
  const insets = useSafeAreaInsets();
  const { tx, L } = useI18n();
  const { C } = useTheme();
  const list = useApp((s) => s.notifications);
  const markRead = useApp((s) => s.markNotificationRead);
  const markAll = useApp((s) => s.markAllRead);
  const byNewest = (a: AppNotification, b: AppNotification) => +new Date(b.at) - +new Date(a.at);
  const fresh = list.filter((n) => !n.read).sort(byNewest);
  const earlier = list.filter((n) => n.read).sort(byNewest);
  /** skill values are shown on 100 everywhere; older demo copy still says "4.4 / 5" for a skill */
  const on100 = (s: string) => s.replace(/([0-9])[.٫,]([0-9]) *(?:من|[/]) *5/g, (_, a: string, b: string) => String(to100(Number(`${a}.${b}`))));

  /** one list, new first: a notification keeps its key when it is read, so it travels to its new place */
  const items: ({ kind: 'head'; key: string; title: string } | { kind: 'row'; key: string; n: AppNotification; first: boolean })[] = [];
  if (fresh.length) items.push({ kind: 'head', key: 'h-new', title: tx('جديد', 'New') });
  fresh.forEach((n, i) => items.push({ kind: 'row', key: n.id, n, first: i === 0 }));
  if (earlier.length) items.push({ kind: 'head', key: 'h-earlier', title: fresh.length ? tx('قبل كده', 'Earlier') : tx('كله مقروء', 'All read') });
  earlier.forEach((n, i) => items.push({ kind: 'row', key: n.id, n, first: i === 0 }));

  const ago = (iso: string) => {
    const min = Math.max(1, Math.round((NOW - new Date(iso).getTime()) / 60000));
    if (min < 60) return tx(`من ${min} دقيقة`, `${min} min ago`);
    const h = Math.round(min / 60);
    if (h < 24) return h === 1 ? tx('من ساعة', '1 hour ago') : h === 2 ? tx('من ساعتين', '2 hours ago') : tx(`من ${h} ساعة`, `${h} hours ago`);
    const d = Math.round(h / 24);
    if (d === 1) return tx('امبارح', 'Yesterday');
    if (d === 2) return tx('من يومين', '2 days ago');
    if (d < 11) return tx(`من ${d} أيام`, `${d} days ago`);
    return tx(`من ${d} يوم`, `${d} days ago`);
  };

  const open = (n: AppNotification, e: Parameters<typeof irisPush>[1]) => {
    markRead(n.id);
    if (!n.route) return;
    // the old demo data points at /applications/<id>; the route is /application/<id>
    const route = n.route.replace(/^\/applications\/(.+)$/, '/application/$1');
    irisPush(route as Href, e);
  };

  return (
    <Screen top={false} ambient={false}>
      <TopBar
        title={tx('الإشعارات', 'Notifications')}
        right={
          fresh.length ? (
            <GlassCircle
              icon="checkmark"
              testID="notif-readall"
              label={tx('علّم الكل مقروء', 'Mark all read')}
              onPress={() => {
                markAll();
                haptic.light();
                toast({ message: tx('كله اتقرا', 'All caught up'), tone: 'plain' });
              }}
            />
          ) : null
        }
      />
      {!list.length ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80, paddingHorizontal: 28 }}>
          <ArtView art={BELL} style={{ width: 120, height: 120, marginBottom: 12 }} />
          <Txt v="heading" align="center">
            {tx('مفيش إشعارات لسه', 'Nothing yet')}
          </Txt>
          <Txt v="body" align="center" color={C.text2} numberOfLines={2} style={{ marginTop: 4 }}>
            {tx('أول ما ماتشك يتقيّم أو نادي يرد عليك هتلاقيه هنا.', 'When a match is rated or a club answers, it shows up here.')}
          </Txt>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: 8, paddingBottom: insets.bottom + 32 }}>
            <View>
              {items.map((it, i) =>
                it.kind === 'head' ? (
                  <Animated.View key={it.key} layout={springLayout}>
                    <Txt v="heading" style={{ marginTop: i ? 24 : 0, marginBottom: 4 }}>
                      {it.title}
                    </Txt>
                  </Animated.View>
                ) : (
                  <Animated.View key={it.key} entering={riseIn(i < 6 ? i : 0)} layout={springLayout}>
                    <Press testID={`notif-${it.n.id}`} scale={0.98} onPress={(e) => open(it.n, e)}>
                      <Row gap={12} align="flex-start" style={{ paddingVertical: 16, borderTopWidth: it.first ? 0 : 1, borderTopColor: C.line }}>
                        {/* the leading edge: the unread dot, or the same room empty, so rows line up */}
                        <View style={{ width: 8, height: 40, justifyContent: 'center' }}>{!it.n.read ? <Dot color={C.lime} size={8} /> : null}</View>
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.well, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name={ICON[it.n.kind] ?? 'bell.fill'} size={17} color={it.n.read ? C.text3 : C.text2} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Txt v="label" color={it.n.read ? C.text2 : C.text}>
                            {stripEmoji(L(it.n.title))}
                          </Txt>
                          <Txt v="sub" color={C.text2} numberOfLines={2}>
                            {on100(stripEmoji(L(it.n.body)))}
                          </Txt>
                          <Txt v="cap" color={C.text3} style={{ marginTop: 4 }}>
                            {ago(it.n.at)}
                          </Txt>
                        </View>
                      </Row>
                    </Press>
                  </Animated.View>
                ),
              )}
            </View>
          </ScrollView>
          {/* the list softens where it scrolls under the bar, in the colour of the look */}
          <LinearGradient pointerEvents="none" colors={[C.bg, withAlpha(C.bg, 0)]} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 20 }} />
        </View>
      )}
    </Screen>
  );
}
