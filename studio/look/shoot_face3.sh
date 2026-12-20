#!/usr/bin/env bash
# All the engine shots for face_sheet3.mjs in one browser run (through heavy.sh): the eight skin swatches on the body in
# both looks; the four validation faces with the swatch their photo measured, both looks, front and three-quarter,
# with the edge check (ΔE) for each; the default head; an override; buzz before/after; the default Me stills.
#   bash d:/fotmob/studio/look/shoot_face3.sh <outdir under out/>
set -e
cd d:/fotmob/studio/look
D=${1:-k1}
rm -rf out/$D; mkdir -p out/$D
B='state:{"framing":"body","frame":{"top":0.04,"bottom":0.97}}'
Z='state:{"framing":"head","frame":{"top":0.02,"bottom":1.5}}'
ZH='state:{"framing":"face","frame":{"top":0.1,"bottom":1.45}}'
S=()
for L in night pearl; do
  S+=("state:{\"look\":\"$L\"}" "$B" yaw:-20 wait:1500)
  for i in 0 1 2 3 4 5 6 7; do S+=(tone:$i wait:400 shot:sw_${L}_${i}_body); done
  S+=("$Z" yaw:-20 wait:1500)
  for i in 0 1 2 3 4 5 6 7; do S+=(tone:$i wait:400 shot:sw_${L}_${i}_head); done
  S+=(tone:auto wait:300)
done
for L in night pearl; do
  S+=("state:{\"look\":\"$L\"}" "$Z" wait:800)
  for id in a1 a2 b1 b2; do
    S+=(face:$id yaw:0 wait:800 edge:${id}_${L}_front shot:${id}_${L}_front yaw:-35 wait:800 edge:${id}_${L}_tq shot:${id}_${L}_tq)
  done
  S+=(face:off yaw:0 wait:800 edge:base_${L}_front shot:base_${L}_front yaw:-35 wait:800 edge:base_${L}_tq shot:base_${L}_tq)
  # the default head in the swatches the faces took (the baseline of "what his face adds" at the edge)
  for t in 1 5; do S+=(tone:$t yaw:0 wait:600 edge:base${t}_${L}_front yaw:-35 wait:600 edge:base${t}_${L}_tq); done
  S+=(tone:auto wait:300)
done
# his pick over the auto one, with a face (b1 measured Fair; he picks Light brown), then back to auto
S+=('state:{"look":"pearl"}' face:b1 yaw:-20 wait:800 shot:b1_auto_pearl tone:5 wait:400 shot:b1_pick5_pearl tone:auto wait:300 face:off)
# buzz before / after (cards trimmed away)
S+=('state:{"look":"night","hair":"buzz"}' "$ZH" yaw:-15 wait:1500)
S+=('tune:{"trim":{"style":"buzz","core":true,"opacity":1}}' wait:300 shot:buzz_before_night 'tune:{"trim":{"style":"buzz","minY":99,"core":false}}' wait:300 shot:buzz_after_night)
S+=('state:{"look":"pearl"}' wait:600 'tune:{"trim":{"style":"buzz","core":true,"opacity":1}}' wait:300 shot:buzz_before_pearl 'tune:{"trim":{"style":"buzz","minY":99,"core":false}}' wait:300 shot:buzz_after_pearl)
# the default Me stills (no photo, default tone), from a fresh page
S+=('state:{"look":"night","hair":"fade_crop","framing":"body","frame":{"top":0.1,"bottom":0.6}}' reload advance:1 wait:1200 still:still_night,bust,night still:still_pearl,bust,pearl stats)
node tone_test.mjs --json out/$D/tone_measure.json > out/$D/tone_test.txt
EDGE_LOG=out/$D/edge.jsonl HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-face3 -- node page_test.mjs --out out/$D 'state:{"hair":"fade_crop"}' advance:2 wait:1500 "${S[@]}" 2>&1 | tee out/$D/run.log
