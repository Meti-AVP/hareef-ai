import type { AppNotification, Application, Post, Tip, L10n } from '@/types';
import { makeFoot, makeSkills } from './players';

/** The demo persona used for "Explore as Youssef" (see intro). DEMO DATA — fictional. */
export const DEMO_PROFILE = {
  name: 'يوسف عادل',
  nameEn: 'Youssef Adel',
  username: 'youssef.adel10',
  phone: '+20 100 123 4567',
  birthYear: 2010,
  governorateId: 'assiut',
  city: 'منفلوط',
  positions: ['LW', 'ST'] as ('LW' | 'ST')[],
  foot: 'right' as const,
  division: 'men' as const,
  heightCm: 170,
  weightKg: 58,
  currentClub: 'مركز شباب منفلوط',
  hue: 95,
};

export const DEMO_SKILLS = makeSkills(7, 3.5, {
  // attack (avg 3.66): a winger who beats his man and carries the ball, weaker at the final pass
  dribbling: 4.3, one_v_one: 4.0, change_pace: 3.9, ball_carrying: 3.8, ball_control: 3.6, ground_pass: 3.4, finishing: 3.3, long_pass: 3.0,
  // defence (avg 2.72)
  pressing: 3.3, duel: 2.9, interception: 2.7, cover: 2.6, tackle: 2.5, aerial: 2.3,
  // physical (avg 3.4): quick and light
  speed: 4.1, agility: 3.9, endurance: 3.2, strength: 2.4,
  // mental (avg 3.1): works hard, still learning to read the game
  commitment: 3.8, off_ball: 3.0, game_reading: 2.5,
});
/** Hareef Score for DEMO_SKILLS as a winger (computeScore(..., "att")) = 61 → Talent, 4 points from Pro. */

export const DEMO_FOOT = makeFoot(68, 3, 84, 63);

const iso = (d: string) => new Date(d).toISOString();

export const DEMO_POSTS: Post[] = [
  {
    id: 'post-1', video: 'match_sideline', createdAt: iso('2026-11-21T18:20:00Z'), kind: 'match', skillsShown: ['dribbling', 'change_pace'],
    caption: 'ماتش الدورة الرمضانية — الشوط التاني', captionEn: 'Ramadan cup — second half', status: 'rated', tagged: true, views: 1284, likes: 96, sizeMb: 0.6,
    rating: {
      overall: 3.9,
      skills: [
        { skillId: 'dribbling', value: 4.4 }, { skillId: 'change_pace', value: 4.1 }, { skillId: 'speed', value: 4.3 },
        { skillId: 'one_v_one', value: 4.2 }, { skillId: 'finishing', value: 3.6 }, { skillId: 'off_ball', value: 3.6 },
        { skillId: 'long_pass', value: 2.6 }, { skillId: 'pressing', value: 3.3 },
      ],
      analyst: { ar: 'كابتن هشام فؤاد · محلل معتمد (CAF C)', en: 'Coach Hesham Fouad · Certified analyst (CAF C)' },
      note: {
        ar: 'جرأة كبيرة في الواحد ضد واحد وتغيير ريتم ممتاز. محتاج تشتغل على التمرير الطويل والرجل الشمال في التسديد.',
        en: 'Fearless in 1v1 with an excellent change of pace. Work on long passing and finishing with your left foot.',
      },
      ratedAt: iso('2026-11-23T10:00:00Z'),
    },
  },
  {
    id: 'post-2', video: 'stadium_night', createdAt: iso('2026-11-02T20:10:00Z'), kind: 'match', skillsShown: ['ball_carrying', 'finishing'],
    caption: 'ماتش بالليل على ملعب المركز', captionEn: 'Night match at the youth centre', status: 'rated', tagged: true, views: 842, likes: 61, sizeMb: 0.7,
    rating: {
      overall: 3.6,
      skills: [
        { skillId: 'ball_carrying', value: 4.0 }, { skillId: 'finishing', value: 3.5 }, { skillId: 'agility', value: 4.2 },
        { skillId: 'commitment', value: 4.3 }, { skillId: 'game_reading', value: 3.4 }, { skillId: 'duel', value: 2.9 },
      ],
      analyst: { ar: 'كابتن منى السيد · محللة معتمدة', en: 'Coach Mona El Sayed · Certified analyst' },
      note: { ar: 'حمل كورة قوي وبتتحرك كويس. قوّي الالتحامات وحاول تكسب الكورة الثانية.', en: 'Strong ball carrying and movement. Win more duels and second balls.' },
      ratedAt: iso('2026-11-05T09:00:00Z'),
    },
  },
  {
    id: 'post-3', video: 'training_drill', createdAt: iso('2026-10-15T16:00:00Z'), kind: 'training', skillsShown: ['ball_control'],
    caption: 'تمرين تنطيط', captionEn: 'Juggling drill', status: 'rated', tagged: false, views: 512, likes: 44, sizeMb: 0.9,
  },
];

export const DEMO_APPLICATIONS: Application[] = [
  {
    id: 'app-1', opportunityId: 'op-pyramids-st-2009', createdAt: iso('2026-11-25T12:00:00Z'), status: 'referred', percentile: 81,
    timeline: [
      { status: 'applied', at: iso('2026-11-25T12:00:00Z') },
      { status: 'review', at: iso('2026-11-27T09:00:00Z') },
      { status: 'shortlisted', at: iso('2026-12-02T14:00:00Z') },
      { status: 'referred', at: iso('2026-12-05T11:00:00Z'), note: { ar: 'المحللين رشّحوك لبيراميدز ضمن أفضل 10٪', en: 'Analysts referred you to Pyramids — top 10% of applicants' } },
    ],
  },
  {
    id: 'app-2', opportunityId: 'op-ahly-lw-2010', createdAt: iso('2026-12-01T19:00:00Z'), status: 'review', percentile: 72, mainGap: 'long_pass',
    timeline: [
      { status: 'applied', at: iso('2026-12-01T19:00:00Z') },
      { status: 'review', at: iso('2026-12-03T10:00:00Z') },
    ],
  },
];

export const DEMO_NOTIFICATIONS: AppNotification[] = [
  { id: 'n1', kind: 'application', icon: 'sparkles', read: false, at: iso('2026-12-05T11:00:00Z'), route: '/application/app-1',
    title: { ar: 'اترشّحت لبيراميدز', en: 'You were referred to Pyramids' },
    body: { ar: 'المحللين اختاروك ضمن أفضل المتقدمين. هنبلغك بميعاد الاختبار.', en: 'Analysts picked you among the top applicants. Trial date coming soon.' } },
  { id: 'n2', kind: 'opportunity', icon: 'scope', read: false, at: iso('2026-12-06T08:30:00Z'), route: '/opportunity/op-ismaily-wing-2010',
    title: { ar: 'الإسماعيلي بيدوّر على جناح مواليد 2010', en: 'Ismaily is looking for a 2010 winger' },
    body: { ar: 'الفرصة دي مناسبة لمركزك وسنّك بالظبط.', en: 'This one matches your position and age exactly.' } },
  { id: 'n3', kind: 'rating', icon: 'star.fill', read: true, at: iso('2026-11-23T10:00:00Z'), route: '/video/post-1',
    title: { ar: 'فيديوك اتقيّم', en: 'Your video was rated' },
    body: { ar: 'أحسن مهارة: المراوغة 85 من 100', en: 'Best skill: Dribbling 85 / 100' } },
  { id: 'n4', kind: 'level', icon: 'crown.fill', read: true, at: iso('2026-11-23T10:05:00Z'), route: '/levels',
    title: { ar: 'مبروك! وصلت لمستوى موهبة', en: 'Congrats! You reached Talent' },
    body: { ar: 'ناقصك 4 نقط وتبقى محترف.', en: 'You are 4 points away from Pro.' } },
  { id: 'n5', kind: 'guardian', icon: 'person.2.badge.key.fill', read: true, at: iso('2026-11-18T15:00:00Z'),
    title: { ar: 'ولي أمرك وافق', en: 'Your guardian approved' },
    body: { ar: 'تقدر ترفع فيديوهات وتقدّم على الفرص.', en: 'You can now upload videos and apply.' } },
  { id: 'n6', kind: 'report', icon: 'doc.richtext.fill', read: true, at: iso('2026-11-30T12:00:00Z'), route: '/report',
    title: { ar: 'تقرير حرّيف بتاعك جاهز', en: 'Your scouting report is ready' },
    body: { ar: 'افتحه وشاركه مع أي نادي.', en: 'Open it and share it with any club.' } },
];

export const TIPS: Tip[] = [
  { id: 't1', skillId: 'long_pass', title: { ar: 'إزاي تلعب كورة طويلة مظبوطة', en: 'Hitting an accurate long ball' }, coach: { ar: 'كابتن هشام فؤاد', en: 'Coach Hesham Fouad' }, minutes: 4, video: 'feet_dribble', plusOnly: false },
  { id: 't2', skillId: 'finishing', title: { ar: 'التسديد بالرجل الضعيفة', en: 'Finishing with your weak foot' }, coach: { ar: 'كابتن منى السيد', en: 'Coach Mona El Sayed' }, minutes: 6, video: 'training_drill', plusOnly: true },
  { id: 't3', skillId: 'aerial', title: { ar: 'توقيت الضربة الرأسية', en: 'Timing your headers' }, coach: { ar: 'كابتن هشام فؤاد', en: 'Coach Hesham Fouad' }, minutes: 5, video: 'stadium_night', plusOnly: true },
  { id: 't4', skillId: 'dribbling', title: { ar: '3 حركات تكسب بيها الواحد ضد واحد', en: '3 moves to win your 1v1s' }, coach: { ar: 'كابتن أحمد ناجي', en: 'Coach Ahmed Nagy' }, minutes: 7, video: 'feet_dribble', plusOnly: false },
  { id: 't5', skillId: 'tackle', title: { ar: 'الافتكاك من غير فاول', en: 'Tackling without fouling' }, coach: { ar: 'كابتن أحمد ناجي', en: 'Coach Ahmed Nagy' }, minutes: 5, video: 'match_sideline', plusOnly: true },
  { id: 't6', skillId: 'game_reading', title: { ar: 'بص قبل ما تستلم', en: 'Scan before you receive' }, coach: { ar: 'كابتن منى السيد', en: 'Coach Mona El Sayed' }, minutes: 4, video: 'match_sideline', plusOnly: true },
];

export const SCOUTING_STATS = {
  activeClubs: 22,
  openOpportunities: 14,
  governorates: 27,
  lastWeek: { referred: 42, invited: 9, signed: 3 },
};

export const PLUS_PRICES = { monthlyEgp: 99, yearlyEgp: 799 };

/** Knowledge base for the demo assistant (offline mode). */
export const FAQ: { q: string[]; a: L10n }[] = [
  { q: ['رفض', 'اترفض', 'rejected', 'dismiss', 'مقبول'], a: {
    ar: 'الفيديو بيترفض لسبب من 4:\n1. **مش باين مين انت** ← علّم نفسك في الفيديو.\n2. **الجودة ضعيفة** ← صوّر بالعرض ومن مكان عالي.\n3. **مفيش لعب كفاية** ← ارفع 3–5 دقايق من ماتش.\n4. **مش ماتش حقيقي** ← فيديوهات التمرين مش بتتقيّم.\n\nافتح الفيديو وهتلاقي السبب بالظبط وزرار الإصلاح.',
    en: 'Videos are dismissed for one of 4 reasons:\n1. **We cannot tell who you are** → tag yourself.\n2. **Low quality** → film landscape, from higher up.\n3. **Not enough play** → upload 3–5 minutes of a match.\n4. **Not a real match** → training clips are not rated.\n\nOpen the video to see the exact reason and the fix.' } },
  { q: ['أعلم', 'علم نفسي', 'tag', 'تاج', 'اعلم'], a: {
    ar: 'سهلة:\n1. افتح الفيديو ← **علّم نفسك**.\n2. وقّف الفيديو في لحظة انت باين فيها لوحدك.\n3. **دوس على نفسك** — الـ AI هيحط دايرة تحتك ويتابعك.\n4. لو الفيديو تجميعة، كرّر في كل لعبة.\n5. اعمل معاينة وانشر.',
    en: 'Easy:\n1. Open the video → **Tag yourself**.\n2. Pause where you are clearly visible.\n3. **Tap yourself** — the AI puts a ring under you and follows you.\n4. For compilations, repeat for each play.\n5. Preview and publish.' } },
  { q: ['أقدم', 'تقديم', 'apply', 'فرصة', 'اختبار'], a: {
    ar: 'علشان تقدّم على فرصة:\n- بروفايلك الأساسي يكون كامل.\n- عندك فيديو ماتش واحد متقيّم على الأقل.\n- سنّك ومركزك مناسبين للفرصة.\n\nالمجاني ليه **3 تقديمات في الشهر**، وبلس مفتوح. كل الفرص على حرّيف **مجانية** — ومحدش من حرّيف هيطلب منك فلوس أبداً.',
    en: 'To apply you need:\n- A complete basic profile.\n- At least one rated match video.\n- Matching age and position.\n\nFree accounts get **3 applications a month**; Plus is unlimited. Every opportunity on Hareef is **free** — nobody from Hareef will ever ask you for money.' } },
  { q: ['سكور', 'score', 'مستوى', 'level', 'محترف', 'pro'], a: {
    ar: '**سكور حرّيف** من 100، وبيتحسب من تقييمات المحللين لـ 24 مهارة، ووزن كل مهارة بيختلف حسب مركزك.\n\nالمستويات: مبتدئ ← لاعب ← واعد ← موهبة ← **محترف (65+)**. انت دلوقتي **موهبة** وناقصك 4 نقط.',
    en: 'The **Hareef Score** is out of 100, computed from analyst ratings of 24 skills, weighted by your position.\n\nLevels: Beginner → Player → Promise → Talent → **Pro (65+)**. You are **Talent**, 4 points from Pro.' } },
  { q: ['بلس', 'plus', 'اشتراك', 'subscribe', 'سعر', 'price', 'فلوس'], a: {
    ar: '**حرّيف بلس** بـ 99 ج.م في الشهر أو 799 ج.م في السنة:\n- الـ 24 مهارة بالتفصيل\n- تقديمات بلا حدود\n- مقارنتك بالمتقدمين والمختارين\n- تقرير حرّيف PDF\n- تقييم أسرع (أقل من 24 ساعة)\n\nتقدر تدفع بفودافون كاش أو فوري أو إنستاباي أو الكارت.',
    en: '**Hareef Plus** is EGP 99/month or EGP 799/year:\n- All 24 skills in detail\n- Unlimited applications\n- Compare with applicants and selected players\n- Scouting report PDF\n- Faster rating (< 24h)\n\nPay with Vodafone Cash, Fawry, InstaPay or card.' } },
  { q: ['ولي', 'guardian', 'أبويا', 'بابا', 'ماما', 'موافقة'], a: {
    ar: 'لو سنّك أقل من 18، ولي أمرك لازم يوافق قبل ما ترفع فيديوهات أو تقدّم. بنبعتله لينك على واتساب يوافق منه، ويقدر يشوف تقديماتك ويلغي الموافقة في أي وقت. ده علشان أمانك وبيقوله القانون.',
    en: 'If you are under 18, your guardian must approve before you upload or apply. We send them a WhatsApp link; they can see your applications and revoke consent anytime. It keeps you safe and it is the law.' } },
  { q: ['نصب', 'scam', 'وسيط', 'agent', 'سمسار'], a: {
    ar: ' **حرّيف عمره ما هيطلب منك فلوس** عشان تترشّح أو تتقبل. الأندية بتتواصل معاك من خلال التطبيق بس، وعليها علامة التوثيق. لو حد طلب منك فلوس، بلّغنا فوراً.',
    en: ' **Hareef will never ask you for money** to be referred or selected. Clubs only contact you through the app and carry a verified tick. If anyone asks you for money, report it immediately.' } },
];
