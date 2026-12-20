import type { Opportunity, PositionId } from '@/types';

const ALL_POSITIONS: PositionId[] = ['GK', 'RB', 'RCB', 'LCB', 'LB', 'DM', 'RCM', 'LCM', 'RW', 'LW', 'ST'];
const UPPER_EGYPT = ['fayoum', 'beni_suef', 'minya', 'assiut', 'sohag', 'qena', 'luxor', 'aswan', 'new_valley'];

/**
 * DEMO DATA. "Today" in the demo is 2026-12-07. Titles are "role — born …": screens show the role alone
 * (see roleOf in logic/opps) where the birth years already appear as a tag.
 */
export const OPPORTUNITIES: Opportunity[] = [
  {
    id: 'op-ahly-lw-2010', clubId: 'ahly',
    title: { ar: 'جناح شمال — مواليد 2010', en: 'Left winger — born 2010' },
    birthYears: [2010, 2010], positions: ['LW', 'RW'], division: 'men', governorates: 'all',
    deadline: '2026-12-12', trialDate: '2026-12-26', trialVenue: { ar: 'ملعب مختار التتش — الجزيرة', en: 'Mokhtar El-Tetsh Stadium, Gezira' },
    cost: 0, plusOnly: false, applicants: 214, spots: 4,
    description: { ar: 'قطاع الناشئين محتاج جناح سريع بيعرف يدخل لجوّه ويسدد. المحللين هيرشّحوا أحسن 12 لاعب للاختبار.', en: 'The youth sector needs a fast winger who cuts inside and shoots. Analysts will refer the best 12 to the trial.' },
    requirements: [{ ar: 'ماتش متقيّم واحد على الأقل', en: 'At least one rated match' }, { ar: 'موافقة ولي الأمر', en: 'Guardian approval' }],
  },
  {
    id: 'op-pyramids-st-2009', clubId: 'pyramids',
    title: { ar: 'رأس حربة — مواليد 2009/2010', en: 'Striker — born 2009/2010' },
    birthYears: [2009, 2010], positions: ['ST', 'LW'], division: 'men', governorates: 'all',
    deadline: '2026-12-09', trialDate: '2026-12-20', trialVenue: { ar: 'ملاعب بيراميدز — التجمع الخامس', en: 'Pyramids training ground, New Cairo' },
    cost: 0, plusOnly: false, applicants: 167, spots: 3,
    description: { ar: 'بندوّر على مهاجم بيعرف يخلّص بالرجلين وبيتحرك كويس من غير كورة.', en: 'Looking for a striker who finishes with both feet and moves well off the ball.' },
    requirements: [{ ar: 'سكور حرّيف 55 أو أعلى', en: 'Hareef Score of 55 or higher' }],
  },
  {
    id: 'op-ismaily-wing-2010', clubId: 'ismaily',
    title: { ar: 'أجنحة مهارية — مواليد 2010/2011', en: 'Skilful wingers — born 2010/2011' },
    birthYears: [2010, 2011], positions: ['LW', 'RW'], division: 'men', governorates: 'all',
    deadline: '2026-12-22', trialDate: '2027-01-10', trialVenue: { ar: 'ستاد الإسماعيلية', en: 'Ismailia Stadium' },
    cost: 0, plusOnly: false, applicants: 96, spots: 5,
    description: { ar: 'مدرسة المهارة بتدوّر على أجنحة بتكسب الواحد ضد واحد وبتعرف تدخل لجوّه. المحللين هيرشّحوا أحسن 15 لاعب للاختبار.', en: 'The school of flair wants wingers who win their 1v1s and cut inside. Analysts will refer the best 15 to the trial.' },
    requirements: [{ ar: 'تقييم مراوغة 3.5 أو أعلى', en: 'Dribbling rated 3.5 or higher' }, { ar: 'ماتش متقيّم واحد على الأقل', en: 'At least one rated match' }],
  },
  {
    id: 'op-zed-fw-2010', clubId: 'zed',
    title: { ar: 'جناح أو مهاجم — مواليد 2010', en: 'Winger or striker — born 2010' },
    birthYears: [2010, 2010], positions: ['LW', 'RW', 'ST'], division: 'men', governorates: 'all',
    deadline: '2026-12-15', trialDate: '2026-12-30', trialVenue: { ar: 'أكاديمية زد — الشيخ زايد', en: 'ZED Academy, Sheikh Zayed' },
    cost: 0, plusOnly: true, applicants: 58, spots: 2,
    description: { ar: 'منحة كاملة تشمل الدراسة الدولية والسكن. الفرصة دي لمشتركي حرّيف بلس بس، علشان النادي بيقرا تقرير حرّيف الكامل لكل متقدم.', en: 'A full scholarship with international schooling and boarding. Hareef Plus only, because the club reads every applicant’s full Hareef report.' },
    requirements: [{ ar: 'تقرير حرّيف الكامل', en: 'The full Hareef report' }],
  },
  {
    id: 'op-modern-st-2010', clubId: 'modern',
    title: { ar: 'مهاجم — مواليد 2010/2011', en: 'Striker — born 2010/2011' },
    birthYears: [2010, 2011], positions: ['ST'], division: 'men', governorates: 'all',
    deadline: '2026-12-16', trialDate: '2027-01-03', trialVenue: { ar: 'ملعب مودرن سبورت — القاهرة الجديدة', en: 'Modern Sport ground, New Cairo' },
    cost: 0, plusOnly: false, applicants: 63, spots: 3,
    description: { ar: 'مهاجم سريع بيضغط من قدّام وبيعرف يتحرك ورا المدافعين.', en: 'A quick striker who presses from the front and runs in behind.' },
    requirements: [{ ar: 'ماتش متقيّم', en: 'A rated match' }],
  },
  {
    id: 'op-mokawloon-upper-2010', clubId: 'mokawloon',
    title: { ar: 'كل المراكز — مواليد 2010/2012', en: 'All positions — born 2010–2012' },
    birthYears: [2010, 2012], positions: ALL_POSITIONS, division: 'men', governorates: UPPER_EGYPT,
    deadline: '2026-12-30', trialDate: '2027-01-15', trialVenue: { ar: 'ستاد جامعة أسيوط', en: 'Assiut University Stadium' },
    cost: 0, plusOnly: false, applicants: 122, spots: 10,
    description: { ar: 'اختبارات الصعيد. المقاولون نازلين أسيوط يدوّروا على مواهب الصعيد، والأفضل هيكمّلوا في الجبل الأخضر.', en: 'The Upper Egypt trials. Al Mokawloon come to Assiut looking for southern talent; the best continue at the club in Cairo.' },
    requirements: [{ ar: 'ساكن في محافظة من محافظات الصعيد', en: 'Living in an Upper Egypt governorate' }],
  },
  {
    id: 'op-mahalla-st-2009', clubId: 'mahalla',
    title: { ar: 'مهاجم صريح — مواليد 2009/2010', en: 'Number 9 — born 2009/2010' },
    birthYears: [2009, 2010], positions: ['ST'], division: 'men', governorates: 'all',
    deadline: '2027-01-10', trialDate: '2027-01-24', trialVenue: { ar: 'ستاد غزل المحلة', en: 'Ghazl El Mahalla Stadium' },
    cost: 0, plusOnly: false, applicants: 52, spots: 2,
    description: { ar: 'مهاجم صريح بيعرف يكسب الالتحامات ويمسك الكورة قدّام.', en: 'A classic number 9 who wins duels and holds the ball up.' },
    requirements: [{ ar: 'ماتش متقيّم', en: 'A rated match' }],
  },
  {
    id: 'op-smouha-cm-2010', clubId: 'smouha',
    title: { ar: 'وسط ملعب — مواليد 2010', en: 'Midfielder — born 2010' },
    birthYears: [2010, 2010], positions: ['RCM', 'LCM'], division: 'men', governorates: 'all',
    deadline: '2026-12-08', trialDate: '2026-12-21', trialVenue: { ar: 'ستاد سموحة', en: 'Smouha Stadium' },
    cost: 0, plusOnly: false, applicants: 139, spots: 3,
    description: { ar: 'لاعب وسط بيجري كتير وبيربط بين الخطوط. التقديم بيقفل بكرة.', en: 'A box-to-box midfielder who links the lines. Applications close tomorrow.' },
    requirements: [{ ar: 'ماتش متقيّم', en: 'A rated match' }],
  },
  {
    id: 'op-zamalek-cm-2011', clubId: 'zamalek',
    title: { ar: 'صانع ألعاب — مواليد 2011', en: 'Playmaker — born 2011' },
    birthYears: [2011, 2011], positions: ['RCM', 'LCM', 'DM'], division: 'men', governorates: 'all',
    deadline: '2026-12-18', trialDate: '2027-01-05', trialVenue: { ar: 'ملاعب الزمالك — ميت عقبة', en: 'Zamalek grounds, Mit Okba' },
    cost: 0, plusOnly: false, applicants: 188, spots: 4,
    description: { ar: 'لاعب وسط بيشوف الملعب ويلعب التمريرة اللي بتكسر الخطوط.', en: 'A midfielder who sees the pitch and plays the pass that breaks the lines.' },
    requirements: [{ ar: 'فيديو 3 دقايق على الأقل', en: 'At least 3 minutes of video' }],
  },
  {
    id: 'op-enppi-cb-2010', clubId: 'enppi',
    title: { ar: 'قلب دفاع — مواليد 2010/2011', en: 'Centre-back — born 2010/2011' },
    birthYears: [2010, 2011], positions: ['RCB', 'LCB'], division: 'men', governorates: 'all',
    deadline: '2026-12-20', trialDate: '2027-01-08', trialVenue: { ar: 'ستاد بتروسبورت', en: 'Petro Sport Stadium' },
    cost: 0, plusOnly: false, applicants: 74, spots: 3,
    description: { ar: 'مدافع قوي في الكور العالية وبيطلع بالكورة من ورا.', en: 'Strong in the air and comfortable bringing the ball out.' },
    requirements: [{ ar: 'طول 175 سم أو أكتر', en: 'Height of 175 cm or more' }],
  },
  {
    id: 'op-ahly-cb-2011', clubId: 'ahly',
    title: { ar: 'قلب دفاع — مواليد 2011', en: 'Centre-back — born 2011' },
    birthYears: [2011, 2011], positions: ['RCB', 'LCB'], division: 'men', governorates: 'all',
    deadline: '2026-12-24', trialDate: '2027-01-09', trialVenue: { ar: 'ملعب مختار التتش — الجزيرة', en: 'Mokhtar El-Tetsh Stadium, Gezira' },
    cost: 0, plusOnly: false, applicants: 151, spots: 3,
    description: { ar: 'مدافع بيقرا اللعب بدري وبيبدأ الهجمة بتمريرة نضيفة.', en: 'A defender who reads play early and starts attacks with a clean pass.' },
    requirements: [{ ar: 'ماتش متقيّم واحد على الأقل', en: 'At least one rated match' }],
  },
  {
    id: 'op-masry-lb-2009', clubId: 'masry',
    title: { ar: 'ظهير شمال — مواليد 2009', en: 'Left back — born 2009' },
    birthYears: [2009, 2009], positions: ['LB'], division: 'men', governorates: ['port_said', 'ismailia', 'suez', 'damietta', 'sharqia', 'dakahlia'],
    deadline: '2026-12-28', trialDate: '2027-01-12', trialVenue: { ar: 'ستاد بورسعيد', en: 'Port Said Stadium' },
    cost: 0, plusOnly: false, applicants: 41, spots: 2,
    description: { ar: 'متاحة للاعيبة مدن القناة والدلتا القريبة.', en: 'Open to players from the Canal cities and the nearby Delta.' },
    requirements: [{ ar: 'ساكن في القناة أو الدلتا', en: 'Living in the Canal or Delta governorates' }],
  },
  {
    id: 'op-ittihad-gk-2011', clubId: 'ittihad',
    title: { ar: 'حراس مرمى — مواليد 2011/2012', en: 'Goalkeepers — born 2011/2012' },
    birthYears: [2011, 2012], positions: ['GK'], division: 'men', governorates: 'all',
    deadline: '2027-01-03', trialDate: '2027-01-17', trialVenue: { ar: 'ستاد الإسكندرية', en: 'Alexandria Stadium' },
    cost: 0, plusOnly: false, applicants: 33, spots: 2,
    description: { ar: 'حارس بيلعب برجله وبيوزّع كويس.', en: 'A keeper who plays with his feet and distributes well.' },
    requirements: [{ ar: 'فيديو فيه تصديات', en: 'Video that shows saves' }],
  },
  {
    id: 'op-degla-women-2011', clubId: 'degla',
    title: { ar: 'فريق السيدات تحت 17 — مواليد 2009/2012', en: "U17 women's squad — born 2009–2012" },
    birthYears: [2009, 2012], positions: ALL_POSITIONS, division: 'women', governorates: 'all',
    deadline: '2027-01-06', trialDate: '2027-01-20', trialVenue: { ar: 'نادي وادي دجلة — المعادي', en: 'Wadi Degla Club, Maadi' },
    cost: 0, plusOnly: false, applicants: 47, spots: 8,
    description: { ar: 'بنبني فريق سيدات تحت 17 من كل المحافظات. مكانِك هنا.', en: "We are building a U17 women's squad from every governorate. Your place is here." },
    requirements: [{ ar: 'موافقة ولي الأمر', en: 'Guardian approval' }],
  },
];

export const OPP_BY_ID = Object.fromEntries(OPPORTUNITIES.map((o) => [o.id, o])) as Record<string, Opportunity>;
