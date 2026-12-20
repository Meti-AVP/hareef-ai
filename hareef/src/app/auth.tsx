import { useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CodeCells, type CodeState, formatPhone, GlideTxt, PHONE_LEN, phoneBadPrefix, PhoneField, phoneValid } from '@/features/arrival/AuthParts';
import { Keypad } from '@/features/arrival/Keypad';
import { useI18n } from '@/i18n';
import { DEMO_OTP, requestOtp, verifyOtp } from '@/services/api';
import { useApp } from '@/store';
import { haptic, spring, useTheme } from '@/theme';
import { GlassCircle, hasLiquidGlass, Icon, irisBack, irisPush, LimeButton, Panel, Press, Rise, Row, Screen, toast, Txt, Well, Wordmark } from '@/ui';

type Channel = 'whatsapp' | 'sms';
const RESEND_S = 30;
const CODE_LEN = 6;

/**
 * Phone, then code, on one screen: the name on top, one panel, and a number pad that belongs to the design
 * (docs/UX_SIMPLIFY.md 3.15). The code goes on WhatsApp by default; SMS is a quiet link on the code step. No light
 * at the foot of the screen (L12): the field, the cells and their edges carry every state. The money worry is
 * answered once, under the field (I3).
 */
export default function Auth() {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { tx, sign, backChevron } = useI18n();
  const { C } = useTheme();
  const signIn = useApp((s) => s.signIn);

  const [phase, setPhase] = useState<'phone' | 'code'>('phone');
  const [digits, setDigits] = useState('');
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [sending, setSending] = useState(false);
  const [zero, setZero] = useState(false);
  const [code, setCode] = useState('');
  const [state, setState] = useState<CodeState>('idle');
  const [left, setLeft] = useState(RESEND_S);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // the panel content slides in the reading direction when the phase changes
  const slide = useSharedValue(1);
  const from = useSharedValue(0);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    from.value = (phase === 'code' ? 1 : -1) * sign * 36;
    slide.value = 0;
    slide.value = withSpring(1, spring.flow);
  }, [phase, sign, slide, from]);
  // The content holds glass (the field, the cells, the channel tiles): on iOS 26 it only slides and the new glass
  // materializes, while the words alone fade in. Elsewhere the whole content fades as it slides.
  const liquid = hasLiquidGlass();
  const content = useAnimatedStyle(() => ({ opacity: liquid ? 1 : Math.min(1, slide.value * 1.4), transform: [{ translateX: (1 - slide.value) * from.value }] }));
  const words = useAnimatedStyle(() => ({ opacity: liquid ? Math.min(1, slide.value * 1.4) : 1 }));

  // resend countdown
  useEffect(() => {
    if (phase !== 'code' || left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left]);

  const valid = phoneValid(digits);
  const bad = phoneBadPrefix(digits);
  const busy = sending || state === 'checking' || state === 'ok';

  const send = async () => {
    setSending(true);
    await requestOtp(formatPhone(digits), 'whatsapp');
    setChannel('whatsapp');
    if (!alive.current) return;
    setSending(false);
    setCode('');
    setState('idle');
    setLeft(RESEND_S);
    setPhase('code');
  };

  const verify = async (c: string) => {
    setState('checking');
    const { ok } = await verifyOtp(c);
    if (!alive.current) return;
    if (ok) {
      setState('ok');
      haptic.success();
      setTimeout(() => {
        if (!alive.current) return;
        signIn(formatPhone(digits));
        irisPush('/setup', { x: W / 2, y: H * 0.4 }, { replace: true });
      }, 950);
    } else {
      setState('wrong');
      haptic.error();
      setTimeout(() => {
        if (!alive.current) return;
        setCode('');
        setState('idle');
      }, 1300);
    }
  };

  const onKey = (k: string) => {
    if (phase === 'phone') {
      if (sending) return;
      if (!digits.length && k === '0') {
        setZero(true); // people type 010…: +20 already carries the zero
        return;
      }
      if (digits.length < PHONE_LEN) setDigits(digits + k);
      return;
    }
    if (state !== 'idle' || code.length >= CODE_LEN) return;
    const next = code + k;
    setCode(next);
    if (next.length === CODE_LEN) verify(next);
  };
  const onDelete = () => {
    if (phase === 'phone') {
      if (!sending) setDigits(digits.slice(0, -1));
    } else if (state === 'idle') setCode(code.slice(0, -1));
  };
  const back = (e?: GestureResponderEvent) => {
    if (phase === 'code' && state !== 'ok') {
      setPhase('phone');
      setCode('');
      setState('idle');
    } else if (phase === 'phone') irisBack('/intro', e); // the disc grows from the back button
  };
  const resend = (by: Channel = channel) => {
    setChannel(by);
    setLeft(RESEND_S);
    setCode('');
    requestOtp(formatPhone(digits), by);
    toast({ message: by === 'whatsapp' ? tx('بعتنالك كود جديد على واتساب', 'We sent a new code on WhatsApp') : tx('بعتنالك كود جديد في رسالة', 'We sent a new code by SMS') });
  };

  const hint = bad
    ? { text: tx('الرقم لازم يبدأ بـ 10 أو 11 أو 12 أو 15', 'The number must start with 10, 11, 12 or 15'), color: C.alert }
    : valid
      ? { text: tx('تمام، الرقم مظبوط', 'Looks good'), color: C.text2 }
      : zero && !digits.length
        ? { text: tx('من غير الصفر الأول، هو جوّه الـ +20', 'Skip the first zero, +20 already has it'), color: C.text2 }
        : { text: tx('محدش من حرّيف هيطلب منك فلوس', 'No one from Hareef will ever ask you for money'), color: C.text3 };

  const status =
    state === 'checking'
      ? { text: tx('بنتأكد…', 'Checking…'), color: C.text2 }
      : state === 'wrong'
        ? { text: tx('الكود مش صح، جرّب تاني', "That code isn't right, try again"), color: C.alert }
        : state === 'ok'
          ? { text: tx('تمام، اتأكدنا', "Verified, you're in"), color: C.text }
          : { text: tx(`كود التجربة ${DEMO_OTP}`, `Demo code ${DEMO_OTP}`), color: C.text3 };

  return (
    <Screen top={false}>
      <Rise glass>
        <Row justify="space-between" style={{ paddingTop: insets.top + 4, paddingHorizontal: 16 }}>
          <GlassCircle icon={backChevron} onPress={back} testID="auth-back" label={tx('رجوع', 'Back')} />
          <Wordmark height={27} />
          <View style={{ width: 44 }} />
        </Row>
      </Rise>

      <Rise i={1} glass style={{ flex: 1 }}>
        <Panel radius={36} pad={0} style={{ flex: 1, marginHorizontal: 12, marginTop: 14 }} inner={{ paddingTop: 22, paddingHorizontal: 18, paddingBottom: 18 }}>
          <Animated.View style={[{ flex: 1 }, content]}>
            {phase === 'phone' ? (
              <>
                <Animated.View style={words}>
                  <Txt v="heading" align="center">
                    {tx('رقم موبايلك', 'Your phone number')}
                  </Txt>
                  <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4 }}>
                    {tx('هنبعتلك كود على واتساب', "We'll send a code on WhatsApp")}
                  </Txt>
                </Animated.View>
                <View style={{ flex: 1, minHeight: 14 }} />
                <PhoneField digits={digits} bad={bad} height={80} size={31} />
                <Animated.View style={words}>
                  <Row gap={6} justify="center" style={{ marginTop: 12 }}>
                    {hint.color === C.text3 ? <Icon name="checkmark.shield.fill" size={13} color={C.text3} /> : null}
                    <Txt v="cap" align="center" color={hint.color}>
                      {hint.text}
                    </Txt>
                  </Row>
                </Animated.View>
                <View style={{ flex: 1.4, minHeight: 14 }} />
              </>
            ) : (
              <>
                <Animated.View style={words}>
                  <Txt v="heading" align="center">
                    {tx('اكتب الكود', 'Enter the code')}
                  </Txt>
                  <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4 }}>
                    {channel === 'whatsapp' ? tx('بعتنا كود من 6 أرقام على واتساب لـ', 'We sent a 6-digit code on WhatsApp to') : tx('بعتنا كود من 6 أرقام في رسالة لـ', 'We sent a 6-digit code by SMS to')}
                  </Txt>
                  <Press testID="auth-edit" onPress={() => back()} hitSlop={8} scale={0.97} style={{ alignSelf: 'center', marginTop: 2 }}>
                    <Row gap={7} justify="center" style={{ height: 32 }}>
                      <Txt v="label" align="center" style={{ writingDirection: 'ltr' }}>
                        {formatPhone(digits)}
                      </Txt>
                      <Icon name="pencil" size={13} color={C.text3} />
                    </Row>
                  </Press>
                </Animated.View>
                <View style={{ flex: 1, minHeight: 14 }} />
                <CodeCells code={code} state={state} length={CODE_LEN} />
                <Animated.View style={words}>
                  <Txt v="cap" align="center" color={status.color} style={{ marginTop: 12 }}>
                    {status.text}
                  </Txt>
                  {/* WhatsApp is the default; SMS is one quiet link, here where the code did not arrive */}
                  {channel === 'whatsapp' && state === 'idle' ? (
                    <Press testID="auth-sms" hitSlop={6} scale={0.97} onPress={() => resend('sms')} style={{ alignSelf: 'center' }}>
                      <Row style={{ minHeight: 44 }}>
                        <Txt v="sub" color={C.text2}>
                          {tx('ابعتهولي SMS', 'Send it by SMS')}
                        </Txt>
                      </Row>
                    </Press>
                  ) : null}
                </Animated.View>
                <View style={{ flex: 1.3, minHeight: 6 }} />
              </>
            )}
          </Animated.View>
          {/* the action stays put while the content slides (lime glass must never fade) */}
          {phase === 'phone' ? (
            <LimeButton testID="auth-send" label={tx('ابعت الكود', 'Send code')} disabled={!valid} loading={sending} onPress={send} style={{ marginTop: 14 }} />
          ) : (
            <Press testID="auth-resend" disabled={left > 0 || busy} onPress={() => resend()} scale={0.98} style={{ marginTop: 14 }}>
              <Well interactive={left <= 0 && !busy} radius={28} pad={0} style={{ height: 56, alignItems: 'center', justifyContent: 'center' }}>
                <GlideTxt on={left <= 0} offColor={C.text3} v="label" align="center">
                  {left > 0 ? tx(`كود جديد بعد 0:${String(left).padStart(2, '0')}`, `New code in 0:${String(left).padStart(2, '0')}`) : tx('ابعت كود جديد', 'Send a new code')}
                </GlideTxt>
              </Well>
            </Press>
          )}
        </Panel>
      </Rise>

      <Rise i={2}>
        <Keypad onKey={onKey} onDelete={onDelete} onClear={() => (phase === 'phone' ? setDigits('') : state === 'idle' ? setCode('') : undefined)} disabled={busy} style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 12) + 6 }} />
      </Rise>
    </Screen>
  );
}

