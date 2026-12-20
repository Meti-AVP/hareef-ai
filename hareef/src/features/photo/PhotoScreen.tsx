import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_RATIO, type CardData, type CardFamily, type CardMetal, HCard, useCardDrive } from '@/features/card';
import { usePlayerCard } from '@/features/me/card';
import { useI18n } from '@/i18n';
import { usePlayer } from '@/store/selectors';
import { haptic, makeStyles, useTheme } from '@/theme';
import { GlassPill, Icon, irisBack, irisPush, Press, Rise, Row, Stage, toast, Txt, Window } from '@/ui';

import { type CutStage, cutPhoto, type PhotoCut, PhotoError, type PhotoErrorCode, usePhotoEngine } from './bridge';
import { FRAMING } from './framing';
import { PhotoHost } from './PhotoHost';
import { pickPhoto } from './pick';
import { clearPhoto, keepPhoto, usePhotoArt, withPhoto } from './store';

type Step = 'pick' | 'working' | 'result' | 'error';
const HERO = 0.56;
const WEB = Platform.OS === 'web';

/**
 * "Your photo on your card": one photo, cut out and framed like the cards in the founder's reference, on this phone
 * (MediaPipe in a hidden WebView). The photo never leaves the device and is not kept; only the finished cut-out is,
 * and he can remove it. One decision per step: pick -> the card fills while it works -> his real card -> keep it or
 * another photo (docs/DIRECTION_1219B.md section 1).
 */
export default function PhotoScreen() {
  const { tx } = useI18n();
  const { C, isLight } = useTheme();
  const s = useStyles();
  const p = usePlayer();
  const { data, pick } = usePlayerCard();
  const mine = usePhotoArt();
  const engine = usePhotoEngine((x) => x.status);
  const [step, setStep] = useState<Step>('pick');
  const [stage, setStage] = useState<CutStage>('engine');
  const [preview, setPreview] = useState<string | null>(null);
  const [made, setMade] = useState<PhotoCut | null>(null);
  const [err, setErr] = useState<PhotoErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const runId = useRef(0);

  const run = async (dataUrl: string) => {
    const my = ++runId.current;
    setMade(null);
    setPreview(null);
    setErr(null);
    setStage('engine');
    setStep('working');
    try {
      const r = await cutPhoto(dataUrl, {
        format: WEB ? 'webp' : 'png',
        onStage: (x, pv) => {
          if (runId.current !== my) return;
          setStage(x);
          if (pv) setPreview(pv);
        },
      });
      if (runId.current !== my) return;
      setMade(r);
      setPreview(null);
      setStep('result');
      haptic.success();
    } catch (e) {
      if (runId.current !== my) return;
      setErr(e instanceof PhotoError ? e.code : 'failed');
      setStep('error');
      haptic.warning();
    }
  };

  // web preview only: the screenshot tool hands in a photo (there is no photo picker to drive headless)
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    if (!WEB || !__DEV__) return;
    const w = globalThis as { __hareefPhotoInput?: (u: string) => void };
    w.__hareefPhotoInput = (u) => runRef.current(u);
    return () => {
      delete w.__hareefPhotoInput;
    };
  }, []);

  const pickFrom = async (from: 'camera' | 'library') => {
    if (busy) return;
    setBusy(true);
    const r = await pickPhoto(from);
    setBusy(false);
    if (r.ok) {
      haptic.light();
      run(r.dataUrl);
    } else if (r.reason === 'permission') {
      toast({ tone: 'alert', title: tx('محتاجين الكاميرا', 'Camera access needed'), message: tx('اسمح لحرّيف بالكاميرا من الإعدادات، أو اختار صورة.', 'Allow Hareef to use the camera in Settings, or pick a photo.') });
    } else if (r.reason === 'unavailable') {
      toast({ tone: 'alert', message: tx('مقدرناش نفتح الصورة. جرّب صورة تانية.', 'We could not open that photo. Try another one.') });
    }
  };

  const keep = async (e: GestureResponderEvent) => {
    if (!made) return;
    try {
      await keepPhoto(made.art, made.info.bottom);
      haptic.success();
      toast({ tone: 'lime', icon: 'checkmark.circle.fill', message: tx('صورتك بقت على الكارت', 'Your photo is on your card') });
      // back to the card he came from (it shows the new photo at once); a deep link lands on the card screen
      irisBack('/player-card', e);
    } catch {
      toast({ tone: 'alert', message: tx('مقدرناش نحفظها. جرّب تاني.', 'We could not save it. Try again.') });
    }
  };

  const remove = () => {
    clearPhoto();
    haptic.medium();
    toast({ tone: 'plain', icon: 'trash', message: tx('اتمسحت صورتك من الموبايل', 'Your photo was removed from this phone') });
  };

  const close = (e?: GestureResponderEvent) => {
    runId.current += 1;
    irisBack('/player-card', e);
  };

  /* under 18 the guardian approves first (the same rule as uploads) */
  if (!p.guardianOk) {
    return (
      <Stage
        title={tx('محتاجين موافقة ولي أمرك', 'Your guardian has to approve')}
        subtitle={tx('سنّك أقل من 18، فولي أمرك يوافق الأول. ده علشان أمانك.', 'You are under 18, so your guardian approves first. It keeps you safe.')}
        heroNode={<CardHero data={withPhoto(data, mine)} family={pick.family} metal={pick.metal} window={isLight} />}
        heroTone={isLight ? 'light' : 'dark'}
        heroHeight={HERO}
        topLabel={tx('صورتك على الكارت', 'Your photo on your card')}
        onClose={close}
        cta={{ label: tx('تابع الموافقة', 'Check approval'), onPress: (e) => irisPush('/guardian', e, { replace: true }), testID: 'photo-gate' }}
      />
    );
  }

  // what the card shows: his saved photo, the framed preview while it works, the new cut-out on the result
  const shown: CardData =
    step === 'result' && made
      ? { ...data, art: { uri: made.art }, artFit: 'photo', artBottom: made.info.bottom }
      : step === 'working' && preview
        ? { ...data, art: { uri: preview }, artFit: 'photo', artBottom: FRAMING.outH }
        : withPhoto(data, mine);
  const working = step === 'working';
  // one card through every step (no remount, no cross-dissolve): the photo in it dims while it works and the cut-out
  // lands in place
  const hero = <CardHero data={shown} family={pick.family} metal={pick.metal} window={isLight} working={working} dim={working && !!preview} land={step === 'result'} />;

  const STAGE_TEXT: Record<CutStage, string> = {
    engine: engine === 'ready' ? tx('بنبدأ', 'Starting') : mine ? tx('بنجهّز على موبايلك', 'Getting ready on your phone') : tx('بنجهّز على موبايلك، أول مرة بس', 'Getting ready on your phone, first time only'),
    face: tx('بندوّر على وشّك', 'Finding your face'),
    frame: tx('بنظبطها على مقاس الكارت', 'Framing it for the card'),
    cut: tx('بنقصّك من الخلفية', 'Cutting you out'),
  };

  const ERR: Record<PhotoErrorCode, { title: string; line: string }> = {
    no_face: { title: tx('مش لاقيين وشّك', 'We cannot find your face'), line: tx('صورة من صدرك لفوق، ووشّك باين.', 'A chest-up photo with your face clear.') },
    face_turned: { title: tx('بص للكاميرا', 'Look at the camera'), line: tx('وشّك كان لافف. صوّر وإنت باصص قدّامك.', 'Your face was turned. Face the camera.') },
    face_too_small: { title: tx('قرّب شوية', 'Come closer'), line: tx('وشّك صغير في الصورة. صوّر من صدرك لفوق.', 'Your face is small in the photo. Take it chest-up.') },
    two_faces: { title: tx('فيه أكتر من واحد', 'More than one person'), line: tx('صورة ليك لوحدك.', 'A photo of just you.') },
    bad_image: { title: tx('الصورة مش بتفتح', 'That photo will not open'), line: tx('جرّب صورة تانية.', 'Try another photo.') },
    engine: { title: tx('محتاجين نت أول مرة', 'Needs internet the first time'), line: tx('بننزّل الأداة على موبايلك مرة واحدة.', 'We download the tool to your phone once.') },
    timeout: { title: tx('خدت وقت طويل', 'That took too long'), line: tx('جرّب تاني.', 'Try again.') },
    failed: { title: tx('حصلت مشكلة', 'Something went wrong'), line: tx('جرّب صورة تانية.', 'Try another photo.') },
  };

  const common = {
    step: step === 'pick' ? 0 : step === 'result' ? 2 : 1,
    count: 3,
    heroNode: hero,
    heroKey: 'card',
    heroTone: (isLight ? 'light' : 'dark') as 'dark' | 'light',
    heroHeight: HERO,
    topLabel: tx('صورتك على الكارت', 'Your photo on your card'),
    onClose: close,
  };

  return (
    <View style={{ flex: 1 }}>
      <PhotoHost />
      {step === 'pick' ? (
        <Stage
          {...common}
          title={mine ? tx('صورتك على الكارت', 'Your photo is on your card') : tx('حط صورتك على الكارت', 'Put your photo on your card')}
          subtitle={tx('من صدرك لفوق، باصص للكاميرا، في نور حلو.', 'Chest-up, facing the camera, in even light.')}
          cta={{ label: mine ? tx('صورة جديدة', 'New photo') : tx('اختار صورة', 'Choose a photo'), icon: 'photo.on.rectangle', onPress: () => pickFrom('library'), loading: busy, testID: 'photo-pick' }}
          footer={
            mine ? (
              <Press onPress={remove} testID="photo-remove" hitSlop={10} style={s.footer}>
                <Txt v="cap" align="center" color={C.text3}>
                  {tx('امسح صورتي من الموبايل', 'Remove my photo from this phone')}
                </Txt>
              </Press>
            ) : null
          }>
          <Rise i={0}>
            <Row gap={8} style={{ paddingHorizontal: 4 }} align="flex-start">
              <Icon name="lock.fill" size={13} color={C.text3} />
              <Txt v="cap" color={C.text3} style={{ flex: 1 }}>
                {tx('الصورة مش بتطلع من موبايلك.', 'Your photo never leaves your phone.')}
              </Txt>
            </Row>
          </Rise>
          <Rise i={1} style={{ marginTop: 'auto', paddingTop: 12 }}>
            <GlassPill label={tx('صوّر سيلفي', 'Take a selfie')} icon="camera.fill" onPress={() => pickFrom('camera')} testID="photo-selfie" />
          </Rise>
        </Stage>
      ) : step === 'working' ? (
        <Stage {...common} title={tx('بنعمل كارتك', 'Making your card')} subtitle={STAGE_TEXT[stage]}>
          <Rise i={0}>
            <Row gap={8} justify="center" style={{ marginTop: 8 }}>
              <Icon name="lock.fill" size={13} color={C.text3} />
              <Txt v="cap" color={C.text3}>
                {tx('على موبايلك بس', 'On your phone only')}
              </Txt>
            </Row>
          </Rise>
        </Stage>
      ) : step === 'result' && made ? (
        <Stage
          {...common}
          title={tx('ده كارتك', 'This is your card')}
          subtitle={made.info.soft ? tx('الصورة صغيرة شوية. صورة أقرب هتطلع أحدّ.', 'The photo is a little small. A closer one will be sharper.') : tx('اتعمل على موبايلك. محدش شافه غيرك.', 'Made on your phone. No one else has seen it.')}
          cta={{ label: tx('تمام', 'Done'), icon: 'checkmark', onPress: keep, testID: 'photo-keep' }}>
          <Rise i={0} style={{ marginTop: 'auto' }}>
            <GlassPill label={tx('صورة تانية', 'Another photo')} icon="photo.on.rectangle" onPress={() => pickFrom('library')} testID="photo-again" />
          </Rise>
        </Stage>
      ) : (
        <Stage
          {...common}
          title={ERR[err ?? 'failed'].title}
          subtitle={ERR[err ?? 'failed'].line}
          cta={{ label: tx('صورة تانية', 'Another photo'), icon: 'photo.on.rectangle', onPress: () => pickFrom('library'), loading: busy, testID: 'photo-retry' }}>
          <Rise i={0} style={{ marginTop: 'auto' }}>
            <GlassPill label={tx('صوّر سيلفي', 'Take a selfie')} icon="camera.fill" onPress={() => pickFrom('camera')} testID="photo-selfie" />
          </Rise>
        </Stage>
      )}
    </View>
  );
}

/**
 * His card in the hero (on black in Night, in the petrol window in Pearl). While the engine works the card is the
 * progress: the framed photo sits in it dimmed and a line of light runs down it; on the result the cut-out lands.
 */
function CardHero({ data, family, metal, window, working, dim, land }: { data: CardData; family: CardFamily; metal?: CardMetal; window: boolean; working?: boolean; dim?: boolean; land?: boolean }) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const heroH = Math.round(height * HERO);
  const room = heroH - insets.top - 64 - (window ? 28 : 12);
  const w = Math.round(Math.min(width * 0.66, room / CARD_RATIO));
  const drive = useCardDrive({ score: data.score, art: land || dim ? 0 : 1 });
  useEffect(() => {
    if (land) {
      drive.art.value = 0;
      drive.showArt({ delay: 120, duration: 900 });
    } else if (dim) drive.art.value = withTiming(0.42, { duration: 600 });
    else drive.art.value = withTiming(1, { duration: 300 });
  }, [land, dim, drive]);
  const card = (
    <View>
      <HCard data={data} family={family} metal={metal} width={w} drive={drive} animated={!working} testID="photo-card" />
      {working ? <Scan w={w} /> : null}
    </View>
  );
  return (
    <View style={{ flex: 1, paddingTop: insets.top + 56, paddingBottom: window ? 12 : 4, paddingHorizontal: 12 }}>
      {window ? (
        <Window style={{ flex: 1 }} inner={{ alignItems: 'center', justifyContent: 'center' }}>
          {card}
        </Window>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{card}</View>
      )}
    </View>
  );
}

/** A soft line of light running down the card's photo window, over and over, while the engine works. */
function Scan({ w }: { w: number }) {
  const h = w * CARD_RATIO;
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.quad) }), -1, false);
  }, [t]);
  const band = useMemo(() => Math.round(w * 0.22), [w]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -band + t.value * (h * 0.72 + band) }], opacity: Math.sin(t.value * Math.PI) }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: w * 0.09 }]}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, height: band }, a]}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  footer: { minHeight: 44, justifyContent: 'center' },
}));
