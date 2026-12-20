// The hair sheet: the seven hair colours on the player (Pearl and Night), the four public-domain validation photos with
// the colour and cut the player takes from each (and why), and the app's Hair tab with both rows in both looks.
//   node hair_auto_sheet.mjs   (after page_test.mjs -> out/hair_auto, hair_test.mjs --json -> out/hair/auto.json,
//                               app_shots.mjs -> out/app/hair_night.png, out/app/hair_pearl.png)
//   -> d:/fotmob/studio/out/look/hair_auto_sheet.png
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = 'd:/fotmob/studio/out/look/hair_auto_sheet.png';
const load = (f) => { const m = { exports: {} }; new Function('module', 'Buffer', fs.readFileSync(path.join(HERE, f), 'utf8'))(m, Buffer); return m.exports; };
const Hair = load('hair_core.js');
const AUTO = JSON.parse(fs.readFileSync(path.join(HERE, 'out/hair/auto.json'), 'utf8'));
const NAMES = { fade_crop: 'Fade', curly_top: 'Curly top', buzz: 'Buzz', medium_curls: 'Curls', wavy_medium: 'Wavy', slick_back: 'Slick back' };
const BG = { night: '#0B0D0B', pearl: '#F3F1EC' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function svg(w, h, items) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` + items.map((t) => t.r
    ? `<rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="${t.rx || 0}" fill="${t.c}" stroke="${t.st || 'none'}" stroke-width="${t.sw || 0}"/>`
    : `<text x="${t.x}" y="${t.y}" font-family="Segoe UI, Arial" font-size="${t.s || 16}" fill="${t.c || '#E9EEEA'}" font-weight="${t.b ? 600 : 400}" text-anchor="${t.a || 'start'}">${esc(t.t)}</text>`).join('') + '</svg>');
}
/** a still (640 square, transparent), the head cropped, on a look's backdrop */
async function head(file, look, size) {
  const img = await sharp(path.join(HERE, 'out/hair_auto', file)).extract({ left: 130, top: 60, width: 380, height: 380 }).resize(size, size).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: BG[look] } }).composite([{ input: img }]).png().toBuffer();
}
/** his photo, the head and shoulders, the same framing as the stills (eyes level, the face's height) */
async function photo(id, size) {
  const f = JSON.parse(fs.readFileSync(path.join(HERE, 'out/hair', id + '.json'), 'utf8'));
  const P = (k) => [f.points[2 * k] * f.w, f.points[2 * k + 1] * f.h];
  const fh = Math.hypot(P(10)[0] - P(152)[0], P(10)[1] - P(152)[1]);
  const s = Math.round(fh * 2.3), cx = (P(234)[0] + P(454)[0]) / 2, cy = (P(10)[1] + P(152)[1]) / 2 - fh * 0.12;
  const pad = s;
  const big = await sharp(`d:/fotmob/studio/photo/out/cut_${id}.png`).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 128, g: 128, b: 128, alpha: 0 } }).png().toBuffer();
  const crop = await sharp(big).extract({ left: Math.round(cx - s / 2 + pad), top: Math.round(cy - s / 2 + pad), width: s, height: s }).resize(size, size).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: '#2A2D2A' } }).composite([{ input: crop }]).png().toBuffer();
}

const W = 1900, layers = [];
let y = 0;
layers.push({ input: svg(W, 92, [
  { x: 20, y: 40, t: 'HAREEF hair: the colour and the cut from his card photo (on the phone)', s: 28, b: 1 },
  { x: 20, y: 70, t: 'Seven natural colours, one colour each (the hair cards\' own grey texture keeps the root-to-tip and strand variation under it). The photo engine\'s Hair segmenter (no new model) gives the mask round his head;', s: 15, c: '#A9B3AB' },
  { x: 20, y: 89, t: 'his hair\'s pixels, white-balanced on his eye whites and teeth like his skin, the middle band of lightness (no shine, no shadow), median Lab, snap; the cut from the mask\'s outline against his face.', s: 15, c: '#A9B3AB' },
]), left: 0, top: 0 });
y = 100;

/* 1. the seven colours */
const S1 = 236, G = 12;
layers.push({ input: svg(W, 34, [{ x: 20, y: 26, t: '1. The seven colours on the player (curly top, three-quarter): Pearl above, Night below', s: 19, b: 1, c: '#8FD8A0' }]), left: 0, top: y });
y += 38;
const colItems = [];
for (let k = 0; k < 7; k++) {
  const x = 20 + k * (S1 + G);
  layers.push({ input: await head(`col_pearl_${k}.png`, 'pearl', S1), left: x, top: y });
  layers.push({ input: await head(`col_night_${k}.png`, 'night', S1), left: x, top: y + S1 + 6 });
  const c = Hair.COLORS[k];
  colItems.push({ r: 1, x: x + 4, y: 8, w: 22, h: 22, rx: 11, c: c.hex, st: '#FFFFFF66', sw: 1 }, { x: x + 34, y: 25, t: `${c.en}`, s: 16, b: 1 }, { x: x + 34, y: 45, t: `${c.hex}  photo Lab ${c.proto.join(', ')}`, s: 12, c: '#A9B3AB' });
}
y += 2 * S1 + 10;
layers.push({ input: svg(W, 56, colItems), left: 0, top: y });
y += 64;

/* 2. the four photos */
const S2 = 230;
layers.push({ input: svg(W, 34, [{ x: 20, y: 26, t: '2. The four validation photos (public domain; a1, a2 one man, b1, b2 another): what the player takes from each, and why', s: 19, b: 1, c: '#8FD8A0' }]), left: 0, top: y });
y += 38;
const ids = ['a1', 'a2', 'b1', 'b2'];
for (let i = 0; i < 4; i++) {
  const id = ids[i], a = AUTO[id], col = Hair.COLORS[a.color];
  const x0 = 20 + (i % 2) * 940, y0 = y + Math.floor(i / 2) * (S2 + 16);
  layers.push({ input: await photo(id, S2), left: x0, top: y0 });
  layers.push({ input: await head(`auto_${id}_f.png`, 'night', S2), left: x0 + S2 + 8, top: y0 });
  layers.push({ input: await head(`auto_${id}_q.png`, 'pearl', S2), left: x0 + 2 * (S2 + 8), top: y0 });
  const tx = x0 + 3 * (S2 + 8) + 4, f = a.feats;
  layers.push({ input: svg(230, S2, [
    { x: 0, y: 24, t: id, s: 22, b: 1 },
    { r: 1, x: 0, y: 38, w: 20, h: 20, rx: 10, c: col.hex, st: '#FFFFFF66', sw: 1 },
    { x: 28, y: 54, t: col.en, s: 17, b: 1, c: '#8FD8A0' },
    { x: 0, y: 76, t: `hair Lab ${a.lab.map((v) => Math.round(v)).join(', ')}`, s: 13, c: '#CFD6D0' },
    { x: 0, y: 94, t: `${a.family}, margin ${a.colorMargin}`, s: 13, c: '#A9B3AB' },
    { x: 0, y: 112, t: `white balance: ${a.tone.from}`, s: 13, c: '#A9B3AB' },
    { x: 0, y: 140, t: NAMES[a.style], s: 17, b: 1, c: '#8FD8A0' },
    { x: 0, y: 160, t: `hair ${Math.round(f.amount * 100)}% of the face above the eyes`, s: 13, c: '#CFD6D0' },
    { x: 0, y: 178, t: `sides ${f.side}, below eyes ${f.low}`, s: 13, c: '#A9B3AB' },
    { x: 0, y: 196, t: `outline bumps ${f.rough} (curly > 0.011)`, s: 13, c: '#A9B3AB' },
  ]), left: tx, top: y0 });
}
y += 2 * (S2 + 16) + 6;
layers.push({ input: svg(W, 44, [
  { x: 20, y: 18, t: 'Colour: both men snap the same in both photos (a: black, b: grey). Cut lines are drawn from our own six cuts rendered and read the same way (buzz 24% hair above the eyes, fade 27%, curls\' outline bumps 0.014-0.017);', s: 14, c: '#A9B3AB' },
  { x: 20, y: 37, t: 'our cuts differ little in outline, so for short hair the cut is a fair guess: a1 (the shorter crop) reads buzz, a2 fade; b1 fade, b2 (fuller on top) slick back. He can change both; picking the marked one goes back to the suggestion.', s: 14, c: '#A9B3AB' },
]), left: 0, top: y });
y += 52;

/* 3. the Hair tab */
const shots = [['hair_night.png', 'Night: a new card photo (a2)'], ['hair_pearl.png', 'Pearl: a photo saved before, refitted'], ['hair_pearl_grey_pick.png', 'Pearl: he picks grey']].filter(([f]) => fs.existsSync(path.join(HERE, 'out/app', f)));
if (shots.length) {
  layers.push({ input: svg(W, 34, [{ x: 20, y: 26, t: '3. The Hair tab in the app (web preview from Metro): the six cuts, the seven colours; the suggestion marked (sparkle on the cut, dot on the colour)', s: 19, b: 1, c: '#8FD8A0' }]), left: 0, top: y });
  y += 40;
  const SH = 860, SW = Math.round((SH * 393) / 852);
  for (let i = 0; i < shots.length; i++) {
    const img = await sharp(path.join(HERE, 'out/app', shots[i][0])).resize(SW, SH).png().toBuffer();
    layers.push({ input: img, left: 20 + i * (SW + 30), top: y });
    layers.push({ input: svg(SW, 30, [{ x: 0, y: 22, t: shots[i][1] + (shots[i][2] || ''), s: 16, b: 1 }]), left: 20 + i * (SW + 30), top: y + SH + 4 });
  }
  const extra = fs.existsSync(path.join(HERE, 'out/app/notes.json')) ? JSON.parse(fs.readFileSync(path.join(HERE, 'out/app/notes.json'), 'utf8')) : [];
  layers.push({ input: svg(W - (20 + shots.length * (SW + 30)), SH, extra.map((t, k) => ({ x: 0, y: 24 + k * 22, t, s: 14, c: k === 0 ? '#E9EEEA' : '#A9B3AB', b: k === 0 }))), left: 20 + shots.length * (SW + 30), top: y });
  y += SH + 44;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await sharp({ create: { width: W, height: y, channels: 4, background: '#0B0D0B' } }).composite(layers).png().toFile(OUT);
console.log(OUT, W + 'x' + y);
