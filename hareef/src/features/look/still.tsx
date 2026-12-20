import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { useAvatarStore } from '@/features/avatar/store';
import { useTheme } from '@/theme';
import { Glass } from '@/ui';

/**
 * The default stills of the 3D player (plain kit, fade, waist up, transparent), one lit for each look, shown on the
 * Me tab until he has dressed his own player. Rendered by the live engine itself (studio/look/page_test.mjs, step
 * still:<name>,bust,<look>).
 */
export const DEFAULT_STILL = { night: require('./still_default.webp') as number, pearl: require('./still_default_pearl.webp') as number };

/** his still for the Me tab, lit for the current look: the one kept at his last "Done", or the default player */
export function usePlayerStill() {
  const { mode } = useTheme();
  const look = mode === 'pearl' ? 'pearl' : 'night';
  const mine = useAvatarStore((s) => s.stills?.[look] ?? s.stills?.night ?? s.stills?.pearl ?? s.still?.uri);
  return mine ? { uri: mine } : DEFAULT_STILL[look];
}

/** the still as a small glass tile (cover, top-anchored), for rows */
export function PlayerStill({ size = 52, radius = 16 }: { size?: number; radius?: number }) {
  const src = usePlayerStill();
  const { isLight } = useTheme();
  return (
    <Glass clear={!isLight} radius={radius} style={{ width: size, height: Math.round(size * 1.2), overflow: 'hidden' }}>
      <Image source={src} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} />
    </Glass>
  );
}
