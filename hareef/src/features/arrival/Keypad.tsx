import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic, spring, useTheme } from '@/theme';
import { Glass, Icon, Txt } from '@/ui';

const APressable = Animated.createAnimatedComponent(Pressable);

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'del'],
];
/** two rows of five, for a panel with little height; delete then lives in the field (PhoneField onDelete) */
const ROWS_WIDE = [
  ['1', '2', '3', '4', '5'],
  ['6', '7', '8', '9', '0'],
];

/**
 * The number pad is part of the design, not the system keyboard: keys of clear Liquid Glass that react to the
 * finger (iOS 26) and thin numerals. The key sinks under the finger; no light rises in it (UX_SIMPLIFY L12).
 * Always left-to-right, like every phone keypad.
 */
export function Keypad({ onKey, onDelete, onClear, disabled, keyHeight = 60, gap = 8, wide, style }: { onKey: (k: string) => void; onDelete: () => void; onClear?: () => void; disabled?: boolean; keyHeight?: number; gap?: number; /** two rows of five instead of the phone layout */ wide?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ direction: 'ltr', gap }, style]}>
      {(wide ? ROWS_WIDE : ROWS).map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap }}>
          {row.map((k, c) =>
            k === '' ? (
              <View key={c} style={{ flex: 1 }} />
            ) : (
              <Key key={c} k={k} height={keyHeight} disabled={disabled} onPress={() => (k === 'del' ? onDelete() : onKey(k))} onLongPress={k === 'del' ? onClear : undefined} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function Key({ k, height, onPress, onLongPress, disabled }: { k: string; height: number; onPress: () => void; onLongPress?: () => void; disabled?: boolean }) {
  const { C } = useTheme();
  const p = useSharedValue(0);
  // the key sinks under the finger (transform only: it is glass)
  const body = useAnimatedStyle(() => ({ transform: [{ scale: 1 - p.value * 0.045 }] }));
  return (
    <APressable
      testID={`key-${k}`}
      accessibilityRole="button"
      accessibilityLabel={k === 'del' ? 'delete' : k}
      disabled={disabled}
      onPressIn={() => {
        p.value = withSpring(1, spring.snap);
        haptic.tap();
      }}
      onPressOut={() => {
        p.value = withSpring(0, spring.flow);
      }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.key, { height }, body]}>
      <Glass clear interactive radius={18} style={styles.face}>
        {k === 'del' ? (
          <Icon name="delete.left" size={23} color={C.text2} />
        ) : (
          <Txt v="numS" align="center">
            {k}
          </Txt>
        )}
      </Glass>
    </APressable>
  );
}

const styles = StyleSheet.create({
  key: { flex: 1 },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
