/* HAREEF avatar page bridge: runs inside the app's hidden WebView (native) or hidden iframe (web preview).
 * Packed with avatar_core.js and the assets into one HTML document by pack_app.mjs.
 *
 * host -> page : native  injectJavaScript("window.__avatarCmd({...})")
 *                web     iframe.contentWindow.postMessage({ __hareefAvatarCmd: {...} }, '*')
 * page -> host : native  window.ReactNativeWebView.postMessage(json)
 *                web     window.parent.postMessage({ __hareefAvatar: json }, '*')
 * Commands: { type: 'build', id, image: 'data:image/jpeg;base64,...' }
 * Messages: status {stage} | ready {ms} | fatal {error} | progress {id, stage} | result {id, art, views, info} | result {id, error}
 *
 * Privacy: the photo arrives as a data URL and is only drawn into canvases here. The page's Content-Security-Policy
 * allows connections to the three static CDNs that serve the code and models, and nothing else.
 * Plain ES2017, no template literals (it is embedded in a TS string).
 */
(function () {
  'use strict';
  var CFG = window.__AV_CFG || {};
  var A = window.HareefAvatar;
  var initP = null, ready = false;

  function post(msg) {
    var s = JSON.stringify(msg);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) window.ReactNativeWebView.postMessage(s);
    else if (window.parent && window.parent !== window) window.parent.postMessage({ __hareefAvatar: s }, '*');
    if (window.__hareefSink) window.__hareefSink(msg);
  }
  function errText(e) { return String((e && (e.message || e.name)) || e || 'unknown'); }

  function init() {
    if (initP) return initP;
    var t0 = performance.now();
    post({ type: 'status', stage: 'runtime' });
    var assets = JSON.parse(document.getElementById('av-assets').textContent);
    var cfg = {};
    for (var k in CFG.engine) cfg[k] = CFG.engine[k];
    cfg.template = assets.template; cfg.calib = assets.calib; cfg.athlete = assets.athlete;
    initP = A.init(cfg).then(function (r) {
      ready = true;
      post({ type: 'ready', ms: Math.round(performance.now() - t0), cdn: r.cdn });
    }).catch(function (e) {
      initP = null;
      post({ type: 'fatal', error: errText(e) });
    });
    return initP;
  }

  function nextFrame() { return new Promise(function (r) { setTimeout(r, 0); }); }

  async function build(req) {
    var t0 = performance.now();
    try {
      await init();
      if (!ready) throw new Error('not_ready');
      post({ type: 'progress', id: req.id, stage: 'face' });
      await nextFrame();
      var info = await A.build(req.image, { size: CFG.artSize || 1024 });
      post({ type: 'progress', id: req.id, stage: 'render' });
      await nextFrame();
      var art = A.render({ yaw: 0, shot: 'card', bg: null, size: CFG.artSize || 1024, type: 'image/webp', quality: 0.92 });
      var views = (CFG.views || [-28, 0, 28]).map(function (y) { return A.render({ yaw: y, shot: 'head', bg: null, size: CFG.viewSize || 360, type: 'image/webp', quality: 0.85 }); });
      post({ type: 'result', id: req.id, art: art, views: views, info: { pose: info.pose, faceWidthPx: info.faceWidthPx, ms: Math.round(performance.now() - t0) } });
    } catch (e) {
      post({ type: 'result', id: req.id, error: errText(e) });
    }
  }

  window.__avatarCmd = function (c) {
    if (!c || typeof c !== 'object') return;
    if (c.type === 'build') build(c);
    else if (c.type === 'init') init();
  };
  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    var d = ev.data;
    if (d && d.__hareefAvatarCmd) window.__avatarCmd(d.__hareefAvatarCmd);
  });
  window.addEventListener('error', function (e) { post({ type: 'log', error: errText(e && e.error ? e.error : e.message) }); });
  init();
})();
