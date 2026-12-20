import { type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MEDAL } from '@/features/me/art';
import { ArtView, PlusTag } from '@/features/me/bits';
import { FloatBar } from '@/features/me/Hero';
import { ClubArt } from '@/features/opps/ClubArt';
import { DemoControl } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { skillsTotal } from '@/logic/me/derive';
import { usePay } from '@/logic/me/pay';
import { PLANS, type PlanId, renewalDate, YEARLY_SAVING_PCT } from '@/logic/me/plans';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { haptic, PAD, useTheme } from '@/theme';
import { ConfirmSheet, Icon, irisBack, irisPush, LimeButton, Panel, Press, Rise, Row, Screen, toast, Txt, useTopScrim, Well, withAlpha } from '@/ui';

/**
 * Hareef Plus (docs/UX_SIMPLIFY.md 3.20, pattern B): the medal on a matte hero whose rim starts in gold (no
 * stripes, no words on the picture); the title and one line under it; what you get in four quiet lines; two
 * plans, and only the chosen one pools light; one button (the plus tone is allowed here: paying is this screen's job).
 */
export default function Plus() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { tx, date } = useI18n();
  const { C } = useTheme();
  const isPlus = useApp((s) => s.isPlus);
  const current = useApp((s) => s.plan);
  const cancelPlus = useApp((s) => s.cancelPlus);
  const [plan, setPlan] = useState<PlanId>('yearly');
  const [asking, setAsking] = useState(false);
  const p = usePlayer();
  const total = skillsTotal(p.line);
  const pending = usePay((s) => s.pending);
  const setPending = usePay((s) => s.setPending);
  const subscribe = useApp((s) => s.subscribe);
  const scrim = useTopScrim(60);

  const lines = [
    { icon: 'chart.bar.fill', t: tx(`أرقام مهاراتك الـ ${total} كلها`, `The numbers of all ${total} of your skills`) },
    { icon: 'scope', t: tx('تقديمات على الفرص بلا حدود', 'Unlimited applications') },
    { icon: 'doc.text.fill', t: tx('تقرير الكشّاف جاهز لأي نادي', 'A scouting report for any club') },
    { icon: 'bolt.fill', t: tx('تقييم ماتشك في أقل من 24 ساعة', 'Your match rated in under 24 hours') },
  ];
  const heroH = Math.min(220, Math.round(height * 0.26));

  return (
    <Screen top={false} ambient={false}>
      <Animated.ScrollView showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={scrim.onScroll} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        {/* the hero: the medal on matte, the light only on its rim, entering in gold (L7) */}
        <Rise from={14} style={{ paddingHorizontal: PAD, paddingTop: insets.top + 58 }}>
          <ClubArt window tint={C.gold} radius={32} style={{ height: heroH }}>
            {MEDAL ? <ArtView art={MEDAL} style={{ position: 'absolute', top: 12, bottom: 12, left: 0, right: 0 }} /> : null}
          </ClubArt>
        </Rise>

        {/* the title and one line */}
        <Rise i={1} style={{ paddingHorizontal: PAD, marginTop: 20 }}>
          <Row gap={10}>
            <Txt v="title" numberOfLines={1} style={{ flexShrink: 1 }}>
              {tx('حرّيف بلس', 'Hareef Plus')}
            </Txt>
            <PlusTag />
          </Row>
          <Txt v="sub" color={C.text2} style={{ marginTop: 4 }}>
            {isPlus ? tx('اشتراكك شغّال. كل حاجة مفتوحة ليك.', 'Your membership is active. Everything is open.') : tx('شوف نفسك زي ما الكشّاف شايفك.', 'See yourself the way a scout sees you.')}
          </Txt>
        </Rise>

        {/* four lines: quiet icons, gold stays in the tag (PL2) */}
        <Rise i={2} style={{ paddingHorizontal: PAD, marginTop: 16 }}>
          <Panel radius={30} pad={0} inner={{ paddingHorizontal: 18, paddingVertical: 10 }}>
            {lines.map((l) => (
              <Row key={l.icon} gap={14} style={{ minHeight: 44 }}>
                <Icon name={isPlus ? 'checkmark.circle.fill' : l.icon} size={18} color={C.text2} />
                <Txt v="label" style={{ flex: 1 }}>
                  {l.t}
                </Txt>
              </Row>
            ))}
          </Panel>
        </Rise>

        {/* plans */}
        {isPlus ? (
          <Rise key="member" i={3} style={{ paddingHorizontal: PAD, marginTop: 12 }}>
            {/* the member's plan: a calm panel; the tag carries the gold */}
            <Panel radius={30} pad={20}>
              <Row justify="space-between" align="flex-start">
                <View>
                  <Txt v="cap" color={C.text3}>
                    {tx('خطتك', 'Your plan')}
                  </Txt>
                  <Txt v="heading">{current === 'monthly' ? tx('شهري', 'Monthly') : tx('سنوي', 'Yearly')}</Txt>
                  <Txt v="sub" color={C.text2}>
                    {tx('بيتجدد يوم ', 'Renews on ')}
                    {date(renewalDate(current ?? 'yearly'), { day: 'numeric', month: 'long', year: 'numeric' })}
                  </Txt>
                </View>
                <Row gap={4} align="baseline">
                  <Txt v="numL">{PLANS[current ?? 'yearly'].price}</Txt>
                  <Txt v="sub" color={C.text2}>
                    {tx('ج.م', 'EGP')}
                  </Txt>
                </Row>
              </Row>
            </Panel>
            <Press
              testID="plus-cancel"
              hitSlop={10}
              style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 8 }}
              onPress={() => setAsking(true)}>
              <Txt v="sub" color={C.text3} align="center">
                {tx('إلغاء الاشتراك', 'Cancel membership')}
              </Txt>
            </Press>
          </Rise>
        ) : (
          <Rise key="plans" i={3} style={{ paddingHorizontal: PAD, marginTop: 12 }}>
            {pending ? (
              <Panel radius={28} pad={16} style={{ marginBottom: 12 }}>
                <Row justify="space-between">
                  <View style={{ flex: 1 }}>
                    <Txt v="label">
                      {tx('مستنيين دفعتك في فوري', 'Waiting for your Fawry payment')}
                    </Txt>
                    <Txt v="sub" color={C.text2}>
                      {tx(`${PLANS[pending.plan].price} ج.م · خلال 48 ساعة`, `EGP ${PLANS[pending.plan].price} · within 48 hours`)}
                    </Txt>
                  </View>
                  <Txt v="numS" testID="plus-pending-ref" style={{ letterSpacing: 1 }}>
                    {`${pending.ref.slice(0, 3)} ${pending.ref.slice(3, 6)} ${pending.ref.slice(6)}`}
                  </Txt>
                </Row>
                <DemoControl
                  testID="plus-pending-demo"
                  label={tx('اتدفع في فوري', 'Paid at Fawry')}
                  onPress={() => {
                    subscribe(pending.plan);
                    setPending(null);
                    toast({ message: tx('الدفع وصل. بقيت بلس.', 'Payment received. You are Plus.'), tone: 'plus' });
                  }}
                />
              </Panel>
            ) : null}
            <Row gap={10}>
              {(['yearly', 'monthly'] as PlanId[]).map((id) => {
                const on = plan === id;
                const pl = PLANS[id];
                return (
                  <Press
                    key={id}
                    testID={`plan-${id}`}
                    scale={0.97}
                    feedback={false}
                    style={{ flex: 1 }}
                    onPress={() => {
                      haptic.tap();
                      setPlan(id);
                    }}>
                    <Well interactive selected={on} glowColor={C.plus} pad={16} radius={26} style={{ height: 170 }}>
                      <Row justify="space-between">
                        <Txt v="label" color={on ? C.text : C.text2}>
                          {id === 'yearly' ? tx('سنوي', 'Yearly') : tx('شهري', 'Monthly')}
                        </Txt>
                        {id === 'yearly' ? <PlusTag label={`-${YEARLY_SAVING_PCT}%`} color={on ? C.plus : C.text4} /> : null}
                      </Row>
                      <View style={{ flex: 1 }} />
                      <Txt v="numL" color={on ? C.text : C.text3}>
                        {pl.price}
                      </Txt>
                      <Txt v="sub" color={on ? C.text2 : C.text3}>
                        {id === 'yearly' ? tx('ج.م في السنة', 'EGP a year') : tx('ج.م في الشهر', 'EGP a month')}
                      </Txt>
                      <Txt v="cap" color={on ? C.text2 : C.text3}>
                        {id === 'yearly' ? tx(`يعني ${pl.perMonth} ج.م في الشهر`, `That is EGP ${pl.perMonth} a month`) : tx('من غير التزام', 'No commitment')}
                      </Txt>
                    </Well>
                  </Press>
                );
              })}
            </Row>
            <Txt v="cap" align="center" color={C.text3} style={{ marginTop: 14 }}>
              {tx('فودافون كاش، فوري، إنستاباي أو كارت ميزة. تلغي في أي وقت.', 'Vodafone Cash, Fawry, InstaPay or Meeza. Cancel any time.')}
            </Txt>
          </Rise>
        )}
      </Animated.ScrollView>

      <FloatBar close scrim={scrim} />

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: PAD, paddingBottom: Math.max(insets.bottom, 12) + 6, paddingTop: 30 }}>
        <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), withAlpha(C.bg, 0.9), C.bg]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
        {isPlus ? (
          <LimeButton testID="plus-done" tone="white" label={tx('تمام', 'Done')} onPress={(e) => irisBack('/', e)} />
        ) : (
          <LimeButton
            testID="plus-cta"
            tone="plus"
            label={tx(`كمّل بـ ${PLANS[plan].price} ج.م`, `Continue with EGP ${PLANS[plan].price}`)}
            onPress={(e) => irisPush(`/checkout?plan=${plan}` as Href, e, { replace: true, rim: C.plus })}
          />
        )}
      </View>
      <ConfirmSheet
        open={asking}
        icon="xmark"
        testID="plus-confirm"
        title={tx('تلغي اشتراك بلس؟', 'Cancel your Plus membership?')}
        body={tx('أرقام مهاراتك وتقرير الكشّاف هيتقفلوا تاني، والتقديمات ترجع 3 في الشهر.', 'Your skill numbers and the scouting report lock again, and applications go back to 3 a month.')}
        confirm={tx('الغي الاشتراك', 'Cancel membership')}
        cancel={tx('خلّيني بلس', 'Stay Plus')}
        onConfirm={() => {
          setAsking(false);
          cancelPlus();
          toast({ message: tx('اشتراكك اتلغى. ترجع في أي وقت.', 'Membership cancelled. Come back any time.'), tone: 'plain' });
        }}
        onClose={() => setAsking(false)}
      />
    </Screen>
  );
}
