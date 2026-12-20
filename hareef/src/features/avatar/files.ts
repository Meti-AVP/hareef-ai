/**
 * The files the 3D page asks the app for, by name. The GLB travels zipped (Metro serves .zip but not .glb without a
 * metro.config.js; the deflate also halves what crosses the native bridge). pack_look.mjs writes engine/player.zip and
 * the versions the page caches them under (PLAYER_FILES in engine/page.generated.ts).
 */
export const LOOK_FILES: Record<string, number> = {
  'player.zip': require('./engine/player.zip'),
  'mask_plain.png': require('@/assets/human/kits/mask_plain.png'),
  'mask_stripes.png': require('@/assets/human/kits/mask_stripes.png'),
  'mask_pinstripe.png': require('@/assets/human/kits/mask_pinstripe.png'),
  'mask_hoops.png': require('@/assets/human/kits/mask_hoops.png'),
  'mask_sash.png': require('@/assets/human/kits/mask_sash.png'),
  'mask_halves.png': require('@/assets/human/kits/mask_halves.png'),
  'mask_chevron.png': require('@/assets/human/kits/mask_chevron.png'),
  'mask_gradient.png': require('@/assets/human/kits/mask_gradient.png'),
  'mask_quarters.png': require('@/assets/human/kits/mask_quarters.png'),
  'mask_panels.png': require('@/assets/human/kits/mask_panels.png'),
};
