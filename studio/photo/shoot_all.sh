#!/usr/bin/env bash
# Every screenshot for the card-photo review in one heavy session (wrap it: bash heavy.sh photo-shots -- bash shoot_all.sh [what]).
#   what: measure | sheets | flow | reveal | all (default all)
cd "$(dirname "$0")"
what=${1:-all}
O=out/shots
INTRO="goto:/intro wait:1500 tap:intro-skip wait:1200 tap:intro-demo wait:2500"
if [ "$what" = measure ] || [ "$what" = all ]; then node measure_ref.mjs 2>&1 | grep -v "^\[console"; fi
if [ "$what" = sheets ] || [ "$what" = all ]; then
  node shots.mjs --out $O --look night --w 1400 --h 1130 --dpr 1 --photos a1,a2,b1,b2 'goto:/cards?photos=1&w=170' wait:7000 shot:sheet_night
  node shots.mjs --out $O --look pearl --w 1400 --h 1130 --dpr 1 --photos a1,a2,b1,b2 'goto:/cards?photos=1&w=170&bg=pearl' wait:7000 shot:sheet_pearl
  node shots.mjs --out $O --look night --w 900 --h 700 --dpr 2 --photos a2 'goto:/cards?photos=1&w=280' wait:6000 shot:big_night
fi
if [ "$what" = flow ] || [ "$what" = all ]; then
  for look in night pearl; do
    node shots.mjs --out $O --look $look --input b1 $INTRO shot:${look}_0_after_demo goto:/player-card wait:4000 shot:${look}_1_card_before \
      goto:/photo wait:6000 shot:${look}_2_pick input wait:600 shot:${look}_3_working wait:2500 shot:${look}_3b_working waitfor:photo-keep wait:1600 shot:${look}_4_result \
      tap:photo-keep wait:4500 shot:${look}_5_card_after
  done
fi
if [ "$what" = reveal ] || [ "$what" = all ]; then
  for look in night pearl; do
    node shots.mjs --out $O --look $look --input a1 $INTRO goto:/photo wait:6000 input wait:8000 tap:photo-keep wait:3000 \
      'goto:/reveal/post-1?at=60000' wait:9000 shot:${look}_6_reveal
  done
fi
if [ "$what" = big ] || [ "$what" = all ]; then
  node shots.mjs --out $O --look night --w 1420 --h 520 --dpr 1.5 --photos b2 'goto:/cards?photos=1&w=300&v=elite,scout,match,rising' wait:6000 shot:big_special_night
  node shots.mjs --out $O --look pearl --w 1420 --h 520 --dpr 1.5 --photos a1 'goto:/cards?photos=1&w=300&v=gold,silver,copper,elite&bg=pearl' wait:6000 shot:big_level_pearl
  node shots.mjs --out $O --look night --lang en --w 1420 --h 520 --dpr 1 --photos b1 'goto:/cards?photos=1&w=300&v=elite,scout,gold,match' wait:6000 shot:big_en_night
fi
