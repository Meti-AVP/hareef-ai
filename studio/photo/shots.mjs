// Screenshots of the card-photo work in the web preview (http://localhost:8088), like studio/app.mjs, plus:
//   --photos a1,b1   injects the engine's test cut-outs (out/cut_<id>.*, out/cuts.json) as window.__hareefTestPhotos
//   --input a1       for the photo flow: eval step "input" hands studio/avatar/validate/<id>.jpg to the flow
// Usage: bash d:/fotmob/studio/heavy.sh shots -- node shots.mjs --out <dir> --look night|pearl [--w 393 --h 852]
//          [--photos a1,a2] [--input a1] [--profile dir] goto:/route wait:ms tap:testID input shot:name eval:js ...
//   --profile dir    a persistent browser profile (its HTTP cache survives runs: a "second launch")
//   mark:name        start a stopwatch;  until:testID@name  wait for testID, print ms since mark name
//   log:js           print the JSON of an expression (e.g. window.__hareefPhotoEngine())
//   pick:testID      tap a photo-picker button and answer the file chooser with the --input photo (marks 'pick')
//   --netlog file    write every request (all frames) and a privacy check: off this machine, only GETs, no body, no
//                    query, nothing carrying bytes of the --input photo
// Only the public-domain test photos in studio/avatar/validate are ever used.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const out = opt('out', path.join(HERE, 'out/shots'));
const lang = opt('lang', 'ar');
const look = opt('look', 'night');
const W = +opt('w', 393), H = +opt('h', 852), DPR = +opt('dpr', 2);
const photos = opt('photos', '');
const input = opt('input', '');
const profile = opt('profile', '');
const netlogFile = opt('netlog', '');
const marks = {};
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync('D:/Temp/shots', { recursive: true });
process.env.TEMP = process.env.TMP = 'D:/Temp/shots';

const infos = fs.existsSync(path.join(HERE, 'out/cuts.json')) ? JSON.parse(fs.readFileSync(path.join(HERE, 'out/cuts.json'), 'utf8')) : {};
const test = photos ? photos.split(',').map((id) => {
  const f = path.join(HERE, 'out', infos[id]?.file ?? `cut_${id}.png`);
  const mime = f.endsWith('.webp') ? 'image/webp' : 'image/png';
  return { uri: `data:${mime};base64,` + fs.readFileSync(f).toString('base64'), bottom: infos[id]?.bottom };
}) : [];
const inputUrl = input ? 'data:image/jpeg;base64,' + fs.readFileSync(path.join(HERE, '..', 'avatar', 'validate', input + '.jpg')).toString('base64') : '';

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 600000,
  ...(profile ? { userDataDir: profile } : {}),
  defaultViewport: { width: W, height: H, deviceScaleFactor: DPR, isMobile: true, hasTouch: true },
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disk-cache-dir=D:/Temp/photo-edge-cache'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 400)));
page.on('console', (m) => { if (m.type() === 'error') { const t = m.text(); if (!/favicon|DevTools|ERR_|404/.test(t)) console.log('[console.error]', t.slice(0, 300)); } });
const netlog = [];
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith('data:') || u.startsWith('blob:')) return;
  netlog.push({ method: r.method(), url: u, type: r.resourceType(), bodyBytes: (r.postData() || '').length, frame: r.frame() ? r.frame().url().slice(0, 40) : '' });
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sel = (id) => `[data-testid="${id}"]`;
// a stack keeps earlier screens mounted (hidden): tap the copy that is on screen
const visibleOne = async (id) => {
  for (const el of (await page.$$(sel(id))).reverse()) if ((await el.boundingBox()) && (await el.isIntersectingViewport())) return el;
  return page.$(sel(id));
};
await page.evaluateOnNewDocument((l, k, t) => { window.__HAREEF_PREVIEW__ = { lang: l, look: k }; window.__hareefTestPhotos = t; }, lang, look, test);
const load = async (route) => { await page.goto('http://localhost:8088' + route, { waitUntil: 'networkidle2', timeout: 180000 }); await page.evaluate(() => document.fonts && document.fonts.ready); await sleep(900); };
await load('/');
for (const step of argv) {
  const [cmd, ...rest] = step.split(':');
  const arg = rest.join(':');
  try {
    if (cmd === 'goto') await load(arg);
    else if (cmd === 'tap') { await page.waitForSelector(sel(arg), { timeout: 20000, visible: true }); await (await visibleOne(arg)).tap(); await sleep(350); }
    else if (cmd === 'wait') await sleep(+arg);
    else if (cmd === 'waitfor') await page.waitForSelector(sel(arg), { timeout: 120000 });
    else if (cmd === 'input') await page.evaluate((u) => { if (window.__hareefPhotoInput) window.__hareefPhotoInput(u); }, inputUrl); // do not wait for the cut
    else if (cmd === 'shot') { const f = path.join(out, arg + '.png'); await page.screenshot({ path: f }); console.log('shot', f); }
    else if (cmd === 'eval') { await page.evaluate(arg); await sleep(300); }
    else if (cmd === 'mark') marks[arg] = Date.now();
    else if (cmd === 'pick') {
      // tap a button that opens the photo picker, answer it with the --input test photo (the real pick path); mark 'pick'
      await page.waitForSelector(sel(arg), { timeout: 20000 });
      const file = path.join(HERE, '..', 'avatar', 'validate', input + '.jpg');
      marks.pick = Date.now();
      const el = await visibleOne(arg);
      const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 }), el.tap()]);
      await chooser.accept([file]);
    }
    else if (cmd === 'until') { const [id, m] = arg.split('@'); await page.waitForSelector(sel(id), { timeout: 180000, visible: true }); console.log('TIME', id, 'after', m, Date.now() - marks[m], 'ms'); }
    else if (cmd === 'log') console.log('LOG', arg.slice(0, 60), '=>', JSON.stringify(await page.evaluate(arg)));
    else console.log('unknown step', step);
  } catch (e) { console.log('STEP FAILED', step, String(e.message).slice(0, 200)); }
}
if (netlogFile) {
  const b64 = input ? fs.readFileSync(path.join(HERE, '..', 'avatar', 'validate', input + '.jpg')).toString('base64') : '';
  const bits = b64 ? [0.2, 0.4, 0.6, 0.8].map((f) => b64.slice(Math.floor(b64.length * f), Math.floor(b64.length * f) + 48)) : [];
  const off = netlog.filter((r) => !/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.url));
  const bad = netlog.filter((r) => bits.some((b) => r.url.includes(b) || r.url.includes(encodeURIComponent(b))) || (off.includes(r) && (r.method !== 'GET' || r.bodyBytes > 0 || new URL(r.url).search)));
  fs.writeFileSync(netlogFile, JSON.stringify({ requests: netlog, offMachine: off, suspicious: bad }, null, 1));
  console.log('NETLOG', netlog.length, 'requests;', off.length, 'off this machine, to', [...new Set(off.map((r) => new URL(r.url).host))].join(' '), ';', 'off-machine non-GET', off.filter((r) => r.method !== 'GET').length, ';', 'with a body', off.filter((r) => r.bodyBytes > 0).length, ';', 'with a query', off.filter((r) => new URL(r.url).search).length, ';', 'any request carrying photo bytes', netlog.filter((r) => bits.some((b) => r.url.includes(b))).length, ';', 'suspicious', bad.length);
  for (const r of off) console.log('  ', r.method, r.type, r.url.length > 140 ? r.url.slice(0, 140) + '...' : r.url, r.frame ? '(frame ' + r.frame + ')' : '');
}
await browser.close();
