/**
 * Frame capture for on-device AI (docs/AI_MODELS_RESEARCH.md §2.5):
 *  1. expo-video `player.generateThumbnailsAsync([t], { maxWidth: 640 })` (AVAssetImageGenerator, zero tolerance =
 *     frame-accurate) → expo-image-manipulator → 640-px JPEG base64 (≈ 20–40 KB over the bridge).
 *  2. Fallback: expo-video-thumbnails (deprecated in SDK 59) on the file URI, downscaled with the manipulator.
 * Everything is awaited sequentially by the caller, so the JS thread never blocks on a batch.
 */
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { VideoPlayer } from 'expo-video';
import * as VideoThumbnails from 'expo-video-thumbnails';

import { isDemoVideo, VIDEOS } from '@/data/media';

const resolved = new Map<string, string>();
const MAX_W = 640;

/** A file/http URI for a post video (bundled demo clips are materialised via expo-asset). */
export async function resolveVideoUri(video: string): Promise<string> {
  const hit = resolved.get(video);
  if (hit) return hit;
  let uri = video;
  if (isDemoVideo(video)) {
    const asset = Asset.fromModule(VIDEOS[video]);
    await asset.downloadAsync();
    uri = asset.localUri ?? asset.uri;
  }
  resolved.set(video, uri);
  return uri;
}

export interface FrameB64 {
  /** JPEG, base64 without the data: prefix */
  base64: string;
  width: number;
  height: number;
}

type Releasable = { release?: () => void } | null | undefined;
const release = (...objs: Releasable[]) =>
  objs.forEach((o) => {
    try {
      o?.release?.();
    } catch {
      // already released
    }
  });

/** Best-effort cleanup of a file written by a capture step. */
export function discardFrame(uri?: string) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

async function viaPlayer(player: VideoPlayer, t: number): Promise<FrameB64> {
  const thumbs = await player.generateThumbnailsAsync([Math.max(0, t)], { maxWidth: MAX_W });
  const thumb = thumbs[0];
  if (!thumb) throw new Error('no thumbnail');
  const ctx = ImageManipulator.manipulate(thumb);
  const img = await ctx.renderAsync();
  const r = await img.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  release(thumb, ctx, img);
  discardFrame(r.uri);
  if (!r.base64) throw new Error('no base64');
  return { base64: r.base64, width: r.width, height: r.height };
}

async function viaFile(videoUri: string, t: number): Promise<FrameB64> {
  const shot = await VideoThumbnails.getThumbnailAsync(videoUri, { time: Math.max(0, Math.round(t * 1000)), quality: 0.8 });
  try {
    let ctx = ImageManipulator.manipulate(shot.uri);
    if (shot.width > MAX_W) ctx = ctx.resize({ width: MAX_W });
    const img = await ctx.renderAsync();
    const r = await img.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    release(ctx, img);
    discardFrame(r.uri);
    if (r.base64) return { base64: r.base64, width: r.width, height: r.height };
  } catch {
    // manipulator unavailable → send the original JPEG
  }
  const base64 = await new File(shot.uri).base64();
  discardFrame(shot.uri);
  return { base64, width: shot.width, height: shot.height };
}

/** The frame at `t` seconds as a ≤ 640-px JPEG (base64). Uses the live player when given, else the file. */
export async function captureFrameB64(args: { player?: VideoPlayer | null; videoUri?: string | null; t: number }): Promise<FrameB64> {
  if (args.player) {
    try {
      return await viaPlayer(args.player, args.t);
    } catch {
      // fall back to the file path
    }
  }
  if (!args.videoUri) throw new Error('no video source for frame capture');
  return viaFile(args.videoUri, args.t);
}

/** A poster frame written to the cache (for user videos picked from the library). */
export async function capturePosterUri(videoUri: string, t: number): Promise<{ uri: string; width: number; height: number }> {
  const r = await VideoThumbnails.getThumbnailAsync(videoUri, { time: Math.max(0, Math.round(t * 1000)), quality: 0.7 });
  return { uri: r.uri, width: r.width, height: r.height };
}
