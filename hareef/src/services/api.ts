/**
 * Mock backend (DEMO). Every call resolves with realistic latency so the UX
 * (skeletons, progress, optimistic states) can be demoed exactly like production.
 */
import { SKILLS } from '@/data/skills';
import type { PostRating, SkillId, SkillRating } from '@/types';

export const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Latency profile: fast reads, slower writes. */
export const latency = { read: 650, write: 900, otp: 1200 };

/** Demo OTP code accepted by the mock auth service. */
export const DEMO_OTP = '123456';

export async function requestOtp(_phone: string, _channel: 'whatsapp' | 'sms') {
  await delay(latency.otp);
  return { ok: true, expiresIn: 60 };
}

export async function verifyOtp(code: string) {
  await delay(latency.write);
  return { ok: code === DEMO_OTP };
}

/** Simulates a chunked, resumable upload. Calls onProgress 0..1. */
export async function uploadVideo(onProgress: (p: number) => void, totalMs = 4200) {
  const steps = 40;
  for (let i = 1; i <= steps; i++) {
    await delay(totalMs / steps);
    onProgress(i / steps);
  }
  return { ok: true };
}

/** Generates an analyst rating around the player's current skills (or a base). */
export function generateRating(
  shown: SkillId[],
  current: SkillRating[],
  opts: { boost?: number; analyst?: PostRating['analyst'] } = {},
): PostRating {
  const by = Object.fromEntries(current.map((s) => [s.skillId, s.value]));
  const pool = SKILLS.filter((s) => s.group !== 'goalkeeper').map((s) => s.id);
  const picked = Array.from(new Set([...shown, ...pool.sort(() => Math.random() - 0.5).slice(0, 6 - Math.min(shown.length, 2))]));
  const skills = picked.map((id) => {
    const base = by[id] ?? 3.3;
    const v = Math.min(5, Math.max(1.5, base + (opts.boost ?? 0.15) + (Math.random() - 0.4) * 0.5));
    return { skillId: id, value: Math.round(v * 10) / 10 };
  });
  const overall = Math.round((skills.reduce((a, b) => a + b.value, 0) / skills.length) * 10) / 10;
  const best = [...skills].sort((a, b) => b.value - a.value)[0];
  const worst = [...skills].sort((a, b) => a.value - b.value)[0];
  const name = (id: SkillId) => SKILLS.find((s) => s.id === id)!.name;
  return {
    overall,
    skills,
    analyst: opts.analyst ?? { ar: 'كابتن هشام فؤاد · محلل معتمد (CAF C)', en: 'Coach Hesham Fouad · Certified analyst (CAF C)' },
    note: {
      ar: `أقوى حاجة عندك في الفيديو ده ${name(best.skillId).ar}. ركّز الفترة الجاية على ${name(worst.skillId).ar}.`,
      en: `Your strongest skill in this video is ${name(best.skillId).en}. Focus next on ${name(worst.skillId).en}.`,
    },
    ratedAt: new Date().toISOString(),
  };
}

/** Merge new ratings into the player's aggregate (moving average). */
export function mergeSkills(current: SkillRating[], incoming: SkillRating[]): SkillRating[] {
  const map = new Map(current.map((s) => [s.skillId, s.value]));
  incoming.forEach((s) => {
    const prev = map.get(s.skillId);
    map.set(s.skillId, prev == null ? s.value : Math.round(((prev * 2 + s.value) / 3) * 10) / 10);
  });
  return Array.from(map.entries()).map(([skillId, value]) => ({ skillId, value }));
}
