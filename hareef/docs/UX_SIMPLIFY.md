# UX_SIMPLIFY: حرّيف, less on every screen, light only on the edges

Owner: UX / creative direction. Status: spec, ready to build. Date: 2026-12-19.
Scope: every screen in `src/app`, the kit in `src/ui`, the feature parts in `src/features`, and the Pearl look.
This doc changes no code. Each change names the component, file or testID it touches, so it can be built as written.

Evidence: screenshots of the running web preview (390 x 844, Night unless marked Pearl) in `d:\fotmob\studio\out\ux_audit\`.
Contact sheets:

| Sheet | What is on it |
|---|---|
| `_sheet_1_entry_tabs.png` | intro, auth, setup, Home, Opportunities, Clubs |
| `_sheet_2_details_flows.png` | club, opportunity, apply, applications, application, upload, tagging, video, reveal |
| `_sheet_3_me_progress.png` | Me, Skills, player card, Levels, Report |
| `_sheet_4_account_misc.png` | Plus, checkout, settings, notifications, assistant, guardian |
| `_sheet_5_lit_vs_ref.png` | the lit screens beside the arcone and tab-bar references |
| `_sheet_6_pearl_now.png` | Pearl as it renders today, beside the sikka and FC references |

Note: the kit was being edited while this audit ran (Surface, Buttons, Glass, TabBar, Stage, Bits at about 12:00 to 12:05).
This doc describes the kit after those edits. In that kit:
- `Panel` `glow` / `glowIntensity` are deprecated and ignored.
- `Panel` already draws a gradient rim.
- The `TabBar` lens already has a side rim.

Shot `31_skills_s4` is blank (the preview server restarted while it was taken). Ignore it.

Priority:
- **P0**: the founder sees it in the first minute, or it breaks a rule in section 1. Build first.
- **P1**: visible quality. Build in the same pass if possible.
- **P2**: polish and debt.

---

## 0. The diagnosis

1. **Every screen says things twice.** Some examples:
   - Days left appear in a hero Tag and again in a Fact.
   - 1907 appears in a Tag and again in a Fact.
   - Me shows the Score at 76 pt and again in a 36 pt ring.
   - The application says 28% and then 72%.
   - Levels repeats its own ladder.
   - Tagging says "4 players" in a chip and again in the subtitle.
2. **Headers are stacks.** They pile eyebrow, title, subtitle, chips, stats and quota lines on top of each other. On Home, Opportunities and Clubs, the first 260 pt is meta, not content.
3. **Cards are filled with light instead of edged with it.** Three things do it:
   - `ClubArt` paints the club colour across the card and puts a coloured `Glow` on top.
   - `LitCrest` adds a halo 2.56 times the crest's size.
   - About 30 more `<Glow>` and lime shadows sit on things that are not selected.

   The arcone references and the tab bar do the opposite: matte black body, a thin rim brightest at the top-leading corner, colour only where something is selected.
4. **There are too many type sizes.** About 150 raw `fontSize:` overrides sit outside `TYPE`, which gives 15 or more visible sizes. The eye reads that as noise.
5. **Pearl is half wired.** Eleven files build their colours once at module load, so they stay Night in Pearl. Text on imagery uses `C.text`, which is ink in Pearl and disappears on dark images. Me's dark stage shows as a hard black rectangle on pearl.

---

## 1. Global standards (rules for every screen)

### 1.1 Header patterns

Pick exactly one pattern per screen. Anything not listed in a pattern does not go in the header.

| Pattern | Used on | Header content | Numbers |
|---|---|---|---|
| **A. Tab root** | Home, Opportunities, Clubs | Title, plus at most **one** `GlassCircle` on the trailing side. No stats, pills, quota lines, subtitles or avatars. Filters (`Segmented` / `Chip` row) are the first content row, not part of the header. | Row starts at safe-area top + 8, row height 44. Title is `display` (32/46); Home uses `title` (24/36) for the greeting. `GlassCircle` is 44. Title to first content: 16. |
| **B. Pushed detail with hero** | club, opportunity, application, video, player card, Plus | Floating back `GlassCircle` at top-leading, plus at most **one** action `GlassCircle` at top-trailing. The second action is an "ellipsis" overflow when there is more than one. The hero carries **no Tags and no text**, only the crest or object. Under the hero: `title` (one line, wraps to 2 at most), then **one** `sub` line, then content. | Circles: top inset + 8, side 16. Hero height 300 to 340. Hero to title: 20. Title to sub: 4. Sub to content: 16. |
| **C. Utility** | applications, notifications, settings, levels, report, assistant, guardian | `TopBar` with back and a `label`-weight title, plus at most one `right` action. An optional single `sub` line under the bar is allowed only when it carries the screen's one status. | `TopBar` is 44 high. Bar to content: 16. |
| **D. Stage** | setup, upload, tagging, apply, checkout, Me, Skills | Hero: at most **one** `topLabel`. Panel: `StepDots`, `heading` title, **one** subtitle line. `chips` are answers already given (breadcrumbs), never information. At most 3 chips visible; older ones scroll. | As in `src/ui/Stage.tsx` (Panel r38, inset 8). Subtitle: 60 characters at most. |

Header copy:
- Titles are 28 characters at most in Arabic. Subtitles are one sentence of 60 characters at most.
- Use Egyptian Arabic. English is sentence case. Digits are Western.
- No "eyebrow + title + subtitle" stacks, ever. If the eyebrow matters, it becomes the subtitle.

### 1.2 Type roles

Only these styles, all from `TYPE` in `src/theme/index.ts`. **At most 5 roles visible on one screen state** (the `num*` group counts as one).

| Role | `TYPE` | Use for | Limit |
|---|---|---|---|
| Screen title | `display` 32/46 semibold | Tab-root titles only | 1 |
| Detail title | `title` 24/36 semibold | Pattern B title, Home greeting, Pearl hero line | 1 |
| Section / step | `heading` 20/31 medium | Stage titles, `SectionHead` | Any |
| Item | `label` 16/25 medium | Row titles, button labels, card names | Any |
| Reading | `body` 15/25 regular | Paragraphs (3 lines max before "اقرا أكتر") | Any |
| Support | `sub` 13/21 regular | The one line under a title or item | 1 per item |
| Tag / unit | `cap` 11.5/17 medium | Units, tags, small meta, badges | Any |
| Decor label | `track` 11/16, +3.2 | One Latin tracked label (e.g. `TALENT · LV 4`) | **1 per screen** |
| Numbers | `numXL` 76, `numL` 52, `numM` 34, `numS` 22 | Scores, counts, prices | One number per fact |

Remapping the raw `fontSize:` values in `src/app` and `src/features` (P1). They go to `Txt` with a `TYPE` role:

| Raw size (count) | Becomes |
|---|---|
| 9, 9.5, 10, 10.5 (about 27) | `cap`. **Nothing renders below 11 pt.** |
| 11, 12.5, 13 (about 18) | `sub` or `cap` (by weight) |
| 14.5, 15, 15.5 (about 45) | `body` (regular) or `label` (medium) |
| 16, 17 (about 17) | `label` |
| 19, 20 (about 6) | `heading` |
| 22 | `numS` |
| 28 to 36 | `numM`; inside a ring of 64 or less use `numS` |
| 40 to 52 | `numL` |

Worst files: `features/video/reveal/Reveal.tsx` (15 overrides), `app/report.tsx` (10), `features/me/PlayerCard.tsx` (9), `features/me/Feet.tsx` (7), `app/checkout.tsx` (7), `app/apply/[id].tsx` (7).

Exceptions: `Reveal` and the card faces (`features/card/*`) are cinematic surfaces. They may keep their own scale, but it must be defined once in that module, not inline.

### 1.3 Spacing and radius

- **Spacing grid:** 4, 8, 12, 16, 20, 24, 32, 48. No other values.
- **`PAD` 18 becomes 20** in `src/theme/index.ts` (P1). 18 is off the grid, and arcone's gutters are 20.
- `GAP` 12 stays.
- Between sections: 24. `SectionHead` has `marginTop: 28` in both `features/opps/parts.tsx` and `features/me/bits.tsx`; it becomes 24.
- Two `SectionHead` components exist (in opps and in me). Merge them into one kit component (P2).
- Title to sub: 4. Sub to content: 16. Inside a `Panel`: 20 (already the default). Inside a `Well`: 14 becomes 16 (P2).
- **Radius map (P2):**
  - Tag / chip: pill
  - `Well` / `RowTile`: 20
  - Scroll cards (tiles, rows on art): 28
  - `Panel` / hero / Stage panel: 36
  - Buttons: pill
  - Nested surfaces: inner radius = outer radius minus padding.

### 1.4 Above the fold

On a 390 x 844 screen, above the fold is everything above the tab bar or `PinnedBar`. A "block" is anything with its own surface or its own heading.

| Screen kind | Max blocks above the fold, header included |
|---|---|
| Tab root | **4** |
| Pushed detail | **3**: hero, title block, one content block (the `PinnedBar` does not count) |
| Stage step | hero + panel (the panel holds **one** question) |

### 1.5 One primary action

- **One `LimeButton` per screen state**, in any tone. This includes a `LimeButton` inside a `PinnedBar` and the Stage `cta`.
- Tab roots may have **zero**. There, the primary is the one emphasised card, and it is tapped as a whole.
- `tone="plus"` is allowed only where paying *is* the screen's job: `plus.tsx`, `checkout.tsx`, and the locked state of `report.tsx`. Anywhere else, a Plus upsell is a quiet row with `PlusTag` and a chevron.
- `WhitePill` is allowed only on imagery (hero), and it counts as a secondary action.
- The CTA never moves between steps. Only its label changes (see 1.10).

### 1.6 Secondary actions

- **At most 2 visible secondary actions** per screen: a header `GlassCircle` and one `GlassPill` or quiet text link.
- More than that goes behind an **ellipsis `GlassCircle`**. It opens a new kit `ActionSheet` (P1), built on the `ConfirmSheet` sheet shell in `src/ui/ConfirmSheet.tsx`.
- **Destructive actions never sit at the first level**: delete video, cancel application, erase data. They live in the ellipsis menu or at the bottom of Settings, and always confirm with `ConfirmSheet`.

### 1.7 Say it once

- Each fact appears **once** per screen state: a number, a date, a status, a name.
- If the hero shows it, the body does not, and the reverse.
- **No `Tag` on heroes.** The title and sub carry what the tags carried.
- A `Stage` chip may not repeat the subtitle.

### 1.8 Empty states

Use `EmptyState` (`features/opps/parts.tsx`):
- object render (96 pt)
- `heading`
- one `body` line, 2 lines at most
- at most one `LimeButton`, and only if that action fixes the emptiness

Rules:
- No `Panel` around it.
- Centre it in the remaining space.
- Ornament only in Pearl, at 0.08 (see 4.4).

### 1.9 DEMO controls

- One per screen at most.
- Only in `PinnedBar` `above`, or in the Stage `footer`.
- Style: `cap` text, 1 pt dashed line at `C.lineStrong`.
- Never lime, and never shaped like a button.
- `DemoControl` / `DemoTag` already exist; this fixes their placement only.

### 1.10 Motion between steps

| Thing | Spec |
|---|---|
| Stage hero | Cross-dissolve over `dur.slow` (520 ms). Zoom 1.04 to 1 over `dur.cine` (today 1.06; makes it calmer). |
| Stage content | Slides 24 pt (today 34) with `spring.flow`, direction follows RTL. |
| Stage CTA | Never moves. The label cross-fades over `dur.fast` (180 ms). |
| `StepDots` | Width 6 to 18 animates with `spring.snap`. Today it jumps (P2). |
| Lists | `Rise` stagger `STAGGER` 55 ms, **capped at 5 items**. Later items appear without delay. |
| Push / back | `irisPush` / `irisBack` as today. |
| Loops | Only for the single thing being waited on (upload progress, checkout wait), and on card families. Nothing else breathes. |
| Glass | Transforms only, never opacity (existing rule). |

---

## 2. Surfaces: light on the edges, matte everywhere else

### 2.1 What "lit" means, and the rule

The founder's words: cards look "منوره وطالعه… مش احترافيه". In the references:
- The body is matte near-black.
- A thin rim is brightest at the top-leading corner (cards) or along the sides (capsules, as in the tab-bar image).
- Colour appears only on a selected thing, pooled at one end.

**Testable rule:**
- No coloured fill above α 0.12 covers more than 25% of an element's area.
- Exceptions: `LimeButton`, `WhitePill`, the selected white `Chip`, and imagery (renders, photos, crests).
- No coloured shadow anywhere: `shadowColor` is `#000` or `C.shadow`.
- `<Glow>` is used only through the allowlist in 2.6.

### 2.2 Inventory of lit surfaces

| # | Surface | File | What lights it today | Fix | P |
|---|---|---|---|---|---|
| L1 | `ClubArt` (Home "For you" tiles, `FeaturedOpp`, `ClubTile` x22, heroes of club / opportunity / application / apply) | `features/opps/ClubArt.tsx` `ClubArt` | Club-tint fill under `CARD_ART_MASK` (opacity = lit x art) plus `<Glow color={tint} intensity={glow*0.55} spread={1.15}>` | **Matte recipe in 2.3.** Graphite ribs. No `Glow`. The club colour moves to rim stop 0 (2.4 "Club rim"). The `glow` prop is deprecated and ignored, like `Panel`. | **P0** |
| L2 | `LitCrest` aura | `ClubArt.tsx:21`. Used by `FeaturedOpp` (112, spread 1.45), `ClubTile` (86), `OppRow` (48), applications cards, club hero | `CLUB_AURA` halo image, `AURA_SCALE` 2.56 | Remove the aura. Plain crest image only. In Pearl, an optional 1 pt keyline circle at `C.line`. | **P0** |
| L3 | Home hero | `app/(tabs)/index.tsx` `ART = art_stripes_lime.webp` | Lime ribs full-bleed | Graphite ribs (same mask, `#3A3A3F` at 0.55). Lime only on rim stop 0 and the dot before the `track` label. | **P0** |
| L4 | Unread notifications | `app/notifications.tsx` (`Well selected` per unread row) | Lime pool on every unread row | Plain row plus an 8 pt `C.lime` dot at the leading edge. "Selected" is not "unread". | **P0** |
| L5 | `LimeButton` shadow (Night) | `ui/Buttons.tsx` `limeShadow` (lime 0.18, r12, y4) | Lime haze under every primary | Night: no shadow; use a top rim of white 0.35 to 0, 1 pt. Pearl: keep a petrol shadow at 0.16. | P1 |
| L6 | iOS 26 selected `Well` tint | `ui/Surface.tsx` `Well` (`withAlpha(glow, 0.16/0.12)`) | Whole well tinted, plus a pool | Remove the tint. Keep the bottom pool only (2.5). | P1 |
| L7 | Plus hero | `app/plus.tsx` `ART_STRIPES_PLUS` | Yellow ribs full-bleed | Matte ribs plus the MEDAL render. Gold rim stop 0 at 0.60. | P1 |
| L8 | Player card | `features/me/PlayerCard.tsx`, `app/player-card.tsx` (Glow center 0.3) | Lime rim frame, stripes 0.6, Glow under the card | Hand off to the card families: family rim, no Glow under the card. | P1 |
| L9 | Guardian | `app/guardian.tsx` (Glow center 0.36 behind the shield; panel Glow 0.22; `ringLit` lime shadow 0.8 r16 at :298); `features/arrival/ConsentTimeline.tsx:87` (`lit` shadow 0.65 r9) | Three light sources on one screen | Remove all of them. The current step is a 10 pt `C.lime` dot. | P1 |
| L10 | Level ring | `features/me/LevelRing.tsx:67` (Glow 0.5 on the current node) | Lime halo | Filled 10 pt lime node, no halo. | P1 |
| L11 | Intro mark | `app/intro.tsx:193` | Glow behind the mark | Remove. The mark sits on matte. | P1 |
| L12 | Arrival | `app/auth.tsx:176-184` (3), `features/arrival/AuthParts.tsx` (5), `Keypad.tsx` (1), `YearWheel.tsx` (1) | Glows at the screen foot and behind keys | Remove. A selected year or channel uses the kit `selected` pool. | P1 |
| L13 | Locked padlocks | `features/me/Locked.tsx` (2) | Glow behind the lock | Remove. | P1 |
| L14 | Lime used as body text | `features/opps/parts.tsx` `FitLine` (via `TONE`); application "الخطوة الجاية"; settings guardian `LinkRow subColor`; levels "انت هنا"; Me nameplate level `track` in `C.lime` | Lime words everywhere read as "lit" | `C.text2` plus a 6 pt lime dot before the line. Lime text is allowed only on a selected control's label. | P1 |
| L15 | Me "strongest skills" | `app/(tabs)/me.tsx` (first `Well` `selected`) | Pool on something that is not a choice | No `selected`. The top skill gets the 6 pt dot. | P1 |
| L16 | Rest | `features/me/Feet.tsx`, `features/opps/Checklist.tsx`, `features/opps/SendMoment.tsx`, `app/report.tsx` (Glow plus at 316), `features/me/bits.tsx` (2), `features/opps/parts.tsx` (1) | Small glows | Remove. | P2 |
| L17 | Checkout wait | `app/checkout.tsx` (breathing Glow plus 0.42) | It is the one waiting thing, so it may breathe | Lower to 0.28. | P2 |
| L18 | Position picker | `features/arrival/PitchPicker.tsx:124` (ring shadow 0.7) | Lime shadow | Remove; use the selected pool. | P2 |
| L19 | `Stage` `glow` prop | `ui/Stage.tsx:78,208` (passes `glow` to `Panel`, which ignores it) | Nothing (dead prop) | Delete the prop. | P2 |

### 2.3 Matte fills (Night)

| Surface | Fill |
|---|---|
| `Panel` | Vertical gradient `C.panelTop #151517` to `C.panelBot #0C0C0D` (as today) |
| `Well` | `#0C0C0D`. `wellUp` is `#141415`. Inner top hairline: white 0.10 (as today). |
| `ClubArt` (matte) | Base `#0B0B0C`. Rib layer: `CARD_ART_MASK` filled `#3A3A3F` at opacity 0.55 (replaces the club tint). Settle gradient: bottom 45% to `#0B0B0C` at 0.92, so text sits on near-black. No `Glow`. |
| Home hero art | Same as `ClubArt` matte. Ship `art_stripes_graphite.webp` from the studio, or reuse the mask. |
| `Glass` fallback | `rgba(24,24,27,0.64)` + `expo-blur` intensity 40, tint dark (as today) |
| Floating docks (tab bar, `PinnedBar`) | Shadow `#000` 0.5, r24, y12. **The only shadows in Night.** |

### 2.4 Rim recipes

All rims are drawn as a 1 pt gradient border:
- an outer `LinearGradient`
- an inner view inset by 1 pt that carries the fill

Use 1 pt, not `hairlineWidth` (0.33 pt on 3x disappears). Heroes get 1.5 pt.

**RTL:** mirror the x of start and end (x becomes 1 - x). The light always comes from the top-*leading* corner. `Panel` `rimAxis` already does this; copy it.

| Recipe | Use on | Axis (LTR) | Stops (Night: white α; Pearl: gold `rgba(184,147,90,α)`) | Positions |
|---|---|---|---|---|
| **Top rim** | `Panel`, `RowTile`, cards, Stage panel | start `{0,0}`, end `{0.85,1}` | Night 0.26, 0.09, 0.04, 0.07. Pearl 0.55, 0.20, 0.06, 0.14. | 0, 0.30, 0.62, 1 |
| **Side rim** | Capsules: `TabBar` body, `GlassPill`, `PinnedBar` dock, `Segmented` track | start `{0,0.5}`, end `{1,0.5}` | Night 0.30, 0.08, 0.03, 0.08, 0.20. Pearl 0.70, 0.22, 0.06, 0.22, 0.45. | 0, 0.18, 0.50, 0.82, 1 |
| **Club rim** | `ClubArt` tiles, `FeaturedOpp`, club / opp / application / apply heroes | as Top rim | Stop 0 = `withAlpha(clubTint, 0.70)`, then white 0.08, 0.03, 0.06. Pearl: stop 0 = `withAlpha(clubTint, 0.55)`, then gold 0.20, 0.06, 0.14. | 0, 0.30, 0.62, 1 |

Today's `Panel` stops `[C.rim, rim x 0.35, C.rimSoft, rim x 0.28]` match the Top rim. Keep them.

**New kit helper (P0, needed by L1):**
- `Rimmed` in `src/ui/Surface.tsx`: `{ recipe: 'top' | 'side' | 'club', tint?, radius, width = 1, children }`.
- It is the gradient-border wrapper that `Panel` already has inside it, pulled out so `ClubArt`, `ClubTile`, `FeaturedOpp` and the player card can use it.

### 2.5 Where a coloured glow may pool

Only on the **one selected item in a group**. Examples:
- the chosen `Well` / `RowTile`
- the chosen plan
- the active `Segmented` option (only if it is not already a white chip)
- the chosen position on `PitchPicker`
- the year in `YearWheel`

Spec (the kit `Well selected` already does this):
- `Glow from="bottom"`
- centre (50%, 112%), rx about 45%, ry about 53%
- α stops 0.34, then 0.095 at 0.55, then 0 (Night). Pearl peak 0.18.
- colour `C.lime`, or `C.plus` in the paid flow only
- plus a 1 pt border at white 0.18 (Night) or petrol 0.45 (Pearl)

Never pool on:
- unselected items
- `Panel`s
- heroes, crests or icons
- text or buttons
- the screen background
- more than one item per group

### 2.6 `Glow` allowlist

`<Glow>` may appear only in:
1. `src/ui/Surface.tsx`: `Well` / `RowTile` `selected`
2. The single waiting element (checkout wait, upload processing), at 0.28 or less, breathing
3. `features/video/reveal/*`: the walkout and reveal cinematic
4. `features/card/*` and the pack-opening sheet: card families

Everything else in the list in 2.2 is removed.

### 2.7 iOS 26 Liquid Glass and the fallback

| Surface | iOS 26 (`expo-glass-effect` `GlassView`) | Fallback (iOS below 26, Android, web) |
|---|---|---|
| `Panel` | `glassEffectStyle="regular"`, `tintColor rgba(12,12,14,0.62)` (today 0.52; darker, so it reads matte). No drawn rim: the system draws its own edge highlight. No shadow. `isInteractive` only when tappable. | Gradient fill from 2.3 + Top rim |
| `Glass` on imagery | `"clear"`, tint `rgba(0,0,0,0.20)` | `rgba(24,24,27,0.64)` + blur 40 + Top rim |
| `Well selected` | Regular glass, **no tint** (L6) + pool | Fill + pool + white 0.18 border |
| `TabBar` | As today (lens side rim) | As today |
| Pearl `Panel` | `tintColor rgba(255,255,255,0.55)` + shadow `C.shadow` 0.08, r24, y8 | White gradient + gold Top rim + the same shadow |

Never animate opacity on glass. Never stack glass on glass more than 2 deep.

---

## 3. Per screen, highest traffic first

Each table gives the change, the element, and the priority. "Primary" is the single `LimeButton`, or the one emphasised card on a tab root.

### 3.1 Home: `src/app/(tabs)/index.tsx` (shots `10_home`, `_s1` to `_s4`)

- **Header (A):** AR **"أهلاً يا يوسف"** / EN **"Hi, Youssef"** in `title`, plus the bell `GlassCircle` `home-bell` (unread = `badge`).
- **Primary:** the `LimeButton` inside the next-step card (`home-next`).
- **Blocks:** today 7 (header, season strip, hero, stamps, For you, This week, Plus). After: **4** (header, hero, next step, For you).

| # | Element | Change | P |
|---|---|---|---|
| H1 | Header `Avatar` + "أهلاً" (`cap`) + first name (`label`) | One `title` line, "أهلاً يا يوسف". Drop the avatar: Me is the person. | P0 |
| H2 | Season strip `Glass styles.peek` ("موسم 2026/27" + position and governorate) | Remove. Position and governorate live on Me. | P0 |
| H3 | Hero `Glass` with `ART` + `FIGURE` + `Wordmark` + track "TALENT · LV 4" | Matte hero (L3), `FIGURE` kept. Remove the `Wordmark` (Home does not need a logo). Keep the track label as the screen's one `track`. | P0 |
| H4 | Hero `GlassPill` `home-upload` "ارفع ماتش" | Remove. The tab-bar record ring is the upload entry. | P0 |
| H5 | Hero `GlassCircle` `home-card` (QR) | Remove. The card is reached from the Me nameplate. | P1 |
| H6 | Hero `WhitePill` `home-score` | Keep, as the only control on the hero: "سكورك 61 ›" / "Score 61 ›". | (none) |
| H7 | `home-next` `Panel` (rendered only when `p.next.id` is profile / guardian / tag / review / upload) | **Always render it.** One card: `label` title, one `sub`, a `ProMeter`, `LimeButton`. With nothing pending it says "ارفع ماتش جديد" / "Upload a new match". | P0 |
| H8 | Stamps `HScroll` (`home-stamp-videos`, `home-stamp-apps`, `home-stamp-skills`) | Merge into H7. The card shows the stamp that is next: its render at 72 pt and its meter ("2 من 3 فيديوهات"). The full stamp row moves to Levels (3.18). | P0 |
| H9 | "فرص ليك" + "الكل" (`home-all-opps`) + `ClubArt` tiles + Glass days chip | Keep the section. Matte tiles (L1), no `LitCrest` (L2). Days become `cap` text on the tile, not a Glass chip. Max 5 tiles. | P0 |
| H10 | "الأسبوع ده على حرّيف" `Panel` (`SCOUTING_STATS` 42/9/3 + "22 نادي بيدوّر") | Remove from Home. | P0 |
| H11 | Plus `Panel` (`home-plus` / `home-report`, `LimeButton tone="plus"`) | Remove. A second lime-shaped button on Home. Plus lives on Me (`me-plus`). | P0 |

`docs/DEMO_SCRIPT_AR.md`: the "progress cards" beat becomes the next-step card.

### 3.2 Opportunities: `src/app/(tabs)/opportunities.tsx` (shots `11_opps`, `_s1`, `_s2`)

- **Header (A):** AR **"الفرص"** / EN **"Opportunities"** (`display`), plus a tray `GlassCircle` (`opps-applications`, `badge` = active count) that goes to `/applications`.
- **Primary:** the `FeaturedOpp` card, tapped as a whole. No `LimeButton`.

| # | Element | Change | P |
|---|---|---|---|
| O1 | `GlassPill` `opps-applications` "تقديماتي N" | Becomes a `GlassCircle` with `badge`. | P0 |
| O2 | Quota line `opps-quota` (dots + "فاضلك تقديم واحد…" + "بلس بلا حدود ›" in `C.plus`) | Remove. The quota moves to the opportunity `PinnedBar` note (D6), where it matters. The Plus link goes. | P0 |
| O3 | `Segmented` you / all / saved | Keep. It is the first content row, 16 under the title. | (none) |
| O4 | `FeaturedOpp` kicker `Tag` "الأنسب ليك" | Remove. The "ليك" segment already says it. | P0 |
| O5 | `FeaturedOpp` `LitCrest` 112, spread 1.45 | Plain crest at 72 (L2). Matte `ClubArt` with Club rim at 1.5 pt (L1). | P0 |
| O6 | `FeaturedOpp` days plate (`numL` 40 in Glass) | Remove the plate. Days go into the bottom plate's `FactsLine` as "فاضل 6 أيام". | P1 |
| O7 | `FeaturedOpp` bottom plate: club, role, `FitLine`, chevron, `FactsLine` | Keep club (`cap`), role (`title`), and one `FactsLine`. Drop the position repeated in `FactsLine`. `FitLine` becomes the first fact (`text2` + lime dot). Drop the chevron: the whole card is the target. | P1 |
| O8 | "كمان مناسبين ليك" + count | `SectionHead` "كمان ليك" with no count. | P2 |
| O9 | `OppRow`: `LitCrest` 48 at 0.5, club `cap`, role `label`, `FactsLine`, `FitLine`, `DaysRing` | Crest 40, no aura. `FitLine` merges into `FactsLine`. Keep `DaysRing`: it is the only place days appear. | P0 crest, P1 rest |
| O10 | Bottom "you" note | Remove (or use it as the `EmptyState` body). | P2 |

### 3.3 Opportunity detail: `src/app/opportunity/[id].tsx` (shots `14_opp`, `_s1` to `_s3`)

- **Header (B):** title AR **"جناح شمال"** / EN **"Left wing"**; sub AR **"الإسماعيلي · مواليد 2010"** / EN **"Ismaily · born 2010"**. Circles: `opp-back`, `opp-save`.
- **Primary:** `opp-cta`, AR **"قدّم"** / EN **"Apply"**.

| # | Element | Change | P |
|---|---|---|---|
| D1 | Hero `ClubArt` + `Tag` days left | Matte hero (L1). Remove the `Tag`: the deadline is a Fact. | P0 |
| D2 | Facts: born, deadline, trial, cost / places / applicants, positions `Tag`s | **3 Facts:** deadline, trial date, places. Born and positions go into the Checklist. Cost goes into the trust line ("مجاني. محدش هيطلب منك فلوس"). Applicants are dropped. | P0 |
| D3 | `Checklist` "هل انت مناسب؟" | Show the result line only ("مناسب ليك · 4 من 4"). The items open in a `Collapse`. | P1 |
| D4 | About text + requirement bullets + trust line | About: 3 lines, then "اقرا أكتر" (`Collapse`). Requirement bullets removed (the Checklist covers them). One trust line. | P1 |
| D5 | `PinnedBar` note | Carries the quota moved from O2: "فاضلك تقديم واحد من 3 الشهر ده". | P0 |

### 3.4 Upload: `src/app/upload.tsx` (shot `18_upload`)

- **Header (D):** `topLabel` "ماتش جديد" / "New match" (as today).
- **Primary:** Stage `cta`.

| # | Element | Change | P |
|---|---|---|---|
| U1 | Step 1: 2 `SourceTile`s + demo clip row | Keep the 2 tiles. The demo clip row moves to the Stage `footer` as the one DEMO control. | P2 |
| U2 | Focus `chips` (one per focus skill) | At most 3 chips visible. | P2 |
| U3 | `phaseSub` while compressing ("من X لـ Y م.ب") | One number: "بنصغّره على موبايلك · 42 م.ب". | P2 |

### 3.5 Tagging: `src/app/tagging/[postId].tsx` (shot `19_tagging`)

- **Header (D):** `topLabel` AR **"علّم نفسك"** / EN **"Tag yourself"** (today "شغّال على موبايلك · من غير نت", which repeats the footer privacy line).
- **Primary:** AR **"أيوه، ده أنا"** / EN **"Yes, that's me"**.

| # | Element | Change | P |
|---|---|---|---|
| T1 | `topLabel` (privacy) | "علّم نفسك". The privacy line stays once, in the footer. | P1 |
| T2 | Chip "في الكادر · 4 لاعيبة" (step 0) | Remove. The subtitle already says "لقى 4 لاعيبة". | P0 |
| T3 | Chip "الموديل ردّ في X ms" | Remove from the UI (developer info). Log it instead. | P0 |

### 3.6 Video: `src/app/video/[postId].tsx` (shots `20_video`, `_s1`, `_s2`)

- **Header (B):** back + ellipsis. Title = clip title. Sub = "اتقيّم · 3.9" once rated.
- **Primary:** `video-cta`, AR **"شوف مهاراتك"** / EN **"See your skills"**.

| # | Element | Change | P |
|---|---|---|---|
| V1 | `GlassCircle`s back / share / delete | Back + ellipsis `ActionSheet` (شارك / حلّل تاني / امسح). Delete leaves the first level. | P0 |
| V2 | `JourneyRing` 3.9 + `JourneyList` (4 steps) | Once rated, collapse to the sub line. The list goes into a `Collapse`. | P1 |
| V3 | Analyst `Panel` + `Well` with 3 bars + "8 مهارات" + `GlassPill` `video-replay` | Keep the panel and the 3 bars. Replay moves into the ellipsis menu. | P1 |

### 3.7 Me: `src/app/(tabs)/me.tsx` (shots `30_me`, `_s1` to `_s3`)

- **Header (D, no title):** one `GlassCircle` `me-settings`.
- **Primary:** tapping the nameplate opens the player card. No `LimeButton`.

| # | Element | Change | P |
|---|---|---|---|
| M1 | `GlassCircle` `me-help` (reading start) | Becomes a Settings row: "ازاي تقرا سكورك" / "How to read your score". | P1 |
| M2 | `GlassCircle` `me-card` | Remove. The nameplate opens the card. | P1 |
| M3 | Hint "اسحب ولفّه" | Shown on the first visit only. | P2 |
| M4 | Nameplate `me-level`: `Ring` 84 + `CountTxt` 36 | **Remove the ring.** The Score is already `numXL` 61 in the stage (lines 71 to 78; the ring is lines 103 to 114). | P0 |
| M5 | Nameplate text: name `title`, where `sub`, level `track` in `C.lime`, `Dots` | Name (`title`). One `sub`: "جناح شمال · الإسماعيلية". Level line "موهبة · المستوى 4" in `text2` with `Dots`. | P1 |
| M6 | Strongest skills: `SectionHead` + `Panel` + 3 `Well`s (first `selected`) + `ProMeter` | No `selected` (L15). Top skill gets the dot. | P1 |
| M7 | Feet section `me-feet` (boot render, 68/32) | Move to Skills (S5). | P1 |
| M8 | `LinkRow`s `me-applications`, `me-report` (`PlusTag`), `me-plus` | Merge report and Plus into one row, "حرّيف بلس" with sub "التقرير الكامل والمقارنات". This is **the one standing Plus entry point** in the app. | P1 |
| M9 | Footer handle / ID in `track` | Remove (lives under Settings > account). | P2 |

### 3.8 Skills: `src/app/skills.tsx` (shots `31_skills`, `_s1` to `_s3`)

- **Header (D):** panel title AR **"مهاراتك"** / EN **"Your skills"**; one sub AR **"متقيّم في 21 مهارة"** / EN **"Rated in 21 skills"**.
- **Primary:** none (a reading screen). The Plus row is quiet.

| # | Element | Change | P |
|---|---|---|---|
| S1 | Two-line sub mentioning "21" | One line (above). | P1 |
| S2 | Group score 68 + "فوق خط المحترف بـ 3" + meter + "خط المحترف 65" | Keep "فوق خط المحترف بـ 3". The meter shows the line as a tick with no label. | P0 |
| S3 | Pinned plate "هجومي 68" on scroll | Remove (it repeats the group header). | P1 |
| S4 | Plus `RowTile` teaser | One quiet row at the end, with `PlusTag`. | P2 |
| S5 | Feet: `FeetHero` + boot turntable `ArtCase` + locked `FootCompare` | Receives `me-feet`. Keep `FeetHero` and the 68/32 numbers. Remove the boot `ArtCase`: two 3D objects compete on one screen. `FootCompare` becomes one locked row. | P1 |

Copy bug (P2): the number of skills is 24 in `intro` and `content.ts`, 21 (rated) on Me and Plus, and 29 entries in `data/skills.ts`. Pick one public number: "24 مهارة". Say "21" only as "rated".

### 3.9 Apply: `src/app/apply/[id].tsx` (shot `15_apply`)

- **Header (D):** `topLabel` = club name; step titles as today ("ده اللي النادي هيشوفه", …).
- **Primary:** Stage `cta`, ending in AR **"ابعت"** / EN **"Send"**.

| # | Element | Change | P |
|---|---|---|---|
| A1 | Step 1: profile row + 3 skill `Well`s + 4 eligibility chips | Remove the 4 eligibility chips (the Checklist already passed them). Skill `Well`s are not `selected`. | P0 |
| A2 | Hero `ClubArt` | Matte (L1). | P0 |
| A3 | Answer `chips` (Score, Match, Note) | Keep. They are real breadcrumbs. | (none) |

### 3.10 Application detail: `src/app/application/[id].tsx` (shots `17_app`, `_s1`, `_s2`)

- **Header (B):** title AR **"تحت المراجعة"** / EN **"Under review"**; sub AR **"الإسماعيلي · جناح شمال"** / EN **"Ismaily · Left wing"**.
- **Primary:** `app-cta`. The DEMO `app-demo` stays in `PinnedBar` `above`.

| # | Element | Change | P |
|---|---|---|---|
| P1 | Hero `Tag`s (club, applied date) | Remove. The club is in the sub; the date is the first timeline node. | P0 |
| P2 | "المرحلة 2 من 6" + "تحت المراجعة" + role line | Title + one sub. The stage count lives in the timeline. | P0 |
| P3 | Next-step `Panel` ("الخطوة الجاية" in lime) | Merge into the timeline: the current node opens to show the next step, in `text2`. | P1 |
| P4 | Trial `Fact` | Becomes the trial node of the timeline. | P1 |
| P5 | Standing: 28% ring + "72% من 214" | One sentence, once: "أعلى من 72% من 214 متقدّم". Drop the ring. | P0 |
| P6 | Locked comparison + `LimeButton tone="plus"` "افتح المقارنة" | **A second primary.** Becomes one locked `LinkRow` with `PlusTag` and a chevron to `/plus`. | **P0** |
| P7 | "اللي بعته" (what you sent) | `Collapse`, closed. | P2 |
| P8 | `app-cancel` | Moves into the ellipsis `ActionSheet`, with `ConfirmSheet`. | P1 |

### 3.11 Applications: `src/app/applications.tsx` (shots `16_apps`, `_s1`)

- **Header (C):** `TopBar` AR **"تقديماتي"** / EN **"My applications"**; sub AR **"2 شغّالين · فاضلك 1 من 3 الشهر ده"** / EN **"2 active · 1 of 3 left this month"**.
- **Primary:** `apps-cta`.

| # | Element | Change | P |
|---|---|---|---|
| AP1 | 3 big stats (2 / 2 active / 1 of 3 left) | Remove. The sub line says it. | P0 |
| AP2 | Card `LitCrest` | Crest 40, no aura. | P0 |
| AP3 | `MiniTimeline` (6 nodes, current node glowing) | A 6-segment bar, 4 pt high, gap 4. Done segments `text2`, current `C.lime`, rest `C.line`. No glow. | P1 |
| AP4 | Status + "next:" line | Status `label`, next step `sub` in `text2`. | P1 |

### 3.12 Clubs: `src/app/(tabs)/clubs.tsx` (shots `12_clubs`, `_s1`, `_s2`)

- **Header (A):** AR **"الأندية"** / EN **"Clubs"** (`display`). Optional search `GlassCircle` (P2).
- **Primary:** none (browse).

| # | Element | Change | P |
|---|---|---|---|
| C1 | Sub "كلهم موثّقين…" | Remove. The `Verified` glyph says it. | P0 |
| C2 | Two `CountUp` stats (22 clubs, 14 open) | Remove. | P0 |
| C3 | `Chip` row all / following / regions | Keep, as the first content row. | (none) |
| C4 | `ClubTile` `ClubArt` (h222, r28, glow 0.3, art 0.85) | Matte + Club rim (L1). Grid of 2 columns, gap 12, tile height 200. | P0 |
| C5 | `ClubTile` `LitCrest` 86 at 0.7 | Crest 64, no aura. | P0 |
| C6 | `ClubTile` Glass plate (name, `Verified`, city, open count) | No plate. Text sits on the tile's settled bottom: name (`label`, `onImage`) + `Verified` 14 pt, then "4 فرص مفتوحة" (`sub`, `onImage2`). City removed (the regions chip filters by it). | P0 |
| C7 | `FollowBell` `GlassToggle` | A 32 pt `GlassCircle` at top-trailing. | P1 |

### 3.13 Club detail: `src/app/club/[id].tsx` (shots `13_club`, `_s1` to `_s3`)

- **Header (B):** title AR **"الإسماعيلي"** / EN **"Ismaily"**; sub AR **"الدوري الممتاز · الإسماعيلية"** / EN **"Premier League · Ismailia"**.
- **Primary:** `club-cta`, AR **"تابع النادي"** / EN **"Follow club"**.

| # | Element | Change | P |
|---|---|---|---|
| CL1 | Hero `Tag`s (league, city, "من 1907") | Remove. Title and sub carry league and city. | P0 |
| CL2 | Facts "مفتوح دلوقتي" + founded 1907 | Drop "founded" (1907 is shown twice today). The open count becomes the opportunities section head. | P0 |
| CL3 | Section order | Opportunities first, right under the title. | P1 |
| CL4 | `Panel` "38 لاعب من حرّيف" + story `Well` | One `sub` line, "38 لاعب من حرّيف اتقبلوا هنا", with no panel. The story goes into a `Collapse`. | P1 |
| CL5 | Offers + "بيدوّروا على" chips | One section, "بيدوّروا على", with chips. | P1 |
| CL6 | Verified note | Remove. `Verified` sits next to the title. | P2 |
| CL7 | `PinnedBar` note | Remove. CTA only. | P1 |

### 3.14 Intro: `src/app/intro.tsx` (shots `01_intro*`)

- **Header:** none.
- **Primary:** `intro-start`, AR **"ابدأ"** / EN **"Start"**. Secondary: `intro-demo` "جرّب كـ يوسف".

| # | Element | Change | P |
|---|---|---|---|
| I1 | `Segmented` language at the top | A small `GlassCircle` at top-trailing that shows "EN" or "ع". It is still one tap for the demo beat. | P1 |
| I2 | Mark `Glow` (`:193`) | Remove (L11). | P1 |
| I3 | Trust line "محدش من حرّيف هيطلب منك فلوس" | Move it to the auth phone step, under the field, where the money worry happens. | P2 |

### 3.15 Auth: `src/app/auth.tsx` (shot `02_auth`)

- **Header:** AR **"رقم موبايلك"** / EN **"Your phone number"**; sub AR **"هنبعتلك كود على واتساب"** / EN **"We'll send a code on WhatsApp"**.
- **Primary:** `auth-send`, AR **"ابعت الكود"** / EN **"Send code"**.

| # | Element | Change | P |
|---|---|---|---|
| AU1 | Foot glows (`:176-184`) | Remove (L12). | P1 |
| AU2 | Carrier line "فودافون، اتصالات، أورنج أو WE" | Remove. | P1 |
| AU3 | "الكود يوصلك على" + 2 channel `Well`s | WhatsApp by default. On the code step, a quiet link: "ابعتهولي SMS". | P1 |

### 3.16 Setup: `src/app/setup.tsx` (shot `03_setup`)

| # | Element | Change | P |
|---|---|---|---|
| SE1 | Step 1 asks the name **and** boys / girls | Step 1 is the name only: AR "اسمك إيه؟" / EN "What's your name?". Boys / girls moves to the year step as a `Segmented` above the `YearWheel`. | P1 |
| SE2 | Answer `chips` (up to 5) | At most 3 visible. | P2 |

### 3.17 Player card: `src/app/player-card.tsx` (shots `32_card`, `_s1`)

Owned by the card-families and pack work. From this audit:
- remove the center `Glow` 0.3 under the card (L8)
- the lime rim frame becomes the family rim
- **primary:** AR **"شارك الكارت"** / EN **"Share card"**
- the QR `GlassCircle` stays

### 3.18 Levels: `src/app/levels.tsx` (shots `33_levels`, `_s1`, `_s2`)

- **Header (C):** title AR **"موهبة"** / EN **"Talent"**; sub AR **"المستوى 4 من 5"** / EN **"Level 4 of 5"**.
- **Primary:** AR **"ارفع ماتش"** / EN **"Upload a match"**.

| # | Element | Change | P |
|---|---|---|---|
| LV1 | Track "LEVEL 4 OF 5" | Remove. The sub says it. | P1 |
| LV2 | `LevelRing` node halo | Remove (L10). | P1 |
| LV3 | Ladder "الطريق كله" (repeats the "موهبة" sub and the "محترف" benefit) | Past levels collapse into one line. The next level is not repeated (the next-level `Panel` covers it). | P1 |
| LV4 | "انت هنا" in lime | `text2` + dot. | P2 |
| LV5 | Receives the stamp row from Home (H8) | It sits under the next-level `Panel`. | P1 |

### 3.19 Notifications: `src/app/notifications.tsx` (shots `43_notifs`, `_s1`)

| # | Element | Change | P |
|---|---|---|---|
| N1 | Outer `Panel` wrapping the `Well`s | Remove. Rows sit on the background with `C.line` hairlines. | P1 |
| N2 | Unread = `Well selected` | Dot (L4). | P0 |

Header (C): AR **"الإشعارات"** / EN **"Notifications"**, plus the mark-all `GlassCircle`.

### 3.20 Plus: `src/app/plus.tsx` (shots `40_plus`, `_s1`, `_s2`)

- **Header (B):** AR **"حرّيف بلس"** / EN **"Hareef Plus"**; one sub line.
- **Primary:** `LimeButton tone="plus"`, "كمّل بـ 799 ج.م" (allowed here).

| # | Element | Change | P |
|---|---|---|---|
| PL1 | Hero `ART_STRIPES_PLUS` | MEDAL render on matte, gold rim (L7). | P1 |
| PL2 | 4 benefits with yellow icons | Icons in `text2`. Gold appears only in `PlusTag`. | P1 |
| PL3 | Plan `Well`s with the plus glow | Only the selected plan pools. | P1 |

### 3.21 Checkout, report, guardian, settings, assistant, reveal

| Screen | Changes | P |
|---|---|---|
| Checkout `app/checkout.tsx` (`41_checkout`) | Breathing glow to 0.28 (L17). Replace the 7 `fontSize` overrides. | P2 |
| Report `app/report.tsx` (`34_report*`) | Remove the Glow at 316 (L16). Replace the 10 `fontSize` overrides. The locked state keeps a plus `LimeButton`. | P1 |
| Guardian `app/guardian.tsx` (`45_guardian*`) | All glows and lime shadows go (L9). The header is a title plus one sub. | P1 |
| Settings `app/settings.tsx` (`42_settings*`) | Grouped rows with `C.line` hairlines instead of `RowTile`s inside a `Panel`. Guardian sub in `text2`. Long privacy text behind "اعرف أكتر" (`Collapse`). Add "ازاي تقرا سكورك" (M1). Demo reset and sign-out at the bottom, both with `ConfirmSheet`. Keep `seg-pearl`. | P1 |
| Assistant `app/assistant.tsx` (`44_assistant`) | The mark render shows a square box edge: use `ArtView melt` or an alpha render. Suggestion chips go from 6 to 4. Header (C) AR "اسأل حرّيف" / EN "Ask Hareef". | P1 / P2 |
| Reveal `features/video/reveal/*` (`21_reveal_*`) | Owned by the walkout / pack agent. Notes: "جناح شمال" shows twice; one caption chip is redundant; 15 `fontSize` overrides belong in one module scale. | P2 |

---

## 4. Pearl: the white look, gold on petrol green

Direction, in the founder's words: "الذهبي في الاخضر البترولي", plus drawn line graphics.
- Pearl paper (`#F3F1EC`) is the page.
- White panels are the furniture.
- **One petrol "window" per screen** carries the dark hero and the gold linework.
- Gold is trim, never fill.

### 4.1 Blockers to fix first (P0 for Pearl)

| # | Problem (seen in `5x_pearl_*`) | Cause | Fix |
|---|---|---|---|
| PB1 | Parts of 11 screens stay Night in Pearl | Module-level `StyleSheet.create` with `C.`, read once at import (see the comment at `src/theme/index.ts:12-16`). Files: `app/(tabs)/index.tsx`, `app/(tabs)/me.tsx`, `app/guardian.tsx`, `app/tagging/[postId].tsx`, `app/video/[postId].tsx`, `features/arrival/ConsentTimeline.tsx`, `features/arrival/PitchPicker.tsx`, `features/arrival/YearWheel.tsx`, `features/video/TagParts.tsx`, `features/video/overlays.tsx`, `features/video/reveal/Reveal.tsx` | Move the coloured keys to `makeStyles((C) => …)`, or read `C` while rendering. |
| PB2 | `FitLine` stays Night lime | `const TONE` at module level in `features/opps/parts.tsx:12` | Build `TONE` inside `FitLine` from `useTheme().C`. |
| PB3 | Text on dark imagery disappears: Home tile names, hero `Wordmark`, `FeaturedOpp` kicker and days, Me "61 SCORE", club hero `Tag`s | Text uses `C.text`, which is ink in Pearl | New palette slots in **both** palettes: `onImage: '#FFFFFF'`, `onImage2: 'rgba(255,255,255,0.72)'`. Every text on `ClubArt`, heroes and video uses them. |
| PB4 | `GlassCircle` / `GlassPill` `onLight` are dark grey on the light studio | `Glass` `onLight` is `rgba(20,20,22,0.62)` in both looks | Pearl: white frost `rgba(255,255,255,0.85)`, shadow `C.shadow` r10 y4, ink icon (the sikka sheet's close button). |
| PB5 | Me stage is a hard-edged black rectangle | Turntable frames are rendered on black | Put the stage in a **petrol window** (4.3). Later, render light-studio frames. |
| PB6 | `TopFade` is hard-coded black | `features/me/bits.tsx` | Use `C.bg`. |
| PB7 | Green halo around crests on white rows | `LitCrest` | Fixed by L2. |

### 4.2 Per surface

| Surface | Pearl spec |
|---|---|
| **Screen background** | `C.bg #F3F1EC`. Tab roots add `Ambient` (petrol and gold line circles, see 4.4). Pushed screens use plain `C.bg`. |
| **Hero (Stage / pushed detail)** | Light studio: vertical `C.studio #E9E6DF` to `#F3F1EC`. The 3D object gets a contact shadow (ink ellipse, 0.10, blur 18). One gold arc ornament behind the object (4.4). Text under the hero is ink. |
| **Petrol window** (new: `Panel variant="petrol"` or `Window`) | For the one dark hero per screen (Home hero, Me stage, `FeaturedOpp`, player card stage). Fill: vertical `#0F544D` to `#0A3B36`. Radius 32, inset 8. Gold Top rim at 1.5 pt (`goldHi #E9D29A` at 0.70, 0.18, 0.06, 0.22). Ribs `CARD_ART_MASK` in gold at 0.10. Shadow `rgba(20,44,38,0.18)` r24 y12. Text: `onImage #FFFFFF` / `onImage2`. Numbers `goldHi`. |
| **`Panel`** | White gradient `#FFFFFF` to `#FAF9F5`. Gold Top rim (2.4 Pearl stops). Shadow `C.shadow` α 0.08, r24, y8 (today 0.10 / r22 / y10). No ornaments inside. |
| **`Well` / `RowTile`** | `C.well #F1EFE9`, with an inner top hairline white 0.9. Selected: 1 pt border petrol `rgba(12,74,68,0.45)` + bottom pool petrol 0.18. |
| **`Chip`** | Unselected: `C.well`, 1 pt `C.line`, `text2` label. Selected: ink pill `C.pill #0E1A17`, `C.pillInk #F6F3EA` label. Never gold. |
| **Primary `LimeButton`** | Petrol gradient `#155E57` to `#0C4A44`, label `C.limeInk #F6F3EA`. Top-edge gold hairline `rgba(233,210,154,0.55)` 1 pt. Shadow petrol 0.16, r12, y6 (today 0.22 / r14). **On a petrol window**, the primary flips to pearl fill `#F6F3EA` with a petrol label. |
| **Plus `LimeButton`** | Gold gradient `#D8BC83` to `#B8935A`, ink label. Paid screens only. |
| **Secondary `GlassPill` / `GlassCircle`** | White frost `rgba(255,255,255,0.80)`, 1 pt `C.line`, ink label and icon, shadow `C.shadow` 0.06 r8 y3. `onLight` per PB4. |
| **`TabBar`** | White frost 0.78 (as the kit does). Gold Side rim: leading stop 0.70, trailing 0.45 (the lens `bubbleRim` is gold 0.85 today; lower it to 0.70). Active icon petrol. Record ring: petrol ring with a 1 pt gold inner hairline. No ornaments. |
| **Sheets** (`ConfirmSheet`, new `ActionSheet`, pack sheet) | Like sikka: white, top radius 32, grabber 36 x 5 `#D9D6CF`, close button = white 32 circle with shadow, one petrol accent (the button). Backdrop ink `rgba(14,26,23,0.28)` instead of today's pearl `C.scrim` 0.72, so the sheet edge reads (P2). |
| **`ClubArt` on light** | Tiles: white base, ribs in ink at 0.04 (emboss), Club rim with the club keyline (stop 0 = tint 0.55, then gold), ink text. `FeaturedOpp`: petrol window with a club keyline at stop 0. |
| **Imagery on light** | 3D renders: light-studio renders where they exist (Stage family). Otherwise a petrol window, **never a raw black rectangle**. Crests: no halo; optional 1 pt `C.line` keyline circle. Video thumbs: r20, 1 pt `C.line`, bottom ink gradient 0 to 0.55 under any text (`onImage`). |

Colour roles in Pearl:
- **Petrol `C.lime #0C4A44`**: the signal. Primary, selected, progress, current step.
- **Gold `#B8935A` / `goldHi #E9D29A`**: trim only:
  - rims
  - ornament lines
  - Plus tier
  - card families
  - numbers on petrol windows
- **Gold is never body text, never a large fill, and never on chips.**
- **Alert `#C8402A`**: errors only.

### 4.3 Petrol window: where it goes

At most **one per screen**:

| Screen | What sits in the petrol window |
|---|---|
| Home | Hero (`FIGURE`, `TALENT · LV 4`, Score `WhitePill`, which becomes a pearl pill) |
| Me | Turntable stage + `numXL` Score in `goldHi` |
| Opportunities | `FeaturedOpp` |
| Player card / pack | Card stage (ornaments allowed, 4.4) |
| Plus | MEDAL hero |

Everything else is white panels on pearl.

### 4.4 Line ornaments (petrol and gold)

The drawn graphics in the founder's icon-pack reference: thin geometric linework. Geometry exists in `features/card/geometry.ts` (khatam, girih, guilloche, rosette), and `Ambient` already draws circles.

**Allowed:**
1. Tab-root background (`Ambient`): petrol and gold circles and arcs.
2. Behind the 3D object in Pearl Stage heroes: one gold arc or rosette at 0.10, 1 pt.
3. Inside a petrol window: gold guilloche or khatam at 0.10 to 0.18, kept to the half that holds no text.
4. Card faces of the Rising and Scout's-eye families, and the pack-opening sheet. Animated here only.
5. The Plus hero.
6. Empty states: one rosette at 0.08 behind the object.

**Never:**
- behind any text (fade to 0 within 24 pt of a text box)
- inside a `Well`, `Chip`, button, `Segmented` or form field
- in the `TabBar` or `PinnedBar`
- in a sheet's text area
- over video, photos or crests
- anywhere in Night `Panel`s (Night ornaments live only on card families and the pack)

**Limits:**
- Stroke 0.75 to 1 pt.
- Petrol α 0.08 or less on pearl; gold α 0.18 or less.
- One ornament system per screen (do not mix girih and guilloche).
- Static everywhere except card families and the pack.

---

## 5. Acceptance checks (run before calling it done)

1. **Glow allowlist.** This returns nothing:
   ```
   rg -n "<Glow" src --glob '!src/ui/**' --glob '!src/features/video/reveal/**' --glob '!src/features/card/**' --glob '!src/app/checkout.tsx'
   ```
2. **No lime shadows.** `rg -n "shadowColor: C\.lime|shadowOf\(C\.lime" src` returns nothing.
3. **No `LitCrest` aura.** `rg -n "LitCrest|CLUB_AURA" src` returns nothing, or the definition only, with no aura.
4. **Type.** `rg -n "fontSize:" src/app src/features --glob '!**/reveal/**' --glob '!src/features/card/**'` returns nothing. Nothing below 11 pt.
5. **Pearl follows.** No file in `src/app` or `src/features` has a module-level `StyleSheet.create({` with `C.` inside it. `TONE` is built in render.
6. **One primary.** Each screen state shows at most one `LimeButton` (check the screenshots). A plus-tone button appears only on `plus.tsx`, `checkout.tsx` and the locked `report.tsx`.
7. **Above the fold.** Re-shoot the tab roots at 390 x 844 (`node app.mjs --out out/ux_after …`). Tab roots have 4 blocks or fewer; pushed screens have 3 or fewer.
8. **Say it once.** On club, opportunity, application, Me, Levels and Tagging, the duplicated facts named in section 3 appear once.
9. **Pearl contrast.** Shoot `seg-pearl`, then every tab root and the club and opportunity screens. No ink text sits on dark imagery, and no black rectangle shows.

---

## 6. Build order

| Batch | Contents |
|---|---|
| **1. Kit (P0)** | `Rimmed` + `ClubArt` matte + `LitCrest` without aura (L1, L2). `onImage` slots (PB3). Pearl `Glass onLight` (PB4). `makeStyles` in the 11 files + `TONE` (PB1, PB2). `Well` without tint on iOS 26 (L6). |
| **2. Screens (P0)** | Home H1 to H4, H7 to H11. Opportunities O1, O2, O4, O5. Opportunity D1, D2, D5. Application P1, P2, P5, P6. Applications AP1, AP2. Clubs C1, C2, C4 to C6. Club CL1, CL2. Me M4. Skills S2. Tagging T2, T3. Video V1. Apply A1, A2. Notifications N2. |
| **3. Quality (P1)** | The remaining glows (L5 to L15). Type remap. `PAD` 20. `ActionSheet`. Petrol window. Me / Skills / Video / Levels / Settings simplification. Intro and auth. |
| **4. Polish (P2)** | Radius map. `StepDots` animation. Merge the two `SectionHead`s. Sheet scrim. Skill count copy. DEMO placement. |

Also update `docs/DEMO_SCRIPT_AR.md`:
- line 42 ("مضيء بلون النادي") becomes "حافّة بلون النادي"
- the Home "progress cards" beat becomes the next-step card

---

## 7. Open questions

1. **"Nothing paid. Ever."** (`DIRECTION_1219.md` §1) may also mean the product has no paid tier.

   If so, these surfaces change together:
   - `app/plus.tsx`
   - `app/checkout.tsx`
   - the locked `app/report.tsx`
   - `me-plus` / `me-report`
   - the Skills Plus row and the locked `FootCompare`
   - the application comparison row (P6)
   - the Opportunities quota upsell (O2, already removed)

   Gold then stays only as trim and for card families. This doc assumes Plus stays, with exactly one standing entry point (M8).
2. **Light-studio renders for Pearl.** The turntable and hero figures exist only on black. Until light frames are rendered (free Blender pipeline in `d:\fotmob\tools`), Pearl uses petrol windows for them.
