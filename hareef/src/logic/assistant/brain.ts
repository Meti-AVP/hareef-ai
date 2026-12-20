/**
 * The Hareef assistant's brain.
 *
 * Offline by default: intent matching over the FAQ + the live app state, so answers are specific
 * ("your video 'X' was rated 3.9…"). Optional online mode: if EXPO_PUBLIC_ANTHROPIC_API_KEY is set
 * (DEMO ONLY — a key in the client is visible to anyone; production must proxy through a backend),
 * the Claude Messages API answers with the same FAQ + state as context. Any failure falls back offline.
 */
import { CLUB_BY_ID } from '@/data/clubs';
import { FAQ, TIPS } from '@/data/content';
import { OPP_BY_ID } from '@/data/opportunities';
import { LEVELS, PRO_THRESHOLD, SKILL_BY_ID } from '@/data/skills';
import { FREE_APPLICATIONS_PER_MONTH } from '@/store';
import type { Application, ApplicationStatus, ChatMessage, DismissReason, Guardian, L10n, Lang, Level, Post, SkillRating } from '@/types';
import { REPORT_MIN_SKILLS } from '@/logic/me/derive';

export interface BrainContext {
  lang: Lang;
  firstName: string;
  isMinor: boolean;
  isPlus: boolean;
  level: Level;
  score: number;
  quotaLeft: number;
  posts: Post[];
  applications: Application[];
  guardian: Guardian;
  skills: SkillRating[];
  footRightPct?: number;
}

export interface BrainAnswer {
  text: string;
  intent: string;
  source: 'offline' | 'claude';
  /** the brain thinks a human should take over (abuse, scam, unknown) */
  escalate?: boolean;
}

/* ───────────────────────────── text helpers ───────────────────────────── */

/** Normalise Arabic/English for keyword matching (alef forms, taa marbuta, diacritics, case). */
export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[؟?!.,،]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Keyword hit length (0 = miss). Short Latin words must match whole words ("hi" ≠ "this"). */
function hit(q: string, word: string) {
  const w = norm(word);
  if (/^[a-z' ]+$/.test(w) && w.length <= 4) return ` ${q} `.includes(` ${w} `) ? w.length : 0;
  return q.includes(w) ? w.length : 0;
}
const pick = (lang: Lang, v: L10n) => v[lang];

const STATUS: Record<ApplicationStatus, L10n> = {
  applied: { ar: 'اتبعت', en: 'submitted' },
  review: { ar: 'تحت المراجعة', en: 'under review' },
  shortlisted: { ar: 'في القائمة المختصرة', en: 'shortlisted' },
  referred: { ar: 'اترشّحت للنادي', en: 'referred to the club' },
  invited: { ar: 'معزوم على اختبار', en: 'invited to a trial' },
  signed: { ar: 'اتعاقدت', en: 'signed' },
  not_selected: { ar: 'متختارتش المرة دي', en: 'not selected this time' },
};

const DISMISS: Record<DismissReason, { why: L10n; fix: L10n }> = {
  not_identifiable: { why: { ar: 'المحللين ماعرفوش يحددوك في الفيديو', en: 'analysts could not tell which player you are' }, fix: { ar: 'افتح الفيديو ودوس **علّم نفسك**', en: 'open the video and tap **Tag yourself**' } },
  low_quality: { why: { ar: 'جودة الفيديو كانت ضعيفة', en: 'the video quality was too low' }, fix: { ar: 'صوّر بالعرض ومن مكان عالي وارفعه تاني', en: 'film landscape from higher up and re-upload' } },
  not_enough_actions: { why: { ar: 'مفيش لعب كفاية يبيّن مهاراتك', en: 'there was not enough play to assess' }, fix: { ar: 'ارفع 3–5 دقايق من ماتش', en: 'upload 3–5 minutes of a match' } },
  not_a_match: { why: { ar: 'الفيديو مش ماتش حقيقي', en: 'it was not a real match' }, fix: { ar: 'ارفع فيديو من ماتش رسمي أو دورة', en: 'upload footage from a real match' } },
};

/* ───────────────────────────── offline brain ───────────────────────────── */

type Intent = { id: string; words: string[]; answer: (c: BrainContext, q: string) => string; escalate?: boolean };

const ar = (c: BrainContext) => c.lang === 'ar';
const faq = (c: BrainContext, key: string) => {
  const f = FAQ.find((x) => x.q.some((w) => norm(w) === norm(key)));
  return f ? pick(c.lang, f.a) : '';
};
const skillName = (c: BrainContext, id: SkillRating['skillId']) => pick(c.lang, SKILL_BY_ID[id].name);

const INTENTS: Intent[] = [
  {
    id: 'safety',
    escalate: true,
    words: ['تحرش', 'ابتزاز', 'هددني', 'بيهددني', 'ضربني', 'اذاني', 'abuse', 'harass', 'threat', 'blackmail', 'hurt me'],
    answer: (c) =>
      ar(c)
        ? ' **سلامتك أهم حاجة.** لو حد بيضايقك أو بيهددك:\n1. ماترُدش عليه وماتبعتلوش أي حاجة.\n2. قول لحد كبير بتثق فيه (بابا، ماما، المدرب).\n3. دوس **كلّم حد من الفريق** تحت — حد من حرّيف هيتابع معاك فوراً.'
        : ' **Your safety comes first.** If someone is bothering or threatening you:\n1. Do not reply or send them anything.\n2. Tell an adult you trust (parent, coach).\n3. Tap **Talk to the team** below — someone from Hareef will follow up right away.',
  },
  {
    id: 'scam',
    escalate: true,
    words: ['نصب', 'وسيط', 'سمسار', 'طلب فلوس', 'عايز فلوس', 'ادفع لحد', 'scam', 'agent asked', 'pay someone'],
    answer: (c) => faq(c, 'نصب'),
  },
  {
    id: 'rejected',
    words: ['اترفض', 'رفض', 'مرفوض', 'متقيمش', 'ماتقيمش', 'rejected', 'dismiss', "can't be rated", 'cant be rated'],
    answer: (c) => {
      const d = c.posts.find((p) => p.status === 'dismissed');
      if (d && d.dismissReason) {
        const r = DISMISS[d.dismissReason];
        return ar(c)
          ? `فيديوك **«${d.caption}»** متقيّمش لأن ${pick(c.lang, r.why)}.\n\n**الحل:** ${pick(c.lang, r.fix)}.\n\nلو شايف إن ده غلط، تقدر تطلب مراجعة من صفحة الفيديو مرة واحدة.`
          : `Your video **“${d.caption}”** wasn't rated because ${pick(c.lang, r.why)}.\n\n**Fix:** ${pick(c.lang, r.fix)}.\n\nIf you think it's a mistake, you can challenge it once from the video page.`;
      }
      return (ar(c) ? 'خبر حلو: **مفيش ولا فيديو مرفوض عندك**\n\nبس للعلم، ' : 'Good news: **none of your videos were dismissed**\n\nFor reference, ') + faq(c, 'رفض');
    },
  },
  {
    id: 'tag',
    words: ['اعلم', 'علم نفسي', 'اعلم نفسي', 'تاج', 'tag', 'tagging', 'ai يتابعني'],
    answer: (c) => {
      const p = c.posts.find((x) => x.status === 'needs_tag');
      const lead = p
        ? ar(c)
          ? `عندك فيديو **«${p.caption}»** مستني تعلّم نفسك فيه — من غير كده المحللين مش هيعرفوك.\n\n`
          : `Your video **“${p.caption}”** is waiting for you to tag yourself — analysts can't find you without it.\n\n`
        : '';
      return lead + faq(c, 'tag');
    },
  },
  {
    id: 'rating',
    words: ['تقييم', 'اتقيم', 'هيتقيم', 'امتى', 'المحللين', 'rating', 'rated', 'when will', 'analyst'],
    answer: (c) => {
      const review = c.posts.find((p) => ['in_review', 'processing', 'tagging'].includes(p.status));
      const rated = c.posts.filter((p) => p.rating).sort((a, b) => +new Date(b.rating!.ratedAt) - +new Date(a.rating!.ratedAt))[0];
      const parts: string[] = [];
      if (review) {
        parts.push(
          ar(c)
            ? `فيديوك **«${review.caption}»** مع المحللين دلوقتي — التقييم بياخد أقل من **72 ساعة**${c.isPlus ? ' (وانت بلس: أقل من **24 ساعة**)' : ''}.`
            : `Your video **“${review.caption}”** is with the analysts now — ratings take under **72 hours**${c.isPlus ? ' (as Plus: under **24 hours**)' : ''}.`,
        );
      }
      if (rated?.rating) {
        const best = [...rated.rating.skills].sort((a, b) => b.value - a.value)[0];
        parts.push(
          ar(c)
            ? `آخر تقييم: فيديوك **«${rated.caption}»** اتقيّم **${rated.rating.overall.toFixed(1)}** من 5، وأحسن مهارة كانت **${skillName(c, best.skillId)} ${best.value.toFixed(1)}**.`
            : `Latest rating: **“${rated.caption}”** got **${rated.rating.overall.toFixed(1)}** / 5, best skill **${skillName(c, best.skillId)} ${best.value.toFixed(1)}**.`,
        );
      }
      if (!parts.length) {
        parts.push(ar(c) ? 'لسه مفيش فيديو اتقيّم. ارفع **3–5 دقايق من ماتش** وعلّم نفسك فيه، والمحللين هيقيّموه.' : 'No rated video yet. Upload **3–5 minutes of a match**, tag yourself, and analysts will rate it.');
      }
      return parts.join('\n\n');
    },
  },
  {
    id: 'applications',
    words: ['تقديماتي', 'حالة التقديم', 'اترشحت', 'وصل لفين', 'my applications', 'application status', 'status'],
    answer: (c) => appsSummary(c) || faq(c, 'apply'),
  },
  {
    id: 'apply',
    words: ['اقدم', 'تقديم', 'فرصه', 'فرص', 'اختبار', 'apply', 'opportunity', 'trial'],
    answer: (c) => {
      const quota = c.isPlus
        ? ar(c) ? 'انت **بلس** — تقديماتك **مفتوحة بلا حدود**' : 'You are **Plus** — **unlimited** applications'
        : ar(c)
          ? `فاضلك **${c.quotaLeft} من ${FREE_APPLICATIONS_PER_MONTH}** تقديمات الشهر ده.`
          : `You have **${c.quotaLeft} of ${FREE_APPLICATIONS_PER_MONTH}** applications left this month.`;
      const apps = appsSummary(c);
      return `${faq(c, 'apply')}\n\n${quota}${apps ? `\n\n${apps}` : ''}`;
    },
  },
  {
    id: 'score',
    words: ['سكور', 'مستوي', 'محترف', 'موهبه', 'نقط', 'score', 'level', 'pro', 'talent'],
    answer: (c) => {
      const lv = pick(c.lang, LEVELS[c.level - 1].name);
      const rated = c.posts.filter((p) => p.kind === 'match' && p.rating).length;
      const next =
        c.level < 5
          ? c.level === 4
            ? ar(c)
              ? `علشان توصل **محترف**: محتاج **${Math.max(0, 3 - rated)}** فيديو ماتش كمان يتقيّم${c.score >= PRO_THRESHOLD ? ' — وسكورك فوق 65 بالفعل' : ` وسكور **${PRO_THRESHOLD}+** (ناقصك ${PRO_THRESHOLD - c.score} نقطة)`}.`
              : `To reach **Pro** you need **${Math.max(0, 3 - rated)}** more rated match video${c.score >= PRO_THRESHOLD ? ' — your score is already above 65' : ` and a **${PRO_THRESHOLD}+** score (${PRO_THRESHOLD - c.score} to go)`}.`
            : ar(c)
              ? `المستوى الجاي: **${pick(c.lang, LEVELS[c.level].name)}** — ${pick(c.lang, LEVELS[c.level].rule)}.`
              : `Next level: **${pick(c.lang, LEVELS[c.level].name)}** — ${pick(c.lang, LEVELS[c.level].rule)}.`
          : ar(c) ? 'انت في أعلى مستوى' : 'You are at the top level';
      return ar(c)
        ? `سكورك دلوقتي **${c.score}** ومستواك **${lv}**.\n\n${next}\n\n**سكور حرّيف** بيتحسب من تقييم المحللين لـ 24 مهارة، ووزن كل مهارة بيختلف حسب مركزك.`
        : `Your score is **${c.score}** and your level is **${lv}**.\n\n${next}\n\nThe **Hareef Score** comes from analyst ratings of 24 skills, weighted by your position.`;
    },
  },
  {
    id: 'improve',
    words: ['اتحسن', 'اطور', 'نصيحه', 'ضعف', 'اتمرن', 'تمرين', 'improve', 'weak', 'train', 'tips', 'better'],
    answer: (c) => {
      const outfield = c.skills.filter((s) => SKILL_BY_ID[s.skillId]?.group !== 'goalkeeper');
      const weak = [...outfield].sort((a, b) => a.value - b.value).slice(0, 2);
      if (!weak.length) return ar(c) ? 'أول ما فيديوك يتقيّم هقولك بالظبط تشتغل على إيه' : "Once your first video is rated I'll tell you exactly what to work on";
      const tip = TIPS.find((t) => weak.some((w) => w.skillId === t.skillId));
      const list = weak.map((w) => `- **${skillName(c, w.skillId)}** (${w.value.toFixed(1)})`).join('\n');
      return ar(c)
        ? `أكتر حاجتين محتاج تشتغل عليهم:\n${list}\n\n${tip ? `ابدأ بفيديو **«${pick(c.lang, tip.title)}»** في مكتبة النصايح (${tip.minutes} دقايق)${tip.plusOnly && !c.isPlus ? ' — متاح مع بلس' : ''}.` : 'افتح مكتبة النصايح وهتلاقي تمارين لكل مهارة.'}`
        : `The two things to work on most:\n${list}\n\n${tip ? `Start with **“${pick(c.lang, tip.title)}”** in the tips library (${tip.minutes} min)${tip.plusOnly && !c.isPlus ? ' — Plus only' : ''}.` : 'Open the tips library for drills for every skill.'}`;
    },
  },
  {
    id: 'foot',
    words: ['رجلي', 'الشمال', 'اليمين', 'رجل ضعيفه', 'foot', 'left foot', 'right foot', 'weak foot'],
    answer: (c) => {
      if (c.footRightPct == null) return ar(c) ? 'لسه مفيش بيانات عن رجليك — هتظهر بعد أول تقييم.' : 'No foot data yet — it appears after your first rating.';
      const r = c.footRightPct;
      return ar(c)
        ? `بتستخدم **اليمين ${r}%** و**الشمال ${100 - r}%** من لمساتك.\n\nالأندية بتحب اللاعب اللي بيعرف يلعب بالرجلين. جرّب 10 دقايق يومياً تمرير وتسديد بالرجل ${r >= 50 ? 'الشمال' : 'اليمين'} — وشوف مقارنة الرجلين 3D في **مهاراتك**.`
        : `You use your **right foot ${r}%** and **left ${100 - r}%** of the time.\n\nClubs love two-footed players. Try 10 minutes a day of passing and shooting with your ${r >= 50 ? 'left' : 'right'} foot — and check the 3D foot comparison in **Skills**.`;
    },
  },
  {
    id: 'report',
    words: ['تقرير', 'pdf', 'report', 'scouting'],
    answer: (c) => {
      const n = c.skills.length;
      if (n < REPORT_MIN_SKILLS)
        return ar(c) ? `تقرير حرّيف محتاج **${REPORT_MIN_SKILLS} مهارة متقيّمة** على الأقل — عندك ${n}. ارفع فيديو ماتش كمان.` : `The scouting report needs at least **${REPORT_MIN_SKILLS} rated skills** — you have ${n}. Upload another match video.`;
      return c.isPlus
        ? ar(c) ? 'تقريرك **جاهز** — افتحه من **حسابي ← التحليل** وشاركه مع أي نادي.' : 'Your report is **ready** — open it from **Me → Analysis** and share it with any club.'
        : ar(c) ? `انت مؤهّل للتقرير (${n} مهارة متقيّمة) — التقرير الكامل متاح مع **حرّيف بلس**.` : `You're eligible (${n} rated skills) — the full report comes with **Hareef Plus**.`;
    },
  },
  {
    id: 'plus',
    words: ['بلس', 'اشتراك', 'سعر', 'بكام', 'فلوس', 'فوري', 'فودافون', 'plus', 'subscribe', 'price', 'cost', 'difference'],
    answer: (c) =>
      (c.isPlus ? (ar(c) ? 'انت مشترك في **بلس** بالفعل ودي المزايا اللي معاك:\n\n' : 'You are already on **Plus** — here is what you get:\n\n') : '') + faq(c, 'بلس'),
  },
  {
    id: 'guardian',
    words: ['ولي امري', 'ولي', 'موافقه', 'ابويا', 'بابا', 'ماما', 'guardian', 'parent', 'consent'],
    answer: (c) => {
      const g = c.guardian;
      const status =
        g.status === 'approved'
          ? ar(c) ? `ولي أمرك **${g.name}** وافق` : `Your guardian **${g.name}** approved`
          : g.status === 'pending'
            ? ar(c) ? `لسه مستنيين موافقة **${g.name || 'ولي أمرك'}** — تقدر تبعتله اللينك تاني من الإعدادات.` : `Still waiting for **${g.name || 'your guardian'}** — you can resend the link from Settings.`
            : '';
      return [status, faq(c, 'guardian')].filter(Boolean).join('\n\n');
    },
  },
  {
    id: 'upload',
    words: ['ارفع', 'رفع', 'اصور', 'تصوير', 'upload', 'film', 'record'],
    answer: (c) =>
      ar(c)
        ? 'نصايح لفيديو يتقيّم بسرعة:\n1. **ماتش حقيقي** (مش تمرين) — 3 لـ 5 دقايق.\n2. صوّر **بالعرض** ومن مكان **عالي**.\n3. خلي الكاميرا ثابتة والملعب باين.\n4. بعد الرفع **علّم نفسك** علشان الـ AI يتابعك.\n\nدوس **ارفع** تحت في الشريط.'
        : 'Tips for a video that gets rated fast:\n1. A **real match** (not training) — 3 to 5 minutes.\n2. Film **landscape** from **higher up**.\n3. Keep the camera steady with the pitch in view.\n4. After uploading, **tag yourself** so the AI follows you.\n\nTap **Upload** in the tab bar.',
  },
  {
    id: 'human',
    escalate: true,
    words: ['حد من الفريق', 'بني ادم', 'انسان', 'موظف', 'خدمه العملاء', 'human', 'real person', 'support', 'agent'],
    answer: (c) => (ar(c) ? 'أكيد دوس **كلّم حد من الفريق** تحت وواحد من فريق حرّيف هيرد عليك هنا في الشات.' : 'Sure tap **Talk to the team** below and someone from Hareef will reply right here.'),
  },
  {
    id: 'thanks',
    words: ['شكرا', 'متشكر', 'تسلم', 'thanks', 'thank you'],
    answer: (c) => (ar(c) ? 'العفو يا كابتن لو محتاج أي حاجة تانية أنا هنا.' : "You're welcome, captain I'm here if you need anything else."),
  },
  {
    id: 'greeting',
    words: ['اهلا', 'ازيك', 'هاي', 'السلام', 'صباح', 'مساء', 'hello', 'hi', 'hey'],
    answer: (c) =>
      ar(c)
        ? `أهلاً يا **${c.firstName}** أنا مساعد حرّيف. أقدر أساعدك في الفيديوهات والتقييم والتقديم على الفرص وبلس — اسألني أي حاجة.`
        : `Hey **${c.firstName}** I'm the Hareef assistant. I can help with videos, ratings, applying to opportunities and Plus — ask me anything.`,
  },
];

function appsSummary(c: BrainContext) {
  if (!c.applications.length) return '';
  const lines = c.applications.map((a) => {
    const o = OPP_BY_ID[a.opportunityId];
    const club = o ? pick(c.lang, CLUB_BY_ID[o.clubId]?.name ?? { ar: 'نادي', en: 'Club' }) : '—';
    return `- **${club}**: ${pick(c.lang, STATUS[a.status])}`;
  });
  return (ar(c) ? 'حالة تقديماتك:\n' : 'Your applications:\n') + lines.join('\n');
}

const PHONE_RE = /(\+?\d[\d\s-]{8,}\d)/;

/** Offline answer (instant, deterministic, state-aware). */
export function answerOffline(question: string, ctx: BrainContext): BrainAnswer {
  const q = norm(question);
  if (PHONE_RE.test(question)) {
    return {
      intent: 'privacy',
      source: 'offline',
      text: ar(ctx)
        ? ' **ماتبعتش أرقام تليفونات أو بيانات شخصية هنا.** مش محتاجينها علشان نساعدك، ومحدش من حرّيف هيطلبها منك في الشات.'
        : " **Please don't share phone numbers or personal details here.** We don't need them to help, and nobody from Hareef will ask for them in chat.",
    };
  }
  let best: Intent | null = null;
  let bestScore = 0;
  for (const it of INTENTS) {
    const score = it.words.reduce((n, w) => n + hit(q, w), 0);
    if (score > bestScore) {
      best = it;
      bestScore = score;
    }
  }
  if (best) return { text: best.answer(ctx, q), intent: best.id, source: 'offline', escalate: best.escalate };
  return {
    intent: 'unknown',
    source: 'offline',
    escalate: true,
    text: ar(ctx)
      ? 'مش متأكد إني فهمت قصدك\nجرّب تسألني عن:\n- **فيديوهاتك والتقييم**\n- **التقديم على الفرص**\n- **سكورك ومستواك**\n- **حرّيف بلس**\n\nأو دوس **كلّم حد من الفريق**.'
      : "I'm not sure I got that\nTry asking about:\n- **your videos & ratings**\n- **applying to opportunities**\n- **your score & level**\n- **Hareef Plus**\n\nOr tap **Talk to the team**.",
  };
}

/* ───────────────────────────── online (Claude) ───────────────────────────── */

const API_KEY = process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY;
/** True when the optional Claude mode is configured (demo env var). */
export const ONLINE = !!API_KEY;

function stateSummary(c: BrainContext) {
  const posts = c.posts
    .map((p) => `- "${p.caption}" (${p.kind}) status=${p.status}${p.rating ? ` rating=${p.rating.overall}` : ''}${p.dismissReason ? ` dismissed=${p.dismissReason}` : ''}`)
    .join('\n');
  const apps = c.applications
    .map((a) => {
      const o = OPP_BY_ID[a.opportunityId];
      return `- ${o ? CLUB_BY_ID[o.clubId]?.name.en : a.opportunityId}: ${a.status}`;
    })
    .join('\n');
  const weak = [...c.skills].filter((s) => SKILL_BY_ID[s.skillId]?.group !== 'goalkeeper').sort((a, b) => a.value - b.value).slice(0, 3);
  return [
    `first_name: ${c.firstName}`,
    `minor: ${c.isMinor}`,
    `plus: ${c.isPlus}`,
    `level: ${LEVELS[c.level - 1].name.en} (${c.level}/5)`,
    `hareef_score: ${c.score} (pro threshold ${PRO_THRESHOLD})`,
    `applications_left_this_month: ${c.isPlus ? 'unlimited' : c.quotaLeft}`,
    `guardian: ${c.guardian.status}`,
    `rated_skills: ${c.skills.length}`,
    `weakest_skills: ${weak.map((w) => `${SKILL_BY_ID[w.skillId].name.en} ${w.value}`).join(', ')}`,
    c.footRightPct != null ? `foot_usage: right ${c.footRightPct}% / left ${100 - c.footRightPct}%` : '',
    `videos:\n${posts || '- none'}`,
    `applications:\n${apps || '- none'}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function systemPrompt(c: BrainContext) {
  const kb = FAQ.map((f) => `### ${f.q[0]}\n${f.a.ar}\n${f.a.en}`).join('\n\n');
  return `انت "مساعد حرّيف" — مساعد تطبيق حرّيف (HAREEF by SYRA) لاكتشاف مواهب كرة القدم في مصر.
اتكلم بالعامية المصرية بشكل ودود وقصير ومشجّع (لو المستخدم كتب إنجليزي رد بالإنجليزي). استخدم Markdown بسيط فقط (**bold**، قوائم، سطور جديدة). خلي الرد أقل من 120 كلمة.

قواعد أمان (المستخدمين ممكن يكونوا قُصّر):
- ماتطلبش أي بيانات شخصية (عنوان، مدرسة، رقم تليفون، صور، حسابات سوشيال). لو المستخدم بعت بيانات شخصية، قوله مايبعتهاش.
- ماتطلبش فلوس ولا بيانات دفع أبداً. حرّيف عمره ما بيطلب فلوس علشان حد يترشّح أو يتقبل. الدفع الوحيد هو اشتراك بلس من داخل التطبيق.
- ماتوعدش بقبول في نادي أو نتيجة اختبار.
- لو فيه تحرش أو تهديد أو ابتزاز أو نصب أو أي خطر: انصحه يكلّم شخص كبير بيثق فيه ويدوس زرار "كلّم حد من الفريق".
- لو مش عارف الإجابة، قول كده واقترح "كلّم حد من الفريق".
- جاوب بس عن حرّيف وكرة القدم وتطوير اللاعب.

حالة المستخدم الحالية (استخدمها علشان تجاوب بشكل محدد):
${stateSummary(c)}

قاعدة المعرفة:
${kb}`;
}

interface ClaudeContentBlock {
  type: string;
  text?: string;
}

async function askClaude(question: string, history: ChatMessage[], ctx: BrainContext, signal?: AbortSignal): Promise<string | null> {
  if (!API_KEY) return null;
  const turns = history
    .filter((m) => m.text.trim())
    .slice(-10)
    .map((m) => ({ role: m.role === 'user' ? ('user' as const) : ('assistant' as const), content: m.role === 'team' ? `[Hareef team] ${m.text}` : m.text }));
  while (turns.length && turns[0].role !== 'user') turns.shift();
  const messages = [...turns, { role: 'user' as const, content: question }];
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-5-5',
      max_tokens: 1024,
      system: systemPrompt(ctx),
      messages,
      output_config: { effort: 'low' },
      fallbacks: 'default',
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { stop_reason?: string; content?: ClaudeContentBlock[] };
  if (json.stop_reason === 'refusal') return null;
  const text = (json.content ?? [])
    .filter((b) => b.type === 'text' && b.text)
    .map((b) => b.text)
    .join('')
    .trim();
  return text || null;
}

/** Answer a question: Claude if configured (12 s budget), otherwise / on any failure the offline brain. */
export async function answer(question: string, history: ChatMessage[], ctx: BrainContext): Promise<BrainAnswer> {
  const offline = answerOffline(question, ctx);
  // privacy & safety answers are always the deterministic offline ones
  if (!ONLINE || offline.intent === 'privacy' || offline.intent === 'safety') return offline;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const text = await askClaude(question, history, ctx, ctrl.signal);
    if (text) return { text, intent: 'claude', source: 'claude', escalate: offline.escalate && offline.intent !== 'unknown' };
  } catch {
    // network / abort → offline
  } finally {
    clearTimeout(timer);
  }
  return offline;
}

/**
 * Reveal text word-by-word (natural "typing" feel). Calls onUpdate with the growing text;
 * returns a cancel function.
 */
export function streamText(text: string, onUpdate: (partial: string) => void, onDone: () => void) {
  const tokens = text.match(/\S+\s*/g) ?? [text];
  let i = 0;
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const tick = () => {
    if (cancelled) return;
    i = Math.min(tokens.length, i + (tokens.length > 90 ? 3 : 2));
    onUpdate(tokens.slice(0, i).join(''));
    if (i >= tokens.length) {
      onDone();
      return;
    }
    timer = setTimeout(tick, 34 + Math.random() * 30);
  };
  timer = setTimeout(tick, 60);
  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
  };
}
