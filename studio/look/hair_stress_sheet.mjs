// The hair colour stress sheet -> d:/fotmob/studio/out/look/hair_stress_sheet.png
//   node hair_stress.mjs --json --thumbs && node hair_stress_sheet.mjs
// Rows: the four validation photos; columns: the light variants; under each: the colour picked now and the colour
// the proposed rule picks (a chip in the preset's own colour, red frame where it is wrong for that man).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const load = (f) => { const m = { exports: {} }; new Function('module', 'Buffer', fs.readFileSync(path.join(HERE, f), 'utf8'))(m, Buffer); return m.exports; };
const Hair = load('hair_core.js');
const HEX = Object.fromEntries(Hair.COLORS.map((c) => [c.key, c.hex]));
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'out/hair/stress.json'), 'utf8'));
const TRUTH = { a1: 'black', a2: 'black', b1: 'grey', b2: 'grey' };
const ids = Object.keys(S), variants = Object.keys(S.a1);
const T = 150, CW = T + 10, PAD = 16, LW = 60, HEADH = 56, CH = T + 62;
const W = PAD + LW + variants.length * CW + PAD, H = PAD + 40 + HEADH + ids.length * CH + 70;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svg = [];
const txt = (x, y, s, o = {}) => svg.push(`<text x="${x}" y="${y}" font-family="Segoe UI,Arial" font-size="${o.size || 13}" font-weight="${o.b ? 700 : 400}" fill="${o.c || '#1d1d1f'}" text-anchor="${o.a || 'start'}">${esc(s)}</text>`);
txt(PAD, PAD + 18, 'Hair colour under phone-photo light: now (hair_core.js) vs proposed (skin-relative grey test, darker-half check, brows when the mask is too small)', { size: 17, b: true });
txt(PAD, PAD + 38, 'a1, a2: black hair. b1, b2: grey hair. Red frame = wrong for that man. Simulated in linear RGB on the public-domain validation cut-outs (look/hair_stress.mjs).', { size: 13, c: '#555' });
const y0 = PAD + 40;
variants.forEach((v, c) => txt(PAD + LW + c * CW + T / 2, y0 + 30, v, { a: 'middle', b: true }));
const comp = [];
const chip = (x, y, key, label, wrong) => {
  const hx = key && HEX[key.split(' ')[0]] ? HEX[key.split(' ')[0]] : '#ffffff';
  svg.push(`<rect x="${x}" y="${y}" width="16" height="16" rx="8" fill="${hx}" stroke="${wrong ? '#e0245e' : '#999'}" stroke-width="${wrong ? 3 : 1}"/>`);
  txt(x + 22, y + 13, label + ' ' + key.replace(' -> black (default)', ' (none: black)'), { size: 12, c: wrong ? '#e0245e' : '#1d1d1f', b: wrong });
};
ids.forEach((id, r) => {
  const y = y0 + HEADH + r * CH;
  txt(PAD, y + T / 2, id, { size: 18, b: true });
  variants.forEach((v, c) => {
    const x = PAD + LW + c * CW, e = S[id][v];
    comp.push({ input: path.join(HERE, 'out/hair/stress', `${id}_${v.replace(/[^\w]+/g, '_')}.png`), left: x, top: y });
    const now = e.color.startsWith('null') ? 'black (default)' : e.color;
    chip(x, y + T + 6, e.color.startsWith('null') ? 'black' : e.color, 'now', now.split(' ')[0] !== TRUTH[id]);
    chip(x, y + T + 30, e.proposed, 'new', e.proposed !== TRUTH[id]);
  });
});
const count = (k) => ids.reduce((s, id) => s + variants.filter((v) => (k === 'now' ? (S[id][v].color.startsWith('null') ? 'black' : S[id][v].color) : S[id][v].proposed) !== TRUTH[id]).length, 0);
txt(PAD, H - 40, `Wrong: now ${count('now')} of ${ids.length * variants.length}, proposed ${count('new')} of ${ids.length * variants.length}. The proposed fallback reads his eyebrows when the mask is too small: right for teenagers (brows ~ hair), wrong for these grey-haired adults (darker brows).`, { size: 14, b: true });
txt(PAD, H - 18, 'Not tested here (no such public-domain photos): brown, blonde and auburn hair. The warm presets keep today\'s rule apart from the darker-half check.', { size: 13, c: '#555' });
const out = 'd:/fotmob/studio/out/look/hair_stress_sheet.png';
await sharp({ create: { width: W, height: H, channels: 4, background: '#f5f5f7' } })
  .composite([...comp, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg.join('')}</svg>`), left: 0, top: 0 }]).png().toFile(out);
console.log('wrote', out, W + 'x' + H, 'wrong now', count('now'), 'proposed', count('new'));
