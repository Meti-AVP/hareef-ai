/* HAREEF 3D player: his head shape from his card photo. On the phone only; pure maths, no DOM.
 * Packed by pack_look.mjs after face_calib (window.HareefShape); also loaded by node for tests (module.exports).
 *
 * The photo is painted onto our head (face_core.js), but the bones under it (jaw width, nose, cheekbones, eye spacing,
 * brow, chin) were ours. Here his landmarks bend our head toward his geometry:
 *  1. His 478 landmarks (MediaPipe Face Landmarker: x, y in the picture, z depth on the x scale, the head's pose matrix,
 *     52 blendshapes) and MediaPipe's own reading of our head front-on (face_ref.json: the same detector on our render),
 *     so the detector's leanings (its depth prior, how it reads a resting brow) cancel in the difference.
 *  2. Pose and size out: his points turned by his pose into ours (the matrices), scaled so his inter-ocular distance is
 *     ours, moved so the stable points' weighted centres meet. What is left, per landmark, is his shape against ours.
 *  3. Expression out: all the validation photos smile. Only expression-stable parts drive the fit (eyes, brows, nose,
 *     jaw and face outline, forehead, cheekbones); the lips and the skin around the mouth never do (our neutral mouth
 *     stays, carried along by what is around it). The blendshapes say how far the smile, the squint, a lowered brow or
 *     an open jaw moved each part (above what the detector reads on our neutral head): those landmarks are trusted that
 *     much less.
 *  4. Depth is weak from one photo: x, y count fully, z at ZTRUST. Every move is soft-limited (MAXXY, MAXZ). The
 *     moves are made mostly symmetric (SYM: each landmark's with its mirror twin's): a turn of the head the photo
 *     misreads comes out lopsided, his own asymmetry is small next to it.
 *  5. A thin-plate spline in 3D (kernel r, affine part, per-landmark smoothing LAMBDA / trust^2) through our landmarks'
 *     rest positions (face_calib: where each one sits on our head), times a falloff from the face: 1 on the face,
 *     0 a few centimetres off it (scalp, ears, neck), so nothing but his face changes.
 * Mesh-agnostic: it knows landmarks (the calibration) and positions, never vertex ids. player_core.js runs the field
 * over every mesh near the face (skin, eyes as rigid bodies, teeth, lashes, the hair's cap and cards).
 *
 *   HareefShape.fit(face, cal, opts) -> { centres, values, model, stats } | null
 *       face: { points: 956 (x, y fractions), z: 478, w, h, matrix: 16 (column-major) | null, blend: {name: score} }
 *       cal:  { p: 478 * 3 rest positions (metres), mp: { points, z, size (metres across the render), matrix, blend } }
 *   HareefShape.field(model, x, y, z, out)   the displacement (metres) at a rest position, before the falloff
 *   HareefShape.reach(cal)                    { pts, r0, r1 }: what the falloff measures from
 *   HareefShape.falloff(reach, x, y, z)       0..1
 *   HareefShape.groups(cal)                   the part of the face of each landmark (for the tests' overlay)
 * Plain ES2017, no template literals.
 */
(function (root) {
  'use strict';
  var N = 478;
  var SYM = 0, ZTRUST = 0.4, MAXXY = 0.02, MAXZ = 0.008, LAMBDA = 4e-4, MAXC = 320, R0 = 0.008, R1 = 0.04;

  // the parts of the face (MediaPipe face mesh topology). Landmarks in no list take the part of the nearest listed one
  // on our head. EXCLUDED parts never drive the fit.
  var PARTS = {
    forehead: [10, 338, 297, 332, 284, 251, 389, 356, 127, 162, 21, 54, 103, 67, 109, 151, 9, 8, 108, 337, 69, 299, 104, 333, 68, 298, 71, 301, 139, 368, 34, 264, 156, 383],
    brows: [46, 53, 52, 65, 55, 70, 63, 105, 66, 107, 276, 283, 282, 295, 285, 300, 293, 334, 296, 336],
    corners: [33, 133, 362, 263],
    lids: [7, 163, 144, 145, 153, 154, 155, 246, 161, 160, 159, 158, 157, 173, 249, 390, 373, 374, 380, 381, 382, 466, 388, 387, 386, 385, 384, 398,
      130, 359, 243, 463, 25, 255, 110, 339, 24, 254, 23, 253, 22, 252, 26, 256, 112, 341, 27, 257, 28, 258, 29, 259, 30, 260, 247, 467, 56, 286, 190, 414],
    iris: [468, 469, 470, 471, 472, 473, 474, 475, 476, 477],
    nose: [168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 3, 248, 51, 281, 45, 275, 44, 274, 220, 440, 122, 351, 196, 419, 174, 399, 236, 456, 198, 420],
    wings: [98, 327, 97, 326, 99, 328, 64, 294, 48, 278, 129, 358, 49, 279, 115, 344, 131, 360, 102, 331, 219, 439, 218, 438, 79, 309, 166, 392, 59, 289, 60, 290, 75, 305, 240, 460, 235, 455, 20, 250, 242, 462, 141, 370, 125, 354],
    cheekbones: [116, 345, 117, 346, 118, 347, 119, 348, 120, 349, 121, 350, 100, 329, 101, 330, 50, 280, 123, 352, 111, 340, 31, 261, 228, 448, 229, 449, 230, 450, 231, 451, 232, 452, 233, 453, 47, 277, 126, 355, 142, 371, 209, 429, 217, 437, 114, 343, 128, 357, 143, 372, 113, 342, 226, 446, 35, 265, 225, 445, 224, 444, 223, 443, 222, 442, 221, 441, 189, 413],
    lowcheek: [36, 266, 205, 425, 207, 427, 187, 411, 147, 376, 192, 416, 213, 433, 177, 401, 215, 435, 138, 367, 135, 364, 214, 434, 216, 436, 206, 426, 203, 423],
    jaw: [361, 288, 397, 365, 132, 58, 172, 136, 93, 234, 323, 454, 150, 379, 169, 394, 170, 395],
    chin: [152, 148, 377, 176, 400, 149, 378, 175, 199, 200, 171, 396, 140, 369, 32, 262, 208, 428, 201, 421],
    mouth: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 185, 40, 39, 37, 0, 267, 269, 270, 409, 78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 191, 80, 81, 82, 13, 312, 311, 310, 415,
      164, 167, 393, 165, 391, 92, 322, 186, 410, 57, 287, 43, 273, 106, 335, 182, 406, 83, 313, 18, 194, 418, 204, 424, 212, 432, 202, 422, 210, 430, 211, 431, 62, 292, 76, 306, 77, 307, 96, 325, 89, 319, 90, 320, 179, 403, 180, 404, 183, 407, 184, 408, 41, 271, 42, 272, 38, 268, 72, 302, 73, 303, 74, 304, 11, 12, 15, 16, 85, 315, 86, 316],
  };
  var EXCLUDED = { mouth: true, iris: true };
  // always among the spline's centres when the photo trusts them
  var KEY = [33, 133, 362, 263, 1, 4, 6, 168, 2, 98, 327, 48, 278, 64, 294, 152, 10, 234, 454, 172, 397, 58, 288, 132, 361, 93, 323, 70, 105, 107, 300, 334, 336, 159, 145, 386, 374, 148, 377, 176, 400, 149, 378, 150, 379, 136, 365, 103, 332, 54, 284, 67, 297, 109, 338, 21, 251, 162, 389, 127, 356, 116, 345, 123, 352, 50, 280];
  var ORDER = Object.keys(PARTS);

  /** each landmark's mirror twin across the face's midline, from our head (cal.p): the nearest landmark to its mirror
   *  image (midline landmarks are their own) */
  var MIRROR_OF = null;
  function mirror(cal) {
    if (MIRROR_OF && MIRROR_OF.p === cal.p) return MIRROR_OF.m;
    var P = cal.p, x0 = (P[3 * 1] + P[3 * 168] + P[3 * 152] + P[3 * 10] + P[3 * 6]) / 5, m = new Int16Array(N), i, j;
    for (i = 0; i < N; i++) {
      var mx = 2 * x0 - P[3 * i], best = 1e9, bj = i;
      for (j = 0; j < N; j++) {
        var d = (P[3 * j] - mx) * (P[3 * j] - mx) + (P[3 * j + 1] - P[3 * i + 1]) * (P[3 * j + 1] - P[3 * i + 1]) + (P[3 * j + 2] - P[3 * i + 2]) * (P[3 * j + 2] - P[3 * i + 2]);
        if (d < best) { best = d; bj = j; }
      }
      m[i] = bj;
    }
    MIRROR_OF = { p: cal.p, m: m };
    return m;
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /** the part of each landmark: listed, else the nearest listed one on our head (cal.p) */
  var GROUPS_OF = null;
  function groups(cal) {
    if (GROUPS_OF && GROUPS_OF.p === cal.p) return GROUPS_OF.g;
    var g = new Array(N), i, j;
    ORDER.forEach(function (k) { PARTS[k].forEach(function (i) { if (g[i] == null) g[i] = k; }); });
    var P = cal.p;
    for (i = 0; i < N; i++) {
      if (g[i] != null) continue;
      var best = 1e9, bk = 'mouth';
      for (j = 0; j < N; j++) {
        if (j === i || PARTS.iris.indexOf(j) >= 0) continue;
        var k = null;
        for (var o = 0; o < ORDER.length && !k; o++) if (PARTS[ORDER[o]].indexOf(j) >= 0) k = ORDER[o];
        if (!k) continue;
        var d = (P[3 * i] - P[3 * j]) * (P[3 * i] - P[3 * j]) + (P[3 * i + 1] - P[3 * j + 1]) * (P[3 * i + 1] - P[3 * j + 1]) + (P[3 * i + 2] - P[3 * j + 2]) * (P[3 * i + 2] - P[3 * j + 2]);
        if (d < best) { best = d; bk = k; }
      }
      g[i] = bk;
    }
    GROUPS_OF = { p: cal.p, g: g };
    return g;
  }

  /** how much each part is trusted, from how far his expression moved it (above our neutral head's own reading) */
  function trust(blend, refBlend, gain) {
    var b = blend || {}, r = refBlend || {}, G = gain == null ? 1 : gain;
    var e = function () {
      var m = 0;
      for (var i = 0; i < arguments.length; i++) { var k = arguments[i]; m = Math.max(m, (b[k] || 0) - (r[k] || 0)); }
      return m * G;
    };
    var smile = e('mouthSmileLeft', 'mouthSmileRight'), squint = e('eyeSquintLeft', 'eyeSquintRight'), blink = e('eyeBlinkLeft', 'eyeBlinkRight');
    var browD = e('browDownLeft', 'browDownRight'), browU = e('browInnerUp', 'browOuterUpLeft', 'browOuterUpRight');
    var cheekSq = e('cheekSquintLeft', 'cheekSquintRight'), jaw = e('jawOpen'), lower = e('mouthLowerDownLeft', 'mouthLowerDownRight');
    var stretch = e('mouthStretchLeft', 'mouthStretchRight'), sneer = e('noseSneerLeft', 'noseSneerRight'), upper = e('mouthUpperUpLeft', 'mouthUpperUpRight');
    var t = {
      forehead: 1,
      brows: 1 - 0.8 * Math.max(browD, browU),
      corners: 1 - 0.3 * squint,
      lids: 1 - Math.max(squint, blink),
      nose: 1 - 0.2 * upper,
      wings: 1 - (0.6 * smile + 0.8 * sneer + 0.4 * upper),
      cheekbones: 1 - (0.5 * smile + 0.8 * cheekSq),
      lowcheek: 1 - (1.0 * smile + 0.5 * stretch),
      jaw: 1 - (0.3 * smile + 0.6 * jaw),
      chin: 1 - (1.2 * jaw + 0.5 * lower + 0.3 * stretch),
      mouth: 0, iris: 0,
    };
    Object.keys(t).forEach(function (k) { t[k] = EXCLUDED[k] ? 0 : Math.max(0.05, clamp01(t[k])); });
    return t;
  }

  function rot(m) {
    // the 3x3 rotation of a column-major 4x4, its columns made unit length (the pose, no scale)
    if (!m || m.length < 16) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    var R = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]; // row-major R[r*3+c] = m[c*4+r]
    for (var c = 0; c < 3; c++) {
      var l = Math.hypot(R[c], R[3 + c], R[6 + c]) || 1;
      R[c] /= l; R[3 + c] /= l; R[6 + c] /= l;
    }
    return R;
  }
  function mulT(A, B) { // A * B^T (3x3 row-major)
    var C = new Array(9);
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) C[r * 3 + c] = A[r * 3] * B[c * 3] + A[r * 3 + 1] * B[c * 3 + 1] + A[r * 3 + 2] * B[c * 3 + 2];
    return C;
  }

  /** his shape against ours, per landmark, in our frame (metres), and the trust of each.
   *  x, y where they were measured: our head held the way his photo holds his (Q = his pose * ours^-1, MediaPipe's
   *  matrices; ours turned with its real depth, the mesh's), his picture scaled so the inter-ocular distances match,
   *  shifted and rolled onto ours (weighted by trust); the difference in the picture plane, turned back into our
   *  frame. Depth: MediaPipe's depth reading of his face (turned into our pose) against its reading of ours, at zt. */
  function align(face, cal, zt, opts) {
    var mp = cal.mp, S = mp.size, W = face.w, H = face.h, pts = face.points, z = face.z, P = cal.p, i, k;
    var g = groups(cal), tr = trust(face.blend, mp.blend, opts && opts.expr);
    var hasZ = !!(z && z.length >= N), posed = !!(face.matrix && hasZ);
    if (zt == null) zt = ZTRUST;
    var w = new Float64Array(N), sw = 0;
    for (i = 0; i < N; i++) { w[i] = tr[g[i]]; sw += w[i]; }
    var Q = posed ? mulT(rot(face.matrix), rot(mp.matrix)) : [1, 0, 0, 0, 1, 0, 0, 0, 1];
    // ours held his way: x, y as MediaPipe read our head, depth from our mesh; about the trusted points' centre
    var O = new Float64Array(3 * N), c = [0, 0, 0];
    for (i = 0; i < N; i++) {
      O[3 * i] = mp.points[2 * i] * S; O[3 * i + 1] = -mp.points[2 * i + 1] * S; O[3 * i + 2] = P[3 * i + 2];
      for (k = 0; k < 3; k++) c[k] += (w[i] * O[3 * i + k]) / sw;
    }
    var Oh = new Float64Array(3 * N);
    for (i = 0; i < N; i++) {
      var x = O[3 * i] - c[0], y = O[3 * i + 1] - c[1], zz = O[3 * i + 2] - c[2];
      Oh[3 * i] = Q[0] * x + Q[1] * y + Q[2] * zz; Oh[3 * i + 1] = Q[3] * x + Q[4] * y + Q[5] * zz; Oh[3 * i + 2] = Q[6] * x + Q[7] * y + Q[8] * zz;
    }
    // his picture (pixels, y up) about its trusted centre
    var Hp = new Float64Array(2 * N), hc = [0, 0];
    for (i = 0; i < N; i++) { Hp[2 * i] = pts[2 * i] * W; Hp[2 * i + 1] = -pts[2 * i + 1] * H; hc[0] += (w[i] * Hp[2 * i]) / sw; hc[1] += (w[i] * Hp[2 * i + 1]) / sw; }
    for (i = 0; i < N; i++) { Hp[2 * i] -= hc[0]; Hp[2 * i + 1] -= hc[1]; }
    // size: the inter-ocular distance (eye centres from their corners), both in the picture plane
    var iod = function (A, st) {
      var ex = (A[st * 33] + A[st * 133] - A[st * 362] - A[st * 263]) / 2, ey = (A[st * 33 + 1] + A[st * 133 + 1] - A[st * 362 + 1] - A[st * 263 + 1]) / 2;
      return Math.hypot(ex, ey);
    };
    var iodO = iod(Oh, 3), iodH = iod(Hp, 2), sc = iodO / iodH;
    // the roll that is left (weighted Procrustes in the plane): turning is not shape
    var sxx = 0, sxy = 0;
    for (i = 0; i < N; i++) {
      if (!w[i]) continue;
      var hx = sc * Hp[2 * i], hy = sc * Hp[2 * i + 1], ox = Oh[3 * i], oy = Oh[3 * i + 1];
      sxx += w[i] * (hx * ox + hy * oy); sxy += w[i] * (hx * oy - hy * ox);
    }
    var th = Math.atan2(sxy, sxx), ct = Math.cos(th), st = Math.sin(th);
    // his depth reading, turned into our pose, against MediaPipe's reading of ours (like with like)
    var dz = new Float64Array(N);
    if (hasZ) {
      var hz = [0, 0, 0], oz = 0, Hd = new Float64Array(3 * N);
      for (i = 0; i < N; i++) {
        Hd[3 * i] = pts[2 * i] * W; Hd[3 * i + 1] = -pts[2 * i + 1] * H; Hd[3 * i + 2] = -z[i] * W;
        for (k = 0; k < 3; k++) hz[k] += (w[i] * Hd[3 * i + k]) / sw;
        oz += (w[i] * -mp.z[i] * S) / sw;
      }
      for (i = 0; i < N; i++) {
        var X = Hd[3 * i] - hz[0], Y = Hd[3 * i + 1] - hz[1], Z = Hd[3 * i + 2] - hz[2];
        // Q^T: his pose taken out
        var zr = Q[2] * X + Q[5] * Y + Q[8] * Z;
        dz[i] = zt * (sc * zr - (-mp.z[i] * S - oz));
      }
    }
    var D = new Float64Array(3 * N);
    for (i = 0; i < N; i++) {
      var rx = ct * sc * Hp[2 * i] - st * sc * Hp[2 * i + 1] - Oh[3 * i], ry = st * sc * Hp[2 * i] + ct * sc * Hp[2 * i + 1] - Oh[3 * i + 1];
      // back into our frame: Q^T (rx, ry, 0), then the depth
      D[3 * i] = Q[0] * rx + Q[3] * ry; D[3 * i + 1] = Q[1] * rx + Q[4] * ry; D[3 * i + 2] = Q[2] * rx + Q[5] * ry + dz[i];
    }
    // mostly symmetric: what one photo gets wrong about the pose (a turn it misreads) comes out as a lopsided face;
    // his own asymmetry is kept at (1 - sym)
    var sym = opts && opts.sym != null ? opts.sym : SYM;
    if (sym > 0) {
      var mi = mirror(cal), D2 = new Float64Array(3 * N);
      for (i = 0; i < N; i++) {
        var j = mi[i];
        D2[3 * i] = (1 - sym / 2) * D[3 * i] - (sym / 2) * D[3 * j];
        D2[3 * i + 1] = (1 - sym / 2) * D[3 * i + 1] + (sym / 2) * D[3 * j + 1];
        D2[3 * i + 2] = (1 - sym / 2) * D[3 * i + 2] + (sym / 2) * D[3 * j + 2];
      }
      D = D2;
    }
    return { D: D, w: w, g: g, trust: tr, scale: sc, iodO: iodO, iodH: iodH, roll: th, hasZ: hasZ, posed: posed, Q: Q };
  }

  function soft(v, m) { return m * Math.tanh(v / m); }

  /** dense solve (Gaussian elimination, partial pivoting), A n x n row-major, B n x 3 */
  function solve(A, B, n) {
    for (var c = 0; c < n; c++) {
      var p = c, mx = Math.abs(A[c * n + c]), r, k;
      for (r = c + 1; r < n; r++) { var v = Math.abs(A[r * n + c]); if (v > mx) { mx = v; p = r; } }
      if (mx < 1e-14) continue;
      if (p !== c) {
        for (k = 0; k < n; k++) { var tmp = A[c * n + k]; A[c * n + k] = A[p * n + k]; A[p * n + k] = tmp; }
        for (k = 0; k < 3; k++) { var tb = B[c * 3 + k]; B[c * 3 + k] = B[p * 3 + k]; B[p * 3 + k] = tb; }
      }
      var d = A[c * n + c];
      for (r = c + 1; r < n; r++) {
        var f = A[r * n + c] / d;
        if (!f) continue;
        for (k = c; k < n; k++) A[r * n + k] -= f * A[c * n + k];
        B[r * 3] -= f * B[c * 3]; B[r * 3 + 1] -= f * B[c * 3 + 1]; B[r * 3 + 2] -= f * B[c * 3 + 2];
      }
    }
    for (var row = n - 1; row >= 0; row--) {
      var dd = A[row * n + row];
      for (var q = 0; q < 3; q++) {
        var s = B[row * 3 + q];
        for (var kk = row + 1; kk < n; kk++) s -= A[row * n + kk] * B[kk * 3 + q];
        B[row * 3 + q] = Math.abs(dd) < 1e-14 ? 0 : s / dd;
      }
    }
    return B;
  }

  /** the fit: centres (our landmarks' rest positions, the trusted ones, thinned to MAXC by farthest-point order),
   *  values (his shape minus ours, z at ZTRUST, soft-limited), the spline through them */
  function fit(face, cal, opts) {
    opts = opts || {};
    if (!face || !face.points || face.points.length < 2 * N || !cal || !cal.p || !cal.mp) return null;
    var t0 = Date.now();
    var zt0 = opts.ztrust != null ? opts.ztrust : ZTRUST;
    var A = align(face, cal, zt0, opts), P = cal.p, i, k;
    var mxy = opts.maxXY || MAXXY, mz = opts.maxZ || MAXZ, gain = opts.gain != null ? opts.gain : 1;
    var cand = [];
    for (i = 0; i < N; i++) if (A.w[i] > 0) cand.push(i);
    // thin to MAXC (the solve grows with its cube): the key points first (eye corners, nose, brows, the outline),
    // then farthest-point order, so the rest stay spread over the face
    var pick = cand;
    var maxc = opts.maxC || MAXC;
    if (cand.length > maxc) {
      var dmin = cand.map(function () { return 1e9; }), chosen = [], taken = {};
      var take = function (ci) {
        chosen.push(ci); taken[ci] = true;
        for (var q = 0; q < cand.length; q++) {
          var j = cand[q];
          var d = (P[3 * j] - P[3 * ci]) * (P[3 * j] - P[3 * ci]) + (P[3 * j + 1] - P[3 * ci + 1]) * (P[3 * j + 1] - P[3 * ci + 1]) + (P[3 * j + 2] - P[3 * ci + 2]) * (P[3 * j + 2] - P[3 * ci + 2]);
          if (d < dmin[q]) dmin[q] = d;
        }
      };
      KEY.forEach(function (ci) { if (A.w[ci] > 0 && chosen.length < maxc) take(ci); });
      while (chosen.length < maxc) {
        var bi = -1, bd = -1;
        for (k = 0; k < cand.length; k++) if (!taken[cand[k]] && dmin[k] > bd) { bd = dmin[k]; bi = k; }
        if (bi < 0) break;
        take(cand[bi]);
      }
      pick = chosen;
    }
    var n = pick.length, M = n + 4;
    var C = new Float64Array(3 * n), V = new Float64Array(3 * n), wt = new Float64Array(n), moved = 0, rms = 0;
    // centred on the centres' mean (a better conditioned system)
    var c0 = [0, 0, 0];
    for (k = 0; k < n; k++) { c0[0] += P[3 * pick[k]] / n; c0[1] += P[3 * pick[k] + 1] / n; c0[2] += P[3 * pick[k] + 2] / n; }
    for (k = 0; k < n; k++) {
      i = pick[k];
      C[3 * k] = P[3 * i] - c0[0]; C[3 * k + 1] = P[3 * i + 1] - c0[1]; C[3 * k + 2] = P[3 * i + 2] - c0[2];
      var dx = A.D[3 * i], dy = A.D[3 * i + 1], dz = A.D[3 * i + 2];
      var lxy = Math.hypot(dx, dy);
      if (lxy > 1e-9) { var f = soft(lxy, mxy) / lxy; dx *= f; dy *= f; }
      dz = soft(dz, mz);
      V[3 * k] = dx * gain; V[3 * k + 1] = dy * gain; V[3 * k + 2] = dz * gain;
      wt[k] = A.w[i];
      var l = Math.hypot(V[3 * k], V[3 * k + 1], V[3 * k + 2]);
      moved = Math.max(moved, l); rms += l * l;
    }
    var lam = opts.lambda != null ? opts.lambda : LAMBDA;
    var K = new Float64Array(M * M), B = new Float64Array(M * 3), a, b;
    for (a = 0; a < n; a++) {
      for (b = 0; b < n; b++) {
        K[a * M + b] = a === b ? -lam / (wt[a] * wt[a]) : Math.hypot(C[3 * a] - C[3 * b], C[3 * a + 1] - C[3 * b + 1], C[3 * a + 2] - C[3 * b + 2]);
      }
      K[a * M + n] = 1; K[a * M + n + 1] = C[3 * a]; K[a * M + n + 2] = C[3 * a + 1]; K[a * M + n + 3] = C[3 * a + 2];
      K[n * M + a] = 1; K[(n + 1) * M + a] = C[3 * a]; K[(n + 2) * M + a] = C[3 * a + 1]; K[(n + 3) * M + a] = C[3 * a + 2];
      B[a * 3] = V[3 * a]; B[a * 3 + 1] = V[3 * a + 1]; B[a * 3 + 2] = V[3 * a + 2];
    }
    solve(K, B, M);
    var model = { n: n, C: C, c0: c0, Wt: B.subarray(0, 3 * n), Af: B.subarray(3 * n, 3 * n + 12) };
    // how well the spline meets the trusted points (mm)
    var out = [0, 0, 0], fitErr = 0, fw = 0;
    for (k = 0; k < n; k++) {
      field(model, C[3 * k] + c0[0], C[3 * k + 1] + c0[1], C[3 * k + 2] + c0[2], out);
      fitErr += wt[k] * Math.hypot(out[0] - V[3 * k], out[1] - V[3 * k + 1], out[2] - V[3 * k + 2]); fw += wt[k];
    }
    var r2 = function (x) { return Math.round(x * 100) / 100; };
    return {
      model: model, centres: pick, values: V, align: A,
      stats: {
        n: n, scale: +A.scale.toExponential(3), roll: r2((A.roll * 180) / Math.PI), posed: A.posed, depth: A.hasZ,
        rmsMm: r2(Math.sqrt(rms / n) * 1000), maxMm: r2(moved * 1000), fitMm: r2((fitErr / fw) * 1000),
        trust: Object.keys(A.trust).reduce(function (o, k2) { o[k2] = r2(A.trust[k2]); return o; }, {}), ms: Date.now() - t0,
      },
    };
  }

  /** the spline's displacement at (x, y, z), our rest frame (metres) */
  function field(m, x, y, z, out) {
    x -= m.c0[0]; y -= m.c0[1]; z -= m.c0[2];
    var C = m.C, W = m.Wt, A = m.Af, n = m.n, ox = A[0] + A[3] * x + A[6] * y + A[9] * z, oy = A[1] + A[4] * x + A[7] * y + A[10] * z, oz = A[2] + A[5] * x + A[8] * y + A[11] * z;
    for (var k = 0; k < n; k++) {
      var dx = x - C[3 * k], dy = y - C[3 * k + 1], dz = z - C[3 * k + 2], r = Math.sqrt(dx * dx + dy * dy + dz * dz);
      ox += W[3 * k] * r; oy += W[3 * k + 1] * r; oz += W[3 * k + 2] * r;
    }
    out[0] = ox; out[1] = oy; out[2] = oz;
    return out;
  }

  /** what the falloff measures from: all our landmarks, and their box (a quick reject) */
  function reach(cal, r0, r1) {
    var P = cal.p, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (var i = 0; i < N; i++) for (var k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[3 * i + k]); hi[k] = Math.max(hi[k], P[3 * i + k]); }
    var R = r1 || R1;
    return { P: P, r0: r0 || R0, r1: R, lo: [lo[0] - R, lo[1] - R, lo[2] - R], hi: [hi[0] + R, hi[1] + R, hi[2] + R] };
  }
  /** 1 on his face, 0 a few centimetres off it (smoothstep on the distance to the nearest landmark) */
  function falloff(rc, x, y, z) {
    if (x < rc.lo[0] || y < rc.lo[1] || z < rc.lo[2] || x > rc.hi[0] || y > rc.hi[1] || z > rc.hi[2]) return 0;
    var P = rc.P, best = 1e9, r0s = rc.r0 * rc.r0;
    for (var i = 0; i < N; i++) {
      var dx = x - P[3 * i], dy = y - P[3 * i + 1], dz = z - P[3 * i + 2], d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; if (best < r0s) return 1; }
    }
    var t = clamp01((Math.sqrt(best) - rc.r0) / (rc.r1 - rc.r0));
    return 1 - t * t * (3 - 2 * t);
  }

  var api = { fit: fit, field: field, reach: reach, falloff: falloff, groups: groups, trust: trust, align: align, PARTS: PARTS, ZTRUST: ZTRUST };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HareefShape = api;
})(this);
