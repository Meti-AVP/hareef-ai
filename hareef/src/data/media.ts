import type { DemoVideoKey } from '@/types';

/** Bundled demo clips (Mixkit Free License — see assets/videos/SOURCES.md). */
export const VIDEOS: Record<DemoVideoKey, number> = {
  match_sideline: require('@/assets/videos/match_sideline.mp4'),
  feet_dribble: require('@/assets/videos/feet_dribble.mp4'),
  stadium_night: require('@/assets/videos/stadium_night.mp4'),
  training_drill: require('@/assets/videos/training_drill.mp4'),
};

export const POSTERS: Record<DemoVideoKey, number> = {
  match_sideline: require('@/assets/videos/match_sideline.jpg'),
  feet_dribble: require('@/assets/videos/feet_dribble.jpg'),
  stadium_night: require('@/assets/videos/stadium_night.jpg'),
  training_drill: require('@/assets/videos/training_drill.jpg'),
};

export const isDemoVideo = (v: string): v is DemoVideoKey => v in VIDEOS;

/** Source usable by expo-video `useVideoPlayer` / expo-image. */
export const videoSource = (v: string) => (isDemoVideo(v) ? VIDEOS[v] : { uri: v });
export const posterSource = (v: string) => (isDemoVideo(v) ? POSTERS[v] : undefined);
