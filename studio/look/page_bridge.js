/* HAREEF live 3D player: page side of the bridge (packed after player_core.js by pack_look.mjs).
 *
 * host -> page : native  injectJavaScript("window.__lookCmd({...})") and, for files, "window.__lookFile(name, i, n, b64)"
 *                web     iframe.contentWindow.postMessage({ __hareefLookCmd: {...} } | { __hareefLookFile: {name, data} }, '*')
 * page -> host : native  window.ReactNativeWebView.postMessage(json)
 *                web     window.parent.postMessage({ __hareefLook: json }, '*')
 * Commands : state {look?, kit?, hair?, frame?, framing? (body | head | face), flourish?, face?, tone?}
 *            | celebrate | still {id, w, h, yaw?, look?, framing? (body | bust | portrait), png?}
 *            | yaw {deg}
 *            | advance {s} | pause {on} | stats | dispose
 * Messages : hello | need {name} | progress {p} | ready {ms, info, cached} | fatal {error} | celebrate {name}
 *            | still {id, data} | stats {...} | log {error} | face {on, stats?, error?, tone}
 *            | tone {tone, auto, pick, measure}
 *
 * His face: state.face = { key, points, z?, matrix?, blend? } (478 landmark x, y pairs as fractions of his card
 * cut-out; their depths, the head's pose matrix and the blendshapes, from the same Face Landmarker run) or null. The
 * page asks for the picture as the file "face:<key>" and the app hands over the bytes of his cut-out; it is decoded
 * here, painted into the skin texture (face_core.js), our head is bent toward his shape (shape_core.js: from the
 * landmarks only), and the picture is kept in this page's memory only while it shows him (to repaint the skin when he
 * picks another tone). It is never put in the page's Cache Storage and never leaves the phone.
 *
 * His skin tone: state.tone = his pick of the eight swatches (0 very fair .. 7 deep brown, tone_core.js) or null for
 * the one his photo measured (or the default, the Egyptian median). The page answers with "tone" (and the face
 * message carries it): tone in use, auto (measured on his photo, or null), pick.
 *
 * Files (the GLB in a zip, the kit masks) come from the app, never from the network: the page asks ("need"), the app
 * answers with the bytes. The page keeps them in its own Cache Storage under the version pack_look.mjs wrote, so later
 * launches do not cross the bridge at all. The web preview's frame is sandboxed (no Cache Storage): there the app
 * keeps them in its own Cache Storage instead (PlayerView.web.tsx). Plain ES2017, no template literals.
 */
(function () {
  'use strict';
  var CFG = window.__LOOK_CFG || { files: {} };
  var L = window.HareefLook;
  var t0 = performance.now();
  var waiting = {};
  var chunks = {};
  var fromCache = 0, fromHost = 0;

  function post(msg) {
    var s = JSON.stringify(msg);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) window.ReactNativeWebView.postMessage(s);
    else if (window.parent && window.parent !== window) window.parent.postMessage({ __hareefLook: s }, '*');
    if (window.__hareefSink) window.__hareefSink(msg);
  }
  function errText(e) { return String((e && (e.message || e.name)) || e || 'unknown'); }

  var cacheP = null;
  function openCache() {
    if (!cacheP) cacheP = (function () {
      try { return self.caches ? self.caches.open('hareef-look-v1').catch(function () { return null; }) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); }
    })();
    return cacheP;
  }
  function cacheKey(name) { return 'https://hareef.local/look-cache/' + (CFG.files[name] || '0') + '/' + name; }

  async function getFile(name) {
    var cache = await openCache();
    if (cache) {
      try {
        var hit = await cache.match(cacheKey(name));
        if (hit) { fromCache++; return await hit.arrayBuffer(); }
      } catch (e) { /* fall through to the app */ }
    }
    var buf = await askHost(name);
    fromHost++;
    if (cache) {
      try {
        await cache.put(cacheKey(name), new Response(buf.slice(0)));
        // drop older versions of the same file
        var keys = await cache.keys();
        keys.forEach(function (k) { if (k.url.slice(-name.length - 1) === '/' + name && k.url !== cacheKey(name)) cache.delete(k); });
      } catch (e) { /* storage full: next time from the app again */ }
    }
    return buf;
  }

  /** whatever an older build cached that this one does not use goes (every entry is keyed on its file's content hash,
   *  CFG.files, written by pack_look.mjs: a new build's files are new entries, the old ones are dropped here) */
  function pruneCache() {
    openCache().then(function (cache) {
      if (!cache) return null;
      var keep = Object.keys(CFG.files).map(cacheKey);
      return cache.keys().then(function (keys) { keys.forEach(function (k) { if (keep.indexOf(k.url) < 0) cache.delete(k); }); });
    }).catch(function () { /* nothing to drop */ });
  }

  function askHost(name) {
    return new Promise(function (resolve, reject) {
      var w = waiting[name];
      if (!w) {
        w = waiting[name] = [];
        post({ type: 'need', name: name });
      }
      w.push({ resolve: resolve, reject: reject });
      setTimeout(function () { reject(new Error('file_timeout:' + name)); }, 90000);
    });
  }
  function deliver(name, buf) {
    var w = waiting[name] || [];
    delete waiting[name];
    w.forEach(function (x) { x.resolve(buf); });
  }
  function failFile(name, err) {
    var w = waiting[name] || [];
    delete waiting[name];
    w.forEach(function (x) { x.reject(new Error(err || 'file_failed:' + name)); });
  }

  /** native: a file arrives as n base64 chunks */
  window.__lookFile = function (name, i, n, b64) {
    if (b64 == null) { failFile(name, 'file_failed:' + name); return; }
    var c = chunks[name];
    if (!c || c.n !== n) c = chunks[name] = { n: n, got: 0, parts: new Array(n) };
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    if (!c.parts[i]) c.got++;
    c.parts[i] = u;
    if (name === 'player.zip') post({ type: 'progress', p: 0.15 + 0.55 * (c.got / n) });
    if (c.got < n) return;
    delete chunks[name];
    var len = 0;
    c.parts.forEach(function (p) { len += p.length; });
    var all = new Uint8Array(len), o = 0;
    c.parts.forEach(function (p) { all.set(p, o); o += p.length; });
    deliver(name, all.buffer);
  };

  async function unzip(buf) {
    var dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x04034b50) throw new Error('zip_signature');
    var method = dv.getUint16(8, true), size = dv.getUint32(18, true), nlen = dv.getUint16(26, true), elen = dv.getUint16(28, true);
    var data = new Uint8Array(buf, 30 + nlen + elen, size);
    if (method === 0) return data.slice().buffer;
    if (typeof DecompressionStream === 'undefined') throw new Error('no_decompression_stream');
    return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  }

  async function toImage(buf) {
    var blob = new Blob([buf], { type: 'image/png' });
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { /* fall back to an <img> */ }
    }
    return await new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('mask_decode')); };
      img.src = url;
    });
  }

  var maskLoading = {};
  function loadMask(id) {
    if (maskLoading[id]) return;
    maskLoading[id] = true;
    getFile('mask_' + id + '.png').then(toImage).then(function (img) { L.addMask(id, img); }).catch(function (e) {
      maskLoading[id] = false;
      post({ type: 'log', error: 'mask ' + id + ': ' + errText(e) });
    });
  }

  /* ---- his face ---- */
  var modelReady = null, markReady = null;
  modelReady = new Promise(function (r) { markReady = r; });
  var faceKey = null, faceSeq = 0, faceP = null;
  function wantFace(f) {
    var key = f && f.key && f.points ? String(f.key) : null;
    if (key === faceKey) return;
    faceKey = key;
    var seq = ++faceSeq;
    if (!key) {
      faceP = modelReady.then(function () { if (seq === faceSeq) { L.setFace(null); post({ type: 'face', on: false, tone: toneMsg(), hair: hairMsg() }); } });
      return;
    }
    faceP = askHost('face:' + key).then(toImage).then(function (img) {
      return modelReady.then(function () {
        if (seq !== faceSeq) return;
        var st = L.setFace({ image: img, points: f.points, z: f.z, matrix: f.matrix, blend: f.blend, hair: f.hair, opts: f.opts });
        if (img.close) img.close();
        post({ type: 'face', on: true, stats: st, tone: toneMsg(), hair: hairMsg() });
      });
    }).catch(function (e) {
      if (seq !== faceSeq) return;
      faceKey = null;
      post({ type: 'face', on: false, error: errText(e), tone: toneMsg(), hair: hairMsg() });
    });
  }

  function toneMsg() { var t = L.toneState(); return { tone: t.tone, auto: t.auto, pick: t.pick }; }
  /** his cut and hair colour: in use, suggested by his photo, his pick; why: what the photo showed (for the app's line) */
  function hairMsg() {
    var h = L.hairState(), m = h.measure;
    return { style: h.style, color: h.color, why: m ? { lab: m.lab, feats: m.feats, why: m.why, margin: m.colorMargin } : null };
  }
  var tonePick;
  function wantTone(v) {
    v = v == null ? null : v;
    if (v === tonePick) return;
    tonePick = v;
    var t = L.setTone(v);
    post({ type: 'tone', tone: t.tone, auto: t.auto, pick: t.pick, measure: t.measure });
  }

  function apply(c) {
    if ('tone' in c) wantTone(c.tone);
    if ('face' in c) wantFace(c.face);
    if (c.look) L.setLook(c.look);
    if (c.frame || c.framing) L.setFrame(c.frame, c.framing);
    // his cut: an id, or null for the one his photo suggests; his hair colour: an index, or null for his photo's
    if ('hair' in c) { L.setHairPick(c.hair, !!c.flourish); post(Object.assign({ type: 'hair' }, hairMsg())); }
    if ('hairColor' in c) { L.setHairColor(c.hairColor); post(Object.assign({ type: 'hair' }, hairMsg())); }
    if (c.kit) L.setKit(c.kit, !!c.flourish);
  }

  window.__lookCmd = function (c) {
    if (!c || typeof c !== 'object') return;
    try {
      switch (c.type) {
        case 'state': apply(c); break;
        case 'celebrate': L.celebrate(); break;
        case 'still': post({ type: 'still', id: c.id, data: L.still(c) }); break;
        case 'yaw': L.setYaw(c.deg); break;
        case 'hairRim': L.setHairRim(c.core, c.fringe, c.cap, c.old); break;
        case 'faceDebug': post({ type: 'faceDebug', data: L.faceDebug(c.box) }); break;
        case 'edgeCheck': post({ type: 'edge', result: L.edgeCheck() }); break;
        case 'tune': L.tune(c.o || {}); break;
        case 'advance': L.advance(c.s); break;
        case 'pause': L.pause(c.on); break;
        case 'stats': post({ type: 'stats', fps: L.fps(), info: L.info(), state: L.state(), files: { cache: fromCache, host: fromHost } }); break;
        case 'fileError': failFile(c.name); break;
        case 'dispose': L.dispose(); break;
        default: break;
      }
    } catch (e) { post({ type: 'log', error: c.type + ': ' + errText(e) }); }
  };
  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    var d = ev.data;
    if (!d) return;
    if (d.__hareefLookCmd) window.__lookCmd(d.__hareefLookCmd);
    else if (d.__hareefLookFile) {
      var f = d.__hareefLookFile;
      if (f.data) deliver(f.name, f.data); else failFile(f.name);
    }
  });
  window.addEventListener('pagehide', function () { L.dispose(); });
  window.addEventListener('error', function (e) { post({ type: 'log', error: errText(e && e.error ? e.error : e.message) }); });

  async function start() {
    L.onEvent(function (ev) {
      if (ev.type === 'masks?') ev.ids.forEach(loadMask);
      else post(ev);
    });
    var canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    L.init(canvas);
    post({ type: 'hello', build: CFG.build || null });
    post({ type: 'progress', p: 0.08 });
    var zip = await getFile('player.zip');
    post({ type: 'progress', p: 0.72 });
    var glb = await unzip(zip);
    post({ type: 'progress', p: 0.82 });
    var info = await L.loadModel(glb);
    markReady();
    pruneCache();
    // his face, if one is on its way, goes on before the first picture (at most a few seconds)
    if (faceP) await Promise.race([faceP, new Promise(function (r) { setTimeout(r, 4000); })]);
    // two frames so the first picture is on screen before the app lifts its placeholder
    await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
    post({ type: 'ready', ms: Math.round(performance.now() - t0), info: info, cached: fromCache > 0, tone: toneMsg(), hair: hairMsg(), build: CFG.build || null });
  }
  start().catch(function (e) { post({ type: 'fatal', error: errText(e) }); });
})();
