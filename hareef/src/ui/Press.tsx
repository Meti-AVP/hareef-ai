import { type ReactNode } from 'react';
import { type GestureResponderEvent, type Insets, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic, spring } from '@/theme';

const APressable = Animated.createAnimatedComponent(Pressable);

export interface PressProps {
  children?: ReactNode;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  /** scale while pressed */
  scale?: number;
  feedback?: keyof typeof haptic | false;
  disabled?: boolean;
  hitSlop?: number | Insets;
  testID?: string;
  accessibilityLabel?: string;
}

/** Every tappable thing: springs down under the finger and ticks. Never changes opacity (safe on glass). */
export function Press({ children, onPress, onLongPress, style, scale = 0.96, feedback = 'tap', disabled, hitSlop, testID, accessibilityLabel }: PressProps) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => {
        s.value = withSpring(scale, spring.snap);
      }}
      onPressOut={() => {
        s.value = withSpring(1, spring.snap);
      }}
      onLongPress={onLongPress}
      onPress={(e) => {
        if (feedback) haptic[feedback]();
        onPress?.(e);
      }}
      style={[style, a]}>
      {children}
    </APressable>
  );
}
