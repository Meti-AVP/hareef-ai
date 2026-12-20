import { Platform } from 'react-native';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';

import { useTilt } from '@/logic/me/useTilt';

interface Tilt {
  x: SharedValue<number>;
  y: SharedValue<number>;
}

/** The web preview has no gravity sensor: the card stays still there (it still follows a drag). */
function useStill(): Tilt {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  return { x, y };
}

/** Phone tilt for the player card (−1..1 on each axis). Platform never changes at runtime, so this is one stable hook. */
export const useCardTilt: (strength?: number) => Tilt = Platform.OS === 'web' ? useStill : useTilt;
