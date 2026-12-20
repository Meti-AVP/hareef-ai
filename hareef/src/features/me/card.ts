import { useMemo } from 'react';

import { CLUB_LOGO } from '@/data/clubMedia';
import { GOV_BY_ID, POSITION_BY_ID } from '@/data/geo';
import { type CardData, type FamilyPick, familyFor } from '@/features/card';
import { usePhotoArt, withPhoto } from '@/features/photo/store';
import { useI18n } from '@/i18n';
import { cardStats } from '@/logic/me/derive';
import { useApp } from '@/store';
import type { Profile } from '@/store';
import { usePlayer } from '@/store/selectors';
import type { Application, L10n, SkillRating } from '@/types';
import { FIGURE_STAND } from './art';

/** a club took him past the first look: his card is a Scout's Eye */
const SHORTLISTED = new Set<Application['status']>(['shortlisted', 'referred', 'invited', 'signed']);
export const isShortlisted = (apps: Application[]) => apps.some((a) => SHORTLISTED.has(a.status));

/** The crest of a club we know by its Arabic name; youth centres and small academies have none. */
export function clubCrest(name?: string): number | undefined {
  if (!name) return undefined;
  const known: Record<string, string> = { 'الأهلي': 'ahly', 'الزمالك': 'zamalek', 'بيراميدز': 'pyramids', 'الإسماعيلي': 'ismaily', 'المصري': 'masry', 'سموحة': 'smouha', 'زد': 'zed' };
  const id = known[name.trim()];
  return id ? CLUB_LOGO[id] : undefined;
}

/** What his card says, in the reading language, at a given Score. The art is the athlete figure (see withPhoto). */
export function cardDataFor(o: { profile: Profile; skills: SkillRating[]; score: number; L: (v: L10n) => string; tx: (ar: string, en: string) => string; lang: string }): CardData {
  const { profile, skills, score, L, tx, lang } = o;
  const posId = profile.positions[0];
  const pos = posId ? POSITION_BY_ID[posId] : undefined;
  const gov = profile.governorateId ? GOV_BY_ID[profile.governorateId] : undefined;
  return {
    score,
    position: { code: posId ?? 'CM', label: pos ? L(pos.name) : tx('لاعب', 'Player') },
    positions: profile.positions.slice(1, 4),
    name: (lang === 'en' ? profile.nameEn : undefined) || profile.name || tx('لاعب حرّيف', 'Hareef player'),
    stats: cardStats(skills, pos?.line ?? 'mid').map((s) => ({ label: L(s.label), value: s.value })),
    crest: clubCrest(profile.currentClub),
    governorate: gov ? L(gov.name) : '',
    art: FIGURE_STAND.src as number,
  };
}

/**
 * His card as it stands today: the data and the family he holds (docs/DIRECTION_1219.md section 3). The art is his
 * card photo when he made one (features/photo), otherwise the athlete figure.
 */
export function usePlayerCard(): { data: CardData; pick: FamilyPick } {
  const { L, tx, lang } = useI18n();
  const p = usePlayer();
  const skills = useApp((s) => s.skills);
  const applications = useApp((s) => s.applications);
  const posts = useApp((s) => s.posts);
  const photo = usePhotoArt();
  return useMemo(() => {
    const rated = posts.filter((x) => x.status === 'rated' && x.rating).sort((a, b) => (b.rating!.ratedAt > a.rating!.ratedAt ? 1 : -1));
    const data = withPhoto(cardDataFor({ profile: p.profile, skills, score: p.score, L, tx, lang }), photo);
    const pick = familyFor({ score: p.score, overall: rated[0]?.rating?.overall, shortlisted: isShortlisted(applications), confirmed: rated.length > 0 });
    return { data, pick };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.profile, p.score, skills, applications, posts, lang, photo]);
}
