import type { DemoVideoKey, L10n } from '@/types';

/** Bundled demo clips (assets/videos/SOURCES.md): real durations and file sizes. */
export const DEMO_CLIPS: { key: DemoVideoKey; label: L10n; durationSec: number; sizeMb: number; kind: 'match' | 'training' }[] = [
  { key: 'match_sideline', label: { ar: 'ماتش من على الخط', en: 'Sideline match' }, durationSec: 8.1, sizeMb: 0.6, kind: 'match' },
  { key: 'stadium_night', label: { ar: 'ماتش بالليل', en: 'Night match' }, durationSec: 9.4, sizeMb: 0.7, kind: 'match' },
  { key: 'feet_dribble', label: { ar: 'مراوغة قريبة', en: 'Close dribbling' }, durationSec: 13.3, sizeMb: 1.0, kind: 'match' },
  { key: 'training_drill', label: { ar: 'تمرين تنطيط', en: 'Juggling drill' }, durationSec: 11.2, sizeMb: 0.9, kind: 'training' },
];

export const DEMO_CLIP_BY_KEY = Object.fromEntries(DEMO_CLIPS.map((c) => [c.key, c])) as Record<DemoVideoKey, (typeof DEMO_CLIPS)[number]>;

/** A YouTube video id from any common link shape, or null. */
export function youtubeId(link: string): string | null {
  const m = link.trim().match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export const isYoutube = (v: string) => /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(v);

export const youtubeThumb = (id: string) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;

/** Size after on-device compression (the UI promises −60%). */
export const compressedSize = (mb: number) => Math.max(0.1, Math.round(mb * 0.4 * 10) / 10);

export const fmtMb = (mb: number) => (mb >= 100 ? Math.round(mb).toString() : mb >= 10 ? mb.toFixed(0) : mb.toFixed(1));
