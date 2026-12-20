/**
 * Area string modules. Each feature agent owns exactly one file here:
 * arrival.ts (A) · opps.ts (B) · video.ts (C) · me.ts (D)
 * Each exports `{ ar: Record<string,string>, en: Record<string,string> }` with keys prefixed by its namespace.
 */
import { arrival } from './arrival';
import { me } from './me';
import { opps } from './opps';
import { video } from './video';

export const strings = {
  ar: { ...arrival.ar, ...opps.ar, ...video.ar, ...me.ar },
  en: { ...arrival.en, ...opps.en, ...video.en, ...me.en },
};
