import { Image } from 'expo-image';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, Keyboard, Platform, type StyleProp, TextInput, type TextStyle, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ageFromBirthYear, GOV_BY_ID, GOVERNORATES, POSITION_BY_ID } from '@/data/geo';
import { BOOT_ONE, BOOT_PAIR, HERO, YEAR_BG } from '@/features/arrival/assets';
import { formatPhone, GlideTxt, PHONE_LEN, phoneBadPrefix, PhoneField, phoneValid } from '@/features/arrival/AuthParts';
import { Finish } from '@/features/arrival/Finish';
import { Keypad } from '@/features/arrival/Keypad';
import { PitchPicker } from '@/features/arrival/PitchPicker';
import { YearWheel } from '@/features/arrival/YearWheel';
import { useI18n } from '@/i18n';
import { markGuardianSent } from '@/logic/arrival/guardianSim';
import { isLatin, suggestUsernames } from '@/logic/arrival/username';
import { useApp } from '@/store';
import { ease, F, haptic, spring, TYPE, useTheme } from '@/theme';
import type { Division, Foot, Governorate, Guardian, PositionId } from '@/types';
import { irisPush, irisReset, Press, riseIn, Row, Segmented, springLayout, Stage, type StageChip, Txt, Well } from '@/ui';

type StepKey = 'name' | 'year' | 'guardian' | 'guardianPhone' | 'position' | 'foot' | 'region';

/** One hero height for the whole flow, so the panel edge never jumps; only the pitch needs more room. */
const HERO_H = 0.44;
const PITCH_H = 0.6;

/** 13 to 40 years old this season */
const YEARS = Array.from({ length: 28 }, (_, i) => 1986 + i);

/** The frontier group carries the Red Sea in its name: that is what the Clubs tab calls this part of the country. */
const REGIONS: { id: string; ar: string; en: string; has: Governorate['region'][] }[] = [
  { id: 'cairo', ar: 'القاهرة الكبرى', en: 'Greater Cairo', has: ['greater_cairo'] },
  { id: 'delta', ar: 'الدلتا', en: 'Delta', has: ['delta'] },
  { id: 'coast', ar: 'إسكندرية والقناة', en: 'Alexandria & Canal', has: ['alexandria', 'canal'] },
  { id: 'upper', ar: 'الصعيد', en: 'Upper Egypt', has: ['upper'] },
  { id: 'frontier', ar: 'البحر الأحمر والحدود', en: 'Red Sea & frontier', has: ['frontier'] },
];
const regionOf = (govId?: string) => (govId && GOV_BY_ID[govId] ? (REGIONS.find((r) => r.has.includes(GOV_BY_ID[govId].region))?.id ?? 'cairo') : 'cairo');

const c01 = (x: number) => {
  'worklet';
  return Math.min(1, Math.max(0, x));
};

/**
 * A value that changes in place (the age, the age group): each change lands like a counter, sliding in from
 * below when it grows and from above when it shrinks. Text only (no glass inside), so it may fade.
 */
function Tick({ k, children, style }: { k: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useSharedValue(1);
  const dir = useSharedValue(0);
  const prev = useRef(k);
  useEffect(() => {
    if (prev.current === k) return;
    dir.value = k > prev.current ? 1 : -1;
    prev.current = k;
    v.value = 0;
    v.value = withSpring(1, spring.snap);
  }, [k, v, dir]);
  const a = useAnimatedStyle(() => ({ opacity: 0.45 + c01(v.value) * 0.55, transform: [{ translateY: (1 - v.value) * 9 * dir.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** Text that comes and goes (the handle under the name): it fades on the snap spring instead of popping. */
function Appear({ on, children }: { on: boolean; children: ReactNode }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withSpring(on ? 1 : 0, spring.snap);
  }, [on, v]);
  const a = useAnimatedStyle(() => ({ opacity: c01(v.value), transform: [{ translateY: (1 - v.value) * 4 }] }));
  return <Animated.View style={a}>{children}</Animated.View>;
}

/** The boot render on a foot tile: quiet until chosen, then it brightens and lifts a little (an image, so it may fade). */
function Boot({ source, on, both, mirror }: { source: number; on: boolean; both: boolean; mirror: boolean }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withSpring(on ? 1 : 0, spring.snap);
  }, [on, v]);
  const a = useAnimatedStyle(() => ({ opacity: 0.5 + c01(v.value) * 0.5, transform: [{ translateY: -v.value * 4 }, { scale: 1 + v.value * 0.04 }] }));
  const s = both ? 104 : 124;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: both ? -6 : -18, width: s, height: s }, a]}>
      <Image source={source} contentFit="contain" style={{ width: s, height: s, transform: [{ scaleX: mirror ? -1 : 1 }] }} />
    </Animated.View>
  );
}

/**
 * Sign-up as one stage: one decision per step, the render changes with the step (Stage dissolves one into the
 * next) and the choices collect as chips over it (the last three: UX_SIMPLIFY SE2). Step 1 asks the name only;
 * boys or girls is a segmented control on the year step, where the age group is decided (SE1). Under 18 adds the
 * two guardian steps. When every step is answered the stage gives way to the night pitch (Finish): the player's
 * name, and the door in.
 */
export default function Setup() {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { tx, L, isRTL } = useI18n();
  const { C } = useTheme();
  const updateProfile = useApp((s) => s.updateProfile);
  const setGuardian = useApp((s) => s.setGuardian);
  const completeSetup = useApp((s) => s.completeSetup);
  const guardianStatus = useApp((s) => s.guardian.status);
  const myPhone = useApp((s) => s.profile.phone);

  const [key, setKey] = useState<StepKey>('name');
  const [name, setName] = useState(() => useApp.getState().profile.name);
  /** boys or girls: a segmented control on the year step, so it always holds an answer */
  const [division, setDivision] = useState<Division>(() => useApp.getState().profile.division ?? 'men');
  const [year, setYear] = useState(() => useApp.getState().profile.birthYear ?? 2010);
  const [gRel, setGRel] = useState<Guardian['relation']>(() => useApp.getState().guardian.relation);
  const [gName, setGName] = useState(() => useApp.getState().guardian.name);
  const [gPhone, setGPhone] = useState(() => useApp.getState().guardian.phone.replace(/\D/g, '').replace(/^20/, '').slice(0, PHONE_LEN));
  const [positions, setPositions] = useState<PositionId[]>(() => [...useApp.getState().profile.positions]);
  const [foot, setFoot] = useState<Foot | undefined>(() => useApp.getState().profile.foot);
  const [gov, setGov] = useState<string | undefined>(() => useApp.getState().profile.governorateId);
  const [region, setRegion] = useState(() => regionOf(useApp.getState().profile.governorateId));
  const [focus, setFocus] = useState<'name' | 'gname' | null>(null);
  /** the consent request has just gone out: the button says so for a moment before the next step */
  const [sent, setSent] = useState(false);
  /** every step is answered: the stage gives way to the pitch */
  const [done, setDone] = useState(false);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const age = ageFromBirthYear(year);
  const minor = age < 18;
  const steps: StepKey[] = minor ? ['name', 'year', 'guardian', 'guardianPhone', 'position', 'foot', 'region'] : ['name', 'year', 'position', 'foot', 'region'];
  const step = Math.max(0, steps.indexOf(key));
  const go = (d: 1 | -1) => {
    Keyboard.dismiss();
    const next = steps[step + d];
    if (next) setKey(next);
  };

  // the two text steps: lift the whole stage so the panel sits on the keyboard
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

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const first = cleanName.split(' ')[0] ?? '';
  const second = cleanName.split(' ')[1];
  const handle = cleanName.length >= 2 ? (suggestUsernames(cleanName, year)[0] ?? '') : '';
  // the last handle stays written while the line fades away (the name was cleared)
  const [shownHandle, setShownHandle] = useState(handle);
  if (handle && handle !== shownHandle) setShownHandle(handle);
  const relLabel = { father: tx('الأب', 'Father'), mother: tx('الأم', 'Mother'), guardian: tx('وصي', 'Guardian') };
  const footLabel = { right: tx('يمين', 'Right'), left: tx('شمال', 'Left'), both: tx('الاتنين', 'Both') };
  const gSame = !!myPhone && gPhone.length === PHONE_LEN && myPhone.replace(/\D/g, '').endsWith(gPhone);
  const gBad = phoneBadPrefix(gPhone);

  // what has been decided so far, collected over the hero (positions by their whole name, never an abbreviation)
  const past = (k: StepKey) => steps.includes(k) && (done || steps.indexOf(k) < step);
  const chips: StageChip[] = [];
  if (past('name') && first) chips.push({ title: tx('الاسم', 'Name'), value: first });
  if (past('year')) chips.push({ title: tx('مواليد', 'Born'), value: String(year) });
  if (past('position') && positions.length) chips.push({ title: tx('المركز', 'Position'), value: L(POSITION_BY_ID[positions[0]].name) });
  if (past('foot') && foot) chips.push({ title: tx('الرجل', 'Foot'), value: footLabel[foot] });
  if (past('region') && gov) chips.push({ title: tx('من', 'From'), value: L(GOV_BY_ID[gov].name) });

  const togglePosition = (id: PositionId) => {
    if (positions.includes(id)) return setPositions(positions.filter((p) => p !== id));
    if (positions.length < 2) return setPositions([...positions, id]);
    // a third choice takes the place of the second: the two slots in the panel show it, nothing drops over the pitch
    haptic.warning();
    setPositions([positions[0], id]);
  };

  const saveProfile = () =>
    updateProfile({ name: cleanName, nameEn: isLatin(cleanName) ? cleanName : undefined, username: handle, birthYear: year, positions, foot, division, governorateId: gov });

  /** The consent request goes out here. The button itself confirms it ("sent") for a moment, then the flow moves on. */
  const sendConsent = () => {
    if (sent) return;
    const phone = formatPhone(gPhone);
    const g = useApp.getState().guardian;
    saveProfile();
    setGuardian({ name: gName.trim(), relation: gRel, phone });
    if (g.status !== 'approved' || g.phone !== phone) markGuardianSent();
    haptic.success();
    setSent(true);
    setTimeout(() => {
      if (!alive.current) return;
      setSent(false);
      setKey('position');
    }, 700);
  };

  const finish = (e: GestureResponderEvent) => {
    saveProfile();
    if (minor) setGuardian({ name: gName.trim(), relation: gRel, phone: formatPhone(gPhone) });
    else setGuardian({ status: 'none' });
    completeSetup();
    haptic.success();
    irisReset('/(tabs)', e);
  };

  /** leaving early keeps what has been answered so far, and nothing that is still a default */
  const leave = (e: GestureResponderEvent) => {
    Keyboard.dismiss();
    updateProfile({ name: cleanName, nameEn: isLatin(cleanName) ? cleanName : undefined, username: handle, division, positions, foot, governorateId: gov, ...(step > 1 ? { birthYear: year } : null) });
    irisReset('/(tabs)', e);
  };

  const input: TextStyle[] = [
    { height: 56, paddingVertical: 0, fontFamily: TYPE.label.fontFamily, fontSize: TYPE.label.fontSize, color: C.text, textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : {},
  ];
  const heroH = Math.round(H * (key === 'position' ? PITCH_H : HERO_H));

  let title = '';
  let subtitle: string | undefined;
  let hero: number | undefined;
  let heroObject: number | undefined;
  let heroKey: string = key;
  let tone: 'light' | 'dark' = 'light';
  let heroNode: React.ReactNode;
  let showChips = true;
  let scroll = false;
  let cta: { label: string; onPress: (e: GestureResponderEvent) => void; disabled: boolean; testID: string; icon?: string } = { label: tx('كمّل', 'Continue'), onPress: () => go(1), disabled: false, testID: 'setup-next' };
  let body: React.ReactNode = null;

  if (key === 'name') {
    title = tx('اسمك إيه؟', "What's your name?");
    subtitle = tx('الاسم اللي هيظهر للأندية والمحللين', 'The name clubs and analysts will see');
    hero = HERO.name;
    heroObject = 0.8; // the athlete stands at the foot of the hero, his head clear of the island and the label
    cta = { ...cta, disabled: cleanName.length < 3 };
    body = (
      <View>
        <Well selected={focus === 'name'} radius={20} pad={0} style={{ height: 58, paddingHorizontal: 16, justifyContent: 'center' }}>
          <TextInput
            testID="setup-name"
            value={name}
            onChangeText={setName}
            onFocus={() => setFocus('name')}
            onBlur={() => setFocus(null)}
            placeholder={tx('اسمك الأول واسم العيلة', 'First and family name')}
            placeholderTextColor={C.text4}
            selectionColor={C.lime}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            maxLength={36}
            allowFontScaling={false}
            style={input}
          />
        </Well>
        <Row justify="center" style={{ height: 30 }}>
          <Appear on={!!handle}>
            <Row gap={6} justify="center">
              <Txt v="cap" color={C.text3}>
                {tx('اسمك في حرّيف', 'Your handle')}
              </Txt>
              <Txt v="cap" color={C.text2} style={{ writingDirection: 'ltr' }}>
                @{shownHandle}
              </Txt>
            </Row>
          </Appear>
        </Row>
      </View>
    );
  } else if (key === 'year') {
    title = tx('اتولدت سنة كام؟', 'Your birth year?');
    subtitle = tx('عشان نعرف فئتك السنية', 'So we know your age group');
    tone = 'dark';
    // the age stands under the floodlights, in the dark band the render keeps for a number
    const imgH = W / YEAR_BG.aspect;
    // the night picture is the same in both looks: black behind it, its words in the on-image colours
    heroNode = (
      <View style={{ width: W, height: heroH, backgroundColor: '#000000' }}>
        <Image source={YEAR_BG.image} contentFit="fill" style={{ position: 'absolute', left: 0, top: 148 - YEAR_BG.lights * imgH, width: W, height: imgH }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 66, alignItems: 'center' }}>
          <Row gap={8} align="baseline">
            <Tick k={age}>
              <Txt v="numXL" color={C.onImage}>{age}</Txt>
            </Tick>
            <Txt v="label" color={C.onImage2}>
              {tx('سنة', 'years old')}
            </Txt>
          </Row>
        </View>
      </View>
    );
    body = (
      <View>
        <Segmented<Division>
          options={[
            { id: 'men', label: tx('ولاد', 'Boys') },
            { id: 'women', label: tx('بنات', 'Girls') },
          ]}
          value={division}
          onChange={(d) => {
            haptic.tap();
            setDivision(d);
          }}
          style={{ marginBottom: 10 }}
        />
        <YearWheel years={YEARS} value={year} onChange={setYear} height={116} />
        <Tick k={Math.min(age, 21)} style={{ marginTop: 12 }}>
          <Txt v="label" align="center">
            {division === 'women' ? (age < 21 ? tx(`ناشئات تحت ${age + 1}`, `Girls under-${age + 1}`) : tx('سيدات', 'Women')) : age < 21 ? tx(`ناشئين تحت ${age + 1}`, `Under-${age + 1} age group`) : tx('فريق أول', 'Senior')}
          </Txt>
        </Tick>
        <Tick k={minor ? 0 : 1}>
          <Txt v="sub" align="center" color={C.text3}>
            {minor ? tx('أقل من 18: هنحتاج موافقة ولي أمرك', "Under 18: we'll need your guardian's consent") : tx('18 أو أكتر: تكمّل على طول', '18 or over: you go straight on')}
          </Txt>
        </Tick>
      </View>
    );
  } else if (key === 'guardian') {
    title = tx('مين ولي أمرك؟', "Who's your guardian?");
    subtitle = tx('عشان سنّك أقل من 18، لازم يوافق الأول', "You're under 18, so they approve first");
    hero = HERO.guardian;
    heroObject = 0.66;
    cta = { ...cta, disabled: gName.trim().length < 3 };
    body = (
      <View>
        <Row gap={8}>
          {(['father', 'mother', 'guardian'] as const).map((r) => (
            <Press key={r} testID={`setup-rel-${r}`} scale={0.97} style={{ flex: 1 }} onPress={() => setGRel(r)}>
              <Well selected={gRel === r} interactive radius={20} pad={0} style={{ height: 62, alignItems: 'center', justifyContent: 'center' }}>
                <GlideTxt on={gRel === r} v="label" align="center">
                  {relLabel[r]}
                </GlideTxt>
              </Well>
            </Press>
          ))}
        </Row>
        <Well selected={focus === 'gname'} radius={20} pad={0} style={{ height: 58, paddingHorizontal: 16, justifyContent: 'center', marginTop: 10 }}>
          <TextInput
            testID="setup-gname"
            value={gName}
            onChangeText={setGName}
            onFocus={() => setFocus('gname')}
            onBlur={() => setFocus(null)}
            placeholder={gRel === 'father' && second ? tx(`اسمه بالكامل، مثلاً: ${second} …`, `Full name, e.g. ${second} …`) : tx('الاسم بالكامل', 'Full name')}
            placeholderTextColor={C.text4}
            selectionColor={C.lime}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            maxLength={36}
            allowFontScaling={false}
            style={input}
          />
        </Well>
      </View>
    );
  } else if (key === 'guardianPhone') {
    title = tx('موبايل ولي أمرك', "Your guardian's mobile");
    subtitle = tx('هنبعتله رسالة على واتساب يوافق منها', "We'll message them on WhatsApp to approve");
    hero = HERO.guardianPhone;
    heroObject = 0.66;
    cta = sent
      ? { label: tx('اتبعت', 'Sent'), icon: 'checkmark', onPress: () => {}, disabled: false, testID: 'setup-next' }
      : { label: tx('ابعت طلب الموافقة', 'Send the consent request'), onPress: sendConsent, disabled: !phoneValid(gPhone) || gSame, testID: 'setup-next' };
    body = (
      <View>
        <PhoneField digits={gPhone} bad={gBad || gSame} size={25} height={60} onDelete={() => setGPhone(gPhone.slice(0, -1))} onClear={() => setGPhone('')} />
        {/* the law, small, under the field; a problem with the number takes its place */}
        <Txt v="cap" align="center" color={gSame || gBad ? C.alert : C.text3} style={{ marginTop: 7, minHeight: 34, paddingHorizontal: 4 }}>
          {gSame
            ? tx('ده رقمك انت، محتاجين رقم ولي أمرك', "That's your own number, we need your guardian's")
            : gBad
              ? tx('الرقم لازم يبدأ بـ 10 أو 11 أو 12 أو 15', 'The number must start with 10, 11, 12 or 15')
              : tx('قانون حماية البيانات المصري بيشترط موافقة ولي الأمر لأي لاعب أقل من 18. رقمه مش هيظهر لأي نادي.', "Egypt's data-protection law requires a guardian's consent under 18. No club ever sees this number.")}
        </Txt>
        <Keypad
          wide
          keyHeight={50}
          gap={6}
          style={{ marginTop: 8 }}
          disabled={sent}
          onKey={(k) => {
            if (!gPhone.length && k === '0') return;
            if (gPhone.length < PHONE_LEN) setGPhone(gPhone + k);
          }}
          onDelete={() => setGPhone(gPhone.slice(0, -1))}
        />
      </View>
    );
  } else if (key === 'position') {
    title = tx('بتلعب فين؟', 'Where do you play?');
    subtitle = tx('دوس على مكانك في الملعب، لحد مركزين', 'Tap your spot on the pitch, up to two');
    tone = 'dark';
    showChips = false; // nothing but the players' spots on the pitch
    heroNode = <PitchPicker width={W} height={heroH} safeTop={insets.top + 24} selected={positions} onToggle={togglePosition} />;
    cta = { ...cta, disabled: !positions.length };
    body = (
      <Row gap={8}>
        {[0, 1].map((i) => {
          const id = positions[i];
          return (
            <Press key={i} testID={`setup-slot-${i}`} disabled={!id} scale={0.97} style={{ flex: 1 }} onPress={() => id && togglePosition(id)}>
              {/* interactive stays constant: changing it re-applies the glass without animation, which would cut the selection's glide */}
              <Well selected={!!id} interactive radius={20} pad={12} style={{ height: 74, justifyContent: 'center' }}>
                <Txt v="cap" color={C.text3}>
                  {i === 0 ? tx('مركزك الأساسي', 'Main position') : tx('مركز تاني، لو فيه', 'Second, if any')}
                </Txt>
                <GlideTxt on={!!id} offColor={C.text4} v="label" numberOfLines={1}>
                  {id ? L(POSITION_BY_ID[id].name) : '—'}
                </GlideTxt>
              </Well>
            </Press>
          );
        })}
      </Row>
    );
  } else if (key === 'foot') {
    title = tx('رجلك القوية؟', 'Your strong foot?');
    subtitle = tx('اللي بتشوط بيها أكتر', 'The one you shoot with most');
    const picture = foot === 'left' ? HERO.footLeft : foot === 'right' ? HERO.footRight : HERO.footBoth;
    heroKey = foot === 'left' || foot === 'right' ? `foot-${foot}` : 'foot';
    // the square render sits on the foot of the hero, so the boots and their light stay clear of the chips
    heroNode = <Image source={picture} contentFit="cover" style={{ position: 'absolute', left: 0, top: Math.min(0, heroH - W), width: W, height: W }} />;
    cta = { ...cta, disabled: !foot };
    body = (
      <View>
        {/* left stays on the left and right on the right, in both languages */}
        <View style={{ flexDirection: 'row', direction: 'ltr', gap: 8 }}>
          {(['left', 'both', 'right'] as const).map((f) => (
            <Press key={f} testID={`setup-foot-${f}`} scale={0.97} style={{ flex: 1 }} onPress={() => setFoot(f)}>
              <Well selected={foot === f} interactive radius={22} pad={0} style={{ height: 112, alignItems: 'center' }}>
                {/* a small render of the boot itself: one boot, mirrored for the left foot, or the pair */}
                <Boot source={f === 'both' ? BOOT_PAIR : BOOT_ONE} on={foot === f} both={f === 'both'} mirror={f === 'left'} />
                <GlideTxt on={foot === f} box={{ position: 'absolute', left: 0, right: 0, bottom: 12 }} v="label" align="center">
                  {footLabel[f]}
                </GlideTxt>
              </Well>
            </Press>
          ))}
        </View>
        <Txt v="cap" align="center" color={C.text3} style={{ marginTop: 12 }}>
          {tx('بعد أول ماتش، الـ AI هيقيس لمساتك بكل رجل', 'After your first match, the AI measures your touches with each foot')}
        </Txt>
      </View>
    );
  } else {
    title = tx('ساكن فين؟', 'Where do you live?');
    subtitle = tx('عشان نوريك الاختبارات القريبة منك', 'So we show you trials near you');
    hero = HERO.region;
    tone = 'dark';
    scroll = true;
    cta = { ...cta, disabled: !gov, onPress: () => setDone(true) };
    const has = REGIONS.find((r) => r.id === region)?.has ?? [];
    body = (
      <View>
        {/* the part of the country, then its governorates: both are wells, both light up the same way */}
        <Row gap={6} wrap justify="center">
          {REGIONS.map((r) => (
            <Press key={r.id} testID={`setup-region-${r.id}`} scale={0.96} hitSlop={4} onPress={() => setRegion(r.id)}>
              <Well selected={region === r.id} interactive radius={18} pad={0} style={{ height: 36, paddingHorizontal: 14, justifyContent: 'center' }}>
                <GlideTxt on={region === r.id} v="sub" align="center" style={{ fontFamily: F.medium }}>
                  {tx(r.ar, r.en)}
                </GlideTxt>
              </Well>
            </Press>
          ))}
        </Row>
        {/* a new part of the country: its governorates rise in one after another (transform only, they are glass) */}
        <Row gap={6} wrap style={{ marginTop: 8 }}>
          {GOVERNORATES.filter((g) => has.includes(g.region)).map((g, i) => (
            <Animated.View key={g.id} entering={riseIn(i)} layout={springLayout} style={{ width: '32%' }}>
              <Press testID={`setup-gov-${g.id}`} scale={0.97} onPress={() => setGov(g.id)}>
                <Well selected={gov === g.id} interactive radius={15} pad={0} style={{ height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                  <GlideTxt on={gov === g.id} v="sub" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ fontFamily: F.medium }}>
                    {L(g.name)}
                  </GlideTxt>
                </Well>
              </Press>
            </Animated.View>
          ))}
        </Row>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Animated.View style={[{ flex: 1, backgroundColor: C.bg }, lift]}>
        <Stage
          step={step}
          count={steps.length}
          title={title}
          subtitle={subtitle}
          hero={hero}
          heroObject={heroObject}
          heroNode={heroNode}
          heroKey={heroKey}
          heroTone={tone}
          heroHeight={key === 'position' ? PITCH_H : HERO_H}
          topLabel={tx('لاعب جديد', 'New player')}
          chips={showChips ? chips.slice(-3) : undefined}
          onBack={step > 0 ? () => go(-1) : undefined}
          onClose={leave}
          cta={cta}
          scroll={scroll}>
          {body}
        </Stage>
      </Animated.View>
      {done ? (
        <Finish
          name={cleanName}
          handle={handle}
          chips={[
            { title: tx('مواليد', 'Born'), value: String(year) },
            { title: tx('المركز', 'Position'), value: positions.length ? L(POSITION_BY_ID[positions[0]].name) : '' },
            { title: tx('الرجل', 'Foot'), value: foot ? footLabel[foot] : '' },
            { title: tx('من', 'From'), value: gov ? L(GOV_BY_ID[gov].name) : '' },
          ]}
          guardian={minor ? (guardianStatus === 'approved' ? 'approved' : 'waiting') : undefined}
          onBack={() => setDone(false)}
          onEnter={finish}
          onGuardian={(e) => irisPush('/guardian', e)}
        />
      ) : null}
    </View>
  );
}
