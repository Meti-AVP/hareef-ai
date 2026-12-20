// The face sheet: his face (the four public-domain validation photos) on the 3D player, Night and Pearl, front and
// three-quarter, the mask seam close up, and the curly tips and eyes before/after. Shots from page_test.mjs runs:
//   out/fs (faces, seams), out/fc (curls), out/f3 (eyes before the cornea fix).
//   node face_sheet.mjs [out.png]
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || 'd:/fotmob/studio/out/look/face_sheet.png';
const S = (f) => path.join(HERE, 'out', f);
const TW = 250, TH = 318, PAD = 10, LAB = 26, HEAD = 44;

async function tile(file, crop, w = TW, h = TH, bg = '#1b1b1d') {
  let img = sharp(file);
  if (crop) img = img.extract(crop);
  const buf = await img.resize({ width: w, height: h, fit: 'contain', background: bg }).flatten({ background: bg }).png().toBuffer();
  return buf;
}
const text = (s, w, size = 16, fill = '#ddd', weight = 400) => Buffer.from(`<svg width="${w}" height="${size + 12}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="${size + 2}" font-family="Segoe UI, Arial" font-size="${size}" font-weight="${weight}" fill="${fill}">${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`);

const HEADC = { left: 40, top: 330, width: 706, height: 900 }; // head and shoulders out of a 786 x 1704 shot
const rows = [];
const faces = [['a1', 'a1'], ['a2', 'a2'], ['b1', 'b1'], ['b2', 'b2']];
rows.push({ title: 'His face from his card photo (public-domain validation photos), mapped on the phone: Night and Pearl, front and three-quarter' });
for (const [id] of faces) {
  rows.push({ tiles: [
    [`${id}: card cut-out`, await tile(`d:/fotmob/studio/photo/out/cut_${id}.png`, { left: 370, top: 40, width: 460, height: 585 }, TW, TH, '#2a2a2d')],
    [`${id} Night front`, await tile(S(`fs/${id}_night_front.png`), HEADC)],
    [`${id} Night 3/4`, await tile(S(`fs/${id}_night_tq.png`), HEADC)],
    [`${id} Pearl front`, await tile(S(`fs/${id}_pearl_front.png`), HEADC)],
    [`${id} Pearl 3/4`, await tile(S(`fs/${id}_pearl_tq.png`), HEADC)],
  ] });
}
rows.push({ tiles: [
  ['', null],
  ['default face, Night front', await tile(S('fs/base_night_front.png'), HEADC)],
  ['default face, Night 3/4', await tile(S('fs/base_night_tq.png'), HEADC)],
  ['default face, Pearl front', await tile(S('fs/base_pearl_front.png'), HEADC)],
  ['default face, Pearl 3/4', await tile(S('fs/base_pearl_tq.png'), HEADC)],
] });
rows.push({ title: 'The mask seam, close up (cheek to ear, jaw to neck)' });
const SEAMC = { left: 0, top: 120, width: 786, height: 1000 };
rows.push({ tiles: [
  ['b2 Night (turned photo)', await tile(S('fs/seam_b2_night.png'), SEAMC)],
  ['a1 Night', await tile(S('fs/seam_a1_night.png'), SEAMC)],
  ['b1 Pearl', await tile(S('fs/seam_b1_pearl.png'), SEAMC)],
  ['a2 Pearl, nearer front', await tile(S('fs/seam_a2_pearl_front.png'), SEAMC)],
] });
rows.push({ title: 'Curly tips on Night: before (rim 0.4, old sheen) / after (rim 0.12 core, 0.06 tips, duller sheen)' });
const HAIRC = { left: 60, top: 280, width: 666, height: 760 };
rows.push({ tiles: [
  ['curly top, before', await tile(S('fc/curly_top_before.png'), HAIRC)],
  ['curly top, after', await tile(S('fc/curly_top_after.png'), HAIRC)],
  ['curls, before', await tile(S('fc/medium_curls_before.png'), HAIRC)],
  ['curls, after', await tile(S('fc/medium_curls_after.png'), HAIRC)],
] });
rows.push({ title: 'Eyes: before (the cornea exported opaque black) / after (clear cornea, white of the eye shows)' });
rows.push({ tiles: [
  ['eyes, before', await tile(S('f3/base_zoom.png'), { left: 0, top: 90, width: 786, height: 520 }, TW * 2 + PAD, TH)],
  ['eyes, after', await tile(S('fs/base_night_front.png'), { left: 60, top: 620, width: 666, height: 420 }, TW * 2 + PAD, TH)],
] });

const W = PAD + 5 * (TW + PAD);
let y = PAD;
const comps = [];
for (const r of rows) {
  if (r.title) { comps.push({ input: text(r.title, W - 2 * PAD, 18, '#fff', 600), left: PAD, top: y + 8 }); y += HEAD; continue; }
  let x = PAD;
  for (const [label, buf] of r.tiles) {
    if (buf) {
      const m = await sharp(buf).metadata();
      comps.push({ input: text(label, m.width, 14, '#bbb'), left: x, top: y });
      comps.push({ input: buf, left: x, top: y + LAB });
      x += m.width + PAD;
    } else x += TW + PAD;
  }
  y += LAB + TH + PAD;
}
await sharp({ create: { width: W, height: y + PAD, channels: 3, background: '#141416' } }).composite(comps).png().toFile(OUT);
console.log('face sheet', OUT, W, 'x', y + PAD);
