// One contact sheet from several screenshots, with a title over each block (sharp + SVG text).
//   node compose.mjs <out.png> <title>|<file>[,<file>...] ...      (blocks go top to bottom; files in a block side by side)
//   e.g. node compose.mjs out/contact.png "Cut-outs|out/review.png" "Night|out/shots/a.png,out/shots/b.png"
import sharp from 'sharp';

const [, , outFile, ...blocks] = process.argv;
const W_MAX = 2400, PAD = 24, TITLE = 44;
const parts = [];
let y = PAD, width = 0;
for (const b of blocks) {
  const [title, list] = b.split('|');
  const files = list.split(',').filter(Boolean);
  const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
  const total = metas.reduce((a, m) => a + m.width, 0) + PAD * (files.length - 1);
  const k = Math.min(1, (W_MAX - 2 * PAD) / total);
  parts.push({ input: Buffer.from(`<svg width="760" height="${TITLE}"><text x="0" y="30" font-family="Segoe UI, Arial" font-size="26" font-weight="600" fill="#e8e8e8">${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`), left: PAD, top: y });
  y += TITLE;
  let x = PAD, h = 0;
  for (const [i, f] of files.entries()) {
    const w = Math.round(metas[i].width * k), hh = Math.round(metas[i].height * k);
    parts.push({ input: await sharp(f).resize(w, hh).png().toBuffer(), left: x, top: y });
    x += w + PAD;
    h = Math.max(h, hh);
  }
  width = Math.max(width, x);
  y += h + PAD;
}
await sharp({ create: { width: Math.max(width, 800), height: y, channels: 4, background: '#1b1c1e' } }).composite(parts).png().toFile(outFile);
console.log(outFile, Math.max(width, 800), 'x', y);
