// Identity score of the renders, fully local (YuNet + SFace via ../face.mjs).
//   node score.mjs [tag]    -> out/scores[_tag].json and a printed table
// For person A: avatar built from a1, scored against a2 (a photo the builder never saw).
// match % = cos(render, a2) / cos(a1, a2): how close the avatar is to the person, relative to two real photos of him.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { embed, cosine } from '../face.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out'), VAL = path.join(HERE, '..', 'validate');
const tag = process.argv[2] ? '_' + process.argv[2] : '';
const VIEWS = ['front', 'q3', 't-30', 't-15', 't0', 't15', 't30', 'pv'];
const people = [['A', 'a1', 'a2'], ['B', 'b1', 'b2']];
const rows = [], out = {};
for (const [who, src, check] of people) {
  const eSrc = await embed(path.join(VAL, src + '.jpg')), eChk = await embed(path.join(VAL, check + '.jpg'));
  const ceiling = cosine(eSrc.vector, eChk.vector);
  out[who] = { ceiling, views: {} };
  for (const v of VIEWS) {
    const f = path.join(OUT, `${src}${tag}_${v}.png`);
    if (!fs.existsSync(f)) continue;
    const e = await embed(f);
    if (!e) { out[who].views[v] = { face: false }; rows.push([who, v, 'no face found', '', '', '']); continue; }
    const vsCheck = cosine(e.vector, eChk.vector), vsSrc = cosine(e.vector, eSrc.vector);
    const match = vsCheck / ceiling;
    out[who].views[v] = { vsCheck, vsSrc, match, detScore: e.score };
    rows.push([who, v, vsCheck.toFixed(3), vsSrc.toFixed(3), (match * 100).toFixed(0) + '%', e.score.toFixed(2)]);
  }
}
// impostor check: A's avatar against B's check photo and vice versa (should be low)
for (const [who, src, , other] of [['A', 'a1', 'a2', 'b2'], ['B', 'b1', 'b2', 'a2']]) {
  const f = path.join(OUT, `${src}${tag}_front.png`);
  if (!fs.existsSync(f)) continue;
  const e = await embed(f), eo = await embed(path.join(VAL, other + '.jpg'));
  if (e && eo) out[who].impostorFront = cosine(e.vector, eo.vector);
}
fs.writeFileSync(path.join(OUT, `scores${tag}.json`), JSON.stringify(out, null, 1));
console.log('person view   vs-held-out vs-input match  det');
for (const r of rows) console.log(r.map((x, i) => String(x).padEnd([7, 6, 12, 9, 7, 5][i])).join(' '));
for (const who of Object.keys(out)) console.log(who, 'ceiling cos(input, held-out) =', out[who].ceiling.toFixed(3), ' impostor front =', out[who].impostorFront?.toFixed(3));
