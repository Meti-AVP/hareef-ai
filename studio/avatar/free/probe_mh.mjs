// Print MakeHuman base mesh dimensions around the head (to choose the neck cut).
import { parseObj, applyTarget } from './mhlib.mjs';
const { v, faces } = parseObj();
for (const [n, w] of [['caucasian-male-young', 0.4], ['african-male-young', 0.25], ['asian-male-young', 0.1], ['caucasian-male-child', 0.12], ['african-male-child', 0.08], ['asian-male-child', 0.05]]) applyTarget(v, n, w);
const body = new Set(); for (const f of faces) if (f.g === 'body') f.v.forEach((i) => body.add(i));
const pts = [...body].map((i) => v[i]);
const ext = (k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))];
console.log('body verts', body.size, 'x', ext(0), 'y', ext(1), 'z', ext(2));
const top = ext(1)[1];
for (let y = top - 3.2; y < top; y += 0.1) {
  const ring = pts.filter((p) => Math.abs(p[1] - y) < 0.03 && Math.abs(p[0]) < 1.6);
  if (ring.length < 6) continue;
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[2]);
  console.log(y.toFixed(2), 'n', ring.length, 'w', (Math.max(...xs) - Math.min(...xs)).toFixed(2), 'zmin', Math.min(...zs).toFixed(2), 'zmax', Math.max(...zs).toFixed(2));
}
for (const g of ['helper-l-eye', 'helper-r-eye', 'helper-hair']) {
  const s = new Set(); for (const f of faces) if (f.g === g) f.v.forEach((i) => s.add(i));
  const q = [...s].map((i) => v[i]);
  console.log(g, s.size, 'faces', faces.filter((f) => f.g === g).length, 'y', Math.min(...q.map((p) => p[1])).toFixed(2), Math.max(...q.map((p) => p[1])).toFixed(2), 'x', Math.min(...q.map((p) => p[0])).toFixed(2), Math.max(...q.map((p) => p[0])).toFixed(2), 'z', Math.min(...q.map((p) => p[2])).toFixed(2), Math.max(...q.map((p) => p[2])).toFixed(2));
}
