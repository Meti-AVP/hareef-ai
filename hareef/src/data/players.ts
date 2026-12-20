import type { FootStats, Player, SkillId, SkillRating } from '@/types';
import { SKILLS } from './skills';

/** Deterministic pseudo-random so demo data is stable between reloads. */
function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Build 1–5 ratings around a base, with per-skill overrides. Goalkeeper skills only for keepers. */
export function makeSkills(seed: number, base: number, overrides: Partial<Record<SkillId, number>> = {}, keeper = false): SkillRating[] {
  const rnd = seeded(seed);
  return SKILLS.filter((s) => (keeper ? true : s.group !== 'goalkeeper')).map((s) => {
    const v = overrides[s.id] ?? base + (rnd() - 0.5) * 1.2;
    return { skillId: s.id, value: Math.round(Math.min(5, Math.max(1, v)) * 10) / 10 };
  });
}

export function makeFoot(rightPct: number, weakFoot: FootStats['weakFoot'], qR: number, qL: number): FootStats {
  const touches = 240;
  const r = Math.round((touches * rightPct) / 100);
  return {
    rightPct,
    leftPct: 100 - rightPct,
    weakFoot,
    touches: { right: r, left: touches - r },
    passes: { right: Math.round(r * 0.42), left: Math.round((touches - r) * 0.4) },
    shots: { right: Math.max(1, Math.round(r * 0.05)), left: Math.max(0, Math.round((touches - r) * 0.05)) },
    quality: { right: qR, left: qL },
  };
}

/** DEMO DATA — fictional players. */
export const PLAYERS: Player[] = [
  {
    id: 'p-omar', name: { ar: 'عمر حسن', en: 'Omar Hassan' }, birthYear: 2010, governorateId: 'sohag', positions: ['ST'], foot: 'right', division: 'men',
    level: 5, score: 71, heightCm: 178, weightKg: 66, hue: 28, skills: makeSkills(11, 3.9, { finishing: 4.7, off_ball: 4.4, speed: 4.2 }),
    footStats: makeFoot(74, 3, 86, 61), percentile: 96, currentClub: { ar: 'مركز شباب طهطا', en: 'Tahta Youth Centre' },
    story: { ar: 'من ملعب مركز شباب في سوهاج لاختبار في بيراميدز خلال 6 أسابيع.', en: 'From a Sohag youth-centre pitch to a Pyramids trial in 6 weeks.' }, signedWith: 'pyramids',
  },
  {
    id: 'p-malak', name: { ar: 'ملك أحمد', en: 'Malak Ahmed' }, birthYear: 2011, governorateId: 'dakahlia', positions: ['LW', 'RW'], foot: 'left', division: 'women',
    level: 5, score: 68, heightCm: 162, weightKg: 52, hue: 300, skills: makeSkills(12, 3.8, { dribbling: 4.8, one_v_one: 4.6, change_pace: 4.4 }),
    footStats: makeFoot(22, 4, 70, 91), percentile: 94,
    story: { ar: 'أول لاعبة من حرّيف تنضم لفريق سيدات تحت 17.', en: "Hareef's first player to join a U17 women's squad." }, signedWith: 'degla',
  },
  {
    id: 'p-ziad', name: { ar: 'زياد محمود', en: 'Ziad Mahmoud' }, birthYear: 2010, governorateId: 'alexandria', positions: ['DM', 'RCM'], foot: 'right', division: 'men',
    level: 4, score: 63, heightCm: 176, weightKg: 64, hue: 200, skills: makeSkills(13, 3.6, { game_reading: 4.6, interception: 4.3, ground_pass: 4.4 }),
    footStats: makeFoot(65, 4, 82, 74), percentile: 88,
  },
  {
    id: 'p-marwan', name: { ar: 'مروان طارق', en: 'Marwan Tarek' }, birthYear: 2009, governorateId: 'giza', positions: ['RCB', 'LCB'], foot: 'right', division: 'men',
    level: 4, score: 60, heightCm: 186, weightKg: 75, hue: 210, skills: makeSkills(14, 3.4, { aerial: 4.6, tackle: 4.2, strength: 4.4 }),
    footStats: makeFoot(81, 2, 78, 48), percentile: 82,
  },
  {
    id: 'p-adham', name: { ar: 'أدهم سامي', en: 'Adham Samy' }, birthYear: 2011, governorateId: 'cairo', positions: ['RCM', 'LCM'], foot: 'both', division: 'men',
    level: 4, score: 62, heightCm: 168, weightKg: 57, hue: 150, skills: makeSkills(15, 3.6, { long_pass: 4.5, ground_pass: 4.4, ball_control: 4.3 }),
    footStats: makeFoot(52, 5, 84, 83), percentile: 86, signedWith: 'zamalek',
    story: { ar: 'اتشاف بسبب تمريراته الطويلة بالقدمين.', en: 'Spotted for his two-footed long passing.' },
  },
  {
    id: 'p-hamza', name: { ar: 'حمزة إبراهيم', en: 'Hamza Ibrahim' }, birthYear: 2010, governorateId: 'port_said', positions: ['LB'], foot: 'left', division: 'men',
    level: 3, score: 52, heightCm: 171, weightKg: 60, hue: 120, skills: makeSkills(16, 3.2, { speed: 4.1, cover: 3.8 }),
    footStats: makeFoot(18, 2, 60, 77), percentile: 64,
  },
  {
    id: 'p-jana', name: { ar: 'جنى خالد', en: 'Jana Khaled' }, birthYear: 2012, governorateId: 'cairo', positions: ['GK'], foot: 'right', division: 'women',
    level: 4, score: 61, heightCm: 167, weightKg: 55, hue: 340, skills: makeSkills(17, 3.5, { gk_saves: 4.6, gk_distribution: 4.0, agility: 4.2 }, true),
    footStats: makeFoot(83, 2, 72, 41), percentile: 85,
  },
  {
    id: 'p-karim', name: { ar: 'كريم عبد الرحمن', en: 'Karim Abdelrahman' }, birthYear: 2010, governorateId: 'minya', positions: ['RW', 'ST'], foot: 'right', division: 'men',
    level: 4, score: 59, heightCm: 170, weightKg: 58, hue: 40, skills: makeSkills(18, 3.4, { speed: 4.6, change_pace: 4.3, finishing: 3.9 }),
    footStats: makeFoot(77, 3, 81, 58), percentile: 79,
  },
  {
    id: 'p-seif', name: { ar: 'سيف الدين وليد', en: 'Seif Eldin Walid' }, birthYear: 2010, governorateId: 'ismailia', positions: ['LW'], foot: 'left', division: 'men',
    level: 4, score: 64, heightCm: 169, weightKg: 58, hue: 55, skills: makeSkills(19, 3.7, { dribbling: 4.7, one_v_one: 4.4, ball_carrying: 4.3 }),
    footStats: makeFoot(28, 3, 66, 89), percentile: 91,
  },
  {
    id: 'p-yassin', name: { ar: 'ياسين مصطفى', en: 'Yassin Mostafa' }, birthYear: 2010, governorateId: 'gharbia', positions: ['LW', 'LCM'], foot: 'right', division: 'men',
    level: 3, score: 55, heightCm: 166, weightKg: 55, hue: 180, skills: makeSkills(20, 3.3, { dribbling: 4.0, commitment: 4.2 }),
    footStats: makeFoot(70, 3, 75, 57), percentile: 70,
  },
  {
    id: 'p-nour', name: { ar: 'نور الهدى سعيد', en: 'Nour Elhoda Saeed' }, birthYear: 2011, governorateId: 'aswan', positions: ['ST'], foot: 'right', division: 'women',
    level: 3, score: 54, heightCm: 160, weightKg: 50, hue: 260, skills: makeSkills(21, 3.3, { finishing: 4.2, speed: 4.0 }),
    footStats: makeFoot(79, 2, 76, 44), percentile: 68,
  },
  {
    id: 'p-ali', name: { ar: 'علي رضا', en: 'Ali Reda' }, birthYear: 2010, governorateId: 'assiut', positions: ['LW', 'RW'], foot: 'right', division: 'men',
    level: 4, score: 66, heightCm: 172, weightKg: 60, hue: 90, skills: makeSkills(22, 3.8, { dribbling: 4.6, speed: 4.5, change_pace: 4.4, long_pass: 3.9 }),
    footStats: makeFoot(62, 4, 85, 73), percentile: 93,
  },
];

export const PLAYER_BY_ID = Object.fromEntries(PLAYERS.map((p) => [p.id, p])) as Record<string, Player>;
