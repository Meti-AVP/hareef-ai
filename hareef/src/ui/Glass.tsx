import { BlurView } from 'expo-blur';
import { GlassContainer, type GlassStyle, GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { makeStyles, R, useTheme } from '@/theme';

let _liquid: boolean | null = null;
/** True on iOS 26+, where Apple's real Liquid Glass material exists. */
export function hasLiquidGlass() {
  if (_liquid == null) {
    try {
      _liquid = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
    } catch {
      _liquid = false;
    }
  }
  return _liquid;
}

/** '#B0FF00' + 0.2 -> '#B0FF0033'. Colours that are not 6-digit hex are returned unchanged. */
export function withAlpha(color: string, alpha: number) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return color + a;
}

export interface GlassProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** tint colour of the glass (lime for the primary action, a translucent colour for a selected tile) */
  tint?: string;
  /** reacts to touch on iOS 26 (buttons, tiles you tap) */
  interactive?: boolean;
  radius?: number;
  /** clear = more see-through: chips on imagery, tiles inside a glass panel */
  clear?: boolean;
  /** the surface behind is a light studio render: Night keeps a dark plate (white content), Pearl a white frost (ink content) */
  onLight?: boolean;
  /** the surface behind is film or a photo: a dark plate with white content (C.onImage) in both looks */
  onImage?: boolean;
  /**
   * The material materializes when the view mounts (Apple's own animation: the effect goes from none to glass),
   * instead of popping in. Default true. Pass false for glass that must be there on the first frame.
   */
  appear?: boolean;
}

/**
 * Apple Liquid Glass (UIGlassEffect through expo-glass-effect) on iOS 26+, for every surface in the app:
 * panels, tiles, chips, pills and buttons. Elsewhere (web preview, Android, older iOS): blur + hairline.
 *
 * Rules: never animate `opacity` on a Glass or on any parent of it (UIKit stops drawing the material while
 * alpha < 1); animate transforms, and let the glass materialize itself (`appear`). Animating the opacity of
 * content INSIDE a Glass is fine.
 */
/** the dimming layer under white text on glass over imagery: dark enough for 4.5:1 on a white render */
const DIM_TINT = 'rgba(8,10,10,0.46)';

export function Glass({ children, style, tint, interactive, radius = R.pill, clear, onLight, onImage, appear = true }: GlassProps) {
  const liquid = hasLiquidGlass();
  const { isLight } = useTheme();
  const styles = useStyles();
  const [on, setOn] = useState(!appear || !liquid);
  useEffect(() => {
    if (on) return;
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, [on]);
  // White content over imagery (film, photos, or a light studio render in Night): real Liquid Glass only refracts
  // what is behind it, so over a bright picture it stays bright and white text vanishes. Such glass gets a dimming
  // tint and the regular (frostier) variant, which is Apple's own rule for legible text on clear glass.
  const dim = !tint && (onImage || (onLight && !isLight));
  const kind: GlassStyle = clear && !dim ? 'clear' : 'regular';
  const effect = useMemo(() => (on ? { style: kind, animate: appear, animationDuration: 0.45 } : ('none' as const)), [on, kind, appear]);

  if (liquid) {
    return (
      <GlassView glassEffectStyle={effect} tintColor={dim ? DIM_TINT : tint} isInteractive={interactive} colorScheme={onImage || !isLight ? 'dark' : 'light'} style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
        {children}
      </GlassView>
    );
  }
  return (
    <View style={[styles.fallback, { borderRadius: radius }, tint ? [styles.tinted, { backgroundColor: tint }] : onImage ? styles.onImage : onLight ? styles.onLight : clear ? styles.clear : null, style]}>
      {tint ? null : <BlurView intensity={clear ? 18 : 40} tint={isLight && !onImage ? 'light' : 'dark'} style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} />}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, onImage ? styles.sheenDark : styles.sheen, { borderRadius: radius }]} />
      {children}
    </View>
  );
}

/** Groups neighbouring glass so the pieces blend and morph together on iOS 26 (and render as one). */
export function GlassGroup({ children, spacing = 10, style }: { children: ReactNode; spacing?: number; style?: StyleProp<ViewStyle> }) {
  if (hasLiquidGlass()) {
    return (
      <GlassContainer spacing={spacing} style={style}>
        {children}
      </GlassContainer>
    );
  }
  return <View style={style}>{children}</View>;
}

/** Fallback glass (web preview, Android, older iOS): dark and matte in Night, white frost in Pearl; light only on the rim. */
const useStyles = makeStyles((C, mode) => ({
  fallback: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: C.lineStrong,
    backgroundColor: mode === 'pearl' ? 'rgba(255,255,255,0.74)' : 'rgba(24,24,27,0.64)',
  },
  clear: mode === 'pearl'
    ? { backgroundColor: 'rgba(255,255,255,0.42)', borderColor: 'rgba(14,26,23,0.08)' }
    : { backgroundColor: 'rgba(255,255,255,0.035)', borderColor: 'rgba(255,255,255,0.09)' },
  // over a light studio render: Night keeps a dark plate; Pearl uses white frost with a soft shadow (the sikka close button)
  onLight: mode === 'pearl'
    ? { backgroundColor: 'rgba(255,255,255,0.85)', borderColor: C.line, shadowColor: C.shadow, shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }
    : { backgroundColor: 'rgba(20,20,22,0.62)', borderColor: 'rgba(255,255,255,0.22)' },
  // over film or a photo: the same dark plate in both looks
  onImage: { backgroundColor: 'rgba(16,18,18,0.58)', borderColor: 'rgba(255,255,255,0.18)' },
  tinted: { borderColor: mode === 'pearl' ? 'rgba(14,26,23,0.10)' : 'rgba(255,255,255,0.22)' },
  sheen: { borderTopWidth: 1, borderTopColor: mode === 'pearl' ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.10)' },
  sheenDark: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.10)' },
}));
