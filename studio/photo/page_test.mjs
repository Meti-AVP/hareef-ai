// End-to-end test of the packed photo page (out/photo_page.html) in headless Edge, with the REAL CDNs and the
// page's own Content-Security-Policy, the way the app's WebView runs it (window.ReactNativeWebView is emulated).
//   HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh photo-test -- node page_test.mjs [a1 b1 ...] [--webp] [--reboot]
//   -> out/cut_<id>.png (the cut-out frame), out/frame_<id>.jpg (the framing preview), printed timings,
//      out/netlog.json: every request the page made (method, URL, body size) and a privacy check: no request may be
//      anything but a GET, carry a body, or contain any piece of the photos. --reboot reloads the page after the cuts
//      (a second launch: the models should come from the page's Cache Storage).
// Test photos: only the public-domain set in studio/avatar/validate. Records every request the page makes.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const webp = args.includes('--webp');
const debug = args.includes('--debug');
const reboot = args.includes('--reboot');
const ids = args.filter((a) => !a.startsWith('--'));
const list = ids.length ? ids : ['a1', 'a2', 'b1', 'b2'];
const html = fs.readFileSync(path.join(HERE, 'out/photo_page.html'));
const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 600000,
  userDataDir: 'D:/Temp/photo-edge-profile',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disk-cache-dir=D:/Temp/photo-edge-cache', '--disable-breakpad', '--disable-gpu-shader-disk-cache'],
});
const page = await browser.newPage();
const requests = [];
const netlog = [];
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith('data:') || u.startsWith('blob:')) return;
  requests.push(`${r.method()} ${u.slice(0, 120)}`);
  netlog.push({ method: r.method(), url: u, type: r.resourceType(), bodyBytes: (r.postData() || '').length, frame: r.frame() ? r.frame().url().slice(0, 40) : '' });
});
const photoBits = [];
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'log') console.log('[console]', m.text().slice(0, 300)); });
await page.evaluateOnNewDocument(() => {
  window.__msgs = [];
  window.ReactNativeWebView = { postMessage: (s) => window.__msgs.push(JSON.parse(s)) };
});
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'ready' || m.type === 'fatal'), { timeout: 300000 });
const boot = await page.evaluate(() => window.__msgs.find((m) => m.type === 'ready' || m.type === 'fatal'));
console.log('boot', JSON.stringify(boot), Date.now() - t0, 'ms');
const infoFile = path.join(HERE, 'out', 'cuts.json');
const infos = fs.existsSync(infoFile) ? JSON.parse(fs.readFileSync(infoFile, 'utf8')) : {};
if (boot.type === 'ready') {
  for (const [n, id] of list.entries()) {
    const file = fs.existsSync(id) ? id : path.join(HERE, '..', 'avatar', 'validate', id + '.jpg');
    const tag = path.basename(id).replace(/\.\w+$/, '');
    const b64 = fs.readFileSync(file).toString('base64');
    const img = 'data:image/jpeg;base64,' + b64;
    for (const k of [0.25, 0.5, 0.75]) photoBits.push(b64.slice(Math.floor(b64.length * k), Math.floor(b64.length * k) + 48));
    await page.evaluate((img, n, f, d) => window.__photoCmd({ type: 'cut', id: n + 1, image: img, format: f, debug: d }), img, n, webp ? 'webp' : 'png', debug);
    await page.waitForFunction((k) => window.__msgs.some((m) => m.type === 'result' && m.id === k), { timeout: 300000 }, n + 1);
    const r = await page.evaluate((k) => window.__msgs.find((m) => m.type === 'result' && m.id === k), n + 1);
    const pv = await page.evaluate((k) => (window.__msgs.find((m) => m.type === 'progress' && m.id === k && m.preview) || {}).preview, n + 1);
    if (pv) fs.writeFileSync(path.join(HERE, 'out', `frame_${tag}.jpg`), Buffer.from(pv.split(',')[1], 'base64'));
    if (r.error) { console.log(tag, 'ERROR', r.error); continue; }
    const ext = r.art.startsWith('data:image/webp') ? 'webp' : 'png';
    fs.writeFileSync(path.join(HERE, 'out', `cut_${tag}.${ext}`), Buffer.from(r.art.split(',')[1], 'base64'));
    if (r.debug) for (const [k, v] of Object.entries(r.debug)) fs.writeFileSync(path.join(HERE, 'out', `dbg_${tag}_${k}.png`), Buffer.from(v.split(',')[1], 'base64'));
    infos[tag] = { file: `cut_${tag}.${ext}`, ...r.info };
    console.log(tag, JSON.stringify(r.info), ext, Math.round(r.art.length / 1024), 'KB');
  }
}
fs.writeFileSync(infoFile, JSON.stringify(infos, null, 1));
if (reboot) {
  const t1 = Date.now();
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'ready' || m.type === 'fatal'), { timeout: 300000 });
  const b2 = await page.evaluate(() => window.__msgs.find((m) => m.type === 'ready' || m.type === 'fatal'));
  console.log('second launch', JSON.stringify(b2), Date.now() - t1, 'ms');
}
const leaks = netlog.filter((r) => r.method !== 'GET' || r.bodyBytes > 0 || photoBits.some((b) => r.url.includes(b)) || new URL(r.url).search.length > 0);
fs.writeFileSync(path.join(HERE, 'out', 'netlog.json'), JSON.stringify({ requests: netlog, suspicious: leaks }, null, 1));
console.log('network log:', netlog.length, 'requests;', 'non-GET', netlog.filter((r) => r.method !== 'GET').length + ';', 'with a body', netlog.filter((r) => r.bodyBytes > 0).length + ';', 'with a query string', netlog.filter((r) => new URL(r.url).search).length + ';', 'containing photo bytes', netlog.filter((r) => photoBits.some((b) => r.url.includes(b))).length);
for (const r of netlog) console.log('  ', r.method, r.type, r.url.length > 140 ? r.url.slice(0, 140) + '...' : r.url);
const hosts = [...new Set(requests.map((r) => r.split(' ')[0] + ' ' + new URL(r.split(' ')[1]).host))];
console.log('requests by host:', hosts.join(' | '));
console.log('non-GET requests:', requests.filter((r) => !r.startsWith('GET')).length);
await browser.close();
server.close();
