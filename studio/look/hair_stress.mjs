// Hair colour under the conditions of real phone photos, offline (node): the four public-domain validation cut-outs
// with their light changed the way a phone changes it, and the colour hair_core.js picks for each.
//   node hair_stress.mjs [--json]      (needs out/hair/<id>.json from hair_masks.mjs)
// Variants (all in linear RGB, then back to 8-bit as a phone JPEG would hold them):
//   exposure x0.5 / x2 (darker and brighter shots; 8-bit clipping included)
//   warm (indoor bulb: R x1.25, B x0.7) / cool (shade, screen light: R x0.8, B x1.25)
//   no white reference (gains 1: no eye white or teeth found)
//   rim light: the top third of the hair x3 (a window or lamp behind him)
//   scalp: 35% of the hair pixels replaced by his forehead skin (a buzz cut or thin hair shows the scalp)
//   small mask: the hair mask eroded until few pixels are left (a cap, a tight crop, a buzz cut)
// Plus a prototype of a fallback: the colour of his eyebrows (MediaPipe's brow landmarks, the darker pixels).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const load = (f) => { const m = { exports: {} }; new Function('module', 'Buffer', fs.readFileSync(path.join(HERE, f), 'utf8'))(m, Buffer); return m.exports; };
const Tone = load('tone_core.js');
const Hair = load('hair_core.js');
const KEYS = Hair.COLORS.map((c) => c.key);

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const enc = (v) => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };
function linLab(R, G, B) {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047, y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B, z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
function decodeMask(m) { return Buffer.from(m.mask, 'base64'); }
function maskAt(M, n, box, w, h, x, y) {
  const u = Math.floor(((x - box[0] * w) / (box[2] * w)) * n), v = Math.floor(((y - box[1] * h) / (box[2] * w)) * n);
  return u < 0 || v < 0 || u >= n || v >= n ? 0 : M[v * n + u];
}
function erode(mask, k) {
  const n = mask.n, M = decodeMask(mask), O = Buffer.from(M);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let lo = 255;
    for (let dj = -k; dj <= k; dj++) for (let di = -k; di <= k; di++) { const a = i + di, b = j + dj; lo = Math.min(lo, a < 0 || b < 0 || a >= n || b >= n ? 0 : M[b * n + a]); }
    O[j * n + i] = lo;
  }
  return { ...mask, mask: O.toString('base64') };
}
function transform(px, fn) {
  const o = Buffer.from(px);
  for (let i = 0; i < o.length; i += 4) {
    const r = fn(lin(o[i]), lin(o[i + 1]), lin(o[i + 2]), i / 4);
    if (r) { o[i] = enc(r[0]); o[i + 1] = enc(r[1]); o[i + 2] = enc(r[2]); }
  }
  return o;
}
/** prototype: his eyebrows' colour (the darker half of the pixels inside each brow's landmark polygon), white-balanced */
const BROW_L = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], BROW_R = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; } return c; }
function browLab(px, w, h, pts, gains) {
  const labs = [];
  for (const B of [BROW_L, BROW_R]) {
    const P = B.map((k) => [pts[2 * k] * w, pts[2 * k + 1] * h]);
    const x0 = Math.floor(Math.min(...P.map((p) => p[0]))), x1 = Math.ceil(Math.max(...P.map((p) => p[0]))), y0 = Math.floor(Math.min(...P.map((p) => p[1]))), y1 = Math.ceil(Math.max(...P.map((p) => p[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!inPoly(x + 0.5, y + 0.5, P)) continue;
      const o = (y * w + x) * 4;
      labs.push(linLab(lin(px[o]) * gains[0], lin(px[o + 1]) * gains[1], lin(px[o + 2]) * gains[2]));
    }
  }
  if (labs.length < 30) return null;
  labs.sort((a, b) => a[0] - b[0]);
  const band = labs.slice(Math.floor(labs.length * 0.1), Math.ceil(labs.length * 0.4)); // the darker part: hairs, not skin
  const med = (c) => { const s = band.map((l) => l[c]).sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  return [med(0), med(1), med(2)].map((v) => Math.round(v * 10) / 10);
}

const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
/** the hair pixels as hair_core gathers them (alpha, mask >= 0.75, outside the face oval, above the eyes), Lab after gains */
function hairLabs(px, w, h, pts, mask, gains) {
  const M = decodeMask(mask), n = mask.n, box = mask.box, oval = OVAL.map((k) => [pts[2 * k] * w, pts[2 * k + 1] * h]);
  const eyeY = ((pts[2 * 33 + 1] + pts[2 * 263 + 1]) / 2) * h, labs = [];
  const bx = box[0] * w, by = box[1] * h, bs = box[2] * w, st = Math.max(1, Math.round(bs / 320));
  for (let y = Math.max(0, Math.floor(by)); y <= Math.min(h - 1, eyeY); y += st) for (let x = Math.max(0, Math.floor(bx)); x <= Math.min(w - 1, bx + bs); x += st) {
    const o = (y * w + x) * 4;
    if (px[o + 3] < 240 || maskAt(M, n, box, w, h, x, y) < 191 || inPoly(x + 0.5, y + 0.5, oval)) continue;
    labs.push(linLab(lin(px[o]) * gains[0], lin(px[o + 1]) * gains[1], lin(px[o + 2]) * gains[2]));
  }
  labs.sort((a, b) => a[0] - b[0]);
  const bandMed = (lo, hi) => { const b = labs.slice(Math.floor(labs.length * lo), Math.ceil(labs.length * hi)); return [0, 1, 2].map((c) => { const v = b.map((l) => l[c]).sort((p, q) => p - q); return Math.round(v[Math.floor(v.length / 2)] * 10) / 10; }); };
  return labs.length < 60 ? null : { n: labs.length, mid: bandMed(0.25, 0.75), dark: bandMed(0.1, 0.4) };
}
/** the proposed rule (prototype): grey only when his hair is about as light as his skin (hair L >= skin L - 12: the
 *  same photo, the same light, so exposure and a missing white reference cancel); a warm pick whose darker half is
 *  neutral is read from the darker half (scalp or sheen lifted the middle); too few hair pixels: his eyebrows (never
 *  grey from brows), else black */
function proposal(hl, skinL, brow) {
  if (!hl) {
    if (!brow) return { key: 'black', why: 'no hair pixels, no brows: default' };
    const b = Hair.nearestColor(brow);
    return { key: KEYS[b.color] === 'grey' ? 'black' : KEYS[b.color], why: 'too little hair: from his eyebrows' };
  }
  let lab = hl.mid, c = Hair.nearestColor(lab), why = 'as now';
  const satD = Math.hypot(hl.dark[1], hl.dark[2]) / Math.max(1, hl.dark[0]);
  if (c.family === 'warm' && satD < 0.27) { lab = hl.dark; c = Hair.nearestColor(lab); why = 'warm middle, neutral darker half'; }
  if (KEYS[c.color] === 'grey' && skinL != null && lab[0] - skinL < -12) return { key: 'black', why: 'neutral, well below his skin L' };
  return { key: KEYS[c.color], why };
}
const out = {};
for (const id of ['a1', 'a2', 'b1', 'b2']) {
  const f = JSON.parse(fs.readFileSync(path.join(HERE, 'out/hair', id + '.json'), 'utf8'));
  const { data, info } = await sharp(`d:/fotmob/studio/photo/out/cut_${id}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, pts = f.points;
  const M = decodeMask(f.hair), n = f.hair.n, box = f.hair.box;
  const isHair = (k) => maskAt(M, n, box, w, h, k % w, Math.floor(k / w)) >= 191;
  // forehead skin colour (linear) for the scalp variant: the mean over a patch between the brows and landmark 10
  const fx = pts[2 * 151] * w, fy = pts[2 * 151 + 1] * h;
  let sk = [0, 0, 0], sn = 0;
  for (let y = Math.round(fy - 6); y <= fy + 6; y++) for (let x = Math.round(fx - 10); x <= fx + 10; x++) { const o = (y * w + x) * 4; sk[0] += lin(data[o]); sk[1] += lin(data[o + 1]); sk[2] += lin(data[o + 2]); sn++; }
  sk = sk.map((v) => v / sn);
  // the hair's vertical span, for the rim light (top third)
  let hy0 = h, hy1 = 0;
  for (let k = 0; k < w * h; k += 7) if (isHair(k)) { const y = Math.floor(k / w); hy0 = Math.min(hy0, y); hy1 = Math.max(hy1, y); }
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const variants = {
    base: { px: data },
    'exposure x0.5': { px: transform(data, (r, g, b) => [r * 0.5, g * 0.5, b * 0.5]) },
    'exposure x2': { px: transform(data, (r, g, b) => [r * 2, g * 2, b * 2]) },
    warm: { px: transform(data, (r, g, b) => [r * 1.25, g, b * 0.7]) },
    cool: { px: transform(data, (r, g, b) => [r * 0.8, g, b * 1.25]) },
    'no white ref': { px: data, gains: [1, 1, 1] },
    'rim light': { px: transform(data, (r, g, b, k) => (isHair(k) && Math.floor(k / w) < hy0 + (hy1 - hy0) / 3 ? [r * 3, g * 3, b * 3] : null)) },
    'scalp 35%': { px: transform(data, (r, g, b, k) => (isHair(k) && rnd() < 0.35 ? sk : null)) },
    'mask eroded 3': { px: data, mask: erode(f.hair, 3) },
    'mask eroded 6': { px: data, mask: erode(f.hair, 6) },
  };
  out[id] = {};
  for (const [name, v] of Object.entries(variants)) {
    if (process.argv.includes('--thumbs')) {
      // the head as the variant shows it (the hair mask's square), for hair_stress_sheet.mjs
      fs.mkdirSync(path.join(HERE, 'out/hair/stress'), { recursive: true });
      const bx = Math.max(0, Math.round(box[0] * w)), by = Math.max(0, Math.round(box[1] * h)), bs = Math.round(box[2] * w);
      await sharp(v.px, { raw: { width: w, height: h, channels: 4 } }).extract({ left: bx, top: by, width: Math.min(bs, w - bx), height: Math.min(bs, h - by) })
        .flatten({ background: '#808080' }).resize(150, 150, { fit: 'cover', position: 'top' }).png().toFile(path.join(HERE, 'out/hair/stress', `${id}_${name.replace(/[^\w]+/g, '_')}.png`));
    }
    const tone = Tone.measure(v.px, w, h, pts);
    const gains = v.gains || (tone ? tone.gains : null);
    const r = Hair.measure(v.px, w, h, pts, v.mask || f.hair, gains);
    const brow = browLab(v.px, w, h, pts, gains || [1, 1, 1]);
    const hl = hairLabs(v.px, w, h, pts, v.mask || f.hair, gains || [1, 1, 1]);
    const skinL = tone ? tone.norm[0] : null;
    const bc = brow ? Hair.nearestColor(brow) : null;
    out[id][name] = { color: r.color != null ? KEYS[r.color] : 'null -> black (default)', lab: r.lab, margin: r.colorMargin, n: r.n, gains, wb: tone && tone.refFrom, brow, browColor: bc ? KEYS[bc.color] : null, dark: hl && hl.dark, skinL };
    const pr = proposal(hl, skinL, brow);
    out[id][name].proposed = pr.key; out[id][name].proposedWhy = pr.why;
    console.log(id.padEnd(3), name.padEnd(14), 'now', String(out[id][name].color).slice(0, 11).padEnd(12), 'proposed', pr.key.padEnd(12), pr.why.padEnd(34), 'hair L', r.lab ? r.lab[0] : '-', 'skin L', skinL, 'n', r.n, 'wb', (tone && tone.refFrom) || '-', '| brows', JSON.stringify(brow), bc ? KEYS[bc.color] : '-');
  }
}
if (process.argv.includes('--json')) fs.writeFileSync(path.join(HERE, 'out/hair/stress.json'), JSON.stringify(out, null, 1));
