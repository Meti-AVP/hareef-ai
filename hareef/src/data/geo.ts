import type { Governorate, Position, PositionId } from '@/types';

export const POSITIONS: Position[] = [
  { id: 'GK', name: { ar: 'حارس مرمى', en: 'Goalkeeper' }, short: { ar: 'حارس', en: 'GK' }, x: 0.5, y: 0.06, line: 'gk' },
  { id: 'RB', name: { ar: 'ظهير يمين', en: 'Right back' }, short: { ar: 'ظ.يمين', en: 'RB' }, x: 0.86, y: 0.26, line: 'def' },
  { id: 'RCB', name: { ar: 'قلب دفاع يمين', en: 'Right centre-back' }, short: { ar: 'ق.د يمين', en: 'RCB' }, x: 0.63, y: 0.2, line: 'def' },
  { id: 'LCB', name: { ar: 'قلب دفاع شمال', en: 'Left centre-back' }, short: { ar: 'ق.د شمال', en: 'LCB' }, x: 0.37, y: 0.2, line: 'def' },
  { id: 'LB', name: { ar: 'ظهير شمال', en: 'Left back' }, short: { ar: 'ظ.شمال', en: 'LB' }, x: 0.14, y: 0.26, line: 'def' },
  { id: 'DM', name: { ar: 'لاعب ارتكاز', en: 'Defensive midfielder' }, short: { ar: 'ارتكاز', en: 'DM' }, x: 0.5, y: 0.38, line: 'mid' },
  { id: 'RCM', name: { ar: 'وسط يمين', en: 'Right midfielder' }, short: { ar: 'وسط يمين', en: 'RCM' }, x: 0.7, y: 0.52, line: 'mid' },
  { id: 'LCM', name: { ar: 'وسط شمال', en: 'Left midfielder' }, short: { ar: 'وسط شمال', en: 'LCM' }, x: 0.3, y: 0.52, line: 'mid' },
  { id: 'RW', name: { ar: 'جناح يمين', en: 'Right winger' }, short: { ar: 'ج.يمين', en: 'RW' }, x: 0.84, y: 0.74, line: 'att' },
  { id: 'LW', name: { ar: 'جناح شمال', en: 'Left winger' }, short: { ar: 'ج.شمال', en: 'LW' }, x: 0.16, y: 0.74, line: 'att' },
  { id: 'ST', name: { ar: 'رأس حربة', en: 'Striker' }, short: { ar: 'مهاجم', en: 'ST' }, x: 0.5, y: 0.86, line: 'att' },
];

export const POSITION_BY_ID = Object.fromEntries(POSITIONS.map((p) => [p.id, p])) as Record<PositionId, Position>;

export const GOVERNORATES: Governorate[] = [
  { id: 'cairo', name: { ar: 'القاهرة', en: 'Cairo' }, region: 'greater_cairo' },
  { id: 'giza', name: { ar: 'الجيزة', en: 'Giza' }, region: 'greater_cairo' },
  { id: 'qalyubia', name: { ar: 'القليوبية', en: 'Qalyubia' }, region: 'greater_cairo' },
  { id: 'alexandria', name: { ar: 'الإسكندرية', en: 'Alexandria' }, region: 'alexandria' },
  { id: 'beheira', name: { ar: 'البحيرة', en: 'Beheira' }, region: 'delta' },
  { id: 'gharbia', name: { ar: 'الغربية', en: 'Gharbia' }, region: 'delta' },
  { id: 'dakahlia', name: { ar: 'الدقهلية', en: 'Dakahlia' }, region: 'delta' },
  { id: 'sharqia', name: { ar: 'الشرقية', en: 'Sharqia' }, region: 'delta' },
  { id: 'monufia', name: { ar: 'المنوفية', en: 'Monufia' }, region: 'delta' },
  { id: 'kafr_el_sheikh', name: { ar: 'كفر الشيخ', en: 'Kafr El Sheikh' }, region: 'delta' },
  { id: 'damietta', name: { ar: 'دمياط', en: 'Damietta' }, region: 'delta' },
  { id: 'port_said', name: { ar: 'بورسعيد', en: 'Port Said' }, region: 'canal' },
  { id: 'ismailia', name: { ar: 'الإسماعيلية', en: 'Ismailia' }, region: 'canal' },
  { id: 'suez', name: { ar: 'السويس', en: 'Suez' }, region: 'canal' },
  { id: 'fayoum', name: { ar: 'الفيوم', en: 'Faiyum' }, region: 'upper' },
  { id: 'beni_suef', name: { ar: 'بني سويف', en: 'Beni Suef' }, region: 'upper' },
  { id: 'minya', name: { ar: 'المنيا', en: 'Minya' }, region: 'upper' },
  { id: 'assiut', name: { ar: 'أسيوط', en: 'Assiut' }, region: 'upper' },
  { id: 'sohag', name: { ar: 'سوهاج', en: 'Sohag' }, region: 'upper' },
  { id: 'qena', name: { ar: 'قنا', en: 'Qena' }, region: 'upper' },
  { id: 'luxor', name: { ar: 'الأقصر', en: 'Luxor' }, region: 'upper' },
  { id: 'aswan', name: { ar: 'أسوان', en: 'Aswan' }, region: 'upper' },
  { id: 'red_sea', name: { ar: 'البحر الأحمر', en: 'Red Sea' }, region: 'frontier' },
  { id: 'new_valley', name: { ar: 'الوادي الجديد', en: 'New Valley' }, region: 'frontier' },
  { id: 'matrouh', name: { ar: 'مطروح', en: 'Matrouh' }, region: 'frontier' },
  { id: 'north_sinai', name: { ar: 'شمال سيناء', en: 'North Sinai' }, region: 'frontier' },
  { id: 'south_sinai', name: { ar: 'جنوب سيناء', en: 'South Sinai' }, region: 'frontier' },
];

export const GOV_BY_ID = Object.fromEntries(GOVERNORATES.map((g) => [g.id, g])) as Record<string, Governorate>;

/** Current demo year (age categories are computed from birth year). */
export const CURRENT_YEAR = 2026;
export const ageFromBirthYear = (y: number) => CURRENT_YEAR - y;
