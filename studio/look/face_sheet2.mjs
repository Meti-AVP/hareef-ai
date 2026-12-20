// The face sheet, second round: his face on the player (the four public-domain validation photos), Night and Pearl,
// front and three-quarter, with the colour difference across the edge of his face (ΔE, edge.jsonl from page_test
// edge: steps), the seam close up, fade_crop before/after, the Night three-quarter light and ear before/after, and
// the app itself in both looks.
//   node face_sheet2.mjs <shots dir under out/> [out.png]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(HERE, 'out', process.argv[2] || 'h1');
const OUT = process.argv[3] || 'd:/fotmob/studio/out/look/face_sheet2.png';
const APP = 'd:/fotmob/studio/out/look/app';
const S = (f) => path.join(DIR, f);
const TW = 250, TH = 318, PAD = 10, LAB = 26, HEAD = 44;
const edges = {};
if (fs.existsSync(S('edge.jsonl'))) for (const l of fs.readFileSync(S('edge.jsonl'), 'utf8').trim().split('\n')) { const e = JSON.parse(l); edges[e.label] = e; }
// ΔE across the edge of his face, per point (CIE76): the step in mean Lab from just inside the face to just outside it.
// Our own skin already changes there (redder by the ears), so the default face has a step too; what matters is what
// his face adds to it: |(in - out) with his face - (in - out) default face|, unlit (the skin's colour as the camera sees
// it) and lit (as drawn).
const base = (k) => edges[k.replace(/^(a1|a2|b1|b2)_/, 'base_')];
function added(k, lit) {
  const e = edges[k], b = base(k);
  if (!e || !b || e === b) return null;
  const out = {};
  for (const p of e.points) {
    const q = b.points.find((x) => x.name === p.name);
    const [pi, po, qi, qo] = lit ? [p.inside, p.outside, q && q.inside, q && q.outside] : [p.unlitIn, p.unlitOut, q && q.unlitIn, q && q.unlitOut];
    if (!pi || !qi) continue;
    out[p.name] = Math.round(Math.hypot(...[0, 1, 2].map((i) => (pi[i] - po[i]) - (qi[i] - qo[i]))) * 10) / 10;
  }
  return out;
}
const mean = (o) => { const v = o ? Object.values(o) : []; return v.length ? Math.round((v.reduce((x, y) => x + y, 0) / v.length) * 10) / 10 : null; };
const dE = (k) => { const m = mean(added(k, false)); return m != null ? `  ΔE +${m}` : ''; };

async function tile(file, crop, w = TW, h = TH, bg = '#1b1b1d') {
  let img = sharp(file);
  if (crop) img = img.extract(crop);
  return img.resize({ width: w, height: h, fit: 'contain', background: bg }).flatten({ background: bg }).png().toBuffer();
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (s, w, size = 16, fill = '#ddd', weight = 400) => Buffer.from(`<svg width="${w}" height="${size + 12}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="${size + 2}" font-family="Segoe UI, Arial" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(s)}</text></svg>`);

const HEADC = { left: 40, top: 330, width: 706, height: 900 };
const rows = [];
rows.push({ title: 'His face from his card photo, one skin with his neck and ears: Night and Pearl, front and 3/4 (ΔE +x: what his face adds to the colour step across its edge)' });
for (const id of ['a1', 'a2', 'b1', 'b2']) {
  rows.push({ tiles: [
    [`${id}: card cut-out`, await tile(`d:/fotmob/studio/photo/out/cut_${id}.png`, { left: 370, top: 40, width: 460, height: 585 }, TW, TH, '#2a2a2d')],
    [`${id} Night front${dE(`${id}_night_front`)}`, await tile(S(`${id}_night_front.png`), HEADC)],
    [`${id} Night 3/4${dE(`${id}_night_tq`)}`, await tile(S(`${id}_night_tq.png`), HEADC)],
    [`${id} Pearl front${dE(`${id}_pearl_front`)}`, await tile(S(`${id}_pearl_front.png`), HEADC)],
    [`${id} Pearl 3/4${dE(`${id}_pearl_tq`)}`, await tile(S(`${id}_pearl_tq.png`), HEADC)],
  ] });
}
rows.push({ tiles: [
  ['', null],
  [`default face, Night front${dE('base_night_front')}`, await tile(S('base_night_front.png'), HEADC)],
  [`default face, Night 3/4${dE('base_night_tq')}`, await tile(S('base_night_tq.png'), HEADC)],
  [`default face, Pearl front${dE('base_pearl_front')}`, await tile(S('base_pearl_front.png'), HEADC)],
  [`default face, Pearl 3/4${dE('base_pearl_tq')}`, await tile(S('base_pearl_tq.png'), HEADC)],
] });
rows.push({ title: 'The mask seam, close up (cheek to ear, jaw to neck)' });
const SEAMC = { left: 0, top: 120, width: 786, height: 1000 };
rows.push({ tiles: [
  ['b2 Night', await tile(S('seam_b2_night.png'), SEAMC)],
  ['b1 Night', await tile(S('seam_b1_night.png'), SEAMC)],
  ['b1 Pearl', await tile(S('seam_b1_pearl.png'), SEAMC)],
  ['a2 Pearl', await tile(S('seam_a2_pearl.png'), SEAMC)],
] });
rows.push({ title: 'fade_crop (the default hair): before (450 hard cards) / after (the cap\'s stubble carries the fade, soft cards on top only)' });
const HAIRC = { left: 60, top: 260, width: 666, height: 760 };
rows.push({ tiles: [
  ['Night, before', await tile(S('fade_before_night.png'), HAIRC)],
  ['Night, after', await tile(S('fade_after_night.png'), HAIRC)],
  ['Pearl, before', await tile(S('fade_before_pearl.png'), HAIRC)],
  ['Pearl, after', await tile(S('fade_after_pearl.png'), HAIRC)],
  ['buzz (reference)', await tile(S('buzz_night.png'), HAIRC)],
] });
rows.push({ title: 'Night three-quarter: before / after (more fill on the shadow side, a softer rim on the skin and the ear)' });
rows.push({ tiles: [
  ['b1 Night 3/4, before', await tile(S('tq_before.png'), HEADC)],
  ['b1 Night 3/4, after', await tile(S('b1_night_tq.png'), HEADC)],
  ['ear, before', await tile(S('ear_before.png'), { left: 300, top: 480, width: 486, height: 620 })],
  ['ear, after', await tile(S('ear_after.png'), { left: 300, top: 480, width: 486, height: 620 })],
] });
rows.push({ title: 'In the app (web preview): the Face tab, one per look' });
rows.push({ tiles: [
  ['Night, a1', await tile(path.join(APP, 'face_night_tab.png'), null, TW, Math.round(TW * 1704 / 786))],
  ['Pearl, b1', await tile(path.join(APP, 'face_pearl_tab.png'), null, TW, Math.round(TW * 1704 / 786))],
], h: Math.round(TW * 1704 / 786) });

const W = PAD + 5 * (TW + PAD);
let y = PAD;
const comps = [];
for (const r of rows) {
  if (r.title) { comps.push({ input: text(r.title, W - 2 * PAD, r.title.length > 120 ? 15 : 18, '#fff', 600), left: PAD, top: y + 8 }); y += HEAD; continue; }
  let x = PAD, rowH = TH;
  for (const [label, buf] of r.tiles) {
    if (buf) {
      const m = await sharp(buf).metadata();
      comps.push({ input: text(label, Math.max(m.width, 10), 14, '#bbb'), left: x, top: y });
      comps.push({ input: buf, left: x, top: y + LAB });
      x += m.width + PAD; rowH = Math.max(rowH, m.height);
    } else x += TW + PAD;
  }
  y += LAB + rowH + PAD;
}
// the ΔE table
const order = Object.keys(edges).filter((k) => !k.startsWith('base_'));
if (order.length) {
  comps.push({ input: text('ΔE (CIE76) across the edge of his face: mean Lab of the drawn pixels just inside vs just outside, at cheek, lower cheek, jaw and temple points', W - 2 * PAD, 15, '#fff', 600), left: PAD, top: y + 8 });
  y += HEAD;
  for (const l of [
    'per point: what his face adds to the step, unlit (the skin\'s own colour as the camera sees it). Aim: under 4.',
    'step: the whole step with his face, unlit; default: the same step on the default face (our own skin changes there too: redder by the ears).',
    'lit: what his face adds to the step as drawn, with the light. Points the camera cannot see (under the jaw, the far side) are left out.',
  ]) { comps.push({ input: text(l, W - 2 * PAD, 13, '#aaa'), left: PAD, top: y }); y += 20; }
  y += 6;
  const names = [...new Set(order.flatMap((k) => Object.keys(added(k, false) || {})))];
  const head = ['shot', ...names, 'mean', 'step', 'default', 'lit'];
  const cw = Math.floor((W - 2 * PAD) / head.length);
  const line = (cells, fill, weight) => { cells.forEach((c, i) => comps.push({ input: text(String(c), cw, 13, fill, weight), left: PAD + i * cw, top: y })); y += 22; };
  line(head, '#9ad', 600);
  for (const k of order) {
    const u = added(k, false) || {}, b = base(k);
    line([k, ...names.map((n) => (u[n] != null ? u[n] : '–')), mean(u) ?? '–', edges[k].meanUnlit ?? '–', b ? b.meanUnlit : '–', mean(added(k, true)) ?? '–'], '#ddd', 400);
  }
}
await sharp({ create: { width: W, height: y + PAD, channels: 3, background: '#141416' } }).composite(comps).png().toFile(OUT);
console.log('face sheet', OUT, W, 'x', y + PAD);
