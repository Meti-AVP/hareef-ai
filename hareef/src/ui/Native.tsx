import { type StyleProp, type ViewStyle } from 'react-native';

/**
 * Apple's own controls (SwiftUI through Expo UI) exist only on iOS: see Native.ios.tsx. On web and Android these
 * stand-ins render nothing, and the kit never calls them there (it checks `hasLiquidGlass()` first).
 */
export const useNativeControls = () => false;

export function NativeSegmented<T extends string>(_: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  return null;
}

export function NativeSwitch(_: { value: boolean; onChange: (v: boolean) => void; color?: string }) {
  return null;
}
