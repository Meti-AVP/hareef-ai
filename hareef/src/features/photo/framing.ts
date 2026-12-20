/**
 * How a player's photo sits on his card: the same head size and position on every card, measured on the founder's
 * reference (studio/ref/round_b/fc_cards.png, EA FC promo cards) with studio/photo/measure_ref.mjs (Face Landmarker
 * on 4x crops) plus a manual read at 4x. Card units: the card is 100 wide, 142 tall (geometry.ts); on the reference
 * that is the main frame (about 131 x 185 px; the stacked edge lines outside it are not counted), so 1 unit = 1.30 px,
 * measured from the card's top point:
 *   eye line (between the pupils)  39 (Rodri, Iniesta), 41 (Borja Mayoral), 46-48 (Maldini, Maradona, Jairzinho)
 *   eyes to chin                   19.2 to 19.6 on frontal faces (median 25.5 px)
 *   face centre across             51 to 57 (the photo leans to the side away from the rating)
 *   hair top                       22 to 25
 *   rating digits 21-34, position code 42, extra-position chips 15 across at 30 / 49.5 / 68 on the trailing edge
 *   name 98 (signed: 108, no stats), stat labels 108, stat values 117, flag/club row 128.5 (flag 15 x 8)
 * We take the frontal middle: eyes at 40.5, eyes to chin 19.5, face line 53.
 *
 * The engine (studio/photo/photo_core.js) draws the cut-out into a frame `outW` x `outH` card units at `px` pixels
 * per unit, with the eyes level at (faceX, eyeY). The card places that frame so its faceX lands on the card's face
 * line (paths.ts artBox). pack_photo.mjs reads this object (keep it plain JSON inside the braces).
 */
export const FRAMING = {
  "px": 10,
  "outW": 120,
  "outH": 104,
  "faceX": 60,
  "eyeY": 40.5,
  "eyeChin": 19.5,
  "chinPerIod": 1.96,
  "maxRoll": 20,
  "hairBox": 66,
  "gfScale": 2,
  "gfRadius": 8,
  "gfEps": 0.0012,
  "gfFineRadius": 4,
  "gfFineEps": 0.0004,
  "edgeFade": 4,
  "lumLo": 0.3,
  "lumHi": 0.66,
  "gammaMin": 0.75,
  "gammaMax": 1.3,
  "clarityRadius": 2.2,
  "clarity": 0.32,
  "sharpen": 0.3
} as const;

/** Where the face line sits across the card: toward the trailing side, away from the rating. */
export const CARD_FACE_X = 53;
