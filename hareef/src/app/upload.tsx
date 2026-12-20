import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer } from 'expo-video';
import { type Href } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { posterSource, videoSource } from '@/data/media';
import { GROUPS, SKILL_BY_ID, SKILLS } from '@/data/skills';
import { ClipStage } from '@/features/video/ClipStage';
import { GroupTabs } from '@/features/video/GroupTabs';
import { clock } from '@/features/video/playhead';
import { RENDER } from '@/features/video/renders';
import { Lit, useSpringTo } from '@/features/video/Smooth';
import { useI18n } from '@/i18n';
import { compressedSize, DEMO_CLIPS, fmtMb } from '@/logic/video/demoClips';
import { cancelUpload, startUpload } from '@/logic/video/pipeline';
import { type UploadSource, useUpload } from '@/logic/video/uploadStore';
import { newId, useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { F, haptic, spring, useTheme } from '@/theme';
import type { L10n, SkillGroup, SkillId } from '@/types';
import { Glass, Hairline, HScroll, Icon, irisBack, irisPush, Press, Ring, riseIn, Row, springLayout, Stage, type StageChip, toast, Txt, Well } from '@/ui';

interface Picked {
  video: string;
  /** what the clip is called, in both languages (it becomes the post's caption) */
  name: L10n;
  durationSec: number;
  sizeMb: number;
  source: UploadSource;
}

type FormatId = 'eleven' | 'five' | 'training' | 'skills';
const FORMATS: { id: FormatId; kind: 'match' | 'training'; name: L10n; hero: number; mini: number; size: number }[] = [
  { id: 'eleven', kind: 'match', name: { ar: 'ماتش 11', en: '11-a-side' }, hero: RENDER.kindMatch, mini: RENDER.kindMatchMini, size: 0.7 },
  { id: 'five', kind: 'match', name: { ar: 'خماسي', en: '5-a-side' }, hero: RENDER.kindFive, mini: RENDER.kindFiveMini, size: 0.76 },
  { id: 'training', kind: 'training', name: { ar: 'تمرين', en: 'Training' }, hero: RENDER.kindTraining, mini: RENDER.kindTrainingMini, size: 0.7 },
  { id: 'skills', kind: 'training', name: { ar: 'مهارات', en: 'Skills' }, hero: RENDER.kindSkills, mini: RENDER.kindSkillsMini, size: 0.7 },
];
const FORMAT_BY_ID = Object.fromEntries(FORMATS.map((f) => [f.id, f])) as Record<FormatId, (typeof FORMATS)[number]>;

const HERO = 0.42;

/** Upload a match: one Stage, one decision per step, then the ring fills and opens onto "tag yourself". */
export default function Upload() {
  const { tx, L } = useI18n();
  const { C } = useTheme();
  const { width, height } = useWindowDimensions();
  const p = usePlayer();
  const addPost = useApp((s) => s.addPost);
  const phase = useUpload((s) => s.phase);
  const progress = useUpload((s) => s.progress);
  const compressedMb = useUpload((s) => s.compressedMb);

  const [step, setStep] = useState(0);
  const [clip, setClip] = useState<Picked | null>(null);
  const [format, setFormat] = useState<FormatId>('five');
  const [group, setGroup] = useState<SkillGroup>(p.line === 'gk' ? 'goalkeeper' : p.line === 'def' ? 'defense' : 'offense');
  const [focus, setFocus] = useState<SkillId[]>([]);
  const [postId, setPostId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'gallery' | 'camera' | null>(null);
  const ringRef = useRef<ComponentRef<typeof View>>(null);

  const fmt = FORMAT_BY_ID[format];
  const rated = fmt.kind === 'match';
  const publishing = step === 4;

  // the pipeline stays quiet while this flow is on screen: it narrates progress itself
  useEffect(() => () => useUpload.getState().set({ watching: false }), []);

  // the ring is full: it becomes the iris and opens onto the next screen
  useEffect(() => {
    if (!publishing || phase !== 'ready' || !postId) return;
    const next = (rated ? `/tagging/${postId}` : `/video/${postId}`) as Href;
    const t = setTimeout(() => {
      const go = (x?: number, y?: number) => {
        irisPush(next, x != null && y != null ? { x, y } : undefined, { replace: true });
        setTimeout(() => useUpload.getState().reset(), 700);
      };
      if (ringRef.current) ringRef.current.measureInWindow((x, y, w, h) => go(x + w / 2, y + h / 2));
      else go();
    }, 900);
    return () => clearTimeout(t);
  }, [publishing, phase, postId, rated]);

  /* gates: who may upload */
  if (!p.basicComplete || !p.guardianOk) {
    const needProfile = !p.basicComplete;
    return (
      <Stage
        title={needProfile ? tx('كمّل بروفايلك الأول', 'Finish your profile first') : tx('محتاجين موافقة ولي أمرك', 'Your guardian has to approve')}
        subtitle={needProfile ? tx('المحللين محتاجين سنّك ومركزك ورجلك القوية عشان يقيّموك صح.', 'Analysts need your age, position and strong foot to rate you fairly.') : tx('سنّك أقل من 18، فولي أمرك لازم يوافق قبل ما ترفع. ده علشان أمانك.', 'You are under 18, so your guardian approves before you upload. It keeps you safe.')}
        hero={needProfile ? RENDER.gateProfile : RENDER.gateGuardian}
        heroObject={0.7}
        topLabel={tx('ماتش جديد', 'New match')}
        onClose={(e?: GestureResponderEvent) => irisBack('/', e)}
        cta={{ label: needProfile ? tx('كمّل البروفايل', 'Complete profile') : tx('تابع الموافقة', 'Check approval'), onPress: (e) => irisPush(needProfile ? '/setup' : '/guardian', e, { replace: true }), testID: 'upload-gate' }}
      />
    );
  }

  /* choose the video */
  const pickDemo = (key: (typeof DEMO_CLIPS)[number]['key']) => {
    const c = DEMO_CLIPS.find((x) => x.key === key)!;
    setClip({ video: c.key, name: c.label, durationSec: c.durationSec, sizeMb: c.sizeMb, source: 'demo' });
    setFormat(c.key === 'training_drill' ? 'training' : c.key === 'feet_dribble' ? 'skills' : 'five');
  };
  const pickFile = async (from: 'gallery' | 'camera') => {
    if (busy) return;
    setBusy(from);
    try {
      if (from === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          toast({ tone: 'alert', title: tx('محتاجين الكاميرا', 'Camera access needed'), message: tx('اسمح لحرّيف بالكاميرا من الإعدادات.', 'Allow Hareef to use the camera in Settings.') });
          return;
        }
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['videos'], videoMaxDuration: 600, quality: 1 };
      const r = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      const a = r.canceled ? undefined : r.assets?.[0];
      if (!a) return;
      const sec = a.duration ? a.duration / 1000 : 0;
      if (sec > 605) {
        toast({ tone: 'alert', title: tx('الفيديو أطول من 10 دقايق', 'Longer than 10 minutes'), message: tx('قصّه لأحسن 3 لـ 5 دقايق وجرّب تاني.', 'Trim it to your best 3 to 5 minutes and try again.') });
        return;
      }
      setClip({ video: a.uri, name: from === 'camera' ? { ar: 'تصوير دلوقتي', en: 'Just filmed' } : { ar: 'من الموبايل', en: 'From your phone' }, durationSec: sec, sizeMb: a.fileSize ? a.fileSize / 1048576 : Math.max(4, sec * 1.6), source: from });
      haptic.light();
    } catch {
      toast({ tone: 'alert', message: from === 'camera' ? tx('الكاميرا مش متاحة دلوقتي. اختار من الموبايل.', 'The camera is not available. Pick from your phone.') : tx('مقدرناش نفتح الفيديو. جرّب فيديو تاني.', 'We could not open that video. Try another one.') });
    } finally {
      setBusy(null);
    }
  };

  /* two skills at most: a third tap replaces the oldest pick */
  const toggleSkill = (id: SkillId) => setFocus((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id].slice(-2)));

  const publish = () => {
    if (!clip) return;
    const id = `post-${newId()}`;
    addPost({
      id, video: clip.video, createdAt: new Date().toISOString(), kind: fmt.kind, skillsShown: focus,
      caption: `${fmt.name.ar} · ${clip.name.ar}`, captionEn: `${fmt.name.en} · ${clip.name.en}`, status: 'uploading', tagged: false, views: 0, likes: 0, sizeMb: clip.sizeMb,
    });
    useUpload.getState().set({ watching: true });
    startUpload({ postId: id, source: clip.source, kind: fmt.kind, sizeMb: clip.sizeMb });
    setPostId(id);
    setStep(4);
  };

  const close = (e?: GestureResponderEvent) => {
    if (publishing && phase !== 'ready') {
      cancelUpload();
      toast({ tone: 'plain', icon: 'xmark.circle.fill', message: tx('الرفع اتلغى', 'Upload cancelled') });
    }
    irisBack('/', e);
  };

  /* what each step says */
  const chips: StageChip[] = [];
  if (clip) chips.push({ title: tx('الفيديو', 'Video'), value: clock(clip.durationSec) });
  if (step >= 2) chips.push({ title: tx('النوع', 'Kind'), value: L(fmt.name) });
  if (step >= 3 && focus.length) chips.push({ title: tx('تركيز', 'Focus'), value: focus.map((id) => L(SKILL_BY_ID[id].name)).join(' · ') });

  const pct = Math.round(progress * 100);
  const phaseSub =
    phase === 'compressing' ? tx(`بنصغّره على موبايلك · ${fmtMb(compressedMb ?? 0)} م.ب`, `Shrinking it on your phone · ${fmtMb(compressedMb ?? 0)} MB`)
    : phase === 'uploading' ? tx('لو النت قطع هنكمّل من نفس النقطة', 'Lose signal? We resume where it stopped')
    : phase === 'processing' ? tx('بنتأكد إنه ماتش حقيقي وواضح', 'Checking it is a real, clear match')
    : rated ? tx('الخطوة الجاية: علّم نفسك', 'Next: tag yourself') : tx('اتنشر في بروفايلك', 'Published on your profile');

  const copy = [
    { title: tx('اختار الفيديو', 'Choose the video'), sub: tx('3 لـ 5 دقايق من ماتش حقيقي وانت باين فيه', 'A real match, 3 to 5 minutes, you in frame') },
    { title: tx('نوع اللعب', 'Kind of footage'), sub: tx('الماتشات بتتقيّم، والتمرين بيظهر في بروفايلك', 'Matches are rated, training is not') },
    { title: rated ? tx('المحلل يركّز على إيه؟', 'Analyst focus') : tx('إيه اللي باين في الفيديو؟', 'What does this clip show?'), sub: tx('اختار مهارتين باينين في الفيديو ده', 'Pick two skills this video shows') },
    { title: tx('راجع وانشر', 'Review and publish'), sub: rated ? tx('بعد النشر هتعلّم نفسك بدوسة واحدة', 'After publishing you tag yourself with one tap') : tx('فيديو التمرين بيظهر في بروفايلك ومش بيتقيّم', 'Training clips show on your profile and are not rated') },
    { title: phase === 'ready' ? tx('وصل', 'It is in') : tx('بنرفع ماتشك', 'Uploading your match'), sub: phaseSub },
  ][step];

  const onClip = step >= 3 && !!clip;
  const heroImage = step === 0 ? RENDER.phoneTripod : step === 1 ? fmt.hero : RENDER.focus;
  const heroSize = step === 1 ? fmt.size : 0.7;
  const groups = GROUPS.filter((g) => (p.line === 'gk' ? g.id !== 'offense' : g.id !== 'goalkeeper'));

  return (
    <Stage
      step={step}
      count={4}
      title={copy.title}
      subtitle={copy.sub}
      heroHeight={HERO}
      heroTone={onClip ? 'dark' : 'light'}
      hero={heroImage}
      heroObject={heroSize}
      heroNode={onClip && clip ? <HeroClip key={clip.video} video={clip.video} width={width} height={Math.round(height * HERO)} /> : undefined}
      heroKey={onClip ? 'clip' : step === 1 ? `kind-${format}` : `step-${step}`}
      topLabel={tx('ماتش جديد', 'New match')}
      chips={chips}
      onBack={step > 0 && !publishing ? () => setStep((s) => s - 1) : undefined}
      onClose={close}
      action={step === 2 ? <PickCount n={focus.length} /> : undefined}
      cta={
        publishing
          ? undefined
          : step === 3
            ? { label: rated ? tx('انشر الماتش', 'Publish the match') : tx('انشر الفيديو', 'Publish the clip'), icon: 'arrow.up', onPress: publish, testID: 'upload-publish' }
            : { label: tx('كمّل', 'Continue'), onPress: () => setStep((s) => s + 1), disabled: (step === 0 && !clip) || (step === 2 && !focus.length), testID: 'upload-next' }
      }>
      {step === 0 ? (
        <View style={{ flex: 1 }}>
          <Row gap={10}>
            <SourceTile testID="upload-gallery" icon="photo.on.rectangle" title={tx('من الموبايل', 'From your phone')} sub={clip?.source === 'gallery' ? clock(clip.durationSec) : tx('لحد 10 دقايق', 'Up to 10 minutes')} selected={clip?.source === 'gallery'} onPress={() => pickFile('gallery')} />
            <SourceTile testID="upload-camera" icon="camera" title={tx('صوّر دلوقتي', 'Film now')} sub={clip?.source === 'camera' ? clock(clip.durationSec) : tx('بالعرض ومن مكان عالي', 'Landscape, high up')} selected={clip?.source === 'camera'} onPress={() => pickFile('camera')} />
          </Row>
          <Txt v="cap" color={C.text3} style={{ marginTop: 16, marginBottom: 8, paddingHorizontal: 4 }}>
            {tx('أو جرّب بماتش جاهز', 'Or try with a sample clip')}
          </Txt>
          <HScroll testID="upload-demos" gap={8} pad={18} style={{ marginHorizontal: -18 }}>
            {DEMO_CLIPS.map((c) => (
              <DemoTile key={c.key} testID={`upload-demo-${c.key}`} clipKey={c.key} label={L(c.label)} durationSec={c.durationSec} selected={clip?.video === c.key} onPress={() => pickDemo(c.key)} />
            ))}
          </HScroll>
        </View>
      ) : null}

      {step === 1 ? (
        <Row gap={10} wrap>
          {FORMATS.map((f) => (
            <KindTile key={f.id} testID={`upload-kind-${f.id}`} name={L(f.name)} mini={f.mini} note={f.kind === 'match' ? tx('بيتقيّم', 'Gets rated') : tx('للبروفايل', 'For your profile')} selected={format === f.id} onPress={() => setFormat(f.id)} />
          ))}
        </Row>
      ) : null}

      {step === 2 ? (
        <View style={{ flex: 1 }}>
          <GroupTabs options={groups.map((g) => ({ id: g.id, label: L(g.name) }))} value={group} onChange={setGroup} />
          <Row gap={7} wrap justify="center" style={{ marginTop: 14 }}>
            {/* a new group: its skills rise in one after another, and the rest of the row springs to its new place */}
            {SKILLS.filter((s) => s.group === group).map((s, i) => (
              <Animated.View key={s.id} entering={riseIn(i)} layout={springLayout}>
                <SkillChip testID={`upload-skill-${s.id}`} label={L(s.name)} selected={focus.includes(s.id)} onPress={() => toggleSkill(s.id)} />
              </Animated.View>
            ))}
          </Row>
        </View>
      ) : null}

      {step === 3 && clip ? (
        <View style={{ flex: 1 }}>
          <Well pad={0} radius={22}>
            <ReviewRow testID="upload-edit-video" label={tx('الفيديو', 'Video')} value={`${L(clip.name)} · ${clock(clip.durationSec)}`} onPress={() => setStep(0)} />
            <Hairline style={{ marginHorizontal: 14 }} />
            <ReviewRow testID="upload-edit-kind" label={tx('نوع اللعب', 'Kind')} value={`${L(fmt.name)} · ${rated ? tx('بيتقيّم', 'gets rated') : tx('للبروفايل', 'profile only')}`} onPress={() => setStep(1)} />
            <Hairline style={{ marginHorizontal: 14 }} />
            <ReviewRow testID="upload-edit-focus" label={rated ? tx('تركيز المحلل', 'Analyst focus') : tx('المهارات', 'Skills')} value={focus.map((id) => L(SKILL_BY_ID[id].name)).join(tx('، ', ', '))} onPress={() => setStep(2)} />
          </Well>
          <Row gap={8} justify="center" style={{ marginTop: 14, paddingHorizontal: 8 }}>
            <Icon name="arrow.down" size={13} color={C.text3} />
            <Txt v="cap" color={C.text3} align="center">
              {tx(`بنضغطه على موبايلك قبل الرفع: ${fmtMb(clip.sizeMb)} ← ${fmtMb(compressedSize(clip.sizeMb))} م.ب`, `Compressed on your phone first: ${fmtMb(clip.sizeMb)} → ${fmtMb(compressedSize(clip.sizeMb))} MB`)}
            </Txt>
          </Row>
        </View>
      ) : null}

      {publishing ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <View ref={ringRef} collapsable={false}>
            <Ring size={172} stroke={5} value={phase === 'ready' ? 100 : pct} max={100}>
              <RingCentre pct={pct} done={phase === 'ready'} />
            </Ring>
          </View>
          <Row gap={18} justify="center">
            {([
              ['compressing', tx('ضغط', 'Compress')],
              ['uploading', tx('رفع', 'Upload')],
              ['processing', tx('تجهيز', 'Prepare')],
            ] as const).map(([id, label], i) => {
              const at = ['compressing', 'uploading', 'processing', 'ready'].indexOf(phase);
              return <PhaseStep key={id} label={label} state={at > i ? 2 : at === i ? 1 : 0} />;
            })}
          </Row>
        </View>
      ) : null}
    </Stage>
  );
}

/** The player's own clip as the hero of "review" and of the upload itself (Stage dissolves it in over the last object). */
function HeroClip({ video, width, height }: { video: string; width: number; height: number }) {
  const player = useVideoPlayer(videoSource(video), (pl) => {
    pl.loop = true;
    pl.muted = true;
    pl.play();
  });
  const zoom = useSharedValue(1);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <ClipStage video={video} player={player} width={width} height={height} zoom={zoom} ambient={false} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.18)' }]} />
    </View>
  );
}

/** "1/2": brightens once there is a pick. */
function PickCount({ n }: { n: number }) {
  const v = useSpringTo(n ? 1 : 0);
  return (
    <Lit v={v} from={0.43}>
      <Txt v="numS" style={{ fontSize: 17 }}>{`${n}/2`}</Txt>
    </Lit>
  );
}

/** One stage of the upload under the ring: its dot and word light up as the pipeline reaches it (0 next, 1 now, 2 done). */
function PhaseStep({ label, state }: { label: string; state: 0 | 1 | 2 }) {
  const { C } = useTheme();
  const v = useSpringTo(state, spring.flow);
  const dot = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(v.value, [0, 1, 2], [C.text4, C.text, C.lime]),
    transform: [{ scale: 1 + 0.35 * Math.max(0, 1 - Math.abs(v.value - 1)) }],
  }));
  const word = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 1, 2], [0.28, 1, 0.65], 'clamp') }));
  return (
    <Row gap={6}>
      <Animated.View style={[{ width: 6, height: 6, borderRadius: 3 }, dot]} />
      <Animated.View style={word}>
        <Txt v="cap">{label}</Txt>
      </Animated.View>
    </Row>
  );
}

/** A ready-made clip: a tappable glass tile; chosen = the glow rises in it, the lime tick springs in, the name brightens. */
function DemoTile({ clipKey, label, durationSec, selected, onPress, testID }: { clipKey: string; label: string; durationSec: number; selected: boolean; onPress: () => void; testID: string }) {
  const { C } = useTheme();
  const v = useSpringTo(selected ? 1 : 0);
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, v.value) }] }));
  return (
    <Press testID={testID} scale={0.96} onPress={onPress}>
      <Well selected={selected} interactive pad={5} radius={19} style={{ width: 138 }}>
        <View style={styles.poster}>
          <Image source={posterSource(clipKey)} contentFit="cover" style={StyleSheet.absoluteFill} />
          {/* text on the picture sits on a glass plate */}
          <Glass onImage radius={8} style={styles.time}>
            <Txt v="numS" color={C.onImage} style={{ fontFamily: F.regular, fontSize: 11, lineHeight: 15 }}>
              {clock(durationSec)}
            </Txt>
          </Glass>
          <Animated.View pointerEvents="none" style={[styles.tick, tick]}>
            <Glass tint={C.lime} radius={10} style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="checkmark" size={12} color={C.limeInk} weight="bold" />
            </Glass>
          </Animated.View>
        </View>
        <Lit v={v} from={0.65}>
          <Txt v="cap" align="center" numberOfLines={1} style={{ paddingHorizontal: 4, paddingTop: 6, paddingBottom: 4 }}>
            {label}
          </Txt>
        </Lit>
      </Well>
    </Press>
  );
}

/** Kind of footage: a tappable glass tile; chosen = the glow rises, the object render and the words come up to full light. */
function KindTile({ name, note, mini, selected, onPress, testID }: { name: string; note: string; mini: number; selected: boolean; onPress: () => void; testID: string }) {
  const { C } = useTheme();
  const v = useSpringTo(selected ? 1 : 0);
  return (
    <Press testID={testID} onPress={onPress} style={{ width: '48.4%' }} scale={0.97}>
      <Well selected={selected} interactive style={{ height: 96 }}>
        <Row justify="space-between" align="flex-start">
          <Lit v={v} from={0.65}>
            <Txt v="label" style={{ fontSize: 15 }}>
              {name}
            </Txt>
          </Lit>
          <Lit v={v} from={0.42} style={{ marginTop: -4 }}>
            <Image source={mini} contentFit="contain" style={{ width: 54, height: 54 }} />
          </Lit>
        </Row>
        <View style={{ flex: 1 }} />
        <Lit v={v} from={0.43}>
          <Txt v="cap" color={C.text2}>
            {note}
          </Txt>
        </Lit>
      </Well>
    </Press>
  );
}

/** A skill the analyst should watch: chosen = the glow rises inside it and its dot fills lime (white is the tab's). */
function SkillChip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID: string }) {
  const { C } = useTheme();
  const v = useSpringTo(selected ? 1 : 0);
  const ring = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, v.value)), transform: [{ scale: 1 + 0.3 * v.value }] }));
  const fill = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, v.value) }] }));
  return (
    <Press testID={testID} onPress={onPress} scale={0.94}>
      <Well selected={selected} interactive radius={20} pad={0} style={{ height: 38, paddingHorizontal: 12, justifyContent: 'center' }}>
        <Row gap={8}>
          <View style={{ width: 7, height: 7 }}>
            <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 4, borderWidth: 1.5, borderColor: C.text4 }, ring]} />
            <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 4, backgroundColor: C.lime }, fill]} />
          </View>
          <Lit v={v} from={0.65}>
            <Txt v="sub" style={{ fontFamily: F.medium }}>
              {label}
            </Txt>
          </Lit>
        </Row>
      </Well>
    </Press>
  );
}

/** Percent while it fills; when it is full the ball lands in the ring: the mark. */
function RingCentre({ pct, done }: { pct: number; done: boolean }) {
  const { C } = useTheme();
  const ball = useSharedValue(0);
  useEffect(() => {
    ball.value = done ? withDelay(120, withSpring(1, spring.flow)) : 0;
  }, [done, ball]);
  const num = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, ball.value * 3), transform: [{ scale: 1 - ball.value * 0.3 }] }));
  const dot = useAnimatedStyle(() => ({ opacity: Math.min(1, ball.value * 2), transform: [{ scale: ball.value }] }));
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={num}>
        <Row gap={2} align="flex-end" style={{ direction: 'ltr' }}>
          <Txt v="numL">{pct}</Txt>
          <Txt v="numS" color={C.text3} style={{ fontSize: 16, marginBottom: 7 }}>
            %
          </Txt>
        </Row>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: C.text }, dot]} />
    </View>
  );
}

function SourceTile({ icon, title, sub, selected, onPress, testID }: { icon: string; title: string; sub: string; selected?: boolean; onPress: () => void; testID: string }) {
  const { C } = useTheme();
  const v = useSpringTo(selected ? 1 : 0);
  return (
    <Press testID={testID} onPress={onPress} scale={0.97} style={{ flex: 1 }}>
      <Well selected={selected} interactive style={{ height: 92 }}>
        <Lit v={v} from={0.65} style={{ alignSelf: 'flex-start' }}>
          <Icon name={icon} size={22} color={C.text} weight="regular" />
        </Lit>
        <View style={{ flex: 1 }} />
        <Txt v="label" style={{ fontSize: 15, lineHeight: 22 }}>
          {title}
        </Txt>
        <Txt v="cap" color={C.text3} numberOfLines={1}>
          {sub}
        </Txt>
      </Well>
    </Press>
  );
}

function ReviewRow({ label, value, onPress, testID }: { label: string; value: string; onPress: () => void; testID: string }) {
  const { forwardChevron } = useI18n();
  const { C } = useTheme();
  return (
    <Press testID={testID} onPress={onPress} scale={0.985} style={{ minHeight: 50, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center' }}>
      <Row gap={10}>
        <Txt v="cap" color={C.text3} style={{ width: 86 }}>
          {label}
        </Txt>
        <Txt v="sub" numberOfLines={1} style={{ flex: 1, fontFamily: F.medium }}>
          {value}
        </Txt>
        <Icon name={forwardChevron} size={13} color={C.text4} />
      </Row>
    </Press>
  );
}

const styles = StyleSheet.create({
  poster: { height: 70, borderRadius: 14, overflow: 'hidden' },
  time: { position: 'absolute', bottom: 6, left: 6, paddingHorizontal: 6, paddingVertical: 1 },
  tick: { position: 'absolute', top: 6, right: 6, width: 20, height: 20 },
});
