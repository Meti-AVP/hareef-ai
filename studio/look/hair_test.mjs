// hair_core.js on the validation cut-outs, in node (no browser): his hair colour and the suggested cut, with the
// measures behind them. Needs out/hair/<id>.json from hair_masks.mjs (the photo engine's own landmarks and hair mask).
//   node hair_test.mjs [a1 a2 b1 b2] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
// plain ES2017 files with a CommonJS export (this folder is ES modules): evaluated the way pack_look.mjs does
const load = (f) => { const m = { exports: {} }; new Function('module', 'Buffer', fs.readFileSync(path.join(HERE, f), 'utf8'))(m, Buffer); return m.exports; };
const Tone = load('tone_core.js');
const Hair = load('hair_core.js');
const args = process.argv.slice(2);
const ids = args.filter((a) => !a.startsWith('--'));
const out = {};
for (const id of ids.length ? ids : ['a1', 'a2', 'b1', 'b2']) {
  const f = JSON.parse(fs.readFileSync(path.join(HERE, 'out/hair', id + '.json'), 'utf8'));
  const { data, info } = await sharp(`d:/fotmob/studio/photo/out/cut_${id}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const tone = Tone.measure(data, info.width, info.height, f.points);
  const r = Hair.measure(data, info.width, info.height, f.points, f.hair, tone ? tone.gains : null);
  out[id] = { tone: tone && { swatch: tone.swatch, gains: tone.gains, from: tone.refFrom }, ...r };
  console.log(id, 'colour', r.color != null ? Hair.COLORS[r.color].key : '-', 'lab', JSON.stringify(r.lab), 'margin', r.colorMargin, 'n', r.n, '| style', r.style, JSON.stringify(r.feats), '|', r.why, '| wb', tone && tone.refFrom, JSON.stringify(tone && tone.gains));
}
if (args.includes('--json')) fs.writeFileSync(path.join(HERE, 'out/hair/auto.json'), JSON.stringify(out, null, 1));
