// The photo engine's face finder (studio/photo, packed out/photo_page.html) on the validation cut-outs, the way the
// app runs it on his card cut-out: landmarks, depths, pose, blendshapes and the hair mask round his head.
//   HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh hair-masks -- node hair_masks.mjs [a1 a2 b1 b2 | <png> ...]
//   (a png path: any picture, e.g. our own renders of each cut, out/hair_protos, for hair_core's cut references)
//   -> out/hair/<id>.json (the whole answer: w, h, points, z, blend, matrix, hair {box, n, mask})
//      out/hair/<id>_mask.png (the mask, to look at)
// Like studio/photo/page_test.mjs the page loads MediaPipe and its models from the public CDNs (GETs of static files);
// every request is logged and checked: GET only, no body, nothing of the photos. Test photos: the public-domain
// validation cut-outs (studio/photo/out/cut_<id>.png) only.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';

const sharp = createRequire('d:/fotmob/studio/package.json')('sharp');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const list = ids.length ? ids : ['a1', 'a2', 'b1', 'b2'];
const OUT = path.join(HERE, 'out/hair');
fs.mkdirSync(OUT, { recursive: true });
const html = fs.readFileSync('d:/fotmob/studio/photo/out/photo_page.html');
const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 600000,
  userDataDir: 'D:/Temp/photo-edge-profile',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disk-cache-dir=D:/Temp/photo-edge-cache', '--disable-breakpad', '--disable-gpu-shader-disk-cache'],
});
const bits = [];
const net = [];
try {
  const page = await browser.newPage();
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('data:') || u.startsWith('blob:') || u === url) return;
    net.push({ method: r.method(), url: u, body: (r.postData() || '').length });
  });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
  await page.evaluateOnNewDocument(() => {
    window.__msgs = [];
    window.ReactNativeWebView = { postMessage: (s) => window.__msgs.push(JSON.parse(s)) };
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'ready' || m.type === 'fatal'), { timeout: 300000 });
  const boot = await page.evaluate(() => window.__msgs.find((m) => m.type === 'ready' || m.type === 'fatal'));
  console.log('boot', JSON.stringify(boot).slice(0, 200));
  for (const [n, arg] of list.entries()) {
    const file = fs.existsSync(arg) ? arg : `d:/fotmob/studio/photo/out/cut_${arg}.png`, id = path.basename(arg).replace(/\.\w+$/, '');
    const b64 = fs.readFileSync(file).toString('base64');
    for (const k of [0.25, 0.5, 0.75]) bits.push(b64.slice(Math.floor(b64.length * k), Math.floor(b64.length * k) + 48));
    const t0 = Date.now();
    await page.evaluate((img, k) => window.__photoCmd({ type: 'face', id: k, image: img }), 'data:image/png;base64,' + b64, 100 + n);
    await page.waitForFunction((k) => window.__msgs.some((m) => m.type === 'face' && m.id === k), { timeout: 300000 }, 100 + n);
    const r = await page.evaluate((k) => window.__msgs.find((m) => m.type === 'face' && m.id === k), 100 + n);
    if (r.error) { console.log(id, 'ERROR', r.error); continue; }
    delete r.type; delete r.id;
    fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify(r));
    if (r.hair) {
      const m = Buffer.from(r.hair.mask, 'base64');
      await sharp(m, { raw: { width: r.hair.n, height: r.hair.n, channels: 1 } }).resize(256, 256, { kernel: 'nearest' }).png().toFile(path.join(OUT, id + '_mask.png'));
      let on = 0; for (const v of m) if (v > 127) on++;
      console.log(id, Date.now() - t0, 'ms; hair box', r.hair.box.join(','), 'px over 0.5:', on, '/', m.length);
    } else console.log(id, Date.now() - t0, 'ms; no hair mask');
  }
} finally {
  await browser.close();
  server.close();
}
// the privacy check: GET only, no body, nothing of the photos in any URL
const bad = net.filter((q) => q.method !== 'GET' || q.body > 0 || bits.some((b) => q.url.includes(b)));
const hosts = [...new Set(net.map((q) => new URL(q.url).host))];
console.log('requests', net.length, 'hosts', hosts.join(' '), bad.length ? 'PRIVACY FAIL ' + JSON.stringify(bad.slice(0, 3)) : 'privacy ok (GET only, no body, no photo data)');
