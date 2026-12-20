/**
 * His live 3D player (free, on-device). Import from '@/features/avatar'.
 *   <PlayerView look kitId hair framing frame face tone />  the engine (WebView on the phone, iframe on the web)
 *   usePlayerEngine()                              loading / ready / failed, progress, load time, face on/off
 *   onPlayerEvent(fn), sendPlayer(cmd)             events from the page (celebrate, touch, face), commands to it
 *   playerStill(w, h, framing, look)               a still of him in his kit and hair (data URL)
 *   useHair(), keepStills(), useAvatarStore        his haircut, his face on/off and its landmarks, his skin tone, the
 *                                                  Me tab stills
 *   SKIN_TONES, DEFAULT_TONE                       the eight skin tones (tone_core.js), light to deep brown
 *   HAIR_COLORS, DEFAULT_HAIR_COLOR                the seven hair colours (hair_core.js); his photo suggests one and a cut
 *   PLAYER_BUILD                                   the engine build the app carries (the page reports the one it runs)
 * The screen is features/look/LookScreen (route /avatar). Engine source and packer: d:/fotmob/studio/look
 * (pack_look.mjs regenerates engine/page.generated.ts and engine/player.zip from assets/human/player.glb;
 * face_calib.mjs finds MediaPipe's face landmarks on its head once per GLB).
 */
export { onPlayerEvent, playerStill, sendPlayer, usePlayerEngine, type PlayerEvent, type PlayerHair, type PlayerStatus, type PlayerTone } from './bridge';
export { DEFAULT_HAIR_COLOR, DEFAULT_TONE, HAIR_COLORS, PLAYER_BUILD, SKIN_TONES } from './engine/page.generated';
export { PlayerView } from './PlayerView';
export { keepStills, useAvatarStore, useHair, type FaceMarks, type HairMask } from './store';
export type { PlayerFace, PlayerViewProps } from './sync';
