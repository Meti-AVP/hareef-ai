/**
 * Opportunities and clubs: pure helpers (no React).
 * Everything here is deterministic so the demo looks identical on every launch.
 */
import type { Href } from 'expo-router';

import { CLUBS } from '@/data/clubs';
import { GOV_BY_ID, POSITION_BY_ID } from '@/data/geo';
import { OPPORTUNITIES } from '@/data/opportunities';
import { PLAYERS } from '@/data/players';
import { groupAverage, PRO_THRESHOLD, SKILL_BY_ID } from '@/data/skills';
import { checkEligibility, daysLeft, type EligibilityReason, type usePlayer } from '@/store/selectors';
import type {
  Application, ApplicationStatus, Club, Governorate, L10n, Opportunity, Player, SkillGroup, SkillId, SkillRating,
} from '@/types';

export type PlayerState = ReturnType<typeof usePlayer>;

/** Demo "today" (matches selectors.ts). */
export const TODAY = new Date('2026-12-07T12:00:00');

/* ------------------------------------------------------------------ */
/* Seeded randomness                                                   */
/* ------------------------------------------------------------------ */

export function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32 */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/* ------------------------------------------------------------------ */
/* Opportunity labels                                                  */
/* ------------------------------------------------------------------ */

export const REGION_NAME: Record<Governorate['region'], L10n> = {
  greater_cairo: { ar: 'القاهرة الكبرى', en: 'Greater Cairo' },
  alexandria: { ar: 'الإسكندرية', en: 'Alexandria' },
  delta: { ar: 'الدلتا', en: 'the Delta' },
  canal: { ar: 'القناة', en: 'the Canal' },
  upper: { ar: 'الصعيد', en: 'Upper Egypt' },
  frontier: { ar: 'البحر الأحمر والحدود', en: 'Red Sea & frontier' },
};

export const REGION_ORDER: Governorate['region'][] = ['greater_cairo', 'alexandria', 'delta', 'canal', 'upper', 'frontier'];

/** Left-to-right embedding and its end: keeps a range of digits in order inside Arabic text. */
const LRE = String.fromCharCode(0x202a);
const PDF = String.fromCharCode(0x202c);

/** "2010" or "2010–2011". The range is wrapped in a left-to-right embedding so Arabic text does not flip it to "2011–2010". */
export const birthYearsText = (o: Opportunity) =>
  o.birthYears[0] === o.birthYears[1] ? `${o.birthYears[0]}` : `${LRE}${o.birthYears[0]}–${o.birthYears[1]}${PDF}`;

/** Titles are written "role — born …"; the role alone, for places where the birth years are shown as a tag. */
export const roleOf = (o: Opportunity): L10n => ({ ar: o.title.ar.split(' — ')[0], en: o.title.en.split(' — ')[0] });

export const isAllPositions = (o: Opportunity) => o.positions.length >= 11;

/** Geographic scope of an opportunity, in the current language. */
export function govScope(o: Opportunity, lang: 'ar' | 'en'): { all: boolean; text: string; count: number } {
  if (o.governorates === 'all') return { all: true, text: lang === 'ar' ? 'كل المحافظات' : 'All governorates', count: 27 };
  const govs = o.governorates.map((g) => GOV_BY_ID[g]).filter(Boolean);
  if (govs.length <= 2) return { all: false, text: govs.map((g) => g.name[lang]).join(lang === 'ar' ? ' و' : ' & '), count: govs.length };
  const counts = new Map<Governorate['region'], number>();
  govs.forEach((g) => counts.set(g.region, (counts.get(g.region) ?? 0) + 1));
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const dominant = sorted[0][1] / govs.length >= 0.7 ? [sorted[0][0]] : sorted.slice(0, 2).map((x) => x[0]);
  const names = dominant.map((r) => REGION_NAME[r][lang]).join(lang === 'ar' ? ' و' : ' & ');
  return { all: false, text: names, count: govs.length };
}

export function deadlineInfo(o: Opportunity) {
  const days = daysLeft(o.deadline);
  const closed = new Date(o.deadline + 'T23:59:59') < TODAY;
  return { days, closed, urgent: !closed && days <= 2 };
}

export const isOpen = (o: Opportunity) => !deadlineInfo(o).closed;

export const clubOpps = (clubId: string) => OPPORTUNITIES.filter((o) => o.clubId === clubId && isOpen(o));

/* ------------------------------------------------------------------ */
/* Matching                                                            */
/* ------------------------------------------------------------------ */

export const MATCH_REASONS: EligibilityReason[] = ['ok', 'quota', 'plus'];

export interface RankedOpp {
  o: Opportunity;
  reason: EligibilityReason;
  /** fits the player's age/position/region/division (whether or not they can apply right now) */
  fits: boolean;
  applied: boolean;
}

/** Fit test ignoring account state (profile/video/quota) — used to sort "for you" first. */
export function fitsPlayer(o: Opportunity, p: PlayerState) {
  const by = p.profile.birthYear;
  if (by != null && (by < o.birthYears[0] || by > o.birthYears[1])) return false;
  if (p.profile.division && p.profile.division !== o.division) return false;
  if (o.governorates !== 'all' && p.profile.governorateId && !o.governorates.includes(p.profile.governorateId)) return false;
  if (p.profile.positions.length && !p.profile.positions.some((x) => o.positions.includes(x))) return false;
  return true;
}

export function rankOpps(p: PlayerState, applications: Application[]): RankedOpp[] {
  const applied = new Set(applications.map((a) => a.opportunityId));
  return OPPORTUNITIES.map((o) => {
    const isApplied = applied.has(o.id);
    const reason = checkEligibility(o, p, { alreadyApplied: isApplied, today: TODAY });
    return { o, reason, applied: isApplied, fits: isApplied || fitsPlayer(o, p) };
  });
}

/**
 * How strongly an opportunity is "his": first position beats second, a club he follows beats one he does not,
 * a single birth year beats a range. Chooses the featured card and orders "for you".
 */
export function matchStrength(o: Opportunity, p: PlayerState, followed: string[]) {
  let s = 0;
  const first = p.profile.positions[0];
  if (first && o.positions.includes(first)) s += isAllPositions(o) ? 1 : 3;
  else if (p.profile.positions.some((x) => o.positions.includes(x))) s += 1;
  if (followed.includes(o.clubId)) s += 3;
  if (o.birthYears[0] === o.birthYears[1]) s += 1;
  return s;
}

const REASON_ORDER: Partial<Record<EligibilityReason, number>> = { ok: 0, quota: 1, plus: 2, video: 3, guardian: 3, profile: 3 };

/** Opportunities tab order: what he can apply to now, then what he can unlock, each by strength then deadline. */
export function sortForPlayer(list: RankedOpp[], p: PlayerState, followed: string[]) {
  return [...list].sort(
    (a, b) =>
      Number(b.fits) - Number(a.fits) ||
      (REASON_ORDER[a.reason] ?? 9) - (REASON_ORDER[b.reason] ?? 9) ||
      matchStrength(b.o, p, followed) - matchStrength(a.o, p, followed) ||
      a.o.deadline.localeCompare(b.o.deadline),
  );
}

/** Home carousel: opportunities the player can act on now (ok) or unlock (quota/plus). */
export function homeMatches(p: PlayerState, applications: Application[]) {
  return rankOpps(p, applications)
    .filter((r) => MATCH_REASONS.includes(r.reason))
    .sort((a, b) => Number(b.reason === 'ok') - Number(a.reason === 'ok') || a.o.deadline.localeCompare(b.o.deadline));
}

/* ------------------------------------------------------------------ */
/* Eligibility checklist                                               */
/* ------------------------------------------------------------------ */

export type CheckId = 'profile' | 'guardian' | 'age' | 'division' | 'region' | 'position' | 'video' | 'plus' | 'quota';
export interface CheckItem {
  id: CheckId;
  ok: boolean;
  /** 'route' = fixable in-app, 'explain' = a fact about the opportunity */
  kind: 'route' | 'explain';
  route?: Href;
  params: Record<string, string | number>;
}

export function buildChecklist(o: Opportunity, p: PlayerState, lang: 'ar' | 'en'): CheckItem[] {
  const items: CheckItem[] = [];
  const by = p.profile.birthYear;
  const videoRoute: Href =
    p.next.id === 'tag' || p.next.id === 'review' ? (p.next.route as Href) : '/upload';

  items.push({ id: 'profile', ok: p.basicComplete, kind: 'route', route: '/setup', params: {} });
  if (p.isMinor) items.push({ id: 'guardian', ok: p.guardianOk, kind: 'route', route: '/guardian', params: {} });
  items.push({
    id: 'age', ok: by != null && by >= o.birthYears[0] && by <= o.birthYears[1], kind: 'explain',
    params: { years: birthYearsText(o), mine: by ?? '—' },
  });
  items.push({
    id: 'division', ok: !p.profile.division || p.profile.division === o.division, kind: 'explain',
    params: { div: o.division === 'men' ? (lang === 'ar' ? 'رجالة' : "men's") : lang === 'ar' ? 'سيدات' : "women's" },
  });
  items.push({
    id: 'region',
    ok: o.governorates === 'all' || !p.profile.governorateId || o.governorates.includes(p.profile.governorateId),
    kind: 'explain',
    params: { scope: govScope(o, lang).text, mine: p.governorate ? p.governorate.name[lang] : '—' },
  });
  items.push({
    id: 'position', ok: !p.profile.positions.length || p.profile.positions.some((x) => o.positions.includes(x)), kind: 'explain',
    params: { list: isAllPositions(o) ? (lang === 'ar' ? 'كل المراكز' : 'all positions') : o.positions.map((x) => POSITION_BY_ID[x].name[lang]).join(lang === 'ar' ? '، ' : ', ') },
  });
  items.push({ id: 'video', ok: p.ratedMatchPosts.length > 0, kind: 'route', route: videoRoute, params: { n: p.ratedMatchPosts.length } });
  if (o.plusOnly) items.push({ id: 'plus', ok: p.isPlus, kind: 'route', route: '/plus', params: {} });
  items.push({
    id: 'quota', ok: p.quotaLeft > 0, kind: 'route', route: '/plus',
    params: { left: Number.isFinite(p.quotaLeft) ? p.quotaLeft : '∞' },
  });
  return items;
}

/* ------------------------------------------------------------------ */
/* Applications                                                        */
/* ------------------------------------------------------------------ */

export type TimelineKey = 'applied' | 'review' | 'shortlisted' | 'referred' | 'invited' | 'result';
export const TIMELINE: { key: TimelineKey; icon: string }[] = [
  { key: 'applied', icon: 'paperplane.fill' },
  { key: 'review', icon: 'eye.fill' },
  { key: 'shortlisted', icon: 'list.star' },
  { key: 'referred', icon: 'sparkles' },
  { key: 'invited', icon: 'calendar' },
  { key: 'result', icon: 'flag.checkered' },
];

export const STATUS_STEP: Record<ApplicationStatus, number> = {
  applied: 0, review: 1, shortlisted: 2, referred: 3, invited: 4, signed: 5, not_selected: 5,
};

export const STATUS_ICON: Record<ApplicationStatus, string> = {
  applied: 'paperplane.fill',
  review: 'eye.fill',
  shortlisted: 'list.star',
  referred: 'sparkles',
  invited: 'calendar',
  signed: 'signature',
  not_selected: 'arrow.uturn.backward',
};

export type Tone = 'neutral' | 'signal' | 'plus' | 'alert';
export const statusTone = (s: ApplicationStatus): Tone =>
  s === 'not_selected' ? 'alert' : s === 'applied' || s === 'review' ? 'neutral' : 'signal';

export const canCancel = (s: ApplicationStatus) => s === 'applied' || s === 'review';

/** Journey stage (0..5) for JourneyBar inside an application. */
export const journeyStageFor = (s: ApplicationStatus) => (s === 'signed' ? 5 : s === 'invited' ? 4 : 3);

/** Weakest rated skill (used as "main gap"). */
export function weakestSkill(skills: SkillRating[], line: PlayerState['line']): SkillId | undefined {
  const pool = skills.filter((s) => (line === 'gk' ? true : SKILL_BY_ID[s.skillId]?.group !== 'goalkeeper'));
  if (!pool.length) return undefined;
  return [...pool].sort((a, b) => a.value - b.value)[0].skillId;
}

/** Percentile among applicants (higher = better), derived from score + opportunity seed. */
export function estimatePercentile(score: number, oppId: string) {
  const r = rng(hashSeed(oppId + ':pct'))();
  return Math.round(clamp(score * 1.12 + (r - 0.5) * 10, 28, 96));
}

/** "Top X%" from a percentile. */
export const topPercent = (percentile: number) => Math.max(1, 100 - Math.round(percentile));

export interface CompareRow {
  group: SkillGroup;
  you: number;
  all: number;
  selected: number;
}

/** You vs all applicants vs selected players, per skill group (1–5). Deterministic per opportunity. */
export function comparison(oppId: string, skills: SkillRating[], line: PlayerState['line']): CompareRow[] {
  const groups: SkillGroup[] = line === 'gk' ? ['goalkeeper', 'physical', 'mental', 'defense'] : ['offense', 'defense', 'physical', 'mental'];
  const r = rng(hashSeed(oppId + ':cmp'));
  return groups.map((g) => {
    const you = groupAverage(skills, g) ?? 2.4;
    const all = clamp(2.75 + (r() - 0.5) * 0.7, 1.5, 4.2);
    const selected = clamp(Math.max(all + 0.6, 3.7 + (r() - 0.3) * 0.8), 2.5, 4.8);
    return { group: g, you: Math.round(you * 10) / 10, all: Math.round(all * 10) / 10, selected: Math.round(selected * 10) / 10 };
  });
}

/* ------------------------------------------------------------------ */
/* Player progress                                                     */
/* ------------------------------------------------------------------ */

/** Progress to the Pro level (0..1): 60% score, 40% rated match videos (RULE-07: ≥65 and ≥3 videos). */
export function proProgress(score: number, ratedVideos: number, level: number) {
  if (level >= 5) return 1;
  return Math.min(1, 0.6 * Math.min(1, score / PRO_THRESHOLD) + 0.4 * Math.min(1, ratedVideos / 3));
}

/* ------------------------------------------------------------------ */
/* Clubs                                                               */
/* ------------------------------------------------------------------ */

export const clubById = (id: string): Club | undefined => CLUBS.find((c) => c.id === id);

export const clubRegion = (c: Club): Governorate['region'] => GOV_BY_ID[c.governorateId]?.region ?? 'greater_cairo';

/** The club that runs the women's squad, and club ids data/players.ts still uses from before the real crests. */
const WOMEN_CLUB = 'degla';
const SIGNED_ALIAS: Record<string, string> = { delta_academy: 'degla', saeed_stars: 'mokawloon' };
const signedAt = (p: Player) => (p.signedWith ? (SIGNED_ALIAS[p.signedWith] ?? p.signedWith) : undefined);

export interface ReferredEntry {
  player: Player;
  signed: boolean;
}

/** Players shown on a club page: signed (stories) first, then a stable pick of referred players. */
export function referredPlayers(club: Club): ReferredEntry[] {
  const signed = PLAYERS.filter((p) => signedAt(p) === club.id).map((player) => ({ player, signed: true }));
  const rand = rng(hashSeed(club.id + ':ref'));
  const pool = PLAYERS.filter((p) => signedAt(p) !== club.id && (club.id === WOMEN_CLUB ? p.division === 'women' : p.division === 'men'))
    .map((p) => ({ p, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.p);
  const want = Math.max(0, Math.min(6, club.referredCount) - signed.length);
  return [...signed, ...pool.slice(0, want).map((player) => ({ player, signed: false }))];
}

/** Success stories for Home. */
export const STORIES = PLAYERS.filter((p) => p.story && p.signedWith);
