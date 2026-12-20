// Build the template head (MakeHuman hm08 base mesh, CC0) for the free on-device avatar.
//   node build_template.mjs  ->  assets/head_template.json
// Young male mix (teen-leaning), head + neck only, neck squeezed into a tube below the jaw so it slides into the
// athlete's collar, eyeballs replaced by smooth spheres. Units: metres, Y up, face looking +Z.
import fs from 'node:fs';
import path from 'node:path';
import { parseObj, applyTarget } from './mhlib.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const { v, vt, faces } = parseObj();
// Egyptian teen-leaning young male: mostly "young" (25 y) with some "child" (11 y); mixed ancestry weights.
const MIX = [['caucasian-male-young', 0.4], ['african-male-young', 0.25], ['asian-male-young', 0.1], ['caucasian-male-child', 0.12], ['african-male-child', 0.08], ['asian-male-child', 0.05]];
for (const [n, w] of MIX) applyTarget(v, n, w);

const CUT = 5.62;      // keep the body above this height (MH decimetres)
const TUBE = 6.04;     // below this, the neck is squeezed to a tube
const S = 0.1;         // decimetres -> metres

// head faces: body group, all vertices above CUT; triangulate quads
const used = new Map();
const pos = [], uv = [], idx = [];
const vid = (vi, ti) => {
  const key = vi; // share vertices across uv seams (we use our own projection, MH uv kept for reference only)
  if (used.has(key)) return used.get(key);
  const n = pos.length / 3;
  pos.push(v[vi][0], v[vi][1], v[vi][2]);
  uv.push(ti >= 0 ? vt[ti][0] : 0, ti >= 0 ? vt[ti][1] : 0);
  used.set(key, n);
  return n;
};
for (const f of faces) {
  if (f.g !== 'body') continue;
  if (!f.v.every((i) => v[i][1] > CUT)) continue;
  const ids = f.v.map((vi, k) => vid(vi, f.t[k]));
  for (let k = 1; k + 1 < ids.length; k++) idx.push(ids[0], ids[k], ids[k + 1]);
}
const N = pos.length / 3;

// neck tube: ellipse of the neck at TUBE height
const ring = [];
for (let i = 0; i < N; i++) if (Math.abs(pos[i * 3 + 1] - TUBE) < 0.04) ring.push([pos[i * 3], pos[i * 3 + 2]]);
const cx = 0, cz = (Math.min(...ring.map((p) => p[1])) + Math.max(...ring.map((p) => p[1]))) / 2;
const rx = Math.max(...ring.map((p) => Math.abs(p[0] - cx))), rz = (Math.max(...ring.map((p) => p[1])) - Math.min(...ring.map((p) => p[1]))) / 2;
for (let i = 0; i < N; i++) {
  const y = pos[i * 3 + 1];
  if (y >= TUBE) continue;
  const dx = pos[i * 3] - cx, dz = pos[i * 3 + 2] - cz;
  const a = Math.atan2(dz / rz, dx / rx);
  // a slight flare just under the jaw, then a taper so the cut edge always ends inside the athlete's neck
  const d = TUBE - y, fl = d <= 0.12 ? 1 + 0.6 * d : 1.072 - 0.6 * (d - 0.12);
  const er = Math.hypot(rx * Math.cos(a), rz * Math.sin(a)) * fl;
  const r = Math.hypot(dx, dz);
  const t = Math.min(1, (TUBE - y) / 0.15);
  if (r > er) {
    const k = 1 + (er / r - 1) * t;
    pos[i * 3] = cx + dx * k; pos[i * 3 + 2] = cz + dz * k;
  }
}

// eyeballs: centre/radius from the MH eye helpers, rebuilt as smooth UV spheres (pupil looks +Z)
const eyes = [];
for (const g of ['helper-r-eye', 'helper-l-eye']) {
  const s = new Set(); for (const f of faces) if (f.g === g) f.v.forEach((i) => s.add(i));
  const q = [...s].map((i) => v[i]);
  const c = [0, 1, 2].map((k) => q.reduce((a, p) => a + p[k], 0) / q.length);
  const r = q.reduce((a, p) => a + Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), 0) / q.length;
  eyes.push({ c: c.map((x) => x * S), r: r * S });
}

// compact: Int16 positions quantised in the bounding box, Uint16 indices (base64)
const P = pos.map((x) => x * S);
const lo = [0, 1, 2].map((c) => Math.min(...P.filter((_, i) => i % 3 === c)));
const hi = [0, 1, 2].map((c) => Math.max(...P.filter((_, i) => i % 3 === c)));
const q = new Int16Array(P.length);
for (let i = 0; i < P.length; i++) { const c = i % 3; q[i] = Math.round(((P[i] - lo[c]) / (hi[c] - lo[c])) * 65535 - 32768); }
const b64 = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString('base64');
const out = {
  note: 'MakeHuman hm08 base mesh (CC0, released Sept 2020) head+neck, young-male mix; metres, Y up, +Z forward',
  mix: MIX, cut: CUT * S, tube: TUBE * S, neck: { cx: cx * S, cz: cz * S, rx: rx * S, rz: rz * S },
  mesh: { name: 'head', box: { lo, hi }, pos: b64(q), idx: b64(Uint16Array.from(idx)), idx32: false }, eyes,
};
const ys = []; for (let i = 0; i < N; i++) ys.push(pos[i * 3 + 1] * S);
console.log('verts', N, 'tris', idx.length / 3, 'y', Math.min(...ys).toFixed(3), Math.max(...ys).toFixed(3), 'neck', out.neck, 'eyes', eyes.map((e) => e.c.map((x) => x.toFixed(3)).join(',') + ' r' + e.r.toFixed(4)));
fs.mkdirSync(path.join(HERE, 'assets'), { recursive: true });
fs.writeFileSync(path.join(HERE, 'assets/head_template.json'), JSON.stringify(out));
