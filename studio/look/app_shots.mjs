// The app itself in the web preview that Metro serves (http://localhost:8081), for the 3D player: screenshots and the
// engine's own state (window.__hareefLook in development). Adapted from studio/photo/shots.mjs.
//   HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh app-shots -- node app_shots.mjs --out <dir> --look night|pearl
//       [--input a1] [--profile dir] [--w 393 --h 852] steps...
// Steps: goto:/route  wait:ms  waitfor:testID  tap:testID  input (hands studio/avatar/validate/<input>.jpg to the photo
//        flow)  shot:name  eval:js  log:js  until:js (wait, up to 3 minutes, for a JS expression to be true)
//        oldmarks   (in the saved avatar state: his face's landmarks as an app from before the shape fit kept them, no
//                    depths, no pose, no hair mask; version 0) -- then the app must find them again by itself
// Only the public-domain test photos in studio/avatar/validate are used. Every request is logged: off this machine
// only GETs without a body (the photo engine's MediaPipe files), nothing carrying the photo.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const out = opt('out', 'd:/fotmob/studio/look/out/app');
const look = opt('look', 'night');
const lang = opt('lang', 'ar');
const W = +opt('w', 393), H = +opt('h', 852), DPR = +opt('dpr', 2);
const input = opt('input', '');
const profile = opt('profile', '');
fs.mkdirSync(out, { recursive: true });
const inputFile = input ? `d:/fotmob/studio/avatar/validate/${input}.jpg` : '';
const inputUrl = input ? 'data:image/jpeg;base64,' + fs.readFileSync(inputFile).toString('base64') : '';
const bits = inputUrl ? [0.2, 0.4, 0.6, 0.8].map((f) => inputUrl.slice(Math.floor(inputUrl.length * f), Math.floor(inputUrl.length * f) + 48)) : [];

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 600000,
  ...(profile ? { userDataDir: profile } : {}),
  defaultViewport: { width: W, height: H, deviceScaleFactor: DPR, isMobile: true, hasTouch: true },
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disk-cache-dir=D:/Temp/look-app-cache'],
});
const net = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') { const t = m.text(); if (!/favicon|DevTools|ERR_|404/.test(t)) console.log('[console.error]', t.slice(0, 300)); } });
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith('data:') && !u.startsWith('blob:')) net.push({ method: r.method(), url: u, body: (r.postData() || '').length }); });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const sel = (id) => `[data-testid="${id}"]`;
  const visibleOne = async (id) => {
    for (const el of (await page.$$(sel(id))).reverse()) if ((await el.boundingBox()) && (await el.isIntersectingViewport())) return el;
    return page.$(sel(id));
  };
  await page.evaluateOnNewDocument((l, k) => { window.__HAREEF_PREVIEW__ = { lang: l, look: k }; }, lang, look);
  const load = async (route) => { await page.goto('http://localhost:8081' + route, { waitUntil: 'networkidle2', timeout: 300000 }); await page.evaluate(() => document.fonts && document.fonts.ready); await sleep(900); };
  await load('/');
  for (const step of argv) {
    const [cmd, ...rest] = step.split(':');
    const arg = rest.join(':');
    try {
      if (cmd === 'goto') await load(arg);
      else if (cmd === 'tap') { await page.waitForSelector(sel(arg), { timeout: 30000, visible: true }); await (await visibleOne(arg)).tap(); await sleep(400); }
      else if (cmd === 'wait') await sleep(+arg);
      else if (cmd === 'waitfor') await page.waitForSelector(sel(arg), { timeout: 180000, visible: true });
      else if (cmd === 'input') await page.evaluate((u) => { if (window.__hareefPhotoInput) window.__hareefPhotoInput(u); }, inputUrl);
      else if (cmd === 'shot') { const f = path.join(out, arg + '.png'); await page.screenshot({ path: f }); console.log('shot', f); }
      else if (cmd === 'eval') { await page.evaluate(arg); await sleep(300); }
      else if (cmd === 'log') console.log('LOG', arg.slice(0, 50), '=>', JSON.stringify(await page.evaluate(arg)));
      else if (cmd === 'until') { const t0 = Date.now(); await page.waitForFunction(arg, { timeout: 180000, polling: 500 }); console.log('UNTIL', arg.slice(0, 60), Date.now() - t0, 'ms'); }
      else if (cmd === 'oldmarks') {
        const r = await page.evaluate(() => {
          const raw = localStorage.getItem('hareef-avatar-v1');
          if (!raw) return 'no saved avatar state';
          const j = JSON.parse(raw);
          const f = j.state && j.state.face;
          if (!f) return 'no saved face marks';
          delete f.z; delete f.matrix; delete f.blend; delete f.hair;
          delete j.state.hairPick; delete j.state.hairColor;
          j.version = 0;
          localStorage.setItem('hareef-avatar-v1', JSON.stringify(j));
          return 'marks now as before the shape fit: ' + Object.keys(f).join(',');
        });
        console.log('OLDMARKS', r);
      } else console.log('unknown step', step);
    } catch (e) { console.log('STEP FAILED', step, String(e.message).slice(0, 200)); }
  }
} finally {
  await browser.close();
}
const off = net.filter((r) => !/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.url));
const bad = net.filter((r) => bits.some((b) => r.url.includes(b)) || (off.includes(r) && (r.method !== 'GET' || r.body > 0)));
console.log('NET', net.length, 'requests;', off.length, 'off this machine, to', [...new Set(off.map((r) => new URL(r.url).host))].join(' ') || '-', ';', bad.length ? 'PRIVACY FAIL ' + JSON.stringify(bad.slice(0, 2)) : 'privacy ok (off-machine: GET only, no body, no photo bytes)');
