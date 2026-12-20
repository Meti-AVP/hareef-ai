/**
 * HAREEF card families. Import from '@/features/card'.
 *   familyFor({ score, before, overall, shortlisted, confirmed }) -> { family, metal? }
 *   <HCard data family metal width side animated tilt drive upgradeFrom onUpgradeLand back />
 *   useCardDrive() -> shared values + countTo / spin / showArt / showStats / reset for the reveal
 */
export { HCard, type HCardProps } from './HCard';
export { useCardDrive, type CardDriver } from './drive';
export { familyFor, familyRank, metalFor, FAMILY_INFO, METAL_INFO, type FamilyInput } from './family';
export { CARD_RATIO } from './geometry';
export { useSkiaReady } from './skiaReady';
export type { CardData, CardDrive, CardFamily, CardImage, CardMetal, CardStat, CardTilt, FamilyPick } from './types';
