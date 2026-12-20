// Contact sheet: node sheet.mjs <out.png> <height> <label=file.png> ...   (labels optional; files side by side, rows of 4)
import path from 'node:path';
import { createRequire } from 'node:module';
const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const [outFile, hArg, ...items] = process.argv.slice(2);
const H = +hArg || 600, perRow = +(process.env.ROW || 4), pad = 12, lab = 30;
const tiles = [];
for (const it of items) {
  const [label, file] = it.includes('=') ? it.split('=') : [path.basename(it, path.extname(it)), it];
  const img = sharp(file).resize({ height: H });
  const buf = await img.png().toBuffer();
  const m = await sharp(buf).metadata();
  tiles.push({ label, buf, w: m.width, h: m.height });
}
const colW = Math.max(...tiles.map((t) => t.w));
const rows = Math.ceil(tiles.length / perRow);
const W = pad + Math.min(perRow, tiles.length) * (colW + pad), Ht = pad + rows * (H + lab + pad);
const comps = [];
tiles.forEach((t, i) => {
  const x = pad + (i % perRow) * (colW + pad) + Math.round((colW - t.w) / 2), y = pad + Math.floor(i / perRow) * (H + lab + pad);
  const svg = `<svg width="${colW}" height="${lab}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="21" font-family="Segoe UI, Arial" font-size="18" fill="#ddd">${t.label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`;
  comps.push({ input: Buffer.from(svg), left: pad + (i % perRow) * (colW + pad), top: y });
  comps.push({ input: t.buf, left: x, top: y + lab });
});
await sharp({ create: { width: W, height: Ht, channels: 3, background: '#1b1b1d' } }).composite(comps).png().toFile(outFile);
console.log('sheet', outFile, W, 'x', Ht);
