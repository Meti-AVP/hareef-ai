// Measure the founder's reference cards (studio/ref/round_b/fc_cards.png): each card's outline from its pixels,
// then the face on it with the same Face Landmarker the engine uses. Prints card-unit proportions (card = 100 wide,
// the top point = 0) so the framing constants in hareef/src/features/photo/framing.ts are measured, not guessed.
//   bash d:/fotmob/studio/heavy.sh measure -- node measure_ref.mjs
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REF = path.join(HERE, '..', 'ref', 'round_b', 'fc_cards.png');
const { data, info } = await sharp(REF).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const ink = (x, y) => { const i = (y * W + x) * 3; return 255 * 3 - data[i] - data[i + 1] - data[i + 2] > 60; };

// card columns and rows: runs of "ink" across the page
function runs(along, lo, hi, other0, other1, horizontal) {
  const out = []; let start = -1;
  for (let a = lo; a < hi; a++) {
    let n = 0;
    for (let b = other0; b < other1; b++) if (horizontal ? ink(a, b) : ink(b, a)) n++;
    const on = n > (other1 - other0) * 0.25;
    if (on && start < 0) start = a;
    if (!on && start >= 0) { if (a - start > 60) out.push([start, a]); start = -1; }
  }
  if (start >= 0 && hi - start > 60) out.push([start, hi]);
  return out;
}
const rows = runs('y', 0, H, 0, W, false);
const cards = [];
for (const [y0, y1] of rows) {
  for (const [x0, x1] of runs('x', 0, W, y0, y1, true)) {
    // the card's own edges: rightmost ink on rows below the chips (lower third), leftmost likewise; top and bottom
    let L = 1e9, R = -1, T = 1e9, B = -1;
    // the top point and the bottom point are at the middle of the card: look a little beyond the run, there only
    const cx = Math.round((x0 + x1) / 2);
    for (let y = Math.max(0, y0 - 14); y < y0 + 40 && T > 1e8; y++) for (let x = cx - 12; x <= cx + 12; x++) if (ink(x, y)) { T = y; break; }
    for (let y = Math.min(H - 1, y1 + 14); y > y1 - 40 && B < 0; y--) for (let x = cx - 12; x <= cx + 12; x++) if (ink(x, y)) { B = y; break; }
    const ys = [Math.round(T + (B - T) * 0.7), Math.round(T + (B - T) * 0.78), Math.round(T + (B - T) * 0.86)];
    const lefts = [], rights = [];
    for (const y of ys) { let l = -1, r = -1; for (let x = x0; x < x1; x++) if (ink(x, y)) { if (l < 0) l = x; r = x; } lefts.push(l); rights.push(r); }
    L = Math.min(...lefts); R = Math.max(...rights);
    cards.push({ x0, x1, y0: T, y1: B, L, R });
  }
}
console.log('cards found', cards.length);

const html = fs.readFileSync(path.join(HERE, 'out/photo_page.html'));
const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 600000,
  userDataDir: 'D:/Temp/photo-edge-profile', args: ['--use-gl=angle', '--use-angle=d3d11', '--disk-cache-dir=D:/Temp/photo-edge-cache'],
});
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => { window.__msgs = []; window.ReactNativeWebView = { postMessage: (s) => window.__msgs.push(JSON.parse(s)) }; });
await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'ready' || m.type === 'fatal'), { timeout: 300000 });

const S = 4;
const rowsOut = [];
for (const [k, c] of cards.entries()) {
  const crop = { left: c.L, top: c.y0, width: c.R - c.L + 1, height: c.y1 - c.y0 + 1 };
  const buf = await sharp(REF).extract(crop).resize(crop.width * S, crop.height * S, { kernel: 'lanczos3' }).jpeg({ quality: 95 }).toBuffer();
  const m = await page.evaluate((u) => window.HareefPhoto.measure(u), 'data:image/jpeg;base64,' + buf.toString('base64'));
  if (!m) { console.log(k, 'no face'); continue; }
  const u = 100 / (crop.width * S); // card units per pixel
  const r = {
    card: k, w: crop.width, h: crop.height, ratio: +(crop.height / crop.width).toFixed(3),
    eyeY: +(m.eyes[1] * u).toFixed(1), faceX: +(m.eyes[0] * u).toFixed(1), chinY: +(m.chin[1] * u).toFixed(1),
    eyeChin: +(m.eyeChin * u).toFixed(1), iod: +(m.iod * u).toFixed(1), faceW: +(m.faceW * u).toFixed(1), browY: +(m.brow[1] * u).toFixed(1),
    yaw: Math.round(m.yaw), pitch: Math.round(m.pitch), roll: Math.round(m.roll),
    px: { L: c.L, R: c.R, T: c.y0, B: c.y1, eyeX: +(c.L + m.eyes[0] / S).toFixed(1), eyeY: +(c.y0 + m.eyes[1] / S).toFixed(1), eyeChin: +(m.eyeChin / S).toFixed(1) },
  };
  rowsOut.push(r);
  console.log(JSON.stringify(r));
}
const med = (k) => { const v = rowsOut.map((r) => r[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
console.log('MEDIAN', JSON.stringify({ eyeY: med('eyeY'), faceX: med('faceX'), eyeChin: med('eyeChin'), iod: med('iod'), faceW: med('faceW'), browY: med('browY'), ratio: med('ratio') }));
await browser.close();
server.close();
