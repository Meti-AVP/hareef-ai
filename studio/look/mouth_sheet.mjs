// The mouth fix, before and after: his photo's smile (teeth, the gap between the lips, the shadow at the corners)
// was painted onto our closed mouth; now, when the photo's blendshapes say he smiles or opens his mouth, our own lips
// take its place in his lip colour and his smile folds are softened (face_core.js). A neutral photo (a2) keeps his
// mouth. Close crops of the lower face from likeness.mjs renders: before (out/likeness_prev) and after (out/likeness).
//   node mouth_sheet.mjs [--before out/likeness_prev] [--after out/likeness] [--out d:/fotmob/studio/out/look/mouth_fix_before_after.png]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const BEF = path.resolve(HERE, opt('before', 'out/likeness_prev'));
const AFT = path.resolve(HERE, opt('after', 'out/likeness'));
const OUT = opt('out', 'd:/fotmob/studio/out/look/mouth_fix_before_after.png');
const IDS = ['a1', 'b1', 'b2', 'a2'];
const T = 250, LBL = 190, GAP = 8;

const P = (j, i) => [j.points[2 * i] * j.w, j.points[2 * i + 1] * j.h];
/** a square on the lower face: centred between the nose tip and the chin, as wide as the face's outline */
function box(j) {
  const n = P(j, 1), c = P(j, 152), l = P(j, 234), r = P(j, 454);
  const w = Math.hypot(r[0] - l[0], r[1] - l[1]) * 0.95;
  return { cx: (n[0] + c[0]) / 2, cy: (n[1] * 0.6 + c[1] * 0.4), s: w };
}
async function crop(img, j, bg) {
  const m = await sharp(img).metadata(), b = box(j), s = Math.round(b.s), pad = s;
  const big = await sharp(img).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const left = Math.round(b.cx - s / 2) + pad, top = Math.round(b.cy - s / 2) + pad;
  return sharp(big).extract({ left: Math.max(0, left), top: Math.max(0, top), width: Math.min(s, m.width + 2 * pad - left), height: Math.min(s, m.height + 2 * pad - top) })
    .resize(T, T, { fit: 'cover' }).flatten({ background: bg }).png().toBuffer();
}
const smileOf = (bl) => {
  const g = (k) => +bl[k] || 0;
  const m = Math.max(g('mouthSmileLeft'), g('mouthSmileRight'), g('mouthStretchLeft'), g('mouthStretchRight'), 1.5 * g('jawOpen'));
  const t = Math.min(1, Math.max(0, (m - 0.3) / 0.3));
  return { raw: m, w: t * t * (3 - 2 * t) };
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svg = (w, h, items) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` + items.map((t) =>
  `<text x="${t.x}" y="${t.y}" font-family="Segoe UI, Arial" font-size="${t.s || 16}" fill="${t.c || '#E9EEEA'}" font-weight="${t.b ? 600 : 400}" text-anchor="${t.a || 'start'}">${esc(t.t)}</text>`).join('') + '</svg>');

const COLS = [
  ['photo', null, null],
  ['before, Night', BEF, 'night_f'], ['after, Night', AFT, 'night_f'],
  ['before, Pearl', BEF, 'pearl_f'], ['after, Pearl', AFT, 'pearl_f'],
  ['before, Pearl 3/4', BEF, 'pearl_q'], ['after, Pearl 3/4', AFT, 'pearl_q'],
];
const W = LBL + COLS.length * (T + GAP);
const layers = [{ input: svg(W, 92, [
  { x: 16, y: 38, t: 'HAREEF: the mouth fix, before and after', s: 28, b: 1 },
  { x: 16, y: 66, t: 'A smiling or open mouth in the photo (Face Landmarker blendshapes: mouthSmile, mouthStretch, jawOpen) no longer paints teeth, the gap and the corner shadows onto our closed mouth:', s: 15, c: '#A9B3AB' },
  { x: 16, y: 86, t: 'our own lips take its place (lips and about 6 mm round them), lifted to his skin and tinted to his lip colour (read on his lips, not his teeth); his smile folds are softened. a2 is a neutral photo: his own mouth stays.', s: 15, c: '#A9B3AB' },
]), left: 0, top: 0 }];
let y = 96;
layers.push({ input: svg(W, 34, COLS.map((c, i) => ({ x: LBL + i * (T + GAP) + T / 2, y: 24, t: c[0], a: 'middle', s: 16, b: c[0].startsWith('after') }))), left: 0, top: y });
y += 36;
for (const id of IDS) {
  const fj = JSON.parse(fs.readFileSync(path.join(HERE, 'out/faces', id + '.json'), 'utf8'));
  const sm = smileOf(fj.blend);
  layers.push({ input: svg(LBL, T, [
    { x: 14, y: T / 2 - 30, t: id, s: 30, b: 1 },
    { x: 14, y: T / 2 + 2, t: `smile score ${sm.raw.toFixed(2)}`, s: 15, c: '#A9B3AB' },
    { x: 14, y: T / 2 + 26, t: sm.w > 0.5 ? 'our lips, his colour' : 'his own mouth (neutral)', s: 15, c: sm.w > 0.5 ? '#8FD8A0' : '#E8C27A', b: 1 },
  ]), left: 0, top: y });
  for (let i = 0; i < COLS.length; i++) {
    const [, dir, suf] = COLS[i];
    let buf;
    if (!dir) buf = await crop('d:/fotmob/studio/photo/out/cut_' + id + '.png', fj, '#1A1E1B');
    else {
      const f = path.join(dir, `new_${id}_${suf}.png`), jf = path.join(dir, `new_${id}_${suf}.json`);
      if (!fs.existsSync(f) || !fs.existsSync(jf)) continue;
      buf = await crop(f, JSON.parse(fs.readFileSync(jf, 'utf8')), suf.startsWith('pearl') ? '#F3F0EA' : '#0B0D0B');
    }
    layers.push({ input: buf, left: LBL + i * (T + GAP), top: y });
  }
  y += T + GAP;
}
y += 10;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await sharp({ create: { width: W, height: y, channels: 4, background: '#0B0D0B' } }).composite(layers).png().toFile(OUT);
console.log(OUT, W + 'x' + y);
