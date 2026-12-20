import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

const square = (cx: number, cy: number, r: number, rot: number) =>
  [0, 1, 2, 3].map((k) => {
    const a = rot + (k * Math.PI) / 2;
    return `${k ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ') + ' Z';

/**
 * Pearl line work for the inside of a petrol window (docs/UX_SIMPLIFY.md 4.4, case 3): a khatam (the eight-point
 * star of two squares) inside fine rings, gold at 0.10 to 0.16, 0.75 to 1 pt, static. Place it on the half of the
 * window that holds no text. Draws nothing in Night (Night ornaments live only on card families).
 */
export function Khatam({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  const { C, isLight } = useTheme();
  if (!isLight) return null;
  const c = size / 2;
  const R = size / 2 - 1;
  return (
    <Svg pointerEvents="none" width={size} height={size} style={style}>
      <Circle cx={c} cy={c} r={R} stroke={C.goldHi} strokeOpacity={0.16} strokeWidth={1} fill="none" />
      <Circle cx={c} cy={c} r={R * 0.86} stroke={C.goldHi} strokeOpacity={0.1} strokeWidth={0.75} fill="none" />
      <Path d={square(c, c, R * 0.72, 0) + ' ' + square(c, c, R * 0.72, Math.PI / 4)} stroke={C.goldHi} strokeOpacity={0.14} strokeWidth={0.9} fill="none" />
      <Circle cx={c} cy={c} r={R * 0.4} stroke={C.goldHi} strokeOpacity={0.1} strokeWidth={0.75} fill="none" />
    </Svg>
  );
}
