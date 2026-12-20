import type { Club, L10n } from '@/types';

/**
 * DEMO DATA. Real Egyptian clubs with their real crests (see clubMedia.ts) so the prototype reads as real.
 * No partnership is implied; the copy about each club is illustrative. A release needs each club's sign-off.
 */
type Seed = Omit<Club, 'colors' | 'initials' | 'verified' | 'kind' | 'league'> & { league?: L10n };

const PREMIER: L10n = { ar: 'الدوري الممتاز', en: 'Premier League' };
const SECOND: L10n = { ar: 'دوري المحترفين', en: 'Second Division A' };

/** `colors` and `initials` are leftovers of the generated crests; nothing reads them any more. */
const club = (s: Seed): Club => ({ colors: ['#0A0A0A', '#FFFFFF'], initials: s.name.en.slice(0, 2).toUpperCase(), verified: true, kind: 'club', league: PREMIER, ...s });

export const CLUBS: Club[] = [
  club({
    id: 'ahly', name: { ar: 'النادي الأهلي', en: 'Al Ahly SC' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 1907,
    about: { ar: 'نادي القرن. قطاع الناشئين بيدوّر على مواهب من كل محافظات مصر، مش من القاهرة بس.', en: 'The Club of the Century. Its youth sector scouts every governorate, not only Cairo.' },
    offers: [{ ar: 'سكن للمختارين من المحافظات', en: 'Housing for selected out-of-town players' }, { ar: 'متابعة دراسية', en: 'School support' }, { ar: 'رعاية طبية كاملة', en: 'Full medical care' }],
    lookingFor: [{ ar: 'أجنحة سريعة', en: 'Fast wingers' }, { ar: 'لاعيبة بتلعب بالرجلين', en: 'Two-footed players' }],
    referredCount: 38,
  }),
  club({
    id: 'zamalek', name: { ar: 'نادي الزمالك', en: 'Zamalek SC' }, city: { ar: 'الجيزة', en: 'Giza' }, governorateId: 'giza', founded: 1911,
    about: { ar: 'مدرسة الفن والهندسة. بتفتح أبوابها لمواهب حرّيف في كل موسم.', en: 'The school of art and engineering opens its doors to Hareef talent every season.' },
    offers: [{ ar: 'برنامج تطوير فني', en: 'Technical development programme' }, { ar: 'معسكرات صيفية', en: 'Summer camps' }],
    lookingFor: [{ ar: 'صانع ألعاب', en: 'Playmakers' }, { ar: 'قلب دفاع طويل', en: 'Tall centre-backs' }],
    referredCount: 31,
  }),
  club({
    id: 'pyramids', name: { ar: 'بيراميدز', en: 'Pyramids FC' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 2008,
    about: { ar: 'بدأ من أسيوط باسم الأسيوطي سبورت، ودلوقتي أكاديمية حديثة بتختار اللاعيبة بالأرقام.', en: 'Born in Assiut as Al Assiouty Sport, now a modern academy that picks players on data.' },
    offers: [{ ar: 'تحليل أداء كل أسبوع', en: 'Weekly performance analysis' }, { ar: 'سكن ومواصلات', en: 'Housing and transport' }],
    lookingFor: [{ ar: 'مهاجمين بيعرفوا يخلّصوا', en: 'Clinical strikers' }, { ar: 'ارتكاز بيقرا الملعب', en: 'Midfielders who read the game' }],
    referredCount: 24,
  }),
  club({
    id: 'ismaily', name: { ar: 'النادي الإسماعيلي', en: 'Ismaily SC' }, city: { ar: 'الإسماعيلية', en: 'Ismailia' }, governorateId: 'ismailia', founded: 1924,
    about: { ar: 'برازيل مصر. مدرسة المهارة والكورة الحلوة، ودايماً بتطلّع مواهب.', en: 'The Brazil of Egypt: a school of flair that keeps producing talent.' },
    offers: [{ ar: 'تمرين مع الفريق الأول للمميزين', en: 'First-team sessions for standouts' }, { ar: 'سكن للمغتربين', en: 'Housing for out-of-town players' }],
    lookingFor: [{ ar: 'أجنحة', en: 'Wingers' }, { ar: 'مراوغين', en: 'Dribblers' }],
    referredCount: 15,
  }),
  club({
    id: 'masry', name: { ar: 'النادي المصري', en: 'Al Masry SC' }, city: { ar: 'بورسعيد', en: 'Port Said' }, governorateId: 'port_said', founded: 1920,
    about: { ar: 'الكورة في بورسعيد حكاية، والقناة كلها مستنياك.', en: 'Football in Port Said is a way of life.' },
    offers: [{ ar: 'سكن للمغتربين', en: 'Housing for out-of-town players' }],
    lookingFor: [{ ar: 'ظهير شمال', en: 'Left backs' }],
    referredCount: 12,
  }),
  club({
    id: 'mokawloon', name: { ar: 'المقاولون العرب', en: 'Al Mokawloon Al Arab' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 1973,
    about: { ar: 'الأكاديمية اللي طلع منها محمد صلاح والنني. بتنزل المحافظات تدوّر على اللي بعدهم.', en: 'The academy Mohamed Salah and Elneny came through. It travels the governorates looking for the next one.' },
    offers: [{ ar: 'اختبارات في المحافظات', en: 'Trials held in the governorates' }, { ar: 'سكن في الجبل الأخضر', en: 'Boarding at the club' }, { ar: 'تعليم مع التمرين', en: 'Schooling alongside training' }],
    lookingFor: [{ ar: 'مواهب من الصعيد والدلتا', en: 'Talent from Upper Egypt and the Delta' }, { ar: 'كل المراكز', en: 'All positions' }],
    referredCount: 27,
  }),
  club({
    id: 'zed', name: { ar: 'زد', en: 'ZED FC' }, city: { ar: 'الشيخ زايد', en: 'Sheikh Zayed' }, governorateId: 'giza', founded: 2020,
    about: { ar: 'أكاديمية بفكر أوروبي وتعليم دولي، وبتدّي الناشئين دقايق لعب حقيقية.', en: 'A European-style academy with international schooling that gives youngsters real minutes.' },
    offers: [{ ar: 'تعليم دولي', en: 'International schooling' }, { ar: 'سكن كامل', en: 'Full boarding' }],
    lookingFor: [{ ar: 'لاعيبة ذكية تكتيكياً', en: 'Tactically smart players' }],
    referredCount: 21,
  }),
  club({
    id: 'enppi', name: { ar: 'إنبي', en: 'ENPPI SC' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 1985,
    about: { ar: 'مصنع النجوم. كتير من لاعيبة المنتخب عدّوا من هنا.', en: 'The star factory: a proven pathway to the national team.' },
    offers: [{ ar: 'عقد ناشئين للمميزين', en: 'Youth contracts for standouts' }],
    lookingFor: [{ ar: 'مدافعين مواليد 2010 و2011', en: 'Defenders born 2010 and 2011' }],
    referredCount: 19,
  }),
  club({
    id: 'ittihad', name: { ar: 'الاتحاد السكندري', en: 'Al Ittihad Alexandria' }, city: { ar: 'الإسكندرية', en: 'Alexandria' }, governorateId: 'alexandria', founded: 1914,
    about: { ar: 'زعيم الثغر بيبني جيل جديد من إسكندرية والبحيرة.', en: "Alexandria's historic club, building its next generation." },
    offers: [{ ar: 'منح دراسية جزئية', en: 'Partial scholarships' }],
    lookingFor: [{ ar: 'حراس مرمى', en: 'Goalkeepers' }],
    referredCount: 9,
  }),
  club({
    id: 'smouha', name: { ar: 'سموحة', en: 'Smouha SC' }, city: { ar: 'الإسكندرية', en: 'Alexandria' }, governorateId: 'alexandria', founded: 1949,
    about: { ar: 'قطاع ناشئين منظّم وملاعب نجيل طبيعي.', en: 'An organised youth sector with natural-grass pitches.' },
    offers: [{ ar: 'ملاعب نجيل طبيعي', en: 'Natural-grass pitches' }],
    lookingFor: [{ ar: 'وسط ملعب', en: 'Central midfielders' }],
    referredCount: 11,
  }),
  club({
    id: 'modern', name: { ar: 'مودرن سبورت', en: 'Modern Sport' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 2011,
    about: { ar: 'نادي شاب بيراهن على الناشئين وبيصعّدهم بدري.', en: 'A young club that bets on youth and promotes early.' },
    offers: [{ ar: 'تصعيد سريع للمميزين', en: 'Fast promotion for standouts' }],
    lookingFor: [{ ar: 'مهاجمين', en: 'Strikers' }],
    referredCount: 10,
  }),
  club({
    id: 'ceramica', name: { ar: 'سيراميكا كليوباترا', en: 'Ceramica Cleopatra' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 2007,
    about: { ar: 'نادي طموح بيدّي الشباب فرصة حقيقية في الملعب.', en: 'An ambitious club that gives youth real minutes.' },
    offers: [{ ar: 'مشاركة مع الفريق الرديف', en: 'Reserve-team minutes' }],
    lookingFor: [{ ar: 'أظهرة', en: 'Full-backs' }],
    referredCount: 8,
  }),
  club({
    id: 'mahalla', name: { ar: 'غزل المحلة', en: 'Ghazl El Mahalla' }, city: { ar: 'المحلة الكبرى', en: 'El Mahalla' }, governorateId: 'gharbia', founded: 1936,
    about: { ar: 'قلعة الدلتا. بتفتّش عن مواهب القرى والمراكز.', en: "The Delta's fortress, scouting village talent." },
    offers: [{ ar: 'سكن للمختارين', en: 'Housing for selected players' }],
    lookingFor: [{ ar: 'مهاجمين', en: 'Strikers' }],
    referredCount: 7,
  }),
  club({
    id: 'degla', name: { ar: 'وادي دجلة', en: 'Wadi Degla' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 2002,
    about: { ar: 'أقوى فريق سيدات في مصر، وأكاديميات في كل فروع النادي.', en: "Egypt's strongest women's side, with academies across its branches." },
    offers: [{ ar: 'فريق سيدات تحت 17', en: "U17 women's squad" }, { ar: 'مدربات معتمدات', en: 'Licensed women coaches' }],
    lookingFor: [{ ar: 'لاعبات من كل المحافظات', en: 'Girls from every governorate' }],
    referredCount: 14,
  }),
  club({
    id: 'nbe', name: { ar: 'البنك الأهلي', en: 'National Bank of Egypt' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 1951,
    about: { ar: 'مشروع ناشئين جديد بإمكانيات كبيرة.', en: 'A new youth project with serious resources.' },
    offers: [{ ar: 'مكافأة شهرية للناشئين', en: 'Monthly stipend for youth players' }],
    lookingFor: [{ ar: 'وسط مدافع', en: 'Defensive midfielders' }],
    referredCount: 6,
  }),
  club({
    id: 'petrojet', name: { ar: 'بتروجت', en: 'Petrojet' }, city: { ar: 'السويس', en: 'Suez' }, governorateId: 'suez', founded: 1980,
    about: { ar: 'نادي السويس. قطاع ناشئين معروف بالانضباط.', en: "Suez's club, with a youth sector known for discipline." },
    offers: [{ ar: 'سكن ووجبات', en: 'Housing and meals' }],
    lookingFor: [{ ar: 'قلب دفاع', en: 'Centre-backs' }],
    referredCount: 5,
  }),
  club({
    id: 'pharco', name: { ar: 'فاركو', en: 'Pharco FC' }, city: { ar: 'الإسكندرية', en: 'Alexandria' }, governorateId: 'alexandria', founded: 2010,
    about: { ar: 'نادي سكندري شاب بيكبر بسرعة وبيعتمد على ولاده.', en: 'A young Alexandrian club that grows through its own players.' },
    offers: [{ ar: 'متابعة بدنية وتغذية', en: 'Fitness and nutrition follow-up' }],
    lookingFor: [{ ar: 'أجنحة', en: 'Wingers' }],
    referredCount: 5,
  }),
  club({
    id: 'geish', name: { ar: 'طلائع الجيش', en: "Tala'ea El Gaish" }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 1997,
    about: { ar: 'انضباط ولياقة، ومدرسة معروفة في تجهيز الناشئين بدنياً.', en: 'Discipline and fitness: a school known for physical preparation.' },
    offers: [{ ar: 'إعداد بدني محترف', en: 'Professional physical preparation' }],
    lookingFor: [{ ar: 'لاعيبة قوية بدنياً', en: 'Physically strong players' }],
    referredCount: 4,
  }),
  club({
    id: 'hodoud', name: { ar: 'حرس الحدود', en: 'Haras El Hodoud' }, city: { ar: 'الإسكندرية', en: 'Alexandria' }, governorateId: 'alexandria', founded: 1932,
    about: { ar: 'نادي عريق من المكس، وقطاع ناشئين بيدّي فرص للي جايين من بعيد.', en: 'A historic club from El Max that gives a chance to players from far away.' },
    offers: [{ ar: 'سكن للمغتربين', en: 'Housing for out-of-town players' }],
    lookingFor: [{ ar: 'حراس مرمى', en: 'Goalkeepers' }],
    referredCount: 4,
  }),
  club({
    id: 'gouna', name: { ar: 'الجونة', en: 'El Gouna FC' }, city: { ar: 'الجونة', en: 'El Gouna' }, governorateId: 'red_sea', founded: 2003,
    about: { ar: 'أكاديمية على البحر الأحمر، بتستقبل لاعيبة من الصعيد وكل المحافظات.', en: 'An academy on the Red Sea that welcomes players from Upper Egypt and beyond.' },
    offers: [{ ar: 'إقامة كاملة في الأكاديمية', en: 'Full boarding at the academy' }],
    lookingFor: [{ ar: 'وسط ملعب', en: 'Midfielders' }],
    referredCount: 6,
  }),
  club({
    id: 'tanta', name: { ar: 'نادي طنطا', en: 'Tanta SC' }, city: { ar: 'طنطا', en: 'Tanta' }, governorateId: 'gharbia', founded: 1928, league: SECOND,
    about: { ar: 'أبناء السيد البدوي. بوابة لاعيبة الغربية والمنوفية للكورة الكبيرة.', en: 'A gateway to senior football for players from Gharbia and Monufia.' },
    offers: [{ ar: 'فرصة لعب مع الفريق الأول بدري', en: 'Early first-team football' }],
    lookingFor: [{ ar: 'أظهرة وأجنحة', en: 'Full-backs and wingers' }],
    referredCount: 3,
  }),
  club({
    id: 'dakhleya', name: { ar: 'الداخلية', en: 'El Dakhleya' }, city: { ar: 'القاهرة', en: 'Cairo' }, governorateId: 'cairo', founded: 2005, league: SECOND,
    about: { ar: 'نادي منظّم بيدّي الناشئين دقايق لعب في دوري المحترفين.', en: 'A well-run club that gives youngsters minutes in the second division.' },
    offers: [{ ar: 'دقايق لعب حقيقية', en: 'Real playing time' }],
    lookingFor: [{ ar: 'وسط ملعب', en: 'Midfielders' }],
    referredCount: 3,
  }),
];

export const CLUB_BY_ID = Object.fromEntries(CLUBS.map((c) => [c.id, c])) as Record<string, Club>;
