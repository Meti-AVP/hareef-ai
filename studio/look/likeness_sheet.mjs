// The likeness sheet: for each public-domain validation photo (a1, a2: one man; b1, b2: another) his face from the
// photo | the old 3D head (his photo painted on our fixed head, one colour field) | the new one (his head shape fitted
// from the landmarks, his own colouring cloned), front-on (held the way the photo holds his head) and three-quarter,
// Night and Pearl; and the NME tables from likeness.mjs (out/likeness/likeness.json).
//   node likeness_sheet.mjs [--in out/likeness] [--out d:/fotmob/studio/out/look/likeness_sheet.png]
// The photo crop is scaled so that his eyes are as far apart as in the renders (outer corners, landmarks 33 / 263).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const IN = path.resolve(HERE, opt('in', 'out/likeness'));
const OUT = opt('out', 'd:/fotmob/studio/out/look/likeness_sheet.png');
const R = JSON.parse(fs.readFileSync(path.join(IN, 'likeness.json'), 'utf8'));
const IDS = ['a1', 'a2', 'b1', 'b2'];
const T = 232, LBL = 150, GAP = 8;

const P = (j, i) => [j.points[2 * i] * j.w, j.points[2 * i + 1] * j.h];
/** where the face sits in an image (pixels): the middle of the outer eye corners, the eye distance, the face height */
function frame(j) {
  const a = P(j, 33), b = P(j, 263), n = P(j, 168), c = P(j, 152);
  return { cx: (a[0] + b[0]) / 2, cy: (n[1] + c[1]) / 2, iod: Math.hypot(b[0] - a[0], b[1] - a[1]) };
}
async function photoTile(id) {
  const ph = JSON.parse(fs.readFileSync(path.join(HERE, 'out/faces', id + '.json'), 'utf8'));
  const rj = JSON.parse(fs.readFileSync(path.join(IN, `new_${id}_night_f.json`), 'utf8'));
  const f = frame(ph), r = frame(rj);
  // the render's square, in the photo's pixels
  const size = Math.round((rj.w * f.iod) / r.iod);
  const left = Math.round(f.cx - (r.cx / rj.w) * size), top = Math.round(f.cy - (r.cy / rj.h) * size);
  const src = 'd:/fotmob/studio/photo/out/cut_' + id + '.png';
  const m = await sharp(src).metadata();
  // pad so the square may run past the edge of the photo
  const pad = size;
  const big = await sharp(src).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return sharp(big).extract({ left: left + pad, top: top + pad, width: Math.min(size, m.width + 2 * pad - left - pad), height: Math.min(size, m.height + 2 * pad - top - pad) })
    .resize(T, T, { fit: 'cover' }).flatten({ background: '#1A1E1B' }).png().toBuffer();
}
const tile = (f, bg) => sharp(path.join(IN, f)).resize(T, T).flatten({ background: bg }).png().toBuffer();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function svg(w, h, items) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` + items.map((t) =>
    `<text x="${t.x}" y="${t.y}" font-family="Segoe UI, Arial" font-size="${t.s || 16}" fill="${t.c || '#E9EEEA'}" font-weight="${t.b ? 600 : 400}" text-anchor="${t.a || 'start'}">${esc(t.t)}</text>`).join('') + '</svg>');
}

const COLS = [
  { h: 'photo', f: (id) => photoTile(id) },
  { h: 'old, front', f: (id) => tile(`old_${id}_night_f.png`, '#0B0D0B'), g: 'Night' },
  { h: 'new, front', f: (id) => tile(`new_${id}_night_f.png`, '#0B0D0B') },
  { h: 'old, 3/4', f: (id) => tile(`old_${id}_night_q.png`, '#0B0D0B') },
  { h: 'new, 3/4', f: (id) => tile(`new_${id}_night_q.png`, '#0B0D0B') },
  { h: 'old, front', f: (id) => tile(`old_${id}_pearl_f.png`, '#F3F0EA'), g: 'Pearl' },
  { h: 'new, front', f: (id) => tile(`new_${id}_pearl_f.png`, '#F3F0EA') },
  { h: 'old, 3/4', f: (id) => tile(`old_${id}_pearl_q.png`, '#F3F0EA') },
  { h: 'new, 3/4', f: (id) => tile(`new_${id}_pearl_q.png`, '#F3F0EA') },
];
const W = LBL + COLS.length * (T + GAP);
const layers = [];
let y = 0;
layers.push({ input: svg(W, 116, [
  { x: 16, y: 38, t: 'HAREEF likeness: his photo | the old 3D head | the new one', s: 28, b: 1 },
  { x: 16, y: 68, t: 'old: his photo painted on our fixed head, one colour field. new: his head shape fitted from the photo\'s 3D landmarks (thin-plate warp of the face, pose taken out), his own colouring kept (Poisson cloning, the edge pinned to his body\'s skin),', s: 15, c: '#A9B3AB' },
  { x: 16, y: 88, t: 'the photo\'s broad light taken out (a dome across the face and the falloff to its outline) and his face\'s inside brought to our skin\'s lightness (lightness only, his colour kept); a smiling photo\'s mouth replaced by our closed lips in his lip colour, his smile folds softened.', s: 15, c: '#A9B3AB' },
  { x: 16, y: 108, t: 'front: held the way the photo holds his head (its pose). 3/4: turned 35 degrees. Validation photos only (public domain): a1, a2 one man; b1, b2 another. Small faces in the photos (about 120 px across).', s: 15, c: '#A9B3AB' },
]), left: 0, top: 0 });
y = 120;
layers.push({ input: svg(W, 50, COLS.map((c, i) => ({ x: LBL + i * (T + GAP) + T / 2, y: 40, t: c.h, a: 'middle', s: 17, b: c.h.startsWith('new') }))
  .concat(COLS.map((c, i) => (c.g ? { x: LBL + i * (T + GAP) + 6, y: 16, t: c.g, s: 15, c: '#8FD8A0', b: 1 } : null)).filter(Boolean))), left: 0, top: y });
y += 52;
const tb = R.table;
for (const id of IDS) {
  layers.push({ input: svg(LBL, T, [
    { x: 14, y: T / 2 - 34, t: id, s: 30, b: 1 },
    { x: 14, y: T / 2 - 4, t: 'NME (stable)', s: 14, c: '#A9B3AB' },
    { x: 14, y: T / 2 + 18, t: `default ${tb.stable[id].default}%`, s: 14, c: '#A9B3AB' },
    { x: 14, y: T / 2 + 38, t: `old ${tb.stable[id].old}%`, s: 14, c: '#A9B3AB' },
    { x: 14, y: T / 2 + 60, t: `new ${tb.stable[id].new}%`, s: 17, c: '#8FD8A0', b: 1 },
  ]), left: 0, top: y });
  for (let i = 0; i < COLS.length; i++) layers.push({ input: await COLS[i].f(id), left: LBL + i * (T + GAP), top: y });
  y += T + GAP;
}

// tables
const tx = [];
let ty = 34;
tx.push({ x: 16, y: ty, t: 'NME: the head\'s landmarks (Face Landmarker on the render) against the photo\'s, after a similarity Procrustes fit; % of the eye distance (outer corners). Lower is closer.', s: 16, b: 1 });
ty += 26;
tx.push({ x: 16, y: ty, t: 'stable: 326 landmarks the expression does not move (no mouth, no lower cheeks); all: 468; expr: all 468 weighted by how still the photo\'s and the head\'s expression keep each part.', s: 14, c: '#A9B3AB' });
ty += 34;
const cols1 = [16, 150, 260, 370, 480];
const hdr = (x0, labels) => labels.forEach((l, i) => tx.push({ x: x0 + [0, 110, 220, 330][i], y: ty, t: l, s: 15, b: 1, c: '#CFD6D0' }));
const subsets = ['stable', 'all', 'expr'];
let x0 = 16;
for (const s of subsets) {
  tx.push({ x: x0, y: ty, t: s, s: 17, b: 1, c: '#8FD8A0' });
  x0 += 380;
}
ty += 24;
x0 = 16;
for (const s of subsets) { hdr(x0, ['photo', 'default', 'old', 'new']); x0 += 380; }
ty += 22;
for (const id of IDS) {
  x0 = 16;
  for (const s of subsets) {
    const r = tb[s][id];
    [id, r.default + '%', r.old + '%', r.new + '%'].forEach((v, i) => tx.push({ x: x0 + [0, 110, 220, 330][i], y: ty, t: v, s: 15, b: i === 3, c: i === 3 ? '#8FD8A0' : '#E9EEEA' }));
    x0 += 380;
  }
  ty += 22;
}
ty += 22;
tx.push({ x: 16, y: ty, t: 'Identity: NME of each photo (rows) against the head built from each photo (columns), every head rendered at the photo\'s pose.', s: 16, b: 1 });
ty += 22;
tx.push({ x: 16, y: ty, t: 'Pass (strict): the head from his other photo beats both of the other man\'s heads. Pass (mean): it beats their mean.', s: 14, c: '#A9B3AB' });
ty += 30;
const mats = [['new_stable', 'new, stable'], ['old_stable', 'old, stable'], ['new_expr', 'new, expr'], ['new_all', 'new, all']];
let mx = 16;
const ty0 = ty;
for (const [k, title] of mats) {
  const I = R.ident[k];
  ty = ty0;
  tx.push({ x: mx, y: ty, t: `${title}: strict ${I.strict}/4, mean ${I.mean}/4`, s: 16, b: 1, c: I.strict === 4 ? '#8FD8A0' : '#E8C27A' });
  ty += 24;
  ['photo \\ head', ...IDS].forEach((h, i) => tx.push({ x: mx + (i ? 90 + (i - 1) * 62 : 0), y: ty, t: h, s: 14, b: 1, c: '#CFD6D0' }));
  ty += 20;
  for (const p of IDS) {
    tx.push({ x: mx, y: ty, t: p, s: 14, b: 1 });
    const pass = I.pass.find((q) => q.photo === p);
    IDS.forEach((h, i) => {
      const own = h === p, cross = h[0] === p[0] && !own;
      tx.push({ x: mx + 90 + i * 62, y: ty, t: I.M[p][h].toFixed(2), s: 14, b: cross, c: own ? '#7E877F' : cross ? (pass.ok ? '#8FD8A0' : '#E8C27A') : '#E9EEEA' });
    });
    tx.push({ x: mx + 90 + 4 * 62, y: ty, t: pass.ok ? 'pass' : pass.okMean ? 'mean only' : 'fail', s: 13, c: pass.ok ? '#8FD8A0' : '#E8C27A' });
    ty += 20;
  }
  mx += 545;
}
ty += 24;
const CF = path.join(IN, 'colour_check.jsonl');
if (fs.existsSync(CF)) {
  const rows = fs.readFileSync(CF, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const get = (lbl) => rows.find((r) => r.label === lbl);
  tx.push({ x: 16, y: ty, t: 'Colour where his face meets his body (player_core edgeCheck, head framing, front): lit ΔE across the face\'s edge, and the face\'s inside against his neck, mean lightness (lit; unlit = the texture).', s: 16, b: 1 });
  ty += 22;
  tx.push({ x: 16, y: ty, t: 'Default head (no photo) in the same skin swatch as each face, for comparison. Targets: ΔE at or below the default\'s own step; inside vs neck within 3 L.', s: 14, c: '#A9B3AB' });
  ty += 26;
  const tone = { a1: 5, a2: 5, b1: 1, b2: 1 };
  ['night', 'pearl'].forEach((L, li) => {
    const x0 = 16 + li * 1100;
    tx.push({ x: x0, y: ty, t: L === 'night' ? 'Night' : 'Pearl', s: 16, b: 1, c: '#8FD8A0' });
    ['face', 'edge ΔE', 'default ΔE', 'inside-neck ΔL', 'default ΔL', 'unlit ΔL', 'default unlit'].forEach((h, i) => tx.push({ x: x0 + [0, 90, 220, 360, 540, 690, 820][i], y: ty + 22, t: h, s: 14, b: 1, c: '#CFD6D0' }));
    IDS.forEach((id, r) => {
      const f = get(`${id}_${L}_new`), b = get(`base${tone[id]}_${L}`);
      if (!f || !b) return;
      const ok1 = f.mean <= Math.max(8, b.mean) + 0.05, ok2 = Math.abs(f.neck.dL) < 3;
      [id, f.mean, b.mean, f.neck.dL, b.neck.dL, f.neck.dLunlit, b.neck.dLunlit].forEach((v, i) => tx.push({ x: x0 + [0, 90, 220, 360, 540, 690, 820][i], y: ty + 44 + r * 20, t: String(v), s: 14, c: i === 1 ? (ok1 ? '#8FD8A0' : '#E8C27A') : i === 3 ? (ok2 ? '#8FD8A0' : '#E8C27A') : '#E9EEEA' }));
    });
  });
  ty += 44 + 4 * 20 + 16;
}
tx.push({ x: 16, y: ty, t: 'Grey: the photo against its own head (the fit itself). Green: his other photo\'s head (the identity test). The default head: 2.1-4.2% on these photos.', s: 14, c: '#A9B3AB' });
ty += 20;
const TH = ty + 20;
layers.push({ input: svg(W, TH, tx), left: 0, top: y + 10 });
y += TH + 16;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await sharp({ create: { width: W, height: y, channels: 4, background: '#0B0D0B' } }).composite(layers).png().toFile(OUT);
console.log(OUT, W + 'x' + y);
