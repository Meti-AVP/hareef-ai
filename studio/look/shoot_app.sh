#!/usr/bin/env bash
# Screenshots of "your player" (/avatar) and its Me tab row in the web preview, one browser per run, through heavy.sh.
#   bash d:/fotmob/studio/look/shoot_app.sh night|pearl|en | face <look> <id> | tone <look> <id> [pick] | notone <look> [pick] | noface <look>
# Output: d:/fotmob/studio/out/look/app/<look>_*.png  (shots.mjs; the demo sign-in first)
set -e
cd d:/fotmob/studio/photo
OUT=d:/fotmob/studio/out/look/app
SIGNIN="goto:/intro wait:1500 tap:intro-skip wait:1200 tap:intro-demo wait:2500"
L='window.__hareefLook.send'
# one persistent profile: night is the first launch (profile wiped), pearl and en are later launches (files cached)
PROF=D:/Temp/look-app-profile
[ "$1" = night ] && rm -rf "$PROF"
# later launches keep the browser's caches but start the app fresh (its stores live in localStorage)
FRESH="goto:/intro wait:800 eval:localStorage.clear()"
case "$1" in
  night)
    HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-night -- node shots.mjs --out $OUT --look night --profile $PROF $SIGNIN \
      goto:/avatar mark:open until:look-done@open wait:4500 "log:window.__hareefLook.state()" shot:night_open \
      "eval:$L({type:'yaw',deg:0})" wait:700 shot:night_front \
      "eval:$L({type:'yaw',deg:-40})" wait:700 shot:night_tq \
      tap:look-kit-hoops wait:2400 shot:night_kit_hoops \
      tap:look-kit-halves wait:2400 shot:night_kit_halves \
      tap:seg-hair wait:1800 tap:look-hair-curly_top wait:2600 shot:night_hair_curly_top \
      tap:look-hair-medium_curls wait:2600 shot:night_hair_medium_curls \
      "eval:$L({type:'stats'})" wait:400 "log:globalThis.__hareefLookStats" \
      tap:look-done wait:3500 "eval:document.querySelector('[data-testid=me-player3d]')&&document.querySelector('[data-testid=me-player3d]').scrollIntoView({block:'center'})" wait:900 shot:night_me
    ;;
  pearl)
    HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-pearl -- node shots.mjs --out $OUT --look pearl --profile $PROF $FRESH $SIGNIN \
      goto:/avatar mark:open until:look-done@open wait:4500 "log:window.__hareefLook.state()" shot:pearl_open \
      "eval:$L({type:'yaw',deg:0})" wait:700 shot:pearl_front \
      "eval:$L({type:'yaw',deg:-40})" wait:700 shot:pearl_tq \
      tap:look-kit-sash wait:2400 shot:pearl_kit_sash \
      tap:look-kit-gradient wait:2400 shot:pearl_kit_gradient \
      tap:seg-hair wait:1800 tap:look-hair-wavy_medium wait:2600 shot:pearl_hair_wavy_medium \
      tap:look-hair-slick_back wait:2600 shot:pearl_hair_slick_back \
      "eval:$L({type:'celebrate'})" wait:1700 shot:pearl_celebrate \
      tap:look-done wait:3500 "eval:document.querySelector('[data-testid=me-player3d]')&&document.querySelector('[data-testid=me-player3d]').scrollIntoView({block:'center'})" wait:900 shot:pearl_me
    ;;
  en)
    HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-en -- node shots.mjs --out $OUT --look night --lang en --profile $PROF $FRESH $SIGNIN \
      goto:/avatar mark:open until:look-done@open wait:4500 "log:window.__hareefLook.state()" tap:look-kit-chevron wait:2400 shot:en_kit \
      tap:seg-hair wait:1800 tap:look-hair-buzz wait:2400 shot:en_hair
    ;;
  face)
    # his face from his card photo: the public-domain test cut-out a1 put in the photo store, then the Face tab
    PUT="eval:localStorage.setItem('hareef-card-photo-v1',JSON.stringify({state:{art:{uri:window.__hareefTestPhotos[0].uri,at:'2026-12-20T00:00:00Z',bottom:window.__hareefTestPhotos[0].bottom}},version:0}))"
    HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-face -- node shots.mjs --out $OUT --look ${2:-night} --photos ${3:-a1} --profile $PROF $FRESH $SIGNIN "$PUT" \
      goto:/avatar wait:4000 tap:seg-face wait:20000 "log:window.__hareefLook.state()" "eval:$L({type:'yaw',deg:0})" wait:1200 shot:face_${2:-night}_tab \
      "eval:$L({type:'yaw',deg:-35})" wait:1200 shot:face_${2:-night}_tq tap:seg-kit wait:2000 "eval:$L({type:'yaw',deg:-20})" wait:1200 shot:face_${2:-night}_body \
      tap:look-done wait:4000 "eval:document.querySelector('[data-testid=me-player3d]')&&document.querySelector('[data-testid=me-player3d]').scrollIntoView({block:'center'})" wait:900 shot:face_${2:-night}_me
    ;;
  tone)
    # the skin-tone row on the Face tab: his test cut-out's measured tone preselected (auto), then his own pick
    PUT="eval:localStorage.setItem('hareef-card-photo-v1',JSON.stringify({state:{art:{uri:window.__hareefTestPhotos[0].uri,at:'2026-12-20T00:00:00Z',bottom:window.__hareefTestPhotos[0].bottom}},version:0}))"
    HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-tone -- node shots.mjs --out $OUT --look ${2:-night} --photos ${3:-a1} --profile $PROF $FRESH $SIGNIN "$PUT" \
      goto:/avatar wait:4000 tap:seg-face wait:20000 "log:window.__hareefLook.state()" "eval:$L({type:'yaw',deg:-15})" wait:1200 shot:tone_${2:-night}_auto \
      tap:look-tone-${4:-6} wait:1800 "log:window.__hareefLook.state()" shot:tone_${2:-night}_pick \
      tap:look-face-off wait:2500 shot:tone_${2:-night}_default_face
    ;;
  notone)
    # no card photo: the default tone preselected, and a pick without a photo
    HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-notone -- node shots.mjs --out $OUT --look ${2:-pearl} --profile $PROF $FRESH $SIGNIN \
      goto:/avatar wait:4000 tap:seg-face wait:2500 "log:window.__hareefLook.state()" shot:notone_${2:-pearl} \
      tap:look-tone-${3:-1} wait:1800 "log:window.__hareefLook.state()" shot:notone_${2:-pearl}_pick
    ;;
  noface)
    # no card photo: the Face tab sends him to make one
    HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-noface -- node shots.mjs --out $OUT --look ${2:-pearl} --profile $PROF $FRESH $SIGNIN \
      goto:/avatar wait:4000 tap:seg-face wait:2500 shot:noface_${2:-pearl}
    ;;
esac
