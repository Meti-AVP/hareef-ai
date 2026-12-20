/** A club's stadium as a free-standing object (transparent background): Night and Pearl renders of the same shot. */
export interface StadiumArt {
  type: ArenaType;
  night: number;
  pearl: number;
  /** width / height of the picture */
  aspect: number;
  /** where the 3D emblem sits in the picture, normalised (x from the left, y from the top) */
  focus: [number, number];
  /** the ground footprint in the picture: centre x, centre y, radius x, radius y (normalised to width / height) */
  foot: [number, number, number, number];
  /** the opaque extent of the picture (crest, plinth and steps included): top and bottom, normalised to height */
  solid: [number, number];
}

/** One stadium type seen from inside, from one camera: dark, then light layers the app brings up. */
export interface ArenaArt {
  /** floodlights off (opaque) */
  dark: number;
  /** floodlight banks, each an exact crossfade layer over everything before it (RGBA) */
  floods: number[];
  /** the architectural LED light, white with alpha: tinted with the club colour (RGBA) */
  colour: number | null;
}

export type ArenaType = 'national' | 'led' | 'desert' | 'coastal' | 'classic' | 'ground';
