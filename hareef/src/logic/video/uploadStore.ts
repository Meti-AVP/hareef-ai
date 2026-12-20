import { create } from 'zustand';

/** Live upload / AI pipeline state: the upload flow, the video page and the reveal observe it. */
export type UploadPhase = 'idle' | 'compressing' | 'uploading' | 'processing' | 'ready' | 'error';

export type UploadSource = 'gallery' | 'camera' | 'youtube' | 'demo';

interface UploadState {
  phase: UploadPhase;
  /** overall 0..1 across compress → upload → process */
  progress: number;
  /** 0..1 inside the current phase */
  phaseProgress: number;
  postId?: string;
  paused: boolean;
  source?: UploadSource;
  kind?: 'match' | 'training';
  /** original / compressed size in MB */
  sizeMb?: number;
  compressedMb?: number;
  /** a freshly rated post whose cinematic reveal has not been opened yet */
  revealPostId?: string;
  /** the upload flow is on screen and narrates progress itself, so the pipeline stays quiet (no toast) */
  watching: boolean;
  set: (p: Partial<Omit<UploadState, 'set' | 'reset'>>) => void;
  reset: () => void;
}

export const useUpload = create<UploadState>((set) => ({
  phase: 'idle',
  progress: 0,
  phaseProgress: 0,
  paused: false,
  watching: false,
  set: (p) => set(p),
  reset: () =>
    set({ phase: 'idle', progress: 0, phaseProgress: 0, postId: undefined, paused: false, source: undefined, kind: undefined, sizeMb: undefined, compressedMb: undefined }),
}));

export const isBusy = (phase: UploadPhase) => phase === 'compressing' || phase === 'uploading' || phase === 'processing';
