// Skin tone on the four public-domain validation cut-outs, in node (no browser): tone_core.measure on each photo,
// then on the same photo under other light (a warm and a cool cast, darker, brighter), which must not move the swatch.
//   node tone_test.mjs [--json out.json]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('d:/fotmob/studio/node_modules/sharp');
const mod = { exports: {} };
new Function('module', fs.readFileSync(new URL('./tone_core.js', import.meta.url), 'utf8'))(mod);
const T = mod.exports;
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const srgb = (v) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)));
// other light: per-channel gains in linear RGB (a cast) and an exposure
const LIGHTS = { warm: [1.15, 1, 0.72], cool: [0.88, 1, 1.18], dark: [0.6, 0.6, 0.6], bright: [1.25, 1.25, 1.25] };
function relight(data, g) {
  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) for (let c = 0; c < 3; c++) out[i + c] = srgb(lin(data[i + c]) * g[c]);
  return out;
}
const rows = [];
for (const id of ['a1', 'a2', 'b1', 'b2']) {
  const { data, info } = await sharp(`d:/fotmob/studio/photo/out/cut_${id}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pts = JSON.parse(fs.readFileSync(`out/faces/${id}.json`, 'utf8')).points;
  const m = T.measure(data, info.width, info.height, pts);
  const other = {};
  for (const [k, g] of Object.entries(LIGHTS)) { const r = T.measure(relight(data, g), info.width, info.height, pts); other[k] = r ? [r.swatch, r.ita, r.refFrom] : null; }
  rows.push({ id, ...m, other });
  console.log(id, JSON.stringify(m), '\n   other light:', JSON.stringify(other));
}
console.log('swatches', T.SWATCHES.map((s) => `${s.id}:${s.en} ${s.lab} ita ${s.ita} ${s.hex}`).join(' | '));
const sw = Object.fromEntries(rows.map((r) => [r.id, r.swatch]));
const gap = Math.min(...['a1', 'a2'].flatMap((a) => ['b1', 'b2'].map((b) => Math.abs(sw[a] - sw[b]))));
console.log(`a1/a2 ${Math.abs(sw.a1 - sw.a2) <= 1 ? 'PASS' : 'FAIL'} (${sw.a1}, ${sw.a2})  b1/b2 ${Math.abs(sw.b1 - sw.b2) <= 1 ? 'PASS' : 'FAIL'} (${sw.b1}, ${sw.b2})  a vs b ${gap >= 3 ? 'PASS' : 'FAIL'} (${gap} apart)`);
const i = process.argv.indexOf('--json');
if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(rows, null, 1));
