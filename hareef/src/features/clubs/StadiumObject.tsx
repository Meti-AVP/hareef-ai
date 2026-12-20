import { Image } from 'expo-image';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { arenaLight, stadiumOf } from './stadia';

const POOL = require('@/assets/clubs/pool.png');

/**
 * A club's stadium as a thing standing on the page: the cut-out render (no frame, no sky, no ground) over the
 * light it throws on the ground. Night: a pool of the club's colour under it. Pearl: a soft grey contact shadow
 * and a gentler pool, so it sits on the paper instead of floating on it. The pool and shadow are drawn here (one
 * soft round texture, stretched to the stadium's footprint and tinted), so they follow the look's page.
 */
export function StadiumObject({ clubId, width, style }: { clubId: string; width: number; style?: StyleProp<ViewStyle> }) {
  const { isLight } = useTheme();
  const art = stadiumOf(clubId, isLight);
  if (!art) return null;
  const h = width / art.aspect;
  const [cx, cy, rx, ry] = art.foot;
  const tint = arenaLight(clubId);
  // an ellipse around the footprint, k times its size, nudged down by dy (in footprint heights)
  const blob = (k: number, ky: number, dy = 0) => {
    const w = rx * width * 2 * k;
    const hh = ry * h * 2 * ky;
    return { position: 'absolute' as const, left: cx * width - w / 2, top: cy * h + dy * ry * h - hh / 2, width: w, height: hh };
  };
  return (
    <View pointerEvents="none" style={[{ width, height: h }, style]}>
      {isLight ? (
        <>
          <Image source={POOL} tintColor="#23302B" contentFit="fill" style={[blob(1.12, 1.25, 0.18), { opacity: 0.32 }]} />
          <Image source={POOL} tintColor="#23302B" contentFit="fill" style={[blob(0.92, 0.82, 0.12), { opacity: 0.26 }]} />
          <Image source={POOL} tintColor={tint} contentFit="fill" style={[blob(1.45, 1.6, 0.1), { opacity: 0.16 }]} />
        </>
      ) : (
        <>
          <Image source={POOL} tintColor={tint} contentFit="fill" style={[blob(1.7, 2.0, 0.1), { opacity: 0.38 }]} />
          <Image source={POOL} tintColor={tint} contentFit="fill" style={[blob(1.12, 1.2, 0.05), { opacity: 0.42 }]} />
        </>
      )}
      <Image source={art.source} contentFit="contain" style={{ position: 'absolute', left: 0, top: 0, width, height: h }} />
    </View>
  );
}

/** Height of a stadium object drawn at `width` (0 when the club has no render yet). */
export function stadiumHeight(clubId: string, width: number) {
  const a = stadiumOf(clubId, false);
  return a ? width / a.aspect : 0;
}
