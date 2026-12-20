import { useEffect } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ease } from '@/theme';
import { FIGURE_FRAME } from './art';

const APath = Animated.createAnimatedComponent(Path);

/* the turntable frame in its own pixels: the overlay is drawn in the same space, so it scales with the picture */
const VW = 960;
const VH = 1200;
const CX = FIGURE_FRAME.ring.cx * VW;
const CY = FIGURE_FRAME.ring.cy * VH;
const RX = FIGURE_FRAME.ring.rx * VW;
const RY = FIGURE_FRAME.ring.ry * VH;

/* the ring's centre line, from the front, round by the left, the back and the right, in 2 degree steps */
const STEP = 2;
const ANGLES: number[] = [];
const POINTS: string[] = [];
/** distance travelled along the line (in frame pixels) at each step: the ring is an ellipse on screen */
const TRAVEL: number[] = [];
(() => {
  let px = 0;
  let py = 0;
  let run = 0;
  for (let deg = 0; deg <= 360; deg += STEP) {
    const a = (deg * Math.PI) / 180;
    const x = CX - RX * Math.sin(a);
    const y = CY + RY * Math.cos(a);
    if (deg) run += Math.hypot(x - px, y - py);
    ANGLES.push(deg);
    POINTS.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    TRAVEL.push(run);
    px = x;
    py = y;
  }
})();
const WHOLE = TRAVEL[TRAVEL.length - 1];
const lineTo = (deg: number) => `M${POINTS.slice(0, Math.floor(deg / STEP) + 1).join(' L')}`;

/**
 * The veils that put out the part of the ring the Score has not reached: one over the tube itself, then wider and
 * fainter ones over the glow it throws on the floor. Each wider veil starts and stops a little later (taper, in
 * degrees), so the light dies away past the lit end instead of being cut.
 */
const VEILS: { w: number; a: number; taper: number }[] = [
  { w: 30, a: 0.6, taper: 0 },
  ...[40, 50, 60, 70, 82, 94, 106, 120, 134, 150].map((w, i) => ({ w, a: 0.13, taper: 0.3 + i * 0.3 })),
];

function Veil({ f, w, a, taper }: { f: SharedValue<number>; w: number; a: number; taper: number }) {
  const props = useAnimatedProps(() => {
    // hidden up to where the Score reaches (plus this veil's taper), drawn from there to the end of its line
    const reach = interpolate(Math.min(360, f.value * 360 + taper), ANGLES, TRAVEL);
    return { strokeDashoffset: 2 * WHOLE - reach };
  });
  return <APath d={lineTo(360 - taper)} fill="none" stroke="#000000" strokeOpacity={a} strokeWidth={w} strokeDasharray={[WHOLE, WHOLE]} animatedProps={props} />;
}

/**
 * The ring he stands in is his Score. The ring of light is part of the rendered frames, fully lit; this lies over
 * the picture (give it the picture's exact box) and puts out the part of the ring the Score has not reached, so
 * the tube is lit from the front, clockwise, as far round as the number, and the rest is the same tube, unlit.
 * It starts dark and lights round as the number counts up.
 */
export function ScoreRing({ width, height, score, delay = 300, duration = 1700, style }: { /** the picture's box */ width: number; height: number; /** 0..100 */ score: number; delay?: number; duration?: number; style?: StyleProp<ViewStyle> }) {
  const f = useSharedValue(0);
  useEffect(() => {
    f.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, score / 100)), { duration, easing: ease.out }));
  }, [f, score, delay, duration]);
  return (
    <Svg pointerEvents="none" width={width} height={height} viewBox={`0 0 ${VW} ${VH}`} style={style}>
      {VEILS.map((v) => (
        <Veil key={v.w} f={f} {...v} />
      ))}
    </Svg>
  );
}
