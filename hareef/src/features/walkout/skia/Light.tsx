/**
 * The walkout's light, drawn with Skia over the card (web: required only after CanvasKit has loaded; see
 * LightLayer.tsx). Pure functions of the walkout clock.
 *  - MeshLight: the card builds from a net of light lines (mesh.ts) that draw outward from the centre, its facets
 *    fill, then the net and the outer facets go as the solid card takes their place.
 *  - HaloLight: the flare that rings the card when it lands as a higher family.
 */
import { BlurMask, Canvas, Circle, Group, LinearGradient, Path, RadialGradient, Skia, usePathValue, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import { buildMesh } from '../mesh';

const clamp = (x: number) => {
  'worklet';
  return x < 0 ? 0 : x > 1 ? 1 : x;
};

export interface MeshProps {
  t: SharedValue<number>;
  /** the card's size at this layer's scale (points) */
  w: number;
  /** clock windows: lines draw, facets fill, the solid card takes over */
  draw: [number, number];
  fill: [number, number];
  solid: [number, number];
  /** the light's tint (the look's signal colour) */
  tint: string;
}

export function MeshLight({ t, w, draw, fill, solid, tint }: MeshProps) {
  const mesh = useMemo(buildMesh, []);
  const s = w / 100;
  const m = mesh.margin * s;
  const W = w + 2 * m;
  const H = w * 1.42 + 2 * m;
  const E = mesh.edges;
  const N = mesh.nodes;
  const T = mesh.tris;
  const d0 = draw[0];
  const d1 = draw[1];
  const f0 = fill[0];
  const f1 = fill[1];

  const lines = (outer: boolean) => (b: import('@shopify/react-native-skia').SkPathBuilder) => {
    'worklet';
    const k = (t.value - d0) / (d1 - d0);
    if (k <= 0) return;
    for (let i = 0; i < E.length; i += 6) {
      if (E[i + 5] > 0.5 !== outer) continue;
      const local = clamp((k - E[i + 4] * 0.6) / 0.4);
      if (local <= 0) continue;
      const x1 = m + E[i] * s;
      const y1 = m + E[i + 1] * s;
      const x2 = m + E[i + 2] * s;
      const y2 = m + E[i + 3] * s;
      b.moveTo(x1, y1);
      b.lineTo(x1 + (x2 - x1) * local, y1 + (y2 - y1) * local);
    }
  };
  const inner = usePathValue(lines(false));
  const outerP = usePathValue(lines(true));
  const nodes = usePathValue((b) => {
    'worklet';
    const k = (t.value - d0) / (d1 - d0);
    if (k <= -0.2) return;
    // the seed: a point of light in the centre before the first line leaves it
    const seed = clamp((k + 0.2) / 0.2) * (1 - clamp((k - 0.3) / 0.4));
    if (seed > 0) b.addCircle(m + 50 * s, m + 71 * s, (1 + 2.5 * seed) * s);
    for (let i = 0; i < N.length; i += 3) {
      const reach = clamp((k - N[i + 2] * 0.6) / 0.12);
      if (reach <= 0) continue;
      // a node flashes as the light reaches it, then rests as a small point
      const flash = reach < 1 ? 1.6 : 0.75;
      b.addCircle(m + N[i] * s, m + N[i + 1] * s, flash * 0.9 * s);
    }
  });
  const facets = usePathValue((b) => {
    'worklet';
    const k = (t.value - f0) / (f1 - f0);
    if (k <= 0) return;
    for (let i = 0; i < T.length; i += 7) {
      if (T[i + 6] > k) continue;
      b.moveTo(m + T[i] * s, m + T[i + 1] * s);
      b.lineTo(m + T[i + 2] * s, m + T[i + 3] * s);
      b.lineTo(m + T[i + 4] * s, m + T[i + 5] * s);
      b.close();
    }
  });
  const all = useDerivedValue(() => 1 - clamp((t.value - solid[0]) / (solid[1] - solid[0])));
  const outerO = useDerivedValue(() => 1 - clamp((t.value - f0) / (f1 + 250 - f0)));
  const facetO = useDerivedValue(() => 0.78 * (1 - clamp((t.value - solid[0] - 120) / (solid[1] - solid[0]))));

  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: -m, top: -m, width: W, height: H }}>
      <Group opacity={all}>
        <Path path={facets} opacity={facetO}>
          <LinearGradient start={vec(0, m)} end={vec(0, H - m)} colors={['#FFFFFF', tint, '#FFFFFF']} positions={[0, 0.55, 1]} />
        </Path>
        <Group opacity={outerO}>
          <Path path={outerP} style="stroke" strokeWidth={2.4} color={tint} opacity={0.75}>
            <BlurMask blur={4} style="normal" />
          </Path>
          <Path path={outerP} style="stroke" strokeWidth={0.9} color="#FFFFFF" />
        </Group>
        <Path path={inner} style="stroke" strokeWidth={2.6} color={tint} opacity={0.8}>
          <BlurMask blur={4} style="normal" />
        </Path>
        <Path path={inner} style="stroke" strokeWidth={1} color="#FFFFFF" />
        <Path path={nodes} color="#FFFFFF">
          <BlurMask blur={1.5} style="solid" />
        </Path>
      </Group>
    </Canvas>
  );
}

/** the card's silhouette for the halo: straight sides, the top rising to a point (card units) */
const HALO = 'M0 14 Q0 7 7 7 L30 7 C40 7 46 3 50 0 C54 3 60 7 70 7 L93 7 Q100 7 100 14 L100 135 Q100 142 93 142 L7 142 Q0 142 0 135 Z';

export function HaloLight({ t, w, at, core, glowColor }: { t: SharedValue<number>; w: number; at: [number, number]; core: string; glowColor: string }) {
  const s = w / 100;
  const m = 46 * s;
  const W = w + 2 * m;
  const H = w * 1.42 + 2 * m;
  const path = useMemo(() => {
    const b = Skia.PathBuilder.MakeFromPath(Skia.Path.MakeFromSVGString(HALO)!);
    b.transform(Skia.Matrix().translate(m, m).scale(s, s));
    return b.detach();
  }, [m, s]);
  const a0 = at[0];
  const a1 = at[1];
  const power = useDerivedValue(() => {
    const k = clamp((t.value - a0) / (a1 - a0));
    if (k <= 0 || k >= 1) return 0;
    return k < 0.16 ? k / 0.16 : Math.pow(1 - (k - 0.16) / 0.84, 1.6);
  });
  const grow = useDerivedValue(() => [{ scale: 1 + 0.07 * clamp((t.value - a0) / (a1 - a0)) }]);
  const flare = useDerivedValue(() => 0.55 * power.value);
  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: -m, top: -m, width: W, height: H }}>
      <Circle cx={W / 2} cy={H / 2} r={Math.max(W, H) * 0.5} opacity={flare}>
        <RadialGradient c={vec(W / 2, H / 2)} r={Math.max(W, H) * 0.5} colors={[glowColor, 'rgba(0,0,0,0)']} positions={[0.25, 1]} />
      </Circle>
      <Group opacity={power} transform={grow} origin={vec(W / 2, H / 2)}>
        <Path path={path} style="stroke" strokeWidth={16 * s} color={glowColor}>
          <BlurMask blur={16 * s} style="normal" />
        </Path>
        <Path path={path} style="stroke" strokeWidth={3.2 * s} color={core}>
          <BlurMask blur={2.5 * s} style="normal" />
        </Path>
        <Path path={path} style="stroke" strokeWidth={1.2} color="#FFFFFF" />
      </Group>
    </Canvas>
  );
}
