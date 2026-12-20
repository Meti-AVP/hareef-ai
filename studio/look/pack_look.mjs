// Pack the live 3D player ("your player", route /avatar) into ONE offline HTML document for the app's WebView/iframe.
//   node pack_look.mjs [--page-only]   (--page-only: out/look_page.html alone, for page_test.mjs; the app keeps its page)
//   -> d:/fotmob/hareef/src/features/avatar/engine/page.generated.ts   export const PLAYER_PAGE_HTML, PLAYER_FILES
//   -> d:/fotmob/hareef/src/features/avatar/engine/player.zip          assets/human/player.glb in a real zip (deflate)
//   -> out/look_page.html                                               the same document, for page_test.mjs
// Contents of the page: three.js r170 (MIT) + its GLTFLoader, BufferGeometryUtils and RoomEnvironment (MIT, from the
// three package) turned into one classic script, then player_core.js, tone_core.js, shape_core.js, face_core.js,
// page_bridge.js (ours). Nothing is fetched from
// the network: the GLB and the kit masks come from the app itself (see src/features/avatar/bridge.ts).
// Why a zip: Metro only serves known asset extensions (no .glb without a metro.config.js), and .zip is one of them.
// The deflate also halves what crosses the native bridge (8.1 MB -> 4.4 MB).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const { minify } = createRequire('d:/fotmob/hareef/package.json')('terser');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = 'd:/fotmob/hareef';
const ENGINE = path.join(APP, 'src/features/avatar/engine');
const THREE = 'd:/fotmob/studio/node_modules/three';
const read = (f) => fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
const hash = (b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 12);

/* 1. three.js as a classic script: window.THREE ------------------------------------------------------------------- */
function threeClassic() {
  const src = read(path.join(THREE, 'build/three.module.min.js'));
  const m = src.match(/export\s*\{([^}]*)\}\s*;?\s*$/);
  if (!m) throw new Error('three: no trailing export block');
  const pairs = m[1].split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const [local, , exported] = s.split(/\s+/);
    return `${exported ?? local}:${local}`;
  });
  return `(function(){${src.slice(0, m.index)}\nwindow.THREE={${pairs.join(',')}};})();`;
}

/** an example module as a function scope that takes its imports from THREE (and earlier modules) and returns its exports */
function exampleModule(file, name, extraImports = {}) {
  let src = read(path.join(THREE, 'examples/jsm', file));
  src = src.replace(/import\s*\{([^}]*)\}\s*from\s*['"]three['"]\s*;?/g, (_, list) => `const {${list.replace(/\s+as\s+/g, ': ')}} = window.THREE;`);
  for (const [spec, from] of Object.entries(extraImports)) {
    const re = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${spec.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}['"]\\s*;?`, 'g');
    src = src.replace(re, (_, list) => `const {${list}} = ${from};`);
  }
  const exported = [];
  src = src.replace(/export\s*\{([^}]*)\}\s*;?/g, (_, list) => {
    exported.push(...list.split(',').map((s) => s.trim()).filter(Boolean));
    return '';
  });
  src = src.replace(/export\s+(function|class|const|let)\s+([A-Za-z0-9_$]+)/g, (_, kw, id) => {
    exported.push(id);
    return `${kw} ${id}`;
  });
  if (/\bimport\s|\bexport\s/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))) throw new Error(`${file}: import/export left`);
  return `var ${name} = (function(){\n${src}\nreturn {${[...new Set(exported)].join(',')}};\n})();\n`;
}

const libs =
  exampleModule('utils/BufferGeometryUtils.js', '__BGU') +
  exampleModule('loaders/GLTFLoader.js', '__GLTF', { '../utils/BufferGeometryUtils.js': '__BGU' }) +
  exampleModule('environments/RoomEnvironment.js', '__ROOM') +
  'window.GLTFLoader = __GLTF.GLTFLoader; window.RoomEnvironment = __ROOM.RoomEnvironment;';
const libsMin = await minify(libs, { compress: { passes: 2 }, mangle: true, format: { comments: /@license|SPDX/ } });
if (!libsMin.code) throw new Error('terser failed');

/* 2. the GLB, zipped (one entry, deflate) ------------------------------------------------------------------------ */
function zipOne(name, data) {
  const comp = zlib.deflateRawSync(data, { level: 9 });
  const crc = zlib.crc32(data) >>> 0;
  const nm = Buffer.from(name, 'utf8');
  const d = new Date(2026, 11, 20, 12, 0, 0);
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6); local.writeUInt16LE(8, 8);
  local.writeUInt16LE(time, 10); local.writeUInt16LE(date, 12); local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nm.length, 26); local.writeUInt16LE(0, 28);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0, 8);
  central.writeUInt16LE(8, 10); central.writeUInt16LE(time, 12); central.writeUInt16LE(date, 14); central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(comp.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(nm.length, 28);
  // extra, comment, disk, internal attrs = 0; external attrs = 0; local header at offset 0
  const cdOffset = local.length + nm.length + comp.length;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + nm.length, 12); end.writeUInt32LE(cdOffset, 16);
  return Buffer.concat([local, nm, comp, central, nm, end]);
}
const glb = fs.readFileSync(path.join(APP, 'assets/human/player.glb'));
const zip = zipOne('player.glb', glb);
fs.mkdirSync(ENGINE, { recursive: true });
fs.writeFileSync(path.join(ENGINE, 'player.zip'), zip);

/* 3. the files the page asks the app for, with a version each (the page's cache key) ----------------------------- */
const kits = JSON.parse(read(path.join(APP, 'assets/human/kits.json')));
const files = { 'player.zip': hash(zip) };
for (const k of kits.kits) files[`mask_${k.id}.png`] = hash(fs.readFileSync(path.join(APP, `assets/human/kits/mask_${k.id}.png`)));

/* 4. the face calibration (face_calib.mjs): each landmark's UV on our head, MediaPipe's triangulation ----------------- */
const cal = JSON.parse(read(path.join(HERE, 'face_calib.json')));
if (cal.glb.bytes !== glb.length) console.warn('WARNING: face_calib.json was made for a different player.glb (' + cal.glb.bytes + ' bytes, now ' + glb.length + '): run face_calib.mjs again');
// uv: where each landmark sits in the head texture; ref: where it sits on our head seen front-on (x, y in metres),
// the yardstick for how much of each triangle a photo really shows (a turned face squeezes its far side)
// p: each landmark's rest position on our head (metres, the model's root frame: the shape fit's centres); mp:
// MediaPipe's own reading of our head as the app shows it (face_ref.json from likeness.mjs --ref: x, y, depth, pose,
// blendshapes; size: metres across the render), what his photo's reading is compared with (shape_core.js)
const ref = JSON.parse(read(path.join(HERE, 'face_ref.json')));
const faceCal = {
  uv: cal.lm.flatMap((l) => (l ? [+l.uv[0].toFixed(5), +l.uv[1].toFixed(5)] : [0, 0])),
  ref: cal.lm.flatMap((l) => (l ? [+l.p[0].toFixed(5), +l.p[1].toFixed(5)] : [0, 0])),
  tri: cal.tri,
  tex: cal.tex,
  p: cal.lm.flatMap((l) => l.p.map((x) => +x.toFixed(5))),
  mp: { points: ref.points, z: ref.z, size: ref.size || 2 * ref.half, matrix: ref.matrix, blend: ref.blend },
};

/* 5. the page ----------------------------------------------------------------------------------------------------- */
// the build: one content hash over everything the page runs and every file it caches (the engine state reports it,
// the app shows it in development; the page's cache entries are keyed on each file's own hash, CFG.files)
const SCRIPTS = ['player_core.js', 'tone_core.js', 'hair_core.js', 'shape_core.js', 'face_core.js', 'page_bridge.js'];
const build = hash(Buffer.from(JSON.stringify(files) + JSON.stringify(faceCal) + SCRIPTS.map((f) => read(path.join(HERE, f))).join('\n') + threeClassic() + libsMin.code));
const cfg = { files, glbBytes: glb.length, build };
const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  'connect-src blob: data:',
  'img-src data: blob:',
  "style-src 'unsafe-inline'",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-src 'none'",
].join('; ');
const noClose = (s) => s.replace(/<\/(script)/gi, '<\\/$1');
const css =
  'html,body{margin:0;height:100%;overflow:hidden;background:var(--bg,#0B0D0B);touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}' +
  '#bg{position:fixed;inset:0;transition:opacity .5s}' +
  'canvas{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none;opacity:0;transition:opacity .6s ease-out}';
const html =
  '<!doctype html><html><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">' +
  `<meta http-equiv="Content-Security-Policy" content="${CSP}">` +
  `<style>${css}</style></head><body><div id="bg"></div>` +
  `<script>window.__LOOK_CFG=${JSON.stringify(cfg)};</script>` +
  `<script>${noClose(threeClassic())}</script>` +
  `<script>${noClose(libsMin.code)}</script>` +
  `<script>${noClose(read(path.join(HERE, 'player_core.js')))}</script>` +
  `<script>${noClose(read(path.join(HERE, 'tone_core.js')))}</script>` +
  `<script>${noClose(read(path.join(HERE, 'hair_core.js')))}</script>` +
  `<script>window.__FACE_CAL=${JSON.stringify(faceCal)};</script>` +
  `<script>${noClose(read(path.join(HERE, 'shape_core.js')))}</script>` +
  `<script>${noClose(read(path.join(HERE, 'face_core.js')))}</script>` +
  `<script>${noClose(read(path.join(HERE, 'page_bridge.js')))}</script>` +
  '</body></html>';

fs.writeFileSync(path.join(HERE, 'out/look_page.html'), html);
if (process.argv.includes('--page-only')) {
  console.log('html', (html.length / 1024).toFixed(0), 'KB -> out/look_page.html only');
  process.exit(0);
}
// the swatches, for the app (tone_core.js is plain ES2017 with a CommonJS export)
const toneMod = { exports: {} };
new Function('module', read(path.join(HERE, 'tone_core.js')))(toneMod);
const tones = toneMod.exports;
const hairMod = { exports: {} };
new Function('module', read(path.join(HERE, 'hair_core.js')))(hairMod);
const hairs = hairMod.exports;
const ts =
  '/* eslint-disable */\n' +
  '// GENERATED by d:/fotmob/studio/look/pack_look.mjs from player_core.js + tone_core.js + hair_core.js + shape_core.js + face_core.js + page_bridge.js + face_calib.json + face_ref.json + three.js r170. Do not edit.\n' +
  '// Licences: three.js and its examples MIT; engine code ours. The page fetches nothing: the app hands it the files.\n' +
  `export const PLAYER_PAGE_HTML: string = ${JSON.stringify(html)};\n` +
  '/** the files the page asks for, with the version it caches them under */\n' +
  `export const PLAYER_FILES: Record<string, string> = ${JSON.stringify(files)};\n` +
  '/** the eight skin tones of tone_core.js (light to deep brown), for the Face tab\'s swatch row; DEFAULT_TONE: no photo, no pick */\n' +
  `export const SKIN_TONES: { id: number; ar: string; en: string; hex: string }[] = ${JSON.stringify(tones.SWATCHES.map((t) => ({ id: t.id, ar: t.ar, en: t.en, hex: t.hex })))};\n` +
  `export const DEFAULT_TONE = ${tones.DEFAULT};\n` +
  '/** the seven hair colours of hair_core.js (dark to light, then auburn and grey), for the Hair tab\'s dot row; DEFAULT_HAIR_COLOR: no photo, no pick */\n' +
  `export const HAIR_COLORS: { id: number; key: string; ar: string; en: string; hex: string }[] = ${JSON.stringify(hairs.COLORS.map((c) => ({ id: c.id, key: c.key, ar: c.ar, en: c.en, hex: c.hex })))};\n` +
  `export const DEFAULT_HAIR_COLOR = ${hairs.DEFAULT};\n` +
  '/** the engine build (a content hash of the page and its files): the page reports it when it is ready */\n' +
  `export const PLAYER_BUILD = ${JSON.stringify(build)};\n`;
fs.writeFileSync(path.join(ENGINE, 'page.generated.ts'), ts);
console.log('build', build, 'html', (html.length / 1024).toFixed(0), 'KB; zip', (zip.length / 1048576).toFixed(2), 'MB (glb', (glb.length / 1048576).toFixed(2), 'MB) ->', ENGINE);
