// Drive the packed 3D player page (out/look_page.html) in headless Edge exactly as the web preview hosts it: a
// sandboxed srcdoc iframe in a top page that answers the page's "need" requests from its own Cache Storage
// (like PlayerView.web.tsx), the files coming from a local server (the zipped GLB and the kit masks).
//   HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-test -- node page_test.mjs --out <dir> [--w 393 --h 852] steps...
// Steps:  state:{json}  wait:ms  shot:name  yaw:deg  celebrate  advance:s  stats  still:name[,bust[,look]]  reload  fps:ms
//         still:name,portrait,look,yaw[,id[,span]]   the rest pose front-on (yaw 0) or turned, 640 square PNG (likeness.mjs);
//                                             id: held the way validation photo <id> holds his head (its pose matrix)
//         hairrim:core,fringe,cap[,old]   the hair rim (and old=1: the first sheen), to compare before/after
//         face:<id>[,{opts json}]   his face from a public-domain validation cut-out (studio/photo/out/cut_<id>.png,
//                                   landmarks out/faces/<id>.json from face_calib.mjs); face:off puts the default back
//                                   (opts {"shape":false}: the photo on our head shape, as before the shape fit);
//                                   with out/hair/<id>.json (hair_masks.mjs) his hair mask too: auto hair colour and cut
//         inject:<file>      (test only) run a script inside the player page, e.g. gnm/shape_gnm.js over HareefShape;
//                            then face:<id>,{"shapeOpts":{"file":"<D,w json>"}} feeds it an experimental shape fit
//         state:{"hair":null,"hairColor":3}   his cut (null: the one his photo suggests) and hair colour (null: his photo's)
//         frame:top,bottom   (fractions of the height the player should fit in)
//         edge:label         ΔE across the edge of his face (player_core edgeCheck; EDGE_LOG=file appends JSON lines)
//         tune:{json}        light / skinRim / trim overrides (player_core tune), for comparisons
//         tone:<0-7|auto>    his skin swatch (tone_core.js), or auto: the one his photo measured / the default
//         pause:1|0          stop / restart the page's own clock (advance still steps and draws)
//         strip:name,n,s     n shots, the clock advanced s seconds between them (after pause:1): name_00.png ...
//         tune:{"hairMode":"spring"}  the first hair motion (one spring), to compare with the chains;
//         tune:{"flick":540}  a turntable flick (deg/s);  tune:{"runin":{}}  a run-in (he runs in from behind)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = 'd:/fotmob/hareef';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const out = opt('out', path.join(HERE, 'out/test'));
const W = +opt('w', 393), H = +opt('h', 852), DPR = +opt('dpr', 2);
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync('D:/Temp/shots', { recursive: true });
process.env.TEMP = process.env.TMP = 'D:/Temp/shots';

const kits = JSON.parse(fs.readFileSync(path.join(APP, 'assets/human/kits.json'), 'utf8')).kits;
const html = fs.readFileSync(path.join(HERE, 'out/look_page.html'), 'utf8');
const harness = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#000}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head><body>
<script>
window.__msgs=[];window.__page=${JSON.stringify(html).replace(/</g, "\\u003c")};
const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=window.__page;document.body.appendChild(f);window.__frame=f;
async function file(name){const c=await caches.open('hareef-look-files-v1');const u=location.origin+'/files/'+encodeURIComponent(name);let r=await c.match(u);if(!r){r=await fetch(u);await c.put(u,r.clone());}return r.arrayBuffer();}
window.addEventListener('message',async(ev)=>{if(ev.source!==f.contentWindow)return;const d=ev.data;if(!d||typeof d.__hareefLook!=='string')return;const m=JSON.parse(d.__hareefLook);window.__msgs.push(m);
 if(m.type==='need'){const data=await file(m.name);f.contentWindow.postMessage({__hareefLookFile:{name:m.name,data}},'*',[data]);}});
window.cmd=(c)=>f.contentWindow.postMessage({__hareefLookCmd:c},'*');
</script></body></html>`;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(harness); }
  const name = decodeURIComponent(u.pathname.replace('/files/', ''));
  const fm = /^face:([ab][12])(-\d+)?$/.exec(name);
  if (fm) { res.writeHead(200, { 'content-type': 'application/octet-stream' }); return res.end(fs.readFileSync('d:/fotmob/studio/photo/out/cut_' + fm[1] + '.png')); }
  const file = name === 'player.zip' ? path.join(APP, 'src/features/avatar/engine/player.zip') : path.join(APP, 'assets/human/kits', name);
  if (!/^[\w.]+$/.test(name) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 300000,
  userDataDir: 'D:/Temp/look-edge-profile',
  defaultViewport: { width: W, height: H, deviceScaleFactor: DPR, isMobile: true, hasTouch: true },
  args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disk-cache-dir=D:/Temp/look-edge-cache', '--disable-breakpad'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)); });
/** the turn that holds our head the way photo <id> holds his: R_photo * R_ours^T (MediaPipe's pose matrices,
 *  column-major 4x4; ours from face_ref.json), row-major 3x3 */
function poseOf(id) {
  const rot = (m) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => m[c * 4 + r]));
  const A = rot(JSON.parse(fs.readFileSync(path.join(HERE, 'out/faces', id + '.json'), 'utf8')).matrix);
  const B = rot(JSON.parse(fs.readFileSync(path.join(HERE, 'face_ref.json'), 'utf8')).matrix);
  const Q = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) Q.push(A[r][0] * B[c][0] + A[r][1] * B[c][1] + A[r][2] * B[c][2]);
  return Q;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kitOf = (id) => { const k = kits.find((x) => x.id === id) ?? kits[0]; return { id: k.id, colors: k.colors, def: kits[0].colors }; };

async function boot() {
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'ready' || m.type === 'fatal'), { timeout: 120000 });
  const r = await page.evaluate(() => window.__msgs.find((m) => m.type === 'ready' || m.type === 'fatal'));
  console.log('BOOT', JSON.stringify(r), 'wall', Date.now() - t0, 'ms');
  const logs = await page.evaluate(() => window.__msgs.filter((m) => m.type === 'log'));
  for (const l of logs) console.log('LOG', l.error);
}
let state = { look: 'night', kit: kitOf('plain'), hair: 'fade_crop', frame: { top: 0.1, bottom: 0.6 }, framing: 'body' };
const send = (c) => page.evaluate((c) => window.cmd(c), c);
await boot();
await send({ type: 'state', ...state });
await sleep(600);
for (const step of argv) {
  const [cmd, ...rest] = step.split(':');
  const arg = rest.join(':');
  if (cmd === 'state') {
    const s = JSON.parse(arg);
    if (s.kit) s.kit = kitOf(s.kit);
    state = { ...state, ...s };
    await send({ type: 'state', ...s });
  } else if (cmd === 'frame') { const [t, b] = arg.split(',').map(Number); await send({ type: 'state', frame: { top: t, bottom: b } }); }
  else if (cmd === 'wait') await sleep(+arg);
  else if (cmd === 'shot') { const f = path.join(out, arg + '.png'); await page.screenshot({ path: f }); console.log('shot', f); }
  else if (cmd === 'yaw') await send({ type: 'yaw', deg: +arg });
  else if (cmd === 'hairrim') { const [c, f, cp, old, ...sh] = arg.split(',').map(Number); await send({ type: 'hairRim', core: c, fringe: f, cap: cp, old: sh.length ? { env: sh[0], spec: sh[1], color: sh[2], rough: sh[3] } : !!old }); }
  else if (cmd === 'celebrate') await send({ type: 'celebrate' });
  else if (cmd === 'advance') await send({ type: 'advance', s: +arg });
  else if (cmd === 'pause') await send({ type: 'pause', on: arg === '1' });
  else if (cmd === 'strip') {
    // strip:name,count,seconds   (paused first) count frames, each advanced by seconds, a shot each: name_00.png ...
    const [nm, cnt, sec] = arg.split(',');
    for (let i = 0; i < +cnt; i++) {
      if (i) await send({ type: 'advance', s: +sec });
      await sleep(150);
      const f = path.join(out, nm + '_' + String(i).padStart(2, '0') + '.png');
      await page.screenshot({ path: f });
    }
    console.log('strip', nm, cnt);
  }
  else if (cmd === 'stats' || cmd === 'fps') {
    if (cmd === 'fps') await sleep(+arg || 3000);
    await page.evaluate(() => { window.__msgs = window.__msgs.filter((m) => m.type !== 'stats'); });
    await send({ type: 'stats' });
    await sleep(300);
    console.log('STATS', JSON.stringify(await page.evaluate(() => window.__msgs.find((m) => m.type === 'stats'))));
  } else if (cmd === 'still') {
    const [nm, fr] = arg.split(',');
    await page.evaluate(() => { window.__msgs = window.__msgs.filter((m) => m.type !== 'still'); });
    const lk = arg.split(',')[2];
    const yw = arg.split(',')[3], at = arg.split(',')[4], sp = arg.split(',')[5];
    await send(fr === 'portrait' ? { type: 'still', id: 1, w: 640, h: 640, framing: 'portrait', look: lk, yaw: yw ? +yw : 0, png: true, rot: at ? poseOf(at) : undefined, span: sp ? +sp : undefined } : fr === 'bust' ? { type: 'still', id: 1, w: 240, h: 300, framing: 'bust', look: lk } : { type: 'still', id: 1, w: 420, h: 640, look: lk, png: !!process.env.STILL_PNG });
    await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'still'), { timeout: 20000 });
    const d = await page.evaluate(() => window.__msgs.find((m) => m.type === 'still').data);
    const f = path.join(out, nm + (d.startsWith('data:image/webp') ? '.webp' : '.png'));
    fs.writeFileSync(f, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'));
    console.log('still', f);
  } else if (cmd === 'face') {
    const [id, ...o] = arg.split(',');
    await page.evaluate(() => { window.__msgs = window.__msgs.filter((m) => m.type !== 'face'); });
    const fj = id === 'off' ? null : JSON.parse(fs.readFileSync(path.join(HERE, 'out/faces', id + '.json'), 'utf8'));
    // the hair mask round his head, as the app's photo engine gives it (hair_masks.mjs), if there is one
    const hj = fj && fs.existsSync(path.join(HERE, 'out/hair', id + '.json')) ? JSON.parse(fs.readFileSync(path.join(HERE, 'out/hair', id + '.json'), 'utf8')) : null;
    const fo = o.length ? JSON.parse(o.join(',')) : undefined;
    // test only: shapeOpts.file -> the per-landmark displacements { D, w } of an experimental fit (gnm/transfer.mjs),
    // for a page whose HareefShape was replaced by inject:<file> (gnm/shape_gnm.js)
    if (fo && fo.shapeOpts && fo.shapeOpts.file) { const x = JSON.parse(fs.readFileSync(fo.shapeOpts.file, 'utf8')); delete fo.shapeOpts.file; Object.assign(fo.shapeOpts, x); }
    const face = id === 'off' ? null : { key: id + (o.length ? '-' + Date.now() : ''), points: fj.points, z: fj.z, matrix: fj.matrix, blend: fj.blend, hair: hj ? hj.hair : undefined, opts: fo };
    state = { ...state, face };
    const t0 = Date.now();
    await send({ type: 'state', face });
    await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'face'), { timeout: 30000 });
    console.log('FACE', id, Date.now() - t0, 'ms', JSON.stringify(await page.evaluate(() => window.__msgs.find((m) => m.type === 'face'))));
  } else if (cmd === 'inject') {
    // test only: run a script file inside the player page (e.g. an experimental HareefShape over the packed one)
    const fr = page.frames().find((x) => x !== page.mainFrame());
    await fr.evaluate(fs.readFileSync(arg, 'utf8'));
    console.log('inject', arg, await fr.evaluate(() => typeof window.HareefShape));
  } else if (cmd === 'facetex') {
    await page.evaluate(() => { window.__msgs = window.__msgs.filter((m) => m.type !== 'faceDebug'); });
    await send({ type: 'faceDebug' });
    await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'faceDebug'), { timeout: 20000 });
    const d = await page.evaluate(() => window.__msgs.find((m) => m.type === 'faceDebug').data);
    if (d) { const f = path.join(out, arg + '.png'); fs.writeFileSync(f, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64')); console.log('facetex', f); }
  } else if (cmd === 'edge') {
    await page.evaluate(() => { window.__msgs = window.__msgs.filter((m) => m.type !== 'edge'); });
    await send({ type: 'edgeCheck' });
    await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'edge'), { timeout: 20000 });
    const r = (await page.evaluate(() => window.__msgs.find((m) => m.type === 'edge'))).result;
    console.log('EDGE', arg, JSON.stringify(r));
    if (process.env.EDGE_LOG) fs.appendFileSync(process.env.EDGE_LOG, JSON.stringify({ label: arg, ...r }) + '\n');
  } else if (cmd === 'tune') await send({ type: 'tune', o: JSON.parse(arg) });
  else if (cmd === 'tone') {
    const v = arg === 'auto' ? null : +arg;
    await page.evaluate(() => { window.__msgs = window.__msgs.filter((m) => m.type !== 'tone'); });
    const t0 = Date.now();
    await send({ type: 'state', tone: v });
    await page.waitForFunction(() => window.__msgs.some((m) => m.type === 'tone'), { timeout: 20000 }).catch(() => {});
    const m = await page.evaluate(() => window.__msgs.find((m) => m.type === 'tone'));
    console.log('TONE', arg, Date.now() - t0, 'ms', JSON.stringify(m ? { tone: m.tone, auto: m.auto, pick: m.pick } : null));
  }
  else if (cmd === 'reload') { await boot(); await send({ type: 'state', ...state }); await sleep(600); }
  else console.log('unknown step', step);
}
await browser.close();
server.close();
