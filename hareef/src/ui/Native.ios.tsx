import { Host, Picker, Text as SwiftText, Toggle as SwiftToggle } from '@expo/ui/swift-ui';
import { labelsHidden, pickerStyle, tag, tint, toggleStyle } from '@expo/ui/swift-ui/modifiers';
import { type StyleProp, type ViewStyle } from 'react-native';

import { useI18n } from '@/i18n';
import { haptic, useTheme } from '@/theme';
import { hasLiquidGlass } from './Glass';

/**
 * Apple's own controls through Expo UI (SwiftUI, included in Expo Go). On iOS 26 they are drawn by the system in
 * Liquid Glass, with the selection lens you can press and drag. Used only where `hasLiquidGlass()` is true;
 * the kit falls back to its own look elsewhere.
 */
export const useNativeControls = () => hasLiquidGlass();

/** UISegmentedControl (SwiftUI segmented Picker). Stretches to the width it is given. */
export function NativeSegmented<T extends string>({ options, value, onChange, style }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  const { isRTL } = useI18n();
  const { isLight } = useTheme();
  return (
    <Host style={[{ height: 36 }, style]} colorScheme={isLight ? 'light' : 'dark'} layoutDirection={isRTL ? 'rightToLeft' : 'leftToRight'}>
      <Picker<string>
        modifiers={[pickerStyle('segmented'), labelsHidden()]}
        selection={value}
        onSelectionChange={(v) => {
          if (v == null || v === value) return;
          haptic.tap();
          onChange(v as T);
        }}>
        {options.map((o) => (
          <SwiftText key={o.id} modifiers={[tag(o.id)]}>
            {o.label}
          </SwiftText>
        ))}
      </Picker>
    </Host>
  );
}

/** UISwitch (SwiftUI Toggle): its knob turns into a glass lens while it is dragged on iOS 26. */
export function NativeSwitch({ value, onChange, color: colorProp }: { value: boolean; onChange: (v: boolean) => void; color?: string }) {
  const { isRTL } = useI18n();
  const { C, isLight } = useTheme();
  const color = colorProp ?? C.lime;
  return (
    <Host matchContents colorScheme={isLight ? 'light' : 'dark'} layoutDirection={isRTL ? 'rightToLeft' : 'leftToRight'}>
      <SwiftToggle
        isOn={value}
        onIsOnChange={(v) => {
          haptic.light();
          onChange(v);
        }}
        modifiers={[toggleStyle('switch'), labelsHidden(), tint(color)]}
      />
    </Host>
  );
}
