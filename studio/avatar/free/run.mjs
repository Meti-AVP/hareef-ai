// Drive the prototype in headless Edge (WebGL through ANGLE/D3D11, same flags as studio/app.mjs).
//   node run.mjs calib                        -> assets/calib.json + out/calib.png
//   node run.mjs build a1 [b1 ...] [--cfg '{"zTrust":0.7}'] [--tag x]
//        -> out/<id>[_tag]_{front,q3,t-30..t30}.png and out/<id>[_tag].json
// The photo is read from disk and handed to the page as a data URL; nothing is uploaded anywhere.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VALIDATE = path.join(HERE, '..', 'validate');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const cfgOverride = JSON.parse(opt('cfg', '{}'));
const tag = opt('tag', '');
const yawsArg = opt('yaws', '');
const shot = opt('shot', 'head');
const evalJs = opt('eval', '');
const only = opt('only', '');
const athlete = opt('athlete', '');
const [cmd, ...ids] = argv;
const OUT = path.join(HERE, 'out');
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const p = path.join(HERE, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(HERE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: EDGE, headless: true, protocolTimeout: 900000, userDataDir: 'D:/Temp/avatar-edge-profile',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disk-cache-dir=D:/Temp/avatar-edge-cache', '--disable-breakpad', '--disable-gpu-shader-disk-cache'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 400)));
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' && !/favicon/.test(t)) || t.startsWith('[av]')) console.log('[console]', t.slice(0, 300)); });
page.setDefaultTimeout(240000);
// serve local files straight from node through request interception (no browser disk cache involved)
await page.setRequestInterception(true);
page.on('request', (req) => {
  const u = req.url();
  if (!u.startsWith(base)) { req.abort(); return; } // the prototype is fully local: nothing goes to the network
  const p = path.join(HERE, decodeURIComponent(u.slice(base.length).split('?')[0]));
  if (!p.startsWith(HERE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { req.respond({ status: 404, body: '' }); return; }
  req.respond({ status: 200, contentType: TYPES[path.extname(p)] || 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(p) });
});
await page.goto(base + 'proto.html', { waitUntil: 'load' });
const save = (file, dataUrl) => fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));

try {
  if (cmd === 'calib') {
    console.log('init', await page.evaluate(() => window.protoInit({ noCalib: true })));
    const r = await page.evaluate(() => HareefAvatar.calibrate({}));
    save(path.join(OUT, 'calib.png'), r.image);
    if (!r.ok) throw new Error('no face found on the template render (see out/calib.png)');
    fs.writeFileSync(path.join(HERE, 'assets/calib.json'), JSON.stringify(r.calib));
    console.log('calibrated, silhouette misses:', r.miss);
  } else if (cmd === 'build') {
    const t0 = Date.now();
    console.log('init', await page.evaluate((c, a) => window.protoInit({ cfg: c, athlete: a || undefined }), cfgOverride, athlete), Date.now() - t0, 'ms');
    const yaws = yawsArg ? yawsArg.split(',').map(Number) : [-30, -15, 0, 15, 30];
    for (const id of ids) {
      const file = fs.existsSync(id) ? id : path.join(VALIDATE, id + '.jpg');
      const name = path.basename(file).replace(/\.\w+$/, '') + (tag ? '_' + tag : '');
      const url = 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64');
      const info = await page.evaluate((u) => HareefAvatar.build(u, {}), url);
      console.log(name, JSON.stringify(info));
      if (evalJs) { const ev = await page.evaluate(evalJs); if (typeof ev === "string" && ev.startsWith("data:image")) save(path.join(OUT, `${name}_eval.png`), ev); }
      const files = {};
      if (only) { for (const y of yaws) save(path.join(OUT, `${name}_dbg${y}.png`), await page.evaluate((y, s) => HareefAvatar.render({ yaw: y, shot: s }), y, shot)); continue; }
      const front = await page.evaluate((s) => HareefAvatar.render({ yaw: 0, shot: s }), shot);
      save((files.front = path.join(OUT, `${name}_front.png`)), front);
      const q3 = await page.evaluate((s) => HareefAvatar.render({ yaw: 35, shot: s }), shot);
      save((files.q3 = path.join(OUT, `${name}_q3.png`)), q3);
      const pv = await page.evaluate((s) => HareefAvatar.render({ photoView: true, shot: s }), shot);
      save((files.pv = path.join(OUT, `${name}_pv.png`)), pv);
      for (const y of yaws) {
        const im = await page.evaluate((y, s) => HareefAvatar.render({ yaw: y, shot: s }), y, shot);
        save((files['t' + y] = path.join(OUT, `${name}_t${y}.png`)), im);
      }
      fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ info, files }, null, 1));
    }
  } else console.log('usage: node run.mjs calib | build a1 b1 ...');
} finally {
  await browser.close();
  server.close();
}
