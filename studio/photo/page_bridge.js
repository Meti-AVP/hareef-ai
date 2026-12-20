/* HAREEF card-photo page bridge: runs inside the app's hidden WebView (native) or hidden iframe (web preview).
 * Packed with photo_core.js into one HTML document by pack_photo.mjs.
 *
 * host -> page : native  injectJavaScript("window.__photoCmd({...})")
 *                web     iframe.contentWindow.postMessage({ __hareefPhotoCmd: {...} }, '*')
 * page -> host : native  window.ReactNativeWebView.postMessage(json)
 *                web     window.parent.postMessage({ __hareefPhoto: json }, '*')
 * Commands: { type: 'cut', id, image: 'data:image/jpeg;base64,...', format?: 'png' | 'webp' } | { type: 'init' }
 *           | { type: 'face', id, image }   (the face's landmarks in a picture, for the 3D player)
 *           | { type: 'file', url, data: ArrayBuffer | null }   (web preview only: a runtime/model file the app keeps)
 * Messages: ready {ms} | fatal {error} | progress {id, stage, preview?} | result {id, art, info} | result {id, error}
 *           | face {id, w, h, points, z, blend, matrix, hair} | face {id, error}
 *           | file? {url}   (web preview only: the frame has no Cache Storage, so it asks the app for the file)
 *
 * Privacy: the photo arrives as a data URL and is only drawn into canvases here; the cut-out goes back to the app by
 * postMessage and nowhere else. The page's only network traffic is GETs for the runtime and model files (see the
 * PRIVACY note in photo_core.js); its Content-Security-Policy blocks every other host, forms, frames and navigation.
 * Plain ES2017, no template literals (it is embedded in a TS string).
 */
(function () {
  'use strict';
  var CFG = window.__PH_CFG || {};
  var P = window.HareefPhoto;
  var initP = null, ready = false;

  function post(msg) {
    var s = JSON.stringify(msg);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) window.ReactNativeWebView.postMessage(s);
    else if (window.parent && window.parent !== window) window.parent.postMessage({ __hareefPhoto: s }, '*');
    if (window.__hareefSink) window.__hareefSink(msg);
  }
  /* the web preview's opaque frame asks the app for runtime/model files (the phone's WebView has Cache Storage) */
  var fileWaiters = {};
  function askHost(url) {
    if (window.ReactNativeWebView || !window.parent || window.parent === window) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var done = false;
      var finish = function (d) { if (done) return; done = true; delete fileWaiters[url]; resolve(d); };
      fileWaiters[url] = finish;
      setTimeout(function () { finish(null); }, 120000);
      post({ type: 'file?', url: url });
    });
  }
  if (P && P.setAskHost) P.setAskHost(askHost);

  function errText(e) { return String((e && (e.message || e.name)) || e || 'unknown'); }

  function init() {
    if (initP) return initP;
    var t0 = performance.now();
    initP = P.init(CFG).then(function (r) {
      ready = true;
      post({ type: 'ready', ms: Math.round(performance.now() - t0), cdn: r.cdn, cache: r.cache });
    }).catch(function (e) {
      initP = null;
      post({ type: 'fatal', error: errText(e) });
    });
    return initP;
  }

  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

  /** a small JPEG of the framed photo: the phone shows it filling the card while the cut-out is made */
  function preview(c) {
    var w = 240, h = Math.round((c.height / c.width) * w), s = document.createElement('canvas');
    s.width = w; s.height = h;
    s.getContext('2d').drawImage(c, 0, 0, w, h);
    return s.toDataURL('image/jpeg', 0.7);
  }

  async function cut(req) {
    try {
      await init();
      if (!ready) throw new Error('not_ready');
      post({ type: 'progress', id: req.id, stage: 'face' });
      await tick();
      var r = await P.cut(req.image, {
        type: req.format === 'webp' ? 'image/webp' : 'image/png',
        quality: 0.92,
        debug: !!req.debug,
        progress: function (stage, c) { post({ type: 'progress', id: req.id, stage: stage, preview: c ? preview(c) : undefined }); }
      });
      post({ type: 'result', id: req.id, art: r.art, info: r.info, debug: r.debug });
    } catch (e) {
      post({ type: 'result', id: req.id, error: errText(e) });
    }
  }

  async function face(req) {
    try {
      await init();
      if (!ready) throw new Error('not_ready');
      var r = await P.face(req.image);
      post({ type: 'face', id: req.id, w: r.w, h: r.h, points: r.points, z: r.z, blend: r.blend, matrix: r.matrix, hair: r.hair });
    } catch (e) {
      post({ type: 'face', id: req.id, error: errText(e) });
    }
  }

  window.__photoCmd = function (c) {
    if (!c || typeof c !== 'object') return;
    if (c.type === 'cut') cut(c);
    else if (c.type === 'face') face(c);
    else if (c.type === 'init') init();
    else if (c.type === 'file' && fileWaiters[c.url]) fileWaiters[c.url](c.data instanceof ArrayBuffer ? c.data : null);
  };
  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    var d = ev.data;
    if (d && d.__hareefPhotoCmd) window.__photoCmd(d.__hareefPhotoCmd);
  });
  window.addEventListener('error', function (e) { post({ type: 'log', error: errText(e && e.error ? e.error : e.message) }); });
  init();
})();
