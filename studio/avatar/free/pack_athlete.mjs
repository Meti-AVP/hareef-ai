// Convert the Blender glb (chest-up athlete) into the compact mesh format the avatar page reads:
//   { meshes: [{ name, pos: base64 Int16 (quantised to bbox), nrm: base64 Int8, idx: base64 Uint16|Uint32, box }] }
//   node pack_athlete.mjs assets/athlete_neutral.glb assets/athlete_neutral.mesh.json
import fs from 'node:fs';

const [, , inFile, outFile] = process.argv;
const buf = fs.readFileSync(inFile);
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString());
const binStart = 20 + jsonLen + 8;
const bin = buf.subarray(binStart);
const COMP = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessor(i) {
  const a = gltf.accessors[i], bv = gltf.bufferViews[a.bufferView];
  const T = COMP[a.componentType];
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const n = a.count * NUM[a.type];
  const copy = new T(n);
  const src = new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * T.BYTES_PER_ELEMENT));
  copy.set(src);
  return copy;
}
const b64 = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString('base64');
const meshes = [];
for (const node of gltf.nodes) {
  if (node.mesh == null) continue;
  const m = gltf.meshes[node.mesh];
  for (const prim of m.primitives) {
    const P = accessor(prim.attributes.POSITION), Nn = accessor(prim.attributes.NORMAL), I = accessor(prim.indices);
    const t = node.translation || [0, 0, 0];
    for (let k = 0; k < P.length; k += 3) { P[k] += t[0]; P[k + 1] += t[1]; P[k + 2] += t[2]; }
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < P.length; k++) { lo[k % 3] = Math.min(lo[k % 3], P[k]); hi[k % 3] = Math.max(hi[k % 3], P[k]); }
    const q = new Int16Array(P.length);
    for (let k = 0; k < P.length; k++) { const c = k % 3; q[k] = Math.round(((P[k] - lo[c]) / (hi[c] - lo[c] || 1)) * 65535 - 32768); }
    const nq = new Int8Array(Nn.length);
    for (let k = 0; k < Nn.length; k++) nq[k] = Math.round(Nn[k] * 127);
    const idx = P.length / 3 < 65536 ? Uint16Array.from(I) : Uint32Array.from(I);
    meshes.push({ name: node.name, count: P.length / 3, box: { lo, hi }, pos: b64(q), nrm: b64(nq), idx: b64(idx), idx32: idx instanceof Uint32Array });
    console.log(node.name, P.length / 3, 'verts', I.length / 3, 'tris', 'box', lo.map((x) => x.toFixed(3)), hi.map((x) => x.toFixed(3)));
  }
}
fs.writeFileSync(outFile, JSON.stringify({ meshes }));
console.log('wrote', outFile, fs.statSync(outFile).size, 'bytes');
