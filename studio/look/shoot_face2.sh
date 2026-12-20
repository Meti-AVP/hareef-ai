#!/usr/bin/env bash
# All the engine shots for face_sheet2.mjs in one browser run (through heavy.sh): the four validation faces in both
# looks, front and three-quarter, with the edge check (ΔE) for each; seams; fade_crop and Night light before/after.
#   bash d:/fotmob/studio/look/shoot_face2.sh <outdir under out/>
set -e
cd d:/fotmob/studio/look
D=${1:-h1}
rm -rf out/$D; mkdir -p out/$D
Z='state:{"framing":"head","frame":{"top":0.02,"bottom":1.5}}'
ZS='state:{"framing":"head","frame":{"top":-0.5,"bottom":2.1}}'
ZH='state:{"framing":"face","frame":{"top":0.1,"bottom":1.45}}'
OLD='tune:{"light":{"night":{"fill":["#B9C6BF",0.08,[2.4,1.4,2.2]],"rimL":["#EEF4FF",5.5,[-2.6,2.4,-2.6]],"rimR":["#DDF7E4",5.0,[2.8,2.0,-2.4]],"skinRim":1}}}'
NEW='tune:{"light":{"night":{"fill":["#B9C6BF",0.45,[2.4,1.4,2.2]],"rimL":["#EEF4FF",3.6,[-2.6,2.4,-2.6]],"rimR":["#DDF7E4",3.3,[2.8,2.0,-2.4]],"skinRim":0.6}}}'
S=()
for L in night pearl; do
  S+=("state:{\"look\":\"$L\"}" wait:500)
  for id in a1 a2 b1 b2; do
    S+=(face:$id yaw:0 wait:800 edge:${id}_${L}_front shot:${id}_${L}_front yaw:-35 wait:800 edge:${id}_${L}_tq shot:${id}_${L}_tq)
  done
  S+=(face:off yaw:0 wait:800 edge:base_${L}_front shot:base_${L}_front yaw:-35 wait:800 edge:base_${L}_tq shot:base_${L}_tq)
done
# seams, close
S+=("$ZS" 'state:{"look":"night"}' face:b2 yaw:-50 wait:1200 shot:seam_b2_night face:b1 wait:500 shot:seam_b1_night)
S+=("$OLD" wait:300 shot:ear_before "$NEW" wait:300 shot:ear_after)
S+=('state:{"look":"pearl"}' wait:500 shot:seam_b1_pearl face:a2 yaw:-20 wait:900 shot:seam_a2_pearl)
# Night three-quarter before (old light)
S+=("$Z" 'state:{"look":"night"}' face:b1 yaw:-35 wait:1200 "$OLD" wait:300 shot:tq_before "$NEW" wait:300)
# fade_crop before / after
S+=(face:off "$ZH" yaw:-15 wait:1200)
S+=('tune:{"trim":{"style":"fade_crop","core":true,"opacity":1}}' wait:300 shot:fade_before_night 'tune:{"trim":{"style":"fade_crop","minY":1.772,"core":false,"opacity":1}}' wait:300 shot:fade_after_night)
S+=('state:{"look":"pearl"}' wait:600 'tune:{"trim":{"style":"fade_crop","core":true,"opacity":1}}' wait:300 shot:fade_before_pearl 'tune:{"trim":{"style":"fade_crop","minY":1.772,"core":false,"opacity":1}}' wait:300 shot:fade_after_pearl)
S+=('state:{"look":"night","hair":"buzz"}' wait:1000 shot:buzz_night)
EDGE_LOG=out/$D/edge.jsonl HEAVY_GB=2 bash d:/fotmob/studio/heavy.sh look-face2 -- node page_test.mjs --out out/$D 'state:{"framing":"head","hair":"fade_crop"}' "$Z" advance:2 wait:1500 "${S[@]}"
