import { useId } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Lets a square render dissolve into the black stage: clear in the middle, black at the edges.
 * `clear` is the radius (0..0.5 of the box) that stays untouched.
 */
export function Vignette({ clear = 0.36, color = '#000000', style }: { clear?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const id = 'v' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={id} cx="50" cy="50" rx="50" ry="50" gradientUnits="userSpaceOnUse">
            <Stop offset={clear * 2} stopColor={color} stopOpacity={0} />
            <Stop offset={clear * 2 + (1 - clear * 2) * 0.6} stopColor={color} stopOpacity={0.82} />
            <Stop offset="0.96" stopColor={color} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
