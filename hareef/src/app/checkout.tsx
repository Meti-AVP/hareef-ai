import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Keypad } from '@/features/arrival/Keypad';
import { MEDAL_LIGHT, PADLOCK_LIGHT, PADLOCK_OPEN_LIGHT } from '@/features/me/art';
import { DemoTag, Dot } from '@/features/me/bits';
import { DemoControl } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { fawryRef, localMobile, ltr, type PayMethod, receiptNo, spaceWallet, usePay, validWallet } from '@/logic/me/pay';
import { PLANS, type PlanId, renewalDate } from '@/logic/me/plans';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { ease, F, haptic, useTheme } from '@/theme';
import type { L10n } from '@/types';
import { Chip, Glass, Glow, Icon, irisBack, Press, Ring, Rise, Row, Stage, toast, Txt, Well, withAlpha } from '@/ui';

const METHODS: { id: PayMethod; name: L10n; how: L10n; icon: string }[] = [
  { id: 'vodafone', name: { ar: 'فودافون كاش', en: 'Vodafone Cash' }, how: { ar: 'طلب على محفظتك', en: 'A request to your wallet' }, icon: 'phone.fill' },
  { id: 'fawry', name: { ar: 'فوري', en: 'Fawry' }, how: { ar: 'كود تدفعه في أي منفذ', en: 'A code you pay at any outlet' }, icon: 'banknote' },
  { id: 'instapay', name: { ar: 'إنستاباي', en: 'InstaPay' }, how: { ar: 'تحويل لحظي من بنكك', en: 'Instant transfer from your bank' }, icon: 'bolt.fill' },
  { id: 'meeza', name: { ar: 'كارت ميزة', en: 'Meeza card' }, how: { ar: 'كارت بنكي أو مدفوع', en: 'Bank or prepaid card' }, icon: 'creditcard.fill' },
];

type StepId = 'method' | 'details' | 'total' | 'wait' | 'done';
/** each method has its own real step before success; a wallet and a card ask for something first */
const FLOW: Record<PayMethod, StepId[]> = {
  vodafone: ['method', 'details', 'total', 'wait', 'done'],
  meeza: ['method', 'details', 'total', 'wait', 'done'],
  fawry: ['method', 'total', 'wait', 'done'],
  instapay: ['method', 'total', 'wait', 'done'],
};
type CardField = 'num' | 'exp' | 'cvv';
const CARD_LEN: Record<CardField, number> = { num: 16, exp: 4, cvv: 3 };

/**
 * Checkout. How to pay, the one thing that method needs (a wallet number, a card, a code to carry to Fawry, a
 * transfer), the total, the wait for the money, and a receipt. Nobody is a member before something is paid.
 */
export default function Checkout() {
  const { tx, L, date } = useI18n();
  const { C } = useTheme();
  const params = useLocalSearchParams<{ plan?: string }>();
  const plan: PlanId = params.plan === 'monthly' ? 'monthly' : 'yearly';
  const pl = PLANS[plan];
  const p = usePlayer();
  const guardian = useApp((s) => s.guardian);
  const subscribe = useApp((s) => s.subscribe);
  const setPending = usePay((s) => s.setPending);

  const [method, setMethod] = useState<PayMethod>('vodafone');
  const [i, setI] = useState(0);
  const [wallet, setWallet] = useState(() => localMobile(p.profile.phone) || '010');
  // a demo card is filled in; the player only types the three digits on the back
  const [card, setCard] = useState<Record<CardField, string>>({ num: '5078031234564412', exp: '0928', cvv: '' });
  const [field, setField] = useState<CardField>('cvv');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const flow = FLOW[method];
  const step = flow[Math.min(i, flow.length - 1)];
  const m = METHODS.find((x) => x.id === method)!;
  const list = plan === 'yearly' ? PLANS.monthly.price * 12 : pl.price;
  const saving = list - pl.price;
  const planName = plan === 'yearly' ? tx('سنوي', 'Yearly') : tx('شهري', 'Monthly');
  const egp = tx('ج.م', 'EGP');
  const amount = `${pl.price} ${egp}`;
  const ref = fawryRef(p.profile.username || 'player', plan);
  const receipt = receiptNo(p.profile.username || 'player', plan, method);
  const guardianGets = p.isMinor && guardian.name ? guardian.name.split(' ')[0] : null;
  const cardOk = card.num.length === 16 && card.exp.length === 4 && card.cvv.length === 3;

  const go = (n: number) => setI(Math.max(0, Math.min(flow.length - 1, n)));
  const succeed = () => {
    subscribe(plan);
    setPending(null);
    haptic.success();
    setI(flow.length - 1);
  };
  // a card is settled by the bank in a moment; the other three wait for the player (or for the DEMO control)
  useEffect(() => {
    if (step !== 'wait' || method !== 'meeza') return;
    timer.current = setTimeout(succeed, 2400);
    return () => void (timer.current && clearTimeout(timer.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, method]);

  // the flow's name rides on the first chip, so no label pill sits on the padlock
  const chips = [{ title: tx('حرّيف بلس', 'Hareef Plus'), value: planName }];
  if (i >= 1) chips.push({ title: tx('الدفع', 'Pay with'), value: L(m.name) });
  if (step === 'wait' || step === 'done') chips.push({ title: tx('الإجمالي', 'Total'), value: amount });

  const title =
    step === 'method'
      ? tx('هتدفع إزاي؟', 'How will you pay?')
      : step === 'details'
        ? method === 'vodafone' ? tx('رقم محفظتك', 'Your wallet number') : tx('بيانات الكارت', 'Card details')
        : step === 'total'
          ? tx('الإجمالي والدفع', 'Total and pay')
          : step === 'wait'
            ? method === 'vodafone' ? tx('وافق من فودافون كاش', 'Approve in Vodafone Cash') : method === 'fawry' ? tx('كود فوري بتاعك', 'Your Fawry code') : method === 'instapay' ? tx('حوّل من إنستاباي', 'Send it from InstaPay') : tx('بنأكّد مع البنك', 'Checking with the bank')
            : tx('بقيت بلس', 'You are Plus');
  const subtitle =
    step === 'method'
      ? tx('اختار اللي معاك دلوقتي', 'Pick what you have on you')
      : step === 'details'
        ? method === 'vodafone' ? tx('هنبعت طلب الدفع على الرقم ده', 'The payment request goes to this number') : tx('اكتب الـ 3 أرقام اللي ورا الكارت', 'Type the 3 digits on the back')
        : step === 'done'
          ? tx('كل حاجة اتفتحت ليك', 'Everything is open to you now')
          : undefined;

  const cta =
    step === 'method'
      ? { label: tx('كمّل', 'Continue'), onPress: () => go(1), testID: 'checkout-next' }
      : step === 'details'
        ? { label: tx('كمّل', 'Continue'), onPress: () => go(i + 1), disabled: method === 'vodafone' ? !validWallet(wallet) : !cardOk, testID: 'checkout-details' }
        : step === 'total'
          ? { label: method === 'fawry' ? tx('هات كود الدفع', 'Get my payment code') : tx(`ادفع ${amount}`, `Pay ${egp} ${pl.price}`), onPress: () => go(i + 1), testID: 'checkout-pay' }
          : step === 'wait'
            ? method === 'fawry'
              ? {
                  label: tx('تمام، هدفع من فوري', 'Done, I will pay at Fawry'),
                  testID: 'checkout-later',
                  onPress: (e: Parameters<typeof irisBack>[1]) => {
                    setPending({ ref, plan, at: new Date().toISOString() });
                    toast({ message: tx('بلس هيتفتح أول ما الدفع يوصل', 'Plus opens as soon as the payment arrives'), tone: 'plus', icon: 'clock.fill' });
                    irisBack('/', e);
                  },
                }
              : method === 'meeza'
                ? { label: tx('بنأكّد', 'Checking'), onPress: () => {}, loading: true, testID: 'checkout-wait' }
                : { label: method === 'vodafone' ? tx('مستنيين موافقتك', 'Waiting for your approval') : tx('مستنيين التحويل', 'Waiting for the transfer'), onPress: () => {}, disabled: true, testID: 'checkout-wait' }
            : { label: tx('يلا نكمّل', 'Carry on'), onPress: (e: Parameters<typeof irisBack>[1]) => irisBack('/', e), testID: 'checkout-done' };

  const onKey = (k: string) => {
    if (method === 'vodafone') return setWallet((w) => (w.length < 11 ? w + k : w));
    setCard((c) => {
      if (c[field].length >= CARD_LEN[field]) return c;
      const next = { ...c, [field]: c[field] + k };
      if (next[field].length === CARD_LEN[field]) setField(field === 'num' ? 'exp' : 'cvv');
      return next;
    });
  };
  const onDelete = () => {
    if (method === 'vodafone') return setWallet((w) => w.slice(0, -1));
    setCard((c) => ({ ...c, [field]: c[field].slice(0, -1) }));
  };

  return (
    <Stage
      step={i}
      count={flow.length}
      accent={C.plus}
      heroHeight={0.33}
      hero={(step === 'done' ? (PADLOCK_OPEN_LIGHT ?? MEDAL_LIGHT) : PADLOCK_LIGHT).src}
      heroObject={0.74}
      heroKey={step === 'done' ? 'open' : 'lock'}
      chips={chips}
      title={title}
      subtitle={subtitle}
      onBack={i > 0 && step !== 'done' && !(step === 'wait' && method === 'meeza') ? () => go(i - 1) : undefined}
      onClose={step === 'done' ? undefined : (e) => irisBack('/', e)}
      cta={{ ...cta, tone: 'plus' }}
      footer={
        step === 'wait' && method !== 'meeza' ? (
          <DemoControl
            testID="checkout-demo"
            label={method === 'vodafone' ? tx('وافق من فودافون كاش', 'Approve in Vodafone Cash') : method === 'fawry' ? tx('اتدفع في فوري', 'Paid at Fawry') : tx('التحويل وصل', 'The transfer arrived')}
            onPress={succeed}
          />
        ) : undefined
      }>
      {step === 'method' ? (
        <Row gap={10} wrap>
          {METHODS.map((x) => {
            const on = x.id === method;
            return (
              <Press key={x.id} testID={`pay-${x.id}`} scale={0.97} style={{ width: '48.4%' }} onPress={() => setMethod(x.id)}>
                <Well interactive selected={on} glowColor={C.plus} style={{ height: 108 }}>
                  <Icon name={x.icon} size={20} color={on ? C.text : C.text4} />
                  <View style={{ flex: 1 }} />
                  <Txt v="label" color={on ? C.text : C.text2} numberOfLines={1}>
                    {L(x.name)}
                  </Txt>
                  <Txt v="cap" color={on ? C.text2 : C.text3} numberOfLines={1}>
                    {L(x.how)}
                  </Txt>
                </Well>
              </Press>
            );
          })}
        </Row>
      ) : null}

      {step === 'details' && method === 'vodafone' ? (
        <View style={{ flex: 1 }}>
          <Well selected glowColor={C.plus} pad={0} radius={22} style={{ height: 66, justifyContent: 'center' }}>
            <Txt v="numM" align="center" testID="wallet-number" style={{ fontFamily: F.light, letterSpacing: 1 }}>
              {spaceWallet(wallet) || ' '}
            </Txt>
          </Well>
          <View style={{ flex: 1 }} />
          <Keypad keyHeight={46} onKey={onKey} onDelete={onDelete} onClear={() => setWallet('')} />
        </View>
      ) : null}

      {step === 'details' && method === 'meeza' ? (
        <View style={{ flex: 1 }}>
          <Row justify="space-between" style={{ marginBottom: 6, paddingHorizontal: 4 }}>
            <Txt v="cap" color={C.text3}>
              {tx('رقم الكارت', 'Card number')}
            </Txt>
            <DemoTag />
          </Row>
          <View style={{ direction: 'ltr', gap: 8 }}>
            <Press testID="card-num" scale={0.99} onPress={() => setField('num')}>
              <Well interactive selected={field === 'num'} glowColor={C.plus} pad={0} radius={18} style={{ height: 50, justifyContent: 'center' }}>
                <Txt v="numS" align="center" style={{ letterSpacing: 1 }}>
                  {(card.num.match(/.{1,4}/g) ?? []).join(' ') || ' '}
                </Txt>
              </Well>
            </Press>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Press testID="card-exp" scale={0.99} style={{ flex: 1 }} onPress={() => setField('exp')}>
                <Well interactive selected={field === 'exp'} glowColor={C.plus} pad={0} radius={18} style={{ height: 50, justifyContent: 'center' }}>
                  <Txt v="numS" align="center" color={card.exp ? C.text : C.text4}>
                    {card.exp ? `${card.exp.slice(0, 2)} / ${card.exp.slice(2)}` : 'MM / YY'}
                  </Txt>
                </Well>
              </Press>
              <Press testID="card-cvv" scale={0.99} style={{ flex: 1 }} onPress={() => setField('cvv')}>
                <Well interactive selected={field === 'cvv'} glowColor={C.plus} pad={0} radius={18} style={{ height: 50, justifyContent: 'center' }}>
                  <Txt v="numS" align="center" color={card.cvv ? C.text : C.text4}>
                    {card.cvv ? '•'.repeat(card.cvv.length) : 'CVV'}
                  </Txt>
                </Well>
              </Press>
            </View>
          </View>
          <View style={{ flex: 1 }} />
          <Keypad keyHeight={40} gap={6} onKey={onKey} onDelete={onDelete} />
        </View>
      ) : null}

      {step === 'total' ? (
        <View style={{ flex: 1 }}>
          {/* the receipt: one tile of glass, torn along a perforation that runs edge to edge */}
          <Well pad={0} radius={24}>
            <View style={{ padding: 16, gap: 10 }}>
              <Line label={tx(`حرّيف بلس · ${planName}`, `Hareef Plus · ${planName}`)} value={`${list}`} unit={egp} />
              {saving ? <Line label={tx('خصم الخطة السنوية', 'Yearly plan saving')} value={`−${saving}`} unit={egp} tone={C.plus} /> : null}
            </View>
            <View style={{ height: 18, justifyContent: 'center' }}>
              <Row gap={5} style={{ overflow: 'hidden' }}>
                {Array.from({ length: 48 }).map((_, k) => (
                  <View key={k} style={{ width: 5, height: 1.5, backgroundColor: C.lineStrong }} />
                ))}
              </Row>
            </View>
            <Row justify="space-between" align="flex-end" style={{ padding: 16, paddingTop: 8 }}>
              <Txt v="label">{tx('الإجمالي', 'Total')}</Txt>
              <Row gap={5} align="baseline">
                <Txt v="numL">{pl.price}</Txt>
                <Txt v="sub" color={C.text2}>
                  {egp}
                </Txt>
              </Row>
            </Row>
          </Well>
          <Press testID="checkout-method" onPress={() => setI(0)} scale={0.985} style={{ marginTop: 10 }}>
            <Well interactive pad={14} radius={22}>
              <Row gap={12}>
                <Icon name={m.icon} size={18} color={C.text2} />
                <Txt v="label" numberOfLines={1} style={{ flex: 1 }}>
                  {L(m.name)}
                  {method === 'vodafone' ? `  ·  ${ltr(spaceWallet(wallet))}` : method === 'meeza' ? `  ·  ${card.num.slice(-4)}` : ''}
                </Txt>
                <Txt v="sub" color={C.text2}>
                  {tx('غيّر', 'Change')}
                </Txt>
              </Row>
            </Well>
          </Press>
          <View style={{ flex: 1 }} />
          <Txt v="cap" align="center" color={C.text3}>
            {guardianGets ? tx(`الإيصال هيتبعت لولي أمرك ${guardianGets} على واتساب.`, 'The receipt goes to your guardian on WhatsApp.') : tx('الإيصال هيوصلك على رقمك.', 'The receipt is sent to your number.')}
          </Txt>
          <Txt v="cap" align="center" color={C.text3} style={{ marginBottom: 2 }}>
            {tx('بيتجدد يوم ', 'Renews on ')}
            {date(renewalDate(plan), { day: 'numeric', month: 'long', year: 'numeric' })}
            {tx(' · تلغي في أي وقت', ' · cancel any time')}
          </Txt>
        </View>
      ) : null}

      {step === 'wait' && method === 'fawry' ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          {/* the one thing he carries to Fawry: the paid tier's yellow glass */}
          <Well selected glowColor={C.plus} pad={0} radius={24} style={{ alignSelf: 'stretch', paddingVertical: 14, alignItems: 'center' }}>
            <Txt v="cap" color={C.text2}>
              {tx('الكود المرجعي', 'Reference number')}
            </Txt>
            <Txt v="numL" testID="fawry-ref" style={{ letterSpacing: 2 }}>
              {`${ref.slice(0, 3)} ${ref.slice(3, 6)} ${ref.slice(6)}`}
            </Txt>
          </Well>
          <Chip
            testID="fawry-copy"
            icon="doc.text"
            label={tx('انسخ الكود', 'Copy the code')}
            style={{ marginTop: 10 }}
            onPress={() => {
              Clipboard.setStringAsync(ref).catch(() => {});
              toast({ message: tx('الكود اتنسخ', 'Code copied'), tone: 'plain' });
            }}
          />
          <View style={{ flex: 1 }} />
          <Txt v="label" align="center">
            {tx(`ادفع ${amount} خلال 48 ساعة`, `Pay ${egp} ${pl.price} within 48 hours`)}
          </Txt>
          <Txt v="sub" align="center" color={C.text2} style={{ paddingHorizontal: 16 }}>
            {tx('في أي منفذ فوري أو من تطبيق myFawry. بلس بيتفتح أول ما الدفع يوصلنا.', 'At any Fawry outlet or in the myFawry app. Plus opens as soon as the payment reaches us.')}
          </Txt>
        </View>
      ) : null}

      {step === 'wait' && method !== 'fawry' ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Waiting icon={m.icon} />
          <Txt v="label" align="center" style={{ marginTop: 16 }}>
            {method === 'vodafone'
              ? tx(`بعتنا طلب بـ ${amount} على ${ltr(spaceWallet(wallet))}`, `We sent a request for ${egp} ${pl.price} to ${spaceWallet(wallet)}`)
              : method === 'instapay'
                ? tx(`حوّل ${amount} على hareef@instapay`, `Send ${egp} ${pl.price} to hareef@instapay`)
                : tx(`بنخصم ${amount} من كارت آخره ${card.num.slice(-4)}`, `Charging ${egp} ${pl.price} to the card ending ${card.num.slice(-4)}`)}
          </Txt>
          <Txt v="sub" align="center" color={C.text2} style={{ paddingHorizontal: 16, marginTop: 2 }}>
            {method === 'vodafone'
              ? tx('افتح فودافون كاش ووافق على الطلب برقمك السري.', 'Open Vodafone Cash and approve the request with your PIN.')
              : method === 'instapay'
                ? tx('افتح تطبيق إنستاباي واختار "تحويل لعنوان دفع". بنتأكد لوحدنا.', 'Open InstaPay and choose "send to a payment address". We confirm it ourselves.')
                : tx('ثواني وبنخلّص.', 'A few seconds.')}
          </Txt>
        </View>
      ) : null}

      {step === 'done' ? (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Rise from={26} fade>
            <Ring size={108} stroke={5} value={100} color={C.plus} delay={150}>
              <Icon name="checkmark" size={40} color={C.plus} weight="light" />
            </Ring>
          </Rise>
          <Rise i={2} style={{ alignSelf: 'stretch', marginTop: 16 }}>
            <Well pad={14} radius={22}>
              <Row justify="space-between">
                <Txt v="sub" color={C.text2}>
                  {tx('إيصال رقم', 'Receipt')}
                </Txt>
                <Txt v="track" testID="receipt-no">
                  {receipt}
                </Txt>
              </Row>
              <Row justify="space-between" style={{ marginTop: 6 }}>
                <Txt v="sub" color={C.text2}>
                  {tx(`${planName} · ${L(m.name)}`, `${planName} · ${L(m.name)}`)}
                </Txt>
                <Txt v="numS">
                  {amount}
                </Txt>
              </Row>
            </Well>
          </Rise>
          <View style={{ alignSelf: 'stretch', marginTop: 14, gap: 6 }}>
            {[tx('كل أرقام مهاراتك ومقارنة الرجلين', 'Every skill number and the foot comparison'), tx('تقرير الكشّاف وتقديمات بلا حدود', 'Scouting report, unlimited applications')].map((t, k) => (
              <Rise key={t} i={k} delay={650} fade>
                <Row gap={10} justify="center">
                  <Dot on color={C.plus} size={7} />
                  <Txt v="sub">{t}</Txt>
                </Row>
              </Rise>
            ))}
          </View>
          <View style={{ flex: 1 }} />
          {guardianGets ? (
            <Txt v="cap" align="center" color={C.text3}>
              {tx(`الإيصال اتبعت لولي أمرك ${guardianGets} على واتساب.`, 'The receipt was sent to your guardian on WhatsApp.')}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </Stage>
  );
}

/**
 * The one thing waiting for the player: a lens of gold glass with a slow breathing light around the method's
 * mark (the one waiting element may breathe, at 0.28: UX_SIMPLIFY L17). The light is a plain layer behind the
 * lens (no glass in it), so its opacity may move.
 */
function Waiting({ icon }: { icon: string }) {
  const { C } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1900, easing: ease.inOut }), -1, true);
  }, [t]);
  const a = useAnimatedStyle(() => ({ opacity: 0.35 + t.value * 0.65, transform: [{ scale: 0.9 + t.value * 0.2 }] }));
  return (
    <View style={{ width: 132, height: 132, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 190, height: 190 }, a]}>
        <Glow from="center" color={C.plus} intensity={0.28} spread={0.7} />
      </Animated.View>
      <Glass tint={withAlpha(C.plus, 0.2)} radius={54} style={{ width: 108, height: 108, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={34} color={C.plus} />
      </Glass>
    </View>
  );
}

function Line({ label, value, unit, tone }: { label: string; value: string; unit: string; tone?: string }) {
  const { C } = useTheme();
  return (
    <Row justify="space-between">
      <Txt v="sub" color={C.text2} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Row gap={4} align="baseline">
        <Txt v="numS" color={tone ?? C.text}>
          {value}
        </Txt>
        <Txt v="cap" color={C.text3}>
          {unit}
        </Txt>
      </Row>
    </Row>
  );
}
