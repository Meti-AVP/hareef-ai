import { useFonts } from 'expo-font';

/**
 * The signature scripts for the special families' names, loaded only where a signed card is shown.
 *   Aref Ruqaa Bold (Ruqʿah calligraphy, Arabic) - SIL OFL 1.1, github.com/alif-type/aref-ruqaa
 *   Great Vibes (Latin script) - SIL OFL 1.1, github.com/googlefonts/great-vibes
 * Licences: assets/fonts/OFL-ArefRuqaa.txt, assets/fonts/OFL-GreatVibes.txt.
 */
export const SIG_AR = 'ArefRuqaa-Bold';
export const SIG_LATIN = 'GreatVibes-Regular';

const FILES = {
  [SIG_AR]: require('@/assets/fonts/ArefRuqaa-Bold.ttf'),
  [SIG_LATIN]: require('@/assets/fonts/GreatVibes-Regular.ttf'),
};

/** true once both scripts can be drawn (until then the name is set in the card's sans). */
export function useSignatureFonts(): boolean {
  const [ok] = useFonts(FILES);
  return ok;
}
