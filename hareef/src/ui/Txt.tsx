import { Text, type TextProps, View, type ViewProps } from 'react-native';

import { useI18n } from '@/i18n';
import { TYPE, type TypeVariant, useTheme } from '@/theme';

export interface TxtProps extends TextProps {
  v?: TypeVariant;
  color?: string;
  /** start = the reading side (right in Arabic) */
  align?: 'start' | 'center' | 'end';
}

/** All text in the app. Alexandria, fixed scale, follows the reading direction. */
export function Txt({ v = 'body', color, align = 'start', style, ...p }: TxtProps) {
  const { isRTL } = useI18n();
  const { C } = useTheme();
  const numeric = v.startsWith('num') || v === 'track';
  const textAlign = align === 'center' ? 'center' : (align === 'start') === isRTL ? 'right' : 'left';
  return (
    <Text
      allowFontScaling={false}
      {...p}
      style={[TYPE[v], { color: color ?? C.text, textAlign, writingDirection: numeric ? 'ltr' : isRTL ? 'rtl' : 'ltr' }, style]}
    />
  );
}

/** Horizontal row that follows the reading direction (direction is set once on Screen). */
export function Row({ gap = 0, align = 'center', justify, wrap, style, ...p }: ViewProps & { gap?: number; align?: 'center' | 'flex-start' | 'flex-end' | 'stretch' | 'baseline'; justify?: 'space-between' | 'center' | 'flex-start' | 'flex-end' | 'space-around'; wrap?: boolean }) {
  return <View {...p} style={[{ flexDirection: 'row', alignItems: align, justifyContent: justify, gap, flexWrap: wrap ? 'wrap' : undefined }, style]} />;
}

export const Spacer = ({ h = 0, w = 0, flex }: { h?: number; w?: number; flex?: number }) => <View style={{ height: h, width: w, flex }} />;
