// MakeHuman base mesh (hm08, CC0) helpers: parse base.obj with groups, apply .target.gz morphs.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

export const MH = path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), 'mh');

/** Parse base.obj: vertices, uvs, faces (polys with v and vt indices, 0-based) and the group of each face. */
export function parseObj(file = path.join(MH, 'base.obj')) {
  const v = [], vt = [], faces = [];
  let group = '';
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('v ')) { const p = line.split(/\s+/); v.push([+p[1], +p[2], +p[3]]); }
    else if (line.startsWith('vt ')) { const p = line.split(/\s+/); vt.push([+p[1], +p[2]]); }
    else if (line.startsWith('g ')) group = line.slice(2).trim();
    else if (line.startsWith('f ')) {
      const p = line.trim().split(/\s+/).slice(1);
      faces.push({ g: group, v: p.map((s) => +s.split('/')[0] - 1), t: p.map((s) => +(s.split('/')[1] || 0) - 1) });
    }
  }
  return { v, vt, faces };
}

/** Add weight * target deltas to vertex array (in place). */
export function applyTarget(v, name, w) {
  if (!w) return;
  const txt = zlib.gunzipSync(fs.readFileSync(path.join(MH, name + '.target.gz'))).toString();
  for (const line of txt.split('\n')) {
    if (!line || line[0] === '#') continue;
    const p = line.trim().split(/\s+/);
    if (p.length < 4) continue;
    const i = +p[0];
    v[i][0] += w * +p[1]; v[i][1] += w * +p[2]; v[i][2] += w * +p[3];
  }
}
