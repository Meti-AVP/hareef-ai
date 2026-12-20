# Direction, round of 2026-12-19 (evening)

The founder came back with five asks. This file is the shared brief for every agent working this round.
Reference images: `d:\fotmob\studio\ref\1219\` (read them before you design anything).
Pack-opening video frames: `d:\fotmob\studio\ref\pack_video\sheet_1..4.png` (2 frames per second of a 38 s clip).
Design contract that still applies: `docs/DESIGN.md` (glass rules, motion rules). Where this file disagrees, this file wins.

## 1. Nothing paid. Ever.
No paid API, no paid model, no subscription. Free and open source only, with licences that allow commercial use
(Apache-2.0, MIT, BSD, CC0, CC-BY). Non-commercial licences (InsightFace models, FLAME, MPI research licences, FLUX dev)
are out. Players are children, so the face feature must run on the device and send nothing anywhere.

## 2. The rating reveal is a pack opening (the "walkout")
He wants the moment the rating appears to feel like opening a pack in EA FC, with the same beats and rhythm as the
video he recorded. We match the choreography, the pacing and the emotional build; **we do not copy EA's art, card
frames, logos, "Team of the Year" staging, music or any trade dress**. Everything you see must be our own design.

Beats in the video (timestamps from the clip) and what each becomes in HAREEF:

| # | Video | HAREEF |
|---|---|---|
| 0 | (before the video) | A bottom sheet like `sikka_pack_sheet_white.png`: "your card box", a 3D box rendered in Blender, one line of copy, and a slide-to-open track ("اسحب لفتح الصندوق"). Sliding opens the box: lid lifts, light spills out. |
| 1 | 0-4 s: dark sci-fi tunnel, camera pushes in toward a lit mark at the end, a silhouette walks | A stadium players' tunnel (dark concrete, steel ribs, strip lights, haze), camera dolly toward the bright mouth, a silhouette walks ahead. Pre-rendered in Blender, portrait video. |
| 2 | 4-12 s: hanging banners swing in one at a time: position (RW), flag, league, club crest | Three banners, one at a time, each with a heavy swing and a haptic: **position** (e.g. "جناح أيمن · RW"), **governorate** (name + a drawn silhouette of it), **club or academy crest**. Banner cloth rendered in Blender; content composited in the app. |
| 3 | 12-13 s: cut to the stage; a wireframe light cage closes around a card | Cut to our stage: night stadium edge, floodlights, beams, haze. A cage of light lines assembles around the card, then breaks away. |
| 4 | 13-17 s: card shows stats first, rating counts up (56, 75, 82 ... 88), then the face appears | Same order: stats, then the Score climbs from the number he knew to the new one (one haptic per point), then his picture lands. Side pillars show position and club. |
| 5 | 18-24 s: the card spins and becomes a rarer card, rating counts again | Only when he earned a special family (see 3): the card spins, the family upgrade lands with a burst, the Score re-settles. |
| 6 | 24-38 s: the hero walks in, final hold | Final hold: card floating with its family animation; actions: share, see skills. Tap anywhere skips to the end at any time. |

## 3. Card families, chosen by the person
FC uses many card types with their own materials and animations (`fc_card_families.png`: white frosted frames with
gold trim and drawn petrol-green ornaments, animated snow, foil). Ours are our own designs. Families:

| Family | Who gets it | Material and motion |
|---|---|---|
| **Level** (common) | everyone, by Score band: 0-49 copper, 50-64 silver, 65+ gold | matte graphite face, metal rim in the band's metal; a slow specular sweep runs along the rim |
| **Rising · صاعد** | Score went up by 5+ since the last rating | pearl white frost, petrol green drawn ornaments, gold rim; gold motes drift up, ornaments catch light |
| **Match star · نجم الماتش** | analyst rated the match 4.5+ out of 5 | black glass, lime light only on the edges, slow beams behind the figure |
| **Scout's eye · عين الكشاف** | a club shortlisted him (an application reached "shortlisted") | deep petrol green, fine gold foil line-work; holographic foil that moves with the phone's tilt |
| **Hareef elite · حرّيف** | Score 80+ and analyst confirmed | black and gold, the light cage stays alive around the frame, sparse sparks |

Priority when several apply: Elite > Scout's eye > Match star > Rising > Level.

## 4. UX: simplicity, fewer things on a page
His words: "sometimes I open a page and find many things on it, even things written at the top; as UX it can be far
better; there are standards to set; we play on the world of simplicity." The arcone screens are the bar:
one decision per screen, one hero, one title, one short line, one primary button.

Rules for every screen:
- One job per screen and one primary action. Secondary actions go behind a single quiet control.
- Header: a title and at most one short supporting line. No eyebrow + title + subtitle + chips stacked above content.
- No number, badge or label shown twice on the same screen.
- Progressive disclosure: details live one tap deeper, not on the first view.
- Spacing on a 4 pt grid (8, 12, 16, 24, 32); at most 5 text styles visible on one screen.

## 5. Surfaces: edge light, not glow
His words: "some cards feel lit up and bright, not professional. Look at the arcone screens: the cards take reflection
only from the edges. Look at the tab bar image: it plays on the highlight from the sides."
- Cards are dark and matte; light lives on the **edges** (a thin rim highlight, brightest on the top/leading edge,
  fading along the sides), never as a coloured glow filling or haloing a card.
- Coloured glow is allowed only for a **selected** state, and then small and pooled at one end (the "2" pump column in
  `arcone_flow_a.png`: green light gathered at the bottom of the pill).
- On iOS 26 the Liquid Glass material already draws edge highlights; give it a dark tint so it reads matte.

## 6. White mode ("Pearl")
A second theme the user can switch to. Mood from `fc_card_families.png` (white frost, gold trim, drawn petrol-green
ornaments) and `sikka_pack_sheet_white.png` (white sheet, soft shadows, one green accent).
- Background pearl `#F3F1EC`, panels white with soft shadow and a gold hairline on the top edge.
- Ink `#0E1A17` (black with a little green), secondary `#4E5A56`, tertiary `#7F8984`.
- Signal (what lime is in the dark theme): petrol green `#0C4A44`, deeper `#083631`. Text on it: pearl `#F6F3EA`.
- Gold `#B8935A` (foil gradient `#E9D29A` > `#B8935A` > `#8C6A35`), used for trim, highlights and the paid tier.
- Drawn graphics: fine line ornaments (pitch geometry, arabesque line-work) in petrol green and gold at low contrast,
  used as backgrounds of heroes and cards, never behind body text.
- In code: `const { C } = useTheme()` gives the active palette; `C.lime` is the **signal** slot (lime in Night,
  petrol in Pearl), `C.plus` is the paid/gold slot. Never hard-code a colour.
