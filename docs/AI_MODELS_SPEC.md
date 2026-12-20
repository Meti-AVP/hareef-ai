# HAREEF AI model slots: inputs, outputs, baselines

> ملخص: الملف ده بيشرح كل "خانة" ذكاء اصطناعي في حرّيف: بتاخد إيه بالظبط، بتطلّع إيه بالظبط، وبتتركّب فين في الكود.
> كل حاجة لازم تشتغل على الموبايل جوه WebView، وصورة اللاعب عمرها ما تخرج من الموبايل (المستخدمين أطفال وشباب تحت السن).
> فيه الأرقام الحالية وطريقة قياسها، وجدول الموديلات المرشحة: GNM اتجرّب ومكسبش الطريقة الحالية في شكل الوش (متأجّل)، وFlexAvatar وNextFace تجارب على الكمبيوتر بس.

Audience: an AI/ML engineer who will try face, head, hair and body models. This file describes the system as it
stands in this snapshot (2026-12-20). Wherever this file and the code disagree, the code is right. Each section names
the code it was copied from. Numbers marked **PROPOSAL** are targets we suggest. Nothing has measured them yet.

Related: [INTERFACES.md](INTERFACES.md) (the WebView message protocol), [../README.md](../README.md) (repo map,
how to run), [../ASSETS_MANIFEST.md](../ASSETS_MANIFEST.md) (what is missing),
[../studio/avatar/validate/LICENSES.md](../studio/avatar/validate/LICENSES.md) (test photos).

---

## 0. The pipeline in one picture

```
 his photo (camera / library)
   │  hareef/src/features/photo/pick.ts: JPEG data URL, longest side ≤ 1800 px, quality 0.92, EXIF dropped
   ▼
 ┌──────────── PHOTO ENGINE: hidden WebView, studio/photo/photo_core.js (MediaPipe Tasks Vision 1.3.0, WASM, CPU) ────┐
 │ [S1] Face Landmarker → gates (pose, size, second face) → framing (eyes level, fixed head size)                       │
 │ [S7] Selfie Multiclass + Hair Segmenter → colour guided filter → foreground colour → neutral prep                    │
 │      → CARD CUT-OUT: 1200x1040 RGBA PNG, eyes at (600, 405) px, eye-to-chin 195 px                                   │
 └─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
   │  cut-out saved on the phone (photo store); the original photo is discarded
   ▼  findFace(cut-out): the same engine, a second pass on the cut-out
 [S1'] 478 landmarks (x, y, z) + 4x4 pose + 52 blendshapes      [S5a] Hair Segmenter mask 128x128 around the head
   │  kept on the phone (avatar store: FaceMarks)
   ▼
 ┌──────────── 3D PLAYER ENGINE: visible WebView, studio/look (three.js r170, WebGL2, no network at all) ──────────────┐
 │ [S4] tone_core.measure   → skin swatch 0..7 (+ white-balance gains)                                                  │
 │ [S5] hair_core.measure   → hair colour 0..6 + cut id (one of 6)                                                      │
 │ [S2] shape_core.fit      → thin-plate displacement field → head meshes bent toward his face                         │
 │ [S3] face_core.compose   → 2048x2048 skin texture with his face painted in, colour and light matched                 │
 │ [S6] the body: assets/human/player.glb (one body today; to be replaced by several bodies)                            │
 └─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Call order in the 3D page: `player_core.js setFace(f)` runs S4 → S5 → S2 → S3 (`applySkin` → `HareefFace.compose`).

---

## 1. Rules for every slot

### 1.1 Runtime
- **Where:** in a WebView inside Expo Go (iOS WKWebView, Android System WebView) or a sandboxed iframe in the web
  preview. There are no native modules: Expo Go cannot load Core ML, NNAPI or custom native code.
- **Code form:** plain ES2017 scripts concatenated into one HTML string by a packer (`pack_photo.mjs`, `pack_look.mjs`).
  No ES modules, no template literals (the page is embedded in a TS string literal), and no build step inside the page.
  The photo engine loads `@mediapipe/tasks-vision` with a dynamic `import()` from a CDN.
- **Compute:** WASM (MediaPipe runs TFLite on the CPU, `delegate: 'CPU'`) and WebGL2 (three.js r170, render targets,
  shaders). WebGPU may be available on recent OSes. **Treat WebGPU as optional:** every model must have a WASM or WebGL path.
- **Acceptable runtimes for a new model:** anything that runs inside the page under its Content-Security-Policy, for
  example MediaPipe Tasks (`.task` / `.tflite`), a TFLite WASM runtime, ONNX Runtime Web (wasm / webgl / webgpu
  backends), or TensorFlow.js. Pure-JS maths is preferred for fitting and solving (see `shape_core.js`, `tone_core.js`).
- **Network:**
  - The photo page's CSP allows only GETs to `cdn.jsdelivr.net`, `unpkg.com` and `storage.googleapis.com`. Model files
    are cached in the page's Cache Storage (`hareef-photo-models-v1`).
  - The 3D page's CSP allows no network at all (`connect-src blob: data:`). Every file it needs comes from the app
    through the `need` / file protocol ([INTERFACES.md](INTERFACES.md) §3) and is cached under a content hash.
  - A new model's weights must therefore be either a static GET from an allow-listed host (photo page) or a file the
    app bundles and hands in (3D page).

### 1.2 Privacy (hard requirements)
- **The users are minors.** The player's photo never leaves the phone: no server inference, no upload, no logging.
- Photo-derived data (cut-out, landmarks, masks, shape fits, textures) also stays on the phone. Today it is stored in
  the app's documents folder and AsyncStorage only.
- No request may carry a body, a query string or anything derived from the photo. `studio/photo/page_test.mjs` records
  every request into `out/netlog.json` and fails on anything that is not a plain GET. Keep that check passing.
- No identity recognition in the app. The SFace identity scorer (`studio/avatar/face.mjs`) is a PC test tool only.
- Never train or fine-tune on users' photos. Test only with the public-domain set or with photos of consenting
  adults, and record each source in `studio/avatar/validate/LICENSES.md`.

### 1.3 Budgets (**PROPOSAL**)
Nothing has been measured on a physical phone yet; the app README says so too. "Measured" below means headless Edge on
the development PC (CPU delegate) or node on the same PC. "Mid phone" means about an iPhone 12 or a Snapdragon 7-class
Android.

| Slot | Download (compressed) | Peak extra memory | Latency on a mid phone | Measured today (PC) |
|---|---|---|---|---|
| S1 face landmarks | ≤ 5 MB | ≤ 60 MB | ≤ 150 ms per image | `face_landmarker.task` 3.76 MB; face step 38-97 ms |
| S2 head shape | ≤ 40 MB (GLR-Small at 33 MB fits) | ≤ 200 MB | ≤ 1.5 s, once per new photo | TPS fit 18-39 ms (node) |
| S3 face texture | ≤ 20 MB if a learned model is added | ≤ 250 MB (2048² targets) | ≤ 2 s per new photo or tone | Poisson solve "~0.1 s" (code comment); not profiled |
| S4 skin tone | ≤ 2 MB if learned (today pure maths) | small | ≤ 50 ms | milliseconds |
| S5 hair | ≤ 3 MB | ≤ 60 MB | ≤ 200 ms | `hair_segmenter.tflite` 0.78 MB |
| S6 body | ≤ 8 MB GLB (≤ 5 MB zipped) per body; ≤ 50k triangles drawn | ≤ 150 MB GPU | first frame ≤ 3 s once cached | player.glb 7.18 MB, 4.27 MB zipped, 36-47k triangles drawn |
| S7 cut-out | ≤ 25 MB first download (about today's) | ≤ 300 MB | ≤ 3 s per photo | 1.17-1.47 s per photo |
| All AI together | ≤ 60 MB first run, then offline from cache | the WebView stays alive | | photo engine about 25 MB (bridge.ts comment) |

---

## 2. Slot 1: face detection and landmarks

**Purpose.** Find the player's face, reject photos that cannot make a good card, and give landmarks to (a) the card
framing and (b) every 3D slot.

**Current model.** MediaPipe Face Landmarker, `face_landmarker.task` (float16, version 1, 3.76 MB, Apache-2.0), via
`@mediapipe/tasks-vision@1.3.0`. Options in `photo_core.js loadVision()`: `runningMode: 'IMAGE'`, `numFaces: 2`,
`outputFacialTransformationMatrixes: true`, `outputFaceBlendshapes: true`, `minFaceDetectionConfidence: 0.35`,
`minFacePresenceConfidence: 0.35`, `delegate: 'CPU'`. When two faces are found, the one with the widest landmark span
is the player.

### 2.1 Call site A: on the original photo (inside the cut, slot 7)
- **INPUT:**
  - a JPEG data URL from `pick.ts`: sRGB, 8-bit, longest side ≤ 1800 px, quality 0.92, EXIF not kept, any aspect,
    no crop; the front camera by default;
  - decoded into a canvas, downscaled so the longest side is ≤ 2048 px (`CFG.maxSide`).
- **OUTPUT (internal, `geometry()`):** `eyeL`, `eyeR` (iris centres, landmarks 468 and 473), `chin` (152) and `top`
  (10), all in pixels; `iod` and `eyeChin` (3D distances in px, z on the x scale); `yaw`, `pitch`, `roll` in degrees,
  computed from 234→454 (yaw), 10→152 (pitch) and the eye line (roll).
- **Gates:** `PhotoErrorCode` in `bridge.ts`, raised by `H.cut`:

| Condition | Error |
|---|---|
| no face | `no_face` |
| \|yaw\| > 32° or \|pitch\| > 30° | `face_turned` |
| `eyeChin` < 70 px | `face_too_small` |
| a second face wider than 0.8 × the player's | `two_faces` |
| the image does not decode | `bad_image` |

### 2.2 Call site B: on the card cut-out (input of slots 2-5)
- **INPUT:** the card cut-out from slot 7: 1200x1040 RGBA PNG (WebP in the web preview), drawn over mid grey
  `#808080` so that transparency reads as neutral. App: `findFace(image)` in `hareef/src/features/photo/bridge.ts`.
  Engine: `HareefPhoto.face(src)` in `studio/photo/photo_core.js`.
- **OUTPUT:** `FacePoints`, copied from `bridge.ts`:

```ts
export interface FacePoints {
  w: number;              // picture width, px (1200 for a cut-out)
  h: number;              // picture height, px (1040)
  points: number[];       // 478 x 2 = 956 floats: x0, y0, x1, y1, ... as fractions of w and h
                          //   origin top-left, y down, nominally 0..1 (may slightly exceed it at image edges), 5 decimals
  z?: number[];           // 478 floats: MediaPipe's depth, same scale as x (fraction of the image width);
                          //   origin about the head centre, smaller = closer to the camera; 5 decimals
  matrix?: number[] | null; // 16 floats, column-major 4x4: MediaPipe's facial transformation matrix
                          //   (canonical face model -> camera space, centimetres; a1 example: t = (-0.19, 4.79, -58.71))
  blend?: Record<string, number>; // 52 entries: "_neutral" + 51 ARKit-style names (browDownLeft ... noseSneerRight), 0..1, 4 decimals
  hair?: HairMask | null; // slot 5a, see §6.1
}
```

- **Topology contract.** Everything downstream indexes landmarks by MediaPipe's 478-point topology: 468 mesh points
  plus 10 iris points, with iris centres 468 and 473. The users are:
  - `face_calib.json` (each landmark's UV and 3D position on our head) and MediaPipe's 852-triangle triangulation;
  - `shape_core.js PARTS`;
  - the `face_core.js` region lists (OVAL, EYES, BROWS, LIPS, NOSE, SKIN);
  - the `tone_core.js` and `hair_core.js` index lists.

  A replacement detector must output this topology, or ship a fixed mapping to it, or come with a re-made
  `face_calib.json` and an update of every list above.
- **Golden examples:** `studio/look/out/hair/{a1,a2,b1,b2}.json` hold the exact `face` payload, including the hair mask,
  for the four validation cut-outs. `studio/look/out/faces/*.json` hold the same without the hair.

**Where it plugs in.**
- Engine: `studio/photo/photo_core.js`: `loadVision()`, `detect()`, `geometry()`, `H.face`, `hairAround()`.
- App: `hareef/src/features/photo/bridge.ts` (`findFace`, `FacePoints`); `hareef/src/features/look/face.ts`
  (`useHisFace` runs `findFace` once per cut-out and stores `FaceMarks` in `features/avatar/store.ts`).

**Baseline.**
- All four validation photos pass the gates: yaw −1..2°, pitch 2..11°, roll −1.7..3.2° (`studio/photo/out/cuts.json`).
- Face step: 38-97 ms on the PC.
- Landmark accuracy is not measured against labels (we have no labelled set). It is measured downstream as the likeness
  NME (§3).

**Evaluation.**
- `node studio/photo/page_test.mjs [a1 b1 b2]` runs the real page with the real CDN and writes cut-outs, timings and
  the privacy netlog.
- `node studio/look/face_calib.mjs --faces-only` writes `out/faces/<id>.json` from the cut-outs.
- **PROPOSAL** for a replacement:
  - NME on a labelled public set: 300W or WFLW style, mapped to MediaPipe indices;
  - pose error against a reference;
  - the downstream likeness NME (§3), which must not regress.

**Candidates.** GLR-Small (part of GNM, §9) gives 729 dense landmarks with per-point variance. It would add to the
478 points; it would not replace them.

---

## 3. Slot 2: head shape from the photo

**Purpose.** Bend our head mesh toward the player's face geometry (jaw, chin, nose, eye spacing, brow, cheekbones), so
that the painted face sits on his bones and not on ours. Only the face region changes. The scalp, ears and neck keep
the body's shape.

### 3.1 Current method (`studio/look/shape_core.js`, pure maths, also runs in node)
1. His landmarks are compared with MediaPipe's reading of our own default head (`face_ref.json`: the same detector on
   a front portrait render of our head), so the detector's biases cancel.
2. Pose and scale are removed:
   - his points are rotated into our frame with the two pose matrices;
   - they are scaled so his inter-ocular distance equals ours;
   - the weighted centres of the stable points are aligned.
3. Expression is removed. Mouth and iris landmarks never drive the fit. The blendshapes lower the trust of the parts a
   smile, squint, lowered brow or open jaw has moved (`trust()` per part).
4. Depth counts at `ZTRUST = 0.4`. Moves are soft-limited to `MAXXY = 0.020 m` (in x, y) and `MAXZ = 0.008 m`.
5. A 3D thin-plate spline (kernel r, plus an affine part, smoothing `LAMBDA = 4e-4 / trust²`) runs through at most
   `MAXC = 320` of our landmarks' rest positions. It is multiplied by a falloff: 1 within 8 mm of any landmark, falling
   to 0 at 40 mm.

`player_core.js shapeApply()` writes the field into the bind-pose position buffers of every mesh within reach (skin,
teeth, lashes, hair cap and cards) and moves the eyes as two rigid bodies. The normals turn with the surface, so
skinning and animation keep working.

### 3.2 INPUT
| Field | Type and units | Source |
|---|---|---|
| `face.points` | 956 floats, fractions of the cut-out | slot 1, call site B |
| `face.z` | 478 floats, MediaPipe depth on the x scale | slot 1 |
| `face.w`, `face.h` | px (1200, 1040) | slot 1 |
| `face.matrix` | 16 floats, column-major, cm | slot 1 (without it: x, y only) |
| `face.blend` | 52 scores 0..1 | slot 1 |
| `cal.p` | 478 × 3 floats, **metres, GLB root frame**: each landmark's rest position on our head | `face_calib.json` `lm[i].p` |
| `cal.mp` | `{ points, z, size: 0.30 (m across the render), matrix, blend }` | `face_ref.json` |

GLB root frame: metres, **Y up**, the player faces **+Z**, rest pose = MPFB standing A-pose. Head centre ≈ (0, 1.636,
0.049) (`face_calib.json head`).

### 3.3 OUTPUT
Current return of `HareefShape.fit(face, cal, opts)`:
```js
{
  model:   { n, C: Float64Array(3n) /* centres, m, minus c0 */, c0: [x, y, z], Wt: Float64Array(3n), Af: Float64Array(12) },
  centres: [landmark indices used, ≤ 320],
  values:  Float64Array(3n),          // displacement at each centre, metres, after soft limits
  align:   { D: 478*3 m, w: 478 weights 0..1, scale, roll, trust: { part: 0..1 }, posed, hasZ },
  stats:   { n, scale, roll (deg), posed, depth, rmsMm, maxMm, fitMm, trust: { part: 0..1 }, ms }
}
// HareefShape.field(model, x, y, z, out) -> displacement (m) at a rest position, before the falloff
// HareefShape.falloff(HareefShape.reach(cal), x, y, z) -> 0..1
```

**Output contract for a learned replacement (PROPOSAL, matches an existing test hook).** Produce a per-landmark
displacement and a weight:
```js
{ D: Float32Array(478 * 3),  // metres, GLB root frame: where each MediaPipe landmark of OUR head should move (minus cal.p)
  w: Float32Array(478) }     // 0..1 trust per landmark; 0 = do not use (mouth, iris, unseen side)
```
The spline and falloff are kept as they are. They turn `D`, `w` into a smooth field over any mesh, without vertex ids.
This keeps the slot independent of the body, so new bodies need no change. The hook exists in the GNM test copy
(`studio/gnm/shape_gnm.js`, not in this snapshot) as one line at the top of `fit()`:
```js
var A = opts.D ? { D: opts.D, w: opts.w, scale: 1, roll: 0, trust: {}, posed: true, hasZ: true } : align(face, cal, zt0, opts);
```
`studio/look/page_test.mjs` can inject such a file (`inject:<file>`) and pass it the data
(`face:<id>,{"shapeOpts":{"file":"<json with D and w>"}}`).

The default soft limits (20 mm in x, y; 8 mm in z) suit small corrections. A model that predicts confident large
moves should pass `opts.maxXY` and `opts.maxZ`.

A dense per-vertex displacement is possible, but it ties the model to one GLB's vertex order. Do not use it while
bodies are being replaced.

### 3.4 Baseline (verified in `studio/look/out/likeness/likeness.json`)
The likeness NME is defined in `studio/look/likeness.mjs`:
1. render the head front-on, held at the photo's own pose;
2. run Face Landmarker on the render;
3. align the render's landmarks to the photo's (similarity Procrustes);
4. take the mean landmark distance divided by the inter-ocular distance (outer eye corners 33-263), in %.

The **stable** subset is 326 landmarks: all 468 mesh points without the mouth and low-cheek groups.

| NME %, stable subset | a1 | a2 | b1 | b2 |
|---|---|---|---|---|
| default head, no face | 3.14 | 2.09 | 4.19 | 3.04 |
| **old**: photo painted on our shape | **3.04** | **2.07** | **3.72** | **2.79** |
| **new**: fitted shape + gradient-domain colouring | **1.20** | **0.92** | **1.55** | **1.47** |

Same table on all 468 points: old 4.76 / 2.04 / 5.19 / 4.96 → new 2.70 / 0.96 / 3.10 / 3.40. Weighted by expression
trust: new 1.20 / 0.84 / 1.56 / 1.48.

**Identity test, 4 × 4.** Each photo must sit closer to its own man's heads than to the other man's.

| Variant | Stable subset, strict | By the mean |
|---|---|---|
| old | 3/4 | 3/4 |
| new | 3/4 (b1 fails) | 4/4 |
| bare (fitted shape, our skin, no photo) | 4/4 | 4/4 |

Shape-fit stats (`node studio/look/shape_test.mjs`, rerun for this handoff):

| | rms move mm | max move mm | spline error mm | ms (node, PC) |
|---|---|---|---|---|
| a1 | 4.22 | 10.21 | 0.06 | 39 |
| a2 | 2.18 | 5.25 | 0.02 | 20 |
| b1 | 4.91 | 10.20 | 0.08 | 19 |
| b2 | 3.95 | 10.25 | 0.07 | 18 |

**Known weakness.** The raw per-landmark shape vectors do not separate identity. The mean distance between a1 and a2
(same man) is 2.50 mm, against 2.16 mm between a1 and b1. Pose and expression leak through one photo. A learned shape
prior was expected to fix this. GNM was tested on 2026-12-21: it is more consistent for the same man
(1.36 mm within vs 2.32 mm between, ratio 1.71 against 1.13 for the shipped fit), but it does not beat the shipped fit on
likeness (see §9). This remains an open problem.

**Evaluation.**
- `node studio/look/shape_test.mjs`: node only, seconds.
- `node studio/look/likeness.mjs`: headless Edge with a GPU; it renders 4 heads × 4 photos and rewrites
  `out/likeness/likeness.json`.
- **PROPOSAL** acceptance for a new shape model:
  - stable NME ≤ the "new" row on every photo;
  - identity test 4/4 strict;
  - no visible tearing at the falloff, checked in the `face:<id>` stills of `page_test.mjs`.

---

## 4. Slot 3: face texture onto the head UV (colour and lighting match)

**Purpose.** Paint his face from the cut-out into the head's own skin texture. Face, neck, ears and hands must read as
one skin under our studio lights, with no mask edge and none of the photo's harsh light.

### 4.1 Current method (`studio/look/face_core.js`, GPU + a small CPU solve)
1. **Body tone.** The whole skin texture takes his tone: the slot 4 swatch's Lab albedo. Lightness is scaled
   (`lScale` 0.5-1.6) and chroma shifted (`dA` ±14, `dB` ±16) so the face's skin landmarks average the swatch.
2. **Triangle warp.** His photo is warped triangle by triangle into UV space: MediaPipe's 852 triangles, from photo
   coordinates to `face_calib` UVs. The edge is feathered. The eye and inner-mouth openings are left to the 3D eyes
   and lips. His brows cover the painted brows. Parts the photo shows squeezed (a turned face) fade out.
3. **De-lighting.** The photo's broad light is fitted and partly removed (`domeFit`: a quadratic across the face plus a
   shading term from the landmarks' 3D normals, lightness only).
4. **Seamless clone.** Gradient-domain (Poisson) cloning on a 512 grid over the face's part of the texture: the photo's
   own gradients inside the face, pinned to the step-1 skin along the feathered edge. The solve is SOR, coarse to
   fine, on the CPU. A smooth Lab correction field is upsampled on the GPU. The inside of the face is then levelled to
   our skin's lightness.
5. **Mouth.** A smiling or open mouth (from the blendshapes) gives way to our own lips, tinted to his lip colour. The
   smile folds soften.

### 4.2 INPUT
| Input | Format |
|---|---|
| `photo` | the cut-out, decoded with `createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })`: 1200x1040, sRGB 8-bit, straight alpha |
| `pts01` | 956 floats (slot 1, fractions of the cut-out) |
| `opts.tone` | `[L, a, b]`: the slot 4 swatch's albedo, CIE Lab D65 |
| `opts.blend`, `opts.z` | slot 1 blendshapes and depths |
| `skinMap` | the GLB's `GLB_Skin` base-colour texture: 2048x2048 sRGB, glTF UVs (`flipY = false`) |
| `window.__FACE_CAL` | `uv` (478 × 2, our UV per landmark), `tri` (852 × 3 indices), `ref` (478 × 2, m, front view; how much of each triangle the photo shows), `p`, `mp`, `tex: [2048, 2048]` |

Colour maths: sRGB 8-bit → linear → XYZ → CIE Lab D65, the same in JS and in GLSL (`rgb2lab`, `lab2rgb`). Skin
statistics are trimmed means: the darkest and brightest 12 % of lightness are dropped.

### 4.3 OUTPUT
```js
HareefFace.compose(renderer, skinMap, photo, pts01, opts) -> {
  texture: THREE.Texture,          // a 2048x2048 RGBA8 render target in the SAME UV layout as GLB_Skin; replaces skinMat.map
  target:  THREE.WebGLRenderTarget,
  stats: { face: true, his: Lab, hisStd: Lab, base: Lab, edge: Lab, body: [lScale, dA, dB], target: Lab, scale: [3],
           samples: [nPhoto, nBase], keepLow, seenMin, faded,
           clone: { n, px, mean, edge, clamp, gpuMs, solveMs, parts, smile, fold, level, mouth, dome: { n, span, shade } } }
}
// photo = null: the skin alone in the tone, stats { base, body, face: false }
// throws: 'no_face_calibration' | 'face_points' | 'face_skin'
```

**Output contract for a learned replacement (PROPOSAL).** Hand `face_core` a better photo-side signal and keep the
UV painting and Poisson seam as they are:
```js
{ albedo: ImageBitmap | HTMLCanvasElement,   // de-lit face albedo, same pixel grid as the cut-out (1200x1040), sRGB 8-bit
  conf:   Uint8Array(1200 * 1040),           // 0..255 trust per pixel (occlusion, specular, hair over the face)
  light?: Float32Array(27) }                 // optional SH9 RGB lighting estimate of the photo
```
A UV-space output (2048x2048, our `GLB_Skin` layout) is also acceptable if it comes with an alpha. It must then be
recomputed whenever the body or its UVs change.

### 4.4 Baseline
- The likeness NME "new" row of §3.4 includes this slot's colouring.
- The face-edge colour step can be measured: `edge:<label>` in `page_test.mjs` runs `player_core edgeCheck()`, which
  reports ΔE across the face outline (`EDGE_LOG=file` appends JSON lines). No stored baseline in this snapshot.
- The sheets that judge it by eye are excluded (they show the test subjects). Regenerate them with `face_sheet3.mjs`,
  `likeness_sheet.mjs` and `mouth_sheet.mjs`.

**Evaluation.**
- `likeness.mjs`: NME and the identity test.
- `page_test.mjs face:<id>` stills: front, three-quarter, Night and Pearl looks.
- **PROPOSAL:**
  - ΔE2000 across the face outline ≤ 3 on every validation photo;
  - no NME regression;
  - the same swatch must give the same face lightness under the `tone_test.mjs` relights (±2 L).

**Candidates.** NextFace (PC only) as a teacher for albedo and light (§9). FlexAvatar for novel-view reference renders.

---

## 5. Slot 4: skin-tone classification

**Purpose.** Pick one of eight skin swatches for the whole body from his photo, the way football games do it. He can
pick another. The photo's light must not decide his colour.

### 5.1 INPUT
`HareefTone.measure(px, w, h, pts)` in `studio/look/tone_core.js` (pure maths, also runs in node):
- `px`: RGBA bytes of the cut-out (w × h, sRGB 8-bit). Pixels with alpha < 250 are ignored.
- `pts`: 956 floats, landmark fractions (slot 1).

### 5.2 Method
1. A reference white from the photo itself: the eye whites (inside the eye outline, outside the iris) and the teeth
   if the mouth is open (gap 13-14 ≥ 4 % of the face width). A white must be ≥ 8 L brighter than the lit skin or it is
   dropped.
2. Von Kries gains in linear RGB, clamped 0.3-3, bring that white to Lab (80, 1, 5).
3. Skin samples come from discs at 24 cheek and forehead landmarks. The 60-90 % lightness band is kept and the median
   Lab taken.
4. ITA = atan2(L − 50, b) in degrees. The nearest swatch on the photo scale wins.

### 5.3 OUTPUT
```js
{ raw: Lab, norm: Lab, ita: deg, rawIta: deg, ref: Lab | null, refFrom: 'eyes+teeth' | 'eyes' | 'teeth' | 'none',
  eyes: Lab (+ 'dropped') | null, teeth: Lab (+ 'dropped') | null, gains: [r, g, b] (linear),
  swatch: 0..7, margin: deg (distance to the nearest decision line) }  |  null (fewer than 20 skin samples, or no landmarks)
```

| id | en | ar | albedo Lab | ITA on the photo scale | hex |
|---|---|---|---|---|---|
| 0 | Very fair | فاتح جدًا | 74, 11, 19.5 | 57 | #D7AE93 |
| 1 | Fair | فاتح | 69.5, 11.5, 20.5 | 52 | #CBA185 |
| 2 | Light wheat | قمحي فاتح | 65, 11.5, 21.5 | 47 | #BF9578 |
| 3 | Wheat (DEFAULT, Egyptian median) | قمحي | 60.5, 11.5, 22 | 42 | #B38A6C |
| 4 | Tan | خمري | 56, 12, 22.5 | 37 | #A77E60 |
| 5 | Light brown | أسمر فاتح | 50.5, 12.5, 22 | 32 | #987053 |
| 6 | Brown | أسمر | 44, 12, 20 | 26 | #856047 |
| 7 | Deep brown | أسمر غامق | 37, 10.5, 17 | 18 | #70503C |

The white-balance `gains` are reused by slot 5.

**Where it plugs in.**
- `player_core.js setFace()` sets `S.tone.auto`.
- The page reports `tone { tone, auto, pick, measure }` ([INTERFACES.md](INTERFACES.md)).
- The app keeps his pick in `useAvatarStore.skinTone` (`number | null`; null = use auto).
- `SKIN_TONES` and `DEFAULT_TONE` are generated into `hareef/src/features/avatar/engine/page.generated.ts`.

**Baseline** (`studio/look/out/k2/tone_test.txt`, `node studio/look/tone_test.mjs`):

| | swatch | ITA ° | margin ° | reference white |
|---|---|---|---|---|
| a1 | 5 | 32.3 | 2.2 | teeth |
| a2 | 5 | 30.4 | 1.4 | eyes |
| b1 | 1 | 51.0 | 1.5 | teeth |
| b2 | 1 | 50.8 | 1.3 | teeth |

- Same-person pairs agree (a: 5/5, b: 1/1). The two men are 4 swatches apart.
- Relit copies of each photo (warm cast, cool cast, ×0.6 darker, ×1.25 brighter) keep the swatch in 15 of 16 cases.
  b1 under the cool cast drops to 0.
- There are no ground-truth labels. The test checks consistency, not correctness.

**PROPOSAL** acceptance:
- same-person agreement ±1 swatch;
- relight stability ≥ 15/16;
- a labelled consented set, if one becomes available, scored by MAE in swatches (≤ 1).

---

## 6. Slot 5: hair segmentation, hair colour and hairstyle

### 6.1 Slot 5a: segmentation (photo engine)
- **Model:** MediaPipe Hair Segmenter, `hair_segmenter.tflite` (float32, 0.78 MB, Apache-2.0). Confidence masks, the
  last mask = hair.
- **INPUT (`photo_core.js hairAround`):** a square around the head in the cut-out:
  - side s = 2.6 × face width (the landmark span);
  - centred between landmarks 234 and 454;
  - top at landmark 10's y − 0.42 s;
  - drawn into a 512x512 canvas, mid grey `#808080` outside the picture.
- **OUTPUT:** `HairMask` (`bridge.ts`, `avatar/store.ts`):
```ts
export interface HairMask {
  box: number[];  // [x, y, w, h]: the square as fractions of the picture; square in PIXELS, so w = s/W, h = s/H
  n: number;      // 128
  mask: string;   // base64 of n*n bytes, row-major from the top-left, 0..255 hair confidence
}
// null when the segmenter is not loaded or the square falls outside the picture
```

### 6.2 Slot 5b: colour and cut (3D engine, `studio/look/hair_core.js`, pure maths)
**INPUT:** `HareefHair.measure(px, w, h, pts, mask, gains)`:
- `px`, `w`, `h`: the cut-out's RGBA bytes;
- `pts`: slot 1 landmarks;
- `mask`: slot 5a;
- `gains`: slot 4's white balance.

**Method.**
- Colour:
  - pixels with mask ≥ 0.75, alpha ≥ 240, outside the face oval and above the eyes;
  - white-balanced, keeping the middle 25-75 % lightness band;
  - median Lab, then the nearest preset by how such hair reads in a photo (dark, neutral and warm families).
- Cut: outline features measured on the mask against the face:
  - `amount`: hair above the eyes, in face areas;
  - `side`: how far the hair stands out past the temples;
  - `low`: how far down beside the face it reaches;
  - `rough`: bumpiness of the top outline;
  - `top` and `fuzz`: reported only.

  The thresholds (`CUT` in `hair_core.js`) come from our own six cuts rendered and measured the same way
  (`out/hair/proto_*.json`).

**OUTPUT:**
```js
{ n: pixels used, lab: Lab | null, color: 0..6 | null, colorMargin, family: 'dark' | 'neutral' | 'warm',
  feats: { top, rough, side, low, fuzz, amount }, style: 'fade_crop' | 'curly_top' | 'buzz' | 'medium_curls' | 'wavy_medium' | 'slick_back',
  why: 'short sentence for the app' }  |  null
```

**Hair colours** (`COLORS`, dark to light; `DEFAULT = 0`):

| id | key |
|---|---|
| 0 | black |
| 1 | dark_brown |
| 2 | brown |
| 3 | light_brown |
| 4 | dark_blonde |
| 5 | auburn |
| 6 | grey |

Each colour has a linear-RGB `albedo` that tints the hair material and a Lab `proto` (how it reads in a photo).

**Hairstyles** (`STYLES`): `fade_crop` (the default), `curly_top`, `buzz`, `medium_curls`, `wavy_medium`, `slick_back`.
Each is a node `cards_<id>` in the GLB (§7.3).

**Where it plugs in.**
- `player_core.js setFace()` sets `S.hairCol.auto` and `S.hairStyle.auto`.
- The page reports `hair { style: {use, auto, pick}, color: {use, auto, pick}, why }`.
- The app keeps his picks in `useAvatarStore.hairPick` and `hairColor` (null = use the photo's).

**Baseline.**
- `studio/look/out/hair/auto.json` (colour / cut):

| | colour | cut |
|---|---|---|
| a1 | black | buzz |
| a2 | black | fade_crop |
| b1 | grey | fade_crop |
| b2 | grey | slick_back |

  The colours match the visible hair. **The cut is not consistent for the same man** (a1 buzz vs a2 fade; b1 fade vs
  b2 slick back). The code says so: "for short hair the suggestion is a fair guess, and he picks".
- `studio/look/out/hair/stress.json` (`hair_stress.mjs`, 36 stressed variants):
  - colour flips in 4 cases: a1 at ×2 exposure, a1 with rim light, a1 with 35 % scalp showing (all → grey), and b2
    with scalp showing (→ light_brown);
  - no colour in 4 cases (mask eroded by 6 cells);
  - the prototype eyebrow fallback ("proposed") fixes the 4 flips but guesses grey hair wrong when the mask is gone
    (b1 → light_brown, b2 → auburn).

**Evaluation.**
- `node studio/look/hair_masks.mjs` (headless Edge, CDN): writes `out/hair/<id>.json`.
- `node studio/look/hair_test.mjs`, `node studio/look/hair_stress.mjs`.
- **PROPOSAL** acceptance:
  - colour stable in ≥ 34/36 stress variants;
  - the cut identical within each same-person pair;
  - a 50-photo consented or public-domain set labelled with our 7 colours and 6 cuts, scored by top-1 and top-2 accuracy.

---

## 7. Slot 6: body / category selection (future)

**Purpose.** Pick the body that represents the player (build, height, age band, division) from a fixed catalogue.
Every face slot keeps working on it.

**Today.** There is one body: `hareef/assets/human/player.glb` (v2, 7.18 MB; 4.27 MB as the zipped
`player.zip` the app ships). It is our MPFB2 / MakeHuman CC0 build with CMU motion capture. It is the current
**face-transfer target**: every calibration in this repo (`face_calib.json`, `face_ref.json`) belongs to it. It is
being replaced by new bodies. Those are prepared in Blender from Fab / MetaHuman downloads, which are **not** in this
repo because the Fab licence forbids redistributing the assets.

### 7.1 INPUT (PROPOSAL)
- **Self-reported fields** from the profile (`hareef/src/store/index.ts Profile`):

| Field | Type |
|---|---|
| `birthYear` | number |
| `heightCm` | number |
| `weightKg` | number |
| `division` | `'men' \| 'women'` |
| `positions` | `PositionId[]` |
| `foot` | `'right' \| 'left' \| 'both'` |

- The slot 1 landmarks and the slot 4 swatch.
- Prefer the self-reported fields. Do not estimate body shape from photos of minors beyond what the card already shows.

### 7.2 OUTPUT (PROPOSAL)
```ts
{ bodyId: string;            // an id of the body catalogue (one GLB each, or one GLB with variants)
  heightScale: number;       // uniform scale about the feet, 0.85..1.15
  confidence: number;        // 0..1; below 0.5 the app shows the picker first
  why: string }              // one line for the app, like hair_core's
```

### 7.3 GLB contract a new body must meet
Collected from `player_core.js setupModel` and `hareef/assets/human/kits.json` `runtime`:
- **Format and frame:** glTF 2.0 binary; metres; Y up; faces +Z; boot soles at about y = 0; rest pose an A-pose.
- **Skin:** material `GLB_Skin` with a baked base-colour map (2048², sRGB). Slot 3 paints into this map's UVs.
- **Kit:**
  - material `GLB_Kit` on separate meshes whose names contain `shirt`, `shorts` and `socks` (today
    `kit_shirt_crew`, `kit_shorts`, `kit_socks`);
  - kit masks `assets/human/kits/mask_<id>.png` (512 px, same UVs): R = base, G = secondary, B = trim, A = covered.
- **Eyes, brows, lashes:**
  - eye material names contain `high-poly` (the cornea is split off and drawn clear);
  - brow and lash material names contain `eyebrows` / `eyelashes`.
- **Hair:**
  - nodes `cards_<style>` for the six styles;
  - each holds a `HAREEF_HairCap` primitive (keep `COLOR_0`: its alpha fades the edge) and, except for buzz, a
    `HAREEF_HairCards` primitive;
  - both are alpha-blended; the cap is drawn first.
- **Bones** (game-engine names): `head`, `neck_01`, `spine_01..03`, `clavicle_l/r`, `upperarm_l/r`, `lowerarm_l/r`,
  `thigh_l/r`.
- **Animations** at 30 fps: `idle`, `celebrate_1`, `celebrate_2`.
- **After any change of the GLB**, in this order:
  1. `face_calib.mjs` (new `face_calib.json`; `pack_look.mjs` warns when `glb.bytes` does not match);
  2. `likeness.mjs --ref` (new `face_ref.json`);
  3. `pack_look.mjs`;
  4. `likeness.mjs`, to get the slot 2 and 3 numbers for the new body.

**Baseline.** One body, nothing to select. Triangles: 77k in the file, 36-47k drawn at once (one hairstyle).

---

## 8. Slot 7: the card cut-out (`studio/photo/photo_core.js H.cut`)

**Purpose.** Turn one phone photo into the player's FIFA-style card art: the same head size and eye position on every
card, a clean cut-out with soft hair edges, no halo of the old background, no beauty filter.

### 8.1 INPUT
- A JPEG data URL from `pick.ts`: sRGB, ≤ 1800 px on the longest side, quality 0.92, no EXIF.
- Decoded into a canvas ≤ 2048 px.
- App: `cutPhoto(photo, { format: 'png' | 'webp', onStage })` in `hareef/src/features/photo/bridge.ts`.

### 8.2 Method
**Constants.** `FRAMING` in `hareef/src/features/photo/framing.ts`, packed into the page.

**Framing.**
- Frame: 120 × 104 card units at `px = 10`, so **1200x1040 px**.
- Eyes level, with roll clamped to ±20°; the eye midpoint at (60, 40.5) units = **(600, 405) px**.
- Head scale: the geometric mean of two estimates, each aiming at an eye-to-chin distance of 19.5 units
  (**195 px**): the measured eye-to-chin distance, and the IOD × 1.96.

**Segmentation.**
- `selfie_multiclass_256x256` (float32, about 16 MB): person = 1 − background, mask 1 = hair. It runs on the whole
  framed canvas.
- The Hair Segmenter runs on a 66-unit (660 px) square around the head, resized to 512.
- Hair counts only next to the person. The deep inside of the person is solid.

**Refine.**
- Two colour guided filters (He et al. 2013): radius 8 at half resolution, eps 0.0012; radius 4 at full resolution,
  eps 0.0004.
- The body edge is tightened; hair is kept soft.
- Alpha is capped at 1.25 × coarse + 0.06.

**Foreground colour.** Blur-fusion estimation (Forte & Pitié 2021) at radii 45 px and 6 px.

**Neutral prep.**
- Gamma from the face's median luminance: clamped to 0.30-0.66, giving γ 0.75-1.3.
- Clarity 0.32 at 22 px, sharpen 0.3, a soft shoulder above 0.85.
- No skin smoothing.

**Edge fade.** Where the photo ends inside the frame, the person fades out over 4 units.

### 8.3 OUTPUT
```ts
export interface PhotoCut {
  art: string;  // data URL: PNG (WebP q0.92 in the web preview), 1200x1040, RGBA, straight alpha, sRGB
  info: { ms: number; pose: { yaw: number; pitch: number; roll: number }; scale: number;
          bottom: number;  // card units: where his body ends in the frame (the card fades the photo above it)
          soft: boolean }; // scale > 1.8: the photo was enlarged a lot (a small face), may look soft
}
// the engine also returns info.steps {face, frame, seg, refine, fg, prep} (ms), eyeChinPx, iodPx, chinPerIod, faceLum, gamma
// progress: stages 'face' | 'frame' (with a 240 px wide JPEG preview) | 'cut'
// errors: no_face | face_turned | face_too_small | two_faces | bad_image | segment_failed (-> 'failed') | engine | timeout
```

**Where it plugs in.**
- `PhotoScreen.tsx` → `cutPhoto` → `PhotoHost` (hidden WebView) → `page_bridge.js` → `HareefPhoto.cut`.
- The result is saved by `features/photo/store.ts` (documents folder; the original photo is not kept).

**Baseline** (`studio/photo/out/cuts.json`, PC headless Edge, CPU delegate):

| | total ms | face | frame | seg | refine | fg | prep | scale |
|---|---|---|---|---|---|---|---|---|
| a1 | 1467 | 97 | 72 | 414 | 523 | 224 | 107 | 0.976 |
| a2 | 1171 | 70 | 23 | 326 | 445 | 212 | 70 | 0.597 |
| b1 | 1258 | 72 | 52 | 332 | 451 | 210 | 101 | 0.802 |
| b2 | 1339 | 38 | 33 | 402 | 482 | 232 | 121 | 0.807 |

- Privacy: `studio/photo/out/netlog.json` lists only GETs of the runtime and model files from the three allowed hosts,
  with no request bodies.
- Matte quality is judged by eye; there is no matting ground truth.

**Evaluation.**
- `node studio/photo/page_test.mjs [ids] [--webp] [--reboot] [--debug]`. `--debug` writes the person, hair, coarse
  and alpha planes; `--reboot` checks the second launch comes from Cache Storage.
- **PROPOSAL** for a replacement matting or segmentation model:
  - SAD / MSE / gradient error on a public matting benchmark with permissive terms;
  - halo ΔE along the edge on our photos;
  - total ≤ 3 s on a mid phone;
  - the netlog check stays clean.

---

## 9. Candidates under evaluation

Licences are recorded for information only. This build is a prototype, and commercial terms are not a selection
criterion at this stage. "PC only" means a CUDA PC used as a teacher or reference. Nothing PC-only can ship, because
the photo must not leave the phone.

| Candidate | What it gives | Slot | Runs where | Size / cost | Licence | Status |
|---|---|---|---|---|---|---|
| **Google GNM: GLR-Small + GNM Head v4** (tested 2026-12-21, parked) | GLR-Small: a TFLite landmark regressor, 448x448 ROI (expansion 0.2), **729 dense landmarks** with per-landmark variance. GNM Head: a parametric head with identity and expression bases ("PCA") and internal anatomy. Fit in JS by Levenberg-Marquardt on identity, pose and expression, then transferred to our landmarks as `D`, `w` (§3.3) | S2 (and S1 extra points) | On-device candidate. The TFLite needs a web runtime that loads its custom signature (to verify). The fit is plain JS | `model.tflite` 33,359,088 B (≈ 33 MB); full `gnm_head.npz` 53.8 MB (only the reduced bases must ship) | Apache-2.0 | Feasibility prototype in `studio/gnm` (**not in this snapshot**, active work): `glr_run.mjs`, `fit_core.js`, `transfer.mjs`, `shape_gnm.js`. Result on a1/a2/b1/b2 (NME %, each head through its best camera): MediaPipe upper face 0.62 shipped vs 1.73 GNM (1.58 with 2 photos); GLR upper face 1.24 vs 1.63; face-ratio error 3.0 % vs 7.0 %. Runtime on the phone path: about 0.75 s for landmarks (3 passes, single-thread WASM; WebGPU in LiteRT.js 2.6.0 gave wrong landmarks) plus 0.2–0.9 s for the fit; ship size about 30–45 MB. Verdict: not shipped. Retest on new heads with neutral-expression photos and 60 identity terms |
| **FlexAvatar** (CVPR 2026, TUM) | One image to a complete, animatable **3D Gaussian** head avatar (FLAME expression codes). No mesh | S2/S3 reference | **PC only**: CUDA PyTorch, Pixel3DMM tracking, nvdiffrast | FLEX-1 checkpoint (`ckpt-900k.pt`) | Code CC BY-NC 4.0 | Local PC test only, as a quality reference: novel views of the same photo to compare our heads with, or to supervise a shape or texture model offline. Environment under `tools/` (not in this repo) |
| **NextFace** | Per photo: mesh (OBJ), diffuse / specular / roughness UV maps, spherical-harmonics light (9 bands) | S3 teacher (de-lit albedo, light) | **PC only** (CPU or CUDA, PyTorch, redner) | 4-5 min per image on a GPU; needs Basel Face Model 2017 (registration) + AlbedoMM | GPL-3.0 | Option: a teacher for slot 3's de-lighting and for evaluation (albedo error) |

**Set aside** (reasons recorded so nobody repeats the check):
- **3DRealHead** (IEEE FG 2026): a few-shot (1-3 photos) prior that outputs **3D Gaussians**, driven by a webcam
  video. **No mesh output.** No weights announced on the page.
- **MARCUS-Avatar** (ECCV 2026): a single image to **mesh + UV texture + PBR maps**, with GLB export. Code MIT,
  weights on Hugging Face, training data non-commercial. **Too heavy:** a CUDA PyTorch pipeline, nothing for a phone.
  It is the strongest set-aside: worth a later look as a PC-side teacher for slots 2 and 3, because it outputs a mesh
  and UVs.
- **Arc2Avatar** (CVPR 2025): Gaussian splats on FLAME vertices from per-subject SDS optimisation with a fine-tuned
  Arc2Face diffusion model. **No mesh output, and too heavy** (per-person GPU optimisation).
- **FitMe** (CVPR 2023): a relightable mesh and textures from 1+ images. **Not released**: the repo says "This model is
  not currently publicly available". Only the PyTorch3D rendering code is public.

Earlier decisions with the same constraints are recorded in `studio/avatar/free/DECISION.md` and
`hareef/docs/AVATAR_RESEARCH.md`. Those include the rejected DECA / EMOCA / SMIRK, image-to-3D, diffusion face swap
and server image editors. They were rejected mainly for being off-device or for their licences.

---

## 10. Evaluation kit in this repo

| Tool | Needs | What it measures |
|---|---|---|
| `studio/look/shape_test.mjs` | node | Slot 2 fit stats; pairwise shape distance per part |
| `studio/look/tone_test.mjs` | node + sharp, `photo/out/cut_<id>.png` | Slot 4 swatch, consistency, relight stability |
| `studio/look/hair_test.mjs`, `hair_stress.mjs` | node + sharp, `out/hair/<id>.json` | Slot 5 colour and cut, stress variants |
| `studio/look/likeness.mjs` | headless Edge with a GPU, `page_test.mjs`, `face_calib.mjs` | Slots 2 and 3: NME (stable / all / expression-weighted) and the 4x4 identity test |
| `studio/look/face_calib.mjs` | headless Edge, local MediaPipe copy (`studio/avatar/free/cache`, excluded) | Calibration of a GLB; landmarks of the cut-outs |
| `studio/look/page_test.mjs` | headless Edge, the packed page, the GLB and kit masks | Drives the 3D page step by step: `face:<id>`, `tone:`, `still:`, `edge:`, `inject:` |
| `studio/photo/page_test.mjs` | headless Edge, internet (CDN) | Slot 7 cut-outs, timings, privacy netlog |
| `studio/avatar/face.mjs` | onnxruntime-node; YuNet + SFace ONNX (excluded, OpenCV model zoo) | Identity cosine between two pictures. Same person 0.770 / 0.738, different people 0.10-0.21; SFace threshold 0.363 (`studio/avatar/README.md`) |

All test photos come from `studio/avatar/validate` (a1, b1, b2 here; a2 must be fetched, see LICENSES.md).
Hard-coded `D:/fotmob/...` paths are listed in the README.
