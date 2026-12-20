/**
 * Every Blender render the player area shows, each behind ONE constant (files: assets/render/<area>/, see each
 * folder's manifest.json). To swap a picture, change one line here and nothing else.
 *
 * tone: 'alpha' = transparent, made for black · 'dark' = opaque, falls off to black · 'light' = light studio backdrop.
 * ratio: width / height of the file, so boxes can be sized before the image loads.
 */
export type ArtTone = 'alpha' | 'dark' | 'light';
export interface Art {
  src: number;
  tone: ArtTone;
  ratio: number;
  /** true while this is a stand-in for a render that has not been delivered yet */
  standIn?: boolean;
  /** light renders: the backdrop colour along the top edge of the file, to extend it upward under the status bar */
  top?: string;
  /** poses: the point between the head and the chest, as shares of the picture (the pinned band frames it) */
  focus?: { x: number; y: number };
}

const player = (src: number, tone: ArtTone, ratio = 1): Art => ({ src, tone, ratio });
/** sampled from the top row of the light-studio figure renders (they share one backdrop) */
const STUDIO_TOP = '#D8D8DA';
const pose = (src: number, x: number, y: number, top = STUDIO_TOP): Art => ({ src, tone: 'light', ratio: 1, top, focus: { x, y } });

/* brand art: dark card art, the light falls from the right and the upper left stays near black ---------------- */
export const ART_STRIPES_PLUS: Art = { src: require('@/assets/render/brand/art_stripes_plus.webp'), tone: 'dark', ratio: 1.6 };
export const ART_STRIPES_LIME: Art = { src: require('@/assets/render/brand/art_stripes_lime.webp'), tone: 'dark', ratio: 1.6 };
export const ART_STRIPES_WHITE: Art = { src: require('@/assets/render/brand/art_stripes_white.webp'), tone: 'dark', ratio: 1.6 };
export const ART_NET_LIME: Art = { src: require('@/assets/render/brand/art_net_lime.webp'), tone: 'dark', ratio: 1.6 };
export const ART_BALL_LIME: Art = { src: require('@/assets/render/brand/art_ball_lime.webp'), tone: 'dark', ratio: 1.6 };
/** the symbol in three quarters (transparent): the assistant's face */
export const MARK_HERO: Art = { src: require('@/assets/render/brand/mark_hero_alpha.webp'), tone: 'alpha', ratio: 1 };

/* the athlete figure --------------------------------------------------------------------------------------- */
/** dark, transparent, lime rim light: on the black stage and on the player card (1200 x 1500) */
export const FIGURE_STAND: Art = player(require('@/assets/render/player/figure_stand_dark.webp'), 'alpha', 0.8);
/** light studio, opaque, square: the hero of Skills, one pose per group */
// Realistic-human renders (2026-12-20): focus = his chin, i.e. the head centre logged by the render + 0.06;
// top = each file's own top-row backdrop colour (the tackle backdrop is a touch lighter).
export const POSE_STAND: Art = pose(require('@/assets/render/player/figure_stand_light.webp'), 0.527, 0.2, '#DBDADD');
export const POSE_STRIKE_R: Art = pose(require('@/assets/render/player/figure_strike_r_light.webp'), 0.613, 0.178, '#DDDCDF');
export const POSE_STRIKE_L: Art = pose(require('@/assets/render/player/figure_strike_l_light.webp'), 0.386, 0.176, '#DCDBDE');
export const POSE_CELEBRATE: Art = pose(require('@/assets/render/player/figure_celebrate_light.webp'), 0.518, 0.227, '#DBDADD');
/** Defence: the standing block tackle. Physical: the sprint. */
export const POSE_TACKLE: Art = pose(require('@/assets/render/player/figure_tackle_light.webp'), 0.469, 0.208, '#E5E5E7');
export const POSE_SPRINT: Art = pose(require('@/assets/render/player/figure_sprint_light.webp'), 0.399, 0.2, '#DCDBDE');
/**
 * The turntable: 24 opaque frames of one full turn (960 x 1200), switched under the finger. Each is black to every
 * edge, and the ring of light he stands in, its reflection and his contact shadow are part of the render.
 */
export const FIGURE_TURN: Art[] = [
  { src: require('@/assets/render/player/figure_turn_00.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_01.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_02.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_03.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_04.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_05.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_06.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_07.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_08.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_09.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_10.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_11.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_12.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_13.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_14.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_15.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_16.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_17.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_18.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_19.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_20.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_21.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_22.webp'), tone: 'dark', ratio: 0.8 },
  { src: require('@/assets/render/player/figure_turn_23.webp'), tone: 'dark', ratio: 0.8 },
];
/**
 * What is where inside a turntable frame, as shares of the frame (the camera orbits, so it is the same in all 24):
 * top / bottom = the head, and where the floor reflection has died away; ring = the centre line of the tube of
 * light on the floor (cx, rx of the width; cy, ry of the height), measured from the pixels. The stage draws the
 * Score on that ring, so re-measure if the frames are ever re-framed.
 */
export const FIGURE_FRAME = { top: 0.085, bottom: 0.955, ring: { cx: 0.5, cy: 0.8038, rx: 0.3245, ry: 0.0453 } };

/* feet and boots --------------------------------------------------------------------------------------------- */
/**
 * The figure from the front with one leg lit (transparent, 1200 x 1500). Seen from the front, his right leg is on
 * the LEFT of the picture, so the app mirrors these pictures (FEET_MIRROR): the player then sees himself as in a
 * mirror, right on the right, matching the numbers beside it.
 */
export const FOOTMAP_RIGHT: Art = player(require('@/assets/render/player/footmap_right.webp'), 'alpha', 0.8);
export const FOOTMAP_LEFT: Art = player(require('@/assets/render/player/footmap_left.webp'), 'alpha', 0.8);
export const FEET_MIRROR = true;
/**
 * K1: the two boots from above, toes toward the viewer, no ball, rendered twice from one camera (graphite, and
 * fully lit lime), transparent, 1400 x 1000. The lit render is laid over the base and clipped from the toe upward
 * to each foot's share, so the boots themselves are the gauges.
 * sole / top = where the boots begin and end, as shares of the picture height (measured from the pixels).
 * leftX / rightX = the middle of each boot across the picture (the numbers are set under them).
 * mirror: this pair is already a mirror view (the boot in the RIGHT half is his right foot), so it is NOT flipped.
 * null = the fallback: the chalk pair on a light card with a capsule under each boot.
 */
export const FEET_PAIR: { base: Art; lit: Art; sole: number; top: number; leftX: number; rightX: number; mirror: boolean } | null = {
  base: player(require('@/assets/render/player/feet_pair_base.webp'), 'alpha', 1.4),
  lit: player(require('@/assets/render/player/feet_pair_lit.webp'), 'alpha', 1.4),
  sole: 0.889,
  top: 0.109,
  leftX: 0.2045,
  rightX: 0.795,
  mirror: false,
};
/** fallback for K1: the white pair, light studio. x = where each boot stands across the picture, y = their band's middle */
export const BOOTS_CHALK = { art: player(require('@/assets/render/player/boots_pair_chalk.webp'), 'light'), leftX: 0.26, rightX: 0.68, midY: 0.52 };
/** one white boot in profile, light studio: the feet preview on the Me tab */
export const BOOT_SIDE: Art = player(require('@/assets/render/player/boot_side_chalk.webp'), 'light');
/** one boot, 24 transparent frames of a full turn (640 x 640) */
export const BOOT_TURN: Art[] = [
  { src: require('@/assets/render/player/boot_turn_00.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_01.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_02.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_03.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_04.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_05.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_06.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_07.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_08.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_09.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_10.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_11.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_12.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_13.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_14.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_15.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_16.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_17.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_18.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_19.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_20.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_21.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_22.webp'), tone: 'alpha', ratio: 1 },
  { src: require('@/assets/render/player/boot_turn_23.webp'), tone: 'alpha', ratio: 1 },
];

/* objects: <name>_alpha.webp is the object alone (transparent), <name>.webp sits on the light studio -------- */
export const TROPHY: Art = { src: require('@/assets/render/objects/trophy_alpha.webp'), tone: 'alpha', ratio: 1 };
export const MEDAL: Art | null = { src: require('@/assets/render/objects/medal_alpha.webp'), tone: 'alpha', ratio: 1 };
export const PADLOCK: Art = { src: require('@/assets/render/objects/padlock_alpha.webp'), tone: 'alpha', ratio: 1 };
export const BELL: Art = { src: require('@/assets/render/objects/bell_alpha.webp'), tone: 'alpha', ratio: 1 };
export const SHIELD: Art = { src: require('@/assets/render/objects/shield_alpha.webp'), tone: 'alpha', ratio: 1 };
/** the progress stamps on Levels (moved from Home, docs/UX_SIMPLIFY.md H8 / LV5) */
export const STAMP_VIDEOS: Art = { src: require('@/assets/render/objects/phone_tripod_alpha.webp'), tone: 'alpha', ratio: 1 };
export const STAMP_APPS: Art = { src: require('@/assets/render/objects/envelope_alpha.webp'), tone: 'alpha', ratio: 1 };
export const STAMP_SKILLS: Art = { src: require('@/assets/render/objects/stopwatch_alpha.webp'), tone: 'alpha', ratio: 1 };
/** light studio, for the checkout Stage (drawn inset by Stage's heroObject) */
export const PADLOCK_LIGHT: Art = { src: require('@/assets/render/objects/padlock.webp'), tone: 'light', ratio: 1 };
export const MEDAL_LIGHT: Art = { src: require('@/assets/render/objects/medal.webp'), tone: 'light', ratio: 1 };
/**
 * The same padlock, open: the one object of the paid flow, closed until he pays. Registered pixel for pixel to
 * the closed one, so the pair cross-fades and only the shackle moves.
 */
export const PADLOCK_OPEN_LIGHT: Art | null = { src: require('@/assets/render/objects/padlock_open.webp'), tone: 'light', ratio: 1 };
export const PADLOCK_OPEN: Art | null = { src: require('@/assets/render/objects/padlock_open_alpha.webp'), tone: 'alpha', ratio: 1 };
/**
 * C2: the blank collectible card as an object (transparent, standing at a slight angle, lime edge light).
 * inset = where its quiet inner panel sits in the picture (shares of the picture); the live data is set on it.
 * null = the card body is drawn by the app.
 */
export const CARD_BLANK: { art: Art; inset: { x: number; y: number; w: number; h: number } } | null = {
  art: { src: require('@/assets/render/objects/player_card_blank_alpha.webp'), tone: 'alpha', ratio: 1 },
  inset: { x: 0.286, y: 0.112, w: 0.405, h: 0.7 },
};

/* video posters (real frames of the bundled demo clips) ------------------------------------------------------ */
const POSTERS: Record<string, number> = {
  match_sideline: require('@/assets/videos/match_sideline.jpg'),
  feet_dribble: require('@/assets/videos/feet_dribble.jpg'),
  stadium_night: require('@/assets/videos/stadium_night.jpg'),
  training_drill: require('@/assets/videos/training_drill.jpg'),
};
export const posterOf = (video: string): number | { uri: string } => POSTERS[video] ?? { uri: video };
