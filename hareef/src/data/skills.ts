import type { L10n, Skill, SkillGroup, SkillId } from '@/types';

/** The Hareef 24-skill framework (5 groups). Ratings are 1–5 per skill. */
export const SKILLS: Skill[] = [
  // Offense (8)
  { id: 'dribbling', group: 'offense', name: { ar: 'المراوغة', en: 'Dribbling' }, icon: 'figure.soccer' },
  { id: 'finishing', group: 'offense', name: { ar: 'إنهاء الهجمة', en: 'Finishing' }, icon: 'scope' },
  { id: 'ball_control', group: 'offense', name: { ar: 'استلام الكورة', en: 'First touch' }, icon: 'soccerball' },
  { id: 'ground_pass', group: 'offense', name: { ar: 'التمرير القصير', en: 'Short passing' }, icon: 'arrow.right' },
  { id: 'long_pass', group: 'offense', name: { ar: 'التمرير الطويل', en: 'Long passing' }, icon: 'arrow.up.right' },
  { id: 'ball_carrying', group: 'offense', name: { ar: 'حمل الكورة', en: 'Ball carrying' }, icon: 'figure.run' },
  { id: 'one_v_one', group: 'offense', name: { ar: 'واحد ضد واحد', en: '1 v 1' }, icon: 'person.2.fill' },
  { id: 'change_pace', group: 'offense', name: { ar: 'تغيير الريتم', en: 'Change of pace' }, icon: 'bolt.fill' },
  // Defense (6)
  { id: 'tackle', group: 'defense', name: { ar: 'الافتكاك', en: 'Tackling' }, icon: 'shield.lefthalf.filled' },
  { id: 'interception', group: 'defense', name: { ar: 'قطع الكورة', en: 'Interceptions' }, icon: 'hand.raised.fill' },
  { id: 'duel', group: 'defense', name: { ar: 'الالتحامات', en: 'Duels' }, icon: 'figure.martial.arts' },
  { id: 'pressing', group: 'defense', name: { ar: 'الضغط', en: 'Pressing' }, icon: 'arrow.down.forward.and.arrow.up.backward' },
  { id: 'cover', group: 'defense', name: { ar: 'التغطية', en: 'Covering' }, icon: 'square.split.diagonal' },
  { id: 'aerial', group: 'defense', name: { ar: 'الكورات العالية', en: 'Aerial play' }, icon: 'arrow.up.circle' },
  // Physical (4)
  { id: 'speed', group: 'physical', name: { ar: 'السرعة', en: 'Speed' }, icon: 'hare.fill' },
  { id: 'strength', group: 'physical', name: { ar: 'القوة', en: 'Strength' }, icon: 'figure.strengthtraining.traditional' },
  { id: 'endurance', group: 'physical', name: { ar: 'التحمّل', en: 'Endurance' }, icon: 'heart.fill' },
  { id: 'agility', group: 'physical', name: { ar: 'الرشاقة', en: 'Agility' }, icon: 'figure.flexibility' },
  // Mental (3)
  { id: 'game_reading', group: 'mental', name: { ar: 'قراءة الملعب', en: 'Game reading' }, icon: 'eye.fill' },
  { id: 'commitment', group: 'mental', name: { ar: 'الالتزام', en: 'Commitment' }, icon: 'flame.fill' },
  { id: 'off_ball', group: 'mental', name: { ar: 'التحرك من غير كورة', en: 'Off-ball movement' }, icon: 'point.topleft.down.to.point.bottomright.curvepath' },
  // Goalkeeper (3)
  { id: 'gk_saves', group: 'goalkeeper', name: { ar: 'التصدّي', en: 'Shot stopping' }, icon: 'hand.raised.square.fill' },
  { id: 'gk_clearance', group: 'goalkeeper', name: { ar: 'إبعاد الكورة', en: 'Clearances' }, icon: 'arrow.up.forward.circle' },
  { id: 'gk_distribution', group: 'goalkeeper', name: { ar: 'توزيع الحارس', en: 'Distribution' }, icon: 'arrow.triangle.branch' },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<SkillId, Skill>;

export const GROUPS: { id: SkillGroup; name: L10n; short: L10n; icon: string }[] = [
  { id: 'offense', name: { ar: 'هجومي', en: 'Attack' }, short: { ar: 'هجوم', en: 'ATT' }, icon: 'flame' },
  { id: 'defense', name: { ar: 'دفاعي', en: 'Defense' }, short: { ar: 'دفاع', en: 'DEF' }, icon: 'shield' },
  { id: 'physical', name: { ar: 'بدني', en: 'Physical' }, short: { ar: 'بدني', en: 'PHY' }, icon: 'figure.run' },
  { id: 'mental', name: { ar: 'ذهني', en: 'Mental' }, short: { ar: 'ذهني', en: 'MEN' }, icon: 'brain.head.profile' },
  { id: 'goalkeeper', name: { ar: 'حراسة', en: 'Goalkeeping' }, short: { ar: 'حارس', en: 'GK' }, icon: 'hand.raised' },
];

/** Pro threshold on the 0-100 Hareef Score. */
export const PRO_THRESHOLD = 65;
export const TALENT_THRESHOLD = 50;

export const LEVELS: { level: 1 | 2 | 3 | 4 | 5; name: L10n; rule: L10n; icon: string }[] = [
  { level: 1, name: { ar: 'مبتدئ', en: 'Beginner' }, rule: { ar: 'عملت حسابك على حرّيف', en: 'You created your account' }, icon: 'circle' },
  { level: 2, name: { ar: 'لاعب', en: 'Player' }, rule: { ar: 'كمّلت بروفايلك الأساسي', en: 'Basic profile completed' }, icon: 'circle.lefthalf.filled' },
  { level: 3, name: { ar: 'واعد', en: 'Promise' }, rule: { ar: 'أول فيديو ماتش اتقيّم', en: 'First match video rated' }, icon: 'star.leadinghalf.filled' },
  { level: 4, name: { ar: 'موهبة', en: 'Talent' }, rule: { ar: 'سكور 50+ في 3 فيديوهات', en: 'Score 50+ across 3 videos' }, icon: 'star.fill' },
  { level: 5, name: { ar: 'محترف', en: 'Pro' }, rule: { ar: 'سكور 65+ ومحلل أكّد مستواك', en: 'Score 65+ confirmed by an analyst' }, icon: 'crown.fill' },
];

/** Group weights by position line, used to compute the Hareef Score. */
const WEIGHTS: Record<'gk' | 'def' | 'mid' | 'att', Record<SkillGroup, number>> = {
  gk: { goalkeeper: 0.55, mental: 0.2, physical: 0.15, defense: 0.1, offense: 0 },
  def: { defense: 0.45, physical: 0.2, mental: 0.2, offense: 0.15, goalkeeper: 0 },
  mid: { offense: 0.35, defense: 0.2, mental: 0.25, physical: 0.2, goalkeeper: 0 },
  att: { offense: 0.55, physical: 0.2, mental: 0.2, defense: 0.05, goalkeeper: 0 },
};

/** Average of rated skills in a group (1–5) or null. */
export function groupAverage(ratings: { skillId: SkillId; value: number }[], group: SkillGroup): number | null {
  const vals = ratings.filter((r) => SKILL_BY_ID[r.skillId]?.group === group).map((r) => r.value);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/** Hareef Score 0–100 from 1–5 ratings, weighted by the player's position line. */
export function computeScore(ratings: { skillId: SkillId; value: number }[], line: 'gk' | 'def' | 'mid' | 'att'): number {
  const w = WEIGHTS[line];
  let total = 0;
  let wsum = 0;
  (Object.keys(w) as SkillGroup[]).forEach((g) => {
    const avg = groupAverage(ratings, g);
    if (avg != null && w[g] > 0) {
      total += ((avg - 1) / 4) * 100 * w[g];
      wsum += w[g];
    }
  });
  return wsum ? Math.round(total / wsum) : 0;
}

/** Every skill and group value is shown on 0-100 (the same scale as the Score and the pro line). A match rating stays out of 5. */
export const to100 = (v: number) => Math.round(((Math.max(1, Math.min(5, v)) - 1) / 4) * 100);
