/**
 * Every Blender render the match-video screens use, behind one name each (see assets/render/<area>/manifest.json).
 * Light-studio renders are Stage heroes; the dark and transparent ones sit on black.
 */
export const RENDER = {
  /** upload · choose the video: the phone on its tripod, screen towards the player (the flow's glass label lands on it) */
  phoneFront: require('@/assets/render/objects/phone_tripod_front.webp'),
  /** tagging · nothing to tag yet: the same tripod from behind, cameras out */
  phoneTripod: require('@/assets/render/objects/phone_tripod.webp'),
  /** upload · kind of footage, one object per choice */
  kindMatch: require('@/assets/render/objects/corner_flag.webp'),
  kindFive: require('@/assets/render/objects/mini_goal.webp'),
  kindTraining: require('@/assets/render/objects/stopwatch.webp'),
  kindSkills: require('@/assets/render/objects/cones.webp'),
  /** the same four objects alone (transparent), small, on the kind tiles */
  kindMatchMini: require('@/assets/render/objects/corner_flag_alpha.webp'),
  kindFiveMini: require('@/assets/render/objects/mini_goal_alpha.webp'),
  kindTrainingMini: require('@/assets/render/objects/stopwatch_alpha.webp'),
  kindSkillsMini: require('@/assets/render/objects/cones_alpha.webp'),
  /** upload · what the analyst should watch: his board */
  focus: require('@/assets/render/objects/tactics_board.webp'),
  /** upload · gates: finish the profile (locked), guardian approval (protected) */
  gateProfile: require('@/assets/render/objects/padlock.webp'),
  gateGuardian: require('@/assets/render/objects/shield.webp'),
  /** reveal · night stadium composed with a quiet dark band in the middle for the number (portrait) */
  stadium: require('@/assets/render/stadium/pitch_low_number.webp'),
  /** reveal · the athlete on the card: graphite figure, lime rim light, transparent background */
  athlete: require('@/assets/render/player/figure_stand_dark.webp'),
  /** brand · the mark in three-quarter view on black (the back of the card) */
  markHero: require('@/assets/render/brand/mark_hero.webp'),
} as const;
