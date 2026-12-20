// Review sheet for cut-outs: each cut on dark, light and saturated backgrounds, plus a 2x crop of the hair edge.
//   node review.mjs out/review.png out/cut_a1.png out/cut_a2.png ...
import sharp from 'sharp';

const [, , outFile, ...files] = process.argv;
const BGS = ['#0d0f0d', '#efece4', '#1f6f4a'];
const CW = 360, CH = Math.round((CW * 104) / 120);
const comps = [];
let row = 0;
for (const f of files) {
  const meta = await sharp(f).metadata();
  const cell = await sharp(f).resize(CW, CH).png().toBuffer();
  for (let b = 0; b < BGS.length; b++) {
    const bg = await sharp({ create: { width: CW, height: CH, channels: 4, background: BGS[b] } }).composite([{ input: cell }]).png().toBuffer();
    comps.push({ input: bg, left: b * CW, top: row * CH });
  }
  // the hair edge at 1:1 (top of the head), on mid grey and on white
  const W = meta.width, crop = { left: Math.round(W * 0.3), top: Math.round(meta.height * 0.08), width: Math.round(W * 0.4), height: Math.round(meta.height * 0.3) };
  const hair = await sharp(f).extract(crop).resize(CW, Math.round((CW * crop.height) / crop.width)).png().toBuffer();
  const hm = await sharp(hair).metadata();
  const on = await sharp({ create: { width: CW, height: hm.height, channels: 4, background: '#e8e4da' } }).composite([{ input: hair }]).png().toBuffer();
  comps.push({ input: on, left: 3 * CW, top: row * CH });
  row++;
}
await sharp({ create: { width: CW * 4, height: CH * row, channels: 4, background: '#444' } }).composite(comps).png().toFile(outFile);
console.log(outFile);
