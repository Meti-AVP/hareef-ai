/* HAREEF card photo engine: one photo in, the player's cut-out framed for his card out. All on the phone.
 *
 *   HareefPhoto.init(cfg)            loads MediaPipe Tasks Vision (Face Landmarker, Selfie Multiclass segmenter,
 *                                    Hair segmenter) from the CDN; resolves when ready
 *   HareefPhoto.cut(dataUrl, opts)   -> { art: data URL (transparent PNG/WebP), preview, info }
 *
 * Steps (docs/DIRECTION_1219B.md section 1):
 *  1. Face Landmarker: pupils, chin, head pose. Checks: a face, facing the camera, big enough.
 *  2. Framing: eyes level (roll removed), the same head size and eye position on every card (FRAMING constants,
 *     measured on the reference cards), drawn into the card's photo frame at 10 px per card unit.
 *  3. Cut-out: Selfie Multiclass (person) + Hair segmenter (hair detail), refined at full resolution with a colour
 *     guided filter (He et al. 2013) so hair edges follow the photo, then edge colours decontaminated with blur-fusion
 *     foreground estimation (Forte & Pitie 2021): no halo of the old background.
 *  4. Neutral prep, the same for every family: face exposure normalised, gentle local contrast ("clarity") and a fine
 *     sharpen. No skin smoothing. Family looks (B&W, warm, cool, rim light) are applied by the card at render time.
 *  5. Where the photo itself ends inside the frame (a tight crop), the person fades out instead of being cut.
 *
 * Plain ES2017 (it is embedded in a TS string).
 */
(function () {
  'use strict';
  var CFG = {}, faceLm = null, mcSeg = null, hairSeg = null, CDN = null;

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function now() { return performance.now(); }

  /* ---------------------------------------------------------------- loading
   * PRIVACY (the users are minors; the photo must never leave the phone). Every network request this page makes is
   * a plain GET for a static file: the MediaPipe runtime (vision_bundle.mjs, the wasm loader and binary) from
   * jsDelivr or unpkg, and the three model files from storage.googleapis.com. That is all: no request carries a body,
   * a query string or anything derived from the photo, and nothing here or in page_bridge.js calls fetch/XHR/
   * sendBeacon/WebSocket with photo data. The photo comes in as a data URL, is decoded into canvases in memory, and
   * the only thing that leaves this page is the finished cut-out, posted back to the app itself (postMessage). The
   * page's Content-Security-Policy (pack_photo.mjs) blocks every other host, forms, frames and navigation. In the web
   * preview the sandboxed frame asks the app for these same files ("file?", page_bridge.js); the app fetches them
   * with the same plain GETs from the same three hosts and nothing else (PhotoHost.web.tsx). Checked with a network
   * log on every engine test (page_test.mjs, and shots.mjs --netlog in the app; expected: GET only, these hosts).
   */
  var MODEL_CACHE = 'hareef-photo-models-v1';
  var cacheInfo = { store: 'http', hits: 0, fetched: 0, host: 0 };
  /** set by page_bridge.js: asks the app for a file it keeps (url -> Promise<ArrayBuffer | null>) */
  var askHost = null;

  async function openCache() {
    try { return self.caches ? await self.caches.open(MODEL_CACHE) : null; } catch (e) { return null; }
  }

  /** A model file's bytes: from the page's Cache Storage after the first download (so the models survive app
   *  restarts and work offline whatever the CDN's cache headers say). The web preview runs this page in a sandboxed,
   *  opaque-origin frame, which has no Cache Storage and whose HTTP cache is not kept between loads: there the app
   *  hands the same files in from its own Cache Storage (PhotoHost.web.tsx), and only if it cannot, the page GETs
   *  them itself. */
  async function modelBytes(url) {
    var cache = await openCache();
    if (!cache && askHost) {
      var given = await askHost(url);
      if (given) { cacheInfo.store = 'app'; cacheInfo.host++; return new Uint8Array(given); }
    }
    if (cache) {
      cacheInfo.store = 'cache-storage';
      try {
        var hit = await cache.match(url);
        if (hit) { cacheInfo.hits++; return new Uint8Array(await hit.arrayBuffer()); }
      } catch (e) { /* fall through to the network */ }
    }
    var res = await fetch(url, { method: 'GET', credentials: 'omit', mode: 'cors', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error('model_http_' + res.status);
    cacheInfo.fetched++;
    if (cache) { try { await cache.put(url, res.clone()); } catch (e) { /* storage full: next time from the network */ } }
    return new Uint8Array(await res.arrayBuffer());
  }

  async function loadVision() {
    var cdns = CFG.mp || [], last = null;
    // the three models download in parallel with the runtime
    var modelsFailed = false;
    function getModels() {
      modelsFailed = false;
      var pr = Promise.all([modelBytes(CFG.faceModel), modelBytes(CFG.personModel), modelBytes(CFG.hairModel)]);
      pr.catch(function () { modelsFailed = true; });
      return pr;
    }
    var models = getModels();
    for (var i = 0; i < cdns.length; i++) {
      try {
        var vision = await import(cdns[i] + '/vision_bundle.mjs');
        var fs = await vision.FilesetResolver.forVisionTasks(cdns[i] + '/wasm');
        if (askHost && !(await openCache())) {
          // the web preview's frame: the runtime's wasm binary from the app too
          var wasm = await askHost(fs.wasmBinaryPath);
          if (wasm) fs.wasmBinaryPath = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
        }
        var m = await models;
        faceLm = await vision.FaceLandmarker.createFromOptions(fs, {
          baseOptions: { modelAssetBuffer: m[0], delegate: 'CPU' }, canvas: document.createElement('canvas'),
          runningMode: 'IMAGE', numFaces: 2, outputFacialTransformationMatrixes: true, outputFaceBlendshapes: true, minFaceDetectionConfidence: 0.35, minFacePresenceConfidence: 0.35
        });
        mcSeg = await vision.ImageSegmenter.createFromOptions(fs, {
          baseOptions: { modelAssetBuffer: m[1], delegate: 'CPU' }, canvas: document.createElement('canvas'),
          runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false
        });
        hairSeg = await vision.ImageSegmenter.createFromOptions(fs, {
          baseOptions: { modelAssetBuffer: m[2], delegate: 'CPU' }, canvas: document.createElement('canvas'),
          runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false
        });
        return cdns[i];
      } catch (e) {
        last = e;
        // the models failed (not the runtime CDN): fetch them again on the next pass
        if (modelsFailed) models = getModels();
      }
    }
    throw last || new Error('mediapipe_unavailable');
  }

  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error('bad_image')); };
      im.src = src;
    });
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function toCanvas(img, max) {
    var w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    var s = Math.min(1, max / Math.max(w0, h0));
    var c = canvas(Math.round(w0 * s), Math.round(h0 * s));
    var g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  /* ---------------------------------------------------------------- face */
  function detect(photo) {
    var r = faceLm.detect(photo);
    if (!r || !r.faceLandmarks || !r.faceLandmarks.length) return null;
    var W = photo.width, H = photo.height;
    // the biggest face is the player (a friend in the corner does not move the framing)
    var best = null, second = 0;
    r.faceLandmarks.forEach(function (L, k) {
      var x0 = 1, x1 = 0; for (var i = 0; i < 468; i++) { x0 = Math.min(x0, L[i].x); x1 = Math.max(x1, L[i].x); }
      var w = (x1 - x0) * W;
      if (!best || w > best.w) { if (best) second = Math.max(second, best.w); best = { L: L, w: w, k: k }; } else second = Math.max(second, w);
    });
    var L = best.L;
    function P(i) { return { x: L[i].x * W, y: L[i].y * H, z: L[i].z * W }; }
    // the head's pose and the expression (the 3D player's shape fit reads them)
    var M = r.facialTransformationMatrixes && r.facialTransformationMatrixes[best.k], B = r.faceBlendshapes && r.faceBlendshapes[best.k];
    return { P: P, n: L.length, W: W, H: H, faceW: best.w, second: second, matrix: M ? Array.prototype.slice.call(M.data) : null, blend: B ? B.categories : null };
  }
  function d3(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }; }

  /** Where the face is and how it is turned. Pupils are the iris centres (468, 473) when the model gives them. */
  function geometry(det) {
    var P = det.P;
    var e1 = det.n > 473 ? P(468) : mid(P(33), P(133));
    var e2 = det.n > 473 ? P(473) : mid(P(263), P(362));
    var eyeL = e1.x < e2.x ? e1 : e2, eyeR = e1.x < e2.x ? e2 : e1; // as seen in the photo
    var eyes = mid(eyeL, eyeR), chin = P(152), top = P(10);
    var iod = d3(eyeL, eyeR), eyeChin = d3(eyes, chin);
    // pose from the face's own axes (landmark depth is on the x scale)
    var lr = { x: P(454).x - P(234).x, z: P(454).z - P(234).z };
    var ud = { y: P(152).y - P(10).y, z: P(152).z - P(10).z };
    var yaw = Math.atan2(lr.z, lr.x) * 180 / Math.PI;
    var pitch = Math.atan2(ud.z, ud.y) * 180 / Math.PI;
    var roll = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x) * 180 / Math.PI;
    // face oval (for the exposure measure)
    var oval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109].map(function (i) { var p = P(i); return [p.x, p.y]; });
    return { eyeL: eyeL, eyeR: eyeR, eyes: eyes, chin: chin, top: top, iod: iod, eyeChin: eyeChin, yaw: yaw, pitch: pitch, roll: roll, oval: oval };
  }

  /* ---------------------------------------------------------------- filters (Float32 planes) */
  function boxH(src, dst, w, h, r) {
    for (var y = 0; y < h; y++) {
      var row = y * w, acc = 0, n = 0, x;
      for (x = 0; x < r && x < w; x++) { acc += src[row + x]; n++; }
      for (x = 0; x < w; x++) {
        var ad = x + r; if (ad < w) { acc += src[row + ad]; n++; }
        var rm = x - r - 1; if (rm >= 0) { acc -= src[row + rm]; n--; }
        dst[row + x] = acc / n;
      }
    }
  }
  function boxV(src, dst, w, h, r) {
    var acc = new Float64Array(w), n = 0, x, y;
    for (y = 0; y < r && y < h; y++) { for (x = 0; x < w; x++) acc[x] += src[y * w + x]; n++; }
    for (y = 0; y < h; y++) {
      var ad = y + r, rm = y - r - 1;
      if (ad < h) { for (x = 0; x < w; x++) acc[x] += src[ad * w + x]; n++; }
      if (rm >= 0) { for (x = 0; x < w; x++) acc[x] -= src[rm * w + x]; n--; }
      for (x = 0; x < w; x++) dst[y * w + x] = acc[x] / n;
    }
  }
  var TMP = null;
  function box(src, w, h, r, out) {
    var o = out || new Float32Array(w * h);
    if (!TMP || TMP.length < w * h) TMP = new Float32Array(w * h);
    var t = TMP.length === w * h ? TMP : TMP.subarray(0, w * h);
    boxH(src, t, w, h, r);
    boxV(t, o, w, h, r);
    return o;
  }
  /** near-gaussian: two box passes */
  function blur(src, w, h, r, out) { var a = box(src, w, h, Math.max(1, Math.round(r / 1.6))); return box(a, w, h, Math.max(1, Math.round(r / 1.6)), out); }
  function planeURL(p, w, h) {
    var c = canvas(w, h), g = c.getContext('2d'), d = g.createImageData(w, h);
    for (var i = 0; i < w * h; i++) { var v = Math.round(clamp(p[i], 0, 1) * 255); d.data[i * 4] = v; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    return c.toDataURL('image/png');
  }
  function mulP(a, b) { var o = new Float32Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] * b[i]; return o; }

  /** Bilinear resample of a plane. */
  function resample(src, sw, sh, dw, dh) {
    var o = new Float32Array(dw * dh), fx = sw / dw, fy = sh / dh;
    for (var y = 0; y < dh; y++) {
      var v = (y + 0.5) * fy - 0.5, j = Math.floor(v), tv = v - j, j0 = clamp(j, 0, sh - 1), j1 = clamp(j + 1, 0, sh - 1);
      for (var x = 0; x < dw; x++) {
        var u = (x + 0.5) * fx - 0.5, i = Math.floor(u), tu = u - i, i0 = clamp(i, 0, sw - 1), i1 = clamp(i + 1, 0, sw - 1);
        o[y * dw + x] = (src[j0 * sw + i0] * (1 - tu) + src[j0 * sw + i1] * tu) * (1 - tv) + (src[j1 * sw + i0] * (1 - tu) + src[j1 * sw + i1] * tu) * tv;
      }
    }
    return o;
  }

  /**
   * Colour guided filter (He, Sun, Tang 2013), the fast variant: coefficients at a lower resolution, applied at full
   * resolution. p: the coarse alpha; I: the photo (three planes). Returns the refined alpha at full resolution.
   */
  function guided(Ir, Ig, Ib, p, w, h, s, r, eps) {
    var lw = Math.round(w / s), lh = Math.round(h / s), n = lw * lh;
    var R = resample(Ir, w, h, lw, lh), G = resample(Ig, w, h, lw, lh), B = resample(Ib, w, h, lw, lh), Q = resample(p, w, h, lw, lh);
    var mR = box(R, lw, lh, r), mG = box(G, lw, lh, r), mB = box(B, lw, lh, r), mP = box(Q, lw, lh, r);
    var mRP = box(mulP(R, Q), lw, lh, r), mGP = box(mulP(G, Q), lw, lh, r), mBP = box(mulP(B, Q), lw, lh, r);
    var vRR = box(mulP(R, R), lw, lh, r), vRG = box(mulP(R, G), lw, lh, r), vRB = box(mulP(R, B), lw, lh, r);
    var vGG = box(mulP(G, G), lw, lh, r), vGB = box(mulP(G, B), lw, lh, r), vBB = box(mulP(B, B), lw, lh, r);
    var aR = new Float32Array(n), aG = new Float32Array(n), aB = new Float32Array(n), bb = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var cR = mRP[i] - mR[i] * mP[i], cG = mGP[i] - mG[i] * mP[i], cB = mBP[i] - mB[i] * mP[i];
      var rr = vRR[i] - mR[i] * mR[i] + eps, rg = vRG[i] - mR[i] * mG[i], rb = vRB[i] - mR[i] * mB[i];
      var gg = vGG[i] - mG[i] * mG[i] + eps, gb = vGB[i] - mG[i] * mB[i], b2 = vBB[i] - mB[i] * mB[i] + eps;
      // inverse of the symmetric 3x3
      var i00 = gg * b2 - gb * gb, i01 = gb * rb - rg * b2, i02 = rg * gb - gg * rb;
      var i11 = rr * b2 - rb * rb, i12 = rb * rg - rr * gb, i22 = rr * gg - rg * rg;
      var det = rr * i00 + rg * i01 + rb * i02;
      var a0 = (i00 * cR + i01 * cG + i02 * cB) / det, a1 = (i01 * cR + i11 * cG + i12 * cB) / det, a2 = (i02 * cR + i12 * cG + i22 * cB) / det;
      aR[i] = a0; aG[i] = a1; aB[i] = a2; bb[i] = mP[i] - a0 * mR[i] - a1 * mG[i] - a2 * mB[i];
    }
    var maR = resample(box(aR, lw, lh, r), lw, lh, w, h), maG = resample(box(aG, lw, lh, r), lw, lh, w, h), maB = resample(box(aB, lw, lh, r), lw, lh, w, h), mb = resample(box(bb, lw, lh, r), lw, lh, w, h);
    var q = new Float32Array(w * h);
    for (var k = 0; k < w * h; k++) q[k] = maR[k] * Ir[k] + maG[k] * Ig[k] + maB[k] * Ib[k] + mb[k];
    return q;
  }

  /**
   * Foreground colour estimation by blur-fusion (Forte & Pitie, "Approximate Fast Foreground Colour Estimation",
   * ICIP 2021): the colour of the person at every edge pixel with the old background taken out.
   */
  function foreground(I, a, w, h, radii) {
    var n = w * h, F = I.map(function (c) { return Float32Array.from(c); }), Bk = I.map(function (c) { return Float32Array.from(c); });
    var ia = new Float32Array(n); for (var i = 0; i < n; i++) ia[i] = 1 - a[i];
    radii.forEach(function (r) {
      var sa = box(a, w, h, r), sia = box(ia, w, h, r);
      for (var c = 0; c < 3; c++) {
        var bF = box(mulP(F[c], a), w, h, r), bB = box(mulP(Bk[c], ia), w, h, r);
        var Ic = I[c], Fc = F[c], Bc = Bk[c];
        for (var k = 0; k < n; k++) {
          var fF = bF[k] / (sa[k] + 1e-5), fB = bB[k] / (sia[k] + 1e-5), al = a[k];
          var res = Ic[k] - al * fF - (1 - al) * fB;
          Fc[k] = clamp(fF + al * res, 0, 1);
          Bc[k] = clamp(fB + (1 - al) * res, 0, 1);
        }
      }
    });
    return F;
  }

  /* ---------------------------------------------------------------- segmentation */
  function segment(seg, cnv) {
    var out = null;
    seg.segment(cnv, function (res) {
      var ms = res.confidenceMasks || [];
      out = ms.map(function (m) { return { c: Float32Array.from(m.getAsFloat32Array()), w: m.width, h: m.height }; });
    });
    return out || [];
  }

  /* ---------------------------------------------------------------- main */
  var H = {};
  H.setAskHost = function (fn) { askHost = fn; };
  H.init = async function (cfg) {
    CFG = cfg || {};
    if (!faceLm) CDN = await loadVision();
    return { cdn: CDN, cache: cacheInfo };
  };

  /** Every landmark of the face in a picture, as fractions of its width and height (x, y pairs), their depths (z, on
   *  the x scale), the head's pose (4x4, column-major) and the expression (52 blendshapes), no checks beyond "a face".
   *  The 3D player (studio/look) paints his face from his card cut-out and fits its head shape with these: same model,
   *  nothing else loaded, and like everything here the picture stays in this page. */
  H.face = async function (src) {
    var img = toCanvas(await loadImage(src), 2048);
    // a transparent cut-out reads on mid grey
    var c = canvas(img.width, img.height), g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
    var det = detect(c);
    if (!det) throw new Error('no_face');
    var pts = [], z = [], blend = {};
    for (var i = 0; i < det.n; i++) {
      var q = det.P(i);
      pts.push(Math.round((q.x / det.W) * 1e5) / 1e5, Math.round((q.y / det.H) * 1e5) / 1e5);
      z.push(Math.round((q.z / det.W) * 1e5) / 1e5); // MediaPipe's depth, on the x scale
    }
    (det.blend || []).forEach(function (k) { blend[k.categoryName] = Math.round(k.score * 1e4) / 1e4; });
    return { w: det.W, h: det.H, points: pts, z: z, blend: blend, matrix: det.matrix ? det.matrix.map(function (x) { return Math.round(x * 1e5) / 1e5; }) : null, hair: hairAround(c, det) };
  };

  /** His hair round his head, for the 3D player's hair colour and cut (studio/look/hair_core.js reads it): the cut's
   *  own Hair segmenter on a square about his face (2.6 face widths, from well above the forehead to below the chin).
   *  box: that square as fractions of the picture (x, y, w, h); mask: n x n bytes (base64), the hair's confidence. */
  function hairAround(c, det) {
    if (!hairSeg) return null;
    try {
      var s = det.faceW * 2.6, x0 = (det.P(234).x + det.P(454).x) / 2 - s / 2, y0 = det.P(10).y - s * 0.42, N = 128;
      var HC = canvas(512, 512), hg = HC.getContext('2d'), k = 512 / s;
      hg.fillStyle = '#808080'; hg.fillRect(0, 0, 512, 512);
      // only the part of the square inside the picture (no drawing from outside an image)
      var sx = Math.max(0, x0), sy = Math.max(0, y0), ex = Math.min(c.width, x0 + s), ey = Math.min(c.height, y0 + s);
      if (ex - sx < 8 || ey - sy < 8) return null;
      hg.drawImage(c, sx, sy, ex - sx, ey - sy, (sx - x0) * k, (sy - y0) * k, (ex - sx) * k, (ey - sy) * k);
      var hm = segment(hairSeg, HC);
      if (!hm.length) return null;
      var Hm = hm[hm.length - 1], r = resample(Hm.c, Hm.w, Hm.h, N, N), b = '';
      for (var i = 0; i < N * N; i++) b += String.fromCharCode(Math.round(clamp(r[i], 0, 1) * 255));
      var r5 = function (v) { return Math.round(v * 1e5) / 1e5; };
      return { box: [r5(x0 / det.W), r5(y0 / det.H), r5(s / det.W), r5(s / det.H)], n: N, mask: btoa(b) };
    } catch (e) { return null; }
  }

  /** Test tool: where the face is in a picture (pixels), no checks. Used to measure the reference cards. */
  H.measure = async function (src) {
    var photo = toCanvas(await loadImage(src), 4096), det = detect(photo);
    if (!det) return null;
    var g = geometry(det), P = det.P, hair = P(10);
    return { W: photo.width, H: photo.height, eyes: [g.eyes.x, g.eyes.y], eyeL: [g.eyeL.x, g.eyeL.y], eyeR: [g.eyeR.x, g.eyeR.y], chin: [g.chin.x, g.chin.y], brow: [hair.x, hair.y], iod: g.iod, eyeChin: g.eyeChin, faceW: det.faceW, yaw: g.yaw, pitch: g.pitch, roll: g.roll };
  };

  H.cut = async function (src, opts) {
    opts = opts || {};
    var T = { t0: now() }, FR = CFG.framing, PX = FR.px;
    var progress = function (stage, c) { if (opts.progress) opts.progress(stage, c); return new Promise(function (r) { setTimeout(r, 0); }); };
    var img = await loadImage(src);
    var photo = toCanvas(img, CFG.maxSide || 2048);
    var det = detect(photo);
    if (!det) throw new Error('no_face');
    var g = geometry(det);
    T.face = now();
    // checks: these have their own advice on the phone
    if (Math.abs(g.yaw) > (CFG.maxYaw || 32) || Math.abs(g.pitch) > (CFG.maxPitch || 30)) throw new Error('face_turned');
    if (g.eyeChin < (CFG.minEyeChinPx || 70)) throw new Error('face_too_small');
    if (det.second > det.faceW * 0.8) throw new Error('two_faces');

    /* framing: eyes level, one head size, one eye position */
    var OW = Math.round(FR.outW * PX), OH = Math.round(FR.outH * PX);
    // head size from two measures that are steady under pose: pupil distance and eyes-to-chin (both in 3D)
    var kChin = (FR.eyeChin * PX) / g.eyeChin, kIod = (FR.eyeChin * PX) / (g.iod * FR.chinPerIod);
    var k = Math.sqrt(kChin * kIod);
    var roll = clamp(g.roll, -FR.maxRoll, FR.maxRoll), th = -roll * Math.PI / 180;
    var A = canvas(OW, OH), ag = A.getContext('2d', { willReadFrequently: true });
    ag.imageSmoothingEnabled = true; ag.imageSmoothingQuality = 'high';
    ag.setTransform(1, 0, 0, 1, 0, 0);
    ag.translate(FR.faceX * PX, FR.eyeY * PX); ag.rotate(th); ag.scale(k, k); ag.translate(-g.eyes.x, -g.eyes.y);
    ag.drawImage(photo, 0, 0);
    ag.setTransform(1, 0, 0, 1, 0, 0);
    var map = function (p) { // photo -> frame
      var x = (p[0] - g.eyes.x) * k, y = (p[1] - g.eyes.y) * k, c = Math.cos(th), s = Math.sin(th);
      return [FR.faceX * PX + c * x - s * y, FR.eyeY * PX + s * x + c * y];
    };
    var px = ag.getImageData(0, 0, OW, OH).data, n = OW * OH;
    var Ir = new Float32Array(n), Ig = new Float32Array(n), Ib = new Float32Array(n), cover = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var al = px[i * 4 + 3] / 255;
      cover[i] = al;
      // pixels outside the photo (al 0) read as mid grey for the models and the filters
      Ir[i] = (px[i * 4] / 255) * al + 0.5 * (1 - al);
      Ig[i] = (px[i * 4 + 1] / 255) * al + 0.5 * (1 - al);
      Ib[i] = (px[i * 4 + 2] / 255) * al + 0.5 * (1 - al);
    }
    // an opaque copy for the models (grey where the photo ends)
    var O = canvas(OW, OH), og = O.getContext('2d');
    og.fillStyle = '#808080'; og.fillRect(0, 0, OW, OH); og.drawImage(A, 0, 0);
    T.frame = now();
    await progress('frame', O);

    /* coarse person + hair */
    var ms = segment(mcSeg, O);
    if (!ms.length) throw new Error('segment_failed');
    var M0 = ms[0], mw = M0.w, mh = M0.h;
    var bgc = resample(M0.c, mw, mh, OW, OH);
    var hairMc = ms[1] ? resample(ms[1].c, ms[1].w, ms[1].h, OW, OH) : new Float32Array(n);
    var person = new Float32Array(n);
    for (i = 0; i < n; i++) person[i] = 1 - bgc[i];
    // the hair model on a square around the head (finer than the person model's 256 px)
    var hs = Math.round(FR.hairBox * PX), hx0 = Math.round(FR.faceX * PX - hs / 2), hy0 = Math.round((FR.eyeY - FR.hairBox * 0.5 - 6) * PX);
    var HC = canvas(512, 512), hg = HC.getContext('2d');
    hg.fillStyle = '#808080'; hg.fillRect(0, 0, 512, 512);
    hg.drawImage(O, hx0, hy0, hs, hs, 0, 0, 512, 512);
    var hm = segment(hairSeg, HC), hairFine = new Float32Array(n), inBox = new Float32Array(n);
    if (hm.length) {
      var Hm = hm[hm.length - 1], hres = resample(Hm.c, Hm.w, Hm.h, hs, hs);
      for (var y = 0; y < hs; y++) {
        var yy = hy0 + y; if (yy < 0 || yy >= OH) continue;
        for (var x = 0; x < hs; x++) {
          var xx = hx0 + x; if (xx < 0 || xx >= OW) continue;
          // fade the hair model out toward its box edges
          var e = Math.min(x, y, hs - 1 - x, hs - 1 - y) / (hs * 0.08);
          inBox[yy * OW + xx] = clamp(e, 0, 1);
          hairFine[yy * OW + xx] = hres[y * hs + x];
        }
      }
    }
    // hair counts only next to the person (the hair model alone sees hair in dark curtains)
    // the person without hair comes from the person model; the hair's outline from the finer hair model (inside its
    // box), and hair counts only next to the person (the hair model alone sees hair in dark curtains)
    var near = blur(person, OW, OH, Math.round(1.5 * PX));
    // the deep inside of the person is solid whatever the hair models say (no seam along the hairline)
    var core = blur(person, OW, OH, Math.round(1.2 * PX));
    var coarse = new Float32Array(n), hairZone = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var body = clamp(1 - bgc[i] - hairMc[i], 0, 1);
      var hb = inBox[i] * hairFine[i] + (1 - inBox[i]) * hairMc[i];
      var hz = hb * smooth(0.3, 0.6, near[i]);
      hairZone[i] = Math.max(hz, hairMc[i]);
      coarse[i] = Math.max(body, hz, smooth(0.86, 0.98, core[i]));
    }
    T.seg = now();
    await progress('cut', null);

    /* refine at full resolution: the edge follows the photo, hair stays soft */
    var gf = guided(Ir, Ig, Ib, coarse, OW, OH, FR.gfScale, FR.gfRadius, FR.gfEps);
    var gf2 = guided(Ir, Ig, Ib, coarse, OW, OH, 1, FR.gfFineRadius, FR.gfFineEps);
    var hzSoft = blur(hairZone, OW, OH, Math.round(1.2 * PX));
    var alpha = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var hzz = clamp(hzSoft[i] * 1.6, 0, 1);
      // body edges: the fine filter, tightened; hair: the wide filter, kept soft
      var body = smooth(0.32, 0.68, clamp(gf2[i] * 0.6 + gf[i] * 0.4, 0, 1));
      var hair = smooth(0.26, 0.86, gf[i]);
      // never more than the coarse model says plus a little (stops the filter growing into the background)
      var a2 = body * (1 - hzz) + hair * hzz;
      a2 = Math.min(a2, clamp(coarse[i] * 1.25 + 0.06, 0, 1));
      alpha[i] = a2;
    }
    // where the photo itself ends inside the frame, fade the person out over a few units instead of a hard cut
    var cov = blur(cover, OW, OH, Math.round(FR.edgeFade * PX));
    for (i = 0; i < n; i++) alpha[i] *= smooth(0.5, 0.97, cov[i]) * cover[i];
    T.refine = now();

    /* edge colours without the old background */
    var F = foreground([Ir, Ig, Ib], alpha, OW, OH, [Math.round(4.5 * PX), Math.round(0.6 * PX)]);
    T.fg = now();

    /* neutral prep: face exposure, gentle clarity, fine sharpen (no smoothing) */
    var L = new Float32Array(n);
    for (i = 0; i < n; i++) L[i] = 0.2126 * F[0][i] + 0.7152 * F[1][i] + 0.0722 * F[2][i];
    var oval = g.oval.map(map), fy0 = 1e9, fy1 = -1e9, fx0 = 1e9, fx1 = -1e9;
    oval.forEach(function (p) { fx0 = Math.min(fx0, p[0]); fx1 = Math.max(fx1, p[0]); fy0 = Math.min(fy0, p[1]); fy1 = Math.max(fy1, p[1]); });
    var lum = [];
    var cx = (fx0 + fx1) / 2, cy = (fy0 + fy1) / 2, rx = (fx1 - fx0) * 0.32, ry = (fy1 - fy0) * 0.36;
    for (y = Math.max(0, Math.round(cy - ry)); y < Math.min(OH, cy + ry); y += 2)
      for (x = Math.max(0, Math.round(cx - rx)); x < Math.min(OW, cx + rx); x += 2) {
        var q = (x - cx) / rx, w2 = (y - cy) / ry;
        if (q * q + w2 * w2 <= 1 && alpha[y * OW + x] > 0.9) lum.push(L[y * OW + x]);
      }
    lum.sort(function (a, b) { return a - b; });
    var med = lum.length ? lum[Math.floor(lum.length * 0.5)] : 0.5;
    // only a badly exposed face is corrected (a fixed target would grey out dark skin)
    var medc = clamp(med, 0.04, 0.96), gam = clamp(Math.log(clamp(medc, FR.lumLo, FR.lumHi)) / Math.log(medc), FR.gammaMin, FR.gammaMax);
    var Lb = blur(L, OW, OH, Math.round(FR.clarityRadius * PX)), Ls = blur(L, OW, OH, 2);
    var out = ag.createImageData(OW, OH), od = out.data;
    for (i = 0; i < n; i++) {
      var l0 = L[i], l1 = Math.pow(Math.max(l0, 1e-4), gam);
      // clarity on the midtones only, then a fine sharpen
      var mt = 1 - Math.pow(Math.abs(l1 * 2 - 1), 2);
      var l2 = l1 + FR.clarity * (l0 - Lb[i]) * mt + FR.sharpen * (l0 - Ls[i]);
      // soft shoulder so a brightened face never clips
      l2 = l2 > 0.85 ? 0.85 + 0.15 * (1 - Math.exp(-(l2 - 0.85) / 0.15)) : l2;
      var f = l2 / Math.max(l0, 1e-3), aa = alpha[i];
      var rr = F[0][i] * f, gg2 = F[1][i] * f, bb2 = F[2][i] * f;
      // keep hue when a channel would clip
      var mx = Math.max(rr, gg2, bb2); if (mx > 1) { rr /= mx; gg2 /= mx; bb2 /= mx; }
      od[i * 4] = Math.round(clamp(rr, 0, 1) * 255);
      od[i * 4 + 1] = Math.round(clamp(gg2, 0, 1) * 255);
      od[i * 4 + 2] = Math.round(clamp(bb2, 0, 1) * 255);
      od[i * 4 + 3] = Math.round(clamp(aa, 0, 1) * 255);
    }
    var R = canvas(OW, OH); R.getContext('2d').putImageData(out, 0, 0);
    T.prep = now();
    var type = opts.type || 'image/png';
    var art = R.toDataURL(type, opts.quality || 0.92);
    // where the person's body ends in the frame (card units): the card fades the photo before it
    var bottom = 0;
    for (y = OH - 1; y >= 0 && !bottom; y -= 4) for (x = 0; x < OW; x += 8) if (alpha[y * OW + x] > 0.5) { bottom = y / PX; break; }
    T.end = now();
    var debug = opts.debug ? { person: planeURL(person, OW, OH), hairFine: planeURL(hairFine, OW, OH), hairMc: planeURL(hairMc, OW, OH), coarse: planeURL(coarse, OW, OH), alpha: planeURL(alpha, OW, OH) } : undefined;
    return {
      art: art,
      debug: debug,
      info: {
        ms: Math.round(T.end - T.t0),
        steps: { face: Math.round(T.face - T.t0), frame: Math.round(T.frame - T.face), seg: Math.round(T.seg - T.frame), refine: Math.round(T.refine - T.seg), fg: Math.round(T.fg - T.refine), prep: Math.round(T.prep - T.fg) },
        pose: { yaw: Math.round(g.yaw), pitch: Math.round(g.pitch), roll: Math.round(g.roll * 10) / 10 },
        scale: Math.round(k * 1000) / 1000,
        eyeChinPx: Math.round(g.eyeChin), iodPx: Math.round(g.iod), chinPerIod: Math.round((g.eyeChin / g.iod) * 1000) / 1000,
        faceLum: Math.round(med * 1000) / 1000, gamma: Math.round(gam * 1000) / 1000,
        bottom: Math.round(bottom * 10) / 10,
        soft: k > (CFG.softScale || 1.8)
      }
    };
  };

  window.HareefPhoto = H;
})();
