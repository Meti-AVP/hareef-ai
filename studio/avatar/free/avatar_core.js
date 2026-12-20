/* HAREEF free on-device avatar: "your face on the athlete".
 * Runs in a browser / WKWebView. Nothing leaves the device: the photo is read into a canvas, MediaPipe (WASM, CPU)
 * finds 478 face landmarks and the hair, a MakeHuman head (CC0) is warped to the landmarks with a 3D radial-basis
 * deformation, the photo is projected onto it as the face texture, a hair shell is grown from the hair mask, and the
 * head is seated on the athlete's shoulders and rendered with three.js (ACES, image-based light, rim lights).
 *
 *   await HareefAvatar.init(cfg)      cfg: { three, mp, faceModel, hairModel, template, calib, athlete }
 *   await HareefAvatar.build(dataUrl) -> { ok, skin, hair, quality }
 *   HareefAvatar.render({ yaw, size, bg }) -> PNG data URL
 * Licences: three.js MIT, MediaPipe Tasks Vision + Face Landmarker + Hair Segmenter Apache-2.0, MakeHuman mesh CC0.
 */
(function () {
  'use strict';
  var A = {};
  window.HareefAvatar = A;
  var THREE = null, faceLm = null, hairSeg = null, personSeg = null;
  var CFG = {}, TPL = null, CAL = null, ATH = null, R = null, CUR = null;

  // ---------- small utils ----------
  function b64bytes(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function srgb2lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

  /** Compact mesh: { pos: b64 Int16 quantised in box, idx: b64 Uint16/32, nrm?: b64 Int8, box:{lo,hi} } */
  function decodeMesh(m) {
    var q = new Int16Array(b64bytes(m.pos).buffer), lo = m.box.lo, hi = m.box.hi;
    var pos = new Float32Array(q.length);
    for (var i = 0; i < q.length; i++) { var c = i % 3; pos[i] = lo[c] + ((q[i] + 32768) / 65535) * (hi[c] - lo[c]); }
    var ib = b64bytes(m.idx);
    var idx = m.idx32 ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer);
    var nrm = null;
    if (m.nrm) { var nb = new Int8Array(b64bytes(m.nrm).buffer); nrm = new Float32Array(nb.length); for (var k = 0; k < nb.length; k++) nrm[k] = nb[k] / 127; }
    return { pos: pos, idx: idx, nrm: nrm, name: m.name };
  }

  // ---------- linear algebra ----------
  /** Solve A x = B (A n*n row-major Float64Array, B n*k), Gaussian elimination with partial pivoting. Returns X n*k. */
  function solve(Am, B, n, k) {
    var a = Float64Array.from(Am), b = Float64Array.from(B);
    for (var c = 0; c < n; c++) {
      var p = c, mx = Math.abs(a[c * n + c]);
      for (var r = c + 1; r < n; r++) { var v = Math.abs(a[r * n + c]); if (v > mx) { mx = v; p = r; } }
      if (p !== c) {
        for (var j = 0; j < n; j++) { var t = a[c * n + j]; a[c * n + j] = a[p * n + j]; a[p * n + j] = t; }
        for (var j2 = 0; j2 < k; j2++) { var t2 = b[c * k + j2]; b[c * k + j2] = b[p * k + j2]; b[p * k + j2] = t2; }
      }
      var d = a[c * n + c];
      if (Math.abs(d) < 1e-14) d = 1e-14;
      for (var r2 = c + 1; r2 < n; r2++) {
        var f = a[r2 * n + c] / d;
        if (f === 0) continue;
        for (var j3 = c; j3 < n; j3++) a[r2 * n + j3] -= f * a[c * n + j3];
        for (var j4 = 0; j4 < k; j4++) b[r2 * k + j4] -= f * b[c * k + j4];
      }
    }
    var x = new Float64Array(n * k);
    for (var r3 = n - 1; r3 >= 0; r3--) {
      for (var j5 = 0; j5 < k; j5++) {
        var s = b[r3 * k + j5];
        for (var c2 = r3 + 1; c2 < n; c2++) s -= a[r3 * n + c2] * x[c2 * k + j5];
        x[r3 * k + j5] = s / (Math.abs(a[r3 * n + r3]) < 1e-14 ? 1e-14 : a[r3 * n + r3]);
      }
    }
    return x;
  }

  /** Largest eigenvector of a symmetric 4x4 (Jacobi). */
  function eig4(M) {
    var a = M.slice(), v = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (var sweep = 0; sweep < 50; sweep++) {
      var off = 0;
      for (var p = 0; p < 4; p++) for (var q = p + 1; q < 4; q++) off += a[p * 4 + q] * a[p * 4 + q];
      if (off < 1e-20) break;
      for (var p2 = 0; p2 < 4; p2++) for (var q2 = p2 + 1; q2 < 4; q2++) {
        var apq = a[p2 * 4 + q2];
        if (Math.abs(apq) < 1e-30) continue;
        var th = (a[q2 * 4 + q2] - a[p2 * 4 + p2]) / (2 * apq);
        var t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        var c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (var k = 0; k < 4; k++) {
          var akp = a[k * 4 + p2], akq = a[k * 4 + q2];
          a[k * 4 + p2] = c * akp - s * akq; a[k * 4 + q2] = s * akp + c * akq;
        }
        for (var k2 = 0; k2 < 4; k2++) {
          var apk = a[p2 * 4 + k2], aqk = a[q2 * 4 + k2];
          a[p2 * 4 + k2] = c * apk - s * aqk; a[q2 * 4 + k2] = s * apk + c * aqk;
        }
        for (var k3 = 0; k3 < 4; k3++) {
          var vkp = v[k3 * 4 + p2], vkq = v[k3 * 4 + q2];
          v[k3 * 4 + p2] = c * vkp - s * vkq; v[k3 * 4 + q2] = s * vkp + c * vkq;
        }
      }
    }
    var best = 0;
    for (var i = 1; i < 4; i++) if (a[i * 5] > a[best * 5]) best = i;
    return [v[best], v[4 + best], v[8 + best], v[12 + best]];
  }

  /** Similarity Q = s R P + t (Horn quaternions) mapping src points P onto dst T, over index list ids. */
  function similarity(P, T, ids) {
    var n = ids.length, mp = [0, 0, 0], mt = [0, 0, 0];
    ids.forEach(function (i) { for (var c = 0; c < 3; c++) { mp[c] += P[i * 3 + c] / n; mt[c] += T[i * 3 + c] / n; } });
    var S = [0, 0, 0, 0, 0, 0, 0, 0, 0], pp = 0;
    ids.forEach(function (i) {
      var p = [P[i * 3] - mp[0], P[i * 3 + 1] - mp[1], P[i * 3 + 2] - mp[2]];
      var t = [T[i * 3] - mt[0], T[i * 3 + 1] - mt[1], T[i * 3 + 2] - mt[2]];
      for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) S[a * 3 + b] += p[a] * t[b];
      pp += p[0] * p[0] + p[1] * p[1] + p[2] * p[2];
    });
    var Sxx = S[0], Sxy = S[1], Sxz = S[2], Syx = S[3], Syy = S[4], Syz = S[5], Szx = S[6], Szy = S[7], Szz = S[8];
    var N = [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx,
      Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz,
      Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy,
      Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz];
    var q = eig4(N), w = q[0], x = q[1], y = q[2], z = q[3];
    var Rm = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
      2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
      2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
    var num = 0;
    ids.forEach(function (i) {
      var p = [P[i * 3] - mp[0], P[i * 3 + 1] - mp[1], P[i * 3 + 2] - mp[2]];
      var t = [T[i * 3] - mt[0], T[i * 3 + 1] - mt[1], T[i * 3 + 2] - mt[2]];
      for (var a = 0; a < 3; a++) num += t[a] * (Rm[a * 3] * p[0] + Rm[a * 3 + 1] * p[1] + Rm[a * 3 + 2] * p[2]);
    });
    var s = num / pp;
    var tr = [0, 0, 0];
    for (var a2 = 0; a2 < 3; a2++) tr[a2] = mt[a2] - s * (Rm[a2 * 3] * mp[0] + Rm[a2 * 3 + 1] * mp[1] + Rm[a2 * 3 + 2] * mp[2]);
    return { s: s, R: Rm, t: tr };
  }
  function simApply(sim, p) { var R = sim.R, o = []; for (var a = 0; a < 3; a++) o.push(sim.s * (R[a * 3] * p[0] + R[a * 3 + 1] * p[1] + R[a * 3 + 2] * p[2]) + sim.t[a]); return o; }
  function simInverse(sim, q) { var R = sim.R, d = [q[0] - sim.t[0], q[1] - sim.t[1], q[2] - sim.t[2]], o = []; for (var a = 0; a < 3; a++) o.push((R[a] * d[0] + R[3 + a] * d[1] + R[6 + a] * d[2]) / sim.s); return o; }
  function rotT(sim, v) { var R = sim.R; return [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]]; }

  // ---------- MediaPipe ----------
  var OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
  // skin is sampled near the face border (jaw sides, temples, upper forehead), where the face fades into the head
  var SKIN_PTS = [93, 323, 132, 361, 58, 288, 172, 397, 136, 365, 67, 297, 109, 338, 50, 280];
  var INNER_LIPS = {};
  [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 191, 80, 81, 82, 13, 312, 311, 310, 415].forEach(function (i) { INNER_LIPS[i] = 1; });
  var EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 246, 161, 160, 159, 158, 157, 173];
  var EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 466, 388, 387, 386, 385, 384, 398];

  function dbg(m) { if (CFG && CFG.debug) console.log('[av] ' + Math.round(performance.now()) + ' ' + m); }
  async function loadVision() {
    var cdns = CFG.mp || [], last = null;
    for (var i = 0; i < cdns.length; i++) {
      try {
        dbg('vision import ' + cdns[i]);
        var vision = await import(cdns[i] + '/vision_bundle.mjs');
        var fs = await vision.FilesetResolver.forVisionTasks(cdns[i] + '/wasm');
        dbg('vision face model');
        faceLm = await vision.FaceLandmarker.createFromOptions(fs, {
          baseOptions: { modelAssetPath: CFG.faceModel, delegate: 'CPU' }, canvas: document.createElement('canvas'),
          runningMode: 'IMAGE', numFaces: 1, outputFacialTransformationMatrixes: true, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3
        });
        dbg('vision hair model');
        if (CFG.hairModel) {
          hairSeg = await vision.ImageSegmenter.createFromOptions(fs, {
            baseOptions: { modelAssetPath: CFG.hairModel, delegate: 'CPU' }, canvas: document.createElement('canvas'),
            runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false
          });
        }
        dbg('vision person model');
        if (CFG.personModel) {
          personSeg = await vision.ImageSegmenter.createFromOptions(fs, {
            baseOptions: { modelAssetPath: CFG.personModel, delegate: 'CPU' }, canvas: document.createElement('canvas'),
            runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false
          });
        }
        return cdns[i];
      } catch (e) { last = e; }
    }
    throw last || new Error('mediapipe_unavailable');
  }

  function detectFace(canvas) {
    var r = faceLm.detect(canvas);
    if (!r || !r.faceLandmarks || !r.faceLandmarks.length) return null;
    var L = r.faceLandmarks[0], W = canvas.width, H = canvas.height, lm = new Float64Array(L.length * 3);
    for (var i = 0; i < L.length; i++) { lm[i * 3] = L[i].x * W; lm[i * 3 + 1] = L[i].y * H; lm[i * 3 + 2] = L[i].z * W; }
    return { lm: lm, n: L.length, W: W, H: H };
  }

  // ---------- template ----------
  function setTemplate(t) {
    var m = decodeMesh(t.mesh);
    var nv = m.pos.length / 3;
    // eyeballs: UV spheres with the pole on +Z (the pupil), appended after the head vertices
    var pos = Array.from(m.pos), idx = Array.from(m.idx), eyeStart = nv, eyeInfo = [];
    var SEG = 40, RING = 24;
    t.eyes.forEach(function (e) {
      var base = pos.length / 3;
      for (var i = 0; i <= RING; i++) {
        var th = (i / RING) * Math.PI;
        for (var j = 0; j <= SEG; j++) {
          var ph = (j / SEG) * Math.PI * 2;
          pos.push(e.c[0] + e.r * Math.sin(th) * Math.cos(ph), e.c[1] + e.r * Math.sin(th) * Math.sin(ph), e.c[2] + e.r * Math.cos(th));
        }
      }
      for (var i2 = 0; i2 < RING; i2++) for (var j2 = 0; j2 < SEG; j2++) {
        var a = base + i2 * (SEG + 1) + j2, b = a + SEG + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      eyeInfo.push({ start: base, count: (RING + 1) * (SEG + 1), c: e.c, r: e.r });
    });
    TPL = { pos: new Float32Array(pos), idx: new Uint32Array(idx), nHead: nv, headTris: m.idx.length / 3, eyes: eyeInfo, neck: t.neck, raw: t };
    // anchors: back of skull and the neck tube stay where they are (keeps the head seated on the athlete)
    var anchors = [], P = TPL.pos;
    for (var v = 0; v < nv; v++) {
      var y = P[v * 3 + 1], z = P[v * 3 + 2];
      if (!(z < -0.012 || y < 0.6)) continue;
      var ok = true;
      for (var k = 0; k < anchors.length; k++) {
        var u = anchors[k];
        if (Math.hypot(P[u * 3] - P[v * 3], P[u * 3 + 1] - y, P[u * 3 + 2] - z) < 0.024) { ok = false; break; }
      }
      if (ok) anchors.push(v);
    }
    TPL.anchors = anchors;
    // vertex neighbours of the head (used to smooth the hair coverage so the hairline has no islands)
    var nb = []; for (var w = 0; w < nv; w++) nb.push([]);
    for (var t3 = 0; t3 < m.idx.length; t3 += 3) for (var e3 = 0; e3 < 3; e3++) {
      var a3 = m.idx[t3 + e3], b3 = m.idx[t3 + (e3 + 1) % 3];
      if (nb[a3].indexOf(b3) < 0) nb[a3].push(b3);
      if (nb[b3].indexOf(a3) < 0) nb[b3].push(a3);
    }
    TPL.nb = nb;
  }

  function templateLandmarks() {
    var n = CAL.v.length / 3, out = new Float64Array(n * 3), P = TPL.pos;
    for (var i = 0; i < n; i++) for (var c = 0; c < 3; c++) {
      out[i * 3 + c] = CAL.w[i * 3] * P[CAL.v[i * 3] * 3 + c] + CAL.w[i * 3 + 1] * P[CAL.v[i * 3 + 1] * 3 + c] + CAL.w[i * 3 + 2] * P[CAL.v[i * 3 + 2] * 3 + c];
    }
    return out;
  }

  /** Template hairline for a short men's cut, by angle around the head (0 = front). Returns 0..1 hair coverage. */
  function templateHair(x, y, z) {
    var cz = 0.02, a = Math.abs(Math.atan2(x, z - cz)) * 180 / Math.PI; // 0 front .. 180 back
    var pts = [[0, 0.818], [40, 0.810], [62, 0.786], [75, 0.758], [84, 0.722], [92, 0.750], [104, 0.768], [118, 0.746], [135, 0.706], [160, 0.674], [180, 0.662]];
    var h = pts[pts.length - 1][1];
    for (var i = 0; i + 1 < pts.length; i++) if (a >= pts[i][0] && a <= pts[i + 1][0]) { var t = (a - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); h = pts[i][1] + t * (pts[i + 1][1] - pts[i][1]); break; }
    return smooth(h - 0.006, h + 0.012, y);
  }

  // ---------- photo analysis ----------
  function loadImage(src) {
    return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('bad_image')); }; im.src = src; });
  }
  function toCanvas(img, max) {
    var s = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    var c = document.createElement('canvas');
    c.width = Math.round((img.naturalWidth || img.width) * s); c.height = Math.round((img.naturalHeight || img.height) * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function faceBox(det) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (var i = 0; i < 468; i++) { var x = det.lm[i * 3], y = det.lm[i * 3 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { x0: x0, x1: x1, y0: y0, y1: y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  /** Hair confidence over the photo (sampled from a square crop around the head, 512 px). */
  function segmentHair(photo, det) {
    var fb = faceBox(det), side = 2.5 * Math.max(fb.w, fb.h), cx = fb.cx, cy = fb.cy - 0.22 * fb.h;
    var x0 = cx - side / 2, y0 = cy - side / 2, S = 512;
    var crop = document.createElement('canvas'); crop.width = S; crop.height = S;
    var g = crop.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    g.drawImage(photo, x0, y0, side, side, 0, 0, S, S);
    function run(seg) {
      var o = null;
      if (!seg) return null;
      seg.segment(crop, function (res) {
        var ms = res.confidenceMasks || [];
        var m = ms[ms.length - 1];
        if (m) o = { c: Float32Array.from(m.getAsFloat32Array()), w: m.width, h: m.height };
      });
      return o;
    }
    function sampler(M) {
      return function (px, py) {
        if (!M) return 0;
        var conf = M.c, mw = M.w, mh = M.h;
        var u = ((px - x0) / side) * mw - 0.5, v = ((py - y0) / side) * mh - 0.5;
        if (u < 0 || v < 0 || u > mw - 1 || v > mh - 1) return 0;
        var i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, i1 = Math.min(mw - 1, i + 1), j1 = Math.min(mh - 1, j + 1);
        return conf[j * mw + i] * (1 - fu) * (1 - fv) + conf[j * mw + i1] * fu * (1 - fv) + conf[j1 * mw + i] * (1 - fu) * fv + conf[j1 * mw + i1] * fu * fv;
      };
    }
    var HM = run(hairSeg), PM = run(personSeg), conf = HM;
    var at = sampler(HM), person = PM ? sampler(PM) : function () { return 1; };
    // mask texture in photo space (for the hair shell's front alpha)
    var mc = document.createElement('canvas'); mc.width = Math.round(photo.width / 2); mc.height = Math.round(photo.height / 2);
    var mg = mc.getContext('2d'), id = mg.createImageData(mc.width, mc.height);
    for (var y = 0; y < mc.height; y++) for (var x = 0; x < mc.width; x++) {
      var a = Math.round(clamp(at(x * 2 + 1, y * 2 + 1), 0, 1) * 255), p = (y * mc.width + x) * 4;
      id.data[p] = a; id.data[p + 1] = a; id.data[p + 2] = a; id.data[p + 3] = 255;
    }
    mg.putImageData(id, 0, 0);
    return { at: at, person: person, canvas: mc, ok: !!conf, personOk: !!PM };
  }

  function sampleColors(photo, det, hair) {
    var g = photo.getContext('2d', { willReadFrequently: true }), data = g.getImageData(0, 0, photo.width, photo.height).data, W = photo.width;
    var fb = faceBox(det), rad = Math.max(2, Math.round(fb.w * 0.035));
    var px = [];
    SKIN_PTS.forEach(function (i) {
      var cx = Math.round(det.lm[i * 3]), cy = Math.round(det.lm[i * 3 + 1]);
      for (var y = cy - rad; y <= cy + rad; y++) for (var x = cx - rad; x <= cx + rad; x++) {
        if (x < 0 || y < 0 || x >= W || y >= photo.height) continue;
        var p = (y * W + x) * 4; px.push([data[p], data[p + 1], data[p + 2]]);
      }
    });
    function robust(list, from, to) {
      if (!list.length) return null;
      list.sort(function (a, b) { return (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]); });
      var lo = Math.floor(list.length * (from || 0.2)), hi = Math.max(lo + 1, Math.floor(list.length * (to || 0.8))), s = [0, 0, 0];
      for (var i = lo; i < hi; i++) for (var c = 0; c < 3; c++) s[c] += list[i][c] / (hi - lo);
      return s;
    }
    var skin = robust(px) || [190, 150, 120];
    // hair colour: confident hair pixels in a box above the face
    var hp = [], step = Math.max(1, Math.round(fb.w / 120));
    for (var y2 = Math.round(fb.y0 - fb.h * 0.6); y2 < fb.y0 + fb.h * 0.35; y2 += step) for (var x2 = Math.round(fb.x0 - fb.w * 0.2); x2 < fb.x1 + fb.w * 0.2; x2 += step) {
      if (x2 < 0 || y2 < 0 || x2 >= W || y2 >= photo.height) continue;
      if (hair.at(x2, y2) > 0.85) { var p2 = (y2 * W + x2) * 4; hp.push([data[p2], data[p2 + 1], data[p2 + 2]]); }
    }
    var hairRGB = robust(hp, 0.15, 0.55); // hair reads darker than its highlights
    var expected = (fb.w * 1.2 * fb.h * 0.95) / (step * step);
    return { skin: skin, hair: hairRGB || [40, 30, 25], hairFrac: hp.length / expected };
  }

  function pointInPolyDist(px, py, poly) {
    // signed distance (positive inside) to polygon edges
    var inside = false, md = 1e9;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) inside = !inside;
      var dx = xj - xi, dy = yj - yi, l2 = dx * dx + dy * dy || 1e-9, t = clamp(((px - xi) * dx + (py - yi) * dy) / l2, 0, 1);
      md = Math.min(md, Math.hypot(px - (xi + t * dx), py - (yi + t * dy)));
    }
    return inside ? md : -md;
  }

  // ---------- the fit ----------
  function fit(det, hair, photo) {
    var nL = 468, P = new Float64Array(nL * 3);
    for (var i = 0; i < nL; i++) { P[i * 3] = det.lm[i * 3]; P[i * 3 + 1] = -det.lm[i * 3 + 1]; P[i * 3 + 2] = -det.lm[i * 3 + 2]; }
    var TL = templateLandmarks();
    var ids = []; for (var k = 0; k < nL; k++) ids.push(k);
    var sim = similarity(P, TL, ids);
    var ZT = CFG.zTrust == null ? 0.5 : CFG.zTrust; // measured: 0.4-0.55 best over both validation subjects (score.mjs)
    // controls: landmarks (displacement to the photo shape) + anchors (zero displacement).
    // Inner-lip points are left out: on the closed-mouth template they coincide, on a smiling photo they do not.
    var ctrl = [], rhs = [], disp = new Float64Array(nL * 3);
    var MIN_D = CFG.minCtrl || 0.0035;
    function addCtrl(tp, r) {
      for (var k = 0; k < ctrl.length; k++) if (Math.hypot(ctrl[k][0] - tp[0], ctrl[k][1] - tp[1], ctrl[k][2] - tp[2]) < MIN_D) return;
      ctrl.push(tp); rhs.push(r);
    }
    for (var i2 = 0; i2 < nL; i2++) {
      var q = simApply(sim, [P[i2 * 3], P[i2 * 3 + 1], P[i2 * 3 + 2]]);
      var tp = [TL[i2 * 3], TL[i2 * 3 + 1], TL[i2 * 3 + 2]];
      disp[i2 * 3] = q[0] - tp[0]; disp[i2 * 3 + 1] = q[1] - tp[1]; disp[i2 * 3 + 2] = (q[2] - tp[2]) * ZT;
      if (INNER_LIPS[i2]) continue;
      addCtrl(tp, [disp[i2 * 3], disp[i2 * 3 + 1], disp[i2 * 3 + 2], det.lm[i2 * 3], det.lm[i2 * 3 + 1]]);
    }
    TPL.anchors.forEach(function (v) {
      var tp = [TPL.pos[v * 3], TPL.pos[v * 3 + 1], TPL.pos[v * 3 + 2]];
      var ph = simInverse(sim, tp);
      addCtrl(tp, [0, 0, 0, ph[0], -ph[1]]);
    });
    var m = ctrl.length, n = m + 4, K = 5, Am = new Float64Array(n * n), B = new Float64Array(n * K);
    var lam = CFG.smooth == null ? 0.002 : CFG.smooth;
    for (var a = 0; a < m; a++) {
      for (var b = 0; b < m; b++) {
        var d = Math.hypot(ctrl[a][0] - ctrl[b][0], ctrl[a][1] - ctrl[b][1], ctrl[a][2] - ctrl[b][2]);
        Am[a * n + b] = d + (a === b ? lam : 0);
      }
      Am[a * n + m] = 1; Am[a * n + m + 1] = ctrl[a][0]; Am[a * n + m + 2] = ctrl[a][1]; Am[a * n + m + 3] = ctrl[a][2];
      Am[m * n + a] = 1; Am[(m + 1) * n + a] = ctrl[a][0]; Am[(m + 2) * n + a] = ctrl[a][1]; Am[(m + 3) * n + a] = ctrl[a][2];
      for (var c = 0; c < K; c++) B[a * K + c] = rhs[a][c];
    }
    var X = solve(Am, B, n, K);
    function field(p, out) {
      for (var c = 0; c < K; c++) out[c] = X[m * K + c] + X[(m + 1) * K + c] * p[0] + X[(m + 2) * K + c] * p[1] + X[(m + 3) * K + c] * p[2];
      for (var a = 0; a < m; a++) {
        var r = Math.hypot(p[0] - ctrl[a][0], p[1] - ctrl[a][1], p[2] - ctrl[a][2]);
        for (var c2 = 0; c2 < K; c2++) out[c2] += X[a * K + c2] * r;
      }
      return out;
    }
    var NV = TPL.pos.length / 3, out = new Float32Array(NV * 3), uvpx = new Float32Array(NV * 2), f = [0, 0, 0, 0, 0];
    for (var v = 0; v < TPL.nHead; v++) {
      var p = [TPL.pos[v * 3], TPL.pos[v * 3 + 1], TPL.pos[v * 3 + 2]];
      field(p, f);
      out[v * 3] = p[0] + f[0]; out[v * 3 + 1] = p[1] + f[1]; out[v * 3 + 2] = p[2] + f[2];
      uvpx[v * 2] = f[3]; uvpx[v * 2 + 1] = f[4];
    }
    // eyeballs move rigidly with the mean displacement of their eyelid contour; texture coords from the field
    TPL.eyes.forEach(function (e) {
      var ring = e.c[0] < 0 ? EYE_R : EYE_L, fc = [0, 0, 0];
      ring.forEach(function (i) { for (var c = 0; c < 3; c++) fc[c] += disp[i * 3 + c] / ring.length; });
      if (TL[ring[0] * 3] * e.c[0] < 0) { // landmark side does not match this eyeball: use the other ring
        ring = ring === EYE_R ? EYE_L : EYE_R; fc = [0, 0, 0];
        ring.forEach(function (i) { for (var c = 0; c < 3; c++) fc[c] += disp[i * 3 + c] / ring.length; });
      }
      for (var v2 = e.start; v2 < e.start + e.count; v2++) {
        var p2 = [TPL.pos[v2 * 3], TPL.pos[v2 * 3 + 1], TPL.pos[v2 * 3 + 2]];
        field(p2, f);
        out[v2 * 3] = p2[0] + fc[0]; out[v2 * 3 + 1] = p2[1] + fc[1]; out[v2 * 3 + 2] = p2[2] + fc[2];
      }
    });
    // projective texturing: every vertex takes the photo pixel it projects to (exact reproduction from the photo's view)
    if (CFG.uvMode !== 'field') {
      for (var v4 = 0; v4 < NV; v4++) {
        var ph = simInverse(sim, [out[v4 * 3], out[v4 * 3 + 1], out[v4 * 3 + 2]]);
        uvpx[v4 * 2] = ph[0]; uvpx[v4 * 2 + 1] = -ph[1];
      }
    }
    return { sim: sim, pos: out, uvpx: uvpx, field: field };
  }

  // ---------- three.js scene ----------
  function makeEnv(renderer) {
    // studio environment: dark room, large soft key panel, two strip lights for rims (no external HDR needed)
    var env = new THREE.Scene();
    var room = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x2a2b2e, side: THREE.BackSide }));
    room.position.y = 2; env.add(room);
    function panel(w, h, x, y, z, lum, ry) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(lum, lum, lum), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 1.6, 0); env.add(m); return m;
    }
    panel(3.2, 2.4, -1.8, 3.0, 3.2, 6.0);   // key softbox, front-left high
    panel(2.4, 1.8, 2.6, 2.0, 2.6, 1.6);    // fill, front-right
    panel(0.5, 4.0, -3.4, 2.0, -2.6, 9.0);  // rim strip left-back
    panel(0.5, 4.0, 3.4, 2.0, -2.6, 9.0);   // rim strip right-back
    panel(6.0, 6.0, 0, 6.0, 0, 1.2);        // ceiling bounce
    var pm = new THREE.PMREMGenerator(renderer);
    var tex = pm.fromScene(env, 0.02).texture;
    pm.dispose();
    return tex;
  }

  function ensureRenderer(size) {
    if (R && R.size === size) return R;
    if (R) { R.renderer.setSize(size, size, false); R.size = size; return R; } // keep the scene, just resize
    var canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true, alpha: true });
    renderer.setPixelRatio(1); renderer.setSize(size, size, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = CFG.exposure || 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    var scene = new THREE.Scene();
    scene.environment = makeEnv(renderer);
    var cam = new THREE.PerspectiveCamera(20, 1, 0.05, 20);
    var key = new THREE.DirectionalLight(0xfff2e6, 1.25); key.position.set(-0.35, 2.1, 2.8); key.castShadow = true;
    if ('intensity' in key.shadow) key.shadow.intensity = 0.4;
    key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -0.4; key.shadow.camera.right = 0.4; key.shadow.camera.top = 0.4; key.shadow.camera.bottom = -0.4;
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.004; key.shadow.radius = 4;
    key.target.position.set(0, 1.6, 0);
    var rimL = new THREE.DirectionalLight(0xeef3ff, 2.2); rimL.position.set(-2.2, 2.1, -1.6); rimL.target.position.set(0, 1.6, 0);
    var rimR = new THREE.DirectionalLight(0xeef3ff, 2.2); rimR.position.set(2.2, 2.1, -1.6); rimR.target.position.set(0, 1.6, 0);
    scene.add(key, key.target, rimL, rimL.target, rimR, rimR.target);
    var root = new THREE.Group(); scene.add(root);
    R = { size: size, renderer: renderer, scene: scene, cam: cam, root: root, key: key };
    return R;
  }

  // Collar: a fabric loft from the shirt's neckline up to a ring hugging the new head's neck. It closes the gap
  // between the athlete's (faceless) neck base and the template neck, so there is no skin step at the collar.
  function neckFrame() {
    var s = (CFG.seat || {}).scale || 1.02, off = (CFG.seat || {}).offset || [0, 0.935, -0.027], nk = TPL.neck;
    return { cx: nk.cx * s + off[0], cz: nk.cz * s + off[2], rx: nk.rx * s, rz: nk.rz * s };
  }
  function shirtNeckline(d, nf) {
    // the shirt is a closed (thick) cloth, so its neckline is the highest shirt point in each direction around the neck axis
    var P = d.pos, N = 96, out = new Array(N).fill(null);
    for (var v = 0; v < P.length / 3; v++) {
      var x = P[v * 3] - nf.cx, y = P[v * 3 + 1], z = P[v * 3 + 2] - nf.cz, r = Math.hypot(x, z);
      if (y < 1.38 || r > 0.2 || r < 0.02) continue;
      var th = Math.atan2(x, z), b = Math.round(((th + Math.PI) / (2 * Math.PI)) * N) % N;
      if (!out[b] || y > out[b].y) out[b] = { r: r, y: y };
    }
    var have = out.filter(Boolean).length;
    if (have < N / 2) return null;
    // the shirt's outer surface just below the neckline (largest radius in a band 1.5..3.5 cm down): gives the
    // surface direction, so the collar fabric can continue the shirt smoothly (no crease, no shading step)
    var below = new Array(N).fill(null);
    for (var v2 = 0; v2 < P.length / 3; v2++) {
      var x2 = P[v2 * 3] - nf.cx, y2 = P[v2 * 3 + 1], z2 = P[v2 * 3 + 2] - nf.cz, r2 = Math.hypot(x2, z2);
      if (r2 > 0.24 || r2 < 0.02) continue;
      var b2 = Math.round(((Math.atan2(x2, z2) + Math.PI) / (2 * Math.PI)) * N) % N, top = out[b2];
      if (!top || y2 > top.y - 0.015 || y2 < top.y - 0.035) continue;
      if (!below[b2] || r2 > below[b2].r) below[b2] = { r: r2, y: y2 };
    }
    // directions where the (decimated) mesh has no point in the band borrow the nearest measured direction
    var tan = below.map(function (bl, k) { if (!bl || !out[k]) return null; var dr = out[k].r - bl.r, dy = out[k].y - bl.y, dl = Math.hypot(dr, dy) || 1; return [dr / dl, dy / dl]; });
    if (!tan.some(Boolean)) tan = tan.map(function () { return [-0.45, 0.9]; });
    for (var i0 = 0; i0 < N; i0++) if (out[i0]) {
      var tk = tan[i0];
      for (var d0 = 1; !tk && d0 < N; d0++) tk = tan[(i0 + d0) % N] || tan[(i0 - d0 + N) % N];
      out[i0].tr = tk[0]; out[i0].ty = tk[1];
    }
    for (var i = 0; i < N; i++) if (!out[i]) { // fill gaps from the nearest filled neighbours
      var lo = 1; while (!out[(i - lo + N) % N]) lo++;
      var hi = 1; while (!out[(i + hi) % N]) hi++;
      var A0 = out[(i - lo + N) % N], B0 = out[(i + hi) % N], f = lo / (lo + hi);
      out[i] = { r: A0.r + (B0.r - A0.r) * f, y: A0.y + (B0.y - A0.y) * f, tr: A0.tr + (B0.tr - A0.tr) * f, ty: A0.ty + (B0.ty - A0.ty) * f, fill: true };
    }
    for (var pass = 0; pass < 4; pass++) out = out.map(function (o, k) {
      var a = out[(k - 1 + N) % N], c = out[(k + 1) % N];
      return { r: (a.r + 2 * o.r + c.r) / 4, y: (a.y + 2 * o.y + c.y) / 4, tr: (a.tr + 2 * o.tr + c.tr) / 4, ty: (a.ty + 2 * o.ty + c.ty) / 4 };
    });
    return out.map(function (o, k) { var l = Math.hypot(o.tr, o.ty) || 1; return { th: -Math.PI + (k / N) * 2 * Math.PI, r: o.r, y: o.y, tr: o.tr / l, ty: o.ty / l }; });
  }
  // rows: array of functions (loopPoint, sin, cos) -> [x, y, z] in neck-centred coordinates; returns a closed loft
  function loftMesh(loop, nf, rows, mat, shades, name) {
    var N = loop.length, pos = [], col = [], idx = [];
    rows.forEach(function (fn, r) {
      for (var i = 0; i < N; i++) {
        var L = loop[i], p = fn(L, Math.sin(L.th), Math.cos(L.th)), sh = shades ? shades[r] : 1;
        pos.push(p[0] + nf.cx, p[1], p[2] + nf.cz); col.push(sh, sh, sh);
      }
    });
    for (var r2 = 0; r2 < rows.length - 1; r2++) for (var i2 = 0; i2 < N; i2++) {
      var a = r2 * N + i2, b = r2 * N + ((i2 + 1) % N);
      idx.push(a, a + N, b, b, a + N, b + N);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    var m = mat.clone(); m.vertexColors = true; m.side = THREE.DoubleSide;
    var mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = name;
    return mesh;
  }
  // The kit closes around the new neck as a crew collar. The shirt's own wide neckline is bent up and in onto a ring
  // just outside the template neck (the bend fades out down the chest), so the shirt stays one continuous surface: no
  // second piece, no seam, no shading step. A rolled rib sits on the ring; the template neck's open bottom (y ~1.51)
  // is inside it.
  function collarRing(nf) {
    var top = CFG.collarTop || 1.532;
    return function (s, c, dr, dy) { return [(nf.rx + dr) * s, top - 0.014 - 0.006 * (1 + c) * 0.5 + (dy || 0), (nf.rz + dr) * c]; }; // a touch lower at the throat
  }
  function closeNeckline(P, loop, nf) {
    var out = Float32Array.from(P), N = loop.length, ring = collarRing(nf);
    for (var v = 0; v < P.length / 3; v++) {
      var x = P[v * 3] - nf.cx, y = P[v * 3 + 1], z = P[v * 3 + 2] - nf.cz, r = Math.hypot(x, z);
      if (r > 0.3 || y < 1.2) continue;
      var th = Math.atan2(x, z), f = ((th + Math.PI) / (2 * Math.PI)) * N, i0 = Math.floor(f), t = f - i0;
      var A = loop[((i0 % N) + N) % N], B = loop[(((i0 + 1) % N) + N) % N];
      var Lr = A.r + (B.r - A.r) * t, Ly = A.y + (B.y - A.y) * t, s = Math.sin(th), c = Math.cos(th);
      var E = ring(s, c, 0.006, 0);
      var dx = E[0] - Lr * s, dy = E[1] - Ly, dz = E[2] - Lr * c, mag = Math.hypot(dx, dy, dz);
      var D = clamp(mag * 1.5, 0.03, 0.16), d = Math.hypot(r - Lr, y - Ly);
      var w = 1 - smooth(0, D, d);
      if (w <= 0) continue;
      out[v * 3] += dx * w; out[v * 3 + 1] += dy * w; out[v * 3 + 2] += dz * w;
    }
    return out;
  }
  function collarRib(loop, nf, mat) {
    var ring = collarRing(nf);
    // rolled band, outer face out, its inner lip tucked just inside the neck surface
    var rib = [[0.004, -0.004], [0.0095, 0.002], [0.0105, 0.010], [0.0085, 0.0145], [0.004, 0.0165], [0.0, 0.0155], [-0.004, 0.013], [-0.009, 0.006]];
    var band = rib.map(function (q) { return function (L, s, c) { return ring(s, c, q[0], q[1]); }; });
    var m = mat;
    if (CFG.collarColor) { m = mat.clone(); m.color = new THREE.Color(CFG.collarColor); }
    return loftMesh(loop, nf, band, m, [0.97, 0.96, 0.94, 0.9, 0.84, 0.78, 0.72, 0.66], 'collar_rib');
  }

  function athleteMeshes(skinLin) {
    var g = new THREE.Group(), nf = TPL && TPL.neck ? neckFrame() : null, loop = null, shirtMat = null, skinMat = null;
    var decoded = ATH.meshes.map(function (mm) { return { mm: mm, d: decodeMesh(mm), shirt: /shirt/i.test(mm.name) }; });
    decoded.forEach(function (o) { if (o.shirt && nf && CFG.collar !== false) loop = shirtNeckline(o.d, nf); });
    decoded.forEach(function (o) {
      var d = o.d, geo = new THREE.BufferGeometry(), idx = d.idx;
      if (!o.shirt && loop) {
        // drop the mannequin's neck base above the neckline (it is covered by the collar and the new neck)
        var keep = [], P = d.pos, N = loop.length;
        for (var t = 0; t < idx.length; t += 3) {
          var x = 0, y = 0, z = 0;
          for (var e = 0; e < 3; e++) { var v = idx[t + e]; x += P[v * 3] / 3; y += P[v * 3 + 1] / 3; z += P[v * 3 + 2] / 3; }
          x -= nf.cx; z -= nf.cz;
          var li = Math.round(((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * N) % N;
          if (Math.hypot(x, z) < 0.17 && y > loop[li].y - 0.012) continue;
          keep.push(idx[t], idx[t + 1], idx[t + 2]);
        }
        idx = new Uint32Array(keep);
      }
      var bent = o.shirt && loop ? closeNeckline(d.pos, loop, nf) : null;
      geo.setAttribute('position', new THREE.BufferAttribute(bent || d.pos, 3));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      if (d.nrm && !bent) geo.setAttribute('normal', new THREE.BufferAttribute(d.nrm, 3)); else geo.computeVertexNormals();
      var mat = o.shirt
        ? new THREE.MeshPhysicalMaterial({ color: new THREE.Color(CFG.kit || '#f1f1f3'), roughness: 0.82, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), envMapIntensity: 0.9 })
        : new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(skinLin[0], skinLin[1], skinLin[2], THREE.LinearSRGBColorSpace), roughness: 0.62, envMapIntensity: 0.8 });
      if (o.shirt) shirtMat = mat; else skinMat = mat;
      var mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = o.mm.name;
      g.add(mesh);
    });
    if (loop && shirtMat) g.add(collarRib(loop, nf, shirtMat));
    return g;
  }

  function headMaterial(photoTex, skinLin, hairLin, rough, gainU) {
    var mat = new THREE.MeshStandardMaterial({ map: photoTex, roughness: rough, envMapIntensity: 0.85 });
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uSkin = { value: new THREE.Vector3(skinLin[0], skinLin[1], skinLin[2]) };
      sh.uniforms.uHair = { value: new THREE.Vector3(hairLin[0], hairLin[1], hairLin[2]) };
      sh.uniforms.uGain = gainU; // per-avatar albedo gain: makes the rendered skin read as bright as in the photo
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float pw; attribute float hs; varying float vPw; varying float vHs;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPw = pw; vHs = hs;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkin; uniform vec3 uHair; uniform vec3 uGain; varying float vPw; varying float vHs;')
        .replace('#include <map_fragment>', 'vec4 ph = texture2D(map, vMapUv);\nvec3 base = mix(mix(uSkin * uGain, uHair, vHs), ph.rgb * uGain, vPw);\ndiffuseColor.rgb *= base;')
        // a small self-lit share of the photo keeps the photo's own shading (identity) readable under studio light
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += base * uFlat * vPw;');
      sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 uSkin;', 'uniform vec3 uSkin; uniform float uFlat;');
      sh.uniforms.uFlat = { value: CFG.flat == null ? 0.45 : CFG.flat };
    };
    return mat;
  }

  function hairMaterial(photoTex, maskTex, hairLin) {
    var mat = new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.78, transparent: true, depthWrite: true, envMapIntensity: 0.45, side: THREE.FrontSide });
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uHair = { value: new THREE.Vector3(hairLin[0], hairLin[1], hairLin[2]) };
      sh.uniforms.uMask = { value: maskTex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float hw; attribute float hv; varying float vHw; varying float vHv; varying vec3 vObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHw = hw; vHv = hv; vObj = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHair; uniform sampler2D uMask; varying float vHw; varying float vHv; varying vec3 vObj;\n' +
        'float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n' +
        'float n3(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }')
        .replace('#include <map_fragment>',
          'vec4 ph = texture2D(map, vMapUv);\nfloat mk = texture2D(uMask, vMapUv).r;\n' +
          'float strands = n3(vObj * vec3(1400.0, 260.0, 1400.0)) * 0.6 + n3(vObj * vec3(420.0, 90.0, 420.0)) * 0.4;\n' +
          'vec3 synth = uHair * (0.62 + 0.75 * strands);\n' +
          'float edge = n3(vObj * 1600.0) * 0.6 + n3(vObj * 500.0) * 0.4;\n' +
          'diffuseColor.rgb *= mix(synth, ph.rgb, vHv * mix(1.0, smoothstep(0.2, 0.6, mk), 0.35));\n' +
          'diffuseColor.a = smoothstep(0.32, 0.62, vHw + (edge - 0.5) * 0.22);');
    };
    return mat;
  }

  function buildAvatar(photo, det, hair, cols, F) {
    var sim = F.sim, NV = TPL.pos.length / 3, W = photo.width, H = photo.height;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(F.pos, 3));
    geo.setIndex(new THREE.BufferAttribute(TPL.idx, 1));
    geo.addGroup(0, TPL.headTris * 3, 0);
    geo.addGroup(TPL.headTris * 3, TPL.idx.length - TPL.headTris * 3, 1);
    geo.computeVertexNormals();
    var nrm = geo.attributes.normal.array;
    var fb = faceBox(det), poly = OVAL.map(function (i) { return [det.lm[i * 3], det.lm[i * 3 + 1]]; });
    var uv = new Float32Array(NV * 2), pw = new Float32Array(NV), hs = new Float32Array(NV), hairW = new Float32Array(NV), vis = new Float32Array(NV);
    var bald = cols.hairFrac < 0.06 ? 0 : 1;
    for (var v = 0; v < NV; v++) {
      var px = F.uvpx[v * 2], py = F.uvpx[v * 2 + 1];
      var tx = TPL.pos[v * 3], ty = TPL.pos[v * 3 + 1], tz = TPL.pos[v * 3 + 2];
      uv[v * 2] = px / W; uv[v * 2 + 1] = 1 - py / H;
      var np = rotT(sim, [nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]]);
      var facing = ty > 0.75 ? smooth(0.06, 0.3, np[2]) : smooth(0.18, 0.55, np[2]);
      var inImg = px > 1 && py > 1 && px < W - 2 && py < H - 2 ? 1 : 0;
      var ov = smooth(0.012, 0.07, pointInPolyDist(px, py, poly) / fb.w);
      var hc = hair.at(px, py);
      var isEye = v >= TPL.nHead;
      // above the cheekbones, anything that is "person" in the photo (forehead skin, temples, hair) is projected too
      var upper = smooth(0.705, 0.735, ty) * smooth(0.08, 0.35, np[2]);
      var pr = hair.personOk ? smooth(0.4, 0.8, hair.person(px, py)) : smooth(0.15, 0.5, hc);
      pw[v] = isEye ? 1 : facing * inImg * Math.max(ov, Math.max(pr, smooth(0.15, 0.5, hc)) * upper);
      // hair coverage on the scalp: the photo's hair mask where the photo sees the scalp, the template hairline elsewhere
      var trust = isEye ? 0 : smooth(0.1, 0.45, np[2]) * inImg;
      var th = isEye ? 0 : bald * (trust * smooth(0.2, 0.55, hc) * (1 - ov) + (1 - trust) * templateHair(tx, ty, tz));
      vis[v] = trust;
      hairW[v] = th;
    }
    // smooth the coverage over the mesh (removes speckle from the mask and islands at the hairline)
    for (var pass = 0; pass < 3; pass++) {
      var nw = Float32Array.from(hairW);
      for (var v5 = 0; v5 < TPL.nHead; v5++) {
        var nbv = TPL.nb[v5], s5 = hairW[v5] * 2;
        for (var k5 = 0; k5 < nbv.length; k5++) s5 += hairW[nbv[k5]];
        nw[v5] = s5 / (nbv.length + 2);
      }
      hairW = nw;
    }
    for (var v6 = 0; v6 < NV; v6++) hs[v6] = smooth(0.25, 0.6, hairW[v6]) * (1 - pw[v6]);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('pw', new THREE.BufferAttribute(pw, 1));
    geo.setAttribute('hs', new THREE.BufferAttribute(hs, 1));

    var photoTex = new THREE.CanvasTexture(photo); photoTex.colorSpace = THREE.SRGBColorSpace; photoTex.anisotropy = 4;
    var maskTex = new THREE.CanvasTexture(hair.canvas);
    var skinLin = cols.skin.map(srgb2lin), hairLin = cols.hair.map(srgb2lin);
    var gainU = { value: new THREE.Vector3(1, 1, 1) };
    var head = new THREE.Mesh(geo, [headMaterial(photoTex, skinLin, hairLin, 0.58, gainU), headMaterial(photoTex, skinLin, hairLin, 0.12, gainU)]);
    head.castShadow = true; head.receiveShadow = CFG.faceShadow !== false;

    // hair shell: thickness from the photo's hair silhouette above / beside the head
    var proj = function (p) { var q = simInverse(sim, p); return [q[0], -q[1]]; };
    var headTop = 1e9, hx0 = 1e9, hx1 = -1e9, tY = det.lm[21 * 3 + 1];
    for (var v2 = 0; v2 < TPL.nHead; v2++) {
      var pp = proj([F.pos[v2 * 3], F.pos[v2 * 3 + 1], F.pos[v2 * 3 + 2]]);
      if (Math.abs(pp[0] - fb.cx) < fb.w * 0.15) headTop = Math.min(headTop, pp[1]);
      if (Math.abs(pp[1] - tY) < fb.h * 0.05) { hx0 = Math.min(hx0, pp[0]); hx1 = Math.max(hx1, pp[0]); }
    }
    var hairTop = headTop, hairL = hx0, hairR = hx1;
    for (var yy = Math.max(0, headTop - fb.h); yy < headTop + fb.h * 0.2; yy += 1) {
      var hit = false;
      for (var xx = fb.cx - fb.w * 0.15; xx < fb.cx + fb.w * 0.15; xx += 2) if (hair.at(xx, yy) > 0.5) { hit = true; break; }
      if (hit) { hairTop = yy; break; }
    }
    for (var xl = Math.max(0, hx0 - fb.w * 0.5); xl < hx0 + fb.w * 0.2; xl += 1) { if (hair.at(xl, tY) > 0.5 || hair.at(xl, tY - fb.h * 0.08) > 0.5) { hairL = xl; break; } }
    for (var xr = Math.min(W, hx1 + fb.w * 0.5); xr > hx1 - fb.w * 0.2; xr -= 1) { if (hair.at(xr, tY) > 0.5 || hair.at(xr, tY - fb.h * 0.08) > 0.5) { hairR = xr; break; } }
    var tTop = clamp((headTop - hairTop) * sim.s, 0.004, 0.06), tSide = clamp(0.6 * Math.max(hx0 - hairL, hairR - hx1) * sim.s, 0.003, 0.025);
    var sp = new Float32Array(TPL.nHead * 3), hw = new Float32Array(TPL.nHead), hv = new Float32Array(TPL.nHead), huv = new Float32Array(TPL.nHead * 2);
    for (var v3 = 0; v3 < TPL.nHead; v3++) {
      var ny = nrm[v3 * 3 + 1], cv = hairW[v3];
      // the shell tapers to the scalp at the hairline, so it never shows as a floating rim
      var th2 = 0.0006 + Math.pow(smooth(0.15, 0.85, cv), 1.5) * (tSide + (tTop - tSide) * clamp(ny, 0, 1));
      var q3 = [F.pos[v3 * 3] + nrm[v3 * 3] * th2, F.pos[v3 * 3 + 1] + nrm[v3 * 3 + 1] * th2, F.pos[v3 * 3 + 2] + nrm[v3 * 3 + 2] * th2];
      sp[v3 * 3] = q3[0]; sp[v3 * 3 + 1] = q3[1]; sp[v3 * 3 + 2] = q3[2];
      // colour comes from the photo pixel of the scalp point under the shell (not the shell's own, offset projection)
      huv[v3 * 2] = uv[v3 * 2]; huv[v3 * 2 + 1] = uv[v3 * 2 + 1];
      hv[v3] = vis[v3] * bald;
      hw[v3] = cv;
    }
    var hidx = [];
    for (var t = 0; t < TPL.headTris; t++) {
      var a = TPL.idx[t * 3], b = TPL.idx[t * 3 + 1], c = TPL.idx[t * 3 + 2];
      if (Math.max(hw[a], hw[b], hw[c]) > 0.12) hidx.push(a, b, c);
    }
    var hgeo = new THREE.BufferGeometry();
    hgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    hgeo.setAttribute('uv', new THREE.BufferAttribute(huv, 2));
    hgeo.setAttribute('hw', new THREE.BufferAttribute(hw, 1));
    hgeo.setAttribute('hv', new THREE.BufferAttribute(hv, 1));
    hgeo.setIndex(hidx);
    hgeo.computeVertexNormals();
    var hairMesh = new THREE.Mesh(hgeo, hairMaterial(photoTex, maskTex, hairLin));
    hairMesh.castShadow = true; hairMesh.receiveShadow = true;
    if (!bald) hairMesh.visible = false;

    // seat: template neck -> athlete neck
    var headGroup = new THREE.Group();
    headGroup.add(head, hairMesh);
    var seat = CFG.seat || { scale: 1.02, offset: [0, 0.935, -0.027] };
    headGroup.scale.setScalar(seat.scale);
    headGroup.position.set(seat.offset[0], seat.offset[1], seat.offset[2]);
    if (seat.tilt) headGroup.rotation.x = seat.tilt;
    var avatar = new THREE.Group(), skinMats = [];
    avatar.add(headGroup);
    if (ATH) {
      var ath = athleteMeshes(skinLin);
      ath.traverse(function (m) { if (m.isMesh && !/shirt|collar/i.test(m.name)) skinMats.push(m.material); });
      avatar.add(ath);
    }
    return { avatar: avatar, head: head, hair: hairMesh, headGroup: headGroup, thickness: { top: tTop, side: tSide }, bald: !bald, gain: gainU, skinLin: skinLin, skinMats: skinMats };
  }

  function setGain(built, g) {
    built.gain.value.set(g[0], g[1], g[2]);
    built.skinMats.forEach(function (m) { m.color.setRGB(built.skinLin[0] * g[0], built.skinLin[1] * g[1], built.skinLin[2] * g[2], THREE.LinearSRGBColorSpace); });
  }
  function skinStat(canvas, det) {
    // robust mean (sRGB 0..255) of small patches at the cheek / forehead / jaw landmarks, like sampleColors
    var g = canvas.getContext('2d', { willReadFrequently: true }), W = canvas.width, H = canvas.height, data = g.getImageData(0, 0, W, H).data;
    var rad = Math.max(2, Math.round(faceBox(det).w * 0.035)), px = [];
    SKIN_PTS.forEach(function (i) {
      var cx = Math.round(det.lm[i * 3]), cy = Math.round(det.lm[i * 3 + 1]);
      for (var y = cy - rad; y <= cy + rad; y++) for (var x = cx - rad; x <= cx + rad; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        var p = (y * W + x) * 4; px.push([data[p], data[p + 1], data[p + 2]]);
      }
    });
    if (!px.length) return null;
    px.sort(function (a, b) { return (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]); });
    var lo = Math.floor(px.length * 0.2), hi = Math.max(lo + 1, Math.floor(px.length * 0.8)), s = [0, 0, 0];
    for (var i = lo; i < hi; i++) for (var c = 0; c < 3; c++) s[c] += px[i][c] / (hi - lo);
    return s;
  }
  /** Studio light brightens an albedo taken from a photo; scale the skin albedo until the rendered face skin
   *  measures like the photo's (keeps the person's real skin tone, dark or light). */
  function matchExposure(photo, det) {
    var target = skinStat(photo, det);
    if (!target) return null;
    target = target.map(srgb2lin);
    var lum = function (c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    var g = [1, 1, 1], probe = document.createElement('canvas'), last = null;
    for (var it = 0; it < 3; it++) {
      setGain(CUR, g);
      var Rr = renderView({ yaw: 0, size: R.size });
      probe.width = Rr.size; probe.height = Rr.size;
      probe.getContext('2d').drawImage(Rr.renderer.domElement, 0, 0);
      var d2 = detectFace(probe);
      if (!d2) break;
      var got = skinStat(probe, d2).map(srgb2lin), k = lum(target) / Math.max(1e-4, lum(got));
      last = k;
      for (var c = 0; c < 3; c++) {
        var rc = clamp(target[c] / Math.max(1e-4, got[c]), k * 0.94, k * 1.06);
        g[c] = clamp(g[c] * Math.pow(rc, 1.15), CFG.gainMin || 0.45, CFG.gainMax || 1.5);
      }
      if (Math.abs(k - 1) < 0.03) break;
    }
    setGain(CUR, g);
    return { gain: g.map(function (x) { return +x.toFixed(3); }), residual: last == null ? null : +last.toFixed(3) };
  }

  // ---------- public API ----------
  A.init = async function (cfg) {
    CFG = cfg || {};
    dbg('init: three');
    var threes = [].concat(CFG.three || []), lastE = null;
    for (var ti = 0; ti < threes.length && !THREE; ti++) { try { THREE = await import(threes[ti]); } catch (e) { lastE = e; } }
    if (!THREE) throw lastE || new Error('three_unavailable');
    if (CFG.template) setTemplate(CFG.template);
    CAL = CFG.calib || null;
    ATH = CFG.athlete || null;
    var cdn = await loadVision();
    return { cdn: cdn, anchors: TPL ? TPL.anchors.length : 0 };
  };

  A.build = async function (src, opts) {
    opts = opts || {};
    var t0 = performance.now();
    if (!CAL) throw new Error('no_calibration');
    var img = await loadImage(src);
    var photo = toCanvas(img, opts.maxSide || 1280);
    var det = detectFace(photo);
    if (!det) throw new Error('no_face');
    var hair = segmentHair(photo, det);
    var cols = sampleColors(photo, det, hair);
    var F = fit(det, hair, photo);
    var fb0 = faceBox(det), R0 = F.sim.R;
    // input checks: the projection is exact only for faces seen near front-on and with enough pixels
    if (fb0.w < (CFG.minFacePx || 90)) throw new Error('face_too_small');
    var yaw0 = Math.atan2(-R0[6], Math.hypot(R0[7], R0[8])) * 180 / Math.PI, pitch0 = Math.atan2(R0[7], R0[8]) * 180 / Math.PI;
    if (Math.abs(yaw0) > (CFG.maxYaw || 25) || Math.abs(pitch0) > (CFG.maxPitch || 25)) throw new Error('face_turned');
    var built = buildAvatar(photo, det, hair, cols, F);
    var Rr = ensureRenderer(opts.size || 1024);
    if (CUR) Rr.root.remove(CUR.avatar);
    Rr.root.add(built.avatar);
    CUR = built;
    CUR.photo = photo; CUR.det = det;
    var fb = faceBox(det), Rm = F.sim.R;
    // head pose in the photo (degrees): rotation from the photo frame into the frontal template frame
    var pose = { yaw: Math.round(Math.atan2(-Rm[6], Math.hypot(Rm[7], Rm[8])) * 573) / 10, pitch: Math.round(Math.atan2(Rm[7], Rm[8]) * 573) / 10, roll: Math.round(Math.atan2(Rm[3], Rm[0]) * 573) / 10 };
    CUR.pose = pose; CUR.photoR = Rm;
    var expo = CFG.matchExposure ? matchExposure(photo, det) : null; // off by default: it lowered the measured match
    return { ok: true, ms: Math.round(performance.now() - t0), pose: pose, skin: cols.skin.map(Math.round), hair: cols.hair.map(Math.round), hairFrac: +cols.hairFrac.toFixed(2), bald: built.bald, thickness: built.thickness, scale: F.sim.s, faceWidthPx: Math.round(fb.w), exposure: expo };
  };

  /** Render the current avatar. yaw in degrees (positive turns the athlete to his left, showing his right cheek). */
  A.render = function (o) {
    return renderView(o).renderer.domElement.toDataURL((o && o.type) || 'image/png', o && o.quality); // WebP where the browser encodes it (keeps alpha), else PNG
  };
  function renderView(o) {
    o = o || {};
    var Rr = ensureRenderer(o.size || 1024);
    if (CUR) CUR.avatar.rotation.y = ((o.yaw || 0) * Math.PI) / 180;
    var bg = o.bg === undefined ? '#d9dadd' : o.bg;
    if (bg === null) Rr.renderer.setClearColor(0x000000, 0); else Rr.renderer.setClearColor(new THREE.Color(bg), 1);
    var shot = o.shot || 'head';
    // head: the face fills the frame; bust: chest up; card: head and shoulders for the card's cut-out art
    var cy = shot === 'bust' ? 1.5 : shot === 'card' ? 1.6 : 1.665, dist = shot === 'bust' ? 2.2 : shot === 'card' ? 1.45 : 1.25;
    Rr.cam.fov = 20; Rr.cam.aspect = 1; Rr.cam.updateProjectionMatrix();
    Rr.cam.position.set(0, cy + 0.02, dist); Rr.cam.lookAt(0, cy, 0);
    if (o.photoView && CUR) {
      // debug: look along the photo's own viewing direction (template frame: R^T * (0,0,1))
      var Rm = CUR.photoR, d = [Rm[2], Rm[5], Rm[8]];
      CUR.avatar.rotation.y = 0;
      Rr.cam.position.set(d[0] * dist, cy + d[1] * dist, d[2] * dist); Rr.cam.lookAt(0, cy, 0);
    }
    Rr.renderer.render(Rr.scene, Rr.cam);
    return Rr;
  }

  // ---------- offline: template landmark calibration ----------
  /** Render the bare template head front-on, find MediaPipe landmarks on it, ray-cast them to mesh barycentrics. */
  A.calibrate = function (opts) {
    opts = opts || {};
    var size = opts.size || 768, half = opts.half || 0.125, cy = opts.cy || 0.735;
    var Rr = ensureRenderer(size);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(TPL.pos, 3));
    geo.setIndex(new THREE.BufferAttribute(TPL.idx, 1));
    geo.computeVertexNormals();
    var NV = TPL.pos.length / 3, col = new Float32Array(NV * 3);
    for (var v = 0; v < NV; v++) {
      var c = [0.72, 0.5, 0.4];
      if (v >= TPL.nHead) {
        var e = TPL.eyes[v < TPL.eyes[1].start ? 0 : 1];
        var dz = (TPL.pos[v * 3 + 2] - e.c[2]) / e.r;
        c = dz > 0.93 ? [0.02, 0.02, 0.02] : dz > 0.8 ? [0.18, 0.1, 0.05] : [0.85, 0.83, 0.8];
      }
      col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    var scene = new THREE.Scene();
    scene.environment = Rr.scene.environment;
    var key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-0.3, 1.6, 1.5); key.target.position.set(0, 0.73, 0);
    scene.add(mesh, key, key.target, new THREE.AmbientLight(0xffffff, 0.3));
    var cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 5);
    cam.position.set(0, cy, 2); cam.lookAt(0, cy, -1);
    Rr.renderer.setClearColor(0xbfc3c8, 1);
    Rr.renderer.render(scene, cam);
    var cv = document.createElement('canvas'); cv.width = size; cv.height = size;
    cv.getContext('2d').drawImage(Rr.renderer.domElement, 0, 0);
    var det = detectFace(cv);
    if (!det) return { ok: false, image: cv.toDataURL('image/png') };
    var rc = new THREE.Raycaster(), vArr = [], wArr = [], miss = 0, tri = new THREE.Triangle(), bc = new THREE.Vector3();
    var P = TPL.pos;
    for (var i = 0; i < det.n; i++) {
      var nx = (det.lm[i * 3] / size) * 2 - 1, ny = -((det.lm[i * 3 + 1] / size) * 2 - 1);
      rc.setFromCamera(new THREE.Vector2(nx, ny), cam);
      var hits = rc.intersectObject(mesh, false);
      if (hits.length) {
        var h = hits[0], f = h.face;
        tri.set(new THREE.Vector3(P[f.a * 3], P[f.a * 3 + 1], P[f.a * 3 + 2]), new THREE.Vector3(P[f.b * 3], P[f.b * 3 + 1], P[f.b * 3 + 2]), new THREE.Vector3(P[f.c * 3], P[f.c * 3 + 1], P[f.c * 3 + 2]));
        tri.getBarycoord(h.point, bc);
        vArr.push(f.a, f.b, f.c); wArr.push(+bc.x.toFixed(5), +bc.y.toFixed(5), +bc.z.toFixed(5));
      } else {
        // silhouette miss: nearest front-facing vertex in screen space
        miss++;
        var wx = nx * half, wy = cy + ny * half, best = -1, bd = 1e9;
        for (var v2 = 0; v2 < TPL.nHead; v2++) {
          if (P[v2 * 3 + 2] < 0.0) continue;
          var d = Math.hypot(P[v2 * 3] - wx, P[v2 * 3 + 1] - wy);
          if (d < bd) { bd = d; best = v2; }
        }
        vArr.push(best, best, best); wArr.push(1, 0, 0);
      }
    }
    var ov = document.createElement('canvas'); ov.width = size; ov.height = size;
    var g = ov.getContext('2d'); g.drawImage(cv, 0, 0); g.fillStyle = '#00ff66';
    for (var j = 0; j < det.n; j++) g.fillRect(det.lm[j * 3] - 1, det.lm[j * 3 + 1] - 1, 2, 2);
    return { ok: true, miss: miss, calib: { v: vArr, w: wArr }, image: ov.toDataURL('image/png') };
  };

  /** Debug: the head alone, unlit photo texture, orthographic along the template's +Z. */
  A.debugUnlit = function () {
    var Rr = ensureRenderer(1024), m = CUR.head.material;
    var basic = new THREE.MeshBasicMaterial({ map: m[0].map });
    var scene = new THREE.Scene(), mesh = new THREE.Mesh(CUR.head.geometry, basic);
    scene.add(mesh);
    var cam = new THREE.OrthographicCamera(-0.13, 0.13, 0.13, -0.13, 0.01, 5);
    cam.position.set(0, 0.73, 2); cam.lookAt(0, 0.73, -1);
    Rr.renderer.setClearColor(0x808080, 1);
    Rr.renderer.render(scene, cam);
    return Rr.renderer.domElement.toDataURL('image/png');
  };

  A._state = function () { return { CUR: CUR, TPL: TPL, R: R, THREE: THREE }; };
})();
