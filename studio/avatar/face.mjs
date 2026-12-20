// Face identity scoring, fully local: YuNet (detector, MIT) + SFace (recognizer, Apache-2.0) from the OpenCV model
// zoo, run with onnxruntime-node. Nothing leaves this machine.
//
//   node face.mjs embed <image>               -> prints the 128-d embedding summary and the aligned crop path
//   node face.mjs compare <imageA> <imageB>   -> cosine similarity of the largest face in each image
//
// Reference points (OpenCV FaceRecognizerSF docs): cosine >= 0.363 is the documented "same person" threshold for SFace.
// The real threshold for our test is calibrated from our own same-person / different-person pairs (see trial.mjs).
import fs from 'node:fs';
import path from 'node:path';
import ort from 'onnxruntime-node';
import sharp from 'sharp';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const OPTS = { logSeverityLevel: 3 };
let det, rec;
async function models() {
  det ??= await ort.InferenceSession.create(path.join(HERE, 'models/yunet.onnx'), OPTS);
  rec ??= await ort.InferenceSession.create(path.join(HERE, 'models/sface.onnx'), OPTS);
}

const SIZE = 640;
/** Load any image, letterbox it into 640x640, return raw RGB and the scale back to the original. */
async function letterbox(file) {
  const meta = await sharp(file).metadata();
  const scale = Math.min(SIZE / meta.width, SIZE / meta.height);
  const w = Math.round(meta.width * scale), h = Math.round(meta.height * scale);
  const { data } = await sharp(file).rotate().removeAlpha().resize(w, h).extend({ right: SIZE - w, bottom: SIZE - h, background: { r: 0, g: 0, b: 0 } }).raw().toBuffer({ resolveWithObject: true });
  return { data, scale, width: meta.width, height: meta.height };
}

/** YuNet 2023mar decoding (as in OpenCV's FaceDetectorYN): anchor-free, strides 8/16/32. */
export async function detect(file, { minScore = 0.6 } = {}) {
  await models();
  const { data, scale } = await letterbox(file);
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    // BGR, 0..255, NCHW
    input[i] = data[i * 3 + 2];
    input[SIZE * SIZE + i] = data[i * 3 + 1];
    input[2 * SIZE * SIZE + i] = data[i * 3];
  }
  const out = await det.run({ input: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) });
  const faces = [];
  for (const s of [8, 16, 32]) {
    const cls = out[`cls_${s}`].data, obj = out[`obj_${s}`].data, bbox = out[`bbox_${s}`].data, kps = out[`kps_${s}`].data;
    const cols = SIZE / s, rows = SIZE / s;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const score = Math.sqrt(Math.min(1, Math.max(0, cls[i])) * Math.min(1, Math.max(0, obj[i])));
        if (score < minScore) continue;
        const cx = (c + bbox[i * 4]) * s, cy = (r + bbox[i * 4 + 1]) * s;
        const w = Math.exp(bbox[i * 4 + 2]) * s, h = Math.exp(bbox[i * 4 + 3]) * s;
        const pts = [];
        for (let k = 0; k < 5; k++) pts.push([((c + kps[i * 10 + 2 * k]) * s) / scale, ((r + kps[i * 10 + 2 * k + 1]) * s) / scale]);
        faces.push({ score, box: [(cx - w / 2) / scale, (cy - h / 2) / scale, w / scale, h / scale], pts });
      }
    }
  }
  // non-maximum suppression
  faces.sort((a, b) => b.score - a.score);
  const keep = [];
  const iou = (a, b) => {
    const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
    const x2 = Math.min(a[0] + a[2], b[0] + b[2]), y2 = Math.min(a[1] + a[3], b[1] + b[3]);
    const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    return inter / (a[2] * a[3] + b[2] * b[3] - inter);
  };
  for (const f of faces) if (!keep.some((k) => iou(k.box, f.box) > 0.3)) keep.push(f);
  return keep;
}

// ArcFace / SFace 112x112 alignment template (image-left eye, image-right eye, nose, mouth left, mouth right)
const TEMPLATE = [
  [38.2946, 51.6963],
  [73.5318, 51.5014],
  [56.0252, 71.7366],
  [41.5493, 92.3655],
  [70.7299, 92.2041],
];

/** Least-squares similarity transform (Umeyama, no reflection) mapping src points onto dst points. */
function similarity(src, dst) {
  const n = src.length;
  const ms = [0, 0], md = [0, 0];
  for (let i = 0; i < n; i++) { ms[0] += src[i][0] / n; ms[1] += src[i][1] / n; md[0] += dst[i][0] / n; md[1] += dst[i][1] / n; }
  let sxx = 0, sxy = 0, syx = 0, syy = 0, vs = 0;
  for (let i = 0; i < n; i++) {
    const sx = src[i][0] - ms[0], sy = src[i][1] - ms[1], dx = dst[i][0] - md[0], dy = dst[i][1] - md[1];
    sxx += dx * sx; sxy += dx * sy; syx += dy * sx; syy += dy * sy; vs += sx * sx + sy * sy;
  }
  // rotation angle and scale for a 2D similarity
  const a = sxx + syy, b = syx - sxy;
  const norm = Math.hypot(a, b);
  const cos = a / norm, sin = b / norm, scale = norm / vs;
  const m00 = scale * cos, m01 = -scale * sin, m10 = scale * sin, m11 = scale * cos;
  const tx = md[0] - (m00 * ms[0] + m01 * ms[1]), ty = md[1] - (m10 * ms[0] + m11 * ms[1]);
  return [m00, m01, tx, m10, m11, ty];
}

/** Warp the face into the 112x112 template with bilinear sampling. Returns RGB Uint8 data. */
async function alignCrop(file, pts) {
  const { data, info } = await sharp(file).rotate().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [m00, m01, tx, m10, m11, ty] = similarity(pts, TEMPLATE);
  const det2 = m00 * m11 - m01 * m10;
  // inverse transform: template -> image
  const i00 = m11 / det2, i01 = -m01 / det2, i10 = -m10 / det2, i11 = m00 / det2;
  const out = new Uint8Array(112 * 112 * 3);
  for (let y = 0; y < 112; y++) {
    for (let x = 0; x < 112; x++) {
      const u = x - tx, v = y - ty;
      const sx = i00 * u + i01 * v, sy = i10 * u + i11 * v;
      const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
      for (let ch = 0; ch < 3; ch++) {
        const px = (xx, yy) => (xx < 0 || yy < 0 || xx >= info.width || yy >= info.height ? 0 : data[(yy * info.width + xx) * 3 + ch]);
        const val = px(x0, y0) * (1 - fx) * (1 - fy) + px(x0 + 1, y0) * fx * (1 - fy) + px(x0, y0 + 1) * (1 - fx) * fy + px(x0 + 1, y0 + 1) * fx * fy;
        out[(y * 112 + x) * 3 + ch] = Math.round(val);
      }
    }
  }
  return out;
}

/** Embedding of the largest face in an image (null if no face). Saves the aligned crop next to `saveCrop` if given. */
export async function embed(file, { saveCrop } = {}) {
  const faces = await detect(file);
  if (!faces.length) return null;
  // the clearest face wins; among clear faces, the largest (a painting or a crowd in the background must not)
  const best = Math.max(...faces.map((f) => f.score));
  const face = faces.filter((f) => f.score >= Math.min(0.85, best - 0.05)).sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3])[0];
  const crop = await alignCrop(file, face.pts);
  if (saveCrop) await sharp(Buffer.from(crop), { raw: { width: 112, height: 112, channels: 3 } }).png().toFile(saveCrop);
  const input = new Float32Array(3 * 112 * 112);
  for (let i = 0; i < 112 * 112; i++) {
    // RGB, 0..255, NCHW (OpenCV swaps BGR->RGB before SFace)
    input[i] = crop[i * 3];
    input[112 * 112 + i] = crop[i * 3 + 1];
    input[2 * 112 * 112 + i] = crop[i * 3 + 2];
  }
  await models();
  const out = await rec.run({ data: new ort.Tensor('float32', input, [1, 3, 112, 112]) });
  const v = Array.from(out.fc1.data);
  const n = Math.hypot(...v);
  return { vector: v.map((x) => x / n), score: face.score, box: face.box, faces: faces.length };
}

export const cosine = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

if (process.argv[1] && process.argv[1].endsWith('face.mjs')) {
  const [, , cmd, a, b] = process.argv;
  if (cmd === 'embed') {
    const e = await embed(a, { saveCrop: a.replace(/\.\w+$/, '') + '_aligned.png' });
    console.log(e ? `face found (score ${e.score.toFixed(2)}, ${e.faces} face(s)), box ${e.box.map((x) => Math.round(x)).join(',')}` : 'no face found');
  } else if (cmd === 'compare') {
    const [ea, eb] = [await embed(a), await embed(b)];
    if (!ea || !eb) console.log('no face in', !ea ? a : b);
    else console.log(`cosine ${cosine(ea.vector, eb.vector).toFixed(3)} (SFace documented same-person threshold: 0.363)`);
  } else console.log('usage: node face.mjs embed <img> | compare <a> <b>');
}
