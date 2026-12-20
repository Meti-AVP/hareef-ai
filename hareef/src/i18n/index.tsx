import { useCallback, useMemo } from 'react';
import type { TextStyle, ViewStyle } from 'react-native';

import { useApp } from '@/store';
import type { L10n, Lang } from '@/types';
import { common } from './common';
import { strings as areaStrings } from './strings';

type Dict = Record<string, string>;

const DICTS: Record<Lang, Dict> = {
  ar: { ...common.ar, ...areaStrings.ar },
  en: { ...common.en, ...areaStrings.en },
};

const AR_DIGITS = false; // Western digits by design (docs/DESIGN.md §5.5)

function interpolate(s: string, params?: Record<string, string | number>) {
  if (!params) return s;
  return s.replace(/\{\{(\w+)\}\}/g, (_, k) => (params[k] != null ? String(params[k]) : `{{${k}}}`));
}

export function translate(lang: Lang, key: string, params?: Record<string, string | number>) {
  const s = DICTS[lang][key] ?? DICTS.en[key] ?? key;
  return interpolate(s, params);
}

/**
 * Language + direction for the whole app. Direction is handled manually (no I18nManager reload),
 * so language switching is live inside Expo Go.
 */
export function useI18n() {
  const lang = useApp((s) => s.lang);
  const isRTL = lang === 'ar';

  const t = useCallback((key: string, params?: Record<string, string | number>) => translate(lang, key, params), [lang]);
  /** Pick the right side of a bilingual value. */
  const L = useCallback((v: L10n | undefined | null) => (v ? v[lang] : ''), [lang]);
  /** Inline bilingual copy: tx('ارفع ماتش', 'Upload a match'). */
  const tx = useCallback((ar: string, en: string) => (lang === 'ar' ? ar : en), [lang]);

  return useMemo(
    () => ({
      lang,
      isRTL,
      t,
      L,
      tx,
      /** row direction that follows reading direction */
      row: (isRTL ? 'row-reverse' : 'row') as ViewStyle['flexDirection'],
      /** text alignment at the reading start */
      align: (isRTL ? 'right' : 'left') as TextStyle['textAlign'],
      /** absolute-position helpers: start(12) is { right: 12 } in Arabic, { left: 12 } in English. Never use the start/end style keys. */
      start: (n: number) => (isRTL ? { right: n } : { left: n }),
      end: (n: number) => (isRTL ? { left: n } : { right: n }),
      /** +1 in LTR, -1 in RTL: multiply horizontal translations/offsets */
      sign: isRTL ? -1 : 1,
      /** chevron that points "forward" in the reading direction */
      forwardChevron: isRTL ? 'chevron.left' : 'chevron.right',
      backChevron: isRTL ? 'chevron.right' : 'chevron.left',
      num: (n: number, digits = 0) =>
        AR_DIGITS && isRTL ? n.toLocaleString('ar-EG', { maximumFractionDigits: digits }) : n.toFixed(digits),
      date: (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
        new Date(iso).toLocaleDateString(isRTL ? 'ar-EG-u-nu-latn' : 'en-GB', opts),
    }),
    [lang, isRTL, t, L, tx],
  );
}

export type I18n = ReturnType<typeof useI18n>;
