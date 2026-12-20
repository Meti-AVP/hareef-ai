# HAREEF (حرّيف): AI handoff snapshot

> ملخص: حرّيف تطبيق لاكتشاف مواهب كرة القدم في مصر: صورة اللاعب بتتحوّل لكارت زي FIFA ولاعب 3D شبهه، وكله على الموبايل.
> الريبو ده "هيكل" المشروع لمهندس الـAI: كود التطبيق، كود المحرّكات، موديل اللاعب الحالي، والوثائق اللي بتقول كل موديل بياخد إيه ويطلّع إيه.
> ابدأ بـ docs/AI_MODELS_SPEC.md، وبعده docs/INTERFACES.md؛ والملفات الكبيرة اللي مش موجودة متوصوفة في ASSETS_MANIFEST.md.

## What HAREEF is
HAREEF is a talent-discovery app for young Egyptian footballers. A player uploads match video, tags himself and gets
rated by analysts. His own photo becomes:
- a **FIFA-style player card**: an on-device cut-out with a fixed head size and eye line;
- a **3D player** that looks like him: his face painted onto a realistic rigged human, his head shape fitted, his skin
  tone and hair colour and cut suggested from the photo, in a kit he picks.

**Stack.** Expo SDK 58, run in Expo Go; React Native 0.88; expo-router; Reanimated 4; Skia; react-native-webview;
zustand.

**Where the AI runs.** Every AI step runs **on the phone, inside WebViews**:
- the photo engine uses MediaPipe Tasks Vision (WASM);
- the 3D engine uses three.js r170 (WebGL2) plus our own JS.

The users are minors: **the photo never leaves the phone.**

## What this repo is
This is a snapshot taken on 2026-12-20 for an AI/ML engineer who will try face, head, hair and body models. It holds:
- the app's code and the two engines' source;
- the current 3D body (`player.glb`), the face-transfer target today;
- the public-domain test photos and the measured baselines;
- the specs of every AI slot.

It is not the full product. Most binary assets (renders, films, crests, fonts, kit masks) are left out and described in
[ASSETS_MANIFEST.md](ASSETS_MANIFEST.md).

**Start here:**
1. [docs/AI_MODELS_SPEC.md](docs/AI_MODELS_SPEC.md): the seven AI slots. For each one: exact input, exact output
   (types, units, frames, ranges), where it plugs in, the current baseline, how to evaluate it, and the candidate models.
2. [docs/INTERFACES.md](docs/INTERFACES.md): the message protocol between the app and the two engine pages.
3. [studio/avatar/validate/LICENSES.md](studio/avatar/validate/LICENSES.md): test photos and the rules for adding more.

## Repo map
```
hareef/                         the app (Expo Router)
  app.json, package.json, package-lock.json, tsconfig.json, README.md (the app's own notes), docs/ (design and research notes)
  assets/human/player.glb       the current 3D body (MPFB2/MakeHuman CC0 build, CMU mocap), 7.2 MB
  assets/**/*.json|md|txt       manifests and licences of the excluded binaries
  src/app/                      screens (routes)
  src/features/photo/           card photo: bridge.ts (cutPhoto, findFace, FacePoints, HairMask), PhotoHost(.web).tsx, pick.ts, framing.ts
  src/features/avatar/          3D player: bridge.ts, PlayerView(.web).tsx, sync.ts, store.ts (skinTone, hair, FaceMarks), engine/page.generated.ts
  src/features/look/            the "Your player" screen: LookScreen.tsx, face.ts (useHisFace), data.ts (kits, haircuts)
  src/features/card, walkout, clubs, me, opps, video, arrival, kit   the rest of the app
  src/{data,logic,services,store,i18n,theme,ui}
studio/                         engine sources and test harness (Node scripts, headless Edge)
  photo/                        photo_core.js (cut-out + landmarks + hair mask), page_bridge.js, pack_photo.mjs, page_test.mjs
  photo/out/                    baselines: cuts.json, netlog.json, cut_{a1,b1,b2}.png (inputs of the 3D slots)
  look/                         player_core.js, face_core.js, shape_core.js, tone_core.js, hair_core.js, page_bridge.js,
                                face_calib.{mjs,html,json}, face_ref.json, likeness.mjs, pack_look.mjs, page_test.mjs, *_test.mjs, *_sheet.mjs
  look/out/                     baselines: faces/, hair/, likeness/likeness.json, k2/
  avatar/free/                  the earlier landmark-warp method: DECISION.md, scripts, calibration JSON
  avatar/face.mjs, README.md    identity scorer (YuNet + SFace, PC test tool)
  avatar/validate/              public-domain test photos a1, b1, b2 + LICENSES.md
  package.json, heavy.sh        studio dependencies; a local memory guard for heavy runs
docs/                           AI_MODELS_SPEC.md, INTERFACES.md
ASSETS_MANIFEST.md              everything left out, with sizes and purposes
```

## How to run

### The app (Node 22.13+ or 24.3+, as Expo SDK 58 requires; Expo Go SDK 58 on the phone)
```bash
cd hareef
npm ci
npx expo start            # scan the QR code with Expo Go
npx expo start --web      # web preview at http://localhost:8081 (both engines run in sandboxed iframes)
```
**The app does not bundle from this repo alone.** Metro stops at the first `require()` of a missing asset: fonts,
brand images, crests, renders, films, kit masks, `engine/player.zip`, `still_default*.webp`. To run it:
- either restore the asset pack listed in [ASSETS_MANIFEST.md](ASSETS_MANIFEST.md) from the team;
- or put placeholders at those paths.

`engine/player.zip` can be rebuilt from `assets/human/player.glb` with `pack_look.mjs` (see the path warning below).

**Demo entry.** On the opening screen tap **"جرّب كـ يوسف"** (a fictional demo player). The sign-up code in the demo
flow is 123456. The 3D player is the "Your player" screen (route `/avatar`). The card photo flow is `/photo`.

### The engine harness (PC)
```bash
cd studio
npm ci                    # puppeteer-core, sharp, three@0.170, onnxruntime-node, ...
```

**Node-only tests** (seconds, no browser):
```bash
node look/shape_test.mjs          # slot 2: shape-fit stats (look/out/faces/*.json, face_calib.json, face_ref.json)
node look/hair_test.mjs a1 b1 b2  # slot 5: colour and cut (cut-outs + look/out/hair/<id>.json); reproduces out/hair/auto.json
node look/tone_test.mjs           # slot 4: always runs a1 a2 b1 b2, so it needs cut_a2.png (see below)
node look/hair_stress.mjs         # slot 5 stress variants: all four ids, needs cut_a2.png
```
The tone and hair scripts load `sharp` and the cut-outs through absolute `d:/fotmob/studio/...` paths (see below).

**Browser tests** (headless Microsoft Edge, GPU):
```bash
node photo/pack_photo.mjs                          # pack the photo page (writes the app's photo engine/page.generated.ts)
node photo/page_test.mjs a1 b1 b2                  # cut-outs, timings, privacy netlog (needs internet for the MediaPipe CDN)
node look/pack_look.mjs --page-only                # pack the 3D page into look/out/look_page.html only
node look/page_test.mjs --out <dir> 'face:b1' 'wait:800' 'shot:b1'   # drive the 3D page (steps listed at the top of the file)
node look/likeness.mjs                             # slots 2+3 NME and identity test (needs a2, see below)
```

The scripts wrap heavy runs in `bash studio/heavy.sh <label> -- node ...`. That is a memory guard for the original
16 GB machine; on another machine run the `node` command directly.

### Things to set up first
- **Paths are hard-coded to `D:/fotmob/...`.** Almost every studio script assumes `D:/fotmob/hareef` and
  `D:/fotmob/studio` (this repo keeps the same `hareef/` + `studio/` sibling layout), plus Edge at
  `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` and scratch folders under `D:/Temp`.
  - Replace the `d:/fotmob` prefix with your clone's root (one search and replace), or clone to `D:/fotmob`.
  - **On the original development machine, do not run `pack_photo.mjs`, `pack_look.mjs`, `face_calib.mjs` or
    `likeness.mjs --ref` from a copy of this repo before changing those paths.** They write into the live
    `D:/fotmob/hareef` and `D:/fotmob/studio/look`.
- **a2** (the second photo of the first man) is not included: its licence is CC BY 3.0, not public domain.
  1. Download it as `studio/avatar/validate/a2.jpg`.
  2. Run `node photo/page_test.mjs a2` to make `photo/out/cut_a2.png`.

  `tone_test.mjs`, `likeness.mjs` and the identity tests need it. Its landmark and mask JSONs are already in
  `look/out`.
- **`face_calib.mjs`** serves MediaPipe from a local copy in `studio/avatar/free/cache/{mp,models}`, which is not
  included. Fill it with `@mediapipe/tasks-vision@1.3.0` (`vision_bundle.mjs`, `wasm/`) and `face_landmarker.task`.
- **`page_test.mjs`** (3D) serves `hareef/src/features/avatar/engine/player.zip` and `hareef/assets/human/kits/mask_*.png`.
  Rebuild the zip with `pack_look.mjs` and restore the masks (536 KB) from the asset pack.

## Intentionally missing
- **Binary assets** (renders, films, crests, fonts, kit masks, icons): see ASSETS_MANIFEST.md.
- **Generated outputs:** render sheets and stills (most show the test subjects), packed pages, zips. Small baseline
  JSONs are kept.
- **Fab / MetaHuman downloads and the new bodies made from them.** The Fab licence forbids redistribution. The GLB
  contract a new body must meet is in AI_MODELS_SPEC §7.3.
- **The GNM feasibility work** (`studio/gnm`, about 600 MB, in progress) and the local FlexAvatar environment.
- **Machine-local tooling and caches:** portable Blender, conda environments, node_modules, `.expo`.
- **The old prototype app, studies, builds, secrets.** There are no API keys in this repo. The app's optional
  assistant reads `EXPO_PUBLIC_ANTHROPIC_API_KEY` from the environment; it is not set here.

## Rules that do not change
- **Users are minors.** Photos and anything derived from them stay on the phone. No server inference, no uploads,
  no telemetry, no identity recognition in the app.
- **Test only with the public-domain set** (or photos of consenting adults recorded in LICENSES.md). Never a minor's photo.
- **Everything AI runs inside the WebView:** WASM, WebGL, or WebGPU with a fallback. Expo Go allows no native modules.

## Licence and authorship
- Code and documents © the HAREEF team, shared for evaluation. This is not an open-source release.
- Third-party parts:
  - three.js r170 (MIT), inside `page.generated.ts`;
  - MediaPipe Tasks Vision and its models (Apache-2.0), downloaded at run time;
  - `player.glb`: MPFB2 / MakeHuman CC0 assets and CMU motion capture. The CMU acknowledgement is in
    ASSETS_MANIFEST §5;
  - test photos: public domain (LICENSES.md).
- Club names and crests in the app's data are real trademarks, used for a demo only.
