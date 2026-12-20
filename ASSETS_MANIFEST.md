# Assets manifest: what is not in this repo

> ملخص: الريبو ده "هيكل" بس: الكود والوثائق وموديل اللاعب الحالي (player.glb)، من غير الصور والفيديوهات والرندرات.
> هنا قائمة بكل ملف متشال: مكانه وحجمه وبيستخدم في إيه، عشان تعرف تطلبه أو تعمله تاني.
> التطبيق مش هيشتغل من الريبو لوحده لحد ما الملفات دي ترجع (أو يتعمل لها بدائل)، لكن اختبارات الموديلات معظمها شغالة.

Snapshot date: 2026-12-20. Sizes are in bytes (MB = 1,048,576 bytes).

**Kept on purpose:**
- `hareef/assets/human/player.glb` (7,183,280 B): the current body and face-transfer target.
- Every small text file under `hareef/assets` (`*.json`, `*.md`, `*.txt`). The manifests, tracks and licences there
  describe the binaries listed below.

Everything else below was left out. The `hareef/assets` binaries total **405 files, 76,244,537 B (72.7 MB)**.

## 1. `hareef/assets` (binaries excluded)

### 1.1 Small groups, file by file
| Path | Size | Purpose |
|---|---|---|
| `brand/icon_1024.png` | 410,544 | App icon (`app.json` `expo.icon`) |
| `brand/icon_flat_1024.png` | 55,047 | Flat icon variant |
| `brand/mark_flat.png`, `brand/mark_flat_white.png` | 63,277 / 63,703 | The ball-in-ring mark, dark / light |
| `brand/splash_mark.png` | 47,861 | Splash image and Android adaptive icon foreground (`app.json`) |
| `brand/tab_record{,@2x,@3x}.png` | 666 / 1,372 / 2,031 | Record button in the tab bar (Night) |
| `brand/tab_record_pearl{,@2x,@3x}.png` | 756 / 1,495 / 2,284 | Record button (Pearl theme) |
| `brand/wordmark_ar_black.png`, `brand/wordmark_ar_white.png` | 25,873 / 25,842 | Arabic wordmark |
| `fonts/Alexandria-{200,300,400,500,600,700}.ttf` | 101,996 / 101,960 / 101,604 / 102,872 / 102,980 / 102,912 | UI font (SIL OFL) |
| `fonts/ArefRuqaa-Bold.ttf` | 123,852 | Signed Arabic names on special cards (SIL OFL; licence text `fonts/OFL-ArefRuqaa.txt` is kept) |
| `fonts/GreatVibes-Regular.ttf` | 457,588 | Signed Latin names (SIL OFL; `fonts/OFL-GreatVibes.txt` kept) |
| `videos/{feet_dribble,match_sideline,stadium_night,training_drill}.mp4` | 999,539 / 623,005 / 689,773 / 875,228 | Demo match clips (Mixkit Free License; `videos/SOURCES.md` kept) |
| `videos/*.jpg` (6 files) | 171,309 total | Clip posters and the "tag yourself" frames |
| `human/kits/mask_{plain,stripes,pinstripe,hoops,sash,halves,chevron,gradient,quarters,panels}.png` | 46,399-67,703 each, 536,523 total | Kit colour masks the 3D page asks for (`need mask_<id>.png`): R base, G secondary, B trim, A covered |
| `human/kits/{same 10 ids}.webp` | 13,176-25,680 each, 167,354 total | Kit swatches in the Look screen |
| `hareef.icon/Assets/layer-ring.png`, `layer-sphere.png` | 984,386 / 116,140 | Layered iOS 26 icon (`hareef.icon/icon.json` kept) |
| `clubs/*.png` (23 crests + `pool.png`) | 16,974-535,249 each, 4,823,608 total | Egyptian club crests (real trademarks, demo use only) and the light-pool texture |
| `clubs/art/mark_soft.webp`, `clubs/art/stripes_mask.webp` | 55,864 / 111,162 | Card art helpers |
| `render/tmp/ball.png` | 1,194,587 | Leftover render (unused) |

### 1.2 Large groups
| Path | Files | Size | Purpose |
|---|---|---|---|
| `clubs/arena/*.webp` | 72 | 8,078,350 | Lit stadium renders: 6 stadium types (classic, coastal, desert, ground, led, national) × {dusk, night} × 6 variants (colour, dark, f1-f4) |
| `clubs/aura/*.webp` | 23 | 230,266 | Club colour glows behind crests |
| `clubs/obj/<club>_{night,pearl}.webp` | 44 | 3,105,644 | Cut-out stadium objects per club and theme |
| `render/brand/*` | 17 | 3,274,769 | Brand renders, icon layers, the mark animation (mp4); `manifest.json` kept |
| `render/objects/*.webp` | 40 | 1,058,784 | Object renders (whistle, trophy, tactics board, stopwatch, ...); `manifest.json` kept |
| `render/player/*.webp` | 77 | 2,313,062 | 24-frame turntables (figure, boot) and foot maps; `manifest.json` kept |
| `render/stadium/*` | 14 | 3,896,909 | Stadium and pitch stills, intro film and poster; `manifest.json` and `pitch_board.json` kept |
| `walkout/*.mp4`, `walkout/*.webp` | 38 | 41,041,760 | Walk-in / tunnel films per kit × look (720x1280 H.264) and posters; `manifest.json` and the track JSONs kept |

## 2. Binaries under `hareef/src` (excluded)
| Path | Size | Purpose | How to get it back |
|---|---|---|---|
| `src/features/avatar/engine/player.zip` | 4,268,216 | `player.glb` zipped for Metro (the app's `LOOK_FILES`) | `node studio/look/pack_look.mjs` (rewrites it from `assets/human/player.glb`; see the path warning in README) |
| `src/features/look/still_default.webp`, `still_default_pearl.webp` | 7,974 / 7,588 | Placeholder stills of the default player (Night / Pearl) | `page_test.mjs still:...` or the app's "Done" button |

`src/features/avatar/engine/page.generated.ts` (1,040,843 B) **is** included. It is generated text (three.js r170 +
the engine) that the app imports. `pack_look.mjs` regenerates it.

## 3. Studio folders not included
| Path | Size | What it is | Why left out |
|---|---|---|---|
| `studio/look/out/**` (except the files listed in §4) | ≈ 596 MB | Renders, contact sheets and stills of the validation faces | Generated; many show the test subjects |
| `studio/look/out/look_page.html` | 1,021,512 | The packed 3D page for `page_test.mjs` | Generated: `node pack_look.mjs --page-only` |
| `studio/photo/out/**` (except §4) | ≈ 50 MB | Debug planes, framing previews, the a2 cut-out, app screenshots, `photo_page.html` | Generated; `cut_a2.png` comes from the non-PD a2 photo |
| `studio/avatar/validate/a2.jpg` | 186,496 | Validation photo a2 | CC BY 3.0, not public domain (see `studio/avatar/validate/LICENSES.md`) |
| `studio/avatar/validate/*_aligned.png`, `_aligned.png` | 643,575 total | Aligned crops made by the identity scorer | Generated |
| `studio/avatar/models/sface.onnx`, `yunet.onnx` | 38,696,353 / 232,589 | Identity scorer models (OpenCV model zoo: SFace Apache-2.0, YuNet MIT) | Large; download from the OpenCV zoo |
| `studio/avatar/refs/*.png` | ≈ 3.4 MB | Blender head renders for the earlier image-edit trial | Renders |
| `studio/avatar/trial.mjs` | 8,458 | Earlier trial that sends a reference render to a server image editor | Off-device approach, not part of the pipeline |
| `studio/avatar/free/assets/*.glb`, `*.mesh.json` | 1,631,676 / 518,604 / 1,264,243 / 398,939 | The earlier landmark-warp head (pipeline in `DECISION.md`) | Generated binaries; `calib.json`, `head_template.json` and the small JSONs are kept |
| `studio/avatar/free/cache/{mp,models,three}` | ≈ 20 MB | Local copies of `@mediapipe/tasks-vision@1.3.0` (bundle + wasm), `face_landmarker.task` (3,758,596), `hair_segmenter.tflite` (781,618), `selfie_segmenter.tflite` (249,537), three.js | Third-party downloads. `face_calib.mjs` serves them from here: download them again into the same paths |
| `studio/avatar/free/mh/*` | ≈ 2.6 MB | MakeHuman base mesh and targets (CC0) | Third-party; from MPFB 2.0.18 data |
| `studio/avatar/free/out/*` | ≈ 69 MB | Renders of the earlier method | Generated, show test subjects |
| `studio/gnm/**` | ≈ 602 MB | GNM feasibility work: GLR-Small `model.tflite` 33,359,088 B, `gnm_head.npz` 53,838,789 B, the GNM repo, fits | **Active work** while this snapshot was taken. Large third-party models |
| `studio/human/**` (incl. `studio/human/fab`) | ≈ 2.7 GB | Blender libraries of the player, mocap, Fab downloads | Size; **the Fab licence forbids redistributing Fab assets** |
| `studio/blender/**`, other `studio/*` (brand, clubs, scenes, pay, ref, opps_tools, out) | | Render studio: Blender scripts, renders, films, design references | Not AI-relevant, renders and films |
| `studio/SOURCES.md`, `studio/LOOK.md` | | Third-party asset register and render-look notes | Being edited during the snapshot; the player.glb lines are quoted in the README |
| `tools/`, `incoming/`, `study/`, `apk/`, `work/`, the old app | | Portable tools (Blender, FlexAvatar environment), downloads, studies, builds | Out of scope; not redistributable or not relevant |
| `node_modules/`, `.expo/`, `dist/`, `Temp` | | Installs and caches | Recreate with `npm ci` |

## 4. Generated outputs that **are** included (small baselines)
| Path | Size | What |
|---|---|---|
| `studio/look/out/faces/{a1,a2,b1,b2}.json` | ≈ 13 KB each | Face Landmarker on each cut-out (points, z, blend, matrix) |
| `studio/look/out/hair/{a1,a2,b1,b2}.json` | ≈ 35 KB each | The full `face` payload incl. the 128x128 hair mask (golden examples of the bridge message) |
| `studio/look/out/hair/proto_*.json` | ≈ 35 KB each | The same, measured on renders of our own six haircuts (the cut thresholds) |
| `studio/look/out/hair/auto.json`, `stress.json` | 1,778 / 14,859 | Hair colour and cut baseline; stress test |
| `studio/look/out/likeness/likeness.json` | 10,151 | NME table and identity test (slots 2 and 3) |
| `studio/look/out/k2/tone_test.txt`, `tone_measure.json` | 1,696 / 2,286 | Skin-tone baseline |
| `studio/photo/out/cuts.json`, `netlog.json` | small | Cut timings; the privacy network log |
| `studio/photo/out/cut_{a1,b1,b2}.png` | 837,326 / 897,951 / 1,011,910 | Card cut-outs of the public-domain photos: the exact input of slots 1B-5 |

## 5. Licence notes for what is shipped here
- `hareef/assets/human/player.glb`:
  - our build from MPFB2 (MakeHuman plugin for Blender 2.0.18). Generated humans and MakeHuman system assets are CC0;
    the add-on code (GPL-3.0) is not in the file;
  - skins, brows and lashes from MakeHuman CC0 packs; hair cards and kits are our own;
  - motion: CMU Graphics Lab Motion Capture Database. It is free to use, but the data may not be resold directly, and
    it requires this acknowledgement: "The data used in this project was obtained from mocap.cs.cmu.edu. The database
    was created with funding from NSF EIA-0196217."
- `page.generated.ts` (avatar): three.js r170 and its examples, MIT.
- MediaPipe Tasks Vision and its models (Apache-2.0) are not in the repo. The photo page downloads them at run time.
- Validation photos: see `studio/avatar/validate/LICENSES.md`.
