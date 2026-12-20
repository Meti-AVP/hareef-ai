# App ↔ engine interfaces (WebView message protocol)

> ملخص: الملف ده بيوصف "البروتوكول" اللي التطبيق بيكلّم بيه المحرّكين اللي شغالين جوه WebView: محرّك صورة الكارت ومحرّك اللاعب الـ3D.
> لكل رسالة: اسمها، والبيانات اللي فيها بالظبط، واتجاهها، ومنقول من الكود نفسه (page_bridge.js و bridge.ts).
> أي موديل جديد لازم يدخل من خلال الرسائل دي أو يضيف حقول عليها، والصورة ما بتخرجش برّه الموبايل.

Sources of truth:

| Side | Photo engine | 3D player engine |
|---|---|---|
| Page | `studio/photo/page_bridge.js` | `studio/look/page_bridge.js` |
| App protocol | `hareef/src/features/photo/bridge.ts` | `hareef/src/features/avatar/bridge.ts` |
| Native host | `PhotoHost.tsx` | `PlayerView.tsx` |
| Web host | `PhotoHost.web.tsx` | `PlayerView.web.tsx` |
| State sync | | `sync.ts` |
| Generated page | `hareef/src/features/photo/engine/page.generated.ts` (`PHOTO_PAGE_HTML`) | `hareef/src/features/avatar/engine/page.generated.ts` (`PLAYER_PAGE_HTML`, `PLAYER_FILES`, `SKIN_TONES`, `HAIR_COLORS`, `PLAYER_BUILD`) |

Do not edit the generated pages. Run the packers instead (`studio/photo/pack_photo.mjs`, `studio/look/pack_look.mjs`).
All messages are JSON. Page → app messages travel as JSON **strings**.

---

## 1. Transport

| | Photo engine | 3D player engine |
|---|---|---|
| Native page | hidden 2x2 px `react-native-webview`, `source={{ html, baseUrl: 'https://hareef.local/' }}`, navigation blocked outside the base URL | visible WebView, same settings, `domStorageEnabled={false}` |
| app → page (native) | `injectJavaScript("window.__photoCmd && window.__photoCmd(<json>); true;")` | `injectJavaScript("window.__lookCmd && window.__lookCmd(<json>); true;")`; files: `window.__lookFile(name, i, n, b64)` |
| page → app (native) | `window.ReactNativeWebView.postMessage(jsonString)` | same |
| Web preview page | `<iframe sandbox="allow-scripts" srcDoc=...>` (opaque origin) | same |
| app → page (web) | `iframe.contentWindow.postMessage({ __hareefPhotoCmd: cmd }, '*')` | `postMessage({ __hareefLookCmd: cmd }, '*')` and `postMessage({ __hareefLookFile: { name, data: ArrayBuffer \| null } }, '*', [data])` |
| page → app (web) | `parent.postMessage({ __hareefPhoto: jsonString }, '*')` | `parent.postMessage({ __hareefLook: jsonString }, '*')` |
| CSP | `default-src 'none'`; scripts and `connect-src` only `cdn.jsdelivr.net`, `unpkg.com`, `storage.googleapis.com`; `img-src data: blob:`; no forms, frames or base | `default-src 'none'`; `script-src 'unsafe-inline'`; `connect-src blob: data:` (**no network**) |
| Crash | `onContentProcessDidTerminate` / `onRenderProcessGone` → `markHostCrashed` → remount | same, `markPlayerCrashed` |

Both pages also call `window.__hareefSink(msg)` if a test harness defines it.

---

## 2. Photo engine (card cut-out, landmarks, hair mask)

One engine serves the whole app. Every mounted `<PhotoHost />` claims a slot; only the owner renders the page
(`claimHostSlot`, `usePhotoHostSlots`). The first download waits until a screen arms it (`armPhotoEngine`).

### 2.1 Commands (app → page)
| type | Payload | Notes |
|---|---|---|
| `init` | `{}` | Idempotent. The page also inits itself on load |
| `cut` | `{ id: number, image: string /* data:image/jpeg;base64 */, format?: 'png' \| 'webp', debug?: boolean }` | `debug` is for tests only (adds mask planes to the result) |
| `face` | `{ id: number, image: string /* data URL of the card cut-out */ }` | Landmarks + pose + blendshapes + hair mask |
| `file` | `{ url: string, data: ArrayBuffer \| null }` | **Web preview only**: the answer to `file?` |

### 2.2 Messages (page → app)
| type | Payload |
|---|---|
| `ready` | `{ ms: number, cdn: string, cache: { store: 'http' \| 'cache-storage' \| 'app', hits: number, fetched: number, host: number } }` |
| `fatal` | `{ error: string }` (for example `model_http_404`, `mediapipe_unavailable`) |
| `progress` | `{ id, stage: 'face' \| 'frame' \| 'cut', preview?: string /* data:image/jpeg, 240 px wide, at 'frame' */ }` |
| `result` | `{ id, art: string /* data URL PNG or WebP, 1200x1040 RGBA */, info: {...}, debug?: {...} }` or `{ id, error: string }` |
| `face` | `{ id, w, h, points: number[956], z: number[478], blend: { [name]: number }, matrix: number[16] \| null, hair: HairMask \| null }` or `{ id, error }` |
| `file?` | `{ url: string }`. **Web preview only**: the sandboxed frame has no Cache Storage, so it asks the app, which fetches the file by plain GET from the three hosts and keeps it in its own cache |
| `log` | `{ error: string }` (uncaught page errors) |

`result.info` (as `photo_core.js` builds it):
```js
{ ms, steps: { face, frame, seg, refine, fg, prep }, pose: { yaw, pitch, roll }, scale,
  eyeChinPx, iodPx, chinPerIod, faceLum, gamma, bottom /* card units */, soft /* scale > 1.8 */ }
```
The app type `PhotoCut.info` exposes `{ ms, pose, scale, bottom, soft }`.

### 2.3 App API (`features/photo/bridge.ts`)
```ts
cutPhoto(photo: string, opts?: { onStage?: (s: 'engine' | 'face' | 'frame' | 'cut', preview?: string) => void;
                                  timeoutMs?: number /* 60000 */; format?: 'png' | 'webp' }): Promise<PhotoCut>
findFace(image: string, timeoutMs = 60000): Promise<FacePoints>
waitUntilReady(timeoutMs = 90000): Promise<boolean>
usePhotoEngine(): { status: 'idle' | 'loading' | 'ready' | 'failed'; error?; loadMs?; cache? }
class PhotoError extends Error { code: 'no_face' | 'face_turned' | 'face_too_small' | 'two_faces' | 'bad_image' | 'engine' | 'timeout' | 'failed' }
```
- Load budget: 90 s (`attachHost`). After a failed load, the next `cutPhoto` remounts the page once.
- `result.error` strings are mapped to the first five codes by substring. Anything else becomes `failed`.
- In `face`, any error other than `no_face` becomes `failed`.

`FacePoints` and `HairMask` are specified field by field in [AI_MODELS_SPEC.md](AI_MODELS_SPEC.md) §2.2 and §6.1.

---

## 3. 3D player engine

### 3.1 Start-up handshake
1. The page loads and posts `hello { build }`. The app answers with the **whole state** (`fullState()` in `sync.ts`).
2. The page asks for files with `need { name }`. The app answers:
   - on the phone: base64 chunks of 384 Ki characters through `window.__lookFile(name, i, n, b64)`, with
     `__lookFile(name, 0, 1, null)` on failure;
   - on the web: one transferred `ArrayBuffer` in `__hareefLookFile`.
3. The page caches every file except faces in Cache Storage `hareef-look-v1`, under
   `https://hareef.local/look-cache/<content hash>/<name>`. The hashes come from `PLAYER_FILES`, written by
   `pack_look.mjs`. Entries this build does not use are pruned.
4. `progress { p }` (0..1) arrives while the GLB loads. Then comes `ready`.

Files the page asks for:

| name | What it is |
|---|---|
| `player.zip` | `assets/human/player.glb` in a single-entry zip (deflate). The page unzips it with `DecompressionStream('deflate-raw')` |
| `mask_<kit>.png` | Kit colour masks, `assets/human/kits/` |
| `face:<key>` | The bytes of his **card cut-out** (PNG; WebP on the web). Decoded with `createImageBitmap(..., { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })`. **Never cached.** Kept in page memory only while his face is shown |

### 3.2 Commands (app → page)
| type | Payload | Notes |
|---|---|---|
| `state` | any subset of the fields below | Only the changed fields are sent after `hello` (`useStateSync`) |
| ↳ `look` | `'night' \| 'pearl'` | Studio light and backdrop |
| ↳ `kit` | `{ id: string, colors: { primary, secondary, trim, shorts, socks } /* sRGB hex */, def: <colours of kit 0> }` | `kitForEngine()` |
| ↳ `hair` | `HairId \| null` | `'fade_crop' \| 'curly_top' \| 'buzz' \| 'medium_curls' \| 'wavy_medium' \| 'slick_back'`; null = the photo's suggestion |
| ↳ `hairColor` | `number \| null` | `HAIR_COLORS` index 0..6; null = the photo's |
| ↳ `framing`, `frame` | `'body' \| 'head' \| 'face'`, `{ top: 0..1, bottom: 0..1 }` | The band of the view the player stands in |
| ↳ `flourish` | `boolean` | A small celebration for a kit or hair change |
| ↳ `tone` | `number \| null` | `SKIN_TONES` index 0..7; null = the photo's (or the default, 3) |
| ↳ `face` | `{ key: string, points: number[956], z?: number[478], matrix?: number[16] \| null, blend?: {...}, hair?: HairMask \| null, opts?: {...} } \| null` | `key` = a hash of the cut-out's URI + `'h'` if a hair mask is present. The page then asks for `face:<key>`. `opts` is for tests only (for example `{ shape: false }`, `{ clone: false }`, `{ shapeOpts: {...} }`). null = the default head, restored exactly |
| `celebrate` | `{}` | |
| `still` | `{ id, w?: 420, h?: 640, yaw?, look?, framing?: 'bust' \| 'body' \| 'portrait', rot?: number[9], png? }` | A transparent still. `portrait` + `rot` (a row-major 3x3 in the camera frame) is what `likeness.mjs` renders |
| `yaw` | `{ deg }` | |
| `advance` / `pause` | `{ s }` / `{ on }` | Test clock control |
| `stats` | `{}` | |
| `fileError` | `{ name }` | |
| `dispose` | `{}` | Frees GPU memory (sent on unmount) |
| test only | `hairRim { core, fringe, cap, old }`, `faceDebug { box }`, `edgeCheck`, `tune { o }` | Used by `studio/look/page_test.mjs` |

### 3.3 Messages (page → app)
| type | Payload |
|---|---|
| `hello` | `{ build: string \| null }` |
| `need` | `{ name: string }` |
| `progress` | `{ p: number }` |
| `ready` | `{ ms, info: { tris, ... }, cached: boolean, tone: Tone, hair: Hair, build }` |
| `fatal` | `{ error }` (for example `context_lost`, `zip_signature`, `file_timeout:<name>`) |
| `celebrate` | `{ name }` |
| `touch` | `{}`: the first touch on the player |
| `still` | `{ id, data: 'data:image/png;base64,...' \| null }` |
| `face` | `{ on: boolean, stats?: {...} /* setFace stats: face_core + toneAuto + measure + hair + shape */, error?: string, tone: Tone, hair: Hair }` |
| `tone` | `{ tone: number \| null, auto: number \| null, pick: number \| null, measure: <tone_core.measure result> \| null }` |
| `hair` | `{ style: { use, auto, pick }, color: { use, auto, pick }, why: { lab, feats, why, margin } \| null }` |
| `stats` | `{ fps, info, state, files: { cache, host } }` |
| `log` | `{ error }` |
| test only | `faceDebug { data }`, `edge { result }` |

`Tone = { tone, auto, pick }`. `Hair = { style: { use: string, auto: string | null, pick: string | null }, color:
{ use: number, auto: number | null, pick: number | null }, why }`. These match `PlayerTone` and `PlayerHair` in
`avatar/bridge.ts`.

### 3.4 App API (`features/avatar`)
```ts
<PlayerView look kitId hair hairColor framing frame face tone />   // PlayerViewProps in sync.ts
usePlayerEngine(): { status, progress, error?, loadMs?, cached?, tris?, face?: 'on' | 'off' | 'failed', tone?, hair?, build? }
sendPlayer(cmd: object); onPlayerEvent(fn): () => void   // events: celebrate | touch | ready | fatal | face
playerStill(w = 240, h = 300, framing = 'bust', look?, timeoutMs = 4000): Promise<string | null>
useAvatarStore: { hair, hairPick, hairColor, faceOn, face?: FaceMarks, skinTone, stills, ... }   // persisted 'hareef-avatar-v1'
```
The load budget is 45 s (`attachPlayer`).

---

## 4. Where a new model plugs into this protocol (PROPOSAL)

- **New photo-derived signals** (for example GLR's 729 landmarks, a de-lit albedo, a matting refinement) are computed in
  the **photo engine**. That page may download static model files. Add them as new fields on the `face` message:
  - keep the existing fields unchanged;
  - make the new fields optional;
  - send arrays as numbers rounded like the existing ones (5 decimals), or binary as base64 (like `hair.mask`).
- `FaceMarks` is persisted in AsyncStorage (`useAvatarStore.face`). Keep everything you add **under about 200 KB**.
  Today's marks are about 35 KB as JSON (`studio/look/out/hair/a1.json` is the same payload), of which the hair mask is
  about 22 KB.
- `useHisFace` (`features/look/face.ts`) re-runs `findFace` when the stored marks lack a field (today: `z` and `hair`).
  Add your field to that validity check so older saved marks are refreshed once.
- **3D-side models** must ship their weights as app files served through `need`, because the 3D page has no network.
  Add the file to `LOOK_FILES` (`features/avatar/files.ts`) and to `PLAYER_FILES` (in `pack_look.mjs`) so it is
  versioned and cached.
- **Head shape:** pass `D` / `w` (AI_MODELS_SPEC §3.3) through `state.face.opts.shapeOpts` for experiments. For
  production, compute it inside the page from the `face` payload.
- Nothing photo-derived may be logged through `log`, `stats` or any network path.
