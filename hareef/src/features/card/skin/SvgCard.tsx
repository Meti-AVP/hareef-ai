/**
 * The card without Skia (web preview while CanvasKit loads, or if it cannot load): the same silhouette, material,
 * niche, drawn ornaments, photo and frame, still. No motion, no foil shader, no noise; the photo gets only its
 * black and white (no split tone, no rim).
 */
import { useId, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, FeColorMatrix, Filter, G, Image as SvgImage, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { CARD_RATIO, UH, UW } from '../geometry';
import { FOIL_STOPS, materialOf } from '../materials';
import type { CardFamily, CardImage, CardMetal } from '../types';
import { artBox, figureX, pathSet } from './paths';

/** 'rgba(r,g,b,a)' -> [colour, opacity] for SVG stops */
function stop(color: string): { c: string; o: number } {
  const m = /^rgba\(([^,]+),([^,]+),([^,]+),([^)]+)\)$/.exec(color.replace(/\s/g, ''));
  return m ? { c: `rgb(${m[1]},${m[2]},${m[3]})`, o: +m[4] } : { c: color, o: 1 };
}

export function SvgCard({ w, family, metal, side, rtl, art, artFit, artBottom, bleed }: { w: number; family: CardFamily; metal: CardMetal; side: 'front' | 'back'; rtl: boolean; art?: CardImage; artFit: 'figure' | 'cutout' | 'photo'; artBottom?: number; bleed: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const m = useMemo(() => materialOf(family, metal), [family, metal]);
  const P = useMemo(() => pathSet(family, side, rtl, m.rim), [family, side, rtl, m.rim]);
  const s = w / UW;
  const B = bleed * s;
  const h = w * CARD_RATIO;
  const fx = figureX(rtl);
  const ab = artBox(artFit === 'photo' ? 120 / 104 : 0.8, artFit, fx, artBottom, !!m.signature);
  const front = side === 'front';
  const fade = front ? [0, 0.5, 0.74] : [0, 0.62, 0.8];
  const lead = rtl ? UW : 0;
  const trail = rtl ? 0 : UW;
  const href = art == null ? undefined : typeof art === 'number' ? art : art.uri;
  const foil = (key: string) => (
    <LinearGradient id={key} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={UW} y2={UH}>
      {m.foil.map((c, i) => (
        <Stop key={i} offset={FOIL_STOPS[i]} stopColor={c} />
      ))}
    </LinearGradient>
  );
  const orn = stop(m.orn);
  const orn2 = stop(m.orn2);
  const edge = stop(m.edge);
  const key = stop(m.key.color);
  const floor = stop(m.floor);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -B, top: -B, width: w + 2 * B, height: h + 2 * B }}>
      <Svg width={w + 2 * B} height={h + 2 * B} viewBox={`${-bleed} ${-bleed} ${UW + 2 * bleed} ${UH + 2 * bleed}`}>
        <Defs>
          <ClipPath id={`${id}c`}>
            <Path d={P.card} />
          </ClipPath>
          <LinearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={UH}>
            {m.body.map((c, i) => (
              <Stop key={i} offset={i / (m.body.length - 1)} stopColor={c} />
            ))}
          </LinearGradient>
          <RadialGradient id={`${id}k`} gradientUnits="userSpaceOnUse" cx={front ? (rtl ? UW - m.key.x * UW : m.key.x * UW) : UW / 2} cy={front ? m.key.y * UH : 58} r={m.key.r * UW}>
            <Stop offset={0} stopColor={key.c} stopOpacity={key.o} />
            <Stop offset={1} stopColor={key.c} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`${id}o`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={UH}>
            <Stop offset={fade[0]} stopColor={orn.c} stopOpacity={orn.o} />
            <Stop offset={fade[1]} stopColor={orn.c} stopOpacity={orn.o} />
            <Stop offset={fade[2]} stopColor={orn.c} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={`${id}o2`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={UH}>
            <Stop offset={fade[0]} stopColor={orn2.c} stopOpacity={orn2.o} />
            <Stop offset={fade[1]} stopColor={orn2.c} stopOpacity={orn2.o} />
            <Stop offset={fade[2]} stopColor={orn2.c} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1={0} y1={ab.fadeA} x2={0} y2={ab.fadeB}>
            <Stop offset={0} stopColor={floor.c} stopOpacity={0} />
            <Stop offset={1} stopColor={floor.c} stopOpacity={1} />
          </LinearGradient>
          {m.niche ? (
            <LinearGradient id={`${id}n`} gradientUnits="userSpaceOnUse" x1={0} y1={8} x2={0} y2={104}>
              <Stop offset={0} stopColor={m.niche.fill[0]} />
              <Stop offset={0.45} stopColor={m.niche.fill[1]} />
              <Stop offset={1} stopColor={m.niche.fill[2]} stopOpacity={0} />
            </LinearGradient>
          ) : null}
          <LinearGradient id={`${id}e`} gradientUnits="userSpaceOnUse" x1={lead} y1={0} x2={trail} y2={UH * 0.75}>
            <Stop offset={0} stopColor={edge.c} stopOpacity={edge.o} />
            <Stop offset={0.55} stopColor={edge.c} stopOpacity={0} />
          </LinearGradient>
          <Filter id={`${id}g`}>
            <FeColorMatrix type="saturate" values={String(1 - m.grade.mono)} />
          </Filter>
          {foil(`${id}fo`)}
        </Defs>
        <Path d={P.shadow} fill={m.shadow} transform="translate(0 2.2)" opacity={0.5} />
        <G clipPath={`url(#${id}c)`}>
          <Rect x={0} y={0} width={UW} height={UH} fill={`url(#${id}b)`} />
          <Rect x={0} y={0} width={UW} height={UH} fill={`url(#${id}k)`} />
          {front && P.niche && m.niche ? (
            <>
              <Path d={P.niche.fill} fill={`url(#${id}n)`} />
              <Path d={P.niche.line} fill="none" stroke={m.niche.line} strokeWidth={0.5} opacity={0.85} />
            </>
          ) : null}
          {P.orn ? <Path d={P.orn} fill="none" stroke={`url(#${id}o)`} strokeWidth={0.3} /> : null}
          {P.orn2 ? <Path d={P.orn2} fill="none" stroke={`url(#${id}o2)`} strokeWidth={0.34} /> : null}
          {front && href != null ? (
            <>
              <SvgImage href={href} x={ab.x} y={ab.y} width={ab.width} height={ab.height} preserveAspectRatio="xMidYMid meet" filter={m.grade.mono > 0 ? `url(#${id}g)` : undefined} />
              <Rect x={0} y={ab.fadeA} width={UW} height={UH - ab.fadeA} fill={`url(#${id}f)`} />
            </>
          ) : null}
          {P.mark ? (
            <>
              <Path d={P.mark.ring} fill="none" stroke={`url(#${id}fo)`} strokeWidth={2.3} />
              <Circle cx={P.mark.cx} cy={P.mark.cy} r={P.mark.r} fill={m.mark.ball} />
            </>
          ) : null}
        </G>
        <Path d={P.rim} fill="none" stroke={`url(#${id}fo)`} strokeWidth={m.rim} />
        <Path d={P.trim} fill="none" stroke={family === 'match' ? m.trim : `url(#${id}fo)`} strokeWidth={family === 'elite' ? 0.5 : 0.3} />
        {P.trim2 ? <Path d={P.trim2} fill="none" stroke={m.trim} strokeWidth={0.22} opacity={0.7} /> : null}
        {P.frameOrn ? <Path d={P.frameOrn} fill="none" stroke={`url(#${id}fo)`} strokeWidth={family === 'elite' ? 0.48 : 0.32} /> : null}
        {P.apex ? <Path d={P.apex} fill={`url(#${id}fo)`} /> : null}
        {P.cageRing ? <Path d={P.cageRing} fill="none" stroke="rgba(214,170,104,0.4)" strokeWidth={0.2} /> : null}
        <Path d={P.edge} fill="none" stroke={`url(#${id}e)`} strokeWidth={0.42} />
      </Svg>
    </View>
  );
}
