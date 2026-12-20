/**
 * Skia on iOS and Android is native and always ready. (The web build loads CanvasKit first: skiaReady.web.ts.)
 * Nothing in the app may import '@shopify/react-native-skia' at module top level on web; the card requires its
 * Skia skin only once this says 'ready'.
 */
export type SkiaState = 'loading' | 'ready' | 'failed';
export function useSkiaReady(): SkiaState {
  return 'ready';
}
