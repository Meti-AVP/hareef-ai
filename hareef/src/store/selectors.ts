import { useMemo } from 'react';

import { ageFromBirthYear, GOV_BY_ID, POSITION_BY_ID } from '@/data/geo';
import { CLUB_BY_ID } from '@/data/clubs';
import { computeScore, PRO_THRESHOLD, TALENT_THRESHOLD } from '@/data/skills';
import type { L10n, Level, Opportunity } from '@/types';
import { FREE_APPLICATIONS_PER_MONTH, useApp } from './index';

/** Derived player state used across the app. */
export function usePlayer() {
  const profile = useApp((s) => s.profile);
  const skills = useApp((s) => s.skills);
  const posts = useApp((s) => s.posts);
  const guardian = useApp((s) => s.guardian);
  const isPlus = useApp((s) => s.isPlus);
  const appliedThisMonth = useApp((s) => s.appliedThisMonth);
  const applications = useApp((s) => s.applications);

  return useMemo(() => {
    const age = profile.birthYear ? ageFromBirthYear(profile.birthYear) : undefined;
    const isMinor = age != null && age < 18;
    const line = profile.positions[0] ? POSITION_BY_ID[profile.positions[0]].line : 'mid';
    const ratedMatchPosts = posts.filter((p) => p.kind === 'match' && p.status === 'rated' && p.rating);
    const score = skills.length ? computeScore(skills, line) : 0;
    const basicComplete = !!(profile.name && profile.birthYear && profile.positions.length && profile.foot && profile.division && profile.governorateId);
    const guardianOk = !isMinor || guardian.status === 'approved';

    let level: Level = 1;
    if (basicComplete) level = 2;
    if (ratedMatchPosts.length >= 1) level = 3;
    if (ratedMatchPosts.length >= 2 && score >= TALENT_THRESHOLD) level = 4;
    if (ratedMatchPosts.length >= 3 && score >= PRO_THRESHOLD) level = 5;

    const ratedSkillsCount = skills.length;
    const quotaLeft = isPlus ? Infinity : Math.max(0, FREE_APPLICATIONS_PER_MONTH - appliedThisMonth);
    const pendingTag = posts.find((p) => p.status === 'needs_tag');
    const inReview = posts.find((p) => p.status === 'in_review' || p.status === 'processing' || p.status === 'tagging');

    /** The single "next step" shown on Home (docs/DESIGN.md §5.1). */
    type Step = { id: string; title: L10n; body: L10n; cta: L10n; route: string; icon: string };
    let next: Step;
    if (!basicComplete) {
      next = { id: 'profile', icon: 'person.crop.circle.badge.plus', route: '/setup',
        title: { ar: 'كمّل بروفايلك', en: 'Finish your profile' }, body: { ar: '6 أسئلة بسيطة وتبقى جاهز للأندية.', en: '6 quick questions and clubs can find you.' }, cta: { ar: 'كمّل دلوقتي', en: 'Continue' } };
    } else if (!guardianOk) {
      next = { id: 'guardian', icon: 'person.2.badge.key.fill', route: '/guardian',
        title: { ar: 'مستنيين موافقة ولي أمرك', en: 'Waiting for your guardian' }, body: { ar: 'بعد الموافقة هتقدر ترفع وتقدّم.', en: 'Once approved you can upload and apply.' }, cta: { ar: 'تابع الموافقة', en: 'Check status' } };
    } else if (pendingTag) {
      next = { id: 'tag', icon: 'scope', route: `/tagging/${pendingTag.id}`,
        title: { ar: 'علّم نفسك في الفيديو', en: 'Tag yourself in your video' }, body: { ar: 'دوسة واحدة والـ AI هيتابعك طول اللعبة.', en: 'One tap and the AI follows you through the play.' }, cta: { ar: 'علّم نفسك', en: 'Tag yourself' } };
    } else if (inReview) {
      next = { id: 'review', icon: 'hourglass', route: `/video/${inReview.id}`,
        title: { ar: 'فيديوك مع المحللين', en: 'Your video is with the analysts' }, body: { ar: 'هنبعتلك إشعار أول ما التقييم يخلص.', en: "We'll notify you as soon as it's rated." }, cta: { ar: 'تابع الفيديو', en: 'View video' } };
    } else if (!ratedMatchPosts.length) {
      next = { id: 'upload', icon: 'video.badge.plus', route: '/upload',
        title: { ar: 'ارفع أول فيديو ماتش', en: 'Upload your first match video' }, body: { ar: '3–5 دقايق من ماتش حقيقي وانت باين فيه.', en: '3–5 minutes of a real match where you are visible.' }, cta: { ar: 'ارفع فيديو', en: 'Upload video' } };
    } else {
      next = { id: 'apply', icon: 'flag.checkered', route: '/(tabs)/opportunities',
        title: { ar: 'فيه فرص مناسبة ليك', en: 'Opportunities match you' }, body: { ar: 'قدّم على فرصة وخلّي المحللين يرشّحوك.', en: 'Apply and let analysts refer you.' }, cta: { ar: 'شوف الفرص', en: 'See opportunities' } };
    }

    /** journey stage 0..4 (Profile, Video, Rating, Apply, Trial) */
    const stage = !basicComplete ? 0 : !posts.length ? 1 : !ratedMatchPosts.length ? 2 : !applications.length ? 3 : 4;

    return {
      profile, age, isMinor, guardianOk, line, score, level, ratedMatchPosts, ratedSkillsCount, isPlus, quotaLeft,
      basicComplete, next, stage, governorate: profile.governorateId ? GOV_BY_ID[profile.governorateId] : undefined,
    };
  }, [profile, skills, posts, guardian, isPlus, appliedThisMonth, applications]);
}

export type EligibilityReason = 'ok' | 'age' | 'division' | 'region' | 'position' | 'profile' | 'video' | 'guardian' | 'quota' | 'plus' | 'closed' | 'applied';

/** Server-style eligibility check for an opportunity (docs: BRD FR-OPP-03). */
export function checkEligibility(
  o: Opportunity,
  p: ReturnType<typeof usePlayer>,
  opts: { alreadyApplied: boolean; today?: Date },
): EligibilityReason {
  const today = opts.today ?? new Date('2026-12-07T12:00:00');
  if (opts.alreadyApplied) return 'applied';
  if (new Date(o.deadline + 'T23:59:59') < today) return 'closed';
  if (!p.basicComplete) return 'profile';
  if (!p.guardianOk) return 'guardian';
  const by = p.profile.birthYear!;
  if (by < o.birthYears[0] || by > o.birthYears[1]) return 'age';
  if (p.profile.division && p.profile.division !== o.division) return 'division';
  if (o.governorates !== 'all' && p.profile.governorateId && !o.governorates.includes(p.profile.governorateId)) return 'region';
  if (!p.profile.positions.some((x) => o.positions.includes(x))) return 'position';
  if (!p.ratedMatchPosts.length) return 'video';
  if (o.plusOnly && !p.isPlus) return 'plus';
  if (p.quotaLeft <= 0) return 'quota';
  return 'ok';
}

/** Days left until an ISO date (demo "today" = 2026-12-07). */
export function daysLeft(iso: string, today = new Date('2026-12-07T12:00:00')) {
  return Math.max(0, Math.ceil((new Date(iso + (iso.length === 10 ? 'T23:59:59' : '')).getTime() - today.getTime()) / 86400000));
}

export const clubOf = (o: Opportunity) => CLUB_BY_ID[o.clubId];

/** A post's caption in the reading language (demo posts carry both). */
export const captionOf = (post: { caption: string; captionEn?: string }, lang: 'ar' | 'en') => (lang === 'en' && post.captionEn) || post.caption;
