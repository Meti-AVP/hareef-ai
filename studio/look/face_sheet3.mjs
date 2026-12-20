// The face sheet, third round: skin tone. The eight skin swatches on the body in both looks; the four public-domain
// validation photos with the swatch each measured (front and three-quarter, both looks) and the colour difference
// across the edge of the face (ΔE, edge.jsonl); the Face tab's swatch row in the app, both looks; buzz before/after;
// the default Me stills; the measurement table (tone_measure.json from tone_test.mjs).
//   node face_sheet3.mjs <shots dir under out/> [out.png]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(HERE, 'out', process.argv[2] || 'k2');
const OUT = process.argv[3] || 'd:/fotmob/studio/out/look/face_sheet3.png';
const APP = 'd:/fotmob/studio/out/look/app';
const S = (f) => path.join(DIR, f);
const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(HERE, 'tone_core.js'), 'utf8'))(mod);
const TONE = mod.exports;
const SW = TONE.SWATCHES;
const PAD = 10, LAB = 26, HEAD = 44, W = 1320;
const edges = {};
if (fs.existsSync(S('edge.jsonl'))) for (const l of fs.readFileSync(S('edge.jsonl'), 'utf8').trim().split('\n')) { const e = JSON.parse(l); edges[e.label] = e; }
const meas = JSON.parse(fs.readFileSync(S('tone_measure.json'), 'utf8'));
const swOf = Object.fromEntries(meas.map((m) => [m.id, m.swatch]));

// ΔE across the edge of his face (CIE76), per point: what his face adds to the step from just inside the face to just
// outside it, against the default head in the same swatch: |(in - out) his face - (in - out) default head|
const baseKey = (k) => { const id = k.split('_')[0]; return k.replace(/^(a1|a2|b1|b2)_/, `base${swOf[id]}_`); };
function added(k, lit) {
  const e = edges[k], b = edges[baseKey(k)];
  if (!e || !b) return null;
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

async function tile(file, crop, w, h, bg = '#1b1b1d') {
  let img = sharp(file);
  if (crop) img = img.extract(crop);
  return img.resize({ width: w, height: h, fit: 'contain', background: bg }).flatten({ background: bg }).png().toBuffer();
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (s, w, size = 16, fill = '#ddd', weight = 400) => Buffer.from(`<svg width="${w}" height="${size + 12}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="${size + 2}" font-family="Segoe UI, Arial" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(s)}</text></svg>`);
const dot = (hex, d = 18) => Buffer.from(`<svg width="${d}" height="${d}" xmlns="http://www.w3.org/2000/svg"><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2 - 1}" fill="${hex}" stroke="#fff" stroke-opacity="0.5"/></svg>`);
const swName = (i) => `s${i} ${SW[i].en}`;

const HEADC = { left: 0, top: 380, width: 786, height: 1000 };
const BODYC = { left: 110, top: 40, width: 566, height: 1640 };
const rows = [];
const T8 = Math.floor((W - PAD * 9) / 8);
rows.push({ title: 'The eight skin swatches on the body (Night, Pearl): light to deep brown; s3 Wheat is the default (no photo)' });
for (const L of ['night', 'pearl']) {
  rows.push({ tiles: await Promise.all(SW.map(async (s) => [`${L === 'night' ? 'Night' : 'Pearl'} s${s.id} ${s.en}`, await tile(S(`sw_${L}_${s.id}_body.png`), BODYC, T8, Math.round(T8 * 1640 / 566)), s.hex])) });
  rows.push({ tiles: await Promise.all(SW.map(async (s) => [`${s.hex}   ${s.ar}`, await tile(S(`sw_${L}_${s.id}_head.png`), HEADC, T8, Math.round(T8 * 1000 / 786)), s.hex])) });
}
const TW = 250, TH = 318;
rows.push({ title: 'His photo picks the swatch: the four validation photos, Night and Pearl, front and 3/4 (ΔE +x: what his face adds to the colour step at its edge)' });
for (const m of meas) {
  rows.push({ tiles: [
    [`${m.id}: card cut-out  →  ${swName(m.swatch)}`, await tile(`d:/fotmob/studio/photo/out/cut_${m.id}.png`, { left: 370, top: 40, width: 460, height: 585 }, TW, TH, '#2a2a2d'), SW[m.swatch].hex],
    [`Night front${dE(`${m.id}_night_front`)}`, await tile(S(`${m.id}_night_front.png`), HEADC, TW, TH)],
    [`Night 3/4${dE(`${m.id}_night_tq`)}`, await tile(S(`${m.id}_night_tq.png`), HEADC, TW, TH)],
    [`Pearl front${dE(`${m.id}_pearl_front`)}`, await tile(S(`${m.id}_pearl_front.png`), HEADC, TW, TH)],
    [`Pearl 3/4${dE(`${m.id}_pearl_tq`)}`, await tile(S(`${m.id}_pearl_tq.png`), HEADC, TW, TH)],
  ] });
}
rows.push({ tiles: [
  [`no photo: the default, ${swName(TONE.DEFAULT)}`, null, SW[TONE.DEFAULT].hex],
  ['default head, Night front', await tile(S('base_night_front.png'), HEADC, TW, TH)],
  ['default head, Night 3/4', await tile(S('base_night_tq.png'), HEADC, TW, TH)],
  ['default head, Pearl front', await tile(S('base_pearl_front.png'), HEADC, TW, TH)],
  ['default head, Pearl 3/4', await tile(S('base_pearl_tq.png'), HEADC, TW, TH)],
] });
rows.push({ tiles: [
  ['b1, his photo\'s swatch (s1 Fair)', await tile(S('b1_auto_pearl.png'), HEADC, TW, TH)],
  ['b1, his own pick: s5 Light brown', await tile(S('b1_pick5_pearl.png'), HEADC, TW, TH)],
] });
const AW = 176, AH = Math.round(AW * 1704 / 786);
const app = (f) => path.join(APP, f + '.png');
rows.push({ title: 'In the app (web preview): the Face tab, its swatch row (glass dots; the photo\'s swatch marked, the one in use ringed)' });
rows.push({ tiles: (await Promise.all([
  ['Night, a1: auto (s5)', 'tone_night_auto'], ['Night, a1: pick (s2)', 'tone_night_pick'], ['Night, a1: default face', 'tone_night_default_face'],
  ['Pearl, b1: auto (s1)', 'tone_pearl_auto'], ['Pearl, b1: pick (s4)', 'tone_pearl_pick'], ['Night, no photo (s3)', 'notone_night'],
  ['no photo: pick (s6)', 'notone_night_pick'],
].map(async ([l, f]) => (fs.existsSync(app(f)) ? [l, await tile(app(f), null, AW, AH)] : [l + ' (missing)', null])))) });
const HAIRC = { left: 0, top: 260, width: 786, height: 900 };
const SC = { left: 0, top: 0, width: 240, height: 300 };
rows.push({ title: 'buzz before / after (its 60 cards were flakes; the cap carries the cut)   ·   the default Me stills, before / after the default tone' });
const still = async (f) => tile(f, null, 130, 163, '#3a3a3e');
rows.push({ tiles: [
  ['buzz Night, before', await tile(S('buzz_before_night.png'), HAIRC, 175, 200)],
  ['buzz Night, after', await tile(S('buzz_after_night.png'), HAIRC, 175, 200)],
  ['buzz Pearl, before', await tile(S('buzz_before_pearl.png'), HAIRC, 175, 200)],
  ['buzz Pearl, after', await tile(S('buzz_after_pearl.png'), HAIRC, 175, 200)],
  ['Me Night, before', await still(path.join(HERE, 'out/stills_before_tone/still_default.webp'))],
  ['Me Night, after', await still(S('still_night.webp'))],
  ['Me Pearl, before', await still(path.join(HERE, 'out/stills_before_tone/still_default_pearl.webp'))],
  ['Me Pearl, after', await still(S('still_pearl.webp'))],
] });

let y = PAD;
const comps = [];
for (const r of rows) {
  if (r.title) { comps.push({ input: text(r.title, W - 2 * PAD, r.title.length > 120 ? 15 : 17, '#fff', 600), left: PAD, top: y + 8 }); y += HEAD; continue; }
  let x = PAD, rowH = 0;
  for (const [label, buf, hex] of r.tiles) {
    const m = buf ? await sharp(buf).metadata() : { width: TW, height: TH };
    let lx = x;
    if (hex) { comps.push({ input: dot(hex), left: x, top: y + 3 }); lx += 22; }
    comps.push({ input: text(label, Math.max(m.width - (lx - x), 10), 13, '#bbb'), left: lx, top: y });
    if (buf) comps.push({ input: buf, left: x, top: y + LAB });
    x += m.width + PAD; rowH = Math.max(rowH, m.height);
  }
  y += LAB + rowH + PAD;
}

// the measurement table
const line = (cells, widths, fill, weight, size = 13) => { let x = PAD; cells.forEach((c, i) => { comps.push({ input: text(String(c), widths[i] - 4, size, fill, weight), left: x, top: y }); x += widths[i]; }); y += 22; };
comps.push({ input: text('Measuring his tone: the white of his eyes (or teeth) sets white balance and exposure, then his lit cheeks and forehead, ITA° snaps to a swatch', W - 2 * PAD, 15, '#fff', 600), left: PAD, top: y + 8 });
y += HEAD;
for (const l of [
  'raw: his skin as the photo shows it (median Lab of the lit band, 60-90% lightness, of cheeks and forehead). white: the reference white the photo itself shows (eyes: inside the',
  'eye outline, outside the iris; teeth: inside the inner lips; the brighter colourless part; a white not clearly brighter than his skin is dropped). norm: the same skin after',
  'von Kries gains that bring that white to Lab (80, 1, 5). ITA = atan((L - 50) / b), the dermatologists\' skin-tone angle; snap = nearest swatch on the photo ITA scale',
  `(${SW.map((s) => `s${s.id} ${s.ita}°`).join(', ')}); margin = degrees to the next swatch's half-way line. Other light: the same photo with a warm cast,`,
  'a cool cast, darker (x0.6) and brighter (x1.25, teeth blown out): the swatch it then snaps to.',
]) { comps.push({ input: text(l, W - 2 * PAD, 12.5, '#aaa'), left: PAD, top: y }); y += 19; }
y += 6;
const MW = [54, 118, 150, 66, 150, 64, 190, 60, 66, 66, 66, 66];
line(['photo', 'white (from)', 'raw Lab', 'raw ITA', 'norm Lab', 'ITA', 'swatch', 'margin', 'warm', 'cool', 'dark', 'bright'], MW, '#9ad', 600);
const L3 = (v) => (v ? v.slice(0, 3).join(', ') : '–');
for (const m of meas) {
  line([m.id, `${m.ref ? m.ref.slice(0, 1) : '–'} (${m.refFrom})`, L3(m.raw), m.rawIta + '°', L3(m.norm), m.ita + '°', `s${m.swatch} ${SW[m.swatch].en}`, m.margin + '°',
    ...['warm', 'cool', 'dark', 'bright'].map((k) => (m.other && m.other[k] ? 's' + m.other[k][0] : '–'))], MW, '#ddd', 400);
}
const s = Object.fromEntries(meas.map((m) => [m.id, m.swatch]));
const gap = Math.min(...['a1', 'a2'].flatMap((a) => ['b1', 'b2'].map((b) => Math.abs(s[a] - s[b]))));
y += 4;
comps.push({ input: text(`Tests: a1/a2 same or neighbours: ${Math.abs(s.a1 - s.a2) <= 1 ? 'PASS' : 'FAIL'} (s${s.a1}, s${s.a2})   ·   b1/b2: ${Math.abs(s.b1 - s.b2) <= 1 ? 'PASS' : 'FAIL'} (s${s.b1}, s${s.b2})   ·   a vs b at least 3 apart: ${gap >= 3 ? 'PASS' : 'FAIL'} (${gap} apart)`, W - 2 * PAD, 15, '#bfe8a0', 600), left: PAD, top: y });
y += 30;

// the ΔE table
const order = Object.keys(edges).filter((k) => /^(a1|a2|b1|b2)_/.test(k));
if (order.length) {
  comps.push({ input: text('ΔE (CIE76) across the edge of his face: mean Lab of the drawn pixels just inside vs just outside, at cheek, lower cheek, jaw and temple points', W - 2 * PAD, 15, '#fff', 600), left: PAD, top: y + 8 });
  y += HEAD;
  for (const l of [
    'per point: what his face adds to the step, unlit (the skin\'s own colour as the camera sees it), against the default head in the same swatch. Aim: under 4.',
    'step: the whole step with his face, unlit; default: the same step on the default head in that swatch (our own skin changes there too: redder by the ears).',
    'lit: what his face adds to the step as drawn, with the light. Points the camera cannot see (under the jaw, the far side) are left out.',
  ]) { comps.push({ input: text(l, W - 2 * PAD, 12.5, '#aaa'), left: PAD, top: y }); y += 19; }
  y += 6;
  const names = [...new Set(order.flatMap((k) => Object.keys(added(k, false) || {})))];
  const head = ['shot', ...names, 'mean', 'step', 'default', 'lit'];
  const cw = Math.floor((W - 2 * PAD) / head.length);
  const widths = head.map((h, i) => (i === 0 ? cw + 30 : cw - Math.ceil(30 / (head.length - 1))));
  line(head, widths, '#9ad', 600);
  for (const k of order) {
    const u = added(k, false) || {}, b = edges[baseKey(k)];
    line([k, ...names.map((n) => (u[n] != null ? u[n] : '–')), mean(u) ?? '–', edges[k].meanUnlit ?? '–', b ? b.meanUnlit : '–', mean(added(k, true)) ?? '–'], widths, '#ddd', 400);
  }
}
await sharp({ create: { width: W, height: y + PAD, channels: 3, background: '#141416' } }).composite(comps).png().toFile(OUT);
console.log('face sheet', OUT, W, 'x', y + PAD);
