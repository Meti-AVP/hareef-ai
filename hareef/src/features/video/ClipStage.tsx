import { Image } from 'expo-image';
import { type VideoPlayer, VideoView } from 'expo-video';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';

import { posterSource } from '@/data/media';
import type { Rect } from './overlays';

/** How the frame sits on a stage: its size letterboxed ("contain") and the scale at which it covers the stage. */
export function frameFit(width: number, height: number, aspect: number) {
  const wide = width / aspect <= height;
  const fw = wide ? width : height * aspect;
  const fh = wide ? width / aspect : height;
  return { fw, fh, cover: wide ? height / fh : width / fw };
}

/** Scale (relative to "contain") at which a region of the frame fills the stage with a little air around it. */
export function regionScale(r: Rect | null | undefined, fw: number, fh: number, width: number, height: number, cover: number) {
  'worklet';
  if (!r) return 1;
  const rw = Math.min(1, r.w + 0.12);
  const rh = Math.min(1, r.h + 0.16);
  return Math.max(1, Math.min(cover, Math.min(width / (rw * fw), height / (rh * fh))));
}

/**
 * The clip on a stage of any shape, with a camera.
 * `zoom` 0 frames `region` (everyone the model found; the whole frame, letterboxed over a blurred copy of itself,
 * when there is none); `zoom` 1 pushes in until the picture covers the stage and pans to keep `focus` (the tagged
 * player) in view. Every move is eased like an operator would, so finding and tracking are felt as camera moves.
 * Children are drawn in frame space and move with the picture.
 */
export function ClipStage({ video, player, width, height, zoom, focus, region, ambient = true, hold = false, still = true, dy = 0, onAspect, children }: {
  video: string;
  player: VideoPlayer;
  width: number;
  height: number;
  zoom: SharedValue<number>;
  focus?: SharedValue<Rect | null>;
  /** what the camera frames before the lock (frame space); null = the whole frame */
  region?: SharedValue<Rect | null>;
  ambient?: boolean;
  /** keep the picture covered (the caller is still seeking to the moment it wants to show) */
  hold?: boolean;
  /** cover the picture with the clip's poster until the first frame is drawn (false when the clip does not open on its first frame) */
  still?: boolean;
  /** push the letterboxed frame down by this much (room for a readout above it); gone once the picture fills the height */
  dy?: number;
  /** the real aspect ratio of the footage, once the player knows it */
  onAspect?: (aspect: number) => void;
  children?: (fw: number, fh: number) => ReactNode;
}) {
  const [aspect, setAspect] = useState(16 / 9);
  const poster = posterSource(video);
  const veil = useSharedValue(1);
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    if (painted && !hold) veil.value = withTiming(0, { duration: still ? 280 : 520 });
  }, [painted, hold, still, veil]);

  useEffect(() => {
    const sub = player.addListener('videoTrackChange', (e) => {
      const s = e.videoTrack?.size;
      if (s && s.width > 0 && s.height > 0) {
        setAspect(s.width / s.height);
        onAspect?.(s.width / s.height);
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);

  const { fw, fh, cover } = frameFit(width, height, aspect);

  // the camera's eased state: the "group" view (scale and centre) and the followed player's x
  const gs = useSharedValue(1);
  const gx = useSharedValue(0.5);
  const gy = useSharedValue(0.5);
  const fx = useSharedValue(0.5);
  useFrameCallback(() => {
    const r = region?.value;
    const ts = regionScale(r, fw, fh, width, height, cover);
    const tx = r ? r.x + r.w / 2 : 0.5;
    const ty = r ? r.y + r.h / 2 : 0.5;
    gs.value += (ts - gs.value) * 0.09;
    gx.value += (tx - gx.value) * 0.09;
    gy.value += (ty - gy.value) * 0.09;
    const b = focus?.value;
    if (b) fx.value += (b.x + b.w / 2 - fx.value) * 0.075;
  });

  const cam = useAnimatedStyle(() => {
    const z = zoom.value;
    const s = gs.value + (cover - gs.value) * z;
    const cx = gx.value + (fx.value - gx.value) * z;
    const cy = gy.value + (0.5 - gy.value) * z;
    const maxX = Math.max(0, (fw * s - width) / 2);
    const maxY = Math.max(0, (fh * s - height) / 2);
    const tx = Math.max(-maxX, Math.min(maxX, (0.5 - cx) * fw * s));
    const ty = Math.max(-maxY, Math.min(maxY, (0.5 - cy) * fh * s));
    const free = Math.max(0, height - fh * s);
    const lift = height > fh ? dy * Math.min(1, free / (height - fh)) : 0;
    return { transform: [{ translateX: tx }, { translateY: ty + lift }, { scale: s }] };
  });
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));

  return (
    <View style={{ width, height, overflow: 'hidden', backgroundColor: '#050505', direction: 'ltr' }}>
      {ambient && poster ? <Image source={poster} contentFit="cover" blurRadius={36} style={[StyleSheet.absoluteFill, { opacity: 0.58, transform: [{ scale: 1.25 }] }]} /> : null}
      <Animated.View style={[{ position: 'absolute', left: (width - fw) / 2, top: (height - fh) / 2, width: fw, height: fh }, cam]}>
        <VideoView
          player={player}
          nativeControls={false}
          contentFit="contain"
          allowsPictureInPicture={false}
          playsInline
          onFirstFrameRender={() => setPainted(true)}
          style={{ position: 'absolute', left: 0, top: 0, width: fw, height: fh }}
        />
        {/* until the picture is ready: the poster, sharp if the clip opens on it, out of focus if it opens later (the frame then pulls into focus) */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#070707', overflow: 'hidden' }, veilStyle]}>
          {poster ? <Image source={poster} contentFit="cover" blurRadius={still ? 0 : 22} style={[StyleSheet.absoluteFill, still ? null : { transform: [{ scale: 1.12 }] }]} /> : null}
        </Animated.View>
        {children?.(fw, fh)}
      </Animated.View>
    </View>
  );
}
