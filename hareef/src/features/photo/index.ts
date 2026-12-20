/**
 * "Your photo on your card" (free, on-device). Import from '@/features/photo'.
 *   <PhotoScreen />                    the route body (src/app/photo.tsx)
 *   usePhotoArt() -> PhotoArt?         his card photo (cut-out, framed), if he made one
 *   withPhoto(data, photo) -> data     puts it on a CardData with artFit 'photo'
 *   clearPhoto()                       removes it from the phone
 *   FRAMING                            where the head sits on every card (measured on the reference)
 * Engine source and tests: d:/fotmob/studio/photo (pack_photo.mjs regenerates engine/page.generated.ts).
 */
export { default as PhotoScreen } from './PhotoScreen';
export { cutPhoto, usePhotoEngine, PhotoError, type PhotoCut, type PhotoErrorCode } from './bridge';
export { FRAMING, CARD_FACE_X } from './framing';
export { clearPhoto, keepPhoto, usePhotoArt, usePhotoStore, withPhoto, type PhotoArt } from './store';
