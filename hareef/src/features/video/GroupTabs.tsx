import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useI18n } from '@/i18n';
import { F, spring, useTheme } from '@/theme';
import { Glass, hasLiquidGlass, Press, Segmented, Txt } from '@/ui';

type Option<T extends string> = { id: T; label: string };

/**
 * The skill groups, as a segmented control inside the Stage panel.
 * On iOS 26 it is Apple's own segmented control (Liquid Glass, with the lens you can press and drag), through the
 * kit's `Segmented`. Elsewhere: a clear glass track with a white thumb that springs between the options while the
 * labels cross-fade with it (they keep the `group-<id>` test IDs the screenshot tool taps).
 */
export function GroupTabs<T extends string>(props: { options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  if (hasLiquidGlass()) {
    return (
      <View style={{ height: 46, justifyContent: 'center' }}>
        <Segmented {...props} />
      </View>
    );
  }
  return <GlassTabs {...props} />;
}

function GlassTabs<T extends string>({ options, value, onChange }: { options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  const { sign, start } = useI18n();
  const { C } = useTheme();
  const w = useSharedValue(0);
  const idx = Math.max(0, options.findIndex((o) => o.id === value));
  const x = useSharedValue(idx);
  useEffect(() => {
    x.value = withSpring(idx, spring.flow);
  }, [idx, x]);
  const thumb = useAnimatedStyle(() => ({ width: w.value, transform: [{ translateX: sign * x.value * w.value }] }));
  return (
    <Glass clear radius={23} style={{ height: 46, padding: 4 }}>
      <View style={{ flex: 1, flexDirection: 'row' }} onLayout={(e) => (w.value = e.nativeEvent.layout.width / options.length)}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, borderRadius: 19, backgroundColor: C.pill }, start(0), thumb]} />
        {options.map((o, i) => (
          <Press key={o.id} testID={`group-${o.id}`} scale={0.96} onPress={() => onChange(o.id)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <TabLabel label={o.label} i={i} x={x} />
          </Press>
        ))}
      </View>
    </Glass>
  );
}

/** Ink where the thumb is, grey elsewhere: the two layers cross-fade with the thumb's own position. */
function TabLabel({ label, i, x }: { label: string; i: number; x: SharedValue<number> }) {
  const { C } = useTheme();
  const ink = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(x.value - i)) }));
  const grey = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.abs(x.value - i)) }));
  return (
    <View>
      <Animated.View style={grey}>
        <Txt v="sub" align="center" color={C.text2} style={{ fontFamily: F.medium }}>
          {label}
        </Txt>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0 }, ink]}>
        <Txt v="sub" align="center" color={C.pillInk} style={{ fontFamily: F.medium }}>
          {label}
        </Txt>
      </Animated.View>
    </View>
  );
}
