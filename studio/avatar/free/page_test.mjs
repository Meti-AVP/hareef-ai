// End-to-end test of the packed app page (out/avatar_page.html) in headless Edge, with the REAL CDNs and the page's
// own Content-Security-Policy, the way the app's WebView runs it (window.ReactNativeWebView is emulated).
//   node page_test.mjs [a1 b1 ...]   -> out/page_<id>_art.png, out/page_<id>_view<k>.png, printed timings
// Also records every request the page makes, to prove nothing is sent anywhere but the three static CDNs.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['a1'];
const html = fs.readFileSync(path.join(HERE, 'out/avatar_page.html'));
const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 600000,
  userDataDir: 'D:/Temp/avatar-edge-profile',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disk-cache-dir=D:/Temp/avatar-edge-cache', '--disable-breakpad', '--disable-gpu-shader-disk-cache'],
});
const page = await browser.newPage();
const requests = [];
page.on('request', (r) => { if (!r.url().startsWith('data:') && !r.url().startsWith('blob:')) requests.push(`${r.method()} ${r.url().slice(0, 110)}`); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)); });
await page.evaluateOnNewDocument(() => {
  window.__msgs = [];
  window.ReactNativeWebView = { postMessage: (s) => window.__msgs.push(JSON.parse(s)) };
});
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'ready' || m.type === 'fatal'), { timeout: 300000 });
const boot = await page.evaluate(() => window.__msgs.find((m) => m.type === 'ready' || m.type === 'fatal'));
console.log('boot', JSON.stringify(boot), Date.now() - t0, 'ms');
if (boot.type === 'ready') {
  for (const [n, id] of ids.entries()) {
    const img = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(HERE, '..', 'validate', id + '.jpg')).toString('base64');
    await page.evaluate((img, n) => window.__avatarCmd({ type: 'build', id: n + 1, image: img }), img, n);
    await page.waitForFunction((k) => window.__msgs.some((m) => m.type === 'result' && m.id === k), { timeout: 300000 }, n + 1);
    const r = await page.evaluate((k) => window.__msgs.find((m) => m.type === 'result' && m.id === k), n + 1);
    if (r.error) { console.log(id, 'ERROR', r.error); continue; }
    fs.writeFileSync(path.join(HERE, 'out', `page_${id}_art.png`), Buffer.from(r.art.split(',')[1], 'base64'));
    r.views.forEach((v, k) => fs.writeFileSync(path.join(HERE, 'out', `page_${id}_view${k}.png`), Buffer.from(v.split(',')[1], 'base64')));
    console.log(id, JSON.stringify(r.info), 'art', Math.round(r.art.length / 1024), 'KB');
  }
}
const hosts = [...new Set(requests.map((r) => r.split(' ')[0] + ' ' + new URL(r.split(' ')[1]).host))];
console.log('requests by host:', hosts.join(' | '));
console.log('non-GET requests:', requests.filter((r) => !r.startsWith('GET')).length);
await browser.close();
server.close();
