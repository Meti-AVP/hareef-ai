/**
 * The card drawn with Skia. Two canvases share one geometry:
 *  - Base (static): shadow, the face material, the niche and drawn ornaments, the graded photo, the frame and its
 *    edge light. It only redraws when its inputs change (the art landing during a reveal), never per frame.
 *  - Live (only when animated or driven): the family's motion (rim runs, motes, beams, holo foil, the light cage,
 *    sparks) and the upgrade burst. It is light: a few strokes, small particles, one shader.
 * The photo is graded per family at render time by one shader (PHOTO_SKSL): black and white, warm or cool split
 * tone, an S-curve, a printed black, and light only from the edges (a thin rim inside his outline).
 * Web: this module is required only after CanvasKit is loaded (see skiaReady.web.ts).
 */
import {
  BlurMask,
  Canvas,
  Circle,
  ColorMatrix,
  DashPathEffect,
  FilterMode,
  FractalNoise,
  Group,
  Image as SkiaImage,
  ImageShader,
  LinearGradient,
  MipmapMode,
  Path,
  RadialGradient,
  Rect,
  Shader,
  Skia,
  type SkImage,
  type SkPath,
  Turbulence,
  usePathValue,
  vec,
} from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Image as RNImage, type ViewStyle } from 'react-native';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import { CARD_RATIO, type Pt, UH, UW } from '../geometry';
import { clear, FOIL_STOPS, type Grade, type Material, materialOf, scaleA, toRgb, withA } from '../materials';
import { artBox, figureX, pathSet } from './paths';
import type { CardFamily, CardImage, CardMetal } from '../types';

export interface SkinProps {
  w: number;
  family: CardFamily;
  metal: CardMetal;
  side: 'front' | 'back';
  rtl: boolean;
  art?: CardImage;
  artFit: 'figure' | 'cutout' | 'photo';
  artBottom?: number;
  /** draw the animated layer */
  live: boolean;
  /** milliseconds */
  clock: SharedValue<number>;
  tiltX: SharedValue<number>;
  tiltY: SharedValue<number>;
  /** 0..1 the figure has landed */
  artIn: SharedValue<number>;
  /** 0..1 the landing burst (0 and 1 = nothing) */
  burst: SharedValue<number>;
  /** room around the card on every side, in card units */
  bleed: number;
}

const WEB = Platform.OS === 'web';
const MID_X = UW / 2;
const MID_Y = UH / 2;
const MIRROR = [{ translateX: UW }, { scaleX: -1 }];
/** the Match star's glass reflection (a sheet across the leading top corner, hard edged) */
const GLASS = 'M0 0 L74 0 C52 22 26 44 0 66 Z';
const GLASS_RTL = 'M100 0 L26 0 C48 22 74 44 100 66 Z';
/** the Match star's mark: the green as a metal, not as a light */
const GREEN_FOIL = ['#9BF0B4', '#21A341', '#0E5A22', '#21A341'];
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };

/**
 * The art as a Skia image, for the source it is now. Unlike useImage, it gives null while a new source decodes (so a
 * card never shows the previous picture under the new one: the raw photo must not flash before his cut-out), and a
 * slow old load can never land after a newer one.
 */
function useArtImage(src: string | number | null): SkImage | null {
  const [st, setSt] = useState<{ src: string | number | null; img: SkImage | null }>({ src: null, img: null });
  useEffect(() => {
    if (src == null) return;
    let live = true;
    const uri = typeof src === 'number' ? (RNImage.resolveAssetSource(src)?.uri ?? '') : src;
    Skia.Data.fromURI(uri)
      .then((d) => live && setSt({ src, img: Skia.Image.MakeImageFromEncoded(d) }))
      .catch(() => live && setSt({ src, img: null }));
    return () => {
      live = false;
    };
  }, [src]);
  return st.src === src ? st.img : null;
}

function skiaSource(img?: CardImage): string | number | null {
  if (img == null) return null;
  if (typeof img === 'number') return WEB ? Asset.fromModule(img).uri : img;
  return img.uri;
}

/* surfaces ---------------------------------------------------------------------------------------------------- */
const GREY_NOISE = [0.33, 0.33, 0.33, 0, 0, 0.33, 0.33, 0.33, 0, 0, 0.33, 0.33, 0.33, 0, 0, 0, 0, 0, 0, 1];
const FROST = [0, 0, 0, 0, 0.86, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.96, 2.2, 0, 0, 0, -0.8];
/** marble: the creases of a turbulence field become thin warm-grey veins */
const VEINS = [0, 0, 0, 0, 0.66, 0, 0, 0, 0, 0.64, 0, 0, 0, 0, 0.6, -9, 0, 0, 0, 1.0];
/**
 * A colour matrix whose alpha row is scaled by `k`. The paint's own opacity reaches a colour filter before it runs, so
 * a matrix that writes alpha from the colour (all of these) would ignore `opacity`: the strength goes in the matrix.
 */
function fade(matrix: number[], k: number) {
  return matrix.map((v, i) => (i >= 15 ? v * k : v));
}

/* the photo grade ---------------------------------------------------------------------------------------------- */
const PHOTO_SKSL = `
uniform shader image;
uniform float mono;
uniform float sat;
uniform float contrast;
uniform float lift;
uniform float3 shadowTint;
uniform float3 highTint;
uniform float tint;
uniform float3 rimColor;
uniform float rimAmt;
uniform float2 rimDir;
uniform float2 fade;
uniform float3 floorCol;
uniform float floorMix;
float luma(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }
half4 main(float2 p) {
  half4 c = image.eval(p);
  float a = float(c.a);
  if (a < 0.002) { return half4(0.0); }
  float3 col = float3(c.rgb) / a;
  float l = luma(col);
  col = mix(col, float3(l), mono);
  col = mix(float3(l), col, sat);
  float s = l * l * (3.0 - 2.0 * l);
  float l2 = mix(l, s, contrast);
  col = col * (l2 / max(l, 0.002));
  float3 tc = mix(shadowTint, highTint, smoothstep(0.05, 0.95, l2));
  col = mix(col, tc * (l2 / max(luma(tc), 0.002)), tint);
  col = lift + col * (1.0 - lift);
  float r1 = float(image.eval(p + rimDir).a);
  float r2 = float(image.eval(p + rimDir * 0.45).a);
  float r3 = float(image.eval(p + float2(-rimDir.x, rimDir.y)).a);
  float rim = a * max(0.0, 1.0 - 0.5 * (r1 + r2)) + 0.45 * a * max(0.0, 1.0 - r3);
  col = clamp(col + rimColor * rim * rimAmt, 0.0, 1.0);
  // melt into the card: first his colours turn to the card's own colour under the name, then he goes transparent
  // (a dark shirt fading straight to transparent over a coloured face reads as a grey smudge)
  float t = smoothstep(fade.x, fade.y, p.y);
  col = mix(col, floorCol, floorMix * smoothstep(0.0, 0.7, t));
  float oa = a * (1.0 - smoothstep(0.3, 1.0, t));
  return half4(half3(col * oa), half(oa));
}`;
let photoEffect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;
const photoFx = () => (photoEffect === undefined ? (photoEffect = Skia.RuntimeEffect.Make(PHOTO_SKSL)) : photoEffect);

function gradeUniforms(g: Grade, floor: string, rtl: boolean, fadeA: number, fadeB: number, rimW: number) {
  return {
    mono: g.mono,
    sat: g.sat,
    contrast: g.contrast,
    lift: g.lift,
    shadowTint: g.shadow,
    highTint: g.high,
    tint: g.tint,
    rimColor: toRgb(g.rim),
    rimAmt: g.rimAmt,
    // toward the light: the leading top corner
    rimDir: [(rtl ? 1 : -1) * rimW, -rimW * 0.8],
    fade: [fadeA, fadeB],
    floorCol: toRgb(floor),
    floorMix: 0.85,
  };
}

/* the holographic foil (Scout's eye) ------------------------------------------------------------------------- */
const HOLO_SKSL = `
uniform float2 size;
uniform float2 tilt;
uniform float time;
uniform float fade;
uniform float lift;
half4 main(float2 p) {
  float2 uv = p / size;
  float d = uv.x * 0.9 + uv.y * 0.55 + tilt.x * 0.6 - tilt.y * 0.4;
  float3 rainbow = 0.5 + 0.5 * cos(6.2831 * (d * 1.6 + time * 0.02 + float3(0.0, 0.33, 0.67)));
  float3 c = mix(rainbow, float3(0.98, 0.9, 0.72), 0.5);
  float bandPos = 0.62 + tilt.x * 0.5 - tilt.y * 0.25;
  float x = (uv.x * 0.8 + uv.y * 0.6) - bandPos;
  float band = exp(-x * x * 20.0);
  float a = (lift + (1.0 - lift) * band) * mix(1.0, 1.0 - smoothstep(0.4, 0.7, uv.y), fade);
  return half4(half3(c * a), half(a));
}`;
let holoEffect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;
const holo = () => (holoEffect === undefined ? (holoEffect = Skia.RuntimeEffect.Make(HOLO_SKSL)) : holoEffect);

/* paths ------------------------------------------------------------------------------------------------------ */
interface Paths {
  card: SkPath;
  rim: SkPath;
  bevel: SkPath;
  trim: SkPath;
  trim2?: SkPath;
  edge: SkPath;
  shadow: SkPath;
  orn?: SkPath;
  orn2?: SkPath;
  niche?: { fill: SkPath; line: SkPath; line2: SkPath; lattice: SkPath };
  frameOrn?: SkPath;
  apex?: SkPath;
  mark?: { ring: SkPath; cx: number; cy: number; r: number };
  cageRing?: SkPath;
  cageStruts?: SkPath;
  cageNodes?: SkPath;
  sparkFrom?: Pt[];
}

const mk = (s: string): SkPath => Skia.Path.MakeFromSVGString(s) ?? Skia.Path.Make();
const mko = (s?: string): SkPath | undefined => (s ? mk(s) : undefined);

function buildPaths(family: CardFamily, side: 'front' | 'back', rtl: boolean, rimW: number): Paths {
  const q = pathSet(family, side, rtl, rimW);
  return {
    card: mk(q.card),
    rim: mk(q.rim),
    bevel: mk(q.bevel),
    trim: mk(q.trim),
    trim2: mko(q.trim2),
    edge: mk(q.edge),
    shadow: mk(q.shadow),
    orn: mko(q.orn),
    orn2: mko(q.orn2),
    niche: q.niche ? { fill: mk(q.niche.fill), line: mk(q.niche.line), line2: mk(q.niche.line2), lattice: mk(q.niche.lattice) } : undefined,
    frameOrn: mko(q.frameOrn),
    apex: mko(q.apex),
    mark: q.mark ? { ...q.mark, ring: mk(q.mark.ring) } : undefined,
    cageRing: mko(q.cageRing),
    cageStruts: mko(q.cageStruts),
    cageNodes: mko(q.cageNodes),
    sparkFrom: q.sparkFrom,
  };
}

/* the figure ------------------------------------------------------------------------------------------------- */
function artRect(img: SkImage | null, fit: 'figure' | 'cutout' | 'photo', fx: number, bottom?: number, signed?: boolean) {
  return artBox(img ? img.width() / img.height() : 0.8, fit, fx, bottom, signed);
}

/* ------------------------------------------------------------------------------------------------------------ */
export function SkiaCard(props: SkinProps) {
  const { w, bleed, family, metal, side, rtl, art, artFit, artBottom, live } = props;
  const s = w / UW;
  const B = bleed * s;
  const h = w * CARD_RATIO;
  const m = useMemo(() => materialOf(family, metal), [family, metal]);
  const P = useMemo(() => buildPaths(family, side, rtl, m.rim), [family, side, rtl, m.rim]);
  // the art loads once and stays across the faces (a spin must not reload it)
  const img = useArtImage(skiaSource(art));
  const fx = figureX(rtl);
  const ar = artRect(img, artFit, fx, artBottom, !!m.signature);
  const style: ViewStyle = { position: 'absolute', left: -B, top: -B, width: w + 2 * B, height: h + 2 * B };
  const tf = [{ translateX: B }, { translateY: B }, { scale: s }];
  const webStatic = WEB ? { __destroyWebGLContextAfterRender: true } : null;

  return (
    <>
      <Canvas style={style} pointerEvents="none" {...webStatic}>
        <Group transform={tf}>
          <Base P={P} m={m} family={family} side={side} rtl={rtl} img={img} ar={ar} artIn={props.artIn} live={live} />
        </Group>
      </Canvas>
      {live ? (
        <Canvas style={style} pointerEvents="none">
          <Group transform={tf}>
            <Live {...props} P={P} m={m} img={side === 'front' ? img : null} ar={ar} />
          </Group>
        </Canvas>
      ) : null}
    </>
  );
}

type AR = ReturnType<typeof artRect>;

/* the static layer ------------------------------------------------------------------------------------------- */
function Base({ P, m, family, side, rtl, img, ar, artIn, live }: { P: Paths; m: Material; family: CardFamily; side: 'front' | 'back'; rtl: boolean; img: SkImage | null; ar: AR; artIn: SharedValue<number>; live: boolean }) {
  const front = side === 'front';
  const lead = rtl ? UW : 0;
  const trail = rtl ? 0 : UW;
  const fadeY = front ? [0, 0.5, 0.74] : [0, 0.62, 0.8];
  const orn = front ? m.orn : scaleA(m.orn, 1.6);
  const orn2 = front ? m.orn2 : scaleA(m.orn2, 1.25);
  const fx = useMemo(() => photoFx(), []);
  const uniforms = useMemo(() => gradeUniforms(m.grade, m.floor, rtl, ar.fadeA, ar.fadeB, 0.85), [m.grade, m.floor, rtl, ar.fadeA, ar.fadeB]);
  // the niche ends before he starts melting into the card, so the two fades never overlap
  const nicheEnd = ar.fadeA + 7;
  const bodyPos = m.body.length === 4 ? [0, 0.34, 0.68, 1] : undefined;
  return (
    <>
      {/* the card's shadow */}
      <Path path={P.shadow} color={m.shadow} transform={[{ translateY: 2.2 }]}>
        <BlurMask blur={3} style="normal" />
      </Path>

      <Group clip={P.card}>
        {/* the face */}
        <Rect x={0} y={0} width={UW} height={UH}>
          <LinearGradient start={vec(0, 0)} end={vec(0, UH)} colors={m.body} positions={bodyPos} />
        </Rect>
        <Surface m={m} />
        <Rect x={0} y={0} width={UW} height={UH}>
          <RadialGradient c={vec(front ? (rtl ? UW - m.key.x * UW : m.key.x * UW) : MID_X, front ? m.key.y * UH : 58)} r={m.key.r * UW} colors={[m.key.color, clear(m.key.color)]} />
        </Rect>

        {/* black glass: one hard-edged reflection across the leading top corner */}
        {family === 'match' ? (
          <Path path={rtl ? GLASS_RTL : GLASS}>
            <LinearGradient start={vec(lead, 0)} end={vec(rtl ? 40 : 60, 60)} colors={['rgba(255,255,255,0.075)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0)']} positions={[0, 0.6, 1]} />
          </Path>
        ) : null}

        {/* the niche behind him: an emerald window under a keel arch, its lattice and its gold line, melting down */}
        {front && P.niche && m.niche ? (
          <Group>
            <Path path={P.niche.fill}>
              <LinearGradient start={vec(0, 8)} end={vec(0, nicheEnd)} colors={[m.niche.fill[0], m.niche.fill[1], withA(m.niche.fill[2], 0.85), clear(m.niche.fill[2])]} positions={[0, 0.45, 0.8, 1]} />
            </Path>
            <Group clip={P.niche.fill}>
              <Path path={P.niche.lattice} style="stroke" strokeWidth={0.22}>
                <LinearGradient start={vec(0, 8)} end={vec(0, nicheEnd)} colors={[m.niche.lattice, m.niche.lattice, clear(m.niche.lattice)]} positions={[0, 0.5, 1]} />
              </Path>
              <Rect x={0} y={0} width={UW} height={UH}>
                <RadialGradient c={vec(figureX(rtl), 34)} r={34} colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']} />
              </Rect>
            </Group>
            <Path path={P.niche.line} style="stroke" strokeWidth={0.55} strokeJoin="round">
              <LinearGradient start={vec(0, 8)} end={vec(0, nicheEnd + 4)} colors={[m.niche.line, m.niche.line, clear(m.niche.line)]} positions={[0, 0.6, 1]} />
            </Path>
            <Path path={P.niche.line2} style="stroke" strokeWidth={0.22} strokeJoin="round">
              <LinearGradient start={vec(0, 8)} end={vec(0, nicheEnd + 4)} colors={[m.niche.line, m.niche.line, clear(m.niche.line)]} positions={[0, 0.55, 1]} />
            </Path>
          </Group>
        ) : null}

        {/* drawn ornaments: they fade out before the words */}
        {P.orn ? (
          <Path path={P.orn} style="stroke" strokeWidth={family === 'scout' ? 0.24 : family === 'elite' ? 0.4 : 0.3} strokeJoin="round">
            <LinearGradient start={vec(0, 0)} end={vec(0, UH)} colors={[orn, orn, clear(orn)]} positions={fadeY} />
          </Path>
        ) : null}
        {P.orn2 ? (
          <Path path={P.orn2} style="stroke" strokeWidth={family === 'scout' ? 0.26 : family === 'elite' ? 0.5 : 0.34} strokeJoin="round">
            <LinearGradient start={vec(0, 0)} end={vec(0, UH)} colors={[orn2, orn2, clear(orn2)]} positions={fadeY} />
          </Path>
        ) : null}

        {/* the photo (or figure), graded for this family, melting into the face before the name */}
        {front && img ? (
          <Group opacity={artIn}>
            {fx ? (
              <Rect x={ar.x} y={ar.y} width={ar.width} height={ar.height}>
                <Shader source={fx} uniforms={uniforms}>
                  <ImageShader image={img} fit="fill" rect={{ x: ar.x, y: ar.y, width: ar.width, height: ar.height }} tx="decal" ty="decal" sampling={SAMPLING} />
                </Shader>
              </Rect>
            ) : null}
          </Group>
        ) : null}

        {/* the back: the mark in its medallion */}
        {P.mark ? (
          <>
            <Path path={P.mark.ring} style="stroke" strokeWidth={2.3}>
              <LinearGradient start={vec(P.mark.cx - 9, P.mark.cy - 9)} end={vec(P.mark.cx + 9, P.mark.cy + 9)} colors={family === 'match' ? GREEN_FOIL : m.foil} positions={family === 'match' ? undefined : FOIL_STOPS} />
            </Path>
            <Circle cx={P.mark.cx} cy={P.mark.cy} r={P.mark.r} color={m.mark.ball} />
          </>
        ) : null}

        {/* the light that lives inside the edge (no glow outside it) */}
        <Path path={P.card} style="stroke" strokeWidth={m.light ? 2.4 : 3.2} opacity={m.light ? 0.75 : 0.32}>
          <LinearGradient start={vec(lead, 0)} end={vec(trail, UH * 0.8)} colors={[m.edge, clear(m.edge)]} positions={[0, 0.6]} />
          <BlurMask blur={1.5} style="normal" />
        </Path>
      </Group>

      <Frame P={P} m={m} family={family} rtl={rtl} />

      {/* the elite cage, at rest (the live layer animates it) */}
      {!live && P.cageRing && P.cageStruts ? (
        <Group opacity={0.7}>
          <Path path={P.cageStruts} style="stroke" strokeWidth={0.16} color="rgba(214,170,104,0.42)" />
          <Path path={P.cageRing} style="stroke" strokeWidth={1} color="rgba(232,196,130,0.2)">
            <BlurMask blur={1.2} style="normal" />
          </Path>
          <Path path={P.cageRing} style="stroke" strokeWidth={0.22} color="rgba(214,170,104,0.62)" />
          {P.cageNodes ? <Path path={P.cageNodes} color="rgba(232,200,140,0.75)" /> : null}
        </Group>
      ) : null}
    </>
  );
}

/** The face's surface: brushed metal, frost, marble veins or a fine grain. */
function Surface({ m }: { m: Material }) {
  if (m.texture === 'marble')
    return (
      <>
        <Rect x={0} y={0} width={UW} height={UH}>
          <Turbulence freqX={0.028} freqY={0.05} octaves={4} seed={11} tileWidth={0} tileHeight={0} />
          <ColorMatrix matrix={fade(VEINS, m.textureAmt)} />
          <BlurMask blur={0.15} style="normal" />
        </Rect>
        <Rect x={0} y={0} width={UW} height={UH} blendMode="overlay">
          <Turbulence freqX={1.9} freqY={1.9} octaves={1} seed={3} tileWidth={0} tileHeight={0} />
          <ColorMatrix matrix={fade(GREY_NOISE, 0.035)} />
        </Rect>
      </>
    );
  if (m.texture === 'frost')
    return (
      <Rect x={0} y={0} width={UW} height={UH}>
        <FractalNoise freqX={0.045} freqY={0.06} octaves={4} seed={7} tileWidth={0} tileHeight={0} />
        <ColorMatrix matrix={fade(FROST, m.textureAmt)} />
      </Rect>
    );
  if (m.texture === 'brushed')
    return (
      <Rect x={0} y={0} width={UW} height={UH} blendMode="overlay">
        <Turbulence freqX={0.015} freqY={1.6} octaves={2} seed={5} tileWidth={0} tileHeight={0} />
        <ColorMatrix matrix={fade(GREY_NOISE, m.textureAmt)} />
      </Rect>
    );
  return (
    <Rect x={0} y={0} width={UW} height={UH} blendMode="overlay">
      <Turbulence freqX={1.9} freqY={1.9} octaves={1} seed={3} tileWidth={0} tileHeight={0} />
      <ColorMatrix matrix={fade(GREY_NOISE, m.textureAmt)} />
    </Rect>
  );
}

/** The rim, the bevel, the trim, the corner pieces, the jewel on the arch and the edge light. */
function Frame({ P, m, family, rtl }: { P: Paths; m: Material; family: CardFamily; rtl: boolean }) {
  const lead = rtl ? UW : 0;
  const trail = rtl ? 0 : UW;
  const foilGrad = (k = 0) => <LinearGradient start={vec(0 + k, 0)} end={vec(UW + k, UH)} colors={m.foil} positions={FOIL_STOPS} />;
  return (
    <>
      <Path path={P.rim} style="stroke" strokeWidth={m.rim} strokeJoin="round">
        {foilGrad()}
      </Path>
      <Path path={P.bevel} style="stroke" strokeWidth={0.32} color={m.light ? 'rgba(80,60,30,0.3)' : 'rgba(0,0,0,0.55)'} />
      {family === 'match' ? (
        <Path path={P.trim} style="stroke" strokeWidth={0.22} color={m.trim} />
      ) : (
        <Path path={P.trim} style="stroke" strokeWidth={family === 'elite' ? 0.5 : 0.34} strokeJoin="round">
          {foilGrad(14)}
        </Path>
      )}
      {P.trim2 ? <Path path={P.trim2} style="stroke" strokeWidth={0.22} color={withA(m.trim, 0.7)} /> : null}
      {P.frameOrn ? (
        <Path path={P.frameOrn} style="stroke" strokeWidth={family === 'elite' ? 0.48 : 0.32} strokeJoin="round" strokeCap="round">
          {foilGrad(-10)}
        </Path>
      ) : null}
      {P.apex ? <Path path={P.apex}>{foilGrad(6)}</Path> : null}
      {/* the edge light: a hairline, brightest on the leading top corner, gone by the far side */}
      <Path path={P.edge} style="stroke" strokeWidth={0.42}>
        <LinearGradient start={vec(lead, 0)} end={vec(trail, UH * 0.75)} colors={[m.edge, clear(m.edge)]} positions={[0, 0.55]} />
      </Path>
    </>
  );
}

/* the live layer --------------------------------------------------------------------------------------------- */
interface LiveProps extends SkinProps {
  P: Paths;
  m: Material;
  img: SkImage | null;
  ar: AR;
}

function Live(props: LiveProps) {
  const { family, P, m, clock, rtl, burst } = props;
  return (
    <>
      {family === 'level' ? <LevelFx {...props} /> : null}
      {family === 'rising' ? <RisingFx {...props} /> : null}
      {family === 'match' ? <MatchFx {...props} /> : null}
      {family === 'scout' ? <ScoutFx {...props} /> : null}
      {family === 'elite' ? <EliteFx {...props} /> : null}
      <Burst P={P} burst={burst} color={m.edge} clock={clock} rtl={rtl} />
    </>
  );
}

/** Takes the figure out of whatever was drawn before it in the same layer (so light passes behind him). */
function FigureCut({ img, ar, artIn }: { img: SkImage | null; ar: AR; artIn: SharedValue<number> }) {
  if (!img) return null;
  return (
    <Group clip={{ x: 0, y: 0, width: UW, height: ar.fadeB }}>
      <SkiaImage image={img} x={ar.x} y={ar.y} width={ar.width} height={ar.height} fit="fill" blendMode="dstOut" opacity={artIn} />
    </Group>
  );
}

/** A comet of light running once around the rim, then resting. */
function RimRun({ path, clock, period, travel, color, width, rtl, offset = 0, len = 0.11 }: { path: SkPath; clock: SharedValue<number>; period: number; travel: number; color: string; width: number; rtl: boolean; offset?: number; len?: number }) {
  const head = useDerivedValue(() => {
    const t = (clock.value + offset) % period;
    if (t > travel) return -1;
    const k = t / travel;
    return k * k * (3 - 2 * k);
  });
  const end = useDerivedValue(() => (head.value < 0 ? 0 : Math.min(1, head.value * (1 + len))));
  const startLong = useDerivedValue(() => (head.value < 0 ? 0 : Math.max(0, head.value * (1 + len) - len)));
  const startShort = useDerivedValue(() => (head.value < 0 ? 0 : Math.max(0, head.value * (1 + len) - len * 0.35)));
  const op = useDerivedValue(() => (head.value < 0 ? 0 : Math.min(1, Math.sin(Math.PI * head.value) * 1.6)));
  return (
    <Group transform={rtl ? MIRROR : undefined} opacity={op}>
      <Path path={path} style="stroke" strokeWidth={width * 2.4} color={color} start={startLong} end={end} strokeCap="round" opacity={0.35}>
        <BlurMask blur={1.6} style="normal" />
      </Path>
      <Path path={path} style="stroke" strokeWidth={width * 0.9} color={color} start={startLong} end={end} strokeCap="round" opacity={0.6} />
      <Path path={path} style="stroke" strokeWidth={width * 0.55} color="#FFFFFF" start={startShort} end={end} strokeCap="round" />
    </Group>
  );
}

/** A wide soft band of light across the face that follows the tilt (a reflection on the laminate). */
function Sheen({ P, clock, tiltX, tiltY, color, strength }: { P: Paths; clock: SharedValue<number>; tiltX: SharedValue<number>; tiltY: SharedValue<number>; color: string; strength: number }) {
  const pos = useDerivedValue(() => {
    const p = 0.5 + tiltX.value * 0.42 - tiltY.value * 0.18 + Math.sin(clock.value / 5200) * 0.1;
    const c = Math.min(0.86, Math.max(0.14, p));
    return [c - 0.14, c, c + 0.14];
  });
  return (
    <Group clip={P.card}>
      <Rect x={0} y={0} width={UW} height={UH} opacity={strength}>
        <LinearGradient start={vec(0, 0)} end={vec(UW, UH)} colors={[clear(color), color, clear(color)]} positions={pos} />
      </Rect>
    </Group>
  );
}

/* Level: the specular sweep runs along the rim ------------------------------------------------------------------ */
function LevelFx({ P, m, clock, rtl, tiltX, tiltY }: LiveProps) {
  return (
    <>
      <Sheen P={P} clock={clock} tiltX={tiltX} tiltY={tiltY} color="rgba(255,255,255,0.9)" strength={0.045} />
      <RimRun path={P.rim} clock={clock} period={7600} travel={3400} color={m.foil[1]} width={m.rim} rtl={rtl} offset={900} />
    </>
  );
}

/* Rising: gold motes drift up, the ornaments catch the light ---------------------------------------------------- */
function RisingFx({ P, m, clock, rtl, img, ar, artIn }: LiveProps) {
  const fine = usePathValue((b) => {
    'worklet';
    const t = clock.value / 1000;
    for (let i = 0; i < 14; i++) {
      const hx = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const hs = Math.abs(Math.sin(i * 78.233) * 24634.6345) % 1;
      const life = (t * (0.035 + hs * 0.035) + hx * 7.3) % 1;
      const y = 150 - life * 158;
      const x = 6 + hx * 88 + Math.sin(t * 0.55 + i * 1.7) * 2.4;
      b.addCircle(x, y, 0.22 + hs * 0.32);
    }
  });
  const soft = usePathValue((b) => {
    'worklet';
    const t = clock.value / 1000;
    for (let i = 0; i < 8; i++) {
      const hx = Math.abs(Math.sin((i + 40) * 12.9898) * 43758.5453) % 1;
      const hs = Math.abs(Math.sin((i + 40) * 78.233) * 24634.6345) % 1;
      const life = (t * (0.022 + hs * 0.02) + hx * 5.1) % 1;
      const y = 152 - life * 160;
      const x = 8 + hx * 84 + Math.sin(t * 0.4 + i * 2.3) * 3.2;
      b.addCircle(x, y, 0.6 + hs * 0.7);
    }
  });
  // the catch-light: a band climbing the card every 7.5 s
  const band = useDerivedValue(() => {
    const t = (clock.value % 7500) / 4200;
    const y = t > 1 ? -60 : 165 - t * 210;
    return [vec(0, y - 16), vec(0, y + 16)];
  });
  const bandStart = useDerivedValue(() => band.value[0]);
  const bandEnd = useDerivedValue(() => band.value[1]);
  return (
    <>
      <Group clip={P.card}>
        <Group layer>
          {P.orn2 ? (
            <Path path={P.orn2} style="stroke" strokeWidth={0.55}>
              <LinearGradient start={bandStart} end={bandEnd} colors={[withA('#E4FFF8', 0), '#E4FFF8', withA('#E4FFF8', 0)]} />
            </Path>
          ) : null}
          {P.orn ? (
            <Path path={P.orn} style="stroke" strokeWidth={0.42}>
              <LinearGradient start={bandStart} end={bandEnd} colors={[withA('#9FF2DC', 0), withA('#9FF2DC', 0.75), withA('#9FF2DC', 0)]} />
            </Path>
          ) : null}
          <FigureCut img={img} ar={ar} artIn={artIn} />
        </Group>
        <Path path={soft} color={withA('#BDF7E8', 0.32)}>
          <BlurMask blur={0.9} style="normal" />
        </Path>
        <Path path={fine}>
          <LinearGradient start={vec(0, 0)} end={vec(0, UH)} colors={[withA('#E4FFF8', 0), '#E4FFF8', '#9FF2DC']} positions={[0, 0.35, 1]} />
          <BlurMask blur={0.18} style="solid" />
        </Path>
      </Group>
      <RimRun path={P.rim} clock={clock} period={9000} travel={3600} color="#F2FFFB" width={m.rim} rtl={rtl} offset={4200} />
    </>
  );
}

/* Match star: black glass, lime only on the edges, slow beams behind him -------------------------------------- */
const BEAMS: { from: Pt; to: Pt; half: number; speed: number; amp: number; ph: number; a: number }[] = [
  { from: [6, -24], to: [62, 100], half: 11, speed: 3900, amp: 0.07, ph: 0, a: 0.3 },
  { from: [94, -24], to: [42, 100], half: 11, speed: 4700, amp: 0.07, ph: 2, a: 0.3 },
  { from: [28, -34], to: [66, 112], half: 7, speed: 5600, amp: 0.06, ph: 4, a: 0.2 },
  { from: [72, -34], to: [36, 112], half: 7, speed: 6300, amp: 0.06, ph: 1, a: 0.2 },
];
function beamPath(b: (typeof BEAMS)[number]): string {
  const [ax, ay] = b.from;
  const dx = b.to[0] - ax;
  const dy = b.to[1] - ay;
  const l = Math.hypot(dx, dy);
  const nx = -dy / l;
  const ny = dx / l;
  return `M${ax} ${ay} L${b.to[0] + nx * b.half} ${b.to[1] + ny * b.half} L${b.to[0] - nx * b.half} ${b.to[1] - ny * b.half} Z`;
}
const BEAM_PATHS = BEAMS.map(beamPath);

function Beam({ i, clock }: { i: number; clock: SharedValue<number> }) {
  const b = BEAMS[i];
  const path = useMemo(() => mk(BEAM_PATHS[i]), [i]);
  const tf = useDerivedValue(() => [{ rotate: Math.sin(clock.value / b.speed + b.ph) * b.amp }]);
  return (
    <Group transform={tf} origin={vec(b.from[0], b.from[1])}>
      <Path path={path}>
        <LinearGradient start={vec(b.from[0], b.from[1])} end={vec(b.to[0], b.to[1])} colors={[withA('#F2FFD9', b.a), withA('#E4FFB0', b.a * 0.45), withA('#E4FFB0', 0)]} positions={[0, 0.55, 1]} />
        <BlurMask blur={2.2} style="normal" />
      </Path>
    </Group>
  );
}

function MatchFx({ P, m, clock, rtl, img, ar, artIn, tiltX, tiltY }: LiveProps) {
  const breathe = useDerivedValue(() => 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(clock.value / 1400)));
  const lead = rtl ? UW : 0;
  const trail = rtl ? 0 : UW;
  return (
    <>
      <Group clip={P.card}>
        <Group layer>
          {BEAMS.map((_, i) => (
            <Beam key={i} i={i} clock={clock} />
          ))}
          <FigureCut img={img} ar={ar} artIn={artIn} />
        </Group>
        {/* the edge breathes (inside the edge only) */}
        <Path path={P.card} style="stroke" strokeWidth={2.6} opacity={breathe}>
          <LinearGradient start={vec(lead, 0)} end={vec(trail, UH)} colors={[withA(m.edge, 0.5), withA(m.edge, 0.05), withA(m.edge, 0)]} positions={[0, 0.5, 1]} />
          <BlurMask blur={1.3} style="normal" />
        </Path>
      </Group>
      <Sheen P={P} clock={clock} tiltX={tiltX} tiltY={tiltY} color="rgba(255,255,255,0.9)" strength={0.04} />
      <RimRun path={P.edge} clock={clock} period={6800} travel={3000} color={m.edge} width={0.7} rtl={rtl} offset={2400} len={0.09} />
    </>
  );
}

/* Scout's eye: holographic foil on the gold line-work, moving with the tilt ------------------------------------ */
function ScoutFx({ P, m, clock, rtl, img, ar, artIn, tiltX, tiltY, side }: LiveProps) {
  const effect = holo();
  const lines = useDerivedValue(() => ({
    size: [UW, UH],
    tilt: [tiltX.value + Math.sin(clock.value / 2900) * 0.28, tiltY.value + Math.cos(clock.value / 3700) * 0.22],
    time: clock.value / 1000,
    fade: side === 'front' ? 1 : 0,
    lift: 0.07,
  }));
  const face = useDerivedValue(() => ({
    size: [UW, UH],
    tilt: [tiltX.value * 1.2 + Math.sin(clock.value / 2900) * 0.28, tiltY.value * 1.2],
    time: clock.value / 1000,
    fade: 0,
    lift: 0,
  }));
  if (!effect) return <RimRun path={P.rim} clock={clock} period={7000} travel={3000} color={m.edge} width={m.rim} rtl={rtl} />;
  return (
    <>
      <Group clip={P.card}>
        <Group layer>
          {P.orn ? (
            <Path path={P.orn} style="stroke" strokeWidth={0.3}>
              <Shader source={effect} uniforms={lines} />
            </Path>
          ) : null}
          {P.orn2 ? (
            <Path path={P.orn2} style="stroke" strokeWidth={0.34}>
              <Shader source={effect} uniforms={lines} />
            </Path>
          ) : null}
          <FigureCut img={img} ar={ar} artIn={artIn} />
        </Group>
        <Rect x={0} y={0} width={UW} height={UH} opacity={0.1} blendMode="softLight">
          <Shader source={effect} uniforms={face} />
        </Rect>
      </Group>
      <RimRun path={P.rim} clock={clock} period={8200} travel={3400} color="#FFF1C6" width={m.rim} rtl={rtl} offset={3000} />
    </>
  );
}

/* Hareef elite: black and gold, the light cage stays alive, sparse sparks -------------------------------------- */
function EliteFx({ P, m, clock, rtl, tiltX, tiltY }: LiveProps) {
  const breathe = useDerivedValue(() => 0.7 + 0.3 * Math.sin(clock.value / 1100));
  const phase = useDerivedValue(() => -(clock.value / 1000) * 16);
  const twinkle = useDerivedValue(() => 0.5 + 0.5 * Math.sin(clock.value / 380));
  const from = P.sparkFrom ?? [];
  const sparks = usePathValue((b) => {
    'worklet';
    const t = clock.value / 1000;
    const n = from.length;
    if (!n) return;
    for (let i = 0; i < 6; i++) {
      const period = 2.4 + (i % 3) * 0.8;
      const ph = t / period + i * 0.37;
      const cycle = Math.floor(ph);
      const life = ph - cycle;
      const hh = Math.abs(Math.sin((cycle + 1) * 12.9898 + i * 78.233) * 43758.5453) % 1;
      const p = from[Math.floor(hh * n) % n];
      const dx = p[0] - 50;
      const dy = p[1] - 71;
      const l = Math.hypot(dx, dy) || 1;
      const d = life * 4.5;
      const r = 0.5 * (1 - life) * Math.min(1, life * 6);
      if (r > 0.03) b.addCircle(p[0] + (dx / l) * d, p[1] + (dy / l) * d - life * 3.2, r);
    }
  });
  return (
    <>
      <Sheen P={P} clock={clock} tiltX={tiltX} tiltY={tiltY} color="rgba(255,236,190,0.9)" strength={0.05} />
      {P.cageRing && P.cageStruts ? (
        <>
          <Group opacity={breathe}>
            <Path path={P.cageStruts} style="stroke" strokeWidth={0.8} color="rgba(222,178,108,0.16)">
              <BlurMask blur={1} style="normal" />
            </Path>
            <Path path={P.cageStruts} style="stroke" strokeWidth={0.16} color="rgba(226,186,120,0.42)" />
            <Path path={P.cageRing} style="stroke" strokeWidth={1} color="rgba(222,178,108,0.22)">
              <BlurMask blur={1.2} style="normal" />
            </Path>
            <Path path={P.cageRing} style="stroke" strokeWidth={0.22} color="rgba(232,196,136,0.7)" />
          </Group>
          <Path path={P.cageRing} style="stroke" strokeWidth={0.55} color="#F6DDAA" strokeCap="round">
            <DashPathEffect intervals={[3, 92]} phase={phase} />
            <BlurMask blur={0.45} style="solid" />
          </Path>
          {P.cageNodes ? <Path path={P.cageNodes} color="#EED39C" opacity={twinkle} /> : null}
        </>
      ) : null}
      <Path path={sparks} color="#E9C88E">
        <BlurMask blur={0.35} style="solid" />
      </Path>
      <RimRun path={P.rim} clock={clock} period={6400} travel={3000} color={m.edge} width={m.rim} rtl={rtl} offset={1500} />
    </>
  );
}

/* the upgrade lands: a ring of light leaves the card, a flash crosses the face, sparks fly ---------------------- */
function Burst({ P, burst, color, rtl }: { P: Paths; burst: SharedValue<number>; color: string; clock: SharedValue<number>; rtl: boolean }) {
  const op = useDerivedValue(() => (burst.value <= 0 || burst.value >= 1 ? 0 : Math.pow(1 - burst.value, 1.3)));
  const ring = useDerivedValue(() => [{ scale: 1 + 0.14 * (1 - Math.pow(1 - burst.value, 3)) }]);
  const flash = useDerivedValue(() => {
    const c = -0.2 + burst.value * 1.5;
    return [Math.max(0, c - 0.18), Math.max(0, Math.min(1, c)), Math.min(1, c + 0.18)];
  });
  const sparks = usePathValue((b) => {
    'worklet';
    const v = burst.value;
    if (v <= 0 || v >= 1) return;
    const e = 1 - Math.pow(1 - v, 2.4);
    for (let i = 0; i < 26; i++) {
      const h = Math.abs(Math.sin(i * 91.7) * 4375.85) % 1;
      const a = (i / 26) * Math.PI * 2 + h * 0.2;
      const r = 44 + e * (14 + h * 10);
      b.addCircle(50 + Math.cos(a) * r * 1.05, 71 + Math.sin(a) * r * 1.42, 0.65 * (1 - v) + 0.05);
    }
  });
  return (
    <Group opacity={op}>
      <Group transform={ring} origin={vec(MID_X, MID_Y)}>
        <Path path={P.card} style="stroke" strokeWidth={2} color={color}>
          <BlurMask blur={2.4} style="normal" />
        </Path>
        <Path path={P.card} style="stroke" strokeWidth={0.45} color="#FFFFFF" />
      </Group>
      <Group clip={P.card} transform={rtl ? MIRROR : undefined}>
        <Rect x={0} y={0} width={UW} height={UH} opacity={0.75}>
          <LinearGradient start={vec(0, 0)} end={vec(UW, UH)} colors={[withA('#FFFFFF', 0), withA('#FFFFFF', 0.85), withA('#FFFFFF', 0)]} positions={flash} />
        </Rect>
      </Group>
      <Path path={sparks} color={color}>
        <BlurMask blur={0.5} style="solid" />
      </Path>
    </Group>
  );
}
