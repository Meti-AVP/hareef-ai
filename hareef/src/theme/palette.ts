/**
 * The two looks of HAREEF. Every slot exists in both, so a screen never needs to know which one is on.
 *  - Night: black and white are the identity (SYRA); lime is the only signal; yellow is the paid tier.
 *  - Pearl: white frost, petrol green as the signal, gold for trim and the paid tier, drawn line ornaments.
 * Slot names are historical: `lime` is "the signal colour" and `plus` is "the paid/gold colour" in both looks.
 */
export interface Palette {
  /** screen */
  bg: string;
  base: string;
  /** solid panel gradient (fallback surfaces) */
  panelTop: string;
  panelBot: string;
  /** inset wells inside panels */
  well: string;
  wellUp: string;
  /** hairlines */
  line: string;
  lineStrong: string;
  /** rim light on the top / leading edge of a surface, and where it fades to */
  rim: string;
  rimSoft: string;
  /** text, strongest to faintest */
  text: string;
  text2: string;
  text3: string;
  text4: string;
  /** the signal colour, a 16% wash of it, and ink that sits on it */
  lime: string;
  limeSoft: string;
  limeInk: string;
  /** paid tier / gold */
  plus: string;
  plusInk: string;
  alert: string;
  /** the light grey studio behind product renders */
  studio: string;
  /** high-emphasis pill (white on Night, ink on Pearl) and the text on it */
  pill: string;
  pillInk: string;
  /** dark ink for text on light fills, and literal white */
  ink: string;
  white: string;
  /** gold foil gradient stops (trim, highlights) */
  gold: string;
  goldHi: string;
  goldLo: string;
  /** soft drop shadow colour for raised surfaces (Pearl uses it; Night keeps it transparent) */
  shadow: string;
  /** scrim that sits over imagery so text stays legible */
  scrim: string;
  /** text on imagery, video and dark renders: the same in both looks, because the picture does not change */
  onImage: string;
  onImage2: string;
  /** the signal drawn over film or photos (the you-ring, brackets, scan line): lime in Night, gold in Pearl */
  onImageSignal: string;
  /** the sheet backdrop */
  backdrop: string;
}

export const NIGHT: Palette = {
  bg: '#000000',
  base: '#0A0A0A',
  // near-black with the faintest green in it, like the reference's panels (#111410)
  panelTop: '#141714',
  panelBot: '#0B0D0B',
  well: '#0B0D0B',
  wellUp: '#131613',
  line: 'rgba(255,255,255,0.075)',
  lineStrong: 'rgba(255,255,255,0.14)',
  rim: 'rgba(255,255,255,0.26)',
  rimSoft: 'rgba(255,255,255,0.04)',
  text: '#FDFDFD',
  text2: '#A6A6AC',
  text3: '#6E6E74',
  text4: '#48484C',
  // the signal: a calm sporting green (user's reference, 2026-12-19) in place of the old neon lime #B0FF00
  lime: '#21A341',
  limeSoft: 'rgba(33,163,65,0.18)',
  limeInk: '#FFFFFF',
  plus: '#D9E342',
  plusInk: '#121400',
  alert: '#FF5E42',
  studio: '#E2E2E4',
  pill: '#FFFFFF',
  pillInk: '#0A0A0A',
  ink: '#0A0A0A',
  white: '#FFFFFF',
  gold: '#C9A35C',
  goldHi: '#F1DDA4',
  goldLo: '#8C6A35',
  shadow: 'transparent',
  scrim: 'rgba(0,0,0,0.55)',
  onImage: '#FFFFFF',
  onImage2: 'rgba(255,255,255,0.72)',
  onImageSignal: '#34C85A',
  backdrop: 'rgba(0,0,0,0.62)',
};

export const PEARL: Palette = {
  bg: '#F3F1EC',
  base: '#ECE9E2',
  panelTop: '#FFFFFF',
  panelBot: '#FAF9F5',
  well: '#F1EFE9',
  wellUp: '#F7F5F0',
  line: 'rgba(14,26,23,0.08)',
  lineStrong: 'rgba(14,26,23,0.16)',
  rim: 'rgba(184,147,90,0.55)',
  rimSoft: 'rgba(184,147,90,0.06)',
  text: '#0E1A17',
  text2: '#4E5A56',
  text3: '#7F8984',
  text4: '#A9B0AC',
  lime: '#0C4A44',
  limeSoft: 'rgba(12,74,68,0.10)',
  limeInk: '#F6F3EA',
  plus: '#B8935A',
  plusInk: '#20180A',
  alert: '#C8402A',
  studio: '#E9E6DF',
  pill: '#0E1A17',
  pillInk: '#F6F3EA',
  ink: '#0E1A17',
  white: '#FFFFFF',
  gold: '#B8935A',
  goldHi: '#E9D29A',
  goldLo: '#8C6A35',
  shadow: 'rgba(20,44,38,0.10)',
  scrim: 'rgba(243,241,236,0.72)',
  onImage: '#FFFFFF',
  onImage2: 'rgba(255,255,255,0.72)',
  onImageSignal: '#E9D29A',
  backdrop: 'rgba(14,26,23,0.28)',
};

export type ThemeMode = 'night' | 'pearl';
export const PALETTES: Record<ThemeMode, Palette> = { night: NIGHT, pearl: PEARL };
