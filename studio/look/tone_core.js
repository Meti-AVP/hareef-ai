/* HAREEF 3D player: his skin tone, measured on his card photo and snapped to one of eight skin swatches (the way
 * football games do it: presets, the photo picks one, he can pick another). On the phone only; pure maths, no DOM.
 * Packed by pack_look.mjs before face_core.js (window.HareefTone); also loaded by node for tests (module.exports).
 *
 *   HareefTone.SWATCHES          8 swatches, light to deep brown: { id, ar, en, lab, shift: [dL, da, db], ita, hex }
 *                                lab: the skin's albedo (CIE Lab) the whole body takes; shift: lab against the baked skin
 *                                of player.glb at the face's skin landmarks (BASE); ita: where a person of this tone sits
 *                                on the photo scale below (the snap); hex: the swatch dot in the app
 *   HareefTone.DEFAULT           the swatch with no photo: the Egyptian median, wheat (qamhi), a medium tan / olive
 *   HareefTone.measure(px, w, h, pts)
 *                                px: RGBA bytes of his cut-out (w x h), pts: 478 landmark (x, y) pairs as fractions.
 *                                -> { raw, norm, ita, ref, refFrom, eyes, teeth, gains, swatch, margin } | null
 *
 * How it measures, so that the light of the photo does not decide his colour:
 *  1. A reference white from the photo itself: the whites of his eyes (inside the eye outline, outside the iris; the
 *     brighter, colourless part, no glints) and his teeth if his mouth is open (inside the inner lips, the same way).
 *     A white that is not clearly brighter than his lit skin is not a white (squinting into a smile: lids, lashes and a
 *     pale iris) and is dropped.
 *  2. Normalise: per-channel gains in linear RGB (von Kries) that bring that white to an eye white of Lab (80, 1, 5):
 *     its chroma sets the white balance, its lightness the exposure.
 *  3. His skin: cheeks and forehead, the lit band of lightness (60-90%: the reference white is the lit part of his eyes
 *     and teeth, so the skin is measured lit too; no shadow side, no shine), median Lab.
 *  4. The snap: ITA (the individual typology angle of dermatology, atan((L - 50) / b), lightness and yellowness
 *     together), nearest swatch on its photo scale. A photo flattens lightness (a lit face, a bright studio), so on
 *     the photo scale the swatches sit closer than their albedos: 5 degrees apart from very fair to light brown, wider
 *     for the deep tones (the photo is less sure there).
 * Plain ES2017, no template literals.
 */
(function (root) {
  'use strict';

  // the baked skin of player.glb at the face's skin landmarks (face_core measures the same live: 51.8, 13.4, 25.0)
  var BASE = [51.8, 13.4, 25.0];
  // albedo Lab per swatch (hue 58-62 degrees, chroma 20-25: no grey, no orange, no red; ITA 51 to -37 degrees), and its
  // place on the photo ITA scale
  var LABS = [
    [74, 11, 19.5],
    [69.5, 11.5, 20.5],
    [65, 11.5, 21.5],
    [60.5, 11.5, 22],
    [56, 12, 22.5],
    [50.5, 12.5, 22],
    [44, 12, 20],
    [37, 10.5, 17],
  ];
  var ITA = [57, 52, 47, 42, 37, 32, 26, 18];
  var NAMES = [
    ['فاتح جدًا', 'Very fair'], ['فاتح', 'Fair'], ['قمحي فاتح', 'Light wheat'], ['قمحي', 'Wheat'],
    ['خمري', 'Tan'], ['أسمر فاتح', 'Light brown'], ['أسمر', 'Brown'], ['أسمر غامق', 'Deep brown'],
  ];
  var DEFAULT = 3;
  var REF = [80, 1, 5]; // an eye white in a well-lit photo

  /* colour maths (sRGB D65) */
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  var LIN = []; for (var i = 0; i < 256; i++) LIN.push(lin(i));
  function fLab(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  function linLab(R, G, B) {
    var x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
    var y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
    var z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
    var fx = fLab(x), fy = fLab(y), fz = fLab(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function labLin(L) {
    var fy = (L[0] + 16) / 116, fx = fy + L[1] / 500, fz = fy - L[2] / 200;
    function inv(f) { var f3 = f * f * f; return f3 > 0.008856 ? f3 : (f - 16 / 116) / 7.787; }
    var x = inv(fx) * 0.95047, y = inv(fy), z = inv(fz) * 1.08883;
    return [3.2404542 * x - 1.5371385 * y - 0.4985314 * z, -0.969266 * x + 1.8760108 * y + 0.041556 * z, 0.0556434 * x - 0.2040259 * y + 1.0572252 * z];
  }
  function hex(L) {
    var c = labLin(L).map(function (v) { v = Math.max(0, Math.min(1, v)); v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(v * 255); });
    return '#' + c.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase();
  }
  function ita(lab) { return Math.atan2(lab[0] - 50, lab[2]) * 180 / Math.PI; }

  var SWATCHES = LABS.map(function (l, k) {
    return { id: k, ar: NAMES[k][0], en: NAMES[k][1], lab: l, shift: [l[0] - BASE[0], l[1] - BASE[1], l[2] - BASE[2]], ita: ITA[k], hex: hex(l) };
  });

  /* sampling */
  function P(pts, w, h, k) { return [pts[k * 2] * w, pts[k * 2 + 1] * h]; }
  function dist(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[Math.floor(s.length / 2)] : 0; }
  function inPoly(x, y, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  /** the white of a region: inside the outline (minus a hole), the less coloured 60% of it (a colour cast moves the
   *  white too, so this is relative), the brightest 30% of those; per-channel median in linear RGB, how many pixels
   *  it rests on, and whether it is blown out (then it is only a lower bound) */
  function whiteOf(px, w, h, poly, hole) {
    var x0 = w, y0 = h, x1 = 0, y1 = 0, list = [];
    poly.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    for (var y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) {
      for (var x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.ceil(x1)); x++) {
        if (!inPoly(x + 0.5, y + 0.5, poly) || (hole && hole(x + 0.5, y + 0.5))) continue;
        var o = (y * w + x) * 4;
        if (px[o + 3] < 250) continue;
        var c = [LIN[px[o]], LIN[px[o + 1]], LIN[px[o + 2]]], l = linLab(c[0], c[1], c[2]), C = Math.hypot(l[1], l[2]);
        if (C < 45) list.push({ c: c, L: l[0], C: C, clip: Math.max(px[o], px[o + 1], px[o + 2]) >= 250 });
      }
    }
    if (list.length < 16) return null;
    list.sort(function (p, q) { return p.C - q.C; });
    list = list.slice(0, Math.round(list.length * 0.6));
    list.sort(function (p, q) { return q.L - p.L; });
    var top = list.slice(0, Math.max(4, Math.round(list.length * 0.3))), clip = 0;
    top.forEach(function (p) { if (p.clip) clip++; });
    return { rgb: [0, 1, 2].map(function (k) { return median(top.map(function (p) { return p.c[k]; })); }), n: top.length, clipped: clip > top.length / 2 };
  }

  // eye outlines (MediaPipe), iris centre and ring
  var EYE = [
    { line: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], c: 468, ring: [469, 470, 471, 472] },
    { line: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466], c: 473, ring: [474, 475, 476, 477] },
  ];
  function sclera(px, w, h, pts) {
    var all = [], n = 0;
    EYE.forEach(function (e) {
      var c = P(pts, w, h, e.c), r = 0;
      e.ring.forEach(function (k) { r += dist(c, P(pts, w, h, k)) / 4; });
      var s = whiteOf(px, w, h, e.line.map(function (k) { return P(pts, w, h, k); }), function (x, y) { return Math.hypot(x - c[0], y - c[1]) < r * 1.05; });
      if (s) { all.push(s); n += s.n; }
    });
    if (!all.length) return null;
    // both eyes, weighted by how much white each shows
    return { rgb: [0, 1, 2].map(function (k) { var v = 0; all.forEach(function (s) { v += s.rgb[k] * s.n; }); return v / n; }), n: n };
  }
  var INNER_LIPS = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
  function teeth(px, w, h, pts) {
    var faceW = dist(P(pts, w, h, 234), P(pts, w, h, 454));
    if (dist(P(pts, w, h, 13), P(pts, w, h, 14)) < faceW * 0.04) return null; // mouth closed
    return whiteOf(px, w, h, INNER_LIPS.map(function (k) { return P(pts, w, h, k); }));
  }

  // cheeks and forehead
  var SKIN = [50, 280, 101, 330, 205, 425, 187, 411, 123, 352, 117, 346, 118, 347, 36, 266, 151, 9, 108, 337, 69, 299, 104, 333];
  function skinLab(px, w, h, pts, gains) {
    var faceW = dist(P(pts, w, h, 234), P(pts, w, h, 454)), r = Math.max(2, faceW * 0.035), st = Math.max(1, r / 4), all = [];
    SKIN.forEach(function (k) {
      var c = P(pts, w, h, k);
      for (var dy = -r; dy <= r; dy += st) for (var dx = -r; dx <= r; dx += st) {
        if (dx * dx + dy * dy > r * r) continue;
        var x = Math.round(c[0] + dx), y = Math.round(c[1] + dy);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        var o = (y * w + x) * 4;
        if (px[o + 3] < 250) continue;
        all.push(linLab(LIN[px[o]] * gains[0], LIN[px[o + 1]] * gains[1], LIN[px[o + 2]] * gains[2]));
      }
    });
    if (all.length < 20) return null;
    // the lit band of lightness: no shadow side, no shine
    all.sort(function (p, q) { return p[0] - q[0]; });
    var band = all.slice(Math.floor(all.length * 0.6), Math.floor(all.length * 0.9));
    return [0, 1, 2].map(function (c) { return median(band.map(function (l) { return l[c]; })); });
  }

  /** the nearest swatch by ITA on the photo scale; margin: how far (degrees) from the next swatch's half-way line */
  function nearest(a) {
    var best = 0, bd = 1e9;
    SWATCHES.forEach(function (s) { var d = Math.abs(a - s.ita); if (d < bd) { bd = d; best = s.id; } });
    var lo = best > 0 ? (SWATCHES[best - 1].ita + SWATCHES[best].ita) / 2 : Infinity;
    var hi = best < SWATCHES.length - 1 ? (SWATCHES[best].ita + SWATCHES[best + 1].ita) / 2 : -Infinity;
    return { swatch: best, margin: Math.min(lo - a, a - hi) };
  }

  function measure(px, w, h, pts) {
    if (!pts || pts.length < 478 * 2) return null;
    var raw = skinLab(px, w, h, pts, [1, 1, 1]);
    if (!raw) return null;
    var sc = sclera(px, w, h, pts), tt = teeth(px, w, h, pts);
    var lab3 = function (c) { return linLab(c[0], c[1], c[2]); };
    // a white must be clearly brighter than his lit skin
    var okS = sc && lab3(sc.rgb)[0] >= raw[0] + 8, okT = tt && lab3(tt.rgb)[0] >= raw[0] + 8;
    var ref = null, from = 'none';
    if (okS && okT) { ref = [0, 1, 2].map(function (c) { return (2 * sc.rgb[c] + tt.rgb[c]) / 3; }); from = 'eyes+teeth'; }
    else if (okS) { ref = sc.rgb; from = 'eyes'; }
    else if (okT) { ref = tt.rgb; from = 'teeth'; }
    var target = labLin(REF), gains = [1, 1, 1];
    if (ref) gains = [0, 1, 2].map(function (c) { return Math.max(0.3, Math.min(3, target[c] / Math.max(1e-4, ref[c]))); });
    var norm = ref ? skinLab(px, w, h, pts, gains) : raw;
    var a = ita(norm), n = nearest(a);
    var r1 = function (v) { return v.map(function (x) { return Math.round(x * 10) / 10; }); };
    return {
      raw: r1(raw), norm: r1(norm), ita: Math.round(a * 10) / 10, rawIta: Math.round(ita(raw) * 10) / 10,
      ref: ref ? r1(lab3(ref)) : null, refFrom: from,
      eyes: sc ? r1(lab3(sc.rgb)).concat(okS ? [] : ['dropped']) : null, teeth: tt ? r1(lab3(tt.rgb)).concat(okT ? [] : ['dropped']) : null,
      gains: gains.map(function (g) { return Math.round(g * 100) / 100; }), swatch: n.swatch, margin: Math.round(n.margin * 10) / 10,
    };
  }

  var api = { SWATCHES: SWATCHES, DEFAULT: DEFAULT, BASE: BASE, measure: measure, nearest: nearest, hex: hex, ita: ita };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HareefTone = api;
})(this);
