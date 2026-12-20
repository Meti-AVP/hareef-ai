/**
 * Video pipeline simulation (demo backend): resumable chunked upload → processing → (tag) → analyst rating.
 * Module-level so it keeps running while the player navigates anywhere in the app; the upload flow, the video
 * page and the reveal just observe `useUpload` and the store.
 */
import { POSITION_BY_ID } from '@/data/geo';
import { computeScore, PRO_THRESHOLD, SKILL_BY_ID, SKILLS, TALENT_THRESHOLD } from '@/data/skills';
import { delay, generateRating, mergeSkills, uploadVideo } from '@/services/api';
import { useApp } from '@/store';
import { haptic } from '@/theme';
import type { Level, Post, PostRating, SkillId, SkillRating } from '@/types';
import { toast } from '@/ui';
import { type UploadSource, useUpload } from './uploadStore';

/** inline bilingual copy outside React */
const say = (ar: string, en: string) => (useApp.getState().lang === 'ar' ? ar : en);

/* ───────────────────────── level snapshot (mirrors usePlayer in src/store/selectors.ts) ───────────────────────── */

export interface PlayerSnapshot {
  score: number;
  level: Level;
  ratedMatch: number;
}

export function playerSnapshot(s = useApp.getState()): PlayerSnapshot {
  const p = s.profile;
  const line = p.positions[0] ? POSITION_BY_ID[p.positions[0]].line : 'mid';
  const score = s.skills.length ? computeScore(s.skills, line) : 0;
  const ratedMatch = s.posts.filter((x) => x.kind === 'match' && x.status === 'rated' && x.rating).length;
  const basic = !!(p.name && p.birthYear && p.positions.length && p.foot && p.division && p.governorateId);
  let level: Level = 1;
  if (basic) level = 2;
  if (ratedMatch >= 1) level = 3;
  if (ratedMatch >= 2 && score >= TALENT_THRESHOLD) level = 4;
  if (ratedMatch >= 3 && score >= PRO_THRESHOLD) level = 5;
  return { score, level, ratedMatch };
}

/** What stands between the player and the next level. */
export function nextLevelGap(snap: PlayerSnapshot) {
  if (snap.level >= 5) return { target: 5 as Level, progress: 1, points: 0, videos: 0 };
  const target = (snap.level + 1) as Level;
  const needScore = target === 5 ? PRO_THRESHOLD : target === 4 ? TALENT_THRESHOLD : 0;
  const needVideos = target === 5 ? 3 : target === 4 ? 2 : target === 3 ? 1 : 0;
  const points = Math.max(0, needScore - snap.score);
  const videos = Math.max(0, needVideos - snap.ratedMatch);
  const progress = needScore ? Math.min(0.99, snap.score / needScore) : Math.min(0.99, snap.ratedMatch / Math.max(1, needVideos));
  return { target, progress, points, videos };
}

/** before/after snapshots captured when a rating lands — read by the reveal. */
export const revealMeta = new Map<string, { before: PlayerSnapshot; after: PlayerSnapshot }>();

/* ───────────────────────── upload engine ───────────────────────── */

let runId = 0;
const COMPRESS = 0.14;
const UPLOAD = 0.72; // share of the overall bar

export function startUpload(args: { postId: string; source: UploadSource; kind: 'match' | 'training'; sizeMb: number }) {
  const my = ++runId;
  const compressedMb = Math.max(0.1, Math.round(args.sizeMb * 0.4 * 10) / 10);
  useUpload.getState().set({
    phase: 'compressing', progress: 0, phaseProgress: 0, postId: args.postId, paused: false,
    source: args.source, kind: args.kind, sizeMb: args.sizeMb, compressedMb,
  });
  run(my, args).catch(() => {});
}

export function pauseUpload(paused: boolean) {
  useUpload.getState().set({ paused });
  haptic.tap();
}

/** Stops the pipeline and removes the half-uploaded post. */
export function cancelUpload() {
  const { postId } = useUpload.getState();
  runId++;
  if (postId) useApp.setState((s) => ({ posts: s.posts.filter((p) => p.id !== postId) }));
  useUpload.getState().reset();
}

async function run(my: number, args: { postId: string; source: UploadSource; kind: 'match' | 'training'; sizeMb: number }) {
  const U = () => useUpload.getState();
  const alive = () => my === runId;
  const holdWhilePaused = async () => {
    while (U().paused && alive()) await delay(200);
  };
  const app = useApp.getState();

  // 1 · compress on device
  const cSteps = 18;
  for (let i = 1; i <= cSteps; i++) {
    await holdWhilePaused();
    if (!alive()) return;
    await delay(95);
    U().set({ phaseProgress: i / cSteps, progress: (COMPRESS * i) / cSteps });
  }

  // 2 · resumable upload in 8 chunks (each chunk = one mock `uploadVideo` call)
  if (!alive()) return;
  U().set({ phase: 'uploading', phaseProgress: 0 });
  const chunks = 8;
  const totalMs = Math.min(7000, 3600 + args.sizeMb * 8);
  for (let c = 0; c < chunks; c++) {
    await holdWhilePaused();
    if (!alive()) return;
    let last = -1;
    try {
      await uploadVideo((p) => {
        if (!alive()) throw new Error('cancelled');
        const pp = (c + p) / chunks;
        if (pp - last >= 0.006 || p === 1) {
          last = pp;
          U().set({ phaseProgress: pp, progress: COMPRESS + UPLOAD * pp });
        }
      }, totalMs / chunks);
    } catch {
      return;
    }
  }

  // 3 · server processing (transcode, quality & match checks)
  if (!alive()) return;
  app.updatePost(args.postId, { status: 'processing' });
  U().set({ phase: 'processing', phaseProgress: 0 });
  const pSteps = 16;
  for (let i = 1; i <= pSteps; i++) {
    if (!alive()) return;
    await delay(110);
    U().set({ phaseProgress: i / pSteps, progress: COMPRESS + UPLOAD + ((1 - COMPRESS - UPLOAD) * i) / pSteps });
  }
  if (!alive()) return;
  finish(args);
}

function finish(args: { postId: string; source: UploadSource; kind: 'match' | 'training' }) {
  const app = useApp.getState();
  const { postId } = args;
  /** the upload flow is on screen: it hands over to the next step itself, so no toast and no "tag yourself" reminder */
  const quiet = useUpload.getState().watching;
  useUpload.getState().set({ phase: 'ready', progress: 1, phaseProgress: 1 });
  haptic.success();
  if (args.kind === 'training') {
    app.updatePost(postId, { status: 'rated' });
    app.pushNotification({
      kind: 'system', icon: 'checkmark.circle.fill', route: `/video/${postId}`,
      title: { ar: 'فيديو التمرين اتنشر', en: 'Training video published' },
      body: { ar: 'بقى ظاهر في بروفايلك. فيديوهات الماتشات بس هي اللي بتتقيّم.', en: 'It is on your profile now. Only match videos get rated.' },
    });
    if (!quiet) toast({ title: say('اتنشر في بروفايلك', 'Published on your profile'), message: say('فيديو التمرين بقى ظاهر للأندية.', 'Clubs can see your training clip now.') });
    return;
  }
  if (args.source === 'youtube') {
    app.updatePost(postId, { status: 'in_review' });
    scheduleRating(postId, 9000);
    app.pushNotification({
      kind: 'tagging', icon: 'video.fill', route: `/video/${postId}`,
      title: { ar: 'وصلنا فيديو يوتيوب', en: 'YouTube video received' },
      body: { ar: 'المحللين هيحددوا مكانك ويقيّموك. هنبلغك أول ما يخلص.', en: 'Analysts will locate you and rate you. We will notify you.' },
    });
    if (!quiet) toast({ title: say('وصلنا فيديو يوتيوب', 'YouTube video received'), message: say('المحللين هيقيّموه وهنبلّغك.', 'Analysts will rate it and we will let you know.') });
    return;
  }
  app.updatePost(postId, { status: 'needs_tag' });
  if (quiet) return;
  app.pushNotification({
    kind: 'tagging', icon: 'scope', route: `/tagging/${postId}`,
    title: { ar: 'فيديوك جاهز، علّم نفسك', en: 'Your video is ready, tag yourself' },
    body: { ar: 'دوسة واحدة والموديل هيتابعك طول اللعبة.', en: 'One tap and the model follows you through the play.' },
  });
  toast({ icon: 'scope', title: say('فيديوك جاهز', 'Your video is ready'), message: say('افتحه وعلّم نفسك بدوسة واحدة.', 'Open it and tag yourself with one tap.') });
}

/* ───────────────────────── analyst rating (simulated) ───────────────────────── */

const timers = new Map<string, ReturnType<typeof setTimeout>>();

export function scheduleRating(postId: string, ms = 8000) {
  if (timers.has(postId)) return;
  timers.set(
    postId,
    setTimeout(() => {
      timers.delete(postId);
      rateNow(postId);
    }, ms),
  );
}

/** Re-arms the simulated analyst for posts left "in review" (e.g. after an app reload). */
export function ensureRatingScheduled(postId: string, ms = 6000) {
  const p = useApp.getState().posts.find((x) => x.id === postId);
  if (p && p.status === 'in_review' && !p.rating && p.kind === 'match') scheduleRating(postId, ms);
}

export function isRatingPending(postId: string) {
  return timers.has(postId);
}

/** an ordinary rating never hands out a perfect mark: above 4.5 it is compressed, so it tops out at 4.8 */
const soften = (v: number) => (v > 4.5 ? Math.round((4.5 + (v - 4.5) * 0.6) * 10) / 10 : v);
const r1 = (v: number) => Math.round(v * 10) / 10;
let showcased = false;

/** the best mark of the showcase match, then the next ones: never tied at the top, never a perfect score */
const MARKS = [4.5, 4.3, 4.2, 4.1, 4.0, 4.0, 3.9, 3.9];

/**
 * The simulated analyst. The first rating of a session is the one an audience watches, so it is a strong match,
 * built rather than drawn: the two skills the player asked about plus the six where a good match moves his Score
 * most (his weak points in the groups his position weighs), each marked a little above his average, the best
 * taking 4.5 and the rest stepping down. The lift is raised until the Score gains four points (for the demo
 * player exactly the gap to Pro) and then trimmed back so it lands on it. Later ratings are ordinary.
 */
function demoRating(post: Post, current: SkillRating[], scoreBefore: number, line: 'gk' | 'def' | 'mid' | 'att'): PostRating {
  const ordinary = () => {
    const r = generateRating(post.skillsShown, current);
    const skills = r.skills.map((x) => ({ ...x, value: soften(x.value) }));
    return { ...r, skills, overall: r1(skills.reduce((a, b) => a + b.value, 0) / skills.length) };
  };
  if (showcased || !current.length) {
    showcased = true;
    return ordinary();
  }
  showcased = true;

  const by = new Map(current.map((x) => [x.skillId, x.value]));
  const base = (id: SkillId) => by.get(id) ?? 3.3;
  // how much each group counts for this position, read off the Score formula itself
  const groups = Array.from(new Set(SKILLS.map((x) => x.group)));
  const weight = new Map(groups.map((g) => [g, computeScore(SKILLS.map((x) => ({ skillId: x.id, value: x.group === g ? 5 : 1 })), line) / 100]));
  const size = new Map(groups.map((g) => [g, SKILLS.filter((x) => x.group === g).length]));
  const lever = (x: (typeof SKILLS)[number]) => ((weight.get(x.group) ?? 0) / (size.get(x.group) ?? 1)) * (4.5 - base(x.id));
  const shown = post.skillsShown.slice(0, 2);
  const extras = SKILLS.filter((x) => !shown.includes(x.id) && (weight.get(x.group) ?? 0) > 0)
    .sort((a, b) => lever(b) - lever(a))
    .slice(0, MARKS.length - shown.length)
    .map((x) => x.id);
  const ids = [...shown, ...extras].sort((a, b) => base(b) - base(a));
  const gainOf = (marks: Map<SkillId, number>) => computeScore(mergeSkills(current, ids.map((id) => ({ skillId: id, value: marks.get(id)! }))), line) - scoreBefore;

  const TARGET = 4;
  let marks: Map<SkillId, number> | null = null;
  for (let lift = 0.3; lift <= 2.2 && !marks; lift = r1(lift + 0.1)) {
    const m = new Map(ids.map((id, i) => [id, r1(Math.min(MARKS[i], base(id) + lift))] as const));
    let gain = gainOf(m);
    if (gain < TARGET) continue;
    // trim the lowest marks back, a tenth at a time, while the Score still gains its four points
    let moved = true;
    while (gain > TARGET && moved) {
      moved = false;
      for (const id of [...ids].reverse()) {
        const v = m.get(id)!;
        if (v <= base(id) + 0.1) continue;
        m.set(id, r1(v - 0.1));
        const g = gainOf(m);
        if (g >= TARGET) {
          gain = g;
          moved = true;
          if (gain === TARGET) break;
        } else m.set(id, v);
      }
    }
    marks = m;
  }
  if (!marks) return ordinary();
  const given = marks;

  const skills = ids.map((id) => ({ skillId: id, value: given.get(id)! })).sort((a, b) => b.value - a.value);
  const best = SKILL_BY_ID[skills[0].skillId].name;
  const worst = SKILL_BY_ID[skills[skills.length - 1].skillId].name;
  return {
    ...generateRating(post.skillsShown, current),
    skills,
    overall: r1(skills.reduce((a, b) => a + b.value, 0) / skills.length),
    note: {
      ar: `أقوى حاجة عندك في الفيديو ده ${best.ar}. ركّز الفترة الجاية على ${worst.ar}.`,
      en: `Your strongest skill in this video is ${best.en}. Focus next on ${worst.en}.`,
    },
  };
}

/**
 * The analyst's rating lands: the post becomes rated, the player's skills are merged, the reveal is armed.
 * `silent` = the caller is the reveal itself (opened before the simulated analyst finished), so no toast.
 */
export function rateNow(postId: string, opts: { silent?: boolean } = {}) {
  const pendingTimer = timers.get(postId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    timers.delete(postId);
  }
  const s = useApp.getState();
  const post = s.posts.find((p) => p.id === postId);
  if (!post || post.status !== 'in_review') return;
  const before = playerSnapshot(s);
  const rating = demoRating(post, s.skills, before.score, s.profile.positions[0] ? POSITION_BY_ID[s.profile.positions[0]].line : 'mid');
  s.updatePost(postId, { status: 'rated', rating });
  s.setSkills(mergeSkills(s.skills, rating.skills));
  const after = playerSnapshot(useApp.getState());
  revealMeta.set(postId, { before, after });
  useUpload.getState().set({ revealPostId: postId });
  s.pushNotification({
    kind: 'rating', icon: 'star.fill', route: `/reveal/${postId}`,
    title: { ar: 'فيديوك اتقيّم', en: 'Your video was rated' },
    body: { ar: 'المحلل خلّص تقييمك. افتح وشوف لحظة الكشف.', en: 'The analyst finished your rating. Open your reveal.' },
  });
  if (after.level > before.level) {
    s.pushNotification({
      kind: 'level', icon: 'crown.fill', route: '/levels',
      title: { ar: 'مبروك! مستوى جديد', en: 'Congrats! New level' },
      body: { ar: 'افتح لحظة الكشف وشوف مستواك الجديد.', en: 'Open your reveal to see your new level.' },
    });
  }
  if (!opts.silent) toast({ icon: 'star.fill', title: say('فيديوك اتقيّم', 'Your video was rated'), message: say('افتح وشوف لحظة الكشف.', 'Open it to see your reveal.') });
}
