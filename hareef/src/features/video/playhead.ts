import type { VideoPlayer } from 'expo-video';
import { useCallback, useEffect } from 'react';
import { type SharedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';

export interface Playhead {
  /** current time of the clip in seconds, refreshed every frame on the UI thread */
  time: SharedValue<number>;
  playing: SharedValue<boolean>;
  duration: SharedValue<number>;
  /** call right after seeking so the overlays jump with the picture */
  sync: (t: number) => void;
}

/**
 * A per-frame clock for a video player. expo-video reports time a few times a second; between reports the clock
 * runs on the UI thread, so anything drawn over the picture (the ring) moves at 60 fps instead of stepping.
 */
export function usePlayhead(player: VideoPlayer): Playhead {
  const time = useSharedValue(0);
  const base = useSharedValue(0);
  const stamp = useSharedValue(-1);
  const playing = useSharedValue(false);
  const duration = useSharedValue(0);

  useEffect(() => {
    player.timeUpdateEventInterval = 0.2;
    const read = () => {
      try {
        base.value = player.currentTime || 0;
        stamp.value = -1;
        playing.value = !!player.playing;
        if (player.duration > 0) duration.value = player.duration;
      } catch {
        // player already released
      }
    };
    read();
    const subs = [
      player.addListener('timeUpdate', (e) => {
        base.value = e.currentTime;
        stamp.value = -1;
      }),
      player.addListener('playingChange', (e) => {
        read();
        playing.value = e.isPlaying;
      }),
      player.addListener('sourceLoad', (e) => {
        if (e.duration > 0) duration.value = e.duration;
      }),
      player.addListener('statusChange', read),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player, base, stamp, playing, duration]);

  useFrameCallback((f) => {
    if (stamp.value < 0) stamp.value = f.timestamp;
    let t = playing.value ? base.value + (f.timestamp - stamp.value) / 1000 : base.value;
    if (duration.value > 0 && t > duration.value) t = duration.value;
    time.value = t;
  });

  const sync = useCallback(
    (t: number) => {
      base.value = t;
      stamp.value = -1;
      time.value = t;
    },
    [base, stamp, time],
  );

  return { time, playing, duration, sync };
}

/** 0:08 */
export const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
