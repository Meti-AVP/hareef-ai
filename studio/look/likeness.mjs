// How much the 3D head looks like the photo, measured, not judged by eye. Per validation photo (public domain, a1 a2
// of one man, b1 b2 of another): his head rendered front-on with his face (rest pose, long lens), the same Face
// Landmarker run on the render, the render's landmarks Procrustes-aligned (similarity: scale, turn, shift) to the
// photo's, and the NME: the mean landmark distance over the inter-ocular distance (outer eye corners), in %.
//   old  as before this round: the photo on our head shape, one colour field under it (opts shape false, clone false)
//   new  his fitted shape (shape_core.js) and his own colouring (gradient-domain cloning, face_core.js)
//   bare his fitted shape with our skin, no photo (what the shape alone says about who he is)
// The identity test: heads from a1, a2, b1, b2 against every photo (4 x 4): each photo must sit closer to its own
// man's heads than to the other man's.
//   HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-likeness -- node likeness.mjs [--out likeness] [--skip-shoot] [--skip-detect]
//        [--face '{"mouth":false}']   face_core options for the new heads (to see what a part of the colouring does)
//   -> out/<out>/*.png (renders: night and pearl, front and three-quarter), *.json (their landmarks), likeness.json
//   ... node likeness.mjs --ref   MediaPipe's reading of our default head as the app shows it (this portrait render:
//                                 rest pose, Night, the default hair, 16 degree lens, 0.30 m across), -> face_ref.json,
//                                 what the shape fit compares his photo with (then node pack_look.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const OUTN = opt('out', 'likeness');
const OUT = path.join(HERE, 'out', OUTN);
const SHAPE_OPTS = opt('shape', null); // a JSON of shape_core fit options to try (tuning)
const FACE_OPTS = opt('face', null); // a JSON of face_core options for the new heads (tests: {"mouth":false}, {"dome":false})
const IDS = ['a1', 'a2', 'b1', 'b2'];
const run = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: HERE, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(args.join(' ') + ' failed');
};

if (argv.includes('--ref')) {
  const D = path.join(HERE, 'out', 'likeness_ref');
  fs.rmSync(D, { recursive: true, force: true });
  fs.mkdirSync(D, { recursive: true });
  run(['page_test.mjs', '--out', D, 'state:{"look":"night"}', 'wait:400', 'still:ref,portrait,night,0']);
  run(['face_calib.mjs', '--detect', D]);
  const r = JSON.parse(fs.readFileSync(path.join(D, 'ref.json'), 'utf8'));
  if (!r) throw new Error('no face on the reference render');
  const out = { source: 'portrait render (likeness.mjs --ref): rest pose, night, fade_crop, fov 16, 0.30 m across', size: 0.3, points: r.points, z: r.z, blend: r.blend, matrix: r.matrix };
  fs.writeFileSync(path.join(HERE, 'face_ref.json'), JSON.stringify(out));
  console.log('face_ref.json from the portrait render; blend', Object.entries(r.blend).filter((e) => e[1] > 0.1).map((e) => e[0] + ' ' + e[1].toFixed(2)).join(', '));
  process.exit(0);
}
if (!argv.includes('--skip-shoot')) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const S = [];
  const nob = { ...(FACE_OPTS ? JSON.parse(FACE_OPTS) : {}), ...(SHAPE_OPTS ? { shapeOpts: JSON.parse(SHAPE_OPTS) } : {}) };
  const newOpts = Object.keys(nob).length ? ',' + JSON.stringify(nob) : '';
  // every head held the way every photo holds his (the measure: a turned or tilted photo against a square-on render
  // would count the pose as a difference), night; the sheet's front views are the ones at his own photo's pose
  for (const L of ['night', 'pearl']) {
    S.push(`state:{"look":"${L}"}`, 'wait:400');
    if (L !== 'night') S.push('face:off', 'wait:300');
    S.push(`still:none_${L}_q,portrait,${L},-35`);
    for (const p of IDS) if (L === 'night') S.push(`still:none_at_${p},portrait,${L},0,${p}`);
    for (const id of IDS) {
      // bare: his shape with our skin (no photo): what the shape alone tells about who he is
      for (const [kind, o] of [['old', ',{"shape":false,"clone":false}'], ['new', newOpts], ['bare', SHAPE_OPTS ? `,{"paint":false,"shapeOpts":${SHAPE_OPTS}}` : ',{"paint":false}']]) {
        if (kind === 'bare' && L !== 'night') continue;
        S.push(`face:${id}${o}`, 'wait:300', `still:${kind}_${id}_${L}_f,portrait,${L},0,${id}`, `still:${kind}_${id}_${L}_q,portrait,${L},-35`);
        if (L === 'night') for (const p of IDS) if (p !== id) S.push(`still:${kind}_${id}_at_${p},portrait,${L},0,${p}`);
      }
    }
  }
  run(['page_test.mjs', '--out', OUT, ...S]);
}
if (!argv.includes('--skip-detect')) run(['face_calib.mjs', '--detect', OUT]);

/* ---- the measure ------------------------------------------------------------------------------------------------ */
const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(HERE, 'shape_core.js'), 'utf8'))(mod);
const Shape = mod.exports;
const c = JSON.parse(fs.readFileSync(path.join(HERE, 'face_calib.json'), 'utf8'));
const groups = Shape.groups({ p: c.lm.flatMap((l) => l.p) });
const ALL = [...Array(468).keys()];
const STABLE = ALL.filter((i) => groups[i] !== 'mouth' && groups[i] !== 'lowcheek');
const px = (d) => { const P = []; for (let i = 0; i < 478; i++) P.push([d.points[2 * i] * d.w, d.points[2 * i + 1] * d.h]); return P; };
const faces = Object.fromEntries(IDS.map((id) => [id, JSON.parse(fs.readFileSync(path.join(HERE, 'out/faces', id + '.json'), 'utf8'))]));
const photo = Object.fromEntries(IDS.map((id) => [id, px(faces[id])]));
// expression-discounted: each landmark weighted by how much the expressions left it alone (shape_core's trust, from
// the blendshapes against our neutral head's: the smile, the squint, a lowered brow, an open jaw), the photo's and
// the head's (its face is painted from its own photo, smile and all): the product of the two
const refBlend = JSON.parse(fs.readFileSync(path.join(HERE, 'face_ref.json'), 'utf8')).blend;
const exprW = Object.fromEntries(IDS.map((id) => { const t = Shape.trust(faces[id].blend, refBlend); return [id, groups.map((g) => t[g] || 0)]; }));
const render = (n) => { const f = path.join(OUT, n + '.json'); if (!fs.existsSync(f)) return null; const d = JSON.parse(fs.readFileSync(f, 'utf8')); return d ? px(d) : null; };

/** similarity Procrustes (Umeyama, 2D) of A onto B over idx, then the mean distance over the IOD of B, in %;
 *  wt (optional, per landmark): both the fit and the mean weighted */
export function nme(A, B, idx, wt) {
  const W = (i) => (wt ? wt[i] : 1);
  let ax = 0, ay = 0, bx = 0, by = 0, n = 0;
  for (const i of idx) { const w = W(i); ax += w * A[i][0]; ay += w * A[i][1]; bx += w * B[i][0]; by += w * B[i][1]; n += w; }
  ax /= n; ay /= n; bx /= n; by /= n;
  let sxx = 0, sxy = 0, va = 0;
  for (const i of idx) {
    const w = W(i), x = A[i][0] - ax, y = A[i][1] - ay, u = B[i][0] - bx, v = B[i][1] - by;
    sxx += w * (x * u + y * v); sxy += w * (x * v - y * u); va += w * (x * x + y * y);
  }
  const th = Math.atan2(sxy, sxx), s = Math.hypot(sxx, sxy) / va, ct = Math.cos(th) * s, st = Math.sin(th) * s;
  const iod = Math.hypot(B[33][0] - B[263][0], B[33][1] - B[263][1]);
  let e = 0;
  for (const i of idx) {
    const x = A[i][0] - ax, y = A[i][1] - ay;
    e += W(i) * Math.hypot(ct * x - st * y + bx - B[i][0], st * x + ct * y + by - B[i][1]);
  }
  return (100 * e) / n / iod;
}
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
const SUBSETS = [['stable', STABLE, false], ['all', ALL, false], ['expr', ALL, true]];
const table = { stable: {}, all: {}, expr: {} };
for (const [k, idx, ew] of SUBSETS) {
  for (const id of IDS) {
    const none = render(`none_at_${id}`), old = render(`old_${id}_night_f`), nw = render(`new_${id}_night_f`), wt = ew ? exprW[id].map((w) => w * w) : null;
    table[k][id] = {
      default: none ? r2(nme(none, photo[id], idx, wt)) : null,
      old: old ? r2(nme(old, photo[id], idx, wt)) : null,
      new: nw ? r2(nme(nw, photo[id], idx, wt)) : null,
    };
  }
}
// identity: photo (rows) against heads (columns), old and new
const ident = {};
for (const kind of ['old', 'new', 'bare']) {
  for (const [k, idx, ew] of SUBSETS) {
    const M = {};
    for (const p of IDS) {
      M[p] = {};
      for (const h of IDS) { const R = render(h === p ? `${kind}_${h}_night_f` : `${kind}_${h}_at_${p}`); M[p][h] = R ? r2(nme(R, photo[p], idx, ew ? exprW[p].map((w, i) => w * exprW[h][i]) : null)) : null; }
    }
    // the test, without the photo's own head (that one is made from it): the head made from his other photo against
    // the other man's two heads. strict: nearer than both of them; mean: nearer than their mean
    const pass = IDS.map((p) => {
      const cross = IDS.find((h) => h[0] === p[0] && h !== p), other = IDS.filter((h) => h[0] !== p[0]).map((h) => M[p][h]);
      const otherMin = Math.min(...other), otherMean = other.reduce((a, b) => a + b, 0) / other.length;
      return { photo: p, cross: M[p][cross], otherMin, otherMean: r2(otherMean), ok: M[p][cross] < otherMin, okMean: M[p][cross] < otherMean };
    });
    ident[kind + '_' + k] = { M, pass, ok: pass.every((x) => x.ok), okMean: pass.every((x) => x.okMean), strict: pass.filter((x) => x.ok).length, mean: pass.filter((x) => x.okMean).length };
  }
}
const res = { subsets: { stable: STABLE.length, all: ALL.length, expr: 'all 468, weighted by the photo\'s expression trust' }, table, ident, shapeOpts: SHAPE_OPTS ? JSON.parse(SHAPE_OPTS) : null, faceOpts: FACE_OPTS ? JSON.parse(FACE_OPTS) : null };
fs.writeFileSync(path.join(OUT, 'likeness.json'), JSON.stringify(res, null, 1));
console.log('NME % (photo vs its own head, front, Procrustes-aligned; IOD = outer eye corners)');
for (const k of ['stable', 'all', 'expr']) {
  console.log(' ', k.padEnd(7), IDS.map((id) => `${id}: default ${table[k][id].default} old ${table[k][id].old} new ${table[k][id].new}`).join(' | '));
}
for (const key of Object.keys(ident)) {
  const I = ident[key];
  console.log('identity', key, 'strict', I.strict + '/4', 'mean', I.mean + '/4');
  console.log('        ' + IDS.map((h) => ('head ' + h).padStart(9)).join(''));
  for (const p of IDS) { const q = I.pass.find((x) => x.photo === p); console.log('  photo ' + p + IDS.map((h) => String(I.M[p][h]).padStart(9)).join(''), q.ok ? '' : q.okMean ? '  <- not nearer than both of the other man\'s' : '  <- nearer the other man'); }
}
