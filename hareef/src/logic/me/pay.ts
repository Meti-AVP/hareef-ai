import { create } from 'zustand';

import type { PlanId } from './plans';

export type PayMethod = 'vodafone' | 'fawry' | 'instapay' | 'meeza';

/** A Fawry reference that was issued but not paid yet: checkout ends as "waiting" and Plus stays closed until it is. */
export interface PendingPay {
  ref: string;
  plan: PlanId;
  /** ISO time it was issued (valid 48 hours) */
  at: string;
}

interface PayState {
  pending: PendingPay | null;
  setPending: (p: PendingPay | null) => void;
}
/** Session-only (a demo has no payment backend): what is still owed, so /plus can show it. */
export const usePay = create<PayState>((set) => ({ pending: null, setPending: (pending) => set({ pending }) }));

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic 9-digit Fawry-style reference for this player and plan (demo). */
export function fawryRef(username: string, plan: PlanId) {
  const n = 100000000 + (hash(`${username}:${plan}:fawry`) % 900000000);
  return String(n);
}

/** Deterministic receipt number (demo), e.g. "HRF-2612-48170". */
export function receiptNo(username: string, plan: PlanId, method: PayMethod) {
  return `HRF-2612-${String(10000 + (hash(`${username}:${plan}:${method}`) % 90000))}`;
}

/** Egyptian mobile wallet number: 11 digits, 010 / 011 / 012 / 015. */
export const validWallet = (digits: string) => /^01[0125]\d{8}$/.test(digits);
/** "01001234567" -> "0100 123 4567" */
export const spaceWallet = (d: string) => [d.slice(0, 4), d.slice(4, 7), d.slice(7, 11)].filter(Boolean).join(' ');
/** the same, kept left-to-right when it sits inside an Arabic sentence (otherwise the groups are read in reverse) */
export const ltr = (s: string) => `\u2066${s}\u2069`;
/** "+20 100 123 4567" -> "01001234567" */
export const localMobile = (phone?: string) => {
  const d = (phone ?? '').replace(/\D/g, '');
  return d.startsWith('20') ? `0${d.slice(2)}`.slice(0, 11) : d.slice(0, 11);
};
