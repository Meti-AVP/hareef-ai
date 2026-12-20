import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clubTint } from '@/data/clubMedia';
import { POSITION_BY_ID } from '@/data/geo';
import { OPP_BY_ID } from '@/data/opportunities';
import { SKILL_BY_ID, to100 } from '@/data/skills';
import { ClubArt, HeroCrest } from '@/features/opps/ClubArt';
import { useOppCopy } from '@/features/opps/copy';
import { ENVELOPE, posterOf } from '@/features/opps/media';
import { applicationHref, oppHref, OPPS_TAB } from '@/features/opps/routes';
import { SendMoment } from '@/features/opps/SendMoment';
import { PlayerFace } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { submitApplication } from '@/logic/opps/apply';
import { roleOf, TODAY } from '@/logic/opps/logic';
import { useApp } from '@/store';
import { captionOf, checkEligibility, clubOf, usePlayer } from '@/store/selectors';
import { ease, TYPE, useTheme } from '@/theme';
import type { Post } from '@/types';
import { Crest, Glass, Hairline, Icon, irisBack, irisPush, Press, Ring, Row, Stage, type StageChip, Txt, Well } from '@/ui';

const STEPS = 4;
const HERO = 0.34;

export default function Apply() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tx, L, lang, isRTL, date } = useI18n();
  const { C, isLight } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = useOppCopy();
  const p = usePlayer();
  const guardian = useApp((s) => s.guardian);
  const skills = useApp((s) => s.skills);
  const applied = useApp((s) => s.applications.some((a) => a.opportunityId === id));

  const matches = [...p.ratedMatchPosts].sort((a, b) => (b.rating?.overall ?? 0) - (a.rating?.overall ?? 0));
  const [step, setStep] = useState(0);
  const [postId, setPostId] = useState<string | undefined>(matches[0]?.id);
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<'idle' | 'sending' | 'sent'>('idle');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // the note step: lift the whole stage so the panel (field and button) sits on the keyboard, as sign-up does
  const kb = useSharedValue(0);
  const bottomInset = Math.max(insets.bottom, 10);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      kb.value = withTiming(Math.max(0, e.endCoordinates.height - bottomInset + 8), { duration: e.duration || 250, easing: ease.out });
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      kb.value = withTiming(0, { duration: 240, easing: ease.out });
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [kb, bottomInset]);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -kb.value }] }));

  const o = OPP_BY_ID[id];
  const reason = o ? checkEligibility(o, p, { alreadyApplied: applied, today: TODAY }) : 'closed';

  // not something he can apply to (deep link, or the state changed): say why, lead back
  if (!o || (reason !== 'ok' && phase === 'idle')) {
    return (
      <Stage
        title={tx('مش هينفع تقدّم دلوقتي', 'You cannot apply right now')}
        subtitle={o ? c.fit({ o, reason }).text : tx('الفرصة دي مش موجودة', 'This opportunity is gone')}
        heroTone={isLight ? 'light' : 'dark'}
        heroHeight={HERO}
        heroNode={o ? <ClubHero clubId={o.clubId} /> : undefined}
        onClose={(e) => irisBack(OPPS_TAB, e)}
        cta={{ label: tx('ارجع للفرصة', 'Back to the opportunity'), tone: 'white', onPress: (e) => irisBack(OPPS_TAB, e), testID: 'apply-cta' }}
      />
    );
  }

  const club = clubOf(o);
  const tint = clubTint(club.id);
  const post = matches.find((m) => m.id === postId);
  const first = p.profile.positions[0];
  const best = [...skills].sort((a, b) => b.value - a.value).slice(0, 3);
  const quotaAfter = Math.max(0, p.quotaLeft - 1);
  const ideas = [
    tx(`بلعب ${first ? POSITION_BY_ID[first].name.ar : 'كورة'} وبحب الواحد ضد واحد`, `I play ${first ? POSITION_BY_ID[first].name.en.toLowerCase() : 'football'} and love a 1v1`),
    tx('مستعد أسافر للاختبار في أي يوم', 'I can travel to the trial any day'),
    tx(`نفسي ألبس فانلة ${L(club.name)}`, `I dream of wearing the ${L(club.name)} shirt`),
  ];

  const go = (to: number) => {
    Keyboard.dismiss();
    setStep(to);
  };

  // sending: the ring draws for ~1.5 s while the request goes; then the envelope lands on the crest (SendMoment
  // gives the haptic on contact), the word "sent" is read, and the iris opens on the application
  const send = async () => {
    Keyboard.dismiss();
    setPhase('sending');
    const t0 = Date.now();
    const appId = await submitApplication(o, p, { postId, note: note.trim() || undefined });
    timers.current.push(
      setTimeout(() => {
        setPhase('sent');
        timers.current.push(setTimeout(() => irisPush(applicationHref(appId), { x: width / 2, y: height * 0.42 }, { replace: true, rim: tint }), 2100));
      }, Math.max(0, 1500 - (Date.now() - t0))),
    );
  };

  // the hero follows the step: the club, the match he picks, the envelope that will carry it (Stage dissolves between them)
  const hero =
    step === 1
      ? ({ heroNode: <PosterHero post={post} />, heroKey: `post-${post?.id ?? 'none'}`, heroTone: 'dark' } as const)
      : step === 2
        ? ({ hero: ENVELOPE, heroObject: 0.58, heroKey: 'envelope', heroTone: 'light' } as const)
        : ({ heroNode: <ClubHero clubId={club.id} />, heroKey: 'club', heroTone: isLight ? 'light' : 'dark' } as const);

  const chips: StageChip[] = [];
  if (step >= 1) chips.push({ title: tx('سكورك', 'Score'), value: `${p.score}` });
  if (step >= 2 && post?.rating) chips.push({ title: tx('الماتش', 'Match'), value: post.rating.overall.toFixed(1) });
  if (step >= 3) chips.push({ title: tx('رسالتك', 'Note'), value: note.trim() ? tx('مكتوبة', 'Written') : tx('من غير', 'None') });

  const titles = [tx('ده اللي النادي هيشوفه', 'What the club will see'), tx('اختار الماتش', 'Choose the match'), tx('كلمة للنادي', 'A line to the club'), tx('راجع وابعت', 'Review and send')];
  const subs = [
    tx('بروفايلك وسكورك بيتبعتوا مع التقديم', 'Your profile and score go with the application'),
    tx('أول حاجة المحلل والنادي هيفتحوها', 'The first thing the analyst and the club will open'),
    tx('اختياري. سطر واحد يعرّفهم بيك', 'Optional. One line that tells them who you are'),
    tx('التقديم مجاني. بصّة أخيرة قبل ما تبعت', 'Applying is free. One last look before you send'),
  ];
  const ctaLabel = [tx('تمام، كمّل', 'Looks right'), tx('كمّل بالماتش ده', 'Use this match'), note.trim() ? tx('كمّل', 'Continue') : tx('كمّل من غير رسالة', 'Continue without a note'), tx('ابعت التقديم', 'Send application')][step];

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: C.bg }, lift]}>
      <Stage
        step={step}
        count={STEPS}
        title={titles[step]}
        subtitle={subs[step]}
        {...hero}
        heroHeight={HERO}
        topLabel={L(club.name)}
        chips={chips}
        onBack={step > 0 ? () => go(step - 1) : undefined}
        onClose={(e) => irisBack(oppHref(o.id), e)}
        cta={{
          label: ctaLabel,
          icon: step === 3 ? 'paperplane.fill' : undefined,
          disabled: step === 1 && !post,
          loading: phase !== 'idle',
          testID: 'apply-cta',
          onPress: () => (step < STEPS - 1 ? go(step + 1) : send()),
        }}>
        {step === 0 ? (
          <View style={{ gap: 10 }}>
            <Well radius={22} pad={14}>
              <Row gap={12}>
                <PlayerFace name={lang === 'en' && p.profile.nameEn ? p.profile.nameEn : p.profile.name} uri={p.profile.photoUri} size={50} />
                <View style={{ flex: 1 }}>
                  <Txt v="label" numberOfLines={1}>
                    {lang === 'en' && p.profile.nameEn ? p.profile.nameEn : p.profile.name}
                  </Txt>
                  <Txt v="cap" color={C.text2} numberOfLines={1}>
                    {[first ? POSITION_BY_ID[first].name[lang] : null, p.profile.birthYear ? tx(`مواليد ${p.profile.birthYear}`, `Born ${p.profile.birthYear}`) : null, p.governorate ? L(p.governorate.name) : null].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
                <Ring size={54} stroke={4} value={p.score} delay={200}>
                  <Txt v="numS" align="center">
                    {p.score}
                  </Txt>
                </Ring>
              </Row>
            </Well>
            {/* his strongest rated skills: the numbers a club looks at first (not choices: never selected) */}
            {best.length ? (
              <Row gap={8} align="stretch">
                {best.map((s) => (
                  <Well key={s.skillId} radius={20} pad={12} style={{ flex: 1 }}>
                    <Txt v="cap" color={C.text3} numberOfLines={1}>
                      {L(SKILL_BY_ID[s.skillId].name)}
                    </Txt>
                    <Txt v="numM" style={{ marginTop: 4 }}>
                      {to100(s.value)}
                    </Txt>
                  </Well>
                ))}
              </Row>
            ) : null}
          </View>
        ) : null}

        {step === 1 ? (
          <View style={{ gap: 10 }}>
            {matches.slice(0, 3).map((m, i) => (
              <MatchTile key={m.id} post={m} best={i === 0 && matches.length > 1} selected={m.id === postId} onPress={() => setPostId(m.id)} dateText={date(m.createdAt)} />
            ))}
          </View>
        ) : null}

        {step === 2 ? (
          <View style={{ gap: 12 }}>
            <Well radius={22} pad={0} selected={!!note.trim()}>
              <TextInput
                testID="apply-note"
                value={note}
                onChangeText={setNote}
                placeholder={tx('اكتب سطر عن نفسك', 'Write a line about yourself')}
                placeholderTextColor={C.text3}
                maxLength={120}
                multiline
                submitBehavior="blurAndSubmit"
                returnKeyType="done"
                selectionColor={C.lime}
                style={{ ...TYPE.body, minHeight: 76, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, color: C.text, textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr', textAlignVertical: 'top' }}
              />
            </Well>
            <View style={{ gap: 8 }}>
              {ideas.map((t, i) => (
                <Press key={t} testID={`apply-idea-${i}`} scale={0.98} onPress={() => setNote(t)}>
                  <Well radius={22} pad={0} interactive selected={note === t}>
                    <Row gap={10} style={{ minHeight: 44, paddingHorizontal: 14 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: note === t ? C.lime : C.text4 }} />
                      <Txt v="sub" color={note === t ? C.text : C.text2} style={{ flex: 1 }} numberOfLines={1}>
                        {t}
                      </Txt>
                    </Row>
                  </Well>
                </Press>
              ))}
            </View>
          </View>
        ) : null}

        {step === 3 ? (
          <Well radius={24} pad={0}>
            <ReviewRow label={tx('الفرصة', 'Opportunity')} value={L(roleOf(o))} sub={L(club.name)} left={<Crest id={club.id} size={34} />} />
            <Hairline />
            <ReviewRow
              label={tx('الماتش', 'Match')}
              value={post ? captionOf(post, lang) : '—'}
              sub={post?.rating ? tx(`تقييم المحلل ${post.rating.overall.toFixed(1)} من 5`, `Analyst rating ${post.rating.overall.toFixed(1)} of 5`) : undefined}
              left={post ? <Image source={posterOf(post.video)} contentFit="cover" style={{ width: 34, height: 34, borderRadius: 10 }} /> : undefined}
            />
            <Hairline />
            <ReviewRow label={tx('رسالتك', 'Your note')} value={note.trim() || tx('من غير رسالة', 'No note')} dim={!note.trim()} />
            <Hairline />
            <ReviewRow
              label={p.isPlus ? tx('بلس', 'Plus') : tx('رصيد الشهر', 'This month')}
              value={p.isPlus ? tx('تقديمات بلا حدود', 'Unlimited applications') : tx(quotaAfter === 0 ? 'ده آخر تقديم مجاني الشهر ده' : `هيفضلك ${quotaAfter} من 3 بعد التقديم ده`, quotaAfter === 0 ? 'This is your last free one this month' : `${quotaAfter} of 3 left after this one`)}
              sub={p.isMinor && guardian.name ? tx(`هنبلّغ ${guardian.name} بالتقديم`, `We will tell ${guardian.name} you applied`) : undefined}
            />
          </Well>
        ) : null}
      </Stage>

      {phase !== 'idle' ? (
        <SendMoment
          clubId={club.id}
          tint={tint}
          sent={phase === 'sent'}
          title={tx('بنبعت تقديمك', 'Sending your application')}
          sentTitle={tx('اتبعت', 'Sent')}
          body={tx(`${L(club.name)} هيشوف ملفك بعد مراجعة المحللين`, `${L(club.name)} will see your file once our analysts have reviewed it`)}
        />
      ) : null}
    </Animated.View>
  );
}

/* --------------------------------------------------------------------------------------------- */

/** The club, matte: the crest sits between the label at the top of the stage and the summary chips at the bottom. */
function ClubHero({ clubId }: { clubId: string }) {
  return (
    <ClubArt bare id={clubId} style={StyleSheet.absoluteFill}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 56 }}>
        <HeroCrest id={clubId} size={104} />
      </View>
    </ClubArt>
  );
}

/** The match he is choosing: a real frame of his own video, darkened at the top and bottom for the label and chips. */
function PosterHero({ post }: { post?: Post }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      {post ? <Image source={posterOf(post.video)} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.6)']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function MatchTile({ post, selected, best, onPress, dateText }: { post: Post; selected: boolean; best: boolean; onPress: () => void; dateText: string }) {
  const { tx, lang } = useI18n();
  const { C, isLight } = useTheme();
  return (
    <Press testID={`apply-post-${post.id}`} scale={0.98} onPress={onPress}>
      <Well selected={selected} interactive radius={20} pad={10}>
        <Row gap={12}>
          <View style={{ width: 76, height: 76, borderRadius: 14, overflow: 'hidden' }}>
            <Image source={posterOf(post.video)} contentFit="cover" style={StyleSheet.absoluteFill} />
            <Glass clear onLight radius={12} style={{ position: 'absolute', left: 6, bottom: 6, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="play.fill" size={10} color={isLight ? C.text : C.onImage} />
            </Glass>
          </View>
          <View style={{ flex: 1 }}>
            <Txt v="label" numberOfLines={2} color={selected ? C.text : C.text2}>
              {captionOf(post, lang)}
            </Txt>
            <Txt v="cap" color={C.text3} style={{ marginTop: 2 }}>
              {best ? tx(`${dateText} · أعلى تقييم ليك`, `${dateText} · your best rated`) : dateText}
            </Txt>
          </View>
          <View style={{ alignItems: 'center', minWidth: 54 }}>
            <Txt v="numM" align="center" color={selected ? C.text : C.text3}>
              {post.rating?.overall.toFixed(1)}
            </Txt>
            <Txt v="cap" align="center" color={C.text3}>
              {tx('من 5', 'of 5')}
            </Txt>
          </View>
        </Row>
      </Well>
    </Press>
  );
}

function ReviewRow({ label, value, sub, left, dim }: { label: string; value: string; sub?: string; left?: ReactNode; dim?: boolean }) {
  const { C } = useTheme();
  return (
    <Row gap={12} style={{ paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 }}>
      <View style={{ flex: 1 }}>
        <Txt v="cap" color={C.text3}>
          {label}
        </Txt>
        <Txt v="label" numberOfLines={1} color={dim ? C.text3 : C.text}>
          {value}
        </Txt>
        {sub ? (
          <Txt v="cap" color={C.text2} numberOfLines={1}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {left}
    </Row>
  );
}
