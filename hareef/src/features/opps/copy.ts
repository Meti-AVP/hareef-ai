/**
 * Words for opportunities, clubs and applications, in Egyptian Arabic and English.
 * One place so a row, a card and a page always say the same thing about the same state.
 */
import { useMemo } from 'react';

import { POSITION_BY_ID } from '@/data/geo';
import { useI18n } from '@/i18n';
import { birthYearsText, govScope, isAllPositions, type RankedOpp } from '@/logic/opps/logic';
import { useApp } from '@/store';
import type { ApplicationStatus, Lang, Opportunity, PositionId } from '@/types';

const LRE = String.fromCharCode(0x202a);
const PDF = String.fromCharCode(0x202c);

export type FitTone = 'lime' | 'plus' | 'text' | 'dim';
export interface Fit {
  text: string;
  tone: FitTone;
}

const STATUS: Record<ApplicationStatus, [string, string]> = {
  applied: ['قدّمت', 'Applied'],
  review: ['تحت المراجعة', 'In review'],
  shortlisted: ['في القايمة القصيرة', 'Shortlisted'],
  referred: ['اترشّحت للنادي', 'Referred to the club'],
  invited: ['معزوم على الاختبار', 'Invited to the trial'],
  signed: ['اتعاقدت', 'Signed'],
  not_selected: ['ما اتختارتش المرة دي', 'Not selected this time'],
};

/** `mine` = the player's positions, first choice first: lets the fit line name the position that matches. */
export function makeCopy(lang: Lang, mine: PositionId[] = []) {
  const ar = lang === 'ar';
  const tx = (a: string, e: string) => (ar ? a : e);

  /** unit after a count of days, as people say it */
  const dayUnit = (n: number) => (ar ? (n >= 3 && n <= 10 ? 'أيام' : 'يوم') : n === 1 ? 'day' : 'days');
  const daysLeft = (n: number) => (ar ? (n <= 0 ? 'بيقفل النهارده' : n === 1 ? 'باقي يوم واحد' : n === 2 ? 'باقي يومين' : `باقي ${n} ${dayUnit(n)}`) : n <= 0 ? 'Closes today' : `${n} ${dayUnit(n)} left`);
  /** short = "2009–10" for a range, where a row has little room (wrapped left-to-right so Arabic does not flip it) */
  const born = (o: Opportunity, short = false) => {
    const y = short && o.birthYears[0] !== o.birthYears[1] ? `${LRE}${o.birthYears[0]}–${String(o.birthYears[1]).slice(2)}${PDF}` : birthYearsText(o);
    return tx(`مواليد ${y}`, `Born ${y}`);
  };
  /** names of the wanted positions, the player's own first */
  const positions = (o: Opportunity, full = false) =>
    isAllPositions(o)
      ? [tx('كل المراكز', 'All positions')]
      : [...o.positions].sort((a, b) => Number(mine.includes(b)) - Number(mine.includes(a))).map((x) => (full ? POSITION_BY_ID[x].name[lang] : POSITION_BY_ID[x].short[lang]));
  /** "+2": how many more, kept left-to-right so the plus stays in front */
  const more = (n: number) => `${LRE}+${n}${PDF}`;
  const spots = (n: number) => (ar ? (n === 1 ? 'مكان واحد' : n === 2 ? 'مكانين' : n <= 10 ? `${n} أماكن` : `${n} مكان`) : `${n} ${n === 1 ? 'place' : 'places'}`);
  const status = (s: ApplicationStatus) => STATUS[s][ar ? 0 : 1];
  const openCount = (n: number) => (ar ? (n === 0 ? 'مفيش فرص دلوقتي' : n === 1 ? 'فرصة مفتوحة' : n === 2 ? 'فرصتين مفتوحين' : `${n} فرص مفتوحة`) : n === 0 ? 'Nothing open now' : n === 1 ? '1 open opportunity' : `${n} open opportunities`);

  /** the honest one-line answer to "is this for me?" */
  const fit = (r: Pick<RankedOpp, 'o' | 'reason'>, st?: ApplicationStatus): Fit => {
    const o = r.o;
    switch (r.reason) {
      case 'ok': {
        if (isAllPositions(o)) return { tone: 'lime', text: o.governorates === 'all' ? tx('كل المراكز مطلوبة', 'Every position is wanted') : tx(`للاعيبة ${govScope(o, 'ar').text} · كل المراكز`, `For ${govScope(o, 'en').text} · every position`) };
        const at = mine.findIndex((x) => o.positions.includes(x));
        if (at < 0) return { tone: 'lime', text: tx('مناسبة لسنّك', 'Fits your age') };
        const name = POSITION_BY_ID[mine[at]].name[lang];
        return { tone: 'lime', text: at === 0 ? tx(`على مركزك: ${name}`, `Your position: ${name}`) : tx(`على مركزك التاني: ${name}`, `Your second position: ${name}`) };
      }
      case 'applied':
        return { tone: 'lime', text: st && st !== 'applied' ? tx(`قدّمت · ${status(st)}`, `Applied · ${status(st)}`) : tx('قدّمت عليها', 'You applied') };
      case 'plus':
        return { tone: 'plus', text: tx('مناسبة ليك · لمشتركي بلس', 'Fits you · Plus members only') };
      case 'quota':
        return { tone: 'plus', text: tx('مناسبة ليك · تقديمات الشهر خلصت', 'Fits you · no applications left this month') };
      case 'video':
        return { tone: 'text', text: tx('محتاج ماتش متقيّم علشان تقدّم', 'You need one rated match to apply') };
      case 'profile':
        return { tone: 'text', text: tx('كمّل بروفايلك علشان نعرف تناسبك ولا لأ', 'Finish your profile to see if it fits') };
      case 'guardian':
        return { tone: 'text', text: tx('مستنيين موافقة ولي أمرك', 'Waiting for your guardian') };
      case 'age':
        return { tone: 'dim', text: tx(`لمواليد ${birthYearsText(o)} بس`, `Born ${birthYearsText(o)} only`) };
      case 'division':
        return { tone: 'dim', text: o.division === 'women' ? tx('لفريق السيدات', "For the women's squad") : tx('لفريق الرجالة', "For the men's squad") };
      case 'region':
        return { tone: 'dim', text: tx(`للاعيبة ${govScope(o, 'ar').text} بس`, `Only for players from ${govScope(o, 'en').text}`) };
      case 'position':
        return { tone: 'dim', text: tx('مش على مركزك', 'Not your position') };
      case 'closed':
      default:
        return { tone: 'dim', text: tx('التقديم قفل', 'Applications closed') };
    }
  };

  return { tx, dayUnit, daysLeft, born, positions, more, spots, status, openCount, fit };
}

export type OppCopy = ReturnType<typeof makeCopy>;

export function useOppCopy() {
  const { lang } = useI18n();
  const mine = useApp((s) => s.profile.positions);
  return useMemo(() => makeCopy(lang, mine), [lang, mine]);
}
