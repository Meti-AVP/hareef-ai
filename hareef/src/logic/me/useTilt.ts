import { useEffect } from 'react';
import {
  Easing, SensorType, useAnimatedReaction, useAnimatedSensor, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';

/**
 * Gentle device-tilt for the player card (UI thread only).
 * Returns shared values `x`/`y` in −1…1, high-passed so the card always drifts back to neutral
 * however the phone is held, plus a slow `idle` phase (0…1) for when there is no gyroscope.
 */
export function useTilt(strength = 1) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 16 });
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const bx = useSharedValue(0);
  const bz = useSharedValue(0);
  const primed = useSharedValue(0);
  const idle = useSharedValue(0);

  useEffect(() => {
    idle.set(withRepeat(withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [idle]);

  useAnimatedReaction(
    () => gravity.sensor.value,
    (g) => {
      'worklet';
      const len = Math.sqrt(g.x * g.x + g.y * g.y + g.z * g.z);
      if (!len) return;
      const nx = g.x / len;
      const nz = g.z / len;
      if (!primed.value) {
        bx.value = nx;
        bz.value = nz;
        primed.value = 1;
      }
      // slow baseline follow (high-pass) → recentres within ~2 s
      bx.value += (nx - bx.value) * 0.015;
      bz.value += (nz - bz.value) * 0.015;
      const tx = Math.max(-1, Math.min(1, (nx - bx.value) * 3.2 * strength));
      const ty = Math.max(-1, Math.min(1, (nz - bz.value) * 3.2 * strength));
      // low-pass for silky motion
      x.value += (tx - x.value) * 0.18;
      y.value += (ty - y.value) * 0.18;
    },
  );

  return { x, y, idle, available: gravity.isAvailable };
}
