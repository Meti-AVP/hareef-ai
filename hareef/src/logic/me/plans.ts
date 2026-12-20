import { PLUS_PRICES } from '@/data/content';

export type PlanId = 'monthly' | 'yearly';

/** Plans derived from PLUS_PRICES (EGP). Yearly saving vs 12 × monthly. */
export const PLANS: Record<PlanId, { id: PlanId; price: number; perMonth: number; months: number }> = {
  monthly: { id: 'monthly', price: PLUS_PRICES.monthlyEgp, perMonth: PLUS_PRICES.monthlyEgp, months: 1 },
  yearly: { id: 'yearly', price: PLUS_PRICES.yearlyEgp, perMonth: Math.round(PLUS_PRICES.yearlyEgp / 12), months: 12 },
};

export const YEARLY_SAVING_PCT = Math.round((1 - PLUS_PRICES.yearlyEgp / (PLUS_PRICES.monthlyEgp * 12)) * 100);

/** Plus benefits shown on the paywall (SF Symbols). */
export const BENEFITS: { key: string; icon: string }[] = [
  { key: 'skills', icon: 'chart.bar.doc.horizontal.fill' },
  { key: 'apply', icon: 'infinity' },
  { key: 'compare', icon: 'person.2.wave.2.fill' },
  { key: 'report', icon: 'doc.richtext.fill' },
  { key: 'fast', icon: 'bolt.fill' },
  { key: 'downloads', icon: 'arrow.down.circle.fill' },
  { key: 'tips', icon: 'play.square.stack.fill' },
  { key: 'value', icon: 'chart.line.uptrend.xyaxis' },
];

/** Demo renewal date from "today" (2026-12-07). */
export function renewalDate(plan: PlanId) {
  const d = new Date('2026-12-07T12:00:00');
  d.setMonth(d.getMonth() + PLANS[plan].months);
  return d.toISOString();
}
