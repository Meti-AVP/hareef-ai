import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** Longest side handed to the engine: enough detail for a 1200 px card frame, light on the bridge (~0.6-1 MB). */
const MAX_SIDE = 1800;

export type PickResult = { ok: true; dataUrl: string } | { ok: false; reason: 'cancelled' | 'permission' | 'unavailable' };

/** Best-effort delete of a temporary copy inside the app's cache (the picker and the manipulator both make one). */
function discard(uri?: string) {
  if (!uri || Platform.OS === 'web' || !uri.startsWith(Paths.cache.uri)) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

/**
 * One photo from the camera (front camera) or the library, as a JPEG data URL at most 1800 px on its longest side.
 * The photo is not kept: the temporary copies are deleted here, and the data URL lives only in memory until the
 * engine has cut him out.
 */
export async function pickPhoto(from: 'camera' | 'library'): Promise<PickResult> {
  try {
    if (from === 'camera' && Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return { ok: false, reason: 'permission' };
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false, allowsEditing: false, cameraType: ImagePicker.CameraType.front };
    const r = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.canceled ? undefined : r.assets?.[0];
    if (!a) return { ok: false, reason: 'cancelled' };
    let ctx = ImageManipulator.manipulate(a.uri);
    const big = Math.max(a.width || 0, a.height || 0);
    if (big > MAX_SIDE) ctx = a.width >= a.height ? ctx.resize({ width: MAX_SIDE }) : ctx.resize({ height: MAX_SIDE });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ base64: true, compress: 0.92, format: SaveFormat.JPEG });
    discard(out.uri);
    discard(a.uri);
    if (!out.base64) return { ok: false, reason: 'unavailable' };
    return { ok: true, dataUrl: `data:image/jpeg;base64,${out.base64}` };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
