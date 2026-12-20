import { type ComponentRef, useEffect, useRef } from 'react';
import { type GestureResponderEvent, View } from 'react-native';
import Animated, { cancelAnimation, interpolateColor, type SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { ease, F, makeStyles, spring, useTheme } from '@/theme';
import { Glass, Icon, Press, Row, Txt, Well } from '@/ui';
import { clock } from './playhead';
import { textIn, useSpringTo } from './Smooth';

export type AiState = 'loading' | 'live' | 'offline' | 'manual';

const AI_TONE: Record<AiState, number> = { loading: 0, offline: 1, manual: 1, live: 2 };

/**
 * The glass readout over the picture: what the model is doing and where it runs. Regular glass (not clear) so the
 * white copy stays legible on any footage. A dot that pulses while it works and springs to its new colour when the
 * state changes; new copy fades in inside the glass (the glass itself is never faded).
 */
export function AiReadout({ state, busy, text, top }: { state: AiState; busy: boolean; text: string; top: number }) {
  const { C } = useTheme();
  const dim = C.onImage2;
  const lit = C.onImage;
  const live = C.onImageSignal;
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (busy) pulse.value = withRepeat(withTiming(1, { duration: 760, easing: ease.inOut }), -1, true);
    else {
      cancelAnimation(pulse);
      pulse.value = withTiming(0, { duration: 200 });
    }
    return () => cancelAnimation(pulse);
  }, [busy, pulse]);
  const tone = useSpringTo(AI_TONE[state], spring.flow);
  const colour = () => {
    'worklet';
    return interpolateColor(tone.value, [0, 1, 2], [dim, lit, live]);
  };
  const halo = useAnimatedStyle(() => ({ backgroundColor: colour(), transform: [{ scale: 1 + pulse.value * 1.5 }], opacity: 0.35 * (1 - pulse.value * 0.6) }));
  const core = useAnimatedStyle(() => ({ backgroundColor: colour() }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 68, right: 68, top, alignItems: 'center' }}>
      <Glass onImage radius={20} style={{ height: 38, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <View style={{ width: 8, height: 8, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', width: 8, height: 8, borderRadius: 4 }, halo]} />
          <Animated.View style={[{ width: 8, height: 8, borderRadius: 4 }, core]} />
        </View>
        <Animated.View key={text} entering={textIn()} style={{ flexShrink: 1 }}>
          <Txt v="cap" color={C.onImage} numberOfLines={1} style={{ fontSize: 12.5, lineHeight: 18 }}>
            {text}
          </Txt>
        </Animated.View>
      </Glass>
    </View>
  );
}

/** The touch is acknowledged where it lands, before the model answers. */
export function TapPulse({ at, token }: { at: { x: number; y: number } | null; token: number }) {
  const { C } = useTheme();
  const p = useSharedValue(1);
  useEffect(() => {
    if (!token) return;
    p.value = 0;
    p.value = withTiming(1, { duration: 620, easing: ease.out });
  }, [token, p]);
  const a = useAnimatedStyle(() => ({ opacity: p.value >= 1 ? 0 : 0.9 * (1 - p.value), transform: [{ scale: 0.4 + p.value * 1.2 }] }));
  if (!at) return null;
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: at.x - 22, top: at.y - 22, width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: C.onImage }, a]} />;
}

/**
 * Play / pause and a scrubber, to find a moment where the player is clearly in the frame.
 * Media transport is not mirrored in Arabic: time always runs left to right.
 */
export function Transport({ playing, time, duration, onToggle, onSeek, onSeekEnd }: { playing: boolean; time: number; duration: number; onToggle: () => void; onSeek: (ratio: number) => void; onSeekEnd: () => void }) {
  const { C } = useTheme();
  const styles = useStyles();
  const box = useRef<ComponentRef<typeof View>>(null);
  const geo = useRef({ x: 0, w: 1 });
  const ratio = duration > 0 ? Math.max(0, Math.min(1, time / duration)) : 0;
  const at = (e: GestureResponderEvent) => Math.max(0, Math.min(1, (e.nativeEvent.pageX - geo.current.x) / geo.current.w));
  // play and pause trade places with a spring (the glass button stays; only the symbol inside it changes)
  const p = useSpringTo(playing ? 1 : 0);
  const playIcon = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, p.value)), transform: [{ scale: 1 - 0.4 * p.value }] }));
  const pauseIcon = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, p.value)), transform: [{ scale: 0.6 + 0.4 * p.value }] }));
  return (
    <Well pad={8} radius={30}>
      <Row gap={12} style={{ direction: 'ltr' }}>
        <Press testID="tag-play" onPress={onToggle} scale={0.9}>
          <Glass tint={C.pill} interactive radius={22} style={styles.play}>
            <Animated.View style={[styles.icon, playIcon]}>
              <Icon name="play.fill" size={16} color={C.pillInk} />
            </Animated.View>
            <Animated.View style={[styles.icon, pauseIcon]}>
              <Icon name="pause.fill" size={16} color={C.pillInk} />
            </Animated.View>
          </Glass>
        </Press>
        <View
          ref={box}
          testID="tag-scrub"
          onLayout={() => box.current?.measureInWindow((x, _y, w) => (geo.current = { x, w: Math.max(1, w) }))}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            box.current?.measureInWindow((x, _y, w) => (geo.current = { x, w: Math.max(1, w) }));
            onSeek(at(e));
          }}
          onResponderMove={(e) => onSeek(at(e))}
          onResponderRelease={onSeekEnd}
          onResponderTerminate={onSeekEnd}
          style={{ flex: 1, height: 44, justifyContent: 'center' }}>
          <View style={styles.rail}>
            <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
          </View>
          <View pointerEvents="none" style={[styles.knob, { left: `${ratio * 100}%` }]} />
        </View>
        <Row gap={3} style={{ paddingRight: 10, minWidth: 74, justifyContent: 'flex-end' }}>
          <Txt v="numS" style={styles.t}>
            {clock(time)}
          </Txt>
          <Txt v="numS" color={C.text3} style={styles.t}>
            {`/ ${clock(duration)}`}
          </Txt>
        </Row>
      </Row>
    </Well>
  );
}

/** A slow breath for the one element waiting for the player. */
export function useBreath(on: boolean): SharedValue<number> {
  const v = useSharedValue(0);
  useEffect(() => {
    if (on) v.value = withRepeat(withTiming(1, { duration: 1700, easing: ease.inOut }), -1, true);
    else {
      cancelAnimation(v);
      v.value = withTiming(0, { duration: 300 });
    }
    return () => cancelAnimation(v);
  }, [on, v]);
  return v;
}

const useStyles = makeStyles((C) => ({
  play: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  rail: { height: 4, borderRadius: 2, backgroundColor: C.lineStrong, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: C.text },
  knob: { position: 'absolute', width: 14, height: 14, borderRadius: 7, marginLeft: -7, backgroundColor: C.text },
  t: { fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
}));
