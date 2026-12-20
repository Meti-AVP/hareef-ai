# "Your face on the athlete": trial kit

Pipeline 7.1 of `d:\fotmob\hareef\docs\AVATAR_RESEARCH.md`: an image-edit model puts the player's head and hair on our
Blender athlete (head-and-shoulders crop), and a local face-recognition model scores how much it is him.

## What is here
- `refs/head_{light,dark}_{front,threequarter}.png`: the athlete's head and shoulders, rendered in Blender
  (`blender/avatar_refs.py`), 1024x1024. These are what the model edits.
- `face.mjs`: local identity score. YuNet (face detector, MIT) and SFace (face recognizer, Apache-2.0) from the OpenCV
  model zoo, run with onnxruntime-node. Photos never leave this computer for scoring.
- `trial.mjs`: runs every configured model on every reference, scores each result, writes `out/scores.json` and a
  contact sheet `out/_sheet.png`.

## How the score was checked (2026-12-19)
Public-domain official portraits, scored locally (`validate/`):

| Pair | Cosine |
|---|---|
| Same person, two different photos | 0.770 and 0.738 |
| Different people | 0.10 to 0.21 |

SFace's documented same-person threshold is 0.363, so the scorer separates the two cleanly.

## What "95%" can honestly mean
- **Pass rate:** the share of generated avatars that the face model judges to be the same person as the selfie (cosine
  above a threshold calibrated on our own photos). Target: 95% of avatars pass, with up to three automatic retries.
- **Match % shown to the player:** the avatar's score divided by the score between two real photos of the same person
  (his "ceiling"). Example: avatar 0.70 against a ceiling of 0.77 = 91% as close as two real photos of him. This is a
  real, explainable number; a raw "95% identical" is not something any model measures.

## To run the trial
1. Photos of a consenting adult (never a minor), in `in/`:
   - `selfie.jpg`: front-facing, good light, no glasses or cap, face filling about a third of the frame.
   - `check_1.jpg`, `check_2.jpg`: two other photos of the same person (used only for the score, never sent anywhere).
   - optional `other_1.jpg`...: photos of other adults (for the "different person" floor).
2. One of:
   - OpenAI: `OPENAI_API_KEY` and `AVATAR_OPENAI_MODEL` (the image model id exactly as the account lists it) in the environment.
   - Hugging Face: `HF_TOKEN` (free account) for the open Qwen-Image-Edit-2511 Space. The adapter discovers the Space's
     API on first run and may need one adjustment.
   - By hand: make results yourself in any web demo, save them as `manual/*.png`; they are scored like the rest.
3. `cd d:\fotmob\studio\avatar` then `node trial.mjs` (options: `--refs light_front,dark_front`, `--tries 3`).

The selfie is sent only to the provider whose key is set. Keys are read from the environment and never stored.
Before any player's photo is processed: the provider's written terms on under-18 photos and retention, guardian
consent in the app, and Egyptian counsel on PDPL 151/2020 (see section 4 of the research).
