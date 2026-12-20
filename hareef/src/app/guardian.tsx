import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SHIELD_TICKED, SHIELD_WAITING } from '@/features/arrival/assets';
import { GlideTxt } from '@/features/arrival/AuthParts';
import { ConsentTimeline } from '@/features/arrival/ConsentTimeline';
import { useI18n } from '@/i18n';
import { ensureGuardianSim, markGuardianSent, startGuardianSim, useGuardianSim } from '@/logic/arrival/guardianSim';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { DemoControl } from '@/features/opps/parts';
import { ease, PAD, spring, useTheme } from '@/theme';
import { Hairline, Icon, irisBack, irisPush, LimeButton, Panel, Press, Rise, Row, Screen, toast, TopBar, Txt, withAlpha } from '@/ui';

const RING = 164;

/**
 * Where a minor waits for consent (docs/UX_SIMPLIFY.md 3.21, L9). The plain shield sits inside a grey ring while we
 * wait; the moment the guardian approves the ring takes the signal colour and the ticked shield arrives. No light
 * anywhere: one title and one line say the state, three points say where the message is (the one being waited on
 * is a small breathing dot), and the list says what is open meanwhile. One button; the DEMO control above it.
 */
export default function GuardianWait() {
  const insets = useSafeAreaInsets();
  const { tx, date } = useI18n();
  const { C } = useTheme();
  const guardian = useApp((s) => s.guardian);
  const { isMinor } = usePlayer();
  const sim = useGuardianSim();

  useEffect(() => {
    ensureGuardianSim();
  }, []);

  const approved = guardian.status === 'approved';
  const pending = guardian.status === 'pending';
  const reached = approved ? 2 : !pending ? -1 : sim.stage === 'opened' ? 1 : 0;
  const needs = pending || isMinor; // a pending request counts even before the profile is saved
  const open = approved || !needs;

  // the ring lights up, the shield lands, two rings travel outward
  const lit = useSharedValue(open ? 1 : 0);
  const burst = useSharedValue(0);
  const pop = useSharedValue(1);
  const was = useRef(approved);
  useEffect(() => {
    const fresh = approved && !was.current; // approved while the player is watching
    was.current = approved;
    if (fresh) {
      burst.value = 0;
      burst.value = withDelay(380, withTiming(1, { duration: 1500, easing: ease.out }));
      pop.value = withDelay(380, withSequence(withTiming(1.09, { duration: 160, easing: ease.out }), withSpring(1, spring.flow)));
    }
    lit.value = withDelay(fresh ? 380 : 0, withSpring(open ? 1 : 0, spring.flow));
  }, [approved, open, lit, burst, pop]);
  const litStyle = useAnimatedStyle(() => ({ opacity: lit.value }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  // the button feels the approval with the shield, a smaller bump
  const bumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (pop.value - 1) * 0.45 }] }));
  /** whether the account was already open when the screen arrived (then nothing in the list animates in) */
  const [openAtMount] = useState(open);
  // The plain shield stays where it is and the ticked one, registered to it pixel for pixel, fades in on top:
  // only the tick arrives, and that is the approval. (If both constants ever point at the same render, the
  // waiting one is dimmed instead and gives way.)
  const sameShield = SHIELD_WAITING.alpha === SHIELD_TICKED;
  const waitingStyle = useAnimatedStyle(() => ({ opacity: sameShield ? 0.42 * (1 - lit.value) : 0.84 }));

  const when = (ts?: number) => {
    if (!ts) return undefined;
    const d = new Date(ts);
    if (Date.now() - ts < 12 * 3600 * 1000) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return date(d.toISOString());
  };
  const who = guardian.name.trim().split(/\s+/)[0] || tx('ولي أمرك', 'your guardian');

  const title = approved
    ? tx('ولي أمرك وافق', 'Your guardian approved')
    : pending
      ? tx('مستنيين موافقة ولي أمرك', 'Waiting for your guardian')
      : needs
        ? tx('محتاجين موافقة ولي أمرك', "We need your guardian's consent")
        : tx('مش محتاج موافقة', 'No consent needed');
  const sub = approved
    ? tx('كل حاجة اتفتحت: ارفع ماتشاتك وقدّم على الفرص.', 'Everything is open now: upload your matches and apply for trials.')
    : pending
      ? tx(`بعتنا لـ ${who} على واتساب. أول ما يوافق هنقولك.`, `We messaged ${who} on WhatsApp. We'll tell you when they approve.`)
      : needs
        ? tx('ضيف اسمه ورقمه ونبعتله في ثانية.', "Add their name and number and we'll message them.")
        : tx('سنّك 18 أو أكتر، حسابك مفتوح بالكامل.', "You're 18 or over, so your account is fully open.");

  const rows = [
    { icon: 'scope', text: tx('تتفرّج على الفرص والأندية', 'Browse trials and clubs'), ok: true },
    { icon: 'person', text: tx('تكمّل بروفايلك وتشوف المهارات', 'Finish your profile, explore the skills'), ok: true },
    { icon: 'video', text: tx('ترفع ماتشاتك وتقدّم للأندية', 'Upload matches and apply to clubs'), ok: open, note: open ? undefined : tx('بعد الموافقة', 'After consent') },
  ];

  const bottomPad = Math.max(insets.bottom, 12) + 8;

  return (
    <Screen top={false}>
      <TopBar onBack={(e) => irisBack('/(tabs)', e)} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomPad + 56 + (pending ? 58 : 14) + 20 }}>
        {/* the shield inside the ring: images and light only, so it rises and fades */}
        <Rise fade>
          <View style={{ height: RING + 40, alignItems: 'center', justifyContent: 'center' }}>
            <Wave v={burst} from={0} />
            <Wave v={burst} from={0.22} />
            <View style={[styles.ring, { borderColor: C.text4 }]} />
            <Animated.View style={[styles.ring, { borderColor: C.lime }, litStyle]} />
            <Animated.View style={popStyle}>
              <View style={{ width: RING, height: RING }}>
                <Animated.View style={[StyleSheet.absoluteFill, waitingStyle]}>
                  <Image source={SHIELD_WAITING.alpha} contentFit="contain" style={StyleSheet.absoluteFill} />
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, litStyle]}>
                  <Image source={SHIELD_TICKED} contentFit="contain" style={StyleSheet.absoluteFill} />
                </Animated.View>
              </View>
            </Animated.View>
          </View>
        </Rise>

        <Rise fade i={1} style={{ paddingHorizontal: PAD + 8 }}>
          <Txt v="title" align="center">
            {title}
          </Txt>
          <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4 }}>
            {sub}
          </Txt>
        </Rise>

        {pending || approved ? (
          <Rise i={2} style={{ paddingHorizontal: PAD, marginTop: 20 }}>
            <Panel radius={30} pad={0} inner={{ paddingTop: 22, paddingBottom: pending ? 6 : 20, paddingHorizontal: 6 }}>
              <ConsentTimeline
                reached={reached}
                points={[
                  { label: tx('الرسالة اتبعتت', 'Message sent'), note: when(sim.sentAt) },
                  { label: tx('اتفتحت', 'Opened'), note: reached >= 1 ? when(sim.openedAt) : tx('مستنيين', 'Waiting') },
                  { label: tx('وافق', 'Approved'), note: approved ? when(sim.approvedAt) : reached === 1 ? tx('بيقراها دلوقتي', 'Reading it now') : undefined },
                ]}
              />
              {pending ? (
                <>
                  <Hairline style={{ marginTop: 18, marginHorizontal: 12 }} />
                  <Press
                    testID="guardian-resend"
                    scale={0.98}
                    disabled={sim.running}
                    onPress={() => {
                      markGuardianSent();
                      toast({ message: tx('بعتنا الرسالة تاني', 'We sent the message again'), icon: 'paperplane.fill' });
                    }}>
                    <Row gap={6} justify="center" style={{ height: 46 }}>
                      <Txt v="sub" color={C.text3}>
                        {tx('الرسالة موصلتش؟', "Didn't arrive?")}
                      </Txt>
                      <Txt v="sub" color={C.text}>
                        {tx('ابعت تاني', 'Send again')}
                      </Txt>
                    </Row>
                  </Press>
                </>
              ) : null}
            </Panel>
          </Rise>
        ) : null}

        <Rise i={3} style={{ paddingHorizontal: PAD, marginTop: 12 }}>
          <Panel radius={30} pad={0} inner={{ paddingVertical: 8, paddingHorizontal: 18 }}>
            <Txt v="cap" color={C.text3} style={{ marginTop: 10, marginBottom: 2 }}>
              {open ? tx('مفتوح ليك دلوقتي', 'Open to you now') : tx('تقدر تعمل إيه على ما يوافق', 'What you can do meanwhile')}
            </Txt>
            {rows.map((r, i) => (
              <View key={r.icon}>
                {i ? <Hairline /> : null}
                <Row gap={12} style={{ height: 50 }}>
                  <GlideIcon on={r.ok} name={r.icon} size={18} />
                  <GlideTxt on={r.ok} offColor={C.text3} box={{ flex: 1 }} v="label" numberOfLines={1}>
                    {r.text}
                  </GlideTxt>
                  {/* what opens with the approval: the lock gives way and the tick lands */}
                  <Pop key={r.ok ? 'ok' : 'lock'} appear={i === 2 && open !== openAtMount}>
                    {r.ok ? (
                      <Icon name="checkmark" size={15} color={C.lime} weight="bold" />
                    ) : (
                      <Row gap={5}>
                        <Txt v="cap" color={C.text3}>
                          {r.note}
                        </Txt>
                        <Icon name="lock.fill" size={13} color={C.text3} />
                      </Row>
                    )}
                  </Pop>
                </Row>
              </View>
            ))}
          </Panel>
        </Rise>
      </ScrollView>

      {/* one action, and under it the quiet demo control */}
      <LinearGradient pointerEvents="none" colors={[withAlpha(C.bg, 0), C.bg, C.bg]} locations={[0, 0.3, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottomPad + 56 + (pending ? 52 : 12) + 54 }} />
      <View style={{ position: 'absolute', left: PAD, right: PAD, bottom: bottomPad }}>
        {pending ? (
          <DemoControl
            testID="guardian-demo"
            label={sim.running ? (sim.stage === 'opened' ? tx('ولي الأمر بيقرا الرسالة…', 'The guardian is reading…') : tx('الرسالة وصلت…', 'Message delivered…')) : tx('جرّب رد ولي الأمر', "Play the guardian's reply")}
            onPress={() => {
              if (!sim.running) startGuardianSim();
            }}
          />
        ) : null}
        <Rise glass i={4}>
          {/* the action changes with the approval: it is felt (a bump, transform only), never faded */}
          <Animated.View style={bumpStyle}>
          {open ? (
            <LimeButton testID="guardian-done" label={approved ? tx('يلا على الملعب', 'On to the pitch') : tx('ارجع', 'Back')} onPress={(e) => irisBack('/(tabs)', e)} />
          ) : pending ? (
            <LimeButton testID="guardian-done" tone="white" label={tx('كمّل على ما يوافق', 'Carry on meanwhile')} onPress={(e) => irisBack('/(tabs)', e)} />
          ) : (
            <LimeButton testID="guardian-add" label={tx('ضيف بيانات ولي أمرك', 'Add your guardian')} onPress={(e) => irisPush('/setup', e)} />
          )}
          </Animated.View>
        </Rise>
      </View>
    </Screen>
  );
}

/** An icon whose colour glides between quiet and lit (two layers cross-dissolve; content inside glass). */
function GlideIcon({ on, name, size }: { on: boolean; name: string; size: number }) {
  const { C } = useTheme();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withSpring(on ? 1 : 0, spring.snap);
  }, [on, v]);
  const lit = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, v.value)) }));
  const quiet = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, v.value)) }));
  return (
    <View>
      <Animated.View style={quiet}>
        <Icon name={name} size={size} color={C.text4} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lit]}>
        <Icon name={name} size={size} color={C.text2} />
      </Animated.View>
    </View>
  );
}

/** Content that lands with the snap spring when it is swapped in (`appear`); otherwise it is simply there. */
function Pop({ appear, children }: { appear: boolean; children: ReactNode }) {
  const v = useSharedValue(appear ? 0 : 1);
  useEffect(() => {
    v.value = withSpring(1, spring.snap);
  }, [v]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, v.value)), transform: [{ scale: 0.6 + v.value * 0.4 }] }));
  return <Animated.View style={a}>{children}</Animated.View>;
}

/** A ring that travels outward from the big ring and fades: the approval, felt. */
function Wave({ v, from }: { v: SharedValue<number>; from: number }) {
  const { C } = useTheme();
  const a = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (v.value - from) / (1 - from)));
    return { opacity: t <= 0 || t >= 1 ? 0 : (1 - t) * 0.8, transform: [{ scale: 1 + t * 0.85 }] };
  });
  return <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: C.lime, borderWidth: 2 }, a]} />;
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', width: RING, height: RING, borderRadius: RING, borderWidth: 4 },
});
