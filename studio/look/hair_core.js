/* HAREEF 3D player: his hair colour and his cut, suggested from his card photo. On the phone only; pure maths, no DOM.
 * Packed by pack_look.mjs after tone_core.js (window.HareefHair); also loaded by node for tests (module.exports).
 * Mesh-agnostic: it reads only his photo, its face landmarks and the photo engine's hair mask, and answers with a colour
 * preset (a colour, not a texture) and one of the cut ids; whatever hair the player wears takes them.
 *
 *   HareefHair.COLORS     7 natural hair colours, dark to light: { id, key, ar, en, hex (the dot in the app),
 *                         albedo (linear RGB of the hair), proto (Lab: how such hair reads in a photo, lit, after the
 *                         white balance) }
 *   HareefHair.DEFAULT    the colour with no photo (black)
 *   HareefHair.STYLES     the six cut ids, in the app's order
 *   HareefHair.measure(px, w, h, pts, mask, gains)
 *                         px: RGBA bytes of his cut-out (w x h); pts: 478 landmark (x, y) pairs as fractions; mask: the
 *                         photo engine's hair mask round his head ({ box: [x, y, w, h] fractions, n, mask: base64 n x n
 *                         confidence bytes }); gains: the white balance tone_core measured on his eye whites and teeth
 *                         (linear RGB, [1, 1, 1] without one).
 *                         -> { color, colorMargin, lab, n, style, feats, why } | null (no hair found: a shaved head or
 *                         a mask that missed)
 *
 * The colour: his hair's pixels (the mask sure of them, the cut-out solid there, outside his face, above his eyes),
 * white-balanced like his skin, the middle band of their lightness (no shine, no shadow), median Lab; the nearest
 * preset by how hair of that colour reads in a photo (lightness counts less than hue: a photo's exposure moves it).
 * The cut: from the mask's outline against his face. Measures, in his face's height (forehead top 10 to chin 152)
 * and width (234 to 454): amount: the hair above his eyes, in face areas; side: how far it stands out past his
 * temples; low: how far down beside his face it reaches (past the eyes: over the ears); rough: how bumpy the top
 * outline is (curls make a bumpy outline, straight hair a smooth one); top, fuzz: reported, not used (the top's height
 * against the landmarks moves with the head's tilt; light hair reads fuzzy). The lines between the cuts come from our
 * own six cuts rendered and read the same way (see measure). Our cuts differ little in outline; for short hair the
 * suggestion is a fair guess, and he picks.
 * Plain ES2017, no template literals.
 */
(function (root) {
  'use strict';

  /* colour maths (sRGB D65), as tone_core.js */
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
  function srgbHex(rgb) {
    return '#' + rgb.map(function (v) {
      v = Math.max(0, Math.min(1, v)); v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      var s = Math.round(v * 255).toString(16); return (s.length < 2 ? '0' : '') + s;
    }).join('').toUpperCase();
  }

  // albedo: the hair's own colour (linear RGB; the cards' grey texture carries the root-to-tip and strand variation
  // over it). proto: how such hair reads in a well-lit photo after the white balance (Lab, the middle band).
  var COLORS = [
    { key: 'black', ar: 'أسود', en: 'Black', albedo: [0.0078, 0.0053, 0.0039], proto: [16, 1.5, 3] },
    { key: 'dark_brown', ar: 'بني غامق', en: 'Dark brown', albedo: [0.022, 0.0125, 0.0072], proto: [26, 4, 9] },
    { key: 'brown', ar: 'بني', en: 'Brown', albedo: [0.05, 0.028, 0.015], proto: [36, 7, 14] },
    { key: 'light_brown', ar: 'بني فاتح', en: 'Light brown', albedo: [0.1, 0.062, 0.034], proto: [47, 7, 18] },
    { key: 'dark_blonde', ar: 'أشقر غامق', en: 'Dark blonde', albedo: [0.2, 0.135, 0.07], proto: [56, 6, 25] },
    { key: 'auburn', ar: 'أحمر بني', en: 'Auburn', albedo: [0.075, 0.025, 0.011], proto: [36, 17, 20] },
    { key: 'grey', ar: 'رمادي', en: 'Grey', albedo: [0.3, 0.29, 0.28], proto: [68, 1, 5] },
  ];
  COLORS.forEach(function (c, k) { c.id = k; c.hex = srgbHex(c.albedo.map(function (v) { return Math.min(1, v * 2.2); })); });
  var DEFAULT = 0;
  var STYLES = ['fade_crop', 'curly_top', 'buzz', 'medium_curls', 'wavy_medium', 'slick_back'];

  var OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
  function inPoly(x, y, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[Math.floor(s.length / 2)] : 0; }
  function decode(b64) {
    if (typeof atob === 'function') { var s = atob(b64), o = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  /** The colour preset for a measured Lab. Hair is either neutral (black, its grey and white: no pheomelanin, or
   *  eumelanin so dense it reads colourless) or warm (browns, blondes, auburn). A photo's exposure moves lightness more
   *  than hue, so first the family, by saturation (chroma over lightness): neutral below NEUTRAL_SAT (white hair in
   *  warm light still reads 0.2, the palest browns 0.35 and up); a neutral hair is black up to GREY_L (salt and pepper
   *  reads mid-dark: still black hair), grey above. A warm hair: the nearest warm preset (lightness weighed less).
   *  margin: how far from the line that decided it (saturation x 100, lightness, or Lab distance to the next preset). */
  var NEUTRAL_SAT = 0.27, GREY_L = 48, DARK_L = 20;
  function nearestColor(lab) {
    var C = Math.hypot(lab[1], lab[2]), sat = C / Math.max(1, lab[0]);
    if (lab[0] < DARK_L) return { color: 0, margin: Math.round((DARK_L - lab[0]) * 10) / 10, family: 'dark' };
    if (sat < NEUTRAL_SAT) {
      var grey = lab[0] >= GREY_L;
      return { color: grey ? 6 : 0, margin: Math.round(Math.min((NEUTRAL_SAT - sat) * 100, Math.abs(lab[0] - GREY_L)) * 10) / 10, family: 'neutral' };
    }
    var best = -1, bd = 1e9, second = 1e9;
    COLORS.forEach(function (c) {
      if (c.key === 'black' || c.key === 'grey') return;
      var p = c.proto, d = Math.sqrt(0.35 * Math.pow(lab[0] - p[0], 2) + Math.pow(lab[1] - p[1], 2) + Math.pow(lab[2] - p[2], 2));
      if (d < bd) { second = bd; bd = d; best = c.id; } else if (d < second) second = d;
    });
    return { color: best, margin: Math.round(Math.min(second - bd, (sat - NEUTRAL_SAT) * 100) * 10) / 10, family: 'warm' };
  }

  function measure(px, w, h, pts, mask, gains) {
    if (!pts || pts.length < 478 * 2 || !mask || !mask.mask || !mask.box) return null;
    gains = gains || [1, 1, 1];
    var N = mask.n, M = decode(mask.mask), B = mask.box;
    var P = function (k) { return [pts[k * 2] * w, pts[k * 2 + 1] * h]; };
    var bx = B[0] * w, by = B[1] * h, bs = B[2] * w; // the square, in photo pixels
    var toM = function (p) { return [((p[0] - bx) / bs) * N, ((p[1] - by) / bs) * N]; };
    var mAt = function (x, y) { // the mask at a photo pixel (bilinear)
      var u = ((x - bx) / bs) * N - 0.5, v = ((y - by) / bs) * N - 0.5;
      if (u < 0 || v < 0 || u > N - 1 || v > N - 1) return 0;
      var i0 = Math.floor(u), j0 = Math.floor(v), i1 = Math.min(N - 1, i0 + 1), j1 = Math.min(N - 1, j0 + 1), tu = u - i0, tv = v - j0;
      return ((M[j0 * N + i0] * (1 - tu) + M[j0 * N + i1] * tu) * (1 - tv) + (M[j1 * N + i0] * (1 - tu) + M[j1 * N + i1] * tu) * tv) / 255;
    };
    var faceW = Math.hypot(P(234)[0] - P(454)[0], P(234)[1] - P(454)[1]);
    var top10 = P(10), chin = P(152), faceH = Math.hypot(chin[0] - top10[0], chin[1] - top10[1]);
    var eyeY = (P(33)[1] + P(263)[1]) / 2, mouthY = (P(61)[1] + P(291)[1]) / 2;
    var oval = OVAL.map(P);

    /* the colour */
    var x0 = Math.max(0, Math.floor(bx)), y0 = Math.max(0, Math.floor(by)), x1 = Math.min(w - 1, Math.ceil(bx + bs)), y1 = Math.min(h - 1, Math.ceil(eyeY));
    var st = Math.max(1, Math.round(bs / 320)), labs = [];
    for (var y = y0; y <= y1; y += st) for (var x = x0; x <= x1; x += st) {
      var o = (y * w + x) * 4;
      if (px[o + 3] < 240 || mAt(x + 0.5, y + 0.5) < 0.75 || inPoly(x + 0.5, y + 0.5, oval)) continue;
      labs.push(linLab(LIN[px[o]] * gains[0], LIN[px[o + 1]] * gains[1], LIN[px[o + 2]] * gains[2]));
    }
    var res = { n: labs.length };
    if (labs.length >= 60) {
      labs.sort(function (p, q) { return p[0] - q[0]; });
      var band = labs.slice(Math.floor(labs.length * 0.25), Math.ceil(labs.length * 0.75));
      res.lab = [0, 1, 2].map(function (c) { return Math.round(median(band.map(function (l) { return l[c]; })) * 10) / 10; });
      var nc = nearestColor(res.lab);
      res.color = nc.color; res.colorMargin = nc.margin; res.family = nc.family;
    } else { res.color = null; res.lab = null; }

    /* the cut: the mask's outline against his face, in mask cells */
    var t = toM(top10), cl = toM(P(234)), cr = toM(P(454)), ce = toM([0, eyeY]), cm = toM([0, mouthY]);
    var cellH = (faceH / bs) * N, cellW = (faceW / bs) * N;
    var on = function (i, j) { return i >= 0 && j >= 0 && i < N && j < N && M[j * N + i] >= 128; };
    // top: per column across the face's middle 70%, the first hair cell from the top
    var prof = [], i0 = Math.round(cl[0] + 0.15 * (cr[0] - cl[0])), i1 = Math.round(cr[0] - 0.15 * (cr[0] - cl[0]));
    for (var i = i0; i <= i1; i++) { var j = 0; while (j < N && !on(i, j)) j++; prof.push(j < t[1] + cellH * 0.3 ? j : null); }
    var tops = prof.filter(function (v) { return v != null; });
    var topRows = tops.length ? median(tops) : t[1];
    var feats = { top: Math.round(((t[1] - topRows) / cellH) * 1000) / 1000 };
    // rough: the top outline's bumps (each column against the mean of its neighbours 2 cells away), in face heights
    var dev = [];
    for (i = 2; i < prof.length - 2; i++) if (prof[i] != null && prof[i - 2] != null && prof[i + 2] != null) dev.push(Math.abs(prof[i] - (prof[i - 2] + prof[i + 2]) / 2));
    feats.rough = dev.length ? Math.round((Math.sqrt(dev.reduce(function (a, b) { return a + b * b; }, 0) / dev.length) / cellH) * 1000) / 1000 : 0;
    // side: past the temples (rows from the forehead line to the eyes), each side's outermost hair cell, in face widths
    var sideL = [], sideR = [];
    for (j = Math.round(t[1]); j <= Math.round(ce[1]); j++) {
      var l = -1, r = -1;
      for (i = 0; i < Math.round(cl[0]); i++) if (on(i, j)) { l = i; break; }
      for (i = N - 1; i > Math.round(cr[0]); i--) if (on(i, j)) { r = i; break; }
      sideL.push(l >= 0 ? (cl[0] - l) / cellW : 0); sideR.push(r >= 0 ? (r - cr[0]) / cellW : 0);
    }
    feats.side = Math.round(((median(sideL) + median(sideR)) / 2) * 1000) / 1000;
    // low: how far below the eyes his hair reaches beside his face (the lowest row with hair outside the face's sides)
    var low = 0;
    for (j = Math.round(ce[1]); j < N; j++) {
      var hit = 0;
      for (i = 0; i < N; i++) if ((i < cl[0] - cellW * 0.02 || i > cr[0] + cellW * 0.02) && on(i, j)) hit++;
      if (hit >= 2) low = (j - ce[1]) / cellH;
    }
    feats.low = Math.round(low * 1000) / 1000;
    // fuzz: unsure cells against sure hair, over the head's box (above the mouth); light, wispy hair reads fuzzy too
    var sure = 0, unsure = 0, amount = 0;
    for (j = 0; j < Math.min(N, Math.round(cm[1])); j++) for (i = 0; i < N; i++) { var v = M[j * N + i]; if (v >= 200) sure++; else if (v > 50) unsure++; }
    feats.fuzz = sure ? Math.round((unsure / sure) * 1000) / 1000 : 0;
    // amount: the hair above his eyes, in face areas (face height x width)
    for (j = 0; j < Math.min(N, Math.round(ce[1])); j++) for (i = 0; i < N; i++) if (M[j * N + i] >= 128) amount++;
    feats.amount = Math.round((amount / (cellW * cellH)) * 1000) / 1000;
    res.feats = feats;

    /* the cut. The lines come from our own six cuts, rendered front-on and read the same way (hair_masks.mjs on
     * out/hair_protos; buzz 0.242 hair above the eyes, fade 0.269, slick back 0.252, curly top 0.312; outline bumps
     * 0.006-0.008 straight, 0.014-0.017 curly; our curls 0.08 out at the sides, 0.388 hair): medium length first (past the ears, or well out at the sides), then a
     * curly outline (curly top), then the amount of hair: less than half-way from the buzz to the fade is a buzz, a
     * clearly fuller top than any short cut of ours (CUT.full) smooth is the slick back, else the fade. */
    var CUT = { low: 0.3, side: 0.15, curl: 0.011, curlSide: 0.06, curlFull: 0.36, buzz: 0.256, full: 0.32 };
    var curly = feats.rough > CUT.curl, style, why, pct = function (x) { return Math.round(x * 100) + '%'; };
    if (feats.low > CUT.low || feats.side > CUT.side) { style = curly ? 'medium_curls' : 'wavy_medium'; why = 'hair down past the ears or out at the sides, ' + (curly ? 'a curly outline' : 'a smooth outline'); }
    else if (curly && (feats.side > CUT.curlSide || feats.amount > CUT.curlFull)) { style = 'medium_curls'; why = 'curls out at the sides or a full head of them'; }
    else if (curly) { style = 'curly_top'; why = 'short sides, a curly outline on top'; }
    else if (feats.amount < CUT.buzz) { style = 'buzz'; why = 'little hair above the eyes (' + pct(feats.amount) + ' of the face), close to the head'; }
    else if (feats.amount > CUT.full) { style = 'slick_back'; why = 'a fuller top (' + pct(feats.amount) + ' of the face), smooth, short sides'; }
    else { style = 'fade_crop'; why = 'short hair (' + pct(feats.amount) + ' of the face above the eyes), short sides, smooth'; }
    res.style = style; res.why = why;
    return res;
  }

  var api = { COLORS: COLORS, DEFAULT: DEFAULT, STYLES: STYLES, measure: measure, nearestColor: nearestColor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HareefHair = api;
})(this);
