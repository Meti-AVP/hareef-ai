import type { SharedValue } from 'react-native-reanimated';

import { useSkiaReady } from '@/features/card';

/**
 * The Skia light over the card (the net of light it builds from, and the halo when it upgrades). On the web Skia
 * draws through CanvasKit, which loads after the page: until it is ready these layers draw nothing (the card itself
 * still lands, with its own fade).
 */
type Light = typeof import('./skia/Light');

function useLight(): Light | null {
  const skia = useSkiaReady();
  return skia === 'ready' ? (require('./skia/Light') as Light) : null;
}

export function CardMesh(props: { t: SharedValue<number>; w: number; draw: [number, number]; fill: [number, number]; solid: [number, number]; tint: string }) {
  const L = useLight();
  return L ? <L.MeshLight {...props} /> : null;
}

export function CardHalo(props: { t: SharedValue<number>; w: number; at: [number, number]; core: string; glowColor: string }) {
  const L = useLight();
  return L ? <L.HaloLight {...props} /> : null;
}
