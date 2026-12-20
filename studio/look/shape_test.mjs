// The shape fit offline (node): per validation photo, how far his shape is from ours and from each other's.
//   node shape_test.mjs [--json out.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
// shape_core.js is plain ES2017 with a CommonJS export (this folder's .js are ES modules to node)
const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(HERE, 'shape_core.js'), 'utf8'))(mod);
export const Shape = mod.exports;
export function loadCal() {
  const c = JSON.parse(fs.readFileSync(path.join(HERE, 'face_calib.json'), 'utf8'));
  const r = JSON.parse(fs.readFileSync(path.join(HERE, 'face_ref.json'), 'utf8'));
  return { p: c.lm.flatMap((l) => l.p), mp: { points: r.points, z: r.z, size: r.size || 2 * r.half, matrix: r.matrix, blend: r.blend } };
}
const cal = loadCal();
const ids = ['a1', 'a2', 'b1', 'b2'];
const F = {};
for (const id of ids) {
  const f = JSON.parse(fs.readFileSync(path.join(HERE, 'out/faces', id + '.json'), 'utf8'));
  const r = Shape.fit(f, cal);
  F[id] = r;
  console.log(id, JSON.stringify(r.stats));
}
// his shape against each other's: the trusted landmarks' shape vectors (x, y; z at ZTRUST), mm
const g = Shape.groups(cal);
console.log('pairwise shape distance (mean mm over trusted landmarks, both weights)');
for (const a of ids) {
  const row = ids.map((b) => {
    let s = 0, w = 0;
    for (let i = 0; i < 478; i++) {
      const wi = Math.min(F[a].align.w[i], F[b].align.w[i]);
      if (!wi) continue;
      const D1 = F[a].align.D, D2 = F[b].align.D;
      s += wi * Math.hypot(D1[3 * i] - D2[3 * i], D1[3 * i + 1] - D2[3 * i + 1], 0.4 * (D1[3 * i + 2] - D2[3 * i + 2])); w += wi;
    }
    return ((s / w) * 1000).toFixed(2);
  });
  console.log(a, row.join('  '));
}
// per part, mean move (mm) of each photo
const parts = Object.keys(Shape.PARTS);
for (const id of ids) {
  const D = F[id].align.D, acc = {};
  for (let i = 0; i < 478; i++) { const k = g[i]; (acc[k] = acc[k] || [0, 0, 0, 0]); acc[k][0] += D[3 * i]; acc[k][1] += D[3 * i + 1]; acc[k][2] += D[3 * i + 2]; acc[k][3]++; }
  console.log(id, parts.map((k) => k + ' ' + [0, 1, 2].map((j) => ((acc[k][j] / acc[k][3]) * 1000).toFixed(1)).join(',')).join(' | '));
}
