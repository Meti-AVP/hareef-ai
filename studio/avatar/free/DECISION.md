# Free, on-device "your face on the athlete": method decision

Date: 2026-12-19. Constraints: zero cost; free and open source; licence must allow commercial use (Apache-2.0, MIT,
BSD, CC0, CC-BY); runs on the phone inside Expo Go (a WebView is fine); the photo never leaves the phone; users are
children. Excluded up front: InsightFace models (inswapper, antelope, buffalo), FLAME and anything MPI-licensed,
DECA/EMOCA, FLUX-dev, Google Gemini or Vertex, every paid API.

## Decision

**Landmark-driven warp of a CC0 human head, textured with the player's own photo, inside a WebView.**

1. **MediaPipe Face Landmarker** (478 landmarks, WASM on the CPU) finds the face in the photo.
2. A **MakeHuman base-mesh head** (hm08, young-male mix, head and neck with ears, 4,393 vertices) is the template.
   Its own 478 landmark positions were found once, offline, by rendering it and running the same landmarker on the
   render, then ray-casting each landmark onto the mesh (`run.mjs calib`, stored in `assets/calib.json`).
3. For a player's photo: a similarity fit (Horn's method) removes head pose and scale, then a 3D radial-basis
   deformation (polyharmonic kernel, ~400 face controls plus ~44 fixed anchors on the skull and neck) moves the
   template's face onto the photo's landmarks. The same deformation carries the photo's pixel coordinates, so the
   photo is projected onto the warped head exactly at every landmark.
4. **MediaPipe Hair Segmenter** gives the hair mask: hairline and hair colour come from the photo, a hair shell is
   grown over the scalp (thickness from the hair silhouette), front pixels are the photo's own hair, sides and back
   are a synthesised strand texture in the measured hair colour.
5. Skin outside the face (ears, neck, back of the head, the athlete's arms) is tinted to the colour sampled from the
   cheeks and forehead; the face texture fades into it.
6. The head is seated on the athlete's neck (chest-up export of `figure.blend`) and rendered with three.js: ACES
   tone mapping, a procedural studio environment (no HDR download), soft key with shadows, two rim lights.

Everything is computed in the WebView. The output is a PNG; the app keeps it in its cache.

## Licences of what ships

| Component | Licence | Source |
|---|---|---|
| MediaPipe Tasks Vision (JS + WASM) | Apache-2.0 | npm `@mediapipe/tasks-vision` 1.3.0 (already used by the app) |
| Face Landmarker model bundle | Apache-2.0 ("Stated as Apache License, Version 2.0 in the bundled upstream Google model-card PDFs") | [model card](https://huggingface.co/litert-community/MediaPipe-FaceLandmarker) |
| Hair Segmenter model | Apache-2.0 (same statement) | [model card](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Hair) |
| MakeHuman base mesh hm08 and macro targets | CC0 ("This asset was explicitly released as CC0 in september 2020", header of `base.obj`) | MPFB 2.0.18 data folder (`d:\fotmob\tools\mpfb-2.0.18.zip`); only the data is used, not the GPL add-on code |
| three.js 0.170 | MIT | jsDelivr |
| Athlete body and kit | ours | `studio/blender/lib/figure.blend` |

Use limits stated in the model cards that matter here: not for "surveillance or identity recognition" (we only build a
picture; the identity scorer below is a test tool, not part of the app), designed for faces within about 2 m and less
than 80 degrees of turn.

## Alternatives considered and rejected

| Option | Why not |
|---|---|
| 3D morphable models fitted to one photo (DECA, EMOCA, SMIRK, MICA, Deep3DFaceRecon, 3DDFA-V2/V3, HRN) | Built on FLAME (MPI licence, non-commercial) or the Basel Face Model (non-commercial). Excluded. |
| ICT FaceKit morphable model | A commercially usable model would still need an on-device fitter we would have to write and train; the landmark warp gets the same frontal shape from MediaPipe for free. Revisit if profile views matter. |
| One-shot Gaussian head avatars (LAM, GAGAvatar, OMG-Avatar, FaceLift) | Need a server GPU to build, weights licences unresolved (FaceLift: Adobe Research License), most depend on FLAME. |
| Image-to-3D generators (TRELLIS.2, Hunyuan3D 2.1, TripoSR) | Server GPU; faces fail likeness in hands-on tests (see `hareef/docs/AVATAR_RESEARCH.md` 5.2). TRELLIS.2 also has a Meta DINOv3 licence on its encoder. |
| Diffusion face swap or identity adapters (InstantID, PuLID, InfiniteYou, inswapper) | InsightFace models are non-commercial; diffusion does not run in a phone WebView. |
| Open image editors (Qwen-Image-Edit-2511, FLUX.2 klein 4B, Apache-2.0) | Free licence, but need a GPU server: the photo would leave the phone. Out under the on-device rule. |
| "facely" (npm, single-portrait face mesh in the browser) | Tiny project (v0.0.14), conflicting MIT/ISC metadata, no likeness evidence. Not worth the risk over MediaPipe. |
| MediaPipe canonical face mesh alone (468-vertex mask with UVs) | A floating face mask: no ears, skull or neck, hard seam with the mannequin head. The MakeHuman head gives a whole, continuous human head for the same cost. |
| Selfie Multiclass segmenter (Apache-2.0) for face skin | 16 MB download for a small gain over sampling skin at landmarks. Kept as an option. |

## Known ceilings of this method (honest)

- The face is the photo: front and up to about 30 degrees it is clearly the player; beyond that the side of the face
  is a stretched copy of the cheek and the ear is template-generic. Profile views are not this method's strength.
- The photo's own lighting is baked in and is lit again by the scene; a strongly side-lit selfie will look side-lit.
- The mouth shape is the template's (closed); a smile with teeth is painted on, which reads fine from the front and
  flat from the side.
- Hair is a shell, not strands: short cuts work, volume (afros, long hair, braids) is approximated by thickness only.
