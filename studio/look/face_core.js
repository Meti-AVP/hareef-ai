/* HAREEF 3D player: his face from his card photo, painted into the head's own skin texture. On the phone only.
 * Packed by pack_look.mjs after player_core.js, with window.__FACE_CAL (face_calib.json, made once per player.glb by
 * face_calib.mjs: each of MediaPipe's 478 landmarks as a UV on our head, and MediaPipe's own triangulation).
 *
 *   HareefFace.compose(renderer, skinMap, photo, points, opts) -> { texture, target, stats } | throws
 *     skinMap  the head's baked skin texture (2048, glTF: flipY false)
 *     photo    his card cut-out (ImageBitmap / canvas / image), points: 478 (x, y) pairs as fractions of it;
 *              null: no face, the skin alone in the tone
 *     opts     { tone: [L, a, b] } the skin swatch's albedo (tone_core.js, HareefTone.SWATCHES[i].lab), clone (default true)
 *
 * How (all on the GPU, into one 2048 render target that replaces the skin map):
 *  1. The whole skin texture takes his tone, the swatch: in Lab, lightness scaled and chroma shifted so that the face's
 *     skin landmarks average the swatch's albedo, and neck, ears and hands go with it.
 *  2. His face, triangle by triangle (MediaPipe's 852 triangles, photo -> UV), with a feathered edge: forehead to chin
 *     and cheek to cheek, nothing of the ears or the hairline, the eye and mouth openings left to the 3D eyes and lips,
 *     his brows over the brows painted into the skin. Where the photo shows a part of the face squeezed (he turned
 *     away a little) that part fades out instead of smearing.
 *     Colour: his own, seamlessly cloned (gradient-domain / Poisson, cloneFace): on a 512 grid over the face's part of
 *     the texture the paint keeps the photo's own gradients inside the face (his under-eyes, cheeks, brows, lines), and
 *     only along the feathered edge is it pinned to the skin of step 1, so at the outline face and body are one colour
 *     and there is no mask edge. A screened Poisson solve on the CPU (SOR, coarse to fine, ~0.1 s) gives a smooth Lab
 *     correction field, upsampled on the GPU and added to the photo. Before that the photo's own harsh light is taken
 *     out partly (the broad part of its deviation, softer on plain skin than on eyes, brows, lips and nose), and its
 *     broad light fitted and removed (domeFit: a quadratic across the face plus a shading term from the landmarks' own
 *     3D normals; lightness only); after the solve the inside of his face is levelled to our skin's lightness (the
 *     correction field's L, a smooth step in from the faded edge). A smiling or open mouth in the photo (blendshapes)
 *     gives way to our own lips tinted to his lip colour; his smile folds soften as much as he smiles.
 *     (tests: opts.dome false, domeK, shadeK, level 0 / k, levelRamp, mouth false, foldK, kLow.)
 *     opts.clone false: the older rule (one colour field from our skin, the photo's detail over it).
 * Plain ES2017, no template literals.
 */
(function () {
  'use strict';
  var T = window.THREE;

  var OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
  // the upper part of the oval runs along the hairline: the face fades out earlier there
  var TOP = [10, 338, 297, 332, 284, 251, 389, 162, 21, 54, 103, 67, 109];
  var EYES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 246, 161, 160, 159, 158, 157, 173, 263, 249, 390, 373, 374, 380, 381, 382, 362, 466, 388, 387, 386, 385, 384, 398];
  // the brows: player.glb v2 paints its brows into the skin; his brows (from the photo) cover them completely
  var BROWS = [46, 53, 52, 65, 55, 70, 63, 105, 66, 107, 276, 283, 282, 295, 285, 300, 293, 334, 296, 336];
  // what makes him him: eyes, brows, lips, the lower nose. Elsewhere (cheeks, forehead, jaw) the photo's light, blotches
  // and lines are smoothed more
  var LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 185, 40, 39, 37, 0, 267, 269, 270, 409];
  var NOSE = [1, 2, 4, 5, 19, 94, 97, 98, 99, 326, 327, 328, 129, 358, 49, 279, 64, 294, 48, 278, 115, 344, 45, 275, 220, 440];
  var INNER_LIPS = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 191, 80, 81, 82, 13, 312, 311, 310, 415];
  // skin only (no brows, eyes, lips, nostrils): forehead, cheeks, nose bridge, chin, jaw
  var SKIN = [151, 9, 108, 337, 69, 299, 104, 333, 50, 280, 101, 330, 36, 266, 205, 425, 187, 411, 123, 352, 117, 346, 118, 347, 147, 376, 6, 197, 195, 199, 175, 200, 138, 367, 135, 364, 169, 394];

  function setOf(a) { var o = {}; a.forEach(function (i) { o[i] = 1; }); return o; }
  var isOval = setOf(OVAL), isTop = setOf(TOP), isEye = setOf(EYES), isLip = setOf(INNER_LIPS), isBrow = setOf(BROWS);
  var isFeature = setOf(EYES.concat(BROWS, INNER_LIPS, LIPS, NOSE)), isNose = setOf(NOSE);

  /* ---- colour (sRGB 8-bit <-> linear <-> CIE Lab D65), the same maths as the shaders ---- */
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  var LIN = new Float32Array(256);
  for (var i = 0; i < 256; i++) LIN[i] = lin(i);
  function fLab(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  function rgbLab(r, g, b) {
    var R = LIN[r], G = LIN[g], B = LIN[b];
    var x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
    var y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
    var z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
    var fx = fLab(x), fy = fLab(y), fz = fLab(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  var GLSL_LAB =
    'vec3 rgb2lab( vec3 c ) {\n' +
    '  vec3 xyz = mat3( 0.4124564, 0.2126729, 0.0193339, 0.3575761, 0.7151522, 0.1191920, 0.1804375, 0.0721750, 0.9503041 ) * max( c, vec3( 0.0 ) );\n' +
    '  xyz /= vec3( 0.95047, 1.0, 1.08883 );\n' +
    '  vec3 f = mix( 7.787 * xyz + 16.0 / 116.0, pow( max( xyz, vec3( 1e-6 ) ), vec3( 1.0 / 3.0 ) ), step( vec3( 0.008856 ), xyz ) );\n' +
    '  return vec3( 116.0 * f.y - 16.0, 500.0 * ( f.x - f.y ), 200.0 * ( f.y - f.z ) );\n' +
    '}\n' +
    'vec3 lab2rgb( vec3 l ) {\n' +
    '  float fy = ( l.x + 16.0 ) / 116.0;\n' +
    '  vec3 f = vec3( fy + l.y / 500.0, fy, fy - l.z / 200.0 );\n' +
    '  vec3 f3 = f * f * f;\n' +
    '  vec3 xyz = mix( ( f - 16.0 / 116.0 ) / 7.787, f3, step( vec3( 0.008856 ), f3 ) ) * vec3( 0.95047, 1.0, 1.08883 );\n' +
    '  return max( mat3( 3.2404542, -0.9692660, 0.0556434, -1.5371385, 1.8760108, -0.2040259, -0.4985314, 0.0415560, 1.0572252 ) * xyz, vec3( 0.0 ) );\n' +
    '}\n';

  /** trimmed mean and spread of Lab samples (the darkest and brightest 12% of lightness left out: pores, glints) */
  function stats(samples) {
    samples.sort(function (p, q) { return p[0] - q[0]; });
    var a = Math.floor(samples.length * 0.12), b = Math.ceil(samples.length * 0.88), n = 0, m = [0, 0, 0], s = [0, 0, 0], k, j;
    for (k = a; k < b; k++) { for (j = 0; j < 3; j++) m[j] += samples[k][j]; n++; }
    if (!n) return null;
    for (j = 0; j < 3; j++) m[j] /= n;
    for (k = a; k < b; k++) for (j = 0; j < 3; j++) s[j] += (samples[k][j] - m[j]) * (samples[k][j] - m[j]);
    for (j = 0; j < 3; j++) s[j] = Math.sqrt(s[j] / n) + 1e-3;
    return { mean: m, std: s, n: n };
  }

  /** Lab samples in discs around the SKIN landmarks of a picture (pts in pixels of `img`) */
  function sampleSkin(img, pts, radius, region) {
    return sampleDiscs(img, SKIN.map(function (li) { return [pts[li * 2], pts[li * 2 + 1]]; }), radius, region);
  }
  /** Lab samples in discs (centres in pixels of `img`) inside region [x, y, w, h] */
  function sampleDiscs(img, centres, radius, region) {
    var x0 = region[0], y0 = region[1], w = region[2], h = region[3];
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, out = [], st = Math.max(1, Math.round(radius / 4));
    centres.forEach(function (ce) {
      var cx = ce[0] - x0, cy = ce[1] - y0;
      for (var dy = -radius; dy <= radius; dy += st) for (var dx = -radius; dx <= radius; dx += st) {
        if (dx * dx + dy * dy > radius * radius) continue;
        var x = Math.round(cx + dx), y = Math.round(cy + dy);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        var o = (y * w + x) * 4;
        if (d[o + 3] < 250) continue;
        out.push(rgbLab(d[o], d[o + 1], d[o + 2]));
      }
    });
    return stats(out);
  }

  /** The baked skin's own colour around every landmark (trimmed mean of a small disc, Lab), the features (eyes, brows,
   *  lips, nose: painted, not skin) filled in from the skin around them. Interpolated over the face's triangles it is
   *  the broad colour of the face, continuous with the body at the outline. */
  function baseField(img, TP, radius, region) {
    var x0 = region[0], y0 = region[1], w = region[2], h = region[3];
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, B = new Float32Array(478 * 3), known = new Uint8Array(478), i, j;
    var st = Math.max(1, Math.round(radius / 5)), sum = [0, 0, 0], ns = 0;
    for (i = 0; i < 478; i++) {
      if (isFeature[i]) continue;
      var cx = TP[i * 2] - x0, cy = TP[i * 2 + 1] - y0, smp = [];
      for (var dy = -radius; dy <= radius; dy += st) for (var dx = -radius; dx <= radius; dx += st) {
        if (dx * dx + dy * dy > radius * radius) continue;
        var x = Math.round(cx + dx), y = Math.round(cy + dy);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        var o = (y * w + x) * 4;
        smp.push(rgbLab(d[o], d[o + 1], d[o + 2]));
      }
      var m = smp.length ? stats(smp) : null;
      if (!m) continue;
      for (j = 0; j < 3; j++) { B[i * 3 + j] = m.mean[j]; sum[j] += m.mean[j]; }
      known[i] = 1; ns++;
    }
    for (i = 0; i < 478; i++) if (!known[i]) for (j = 0; j < 3; j++) B[i * 3 + j] = sum[j] / Math.max(1, ns);
    for (var it = 0; it < 40; it++) {
      for (i = 0; i < 478; i++) {
        if (known[i] || !NB[i].length) continue;
        var acc = [0, 0, 0];
        NB[i].forEach(function (q) { acc[0] += B[q * 3]; acc[1] += B[q * 3 + 1]; acc[2] += B[q * 3 + 2]; });
        for (j = 0; j < 3; j++) B[i * 3 + j] = acc[j] / NB[i].length;
      }
    }
    return B;
  }

  function bbox(pts, idx) {
    var b = [1e9, 1e9, -1e9, -1e9];
    idx.forEach(function (i) { b[0] = Math.min(b[0], pts[i * 2]); b[1] = Math.min(b[1], pts[i * 2 + 1]); b[2] = Math.max(b[2], pts[i * 2]); b[3] = Math.max(b[3], pts[i * 2 + 1]); });
    return b;
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /** per-landmark opacity of his face: 0 on the oval, rising over two rings inside it (slower under the hairline), 1
   *  inside; his brows always whole (they cover the brows painted into the skin) */
  var ALPHA = null, RING = null, NB = null;
  function alphas(tri) {
    if (ALPHA) return ALPHA;
    var a = new Float32Array(478).fill(1), d = new Int8Array(478).fill(9), top = new Uint8Array(478), nb = [], i, k, q;
    for (i = 0; i < 478; i++) nb.push([]);
    for (var t = 0; t < tri.length; t += 3) for (k = 0; k < 3; k++) for (q = 0; q < 3; q++) if (k !== q) nb[tri[t + k]].push(tri[t + q]);
    var front = OVAL.slice();
    OVAL.forEach(function (p) { d[p] = 0; top[p] = isTop[p] ? 1 : 0; });
    for (var ring = 1; ring <= 4; ring++) {
      var next = [];
      front.forEach(function (p) {
        nb[p].forEach(function (r) {
          if (d[r] < ring) return;
          if (d[r] > ring) { d[r] = ring; next.push(r); }
          if (top[p]) top[r] = 1;
        });
      });
      front = next;
    }
    for (i = 0; i < 478; i++) {
      if (d[i] === 0) a[i] = 0;
      else if (isBrow[i]) a[i] = 1;
      else if (d[i] === 1) a[i] = top[i] ? 0.25 : 0.42;
      else if (d[i] === 2) a[i] = top[i] ? 0.62 : 0.8;
      else if (isEye[i]) a[i] = 0.7;
      else if (isLip[i]) a[i] = 0.75;
    }
    ALPHA = a; RING = d; NB = nb;
    return a;
  }

  /** how much of the face around each landmark the photo really shows: each triangle's area in the photo against its
   *  area on our head seen front-on, over the median of the face. Where he has turned away the far cheek is squeezed
   *  into a few pixels; stretched back over our cheek it smears, so it fades out there. 1 = as seen front-on.
   *  Only the outer rings of the face (up to 4 steps in from its outline) take part: the eyes and the mouth change
   *  shape with every expression, and our closed mouth has no area to compare with. */
  function seen(P, ref, tri) {
    var n = tri.length / 3, r = new Float32Array(n), i;
    function area(X, a, b, c) { return ((X[b * 2] - X[a * 2]) * (X[c * 2 + 1] - X[a * 2 + 1]) - (X[c * 2] - X[a * 2]) * (X[b * 2 + 1] - X[a * 2 + 1])) / 2; }
    for (i = 0; i < n; i++) {
      var a = tri[i * 3], b = tri[i * 3 + 1], c = tri[i * 3 + 2];
      var ar = Math.abs(area(ref, a, b, c));
      // the photo's y runs down and our head's up: a triangle the photo shows folded over (sign flipped) counts as 0
      var ap = -area(P, a, b, c) * Math.sign(area(ref, a, b, c));
      r[i] = ar > 1e-12 ? Math.max(0, ap) / ar : -1; // -1: no area on our head, left out
    }
    var sorted = Array.prototype.filter.call(r, function (x) { return x >= 0; }).sort(function (x, y) { return x - y; });
    var med = sorted[Math.floor(sorted.length / 2)] || 1;
    var sum = new Float32Array(478), cnt = new Float32Array(478);
    for (i = 0; i < n; i++) if (r[i] >= 0) for (var k = 0; k < 3; k++) { var v = tri[i * 3 + k]; sum[v] += Math.min(1.2, r[i] / med); cnt[v]++; }
    var out = new Float32Array(478);
    for (i = 0; i < 478; i++) out[i] = cnt[i] && RING[i] <= 4 ? sum[i] / cnt[i] : 1;
    return out;
  }
  /** Points across the edge of the face, in UV: for each landmark of the outline (not under the hairline), the nearest
   *  landmark 3 steps in (where his face is whole). inside = past that one, outside = as far out past the outline.
   *  The body's tone is measured outside; the edge check (player_core edgeCheck) compares inside with outside. */
  var EDGE_NAMES = { 127: 'temple R', 234: 'cheek R', 132: 'lower cheek R', 172: 'jaw R', 148: 'chin', 397: 'jaw L', 361: 'lower cheek L', 454: 'cheek L', 356: 'temple L' };
  function edgePairs(UV, tri, all) {
    alphas(tri);
    var out = [];
    OVAL.forEach(function (o) {
      if (isTop[o] || (!all && !EDGE_NAMES[o])) return;
      var best = -1, bd = 1e9;
      for (var i = 0; i < 478; i++) {
        if (RING[i] !== 3) continue;
        var d = Math.hypot(UV[i * 2] - UV[o * 2], UV[i * 2 + 1] - UV[o * 2 + 1]);
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) return;
      var dx = UV[best * 2] - UV[o * 2], dy = UV[best * 2 + 1] - UV[o * 2 + 1];
      out.push({ id: o, name: EDGE_NAMES[o] || String(o), r: bd * 0.38,
        inside: [UV[o * 2] + dx * 1.3, UV[o * 2 + 1] + dy * 1.3], outside: [UV[o * 2] - dx * 0.8, UV[o * 2 + 1] - dy * 0.8] });
    });
    return out;
  }

  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var VERT_FULL = 'uniform vec4 uRect;\nvarying vec2 vUv;\nvoid main() { vUv = uRect.xy + ( position.xy * 0.5 + 0.5 ) * uRect.zw; gl_Position = vec4( position.xy, 0.0, 1.0 ); }\n';
  // (uEnc: Lab itself in 8 bits, for the cloning's CPU solve: L / 100, a / 128 + 0.5, b / 128 + 0.5)
  var FRAG_SKIN =
    'uniform sampler2D uSkin; uniform float uLScale; uniform vec2 uAB; uniform float uEnc;\nvarying vec2 vUv;\n' + GLSL_LAB +
    'void main() {\n' +
    '  vec3 lab = rgb2lab( texture2D( uSkin, vUv ).rgb );\n' +
    '  lab.x *= uLScale; lab.yz += uAB;\n' +
    '  gl_FragColor = uEnc > 0.5 ? vec4( lab.x / 100.0, lab.yz / 128.0 + 0.5, 1.0 ) : vec4( lab2rgb( lab ), 1.0 );\n' +
    '}\n';
  var VERT_FACE =
    'attribute vec2 aPhoto; attribute float aAlpha; attribute float aSkin; attribute vec3 aBase;\n' +
    'varying vec2 vPhoto; varying float vAlpha; varying float vSkin; varying vec3 vBase;\n' +
    'void main() { vPhoto = aPhoto; vAlpha = aAlpha; vSkin = aSkin; vBase = aBase; gl_Position = vec4( position.xy * 2.0 - 1.0, 0.0, 1.0 ); }\n';
  var FRAG_FACE =
    'uniform sampler2D uPhoto; uniform sampler2D uLow; uniform vec2 uLowTexel;\n' +
    'uniform vec3 uMeanF; uniform vec3 uScale; uniform float uKeepLow; uniform vec3 uDetail; uniform vec3 uDetailSkin;\n' +
    'varying vec2 vPhoto; varying float vAlpha; varying float vSkin; varying vec3 vBase;\n' + GLSL_LAB +
    'void main() {\n' +
    '  vec3 c = texture2D( uPhoto, vPhoto ).rgb;\n' +
    '  vec2 o = uLowTexel * 0.75;\n' +
    '  vec3 lo = 0.25 * ( texture2D( uLow, vPhoto + vec2( o.x, o.y ) ).rgb + texture2D( uLow, vPhoto + vec2( -o.x, o.y ) ).rgb\n' +
    '                   + texture2D( uLow, vPhoto + vec2( o.x, -o.y ) ).rgb + texture2D( uLow, vPhoto - o ).rgb );\n' +
    '  vec3 lab = rgb2lab( c ), labLo = rgb2lab( lo );\n' +
    '  vec3 x = mix( uMeanF, labLo, uKeepLow * ( 1.0 - 0.6 * vSkin ) ) + ( lab - labLo ) * mix( uDetail, uDetailSkin, vSkin );\n' +
    '  vec3 y = ( x - uMeanF ) * uScale + vBase;\n' +
    '  float a = smoothstep( 0.0, 1.0, vAlpha );\n' +
    '  gl_FragColor = vec4( lab2rgb( y ), a );\n' +
    '}\n';

  // gradient-domain (Poisson) cloning: his photo as it is (its own colour: cheeks, lips, under the eyes, a beard's
  // shadow), less part of its broad light, plus a smooth correction field that brings it to the body's skin where his
  // face meets it (the field: zero curvature inside the face, pinned at its edge; solved on the CPU at CLONE_N)
  var VERT_CLONE =
    'uniform vec4 uRect;\n' +
    'attribute vec2 aPhoto; attribute float aAlpha; attribute float aSkin; attribute vec3 aMouth; attribute float aShade;\n' +
    'varying vec2 vPhoto; varying float vAlpha; varying float vSkin; varying vec2 vUv; varying vec3 vMouth; varying float vShade;\n' +
    'void main() { vPhoto = aPhoto; vAlpha = aAlpha; vSkin = aSkin; vMouth = aMouth; vShade = aShade; vUv = position.xy; gl_Position = vec4( ( position.xy - uRect.xy ) / uRect.zw * 2.0 - 1.0, 0.0, 1.0 ); }\n';
  // vMouth: x how much of the mouth this is (the lips and about 6 mm around), y the lips themselves, z the smile folds
  var FRAG_CLONE =
    'uniform sampler2D uPhoto; uniform sampler2D uLow; uniform vec2 uLowTexel;\n' +
    'uniform vec3 uMeanF; uniform vec3 uKLow; uniform vec3 uDetail; uniform vec3 uDetailSkin;\n' +
    'uniform sampler2D uCorr; uniform vec4 uCorrRect; uniform vec3 uCorrScale; uniform float uMode;\n' +
    'uniform vec4 uDomeXf; uniform vec3 uDomeA; uniform vec3 uDomeB; uniform float uDomeS; uniform float uDomeMax;\n' +
    'uniform sampler2D uSkin; uniform vec3 uTone; uniform float uMouthK; uniform vec3 uRing; uniform vec3 uTint; uniform float uFoldK;\n' +
    'varying vec2 vPhoto; varying float vAlpha; varying float vSkin; varying vec2 vUv; varying vec3 vMouth; varying float vShade;\n' + GLSL_LAB +
    'void main() {\n' +
    '  if ( uMode > 2.5 ) { gl_FragColor = vec4( vMouth, 1.0 ); return; }\n' +
    '  if ( uMode > 1.5 ) { gl_FragColor = vec4( vAlpha, 1.0, 0.0, 1.0 ); return; }\n' +
    '  vec3 c = texture2D( uPhoto, vPhoto ).rgb;\n' +
    '  vec2 o = uLowTexel * 0.75;\n' +
    '  vec3 lo = 0.25 * ( texture2D( uLow, vPhoto + vec2( o.x, o.y ) ).rgb + texture2D( uLow, vPhoto + vec2( -o.x, o.y ) ).rgb\n' +
    '                   + texture2D( uLow, vPhoto + vec2( o.x, -o.y ) ).rgb + texture2D( uLow, vPhoto - o ).rgb );\n' +
    '  vec3 lab = rgb2lab( c ), labLo = rgb2lab( lo );\n' +
    // the photo's broad light: lightness fitted over his skin, a smooth dome across the face (about a face wide) plus
    // the falloff toward his outline where the face turns from the camera (vShade), taken out; colour kept
    '  vec2 q = ( vPhoto - uDomeXf.xy ) * uDomeXf.zw;\n' +
    '  float dome = clamp( uDomeA.x * q.x + uDomeA.y * q.y + uDomeA.z * q.x * q.x + uDomeB.x * q.x * q.y + uDomeB.y * q.y * q.y + uDomeS * vShade + uDomeB.z, -uDomeMax, uDomeMax );\n' +
    '  lab.x -= dome; labLo.x -= dome;\n' +
    // a smile's folds: less of the photo's lines and of its shadow there, as much less as he smiles
    '  float fold = vMouth.z * uFoldK;\n' +
    '  vec3 lowDev = ( 1.0 - uKLow ) * ( labLo - uMeanF ); lowDev.x *= 1.0 - 0.8 * fold;\n' +
    '  vec3 y = uMeanF + lowDev + ( lab - labLo ) * mix( uDetail, uDetailSkin, vSkin ) * ( 1.0 - fold );\n' +
    // a smiling or open mouth in the photo: our own closed lips (the skin texture in his tone), in his lip colour
    '  if ( uMouthK > 0.0 ) {\n' +
    '    vec3 ours = rgb2lab( texture2D( uSkin, vUv ).rgb ); ours.x *= uTone.x; ours.yz += uTone.yz;\n' +
    '    y = mix( y, ours + uRing + vMouth.y * uTint, clamp( vMouth.x * uMouthK, 0.0, 1.0 ) );\n' +
    '  }\n' +
    '  if ( uMode > 0.5 ) {\n' +
    '    y += ( texture2D( uCorr, ( vUv - uCorrRect.xy ) / uCorrRect.zw ).rgb - 0.5 ) * uCorrScale;\n' +
    '    gl_FragColor = vec4( lab2rgb( y ), smoothstep( 0.0, 1.0, vAlpha ) );\n' +
    '  } else gl_FragColor = vec4( y.x / 100.0, y.yz / 128.0 + 0.5, 1.0 );\n' +
    '}\n';
  var CLONE_N = 512, CORR_SCALE = [80, 64, 64];

  /** SOR Gauss-Seidel sweeps over the domain pixels (LI, their in-domain neighbours NB4, -1: none), three channels */
  function sweep(LI, NB4, cc, kapL, bL, it) {
    var w = 1.85, n = LI.length;
    for (var r = 0; r < it; r++) {
      for (var li = 0; li < n; li++) {
        var pq = LI[li], nb = 0, s0 = 0, s1 = 0, s2 = 0, e4 = li * 4;
        for (var e = 0; e < 4; e++) {
          var qn = NB4[e4 + e];
          if (qn < 0) continue;
          qn *= 3; s0 += cc[qn]; s1 += cc[qn + 1]; s2 += cc[qn + 2]; nb++;
        }
        var kp = kapL[pq], den = nb + kp, q3 = pq * 3;
        if (den < 1e-6) { cc[q3] = bL[q3]; cc[q3 + 1] = bL[q3 + 1]; cc[q3 + 2] = bL[q3 + 2]; continue; }
        cc[q3] += w * ((s0 + kp * bL[q3]) / den - cc[q3]);
        cc[q3 + 1] += w * ((s1 + kp * bL[q3 + 1]) / den - cc[q3 + 1]);
        cc[q3 + 2] += w * ((s2 + kp * bL[q3 + 2]) / den - cc[q3 + 2]);
      }
    }
  }

  /* ---- his mouth, his smile, the photo's broad light --------------------------------------------------------- */
  // the outer lip contour, in order round the mouth; and outer/inner pairs across the lips (his lip colour is read half
  // way between them: on the lip, not on his teeth)
  var LIP_RING = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
  var LIP_PAIRS = [[146, 95], [91, 88], [181, 178], [84, 87], [17, 14], [314, 317], [405, 402], [321, 318], [375, 324],
    [185, 191], [40, 80], [39, 81], [37, 82], [0, 13], [267, 312], [269, 311], [270, 310], [409, 415]];
  // the smile folds: from the wing of the nose to past the corner of the mouth, each side
  var FOLDS = [[129, 61], [358, 291]];
  var MOUTH_W = null;
  /** per landmark, from the calibration's 3D rest positions (metres): [mouth, lip, fold] weights. mouth: 1 on the lips
   *  and up to 4 mm from them, 0 from 10 mm; lip: 1 inside the outer lip contour (seen front-on); fold: 1 within 5 mm
   *  of a fold line, 0 from 13 mm (not on the lips or the nose). Null without positions. */
  function mouthWeights(CAL) {
    if (MOUTH_W) return MOUTH_W;
    var p = CAL && CAL.p;
    if (!p) return null;
    var W = new Float32Array(478 * 3), i, j;
    var X = function (k) { return p[3 * k]; }, Y = function (k) { return p[3 * k + 1]; }, Z = function (k) { return p[3 * k + 2]; };
    function inside(k) {
      var x = X(k), y = Y(k), c = false;
      for (var a = 0, b = LIP_RING.length - 1; a < LIP_RING.length; b = a++) {
        var xa = X(LIP_RING[a]), ya = Y(LIP_RING[a]), xb = X(LIP_RING[b]), yb = Y(LIP_RING[b]);
        if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) c = !c;
      }
      return c;
    }
    var lip = new Uint8Array(478);
    var ring = setOf(LIP_RING.concat(INNER_LIPS));
    for (i = 0; i < 478; i++) lip[i] = ring[i] || inside(i) ? 1 : 0;
    for (i = 0; i < 478; i++) {
      var d = 1e9;
      if (lip[i]) d = 0;
      else for (j = 0; j < 478; j++) if (lip[j]) d = Math.min(d, Math.hypot(X(i) - X(j), Y(i) - Y(j), Z(i) - Z(j)));
      W[i * 3] = 1 - smooth(0.004, 0.01, d);
      W[i * 3 + 1] = lip[i];
      var fd = 1e9;
      FOLDS.forEach(function (f) {
        var a = f[0], b = f[1];
        // the line runs on past the corner by a third of its length
        var bx = X(b) + (X(b) - X(a)) * 0.33, by = Y(b) + (Y(b) - Y(a)) * 0.33, bz = Z(b) + (Z(b) - Z(a)) * 0.33;
        var vx = bx - X(a), vy = by - Y(a), vz = bz - Z(a), wx = X(i) - X(a), wy = Y(i) - Y(a), wz = Z(i) - Z(a);
        var t = clamp((vx * wx + vy * wy + vz * wz) / (vx * vx + vy * vy + vz * vz), 0, 1);
        fd = Math.min(fd, Math.hypot(wx - t * vx, wy - t * vy, wz - t * vz));
      });
      W[i * 3 + 2] = lip[i] || isNose[i] ? 0 : 1 - smooth(0.005, 0.013, fd);
    }
    MOUTH_W = W;
    return W;
  }
  /** how much his photo smiles or opens the mouth (Face Landmarker blendshapes): 0 neutral (his mouth is used), 1 a
   *  clear smile (our closed lips instead) */
  function smileOf(blend) {
    if (!blend) return 0;
    var g = function (k) { return +blend[k] || 0; };
    var m = Math.max(g('mouthSmileLeft'), g('mouthSmileRight'), g('mouthStretchLeft'), g('mouthStretchRight'), 1.5 * g('jawOpen'));
    return smooth(0.3, 0.6, m);
  }
  /** his lip colour (Lab) in the photo: half way across each lip, his teeth (light, grey) and the mouth's inside (dark)
   *  left out; the median */
  function lipColour(img, P, faceW, his) {
    var r = Math.max(1, Math.round(faceW * 0.012)), b = bbox(P, LIP_RING), x0 = Math.max(0, Math.floor(b[0] - 4 * r)), y0 = Math.max(0, Math.floor(b[1] - 4 * r));
    var w = Math.min(img.width - x0, Math.ceil(b[2] - b[0] + 8 * r)), h = Math.min(img.height - y0, Math.ceil(b[3] - b[1] + 8 * r));
    if (w < 2 || h < 2) return null;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, smp = [[], [], []];
    LIP_PAIRS.forEach(function (pr) {
      var cx = (P[pr[0] * 2] + P[pr[1] * 2]) / 2 - x0, cy = (P[pr[0] * 2 + 1] + P[pr[1] * 2 + 1]) / 2 - y0;
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        var x = Math.round(cx + dx), y = Math.round(cy + dy);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        var o = (y * w + x) * 4;
        if (d[o + 3] < 250) continue;
        var L = rgbLab(d[o], d[o + 1], d[o + 2]), C = Math.hypot(L[1], L[2]);
        if (L[0] > his.mean[0] + 8 && C < Math.hypot(his.mean[1], his.mean[2]) * 0.8) continue; // teeth
        if (L[0] < his.mean[0] - 35) continue; // the mouth's inside
        smp[0].push(L[0]); smp[1].push(L[1]); smp[2].push(L[2]);
      }
    });
    if (smp[0].length < 6) return null;
    return smp.map(function (a) { a.sort(function (x, y) { return x - y; }); return a[a.length >> 1]; });
  }
  /** the photo's broad light: lightness over his skin (inside the outline, no eyes, brows, nose, lips, no mouth or
   *  smile folds), fitted with a quadratic in x, y across the face (a dome about a face wide: centre-lit, side-lit),
   *  its mean taken off. Returns the shader's uniforms, or null. */
  /** per landmark, how far the photo's face turns from the camera there: 1 - |n.z| of the normal of the photo's own 3D
   *  landmark mesh (x, y in pixels, z on the x scale); null without depths */
  function shadeOf(P, z, W, tri) {
    if (!z || z.length < 468) return null;
    var nrm = new Float32Array(478 * 3), i, t;
    for (t = 0; t < tri.length; t += 3) {
      var a = tri[t], b = tri[t + 1], c = tri[t + 2];
      var ax = P[a * 2], ay = P[a * 2 + 1], az = z[a] * W, bx = P[b * 2] - ax, by = P[b * 2 + 1] - ay, bz = z[b] * W - az, cx = P[c * 2] - ax, cy = P[c * 2 + 1] - ay, cz = z[c] * W - az;
      var nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
      [a, b, c].forEach(function (k) { nrm[k * 3] += nx; nrm[k * 3 + 1] += ny; nrm[k * 3 + 2] += nz; });
    }
    var out = new Float32Array(478);
    for (i = 0; i < 478; i++) { var l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]); out[i] = l > 0 ? 1 - Math.abs(nrm[i * 3 + 2]) / l : 0; }
    return out;
  }
  function domeFit(img, P, faceW, fb, A, F, MW, SH) {
    var cx = (fb[0] + fb[2]) / 2, cy = (fb[1] + fb[3]) / 2, r = Math.max(1, Math.round(faceW * 0.02));
    var pad = 2 * r, x0 = Math.max(0, Math.floor(fb[0] - pad)), y0 = Math.max(0, Math.floor(fb[1] - pad));
    var w = Math.min(img.width - x0, Math.ceil(fb[2] - fb[0] + 2 * pad)), h = Math.min(img.height - y0, Math.ceil(fb[3] - fb[1] + 2 * pad));
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, rows = [], i;
    for (i = 0; i < 478; i++) {
      if (RING[i] < 1 || isFeature[i] || isNose[i]) continue;
      if (MW && (MW[i * 3] > 0.05 || MW[i * 3 + 2] > 0.3)) continue;
      var wt = A[i] * (F ? smooth(0.35, 0.75, F[i]) : 1);
      if (wt < 0.3) continue;
      var Ls = [], px = P[i * 2] - x0, py = P[i * 2 + 1] - y0;
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        var x = Math.round(px + dx), y = Math.round(py + dy);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        var o = (y * w + x) * 4;
        if (d[o + 3] < 250) continue;
        Ls.push(rgbLab(d[o], d[o + 1], d[o + 2])[0]);
      }
      if (Ls.length < 3) continue;
      Ls.sort(function (a, b) { return a - b; });
      var X = (P[i * 2] - cx) / faceW, Y = (P[i * 2 + 1] - cy) / faceW;
      rows.push([1, X, Y, X * X, X * Y, Y * Y, SH ? SH[i] : 0, Ls[Ls.length >> 1], wt]);
    }
    if (rows.length < 20) return null;
    // weighted least squares (a little ridge on the curvatures: a few samples must not bend it wildly; no shading term
    // without the photo's depths)
    var NB_ = 7, M = [], v = [], j, k;
    for (j = 0; j < NB_; j++) { M.push([0, 0, 0, 0, 0, 0, 0]); v.push(0); }
    rows.forEach(function (rw) { for (j = 0; j < NB_; j++) { v[j] += rw[8] * rw[j] * rw[7]; for (k = 0; k < NB_; k++) M[j][k] += rw[8] * rw[j] * rw[k]; } });
    var sw = rows.reduce(function (a, rw) { return a + rw[8]; }, 0);
    for (j = 3; j < 6; j++) M[j][j] += sw * 0.002;
    M[6][6] += sw * (SH ? 0.001 : 1);
    for (j = 0; j < NB_; j++) {
      var piv = j;
      for (k = j + 1; k < NB_; k++) if (Math.abs(M[k][j]) > Math.abs(M[piv][j])) piv = k;
      var tm = M[j]; M[j] = M[piv]; M[piv] = tm; var tv = v[j]; v[j] = v[piv]; v[piv] = tv;
      for (k = j + 1; k < NB_; k++) { var f = M[k][j] / M[j][j]; for (var l = j; l < NB_; l++) M[k][l] -= f * M[j][l]; v[k] -= f * v[j]; }
    }
    var cf = [0, 0, 0, 0, 0, 0, 0];
    for (j = NB_ - 1; j >= 0; j--) { var acc = v[j]; for (k = j + 1; k < NB_; k++) acc -= M[j][k] * cf[k]; cf[j] = acc / M[j][j]; }
    // a face never gets lighter where it turns away
    if (cf[6] > 0) cf[6] = 0;
    // its mean over the samples taken off: only the variation across his face goes
    var mean = 0, span = 0, at = function (rw) { return cf[1] * rw[1] + cf[2] * rw[2] + cf[3] * rw[3] + cf[4] * rw[4] + cf[5] * rw[5] + cf[6] * rw[6]; };
    rows.forEach(function (rw) { mean += rw[8] * at(rw); });
    mean /= sw;
    rows.forEach(function (rw) { span = Math.max(span, Math.abs(at(rw) - mean)); });
    return { xf: [cx / img.width, cy / img.height, img.width / faceW, img.height / faceW], a: [cf[1], cf[2], cf[3]], b: [cf[4], cf[5], -mean], s: cf[6], n: rows.length, span: span };
  }

  /** read a render target (RGBA8) into bytes */
  function readRT(renderer, rt) {
    var px = new Uint8Array(rt.width * rt.height * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, px);
    return px;
  }

  /** The correction field c (Lab, per grid pixel): smooth inside his face, c = skin - photo where the face meets the
   *  body. Each pixel is pinned toward (skin - photo) as hard as his face is faded there (kap = K (1 - alpha)^3: the
   *  outline, a part the photo shows squeezed), free elsewhere; outside the painted face nothing (Neumann). The pinned
   *  differences are clamped about their median (hair over the forehead, a dark ear in the photo do not bleed in).
   *  Solved coarse to fine (64, 128, 256, 512), SOR Gauss-Seidel. */
  function solveField(S, Tg, M, N, lev) {
    var n = N * N, i, k, tA = Date.now();
    var dom = new Uint8Array(n), kap = new Float32Array(n), b = new Float32Array(n * 3);
    var diffs = [[], [], []];
    for (i = 0; i < n; i++) {
      if (M[i * 4 + 1] < 128) continue;
      dom[i] = 1;
      // S and T come as Lab in 8 bits (L / 100, a / 128 + 0.5, b / 128 + 0.5)
      var a = M[i * 4] / 255, q = i * 4, ka = 1 - a;
      kap[i] = 4 * ka * ka * ka;
      b[i * 3] = ((Tg[q] - S[q]) / 255) * 100; b[i * 3 + 1] = ((Tg[q + 1] - S[q + 1]) / 255) * 128; b[i * 3 + 2] = ((Tg[q + 2] - S[q + 2]) / 255) * 128;
      if (kap[i] > 1 && (i & 3) === 0) for (k = 0; k < 3; k++) diffs[k].push(b[i * 3 + k]);
    }
    // robust boundary: clamp to median +- 2.5 MAD (at least +- 6, at most 18 L, 10 a b)
    var med = [0, 0, 0], lim = [20, 12, 12];
    for (k = 0; k < 3; k++) {
      var d = diffs[k].sort(function (x, y) { return x - y; });
      if (!d.length) continue;
      med[k] = d[Math.floor(d.length / 2)];
      var dev = d.map(function (x) { return Math.abs(x - med[k]); }).sort(function (x, y) { return x - y; });
      lim[k] = Math.min(k ? 10 : 18, Math.max(6, 2.5 * 1.4826 * dev[Math.floor(dev.length / 2)]));
    }
    for (i = 0; i < n; i++) if (dom[i]) for (k = 0; k < 3; k++) b[i * 3 + k] = Math.max(med[k] - lim[k], Math.min(med[k] + lim[k], b[i * 3 + k]));
    // the pyramid
    var tB = Date.now(), levels = [{ N: N, dom: dom, kap: kap, b: b }];
    while (levels[levels.length - 1].N > 32) {
      var f = levels[levels.length - 1], M2 = f.N / 2, d2 = new Uint8Array(M2 * M2), k2 = new Float32Array(M2 * M2), b2 = new Float32Array(M2 * M2 * 3);
      for (var y = 0; y < M2; y++) for (var x = 0; x < M2; x++) {
        var o = y * M2 + x, cnt = 0, kw = 0, acc = [0, 0, 0], acw = [0, 0, 0];
        for (var dy = 0; dy < 2; dy++) for (var dx = 0; dx < 2; dx++) {
          var q = (2 * y + dy) * f.N + 2 * x + dx;
          if (!f.dom[q]) continue;
          cnt++; kw += f.kap[q];
          for (k = 0; k < 3; k++) { acc[k] += f.b[q * 3 + k] * (f.kap[q] + 1e-3); acw[k] += f.kap[q] + 1e-3; }
        }
        if (!cnt) continue;
        d2[o] = 1; k2[o] = kw / cnt;
        for (k = 0; k < 3; k++) b2[o * 3 + k] = acc[k] / acw[k];
      }
      levels.push({ N: M2, dom: d2, kap: k2, b: b2 });
    }
    var tC = Date.now(), c = null, iters = { 32: 300, 64: 160, 128: 50, 256: 16, 512: 6 };
    for (var L = levels.length - 1; L >= 0; L--) {
      var lv = levels[L], NN = lv.N, cc = new Float32Array(NN * NN * 3);
      if (!c) { var m0 = [0, 0, 0], w0 = 0; for (i = 0; i < NN * NN; i++) if (lv.dom[i]) { w0 += lv.kap[i]; for (k = 0; k < 3; k++) m0[k] += lv.kap[i] * lv.b[i * 3 + k]; } for (i = 0; i < NN * NN; i++) for (k = 0; k < 3; k++) cc[i * 3 + k] = w0 ? m0[k] / w0 : 0; }
      else {
        var PN = NN / 2;
        for (var yy = 0; yy < NN; yy++) for (var xx = 0; xx < NN; xx++) {
          var pi = (Math.min(PN - 1, yy >> 1) * PN + Math.min(PN - 1, xx >> 1)) * 3, ci = (yy * NN + xx) * 3;
          cc[ci] = c[pi]; cc[ci + 1] = c[pi + 1]; cc[ci + 2] = c[pi + 2];
        }
      }
      // each domain pixel's neighbours in the domain, once (the sweeps then run over a flat list)
      var ND = 0, dm = lv.dom;
      for (i = 0; i < NN * NN; i++) ND += dm[i];
      var LI = new Int32Array(ND), NB4 = new Int32Array(ND * 4), nl = 0;
      for (var yq = 0; yq < NN; yq++) for (var xq = 0; xq < NN; xq++) {
        var p = yq * NN + xq;
        if (!dm[p]) continue;
        LI[nl] = p;
        NB4[nl * 4] = xq > 0 && dm[p - 1] ? p - 1 : -1; NB4[nl * 4 + 1] = xq < NN - 1 && dm[p + 1] ? p + 1 : -1;
        NB4[nl * 4 + 2] = yq > 0 && dm[p - NN] ? p - NN : -1; NB4[nl * 4 + 3] = yq < NN - 1 && dm[p + NN] ? p + NN : -1;
        nl++;
      }
      sweep(LI, NB4, cc, lv.kap, lv.b, iters[NN] || 30);
      c = cc;
    }
    // the inside's lightness level: the pin holds the outline, but the photo's own light can leave the middle of his face
    // lighter (or darker) than the outline. Where the face is plain skin well inside, his lightness (photo + c) is
    // brought to our skin's there (median), a smooth step from the faded edge inwards; colour untouched
    var level = 0;
    if (lev && lev.idx.length > 20) {
      var vals = [];
      for (var li = 0; li < lev.idx.length; li++) { var qi = lev.idx[li]; if (dom[qi]) vals.push((S[qi * 4] / 255) * 100 + c[qi * 3] - (Tg[qi * 4] / 255) * 100); }
      if (vals.length > 20) {
        vals.sort(function (x, y) { return x - y; });
        level = clamp(vals[vals.length >> 1] * lev.k, -8, 8);
        // chamfer distance (3-4) from the faded edge
        var dist = new Float32Array(n), BIG = 1e9, xx2, yy2;
        for (i = 0; i < n; i++) dist[i] = dom[i] && M[i * 4] >= 250 ? BIG : 0;
        for (yy2 = 0; yy2 < N; yy2++) for (xx2 = 0; xx2 < N; xx2++) {
          i = yy2 * N + xx2; if (!dist[i]) continue;
          var dv = dist[i];
          if (xx2 > 0) dv = Math.min(dv, dist[i - 1] + 3);
          if (yy2 > 0) { dv = Math.min(dv, dist[i - N] + 3); if (xx2 > 0) dv = Math.min(dv, dist[i - N - 1] + 4); if (xx2 < N - 1) dv = Math.min(dv, dist[i - N + 1] + 4); }
          dist[i] = xx2 && yy2 && xx2 < N - 1 ? dv : 0;
        }
        for (yy2 = N - 1; yy2 >= 0; yy2--) for (xx2 = N - 1; xx2 >= 0; xx2--) {
          i = yy2 * N + xx2; if (!dist[i]) continue;
          var dw = dist[i];
          if (xx2 < N - 1) dw = Math.min(dw, dist[i + 1] + 3);
          if (yy2 < N - 1) { dw = Math.min(dw, dist[i + N] + 3); if (xx2 < N - 1) dw = Math.min(dw, dist[i + N + 1] + 4); if (xx2 > 0) dw = Math.min(dw, dist[i + N - 1] + 4); }
          dist[i] = dw;
        }
        var ramp = 3 * lev.ramp * N;
        for (i = 0; i < n; i++) if (dom[i] && dist[i] > 0) c[i * 3] -= level * smooth(0, ramp, dist[i]);
      }
    }
    // beyond the face, the nearest value (a few rings), so the texture's filtering at the edge reads no zeros
    var tSolve = Date.now(), known = new Uint8Array(dom), add = new Int32Array(n), addV = new Float32Array(n * 3);
    for (var g = 0; g < 4; g++) {
      var na = 0;
      for (var yi = 0; yi < N; yi++) for (var xi = 0; xi < N; xi++) {
        i = yi * N + xi;
        if (known[i]) continue;
        var cn = 0, a0 = 0, a1 = 0, a2 = 0, j;
        if (xi > 0 && known[(j = i - 1)]) { a0 += c[j * 3]; a1 += c[j * 3 + 1]; a2 += c[j * 3 + 2]; cn++; }
        if (xi < N - 1 && known[(j = i + 1)]) { a0 += c[j * 3]; a1 += c[j * 3 + 1]; a2 += c[j * 3 + 2]; cn++; }
        if (yi > 0 && known[(j = i - N)]) { a0 += c[j * 3]; a1 += c[j * 3 + 1]; a2 += c[j * 3 + 2]; cn++; }
        if (yi < N - 1 && known[(j = i + N)]) { a0 += c[j * 3]; a1 += c[j * 3 + 1]; a2 += c[j * 3 + 2]; cn++; }
        if (!cn) continue;
        add[na] = i; addV[na * 3] = a0 / cn; addV[na * 3 + 1] = a1 / cn; addV[na * 3 + 2] = a2 / cn; na++;
      }
      for (var ai = 0; ai < na; ai++) { var q0 = add[ai]; c[q0 * 3] = addV[ai * 3]; c[q0 * 3 + 1] = addV[ai * 3 + 1]; c[q0 * 3 + 2] = addV[ai * 3 + 2]; known[q0] = 1; }
    }
    var bytes = new Uint8Array(n * 4), mean = [0, 0, 0], cntd = 0;
    for (i = 0; i < n; i++) {
      for (k = 0; k < 3; k++) bytes[i * 4 + k] = Math.max(0, Math.min(255, Math.round((0.5 + c[i * 3 + k] / CORR_SCALE[k]) * 255)));
      bytes[i * 4 + 3] = 255;
      if (dom[i]) { cntd++; for (k = 0; k < 3; k++) mean[k] += c[i * 3 + k]; }
    }
    return { bytes: bytes, mean: mean.map(function (x) { return x / Math.max(1, cntd); }), med: med, lim: lim, n: cntd, level: level, ms: [tB - tA, tC - tB, tSolve - tC, Date.now() - tSolve] };
  }

  /** a heavily blurred copy of the photo (halving steps): the broad light on his face */
  function lowPass(photo, faceW) {
    var W = photo.width, H = photo.height, target = Math.max(4, Math.round(W / Math.max(8, faceW / 9)));
    var src = photo, w = W, h = H;
    while (w / 2 >= target) {
      var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w / 2)); c.height = Math.max(1, Math.round(h / 2));
      var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
      src = c; w = c.width; h = c.height;
    }
    return src;
  }

  // measures of the baked skin, the same for every compose of one skin map (a new tone repaints in a few frames)
  var BASE_OF = {}, EDGE_OF = {}, FIELD_OF = {};
  /** the render target that replaces the skin map: sRGB storage (8-bit without banding), mipmapped like the original */
  function target(skinMap, TW, TH) {
    var rt = new T.WebGLRenderTarget(TW, TH, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, colorSpace: T.SRGBColorSpace });
    rt.texture.anisotropy = skinMap.anisotropy;
    rt.texture.wrapS = skinMap.wrapS; rt.texture.wrapT = skinMap.wrapT;
    return rt;
  }
  /** the whole skin texture in a tone: lightness scaled, chroma shifted */
  function skinPass(skinMap, lScale, dA, dB, rect, enc) {
    var full = new T.BufferGeometry();
    full.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    var mat = new T.ShaderMaterial({
      uniforms: { uSkin: { value: skinMap }, uLScale: { value: lScale }, uAB: { value: new T.Vector2(dA, dB) }, uRect: { value: new T.Vector4().fromArray(rect || [0, 0, 1, 1]) }, uEnc: { value: enc ? 1 : 0 } },
      vertexShader: VERT_FULL, fragmentShader: FRAG_SKIN, depthTest: false, depthWrite: false,
    });
    var scene = new T.Scene(); scene.add(new T.Mesh(full, mat));
    return { scene: scene, dispose: function () { full.dispose(); mat.dispose(); } };
  }
  function draw(renderer, rt, scenes, cam) {
    var prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, prevTM = renderer.toneMapping;
    renderer.toneMapping = T.NoToneMapping;
    renderer.autoClear = false;
    renderer.setRenderTarget(rt);
    renderer.clear();
    scenes.forEach(function (sc) { renderer.render(sc, cam); });
    renderer.setRenderTarget(prevRT);
    renderer.autoClear = prevAuto;
    renderer.toneMapping = prevTM;
  }

  /** his face by gradient-domain cloning: the photo (less KLOW of its broad light) on a CLONE_N grid over the face's
   *  UV box, the body's skin in his tone on the same grid, the face's opacity; the correction field solved on the CPU
   *  (solveField), uploaded as a texture; the paint pass: photo + correction, faded at the outline as before */
  function cloneFace(renderer, skinMap, tone, ptex, ltex, low, his, P, pts01, F, opts, X) {
    var t0 = Date.now();
    var CAL = window.__FACE_CAL, UV = CAL.uv, tri = CAL.tri, A = alphas(tri), N = opts.cloneN || CLONE_N, i;
    var MW = mouthWeights(CAL);
    // how much he smiles in the photo: his mouth gives way to our closed lips, his smile folds soften
    var smile = MW && opts.mouth !== false ? smileOf(opts.blend) : 0;
    var foldK = (opts.foldK != null ? opts.foldK : 0.75) * (MW ? smile : 0);
    var SH = shadeOf(P, opts.z, X.img.width, tri);
    var dome = opts.dome === false ? null : domeFit(X.img, P, X.faceW, X.fb, A, F, MW, SH);
    var lipHis = smile > 0 ? lipColour(X.img, P, X.faceW, his) : null;
    var ub = bbox(UV, OVAL), mg = 0.012;
    var rect = [ub[0] - mg, ub[1] - mg, ub[2] - ub[0] + 2 * mg, ub[3] - ub[1] + 2 * mg];
    function geo(holes) {
      var pos = [], uvp = [], al = [], sk = [], mw = [], sh = [];
      for (var t = 0; t < tri.length; t += 3) {
        var a = tri[t], b = tri[t + 1], c = tri[t + 2];
        // (the mouth's opening is left to the 3D lips, unless our own lips take his mouth's place)
        if (!holes && ((isEye[a] && isEye[b] && isEye[c]) || (smile < 0.9 && isLip[a] && isLip[b] && isLip[c]))) continue;
        [a, b, c].forEach(function (k) {
          pos.push(UV[k * 2], UV[k * 2 + 1], 0);
          uvp.push(pts01[k * 2], pts01[k * 2 + 1]);
          al.push(A[k] * (F ? smooth(0.35, 0.75, F[k]) : 1));
          sk.push(isFeature[k] ? 0 : 1);
          if (MW) mw.push(MW[k * 3], MW[k * 3 + 1], MW[k * 3 + 2]); else mw.push(0, 0, 0);
          sh.push(SH ? SH[k] : 0);
        });
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('aPhoto', new T.Float32BufferAttribute(uvp, 2));
      g.setAttribute('aAlpha', new T.Float32BufferAttribute(al, 1));
      g.setAttribute('aSkin', new T.Float32BufferAttribute(sk, 1));
      g.setAttribute('aMouth', new T.Float32BufferAttribute(mw, 3));
      g.setAttribute('aShade', new T.Float32BufferAttribute(sh, 1));
      return g;
    }
    var kl = opts.kLow || [0.45, 0.15, 0.15];
    var U = {
      uPhoto: { value: ptex }, uLow: { value: ltex }, uLowTexel: { value: new T.Vector2(1 / low.width, 1 / low.height) },
      uMeanF: { value: new T.Vector3().fromArray(his.mean) }, uKLow: { value: new T.Vector3().fromArray(kl) },
      // his own lines and folds: lightness detail a little softer on plain skin (a smile's folds read deeper on a lit
      // 3D face than in the photo), colour detail whole
      uDetail: { value: new T.Vector3().fromArray(opts.cloneDetail || [0.9, 1, 1]) }, uDetailSkin: { value: new T.Vector3().fromArray(opts.cloneDetailSkin || [0.75, 1, 1]) },
      uCorr: { value: null }, uCorrRect: { value: new T.Vector4().fromArray(rect) }, uCorrScale: { value: new T.Vector3().fromArray(CORR_SCALE) },
      uRect: { value: new T.Vector4().fromArray(rect) }, uMode: { value: 0 },
      uDomeXf: { value: new T.Vector4().fromArray(dome ? dome.xf : [0, 0, 1, 1]) }, uDomeA: { value: new T.Vector3().fromArray(dome ? dome.a : [0, 0, 0]) },
      uDomeB: { value: new T.Vector3().fromArray(dome ? dome.b : [0, 0, 0]) }, uDomeS: { value: dome ? dome.s : 0 }, uDomeMax: { value: dome ? 25 : 0 },
      uSkin: { value: skinMap }, uTone: { value: new T.Vector3(tone.lScale, tone.dA, tone.dB) }, uMouthK: { value: 0 },
      uRing: { value: new T.Vector3() }, uTint: { value: new T.Vector3() }, uFoldK: { value: foldK },
    };
    if (dome && opts.domeK != null) { U.uDomeA.value.multiplyScalar(opts.domeK); U.uDomeB.value.multiplyScalar(opts.domeK); U.uDomeS.value *= opts.domeK; }
    if (dome && opts.shadeK != null) U.uDomeS.value *= opts.shadeK; // (tests: only the shading term, weaker or off)
    var gridMat = new T.ShaderMaterial({ uniforms: U, vertexShader: VERT_CLONE, fragmentShader: FRAG_CLONE, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.NoBlending });
    var all = geo(true), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var mk = function () { return new T.WebGLRenderTarget(N, N, { depthBuffer: false, colorSpace: T.NoColorSpace }); };
    var rS = mk(), rT = mk(), rM = mk();
    var cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    var sT = skinPass(skinMap, tone.lScale, tone.dA, tone.dB, rect, true);
    draw(renderer, rT, [sT.scene], cam);
    sT.dispose();
    var sc = new T.Scene(); sc.add(new T.Mesh(all, gridMat));
    U.uMode.value = 0; draw(renderer, rS, [sc], cam);
    U.uMode.value = 2; draw(renderer, rM, [sc], cam);
    var S = readRT(renderer, rS), Tg = readRT(renderer, rT), M = readRT(renderer, rM), mouth = null;
    if (smile > 0) {
      // our lips in his mouth's place: lifted to the level of his skin round the mouth (the band where the two mix),
      // the lips given his lip colour against his skin; then the photo drawn again with them
      var rW = mk();
      U.uMode.value = 3; draw(renderer, rW, [sc], cam);
      var MWg = readRT(renderer, rW);
      rW.dispose();
      var dec = function (B, q) { return [(B[q] / 255) * 100, (B[q + 1] / 255 - 0.5) * 128, (B[q + 2] / 255 - 0.5) * 128]; };
      var ring = [0, 0, 0], nr = 0, ol = [0, 0, 0], nl = 0;
      for (i = 0; i < N * N; i++) {
        var q4 = i * 4;
        if (M[q4 + 1] < 128 || M[q4] < 150) continue;
        var wm = MWg[q4] / 255;
        if (wm > 0.12 && wm < 0.55 && MWg[q4 + 2] < 60) { var sv = dec(S, q4), tv = dec(Tg, q4); for (var k = 0; k < 3; k++) ring[k] += sv[k] - tv[k]; nr++; }
        if (wm > 0.9 && MWg[q4 + 1] > 220) { var lv = dec(Tg, q4); for (k = 0; k < 3; k++) ol[k] += lv[k]; nl++; }
      }
      if (nr > 20) {
        for (k = 0; k < 3; k++) ring[k] /= nr;
        U.uRing.value.set(ring[0], ring[1], ring[2]);
        if (lipHis && nl > 20) {
          for (k = 0; k < 3; k++) ol[k] /= nl;
          // lip against skin, his (in the photo) less ours (in his tone)
          var lim = [14, 16, 12];
          var tint = [0, 1, 2].map(function (j) { return clamp((lipHis[j] - his.mean[j]) - (ol[j] - X.tgt[j]), -lim[j], lim[j]); });
          U.uTint.value.set(tint[0], tint[1], tint[2]);
        }
        U.uMouthK.value = smile;
        U.uMode.value = 0; draw(renderer, rS, [sc], cam);
        S = readRT(renderer, rS);
        mouth = { smile: Math.round(smile * 100) / 100, ring: ring.map(function (x) { return Math.round(x * 10) / 10; }), tint: U.uTint.value.toArray().map(function (x) { return Math.round(x * 10) / 10; }), lip: lipHis && lipHis.map(Math.round), n: [nr, nl] };
      }
    }
    renderer.setClearColor(cc, ca);
    [rS, rT, rM].forEach(function (r) { r.dispose(); });
    var t1 = Date.now();
    // the plain skin well inside his face (cheeks, forehead, chin): small discs round those landmarks, in the grid
    var lev = null;
    if (opts.level !== 0) {
      var fwu = Math.hypot(UV[234 * 2] - UV[454 * 2], UV[234 * 2 + 1] - UV[454 * 2 + 1]), rr = 0.035 * fwu, idx = [];
      SKIN.forEach(function (k) {
        if (RING[k] < 3) return;
        var gx = ((UV[k * 2] - rect[0]) / rect[2]) * N, gy = ((UV[k * 2 + 1] - rect[1]) / rect[3]) * N, rx = (rr / rect[2]) * N, ry = (rr / rect[3]) * N;
        for (var yy = Math.ceil(gy - ry); yy <= gy + ry; yy += 2) for (var xx = Math.ceil(gx - rx); xx <= gx + rx; xx += 2) {
          if (xx < 0 || yy < 0 || xx >= N || yy >= N || Math.pow((xx - gx) / rx, 2) + Math.pow((yy - gy) / ry, 2) > 1) continue;
          idx.push(yy * N + xx);
        }
      });
      lev = { idx: idx, k: opts.level != null ? opts.level : 1, ramp: opts.levelRamp || 0.08 };
    }
    var f = solveField(S, Tg, M, N, lev);
    var corr = new T.DataTexture(f.bytes, N, N, T.RGBAFormat, T.UnsignedByteType);
    corr.flipY = false; corr.magFilter = T.LinearFilter; corr.minFilter = T.LinearFilter; corr.generateMipmaps = false; corr.needsUpdate = true;
    var paintMat = gridMat.clone();
    paintMat.uniforms = U;
    U.uCorr.value = corr; U.uMode.value = 1; U.uRect.value = new T.Vector4(0, 0, 1, 1);
    paintMat.transparent = true;
    paintMat.blending = T.CustomBlending; paintMat.blendSrc = T.SrcAlphaFactor; paintMat.blendDst = T.OneMinusSrcAlphaFactor; paintMat.blendSrcAlpha = T.ZeroFactor; paintMat.blendDstAlpha = T.OneFactor;
    var paint = geo(false), r1 = function (x) { return Math.round(x * 10) / 10; };
    all.dispose();
    return {
      paint: paint, mat: paintMat,
      dispose: function () { paint.dispose(); paintMat.dispose(); gridMat.dispose(); corr.dispose(); },
      stats: { n: N, px: f.n, mean: f.mean.map(r1), edge: f.med.map(r1), clamp: f.lim.map(r1), gpuMs: t1 - t0, solveMs: Date.now() - t1, parts: f.ms,
        smile: Math.round(smile * 100) / 100, fold: Math.round(foldK * 100) / 100, level: r1(f.level), mouth: mouth, dome: dome ? { n: dome.n, span: r1(dome.span), shade: r1(dome.s) } : null },
    };
  }

  function compose(renderer, skinMap, photo, pts01, opts) {
    opts = opts || {};
    var CAL = window.__FACE_CAL;
    if (!CAL) throw new Error('no_face_calibration');
    if (photo && (!pts01 || pts01.length < 468 * 2)) throw new Error('face_points');
    var img = skinMap.image, TW = img.width, TH = img.height, i;
    var UV = CAL.uv, tri = CAL.tri, A = alphas(tri);
    // the baked skin at the face's skin landmarks (the same for every compose of one skin map)
    var TP = new Float32Array(UV.length);
    for (i = 0; i < UV.length; i += 2) { TP[i] = UV[i] * TW; TP[i + 1] = UV[i + 1] * TH; }
    var tb = bbox(TP, OVAL), texW = Math.hypot(TP[234 * 2] - TP[454 * 2], TP[234 * 2 + 1] - TP[454 * 2 + 1]);
    var treg = [Math.max(0, Math.floor(tb[0] - 8)), Math.max(0, Math.floor(tb[1] - 8))];
    treg.push(Math.min(TW, Math.ceil(tb[2] + 8)) - treg[0], Math.min(TH, Math.ceil(tb[3] + 8)) - treg[1]);
    var base = BASE_OF[skinMap.uuid] || (BASE_OF[skinMap.uuid] = sampleSkin(img, TP, Math.max(2, Math.round(texW * 0.035)), treg));
    if (!base) throw new Error('face_skin');
    // his tone (a skin swatch, HareefTone): the whole skin takes its lightness (a scale) and chroma (a shift), face and
    // body alike, measured face to face (the swatch's albedo against the baked skin's mean at the same landmarks)
    var tone = opts.tone, lScale = 1, dA = 0, dB = 0;
    if (tone) { lScale = clamp(tone[0] / Math.max(1, base.mean[0]), 0.5, 1.6); dA = clamp(tone[1] - base.mean[1], -14, 14); dB = clamp(tone[2] - base.mean[2], -16, 16); }
    var r3 = function (v) { return v.map(function (x) { return Math.round(x * 10) / 10; }); };
    var rt = target(skinMap, TW, TH), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    if (!photo) {
      // no photo: the skin alone, in the swatch's tone
      var only = skinPass(skinMap, lScale, dA, dB);
      draw(renderer, rt, [only.scene], cam);
      only.dispose();
      return { texture: rt.texture, target: rt, stats: { base: r3(base.mean), body: r3([lScale, dA, dB]), face: false } };
    }
    var PW = photo.width, PH = photo.height;
    var P = new Float32Array(pts01.length);
    for (i = 0; i < pts01.length; i += 2) { P[i] = pts01[i] * PW; P[i + 1] = pts01[i + 1] * PH; }
    var F = CAL.ref && opts.seen !== false ? seen(P, CAL.ref, tri) : null;
    // his skin, at the same landmarks of the photo: the mean the photo's detail is taken against
    var fb = bbox(P, OVAL), faceW = fb[2] - fb[0];
    var pad = faceW * 0.12;
    var reg = [Math.max(0, Math.floor(fb[0] - pad)), Math.max(0, Math.floor(fb[1] - pad))];
    reg.push(Math.min(PW, Math.ceil(fb[2] + pad)) - reg[0], Math.min(PH, Math.ceil(fb[3] + pad)) - reg[1]);
    var his = sampleSkin(photo, P, Math.max(2, Math.round(faceW * 0.035)), reg);
    // the body's own skin just outside the face (cheek by the ear, jaw, chin, temples), where the two meet
    var pairs = edgePairs(UV, tri, true);
    var ewide = [Math.max(0, treg[0] - 120), Math.max(0, treg[1] - 120)];
    ewide.push(Math.min(TW, treg[0] + treg[2] + 120) - ewide[0], Math.min(TH, treg[1] + treg[3] + 120) - ewide[1]);
    var edge = EDGE_OF[skinMap.uuid] || (EDGE_OF[skinMap.uuid] = sampleDiscs(img, pairs.map(function (q) { return [q.outside[0] * TW, q.outside[1] * TH]; }), Math.max(2, Math.round(pairs[0].r * TW)), ewide));
    if (!his || !edge) { rt.dispose(); throw new Error('face_skin'); }
    if (!tone) {
      // no swatch given (tests only): the first rule, from the photo itself: chroma mostly his (kC), lightness half way
      // (kL) after taking off what the photo's light adds (about 8 L)
      var kL = opts.kL != null ? opts.kL : 0.5, kC = opts.kC != null ? opts.kC : 0.8, lit = opts.lit != null ? opts.lit : 8;
      var dL = clamp(kL * (his.mean[0] - lit - base.mean[0]), -20, 20);
      dA = clamp(kC * (his.mean[1] - base.mean[1]), -12, 12); dB = clamp(kC * (his.mean[2] - base.mean[2]), -14, 14);
      lScale = (base.mean[0] + dL) / Math.max(1, base.mean[0]);
    }
    // one colour for face and body: under his features the face keeps the broad colour of our own skin, landmark by
    // landmark (redder by the ears, darker under the jaw), after the whole skin has taken his tone. At the outline it
    // is the body's colour exactly, so the face reads as the same skin as his neck and ears whatever the photo.
    var BF0 = FIELD_OF[skinMap.uuid] || (FIELD_OF[skinMap.uuid] = baseField(img, TP, Math.max(2, Math.round(texW * 0.022)), ewide));
    var BF = new Float32Array(BF0);
    for (i = 0; i < 478; i++) { BF[i * 3] *= lScale; BF[i * 3 + 1] += dA; BF[i * 3 + 2] += dB; }
    var tgt = [0, 0, 0];
    SKIN.forEach(function (k) { for (var j = 0; j < 3; j++) tgt[j] += BF[k * 3 + j] / SKIN.length; });
    // the spread: lightness pulled in toward ours (a photo's light and shadow), colour kept nearly whole (a greyed face)
    var scale = [clamp(base.std[0] / his.std[0], 0.55, 1.15), clamp(base.std[1] / his.std[1], 0.85, 1.15), clamp(base.std[2] / his.std[2], 0.85, 1.15)];
    // the photo's broad light kept: a little, less the harder it is (a strong side light leaves half his face in shadow)
    var keepLow = opts.keepLow != null ? opts.keepLow : 0.3 * clamp(8 / his.std[0], 0.4, 1);

    // 1. the whole skin in his tone
    var s1 = skinPass(skinMap, lScale, dA, dB);

    // 2. his face
    var ptex = new T.CanvasTexture(photo instanceof HTMLCanvasElement ? photo : toCanvas(photo));
    ptex.flipY = false; ptex.colorSpace = T.SRGBColorSpace; ptex.generateMipmaps = true; ptex.minFilter = T.LinearMipmapLinearFilter;
    var low = lowPass(ptex.image, faceW);
    var ltex = new T.CanvasTexture(low);
    ltex.flipY = false; ltex.colorSpace = T.SRGBColorSpace; ltex.minFilter = T.LinearFilter; ltex.generateMipmaps = false;
    var pos = [], uvp = [], al = [], sk = [], bs = [];
    for (var t = 0; t < tri.length; t += 3) {
      var a = tri[t], b = tri[t + 1], c = tri[t + 2];
      if ((isEye[a] && isEye[b] && isEye[c]) || (isLip[a] && isLip[b] && isLip[c])) continue; // the eye and mouth openings
      [a, b, c].forEach(function (k) {
        pos.push(UV[k * 2], UV[k * 2 + 1], 0);
        uvp.push(pts01[k * 2], pts01[k * 2 + 1]);
        al.push(A[k] * (F ? smooth(0.35, 0.75, F[k]) : 1));
        sk.push(isFeature[k] ? 0 : 1);
        bs.push(BF[k * 3], BF[k * 3 + 1], BF[k * 3 + 2]);
      });
    }
    var fg = new T.BufferGeometry();
    fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    fg.setAttribute('aPhoto', new T.Float32BufferAttribute(uvp, 2));
    fg.setAttribute('aAlpha', new T.Float32BufferAttribute(al, 1));
    fg.setAttribute('aSkin', new T.Float32BufferAttribute(sk, 1));
    fg.setAttribute('aBase', new T.Float32BufferAttribute(bs, 3));
    var faceMat = new T.ShaderMaterial({
      uniforms: {
        uPhoto: { value: ptex }, uLow: { value: ltex }, uLowTexel: { value: new T.Vector2(1 / low.width, 1 / low.height) },
        uMeanF: { value: new T.Vector3().fromArray(his.mean) }, uScale: { value: new T.Vector3().fromArray(scale) },
        uKeepLow: { value: keepLow },
        // fine detail: a photo's lines and folds (a smile, squinting into the sun) read deeper on a lit 3D face than in
        // the photo, so lightness detail is softened, colour detail kept
        uDetail: { value: new T.Vector3().fromArray(opts.detail || [0.7, 1, 1]) },
        // on plain skin: less of the photo's lines and blotches (and less of its light, above)
        uDetailSkin: { value: new T.Vector3().fromArray(opts.detailSkin || [0.45, 0.7, 0.7]) },
      },
      vertexShader: VERT_FACE, fragmentShader: FRAG_FACE, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    });
    var s2 = new T.Scene(), cl = null;
    if (opts.clone === false) {
      // (tests: the first colour rule, one colour field under his features)
      s2.add(new T.Mesh(fg, faceMat));
      draw(renderer, rt, [s1.scene, s2], cam);
    } else {
      cl = cloneFace(renderer, skinMap, { lScale: lScale, dA: dA, dB: dB }, ptex, ltex, low, his, P, pts01, F, opts, { img: ptex.image, faceW: faceW, fb: fb, tgt: tgt });
      s2.add(new T.Mesh(cl.paint, cl.mat));
      draw(renderer, rt, [s1.scene, s2], cam);
      cl.dispose();
    }
    s1.dispose();
    [fg, faceMat, ptex, ltex].forEach(function (x) { x.dispose(); });
    var seenMin = 1, faded = 0;
    if (F) for (i = 0; i < 478; i++) if (A[i] > 0) { seenMin = Math.min(seenMin, F[i]); if (F[i] < 0.75) faded++; }
    var st = { face: true, his: r3(his.mean), hisStd: r3(his.std), base: r3(base.mean), edge: r3(edge.mean), body: r3([lScale, dA, dB]), target: r3(tgt), scale: r3(scale), samples: [his.n, base.n], keepLow: Math.round(keepLow * 100) / 100, seenMin: Math.round(seenMin * 100) / 100, faded: faded };
    if (cl) st.clone = cl.stats;
    return { texture: rt.texture, target: rt, stats: st };
  }

  function toCanvas(im) {
    var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    c.getContext('2d').drawImage(im, 0, 0);
    return c;
  }

  window.HareefFace = {
    compose: compose, SKIN: SKIN, OVAL: OVAL,
    edgePairs: function () { var C = window.__FACE_CAL; return C ? edgePairs(C.uv, C.tri, false) : []; },
    lab: function (r, g, b) { return rgbLab(r, g, b); },
    /** (tests) the face's inside, in UV: discs on its plain skin well inside the outline (cheeks, forehead, chin), the
     *  chin and the top of the forehead, the outline's UV box */
    regions: function () {
      var C = window.__FACE_CAL;
      if (!C) return null;
      var UV = C.uv; alphas(C.tri);
      var fw = Math.hypot(UV[234 * 2] - UV[454 * 2], UV[234 * 2 + 1] - UV[454 * 2 + 1]);
      return {
        inside: SKIN.filter(function (k) { return RING[k] >= 3; }).map(function (k) { return [UV[k * 2], UV[k * 2 + 1]]; }), r: fw * 0.035,
        chin: [UV[152 * 2], UV[152 * 2 + 1]], top: [UV[10 * 2], UV[10 * 2 + 1]], box: bbox(UV, OVAL),
      };
    },
  };
})();
