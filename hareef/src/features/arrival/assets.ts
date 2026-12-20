/**
 * Every render the arrival flow shows, each behind one constant (DESIGN.md section 6).
 * When an artist delivers or replaces a file, swap the line here and nothing else changes.
 */
import board from '@/assets/render/stadium/pitch_board.json';

/* the opening ---------------------------------------------------------------------------------- */

/** A short opening that ends on the symbol: where the ring and the ball sit in its last frame. */
export interface Opening {
  /** the film; null = there is only a still, which is then moved slowly like a camera */
  video: number | null;
  /** the last frame as a still, held under the video; or the whole opening when there is no video */
  still: number | null;
  ms: number;
  /** frame width / height */
  aspect: number;
  /** frame width as a multiple of the screen width; 0 = cover the screen */
  scale: number;
  /** the frame is a pool of light in the dark: melt its edges into the black stage */
  melt: boolean;
  /** dissolve = it ends on the ball in the centre circle, which becomes the symbol; cut = the film itself ends on the symbol */
  end: 'dissolve' | 'cut';
  /**
   * centre of the circle, the diameter of the circle (the middle of its line) and of the ball, as fractions of the
   * frame (x and sizes of the width, y of the height)
   */
  cx: number;
  cy: number;
  circle: number;
  ball: number;
}

/**
 * The stadium film: 5.0 s, 720x1560. The floodlights come on bank by bank while the camera glides low over the
 * grass to the ball on the centre spot, then it rises to look straight down and holds. Its last frame
 * (intro_last.webp) has the ball at the exact centre and the centre circle 0.848 of the frame wide (measured).
 * To fall back to the still of the centre circle, swap the two FILM_FILES lines.
 */
const FILM_FILES = { video: require('@/assets/render/stadium/intro.mp4'), still: require('@/assets/render/stadium/intro_last.webp') } as { video: number; still: number } | null;
// const FILM_FILES = null as { video: number; still: number } | null;
export const STADIUM_FILM: Opening | null = FILM_FILES ? { ...FILM_FILES, ms: 5000, aspect: 720 / 1560, scale: 0, melt: false, end: 'dissolve', cx: 0.5, cy: 0.5, circle: 0.848, ball: 0.011 } : null;

/** Without the film: the real centre circle from straight above, sinking toward it like the last second of the film. */
export const CENTRE_STILL: Opening = {
  video: null,
  still: require('@/assets/render/stadium/centre_top.webp'),
  ms: 2300,
  aspect: 1,
  scale: 1.46,
  melt: true,
  end: 'dissolve',
  cx: 0.5,
  cy: 0.5,
  circle: 0.632,
  ball: 0.011,
};

/** The logo animation (the ring draws itself, the sphere drops in): greets a visitor who comes back in the same launch. */
export const MARK_FILM: Opening = {
  video: require('@/assets/render/brand/mark_anim.mp4'),
  still: null,
  ms: 2000,
  aspect: 1,
  scale: 1,
  melt: true,
  end: 'cut',
  cx: 0.5,
  cy: 0.5,
  circle: 0.587,
  ball: 0.334,
};

export const OPENING: Opening = STADIUM_FILM ?? CENTRE_STILL;

/** The rendered symbol in two registered layers, so the ring and the sphere can move on their own. */
export const MARK_RING = require('@/assets/render/brand/icon_layer_ring.webp');
export const MARK_SPHERE = require('@/assets/render/brand/icon_layer_sphere.webp');
/** the ring's outer diameter, the diameter at the middle of its stroke, and the sphere's diameter, as fractions of the layer image (measured) */
export const MARK_GEO = { ring: 0.64, mid: 0.587, sphere: 0.332 };

/* the guardian's shield ------------------------------------------------------------------------- */

/**
 * The shield before anyone has approved: the "who is your guardian" step (studio) and the waiting state (alpha,
 * on black). A shield WITHOUT the tick is being rendered. Until it lands this is the ticked shield, shown dim.
 * TO SWITCH: swap the two SHIELD_WAITING lines.
 */
export const SHIELD_WAITING = { studio: require('@/assets/render/objects/shield_plain.webp') as number, alpha: require('@/assets/render/objects/shield_plain_alpha.webp') as number };
/** The shield with its tick: it arrives at the moment of approval. */
export const SHIELD_TICKED: number = require('@/assets/render/objects/shield_alpha.webp');

/* setup ---------------------------------------------------------------------------------------- */

/**
 * Setup heroes, one per step.
 * The which-foot renders look at the player from the front, so his right boot is on the left of the picture.
 * Our three tiles keep left on the left, like a mirror, so the lit boot has to be on the side of the chosen
 * tile: "right" shows the picture whose lit boot is on the right (the artist's foot_light_left), and the reverse.
 */
export const HERO = {
  /** light-studio objects, drawn inset by Stage (heroObject) */
  name: require('@/assets/render/player/figure_stand_light.webp'),
  guardian: SHIELD_WAITING.studio,
  guardianPhone: require('@/assets/render/objects/phone_tripod_front.webp'),
  /** full-bleed light-studio renders */
  footRight: require('@/assets/render/player/foot_light_left.webp'),
  footLeft: require('@/assets/render/player/foot_light_right.webp'),
  footBoth: require('@/assets/render/player/foot_light_both.webp'),
  /** night stadium */
  region: require('@/assets/render/stadium/stadium_wide_landscape.webp'),
};

/** Small boots for the three foot tiles (transparent, made for dark tiles): one boot, mirrored for the left foot, and the pair. */
export const BOOT_ONE = require('@/assets/render/player/boot_turn_02.webp');
export const BOOT_PAIR = require('@/assets/render/player/boots_pair_onyx.webp');

/** Behind the age on the birth-year step: the night pitch with a quiet dark band under the floodlights, made to carry a big number. */
export const YEAR_BG = { image: require('@/assets/render/stadium/pitch_low_number.webp') as number, aspect: 1080 / 2340, /** height of the floodlights in the image */ lights: 0.358 };

/**
 * The finish: ONE full-screen picture, nothing composited on it. Today it is the night pitch alone. The stadium
 * artist is rendering the same view with the athlete standing behind the single ball and the bottom 15% left as
 * grass for the button (finish_pitch.webp). TO SWITCH: swap the two FINISH lines.
 * lift = points the picture is raised so its ball clears the button (pitch_low_portrait needs 18; finish_pitch none).
 */
export const FINISH = { image: require('@/assets/render/stadium/finish_pitch.webp') as number, lift: 0 };

/** The position picker board, with the artist's projected coordinates (fractions of the image, our goal at the bottom). */
export const PITCH_BOARD = {
  image: require('@/assets/render/stadium/pitch_board.webp') as number,
  aspect: board.width / board.height,
  /** far and near goal lines */
  top: Math.min(board.corners.opp_left[1], board.corners.opp_right[1]),
  bottom: Math.max(board.corners.own_left[1], board.corners.own_right[1]),
  positions: board.positions as Record<string, { x: number; y: number } | undefined>,
};
