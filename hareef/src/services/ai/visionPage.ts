/**
 * The hidden WebView "AI worker" page: MediaPipe Tasks Vision ObjectDetector (EfficientDet-Lite0, class "person")
 * running on WASM (CPU delegate / XNNPack) inside WKWebView. Setup per docs/AI_MODELS_RESEARCH.md §2.2, re-verified by
 * Agent C on 2026-12-07 with curl (HTTP 200, access-control-allow-origin *, content-type application/wasm):
 *  - primary   @mediapipe/tasks-vision@1.3.0 on jsDelivr (vision_bundle.mjs + wasm/vision_wasm_internal.{js,wasm}, 14.9 MB)
 *  - mirror    the same 1.3.0 files on unpkg
 *  - rollback  0.10.21 on jsDelivr (9.6 MB WASM, also ships a non-SIMD build for iOS < 16.4)
 *  - model     efficientdet_lite0/float16/1 on storage.googleapis.com (7,254,339 bytes, CORS *)
 * This exact page script was run end-to-end in headless Chrome on frames of the bundled clips with BOTH 1.3.0 and
 * 0.10.21 (identical detections, ≈70 ms per ROI pass / ≈220 ms per "deep" pass on a desktop CPU).
 * The page script is plain ES2017 (no template literals) so it can be extracted and tested in a desktop browser.
 */
export const MEDIAPIPE_VERSION = '1.3.0';
export const MEDIAPIPE_ROLLBACK_VERSION = '0.10.21';

export const MEDIAPIPE_CDNS = [
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`,
  `https://unpkg.com/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`,
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_ROLLBACK_VERSION}`,
];

export const PERSON_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';

/*PAGE_START*/
const PAGE_JS = `
(function () {
  var CFG = window.__HAREEF_CFG || {};
  var state = { detector: null, loading: false, cdn: null };
  var infer = document.createElement('canvas');
  var ictx = infer.getContext('2d');
  var pix = document.createElement('canvas');
  var pctx = pix.getContext('2d', { willReadFrequently: true });

  function post(msg) {
    var s = JSON.stringify(msg);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) window.ReactNativeWebView.postMessage(s);
    if (window.__hareefSink) window.__hareefSink(msg);
  }
  function errText(e) { return String((e && (e.message || e.name)) || e || 'unknown'); }

  async function init() {
    if (state.loading || state.detector) return;
    state.loading = true;
    var t0 = performance.now();
    var last = null;
    var cdns = CFG.cdns || [];
    for (var i = 0; i < cdns.length; i++) {
      var base = cdns[i];
      try {
        post({ type: 'status', stage: 'runtime', cdn: base });
        var vision = await import(base + '/vision_bundle.mjs');
        var fileset = await vision.FilesetResolver.forVisionTasks(base + '/wasm');
        post({ type: 'status', stage: 'model' });
        var glCanvas = document.createElement('canvas');
        state.detector = await vision.ObjectDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: CFG.model, delegate: 'CPU' },
          canvas: glCanvas,
          runningMode: 'IMAGE',
          scoreThreshold: CFG.scoreThreshold || 0.2,
          maxResults: 40,
          categoryAllowlist: ['person']
        });
        // warm-up so the first real tap is fast
        infer.width = 64; infer.height = 64;
        ictx.fillStyle = '#204020'; ictx.fillRect(0, 0, 64, 64);
        state.detector.detect(infer);
        state.cdn = base;
        state.loading = false;
        post({ type: 'ready', cdn: base, ms: Math.round(performance.now() - t0), simd: typeof WebAssembly === 'object' });
        return;
      } catch (e) {
        last = e;
        post({ type: 'status', stage: 'retry', error: errText(e) });
      }
    }
    state.loading = false;
    post({ type: 'fatal', error: errText(last) });
  }

  function iou(a, b) {
    var x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
    var x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
    var inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    var u = a.w * a.h + b.w * b.h - inter;
    return { iou: u > 0 ? inter / u : 0, cover: inter / Math.max(1e-6, Math.min(a.w * a.h, b.w * b.h)) };
  }

  function nms(list) {
    list.sort(function (a, b) { return b.score - a.score; });
    var keep = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i], ok = true;
      for (var j = 0; j < keep.length; j++) {
        var o = iou(c, keep[j]);
        if (o.iou > 0.45 || o.cover > 0.78) { ok = false; break; }
      }
      if (ok) keep.push(c);
    }
    return keep;
  }

  // Runs the detector on a region (sx,sy,sw,sh in source pixels) drawn into a canvas whose longest side is "target".
  function runRegion(img, W, H, sx, sy, sw, sh, target, isRoi) {
    var scale = target / Math.max(sw, sh);
    var cw = Math.max(8, Math.round(sw * scale)), ch = Math.max(8, Math.round(sh * scale));
    infer.width = cw; infer.height = ch;
    ictx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    var res = state.detector.detect(infer);
    var out = [];
    var dets = (res && res.detections) || [];
    for (var i = 0; i < dets.length; i++) {
      var b = dets[i].boundingBox;
      if (!b) continue;
      var score = dets[i].categories && dets[i].categories[0] ? dets[i].categories[0].score : 0;
      var bx = b.originX, by = b.originY, bw = b.width, bh = b.height;
      if (bw < 3 || bh < 6) continue;
      if (isRoi) {
        // drop boxes cut by the crop border (they are partial people) unless the border is the frame border
        var m = 0.012 * Math.max(cw, ch);
        if ((bx < m && sx > 1) || (by < m && sy > 1) || (bx + bw > cw - m && sx + sw < W - 1) || (by + bh > ch - m && sy + sh < H - 1)) continue;
      }
      out.push({
        x: (sx + bx / scale) / W,
        y: (sy + by / scale) / H,
        w: (bw / scale) / W,
        h: (bh / scale) / H,
        score: score
      });
    }
    return out;
  }

  function colorize(img, W, H, boxes) {
    var pw = 192, ph = Math.max(8, Math.round((H / W) * 192));
    pix.width = pw; pix.height = ph;
    pctx.drawImage(img, 0, 0, pw, ph);
    var data = pctx.getImageData(0, 0, pw, ph).data;
    for (var k = 0; k < boxes.length; k++) {
      var b = boxes[k];
      var x0 = Math.max(0, Math.floor((b.x + b.w * 0.25) * pw)), x1 = Math.min(pw - 1, Math.ceil((b.x + b.w * 0.75) * pw));
      var y0 = Math.max(0, Math.floor((b.y + b.h * 0.18) * ph)), y1 = Math.min(ph - 1, Math.ceil((b.y + b.h * 0.5) * ph));
      var r = 0, g = 0, bl = 0, n = 0;
      for (var y = y0; y <= y1; y++) {
        for (var x = x0; x <= x1; x++) {
          var p = (y * pw + x) * 4;
          r += data[p]; g += data[p + 1]; bl += data[p + 2]; n++;
        }
      }
      b.c = n ? [Math.round(r / n), Math.round(g / n), Math.round(bl / n)] : [0, 0, 0];
    }
  }

  function clampRoi(r, W, H) {
    var sw = Math.max(16, Math.min(W, r.w * W)), sh = Math.max(16, Math.min(H, r.h * H));
    var sx = Math.min(Math.max(0, r.x * W), W - sw), sy = Math.min(Math.max(0, r.y * H), H - sh);
    return { sx: sx, sy: sy, sw: sw, sh: sh };
  }

  window.__hareefDetect = async function (req) {
    var t0 = performance.now();
    try {
      if (!state.detector) throw new Error('not_ready');
      var img = new Image();
      img.src = req.image;
      if (img.decode) await img.decode(); else await new Promise(function (res, rej) { img.onload = res; img.onerror = rej; });
      var W = img.naturalWidth, H = img.naturalHeight;
      var boxes = [];
      var mode = req.mode || 'full';
      if (mode === 'full' || mode === 'deep') {
        boxes = boxes.concat(runRegion(img, W, H, 0, 0, W, H, 640, false));
      }
      if (mode === 'deep' && W > H * 1.2) {
        // two overlapping square tiles: ~2x resolution for small, far-away players
        boxes = boxes.concat(runRegion(img, W, H, 0, 0, H, H, 384, true));
        boxes = boxes.concat(runRegion(img, W, H, W - H, 0, H, H, 384, true));
      }
      var rois = req.rois || [];
      for (var i = 0; i < rois.length; i++) {
        var c = clampRoi(rois[i], W, H);
        boxes = boxes.concat(runRegion(img, W, H, c.sx, c.sy, c.sw, c.sh, 384, true));
      }
      boxes = nms(boxes);
      colorize(img, W, H, boxes);
      for (var j = 0; j < boxes.length; j++) {
        var b = boxes[j];
        b.x = Math.round(b.x * 10000) / 10000; b.y = Math.round(b.y * 10000) / 10000;
        b.w = Math.round(b.w * 10000) / 10000; b.h = Math.round(b.h * 10000) / 10000;
        b.score = Math.round(b.score * 1000) / 1000;
      }
      post({ type: 'result', id: req.id, boxes: boxes, W: W, H: H, ms: Math.round(performance.now() - t0) });
    } catch (e) {
      post({ type: 'result', id: req.id, error: errText(e) });
    }
  };

  window.addEventListener('error', function (e) { post({ type: 'log', error: errText(e && e.error ? e.error : e.message) }); });
  init();
})();
`;
/*PAGE_END*/

/** Full HTML document for the hidden WebView. */
export function buildVisionHtml() {
  const cfg = { cdns: MEDIAPIPE_CDNS, model: PERSON_MODEL_URL, scoreThreshold: 0.2 };
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '</head><body style="margin:0;background:#000">' +
    `<script>window.__HAREEF_CFG=${JSON.stringify(cfg)};</script>` +
    `<script>${PAGE_JS}</script>` +
    '</body></html>'
  );
}
