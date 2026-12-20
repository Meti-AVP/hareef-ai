# Direction, round B (2026-12-19 night)

The founder reviewed the walkout round with two references:
- `studio/ref/round_b/fc_cards.png`: EA FC promo cards (cut-out player photos, B&W for icons, ivory/gold/emerald frames).
- `studio/ref/round_b/arcone_fuel.png`: a dark arcone-style app, green CTA `#21A341` on near-black `#111410` panels.

## What he asked, and what we answer

| # | Ask | Answer |
|---|-----|--------|
| 1 | The card art must be the photo the player uploads, cut out, framed and filtered "exactly" like FIFA cards; card families, shapes and colours exactly like the reference. | **Card photo pipeline** (on-device, free) plus **card v2**. Layout grammar, photo treatment, colour richness and family system match the reference. Frame silhouette and ornament stay our own: no EA frame outline, no snowflake promo art, no EA marks. |
| 2 | Replace the "disgusting" mannequin with a very realistic human: FIFA-grade rig, world-class hair that moves, kits the player picks (FC-quality kits). | **Realistic human** from MPFB2 (MakeHuman for Blender, CC0 output; install approved by the user 2026-12-19). Blender renders and films reach the top bar. Live 3D on the phone uses the same body with hair cards and spring motion; we said plainly it cannot match console strand hair. Kits are our own designs in club colours (no manufacturer or club marks on the fabric). |
| 3 | Clubs section: each club is its own stadium, cinematic, a 3D crest; entering lights the stadium in the club colour; tap goes inside to see the needs and apply. | **Stadiums** (see below). |
| 4 | The circular transition is "disgusting". | Done: native iOS push and swipe-back, direction follows the language; takeovers fade (`src/ui/Iris.tsx`, `src/app/_layout.tsx`). |
| 5 | Night colour like the reference; Pearl glass with white text on light glass is unreadable ("ماتش جديد", "0:08"). | Done: Night signal `#21A341`, ink white on it, faint green in panels (`src/theme/palette.ts`). Glass with white content over imagery now gets a dimming tint and the regular variant on real Liquid Glass (`src/ui/Glass.tsx`, `DIM_TINT`). |

## 1. Card photo pipeline + card v2

**Pipeline (all on the phone; the photo never leaves it; users are minors, PDPL 151/2020):**
1. Pick a photo (or take one). Guide: chest-up, face the camera, plain light.
2. Detect face + landmarks (MediaPipe Face Landmarker, Apache-2.0, already in the avatar engine).
3. Cut out the person with clean hair edges (MediaPipe multiclass selfie segmenter, Apache-2.0, or another commercial-OK matting model run in the same WebView engine; no RMBG, no non-commercial weights).
4. Normalise framing like the reference: eyes level, the same head size and position on every card, shoulders cut at the bottom and faded into the card.
5. Grade per family: e.g. high-contrast B&W for the legend family, warm or cool grades for others, light from the edges only (rim), gentle clarity; never plastic skin smoothing.
6. Save a transparent PNG locally; the card, the pack and the walkout use it (`withAvatar` becomes a photo art source; `artFit: 'photo'`).

**Card v2:** rating + position top corner; extra positions as chips down the side; the photo; the name (a signature script for special families); six stats; flag-governorate-club row. Families keep `familyFor` but each gets a colourway as rich as the reference (ivory/gold/emerald, etc.) on our own frame shape and Egyptian geometric ornament. Copy and labels stay Arabic-first.

## 2. Realistic human

- Body: MPFB2 human (athletic young Egyptian male; a female variant later), realistic skin (Cycles SSS), eyes, brows, lashes.
- Rig: MPFB2 game-engine or Rigify rig; walk and stand poses from our own keys (no Mixamo download).
- Hair: strand hair (Blender curves, Principled Hair) in several styles common in Egypt (short fade, curly top, buzz, medium curls, wavy); motion on soft or long hair via simulation.
- Kits: our own designs (8+ templates: stripes, sash, hoops, plain, halves, gradient...) recoloured per club; real fabric detail (knit normal, seams, collar types, numbers). No sponsor, manufacturer or club marks on the cloth.
- Outputs: card stand-ins and hero renders, the walkout walker films re-rendered (Night now uses `#21A341` instead of lime; Pearl gold stays), and a glTF for the in-app avatar (body + hair cards + kit textures, under about 8 MB).

## 3. Stadiums

- Clubs list: each club is a night stadium exterior (one of about 6 architecture types: classic concrete bowl, modern LED skin, desert sandstone, coastal, compact club ground, big arena), lit in its colours, a 3D crest on the facade.
- Tap: the camera pushes in through the stadium; floodlights come on in the club colour; the club's needs (`lookingFor`, open opportunities) rise over the pitch; apply is one button.
- Cheap at runtime: per-club exterior still; per-type interior "dark" and "lit" renders where the app tints the lit pass and crossfades, plus a short push-in film per type if it pays off.

## Machine rules (drive C)

- Wrap every Blender run, expo export and headless-browser run in `bash d:/fotmob/studio/heavy.sh <label> -- <cmd>`: one heavy job at a time machine-wide; it refuses to start under 3 GB free on C.
- Write nothing to C. TEMP on `D:/Temp`; screenshot profiles in `D:/Temp/shots`; NVIDIA GLCache redirected to D.
- No Android export.

## The founder's pack video, beat by beat (`studio/ref/pack_video/sheet_1..4.png`, 40 s)

1. Dark tunnel, camera dollies forward; a silhouette walks away down the tunnel.
2. Four pennant banners drop one at a time, camera close, each swings: position, nation flag, league, club (the last seen from the side with the corridor of banners behind).
3. Cut to the stage: a card outline drawn as a triangulated mesh of light lines builds up, then the card fills solid.
4. Stats and the small flag/club row appear first; then the rating counts up (56 → 88) while the camera pulls back and reveals the stage (side screens, spotlights, haze); a figure dances at the side.
5. The player's photo lands on the card; the side screens show rating + position and flag + club.
6. The card spins; a halo of light flares round it; it becomes a higher family; the rating counts up again (86 → 96).
7. The player himself walks in from the foreground and celebrates beside the card; final hold on both.

FC 26/27 practice (fan guides, Dec 2026): the full walkout only plays for big pulls (86+); mid pulls get a shorter "board" reveal; low tiers skip the show. FC 27 lets the player interact during the walkout.

## Rules for every agent this round

- Read first: this file, `docs/DESIGN.md`, `docs/DIRECTION_1219.md`, `studio/LOOK.md`. Theme API: `useTheme()` / `makeStyles()` from `@/theme`; slots in `src/theme/palette.ts` (`C.lime` is the signal: green `#21A341` in Night, petrol in Pearl; `C.plus` gold; `C.onImage*` for marks over film/photos). Glass: `src/ui/Glass.tsx` (`onImage`, `onLight`).
- Only free tools and assets with licences that allow commercial use; record every source and licence in `studio/SOURCES.md`. Nothing paid, no API keys. Excluded: InsightFace, FLAME/MPI, DECA/EMOCA, RMBG (non-commercial), FLUX-dev, Mixamo downloads (needs an account), Google Gemini/Vertex.
- People's photos: the app's users are minors; photos stay on the phone, never uploaded. For tests use only the public-domain set in `studio/avatar/validate/`. Never fetch other people's photos.
- No EA art or trade dress: no FC frame outline, no promo motifs (snowflakes, "Team of the Year"), no EA/league logos, no EA music. Our own frames, ornament (Egyptian geometric), stage architecture. Real Egyptian club crests are allowed (demo only, already in the app).
- Never reuse or show anything from the old app (not part of this repo).
- Drive C is nearly full: write nothing to C. `export TEMP=D:/Temp TMP=D:/Temp`. Blender: `export BLENDER_USER_RESOURCES=D:/fotmob/tools/blender-user` (keeps config, extensions and MPFB2 data on D). NVIDIA GLCache is redirected by `studio/blender/walkout_run.sh`; copy that pattern.
- Wrap EVERY Blender run, headless-browser screenshot run and export in `bash d:/fotmob/studio/heavy.sh <label> -- <cmd>` (one heavy job machine-wide; refuses under 3 GB free on C). Never run `expo export` (the lead does the one final export). No Android anything.
- The web preview runs at http://localhost:8088 (lead keeps it up). Screenshot with `node d:/fotmob/studio/app.mjs --out <dir> --look night|pearl goto:/intro wait:1500 tap:intro-skip wait:1200 tap:intro-demo wait:2500 goto:/<route> ... shot:<name>` (the intro steps sign in the demo player Youssef). Look at every screenshot yourself before calling anything done, in both looks.
- `npx tsc --noEmit -p .` in `d:/fotmob/hareef` must be clean for your files. Other agents edit other files in parallel: stay inside your ownership list; if you must touch a shared file (`src/ui/*`, `src/theme/*`, `src/store/*`), keep the change additive and small and name it in your report. Ignore tsc errors that come from files another agent owns mid-edit.
- UX bar: arcone simplicity (`studio/ref/round_b/arcone_fuel.png`): one decision per step, little text, light only from edges, Arabic-first copy in Egyptian dialect, RTL correct.
- Report back: what you built, file list, screenshot paths (contact sheets), what is still weak, honestly.
