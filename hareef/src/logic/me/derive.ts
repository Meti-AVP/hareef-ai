/**
 * Derived player analytics used by Me, Skills, Report and the player card (Agent D).
 * Pure functions — no React — so they can be memoized by callers.
 */
import { GROUPS, groupAverage, PRO_THRESHOLD, SKILL_BY_ID, SKILLS } from '@/data/skills';
import type { L10n, SkillGroup, SkillId, SkillRating } from '@/types';

export type Line = 'gk' | 'def' | 'mid' | 'att';

/** Pro baseline (65/100) expressed on the 1–5 rating scale. */
export const PRO_BASELINE_5 = 1 + (PRO_THRESHOLD / 100) * 4; // 3.6

/** Group averages (1–5). Missing groups are omitted. */
export function groupScores(skills: SkillRating[]): Partial<Record<SkillGroup, number>> {
  const out: Partial<Record<SkillGroup, number>> = {};
  GROUPS.forEach((g) => {
    const v = groupAverage(skills, g.id);
    if (v != null) out[g.id] = Math.round(v * 10) / 10;
  });
  return out;
}

/** Radar values: rated groups as-is; unrated groups drawn at 1 (floor). */
export function radarValues(skills: SkillRating[]) {
  const g = groupScores(skills);
  const out: Partial<Record<SkillGroup, number>> = {};
  GROUPS.forEach((x) => (out[x.id] = g[x.id] ?? 1));
  return out;
}

/** Pro baseline polygon: 3.6 on every group that counts for the player's line. */
export function proBaseline(line: Line): Partial<Record<SkillGroup, number>> {
  const out: Partial<Record<SkillGroup, number>> = {};
  GROUPS.forEach((g) => {
    const counts = line === 'gk' ? g.id !== 'offense' : g.id !== 'goalkeeper';
    out[g.id] = counts ? PRO_BASELINE_5 : 1;
  });
  return out;
}

const relevant = (s: SkillRating, line: Line) => (line === 'gk' ? true : SKILL_BY_ID[s.skillId]?.group !== 'goalkeeper');

export function strongest(skills: SkillRating[], line: Line, n = 3) {
  return [...skills].filter((s) => relevant(s, line)).sort((a, b) => b.value - a.value).slice(0, n);
}

export function gaps(skills: SkillRating[], line: Line, n = 3) {
  return [...skills].filter((s) => relevant(s, line)).sort((a, b) => a.value - b.value).slice(0, n);
}

/** Skills of one group sorted best → worst. */
export function skillsInGroup(skills: SkillRating[], group: SkillGroup) {
  return skills.filter((s) => SKILL_BY_ID[s.skillId]?.group === group).sort((a, b) => b.value - a.value);
}

/** Percentile (0–100, higher is better) among players of the same position & age (demo model). */
export function percentileOf(score: number) {
  if (!score) return 0;
  const p = 100 / (1 + Math.exp(-(score - 50) / 7));
  return Math.max(1, Math.min(99, Math.round(p)));
}

/** "Top X%" for the copy "انت ضمن أفضل X%". */
export function topPercent(score: number) {
  return Math.max(1, 100 - percentileOf(score));
}

/** Difference to the Pro threshold (positive = above). */
export function toPro(score: number) {
  return score - PRO_THRESHOLD;
}

/**
 * Card attributes (0-100), an original 6-stat layout derived from the 24 skills. A line that averages several
 * skills is not named after one of them (the card says "بالكورة 73" while Skills says "المراوغة 83").
 */
export const CARD_STATS: { key: string; label: L10n; skills: SkillId[] }[] = [
  { key: 'spd', label: { ar: 'انطلاق', en: 'PAC' }, skills: ['speed', 'agility', 'change_pace'] },
  { key: 'drb', label: { ar: 'بالكورة', en: 'BAL' }, skills: ['dribbling', 'one_v_one', 'ball_carrying', 'ball_control'] },
  { key: 'sht', label: { ar: 'تسديد', en: 'SHT' }, skills: ['finishing'] },
  { key: 'pas', label: { ar: 'تمرير', en: 'PAS' }, skills: ['ground_pass', 'long_pass'] },
  { key: 'def', label: { ar: 'دفاع', en: 'DEF' }, skills: ['tackle', 'interception', 'duel', 'pressing', 'cover', 'aerial'] },
  { key: 'phy', label: { ar: 'قوة', en: 'PWR' }, skills: ['strength', 'endurance', 'aerial'] },
];

const GK_STATS: { key: string; label: L10n; skills: SkillId[] }[] = [
  { key: 'sav', label: { ar: 'تصدّي', en: 'SAV' }, skills: ['gk_saves'] },
  { key: 'clr', label: { ar: 'إبعاد', en: 'CLR' }, skills: ['gk_clearance'] },
  { key: 'dis', label: { ar: 'توزيع', en: 'DIS' }, skills: ['gk_distribution'] },
  { key: 'agi', label: { ar: 'رشاقة', en: 'AGI' }, skills: ['agility', 'speed'] },
  { key: 'rd', label: { ar: 'قراءة', en: 'READ' }, skills: ['game_reading', 'commitment'] },
  { key: 'phy', label: { ar: 'بدني', en: 'PHY' }, skills: ['strength', 'endurance', 'aerial'] },
];

/** 1–5 rating → 0–99 card number. */
/** Card stats use the same 0-100 scale as the Skills screen. */
export const toCard = (v: number) => Math.round(((Math.max(1, Math.min(5, v)) - 1) / 4) * 100);

export function cardStats(skills: SkillRating[], line: Line) {
  const by = new Map(skills.map((s) => [s.skillId, s.value]));
  const defs = line === 'gk' ? GK_STATS : CARD_STATS;
  return defs.map((d) => {
    const vals = d.skills.map((id) => by.get(id)).filter((v): v is number => v != null);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    return { key: d.key, label: d.label, value: vals.length ? toCard(avg) : 0 };
  });
}

/** Market value estimate (demo model). Range in EGP + potential at U20. Requires score & height. */
export function marketValue(score: number, age?: number, heightCm?: number) {
  if (!score || !age) return null;
  const base = Math.max(0, score - 35) ** 1.9 * 260; // 68 → ~200k
  const youth = age <= 16 ? 1.25 : age <= 18 ? 1.1 : 1;
  const h = heightCm ? 1 + Math.max(-0.08, Math.min(0.08, (heightCm - 172) / 200)) : 1;
  const mid = base * youth * h;
  const round = (n: number) => Math.round(n / 5000) * 5000;
  return { low: round(mid * 0.8), high: round(mid * 1.25), u20: round(mid * (age <= 16 ? 3.4 : 2.2)) };
}

/** Compact EGP format: 215000 → "215K", 1200000 → "1.2M". */
export function egpShort(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
}

/** Deterministic share code like "KSH-7Q4M-2010". */
export function shareCode(username: string, birthYear?: number) {
  let h = 2166136261;
  for (let i = 0; i < username.length; i++) {
    h ^= username.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const alpha = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  let x = h >>> 0;
  for (let i = 0; i < 4; i++) {
    code += alpha[x % alpha.length];
    x = Math.floor(x / alpha.length) + 7919 * (i + 1);
  }
  return `KSH-${code}-${birthYear ?? '0000'}`;
}

/** Deterministic QR-like bit matrix (n×n) from a string; three finder squares in the corners. */
export function codeMatrix(seed: string, n = 21) {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let s = h >>> 0 || 1;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  const m: boolean[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() > 0.52));
  const finder = (r0: number, c0: number) => {
    for (let r = -1; r < 8; r++)
      for (let c = -1; c < 8; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        m[rr][cc] = r >= 0 && r <= 6 && c >= 0 && c <= 6 ? edge || core : false;
      }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);
  return m;
}

/** Number of skills that count (outfield 21, keeper 24). */
export const skillsTotal = (line: Line) => (line === 'gk' ? SKILLS.length : SKILLS.filter((s) => s.group !== 'goalkeeper').length);

/** Scouting report eligibility (RULE-09). */
export const REPORT_MIN_SKILLS = 12;
