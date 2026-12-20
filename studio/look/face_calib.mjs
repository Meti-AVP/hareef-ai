// Face calibration for the 3D player, offline, once per player.glb (and the test landmarks of the validation photos).
//   HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-calib -- node face_calib.mjs [--half 0.13] [--dy 0.07] [--faces-only | --ref | --detect <dir>]
// -> face_calib.json   each of MediaPipe's 478 landmarks on our head: skin primitive + triangle + barycentric + UV,
//                      and the MediaPipe triangulation (rebuilt from its tesselation edges)
//    out/face_ref_ortho.json  MediaPipe's own reading of our head on that render (depth, blendshapes, pose); the
//                         shape fit's reference is face_ref.json from likeness.mjs --ref (the head as the app shows it)
//    out/calib/render.png (landmarks on the render), uv_full.jpg / uv_crop.png (triangulation on the skin texture)
//    out/faces/<id>.json  landmarks of the public-domain validation cut-outs (studio/photo/out/cut_<id>.png): x, y,
//                         z, blendshapes, pose matrix (as the app's photo engine gives them)
// Everything is served from local files (MediaPipe 1.3.0 runtime and model from studio/avatar/free/cache); the
// browser is not allowed to reach the network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const half = +opt('half', 0.13), dy = +opt('dy', 0.07);
// --faces-only: only the validation photos' landmarks (out/faces), the calibration as it is; --ref: only MediaPipe's
// reading of our head (out/face_ref_ortho.json); --detect <dir>: the landmarks of every picture in dir (renders for likeness.mjs)
const detDir = opt('detect', null);
const facesOnly = argv.includes('--faces-only'), refOnly = argv.includes('--ref');
const OUT = path.join(HERE, 'out');
fs.mkdirSync(path.join(OUT, 'calib'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'faces'), { recursive: true });
const ROUTES = {
  '/three/': 'd:/fotmob/studio/node_modules/three/',
  '/mp/': 'd:/fotmob/studio/avatar/free/cache/mp/',
  '/models/': 'd:/fotmob/studio/avatar/free/cache/models/',
  '/cuts/': 'd:/fotmob/studio/photo/out/',
  '/det/': (detDir || HERE) + '/',
};
const TYPES = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
const base = 'http://calib.local';
function fileFor(u) {
  const p = decodeURIComponent(u.slice(base.length).split('?')[0]);
  if (p === '/' || p === '/index.html') return path.join(HERE, 'face_calib.html');
  if (p === '/player.glb') return 'd:/fotmob/hareef/assets/human/player.glb';
  for (const [k, v] of Object.entries(ROUTES)) if (p.startsWith(k)) return path.join(v, p.slice(k.length));
  return null;
}

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 600000, userDataDir: 'D:/Temp/look-calib-profile',
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disk-cache-dir=D:/Temp/look-calib-cache', '--disable-breakpad'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)); });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith(base)) { req.abort(); return; }
    const f = fileFor(u);
    if (!f || !fs.existsSync(f)) { req.respond({ status: 404, body: '' }); return; }
    req.respond({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true');
  if (detDir) {
    for (const f of fs.readdirSync(detDir).filter((f) => /\.(png|webp|jpg)$/.test(f))) {
      const d = await page.evaluate((u) => window.detect(u), `${base}/det/${encodeURIComponent(f)}`);
      fs.writeFileSync(path.join(detDir, f.replace(/\.\w+$/, '.json')), JSON.stringify(d));
      console.log('detect', f, d ? 'ok' : 'NO FACE');
    }
    process.exitCode = 0;
  }
  if (!detDir && !facesOnly && !refOnly) await calibrate(page);
  if (!detDir && !facesOnly) {
    const r = await page.evaluate((o) => window.reference(o), { half, dy });
    if (!r) throw new Error('no face on the reference render');
    fs.writeFileSync(path.join(OUT, 'face_ref_ortho.json'), JSON.stringify(r));
    console.log('reference: blend', Object.entries(r.blend).filter((e) => e[1] > 0.1).map((e) => e[0] + ' ' + e[1].toFixed(2)).join(', '));
  }
  for (const id of detDir || refOnly ? [] : ['a1', 'a2', 'b1', 'b2']) {
    const d = await page.evaluate((u) => window.detect(u), `${base}/cuts/cut_${id}.png`);
    if (!d) { console.log('no face in', id); continue; }
    fs.writeFileSync(path.join(OUT, 'faces', id + '.json'), JSON.stringify(d));
    console.log('face', id, d.w + 'x' + d.h, d.points.length / 2, 'blend', Object.keys(d.blend).length, 'matrix', !!d.matrix);
  }
} finally {
  await browser.close();
}

async function calibrate(page) {
  const r = await page.evaluate((o) => window.calibrate(o), { half, dy });
  const save = (f, d) => fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
  save(path.join(OUT, 'calib/render.png'), r.render);
  if (!r.ok) throw new Error('no face found on the render (out/calib/render.png)');
  save(path.join(OUT, 'calib/uv_full.jpg'), r.uvFull);
  save(path.join(OUT, 'calib/uv_crop.png'), r.uvCrop);
  const lm = r.lm.map((p) => (p ? { prim: p.prim, t: p.t, v: p.v, snapped: p.snapped, b: p.b.map((x) => +x.toFixed(5)), uv: p.uv.map((x) => +x.toFixed(6)), p: p.p.map((x) => +x.toFixed(5)) } : null));
  const glb = fs.statSync('d:/fotmob/hareef/assets/human/player.glb');
  fs.writeFileSync(path.join(HERE, 'face_calib.json'), JSON.stringify({ glb: { bytes: glb.size, mtime: glb.mtime.toISOString() }, tex: r.tex, prims: r.prims, head: r.head, n: r.n, lm, tri: r.tri }));
  console.log(`calibrated: ${r.n} landmarks, ${r.miss} missed the skin, ${r.moved} snapped to the nearest skin vertex, ${r.tri.length / 3} triangles (${r.bad} bad of ${r.edges / 3}), texture ${r.tex.join('x')}, uv box ${r.uvBox.map((x) => x.toFixed(3)).join(' ')}`);
  console.log('prims', JSON.stringify(r.prims), 'head', r.head.map((x) => x.toFixed(3)).join(' '));
}
