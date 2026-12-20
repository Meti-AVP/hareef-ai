import { useMemo } from 'react';
import { cancelAnimation, type SharedValue, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { ease } from '@/theme';
import type { CardDrive } from './types';

export interface CardDriver extends Required<CardDrive> {
  /** count the Score to `to` (from wherever it is). Steps: pass several targets to climb in beats (56, 75, 82, 88). */
  countTo: (to: number | number[], o?: { duration?: number; delay?: number; pause?: number }) => void;
  /** play the upgrade spin (0 -> 1); the burst plays when it lands */
  spin: (o?: { duration?: number; delay?: number }) => void;
  /** land the picture and the name */
  showArt: (o?: { duration?: number; delay?: number }) => void;
  /** show the stat lines */
  showStats: (o?: { duration?: number; delay?: number }) => void;
  /** back to the start: Score `score`, no spin, picture and stats hidden (or shown with `shown`) */
  reset: (score?: number, shown?: boolean) => void;
}

/**
 * Everything the reveal needs to drive a card: `<HCard drive={drive} upgradeFrom={...} />`.
 * The values are plain shared values, so a reveal can also animate them itself.
 *
 *   const drive = useCardDrive({ score: 56, art: 0, stats: 0 });
 *   drive.showStats();
 *   drive.countTo([75, 82, 88], { delay: 400 });  // one tick per point: react to drive.score for haptics
 *   drive.showArt({ delay: 2600 });
 *   drive.spin({ delay: 3600 });                  // only when he earned a higher family
 */
export function useCardDrive(initial: { score?: number; art?: number; stats?: number } = {}): CardDriver {
  const score = useSharedValue(initial.score ?? 0);
  const upgrade = useSharedValue(0);
  const art = useSharedValue(initial.art ?? 1);
  const stats = useSharedValue(initial.stats ?? 1);
  return useMemo(() => build(score, upgrade, art, stats), [score, upgrade, art, stats]);
}

function build(score: SharedValue<number>, upgrade: SharedValue<number>, art: SharedValue<number>, stats: SharedValue<number>): CardDriver {
  return {
    score,
    upgrade,
    art,
    stats,
    countTo(to, o = {}) {
      const steps = Array.isArray(to) ? to : [to];
      const duration = o.duration ?? 900;
      const pause = o.pause ?? 260;
      const seq = steps.flatMap((v, i) => {
        const run = withTiming(v, { duration, easing: ease.out });
        return i < steps.length - 1 ? [run, withDelay(pause, withTiming(v, { duration: 1 }))] : [run];
      });
      cancelAnimation(score);
      score.value = withDelay(o.delay ?? 0, seq.length === 1 ? seq[0] : withSequence(...seq));
    },
    spin(o = {}) {
      cancelAnimation(upgrade);
      upgrade.value = 0;
      upgrade.value = withDelay(o.delay ?? 0, withTiming(1, { duration: o.duration ?? 1700, easing: ease.inOut }));
    },
    showArt(o = {}) {
      art.value = withDelay(o.delay ?? 0, withTiming(1, { duration: o.duration ?? 700, easing: ease.out }));
    },
    showStats(o = {}) {
      stats.value = withDelay(o.delay ?? 0, withTiming(1, { duration: o.duration ?? 500, easing: ease.out }));
    },
    reset(s, shown = false) {
      [score, upgrade, art, stats].forEach((v) => cancelAnimation(v));
      if (s != null) score.value = s;
      upgrade.value = 0;
      art.value = shown ? 1 : 0;
      stats.value = shown ? 1 : 0;
    },
  };
}
