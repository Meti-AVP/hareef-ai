/**
 * What the player can wear on his 3D player: the 10 kit templates of assets/human/kits.json (our own designs, no maker
 * or club marks) and the 6 hairstyles built into assets/human/player.glb.
 *
 * Kit ids are the kits.json ids, the same ids the kit store (features/kit, useKit) and the walkout's films use.
 * The store's DEFAULT_KIT is 'default', which is not a kits.json id: it means the first kit, 'plain' (kitOf).
 */
export interface KitColors {
  primary: string;
  secondary: string;
  trim: string;
  shorts: string;
  socks: string;
}
export interface KitDef {
  index: number;
  id: string;
  name: { ar: string; en: string };
  colors: KitColors;
  collar: string;
}

const RAW = require('@/assets/human/kits.json') as { kits: KitDef[] };
export const KITS: KitDef[] = RAW.kits;

/** small pictures of each kit (shirt and shorts on transparent) for the swatches */
export const KIT_THUMB: Record<string, number> = {
  plain: require('@/assets/human/kits/plain.webp'),
  stripes: require('@/assets/human/kits/stripes.webp'),
  pinstripe: require('@/assets/human/kits/pinstripe.webp'),
  hoops: require('@/assets/human/kits/hoops.webp'),
  sash: require('@/assets/human/kits/sash.webp'),
  halves: require('@/assets/human/kits/halves.webp'),
  chevron: require('@/assets/human/kits/chevron.webp'),
  gradient: require('@/assets/human/kits/gradient.webp'),
  quarters: require('@/assets/human/kits/quarters.webp'),
  panels: require('@/assets/human/kits/panels.webp'),
};

/** a kit-store id to a kit: 'default' and unknown ids are the first kit ('plain') */
export function kitOf(id: string | undefined): KitDef {
  return KITS.find((k) => k.id === id) ?? KITS[0];
}

/** what the 3D page needs to dress him: the kit's colours, and the default template's (its texture is painted in them) */
export function kitForEngine(id: string | undefined) {
  const k = kitOf(id);
  return { id: k.id, colors: k.colors, def: KITS[0].colors };
}

export type HairId = 'fade_crop' | 'curly_top' | 'buzz' | 'medium_curls' | 'wavy_medium' | 'slick_back';
export const DEFAULT_HAIR: HairId = 'fade_crop';

/** the six cuts, in the order of the chips; names as people say them in Egypt */
export const HAIRS: { id: HairId; name: { ar: string; en: string } }[] = [
  { id: 'fade_crop', name: { ar: 'ديجراديه', en: 'Fade' } },
  { id: 'curly_top', name: { ar: 'كيرلي فوق', en: 'Curly top' } },
  { id: 'buzz', name: { ar: 'زيرو', en: 'Buzz' } },
  { id: 'medium_curls', name: { ar: 'كيرلي', en: 'Curls' } },
  { id: 'wavy_medium', name: { ar: 'ويفي', en: 'Wavy' } },
  { id: 'slick_back', name: { ar: 'مسرّح لورا', en: 'Slick back' } },
];

export function hairOf(id: string | undefined) {
  return HAIRS.find((h) => h.id === id) ?? HAIRS[0];
}
