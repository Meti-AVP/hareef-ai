export type Lang = 'ar' | 'en';
/** Bilingual string. */
export type L10n = { ar: string; en: string };

export type SkillGroup = 'offense' | 'defense' | 'physical' | 'mental' | 'goalkeeper';
export type SkillId =
  | 'dribbling' | 'finishing' | 'ball_control' | 'ground_pass' | 'long_pass' | 'ball_carrying' | 'one_v_one' | 'change_pace'
  | 'tackle' | 'interception' | 'duel' | 'pressing' | 'cover' | 'aerial'
  | 'speed' | 'strength' | 'endurance' | 'agility'
  | 'game_reading' | 'commitment' | 'off_ball'
  | 'gk_saves' | 'gk_clearance' | 'gk_distribution';

export interface Skill {
  id: SkillId;
  group: SkillGroup;
  name: L10n;
  /** SF Symbol for the skill. */
  icon: string;
}

export type PositionId = 'GK' | 'RB' | 'RCB' | 'LCB' | 'LB' | 'DM' | 'RCM' | 'LCM' | 'RW' | 'LW' | 'ST';
export interface Position {
  id: PositionId;
  name: L10n;
  short: L10n;
  /** Normalized pitch coordinates, x: 0 (left touchline) → 1 (right), y: 0 (own goal) → 1 (opponent goal). */
  x: number;
  y: number;
  line: 'gk' | 'def' | 'mid' | 'att';
}

export type Foot = 'right' | 'left' | 'both';
export type Division = 'men' | 'women';
/** 1 Beginner · 2 Player · 3 Promise · 4 Talent · 5 Pro */
export type Level = 1 | 2 | 3 | 4 | 5;

export interface Governorate {
  id: string;
  name: L10n;
  region: 'greater_cairo' | 'delta' | 'canal' | 'alexandria' | 'upper' | 'frontier';
}

export interface Club {
  id: string;
  name: L10n;
  city: L10n;
  governorateId: string;
  /** [primary, secondary] crest colors */
  colors: [string, string];
  initials: string;
  verified: boolean;
  kind: 'club' | 'academy';
  league: L10n;
  founded?: number;
  about: L10n;
  offers: L10n[];
  lookingFor: L10n[];
  referredCount: number;
}

export interface Opportunity {
  id: string;
  clubId: string;
  title: L10n;
  /** inclusive birth-year range, e.g. [2009, 2010] */
  birthYears: [number, number];
  positions: PositionId[];
  division: Division;
  /** governorate ids eligible, or 'all' */
  governorates: string[] | 'all';
  /** ISO date */
  deadline: string;
  trialDate: string;
  trialVenue: L10n;
  /** EGP. 0 = free */
  cost: number;
  plusOnly: boolean;
  applicants: number;
  spots: number;
  description: L10n;
  requirements: L10n[];
}

export type ApplicationStatus = 'applied' | 'review' | 'shortlisted' | 'referred' | 'invited' | 'signed' | 'not_selected';
export interface ApplicationEvent {
  status: ApplicationStatus;
  at: string;
  note?: L10n;
}
export interface Application {
  id: string;
  opportunityId: string;
  createdAt: string;
  status: ApplicationStatus;
  timeline: ApplicationEvent[];
  /** your percentile among rated applicants (0-100, higher is better) */
  percentile?: number;
  mainGap?: SkillId;
  trial?: { date: string; venue: L10n };
}

export interface SkillRating {
  skillId: SkillId;
  /** 1.0 – 5.0 */
  value: number;
}

export interface FootStats {
  rightPct: number;
  leftPct: number;
  /** 1–5 stars */
  weakFoot: 1 | 2 | 3 | 4 | 5;
  touches: { right: number; left: number };
  passes: { right: number; left: number };
  shots: { right: number; left: number };
  /** per-foot quality 0-100 */
  quality: { right: number; left: number };
}

export type DemoVideoKey = 'match_sideline' | 'feet_dribble' | 'stadium_night' | 'training_drill';

export type PostStatus = 'uploading' | 'processing' | 'needs_tag' | 'tagging' | 'in_review' | 'rated' | 'dismissed';
export type DismissReason = 'not_identifiable' | 'low_quality' | 'not_enough_actions' | 'not_a_match';

/** One point of the AI track for the tagged player, normalized to the video frame (0..1). */
export interface TrackPoint {
  t: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PostRating {
  overall: number; // 1-5
  skills: SkillRating[];
  analyst: L10n;
  note: L10n;
  ratedAt: string;
}

export interface Post {
  id: string;
  /** bundled demo clip key or a local file uri */
  video: DemoVideoKey | string;
  createdAt: string;
  kind: 'match' | 'training';
  skillsShown: SkillId[];
  caption: string;
  /** English caption for bundled demo posts (a real upload has one caption, in whatever language the player wrote) */
  captionEn?: string;
  status: PostStatus;
  tagged: boolean;
  markers?: { t: number; x: number; y: number }[];
  track?: TrackPoint[];
  rating?: PostRating;
  dismissReason?: DismissReason;
  challenge?: { reason: string; at: string; outcome?: 'revised' | 'upheld' };
  views: number;
  likes: number;
  sizeMb?: number;
}

export interface Player {
  id: string;
  name: L10n;
  birthYear: number;
  governorateId: string;
  positions: PositionId[];
  foot: Foot;
  division: Division;
  level: Level;
  score: number; // 0-100
  heightCm?: number;
  weightKg?: number;
  currentClub?: L10n;
  /** hue for generated avatar */
  hue: number;
  skills: SkillRating[];
  footStats: FootStats;
  percentile: number;
  story?: L10n;
  signedWith?: string; // club id
}

export interface Guardian {
  name: string;
  relation: 'father' | 'mother' | 'guardian';
  phone: string;
  status: 'none' | 'pending' | 'approved' | 'rejected';
  approvedAt?: string;
}

export interface AppNotification {
  id: string;
  kind: 'rating' | 'level' | 'opportunity' | 'application' | 'guardian' | 'tagging' | 'report' | 'system' | 'team';
  title: L10n;
  body: L10n;
  at: string;
  read: boolean;
  /** expo-router path to open */
  route?: string;
  /** SF symbol */
  icon: string;
}

export interface Tip {
  id: string;
  skillId: SkillId;
  title: L10n;
  coach: L10n;
  minutes: number;
  video: DemoVideoKey;
  plusOnly: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'team';
  text: string;
  at: string;
  feedback?: 'up' | 'down';
}
