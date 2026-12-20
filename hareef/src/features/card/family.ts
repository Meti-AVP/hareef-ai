import type { L10n } from '@/types';
import type { CardFamily, CardMetal, FamilyPick } from './types';

/** Level metal by Score band. */
export const metalFor = (score: number): CardMetal => (score >= 65 ? 'gold' : score >= 50 ? 'silver' : 'copper');

export interface FamilyInput {
  /** the Score now (0-99) */
  score: number;
  /** the Score at the previous rating (null/undefined for a first rating) */
  before?: number | null;
  /** the analyst's overall rating of the match, out of 5 */
  overall?: number | null;
  /** a club shortlisted him (an application reached "shortlisted") */
  shortlisted?: boolean;
  /** an analyst confirmed the rating */
  confirmed?: boolean;
}

/**
 * The card family a person has earned (DIRECTION section 3).
 * Priority when several apply: Elite > Scout's eye > Match star > Rising > Level.
 */
export function familyFor({ score, before, overall, shortlisted, confirmed }: FamilyInput): FamilyPick {
  if (score >= 80 && confirmed) return { family: 'elite' };
  if (shortlisted) return { family: 'scout' };
  if (overall != null && overall >= 4.5) return { family: 'match' };
  if (before != null && score - before >= 5) return { family: 'rising' };
  return { family: 'level', metal: metalFor(score) };
}

/** Rank for comparing two picks (an upgrade lands only on a higher one). */
export function familyRank(p: FamilyPick): number {
  const base = { level: 0, rising: 10, match: 20, scout: 30, elite: 40 }[p.family];
  return base + (p.family === 'level' ? { copper: 0, silver: 1, gold: 2 }[p.metal ?? 'copper'] : 0);
}

export const FAMILY_INFO: Record<CardFamily, { name: L10n; latin: string; rule: L10n }> = {
  level: { name: { ar: 'المستوى', en: 'Level' }, latin: 'LEVEL', rule: { ar: 'لكل لاعب، حسب السكور', en: 'Everyone, by Score band' } },
  rising: { name: { ar: 'صاعد', en: 'Rising' }, latin: 'RISING', rule: { ar: 'السكور طلع 5 نقط أو أكتر', en: 'Score up 5 or more since last time' } },
  match: { name: { ar: 'نجم الماتش', en: 'Match star' }, latin: 'MATCH STAR', rule: { ar: 'المحلل قيّم الماتش 4.5 من 5 أو أعلى', en: 'Analyst rated the match 4.5 of 5 or more' } },
  scout: { name: { ar: 'عين الكشاف', en: "Scout's eye" }, latin: "SCOUT'S EYE", rule: { ar: 'نادي حطّه في القائمة المختصرة', en: 'A club shortlisted him' } },
  elite: { name: { ar: 'حرّيف', en: 'Hareef elite' }, latin: 'HAREEF ELITE', rule: { ar: 'سكور 80 أو أكتر، والمحلل أكّده', en: 'Score 80+ and confirmed by an analyst' } },
};

export const METAL_INFO: Record<CardMetal, { name: L10n; latin: string; band: string }> = {
  copper: { name: { ar: 'نحاسي', en: 'Copper' }, latin: 'COPPER', band: '0-49' },
  silver: { name: { ar: 'فضي', en: 'Silver' }, latin: 'SILVER', band: '50-64' },
  gold: { name: { ar: 'ذهبي', en: 'Gold' }, latin: 'GOLD', band: '65+' },
};
