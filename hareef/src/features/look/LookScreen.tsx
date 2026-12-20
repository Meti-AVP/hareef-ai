import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DEFAULT_HAIR_COLOR, DEFAULT_TONE, HAIR_COLORS, keepStills, onPlayerEvent, PLAYER_BUILD, PlayerView, playerStill, SKIN_TONES, useAvatarStore, usePlayerEngine } from '@/features/avatar';
import { useKit } from '@/features/kit/store';
import { PhotoHost } from '@/features/photo/PhotoHost';
import { useI18n } from '@/i18n';
import { haptic, useTheme } from '@/theme';
import { Chip, Glass, GlassCircle, GlassPill, Icon, irisBack, irisPush, LimeButton, Panel, Press, Ring, Row, Segmented, toast, Txt } from '@/ui';

import { DEFAULT_HAIR, type HairId, hairOf, HAIRS, kitOf } from './data';
import { useHisFace } from './face';
import { HairRow, KitRow, PANE_H } from './Picker';

type Tab = 'kit' | 'hair' | 'face';

/**
 * "Your player" (route /avatar): his realistic 3D player, live, filling the screen. One finger turns him, a tap
 * makes him celebrate. Under him one glass panel: Kit, Hair or Face, one row to pick from, one button. A pick shows at
 * once on the player (the kit sweeps up from the boots, a new cut gets a nod). His face comes from his card photo
 * (features/photo): if he has one, the player wears his face and his skin tone; the Face tab switches it off or sends
 * him to make a card photo first. His skin tone is one of eight swatches: the one his photo measures (or the default,
 * the Egyptian median), or the one he picks in the Face tab's row, photo or not. "Done" keeps everything (the kit in
 * the kit store, which the walkout films follow; the cut, the face switch, his tone and two stills for the Me tab, one
 * per look, in the avatar store). Closing keeps nothing.
 * His hair: the cut and the colour his card photo suggests (measured on this phone from the photo engine's hair mask)
 * are preselected and marked (a sparkle on the cut, a dot on the colour, the line says "from your photo"); he can pick
 * others, and picking the marked one goes back to the suggestion.
 * Everything is drawn on this phone; nothing is uploaded.
 */
export default function LookScreen() {
  const { tx, L, isRTL } = useI18n();
  const { C, mode, isLight } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [savedKit, saveKit] = useKit();
  const savedHairPick = useAvatarStore((s) => s.hairPick);
  const savedHairColor = useAvatarStore((s) => s.hairColor);
  const saveHairChoice = useAvatarStore((s) => s.setHairChoice);
  const [kit, setKit] = useState(() => kitOf(savedKit).id);
  const [hairPick, setHairPick] = useState<HairId | null>(savedHairPick ?? null);
  const [hairColor, setHairColor] = useState<number | null>(savedHairColor ?? null);
  const engineHair = usePlayerEngine((s) => s.hair);
  const build = usePlayerEngine((s) => s.build);
  const savedFaceOn = useAvatarStore((s) => s.faceOn);
  const saveFaceOn = useAvatarStore((s) => s.setFaceOn);
  const [faceOn, setFaceOn] = useState(savedFaceOn);
  const savedTone = useAvatarStore((s) => s.skinTone);
  const saveTone = useAvatarStore((s) => s.setSkinTone);
  const [tone, setTone] = useState<number | null>(savedTone ?? null);
  const engineTone = usePlayerEngine((s) => s.tone);
  const [faceTry, setFaceTry] = useState(0);
  const his = useHisFace(faceOn, faceTry);
  const faceState = usePlayerEngine((s) => s.face);
  const [tab, setTab] = useState<Tab>('kit');
  const [panelH, setPanelH] = useState(300);
  const [hint, setHint] = useState(true);
  const [saving, setSaving] = useState(false);
  const [gen, setGen] = useState(0);
  const status = usePlayerEngine((s) => s.status);
  const progress = usePlayerEngine((s) => s.progress);

  useEffect(
    () =>
      onPlayerEvent((e) => {
        if (e.type === 'celebrate') haptic.medium();
        if (e.type === 'celebrate' || e.type === 'touch') setHint(false);
      }),
    [],
  );

  // the band the player stands in: under the top controls, above the hint and the panel
  const bottomGap = Math.max(insets.bottom, 10);
  const frame = useMemo(() => {
    const top = (insets.top + 60) / height;
    const bottom = (height - bottomGap - panelH - 40) / height;
    return { top: Math.round(top * 1000) / 1000, bottom: Math.round(Math.max(top + 0.2, bottom) * 1000) / 1000 };
  }, [insets.top, height, bottomGap, panelH]);

  const pickKit = (id: string) => {
    if (id === kit) return;
    haptic.tap();
    setKit(id);
  };
  // what his photo suggests (while his face is on the player), and what he wears
  const photoOn = !!his.face && faceState === 'on';
  const autoStyle = photoOn && engineHair?.style.auto && HAIRS.some((h) => h.id === engineHair.style.auto) ? (engineHair.style.auto as HairId) : null;
  const autoColor = photoOn ? (engineHair?.color.auto ?? null) : null;
  const hair: HairId = hairPick ?? autoStyle ?? DEFAULT_HAIR;
  const pickHair = (id: HairId) => {
    if (id === hair) return;
    haptic.tap();
    setHairPick(id === autoStyle ? null : id);
  };
  const pickHairColor = (c: number | null) => {
    if (c === hairColor) return;
    haptic.tap();
    setHairColor(c);
  };

  const done = async (e: GestureResponderEvent) => {
    if (saving) return;
    setSaving(true);
    saveKit(kit);
    saveHairChoice(hairPick, hair, hairColor);
    saveFaceOn(faceOn);
    saveTone(tone);
    // two stills for the Me tab, each lit for its look
    const night = await playerStill(240, 300, 'bust', 'night');
    const pearl = await playerStill(240, 300, 'bust', 'pearl');
    await keepStills({ night, pearl }).catch(() => undefined);
    haptic.success();
    toast({ tone: 'lime', icon: 'checkmark.circle.fill', message: tx('لاعبك جاهز', 'Your player is set') });
    irisBack('/(tabs)/me', e);
  };
  const close = (e: GestureResponderEvent) => irisBack('/(tabs)/me', e);

  const kitName = L(kitOf(kit).name);
  const ink = isLight ? C.text : C.onImage;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, direction: isRTL ? 'rtl' : 'ltr' }}>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      {/* only while his face is being found on his card photo: the photo engine's hidden page */}
      {his.needEngine ? <PhotoHost /> : null}
      <PlayerView
        key={gen}
        style={StyleSheet.absoluteFill}
        look={mode === 'pearl' ? 'pearl' : 'night'}
        kitId={kit}
        hair={hairPick}
        hairColor={hairColor}
        framing={tab === 'kit' ? 'body' : tab === 'face' ? 'face' : 'head'}
        frame={frame}
        face={his.face}
        tone={tone}
        testID="look-player"
      />

      {/* until his first frame: a ring that fills as the player loads (the backdrop is already the page's) */}
      {status !== 'ready' ? (
        <View pointerEvents="box-none" style={[styles.center, { top: frame.top * height, height: (frame.bottom - frame.top) * height }]}>
          {status === 'failed' ? (
            <View style={{ alignItems: 'center', gap: 14, paddingHorizontal: 40 }}>
              <Txt v="label" align="center" color={ink}>
                {tx('لاعبك ماظهرش المرة دي', 'Your player did not load this time')}
              </Txt>
              <GlassPill label={tx('جرّب تاني', 'Try again')} icon="arrow.counterclockwise" onLight={isLight} onPress={() => setGen((g) => g + 1)} testID="look-retry" />
            </View>
          ) : (
            <Ring size={64} stroke={3} value={Math.round(progress * 100)} color={C.lime}>
              <Icon name="figure.soccer" size={22} color={C.text2} />
            </Ring>
          )}
        </View>
      ) : null}

      {/* top: the way out (leading, like every top bar in the app) and what this is */}
      <Row pointerEvents="box-none" justify="space-between" style={[styles.top, { paddingTop: insets.top + 4 }]}>
        <GlassCircle icon="xmark" onLight={isLight} onPress={close} testID="look-close" label={tx('اقفل', 'Close')} />
        <Glass clear={!isLight} onLight={isLight} radius={22} style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
          <Txt v="cap" align="center" color={C.text}>
            {tx('لاعبك', 'Your player')}
          </Txt>
        </Glass>
        <View style={{ width: 44 }} />
      </Row>

      {/* development only: the engine build the page runs (and the app's, if they differ) */}
      {__DEV__ ? (
        <View pointerEvents="none" style={[styles.build, { top: insets.top + 54 }]}>
          <Txt v="cap" color={C.text3} style={{ fontSize: 10, opacity: 0.7 }} testID="look-build">
            {'engine ' + (build ?? '…') + (build && build !== PLAYER_BUILD ? ' ≠ app ' + PLAYER_BUILD : '')}
          </Txt>
        </View>
      ) : null}

      {/* first visit: how to play with him (plain text under his boots; gone once he touches the player) */}
      {hint && tab === 'kit' && status === 'ready' ? (
        <View pointerEvents="none" style={[styles.hint, { bottom: bottomGap + panelH + 14 }]}>
          <Row gap={6} justify="center">
            <Icon name="hand.draw" size={13} color={C.text3} />
            <Txt v="cap" color={C.text3}>
              {tx('اسحب علشان تلفّه، ودوس عليه يحتفل', 'Drag to turn him, tap him to celebrate')}
            </Txt>
          </Row>
        </View>
      ) : null}

      {/* the panel: kit or hair, one row, one button */}
      <View style={[styles.panel, { bottom: bottomGap }]} onLayout={(e) => setPanelH(Math.round(e.nativeEvent.layout.height))}>
        <Panel radius={38} pad={0} inner={{ paddingTop: 16, paddingBottom: 16 }}>
          <View style={{ paddingHorizontal: 18 }}>
            <Segmented<Tab>
              options={[
                { id: 'kit', label: tx('الطقم', 'Kit') },
                { id: 'hair', label: tx('الشعر', 'Hair') },
                { id: 'face', label: tx('الوش', 'Face') },
              ]}
              value={tab}
              onChange={(t) => {
                haptic.tap();
                setTab(t);
              }}
            />
          </View>
          <View style={{ height: PANE_H, justifyContent: 'flex-end', marginTop: 10 }}>
            {tab === 'kit' ? (
              <>
                <Txt v="label" align="center" numberOfLines={1} style={{ marginBottom: 6 }} testID="look-kit-name">
                  {kitName}
                </Txt>
                <KitRow value={kit} onPick={pickKit} />
              </>
            ) : tab === 'hair' ? (
              <HairPane style={hair} suggested={autoStyle} pick={hairPick} color={hairColor} autoColor={autoColor} onStyle={pickHair} onColor={pickHairColor} />
            ) : (
              <FacePane
                hasPhoto={his.hasPhoto}
                on={faceOn}
                status={his.status}
                painted={faceState === 'on'}
                failed={his.status === 'failed' || (faceOn && his.status === 'ready' && faceState === 'failed')}
                onToggle={(on) => {
                  if (on === faceOn) return;
                  haptic.tap();
                  setFaceOn(on);
                }}
                onRetry={() => setFaceTry((n) => n + 1)}
                onPhoto={(e) => irisPush('/photo', e)}
                pick={tone}
                auto={his.face && faceState === 'on' ? (engineTone?.auto ?? null) : null}
                onTone={(t) => {
                  if (t === tone) return;
                  haptic.tap();
                  setTone(t);
                }}
              />
            )}
          </View>
          <View style={{ paddingHorizontal: 18 }}>
            <LimeButton label={tx('تمام', 'Done')} icon="checkmark" onPress={done} loading={saving} disabled={status !== 'ready'} testID="look-done" style={{ marginTop: 12 }} />
          </View>
        </Panel>
      </View>
    </View>
  );
}

/**
 * The Face tab: his own face from his card photo (on or off), or the way to make a card photo first; and his skin
 * tone, eight swatches as glass dots, light to deep brown. The one his photo measured (or the default) is preselected
 * and marked; he can pick another, with or without a photo; picking the marked one goes back to the measured tone.
 */
function FacePane(p: {
  hasPhoto: boolean;
  on: boolean;
  status: 'none' | 'finding' | 'ready' | 'failed';
  painted: boolean;
  failed: boolean;
  onToggle: (on: boolean) => void;
  onRetry: () => void;
  onPhoto: (e: GestureResponderEvent) => void;
  /** his pick (SKIN_TONES index) or null; auto: the tone his photo measured, while his face is on the player */
  pick: number | null;
  auto: number | null;
  onTone: (t: number | null) => void;
}) {
  const { tx } = useI18n();
  const { C, isLight } = useTheme();
  const base = p.auto ?? DEFAULT_TONE;
  const current = p.pick ?? base;
  const sw = SKIN_TONES[current] ?? SKIN_TONES[DEFAULT_TONE];
  const name = tx(sw.ar, sw.en);
  const row = <ToneRow value={current} auto={p.auto} onPick={(t) => p.onTone(t === base ? null : t)} />;
  if (!p.hasPhoto) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18 }}>
        {row}
        <Txt v="cap" align="center" color={C.text3} numberOfLines={1} testID="look-face-line">
          {name + ' · ' + tx('وشّك ييجي من صورة الكارت', 'your face comes from your card photo')}
        </Txt>
        <GlassPill label={tx('صوّر وشّك', 'Add your photo')} icon="camera.fill" height={40} onLight={isLight} onPress={p.onPhoto} testID="look-face-photo" />
      </View>
    );
  }
  const line = !p.on
    ? name + ' · ' + tx('الوش العادي', 'the default face')
    : p.failed
      ? tx('ماعرفناش نحط وشّك المرة دي', 'Your face did not go on this time')
      : p.status === 'finding' || !p.painted
        ? tx('بنحط وشّك من صورة الكارت…', 'Putting your face on from your card photo…')
        : p.pick == null
          ? name + ' · ' + tx('من صورتك، على موبايلك بس', 'from your photo, only on this phone')
          : name + ' · ' + tx('اختيارك', 'your pick');
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18 }}>
      <Row gap={8} justify="center">
        <Chip label={tx('وشّي', 'My face')} icon="face.smiling" selected={p.on} onPress={() => p.onToggle(true)} testID="look-face-on" />
        <Chip label={tx('الوش العادي', 'Default face')} selected={!p.on} onPress={() => p.onToggle(false)} testID="look-face-off" />
        {p.on && p.failed ? <Chip label={tx('جرّب تاني', 'Try again')} icon="arrow.counterclockwise" onPress={p.onRetry} testID="look-face-retry" /> : null}
      </Row>
      {row}
      <Row gap={6} justify="center">
        <Icon name={p.on && !p.failed ? 'lock.fill' : 'face.smiling'} size={12} color={C.text3} />
        <Txt v="cap" color={C.text3} numberOfLines={1} testID="look-face-line">
          {line}
        </Txt>
      </Row>
    </View>
  );
}

/**
 * The Hair tab: the six cuts (two rows of chips) and the seven hair colours (glass dots, dark to light), then one line.
 * The cut and colour his photo suggests are preselected: a sparkle on the cut, a small dot on the colour, and the line
 * says "from your photo" while he keeps both. Picking the marked one goes back to the suggestion.
 */
function HairPane(p: {
  style: HairId;
  suggested: HairId | null;
  pick: HairId | null;
  color: number | null;
  autoColor: number | null;
  onStyle: (id: HairId) => void;
  onColor: (c: number | null) => void;
}) {
  const { tx, L } = useI18n();
  const { C } = useTheme();
  const base = p.autoColor ?? DEFAULT_HAIR_COLOR;
  const current = p.color ?? base;
  const col = HAIR_COLORS[current] ?? HAIR_COLORS[DEFAULT_HAIR_COLOR];
  const fromPhoto = (p.suggested != null && p.pick == null) || (p.autoColor != null && p.color == null);
  const all = p.suggested != null && p.pick == null && p.autoColor != null && p.color == null;
  const line =
    L(hairOf(p.style).name) +
    ' · ' +
    tx(col.ar, col.en) +
    (all ? ' · ' + tx('اقتراح من صورتك', 'suggested from your photo') : fromPhoto ? ' · ' + tx('فيه اقتراح من صورتك', 'partly from your photo') : '');
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: 10 }}>
      <HairRow value={p.style} suggested={p.suggested} onPick={p.onStyle} />
      <Row gap={7} justify="center" testID="look-hair-colors">
        {HAIR_COLORS.map((c) => {
          const on = c.id === current;
          return (
            <Press key={c.id} testID={`look-hair-color-${c.key}`} accessibilityLabel={tx(c.ar, c.en)} scale={0.9} hitSlop={3} onPress={() => p.onColor(c.id === base ? null : c.id)}>
              <Glass radius={17} clear={!on} interactive style={styles.dot}>
                <View style={[styles.swatch, { backgroundColor: c.hex }]} />
              </Glass>
              {on ? <View pointerEvents="none" style={[styles.ring, { borderColor: C.lime }]} /> : null}
              {p.autoColor === c.id ? <View pointerEvents="none" style={[styles.autoMark, { backgroundColor: C.lime, borderColor: C.bg }]} /> : null}
            </Press>
          );
        })}
      </Row>
      <Row gap={6} justify="center">
        {fromPhoto ? <Icon name="sparkles" size={12} color={C.text3} /> : null}
        <Txt v="cap" color={C.text3} numberOfLines={1} testID="look-hair-line">
          {line}
        </Txt>
      </Row>
    </View>
  );
}

/** The eight skin tones as glass dots; the one in use ringed, the one his photo measured marked with a small dot. */
function ToneRow({ value, auto, onPick }: { value: number; auto: number | null; onPick: (t: number) => void }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  return (
    <Row gap={7} justify="center" testID="look-tones">
      {SKIN_TONES.map((t) => {
        const on = t.id === value;
        return (
          <Press key={t.id} testID={`look-tone-${t.id}`} accessibilityLabel={tx(t.ar, t.en)} scale={0.9} hitSlop={3} onPress={() => onPick(t.id)}>
            <Glass radius={17} clear={!on} interactive style={styles.dot}>
              <View style={[styles.swatch, { backgroundColor: t.hex }]} />
            </Glass>
            {on ? <View pointerEvents="none" style={[styles.ring, { borderColor: C.lime }]} /> : null}
            {auto === t.id ? <View pointerEvents="none" style={[styles.autoMark, { backgroundColor: C.lime, borderColor: C.bg }]} /> : null}
          </Press>
        );
      })}
    </Row>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16 },
  hint: { position: 'absolute', left: 20, right: 20 },
  build: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  panel: { position: 'absolute', left: 8, right: 8 },
  dot: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.4)' },
  ring: { position: 'absolute', left: -3, top: -3, right: -3, bottom: -3, borderRadius: 20, borderWidth: 2 },
  autoMark: { position: 'absolute', top: -2, right: -2, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
});
