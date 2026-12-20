// The hair physics strip: frames from page_test.mjs strips (out/hair_physics: <name>_NN.png, 0.1 s apart), each
// cropped around his head (found by its skin), in rows: before (the first hair motion, one spring for the whole cut)
// and after (a chain per card), for the celebration (medium_curls, wavy_medium), a turntable flick (curly_top) and
// a run-in (wavy_medium).
//   node hair_strip.mjs [--in out/hair_physics] [--out d:/fotmob/studio/out/look/hair_physics_strip.png]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const IN = path.resolve(HERE, opt('in', 'out/hair_physics'));
const OUT = opt('out', 'd:/fotmob/studio/out/look/hair_physics_strip.png');
const TILE = 250, LABEL = 250, CROP = 560;

/** the crop around his head: the top of the skin (forehead) and its middle */
async function headCrop(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let top = -1, sx = 0, n = 0;
  for (let y = 0; y < H && (top < 0 || y < top + 160); y++) {
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 3, r = data[p], g = data[p + 1], b = data[p + 2];
      if (r > 95 && r > g + 12 && g > b && r - b > 30 && r < 250) {
        if (top < 0) top = y;
        sx += x; n++;
      }
    }
  }
  const cx = n ? sx / n : W / 2;
  const left = Math.round(Math.max(0, Math.min(W - CROP, cx - CROP / 2)));
  const t = Math.round(Math.max(0, Math.min(H - CROP, (top < 0 ? 200 : top) - 230)));
  return sharp(file).extract({ left, top: t, width: CROP, height: CROP }).resize(TILE).png().toBuffer();
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (w, h, lines, o = {}) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
  lines.map((l, i) => `<text x="${o.x ?? 14}" y="${(o.y ?? 30) + i * (o.lh ?? 24)}" font-family="Segoe UI, Arial" font-size="${i === 0 ? (o.fs ?? 20) : (o.fs2 ?? 16)}" fill="${i === 0 ? '#F2F5F2' : '#9BA59D'}" font-weight="${i === 0 ? 600 : 400}">${esc(l)}</text>`).join('') +
  '</svg>');

const FR = [2, 4, 6, 8, 10, 12, 14, 16];
const sections = [
  { title: 'Celebration: medium_curls (curls bounce lock by lock)', rows: [['curls_before', 'before: one spring'], ['curls_after', 'after: a chain per card']], frames: FR },
  { title: 'Celebration: wavy_medium (wavy swings)', rows: [['wavy_before', 'before: one spring'], ['wavy_after', 'after: a chain per card']], frames: FR },
  { title: 'Turntable flick, 540 deg/s: curly_top (springs)', rows: [['flick_top_before', 'before: one spring'], ['flick_top_after', 'after: a chain per card']], frames: [0, 1, 2, 3, 4, 5, 6, 7] },
  { title: 'Run-in (test motion: runs in from 2.2 m, stops): wavy_medium', rows: [['run_wavy_before', 'before: one spring'], ['run_wavy_after', 'after: a chain per card']], frames: [2, 4, 6, 8, 10, 12, 13, 15] },
];
const HEAD = 44, W = LABEL + FR.length * TILE;
const layers = [];
let y = 0;
layers.push({ input: text(W, 70, ['HAREEF hair physics: before vs after', 'frames 0.1 s apart as numbered (seconds after the move starts); same clip, same camera; only the hair motion differs'], { y: 32, fs: 26, fs2: 16 }), left: 0, top: 0 });
y = 76;
for (const s of sections) {
  layers.push({ input: text(W, HEAD, [s.title], { y: 30, fs: 20 }), left: 0, top: y });
  y += HEAD;
  for (const [name, label] of s.rows) {
    layers.push({ input: text(LABEL, TILE, [label.split(':')[0], label.split(':')[1].trim()], { y: TILE / 2 - 6, fs: 20, fs2: 16 }), left: 0, top: y });
    for (let i = 0; i < s.frames.length; i++) {
      const f = path.join(IN, `${name}_${String(s.frames[i]).padStart(2, '0')}.png`);
      if (!fs.existsSync(f)) continue;
      layers.push({ input: await headCrop(f), left: LABEL + i * TILE, top: y });
      if (name.endsWith('before')) layers.push({ input: text(TILE, 26, [(s.frames[i] / 10).toFixed(1) + ' s'], { x: 8, y: 20, fs: 15 }), left: LABEL + i * TILE, top: y });
    }
    y += TILE;
  }
  y += 10;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await sharp({ create: { width: W, height: y, channels: 4, background: '#0B0D0B' } }).composite(layers).png().toFile(OUT);
console.log(OUT, W + 'x' + y);
