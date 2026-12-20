# HAREEF · حرّيف — design contract (read all of it before writing a screen)

HAREEF is a football talent-discovery app for Egypt (a SYRA product): a young player uploads match video, tags
himself with on-device AI, analysts rate 24 skills, he gets a Score and applies to club trials. This build is a
demo for the CEO/COO, run in Expo Go on an iPhone with iOS 26, in Egyptian Arabic first (English second).

## 1. Why we are rebuilding
The first build was rejected outright by the founder: "nothing in it is good", old-looking UI, cheap code-drawn
stadium and floodlights, an SVG pitch, a full-width upload bar on top of a full-width tab bar, no real 3D, generated
crests instead of real club logos, no motion design, transitions that cut to black. He asked for everything
visible to be redone from zero, for the reference below to be taken seriously, and for creativity: the reference
sets the direction, it is not a template. Do not open or copy anything from the old app (not part of this repo).

His reference is the "arcone" fuel app. LOOK AT THESE IMAGES FIRST (Read tool), then keep comparing your screenshots to them:
`D:\Temp\claude\1f26386c304dbe0c\2d8ef90f-b1a4-444b-b6fe-882def4e2418\images\12.png` (flow step: 3D render on top, dark panel, one green button),
`13.png` (floating icon-only glass tab bar, promo card), `14.png` (phone, code, custom keypad), `15.png` (home: big hero card, stamp cards, image tiles),
`16.png` (type and colour), `17.png` and `18.png` (a five-step flow with summary chips collecting over the hero, total and pay).
What the founder likes in them: the calm dark panels with soft light edges, glass used only for floating controls,
one object rendered beautifully per step, big thin numerals, a glow in the accent colour rising inside whatever is
selected, one obvious primary button, nothing cramped. Ours is that language applied to football, with our own ideas.

Our own approved screens (pre-glass), to match in layout and feel: `d:\fotmob\studio\out\app\home_4.png` and `d:\fotmob\studio\out\app\stage_3.png`.

## 2. The idea
One black stage, one signal. Black and white are the identity (SYRA). Lime `#B0FF00` is the only signal: it marks
the primary action and whatever is selected or alive. Yellow `#D9E342` belongs to the paid tier only. Red-orange
`#FF5E42` is for errors and badges only.
The symbol is a ball inside a ring. The ring is everywhere and always means "you": the record button in the tab
bar, the ring the AI draws under the tagged player, the Score ring, the iris transition.

## 3. Rules that are not negotiable
1. Imagery of players, boots, balls, pitches, stadiums and objects comes only from the Blender renders in
   `assets/render/` (section 6) or real video. Never draw a pitch, a stadium, a player, a boot or floodlights with
   SVG, views or gradients. If a render you need does not exist yet, use the closest one and say so in your report.
2. Use the kit (`@/ui`, section 5) and the tokens (`@/theme`). All text through `Txt`. No other fonts, no raw `Text`.
   No new colours. No emoji in the UI.
3. One primary action per screen: a `LimeButton`, at the bottom, full width. Secondary actions are glass. A player
   must never wonder where to tap: if two things compete, one is wrong.
4. Everything is Apple Liquid Glass on iOS 26 (founder's explicit request, 2026-12-19: the tab bar and its draggable lens, buttons, big cards and the cards inside them, all from Apple's library). The kit does it for you: `Panel` is a regular glass panel, `Well` is a clear glass tile (selected = tinted with the glow colour), `Chip`, `WhitePill`, `GlassPill`, `GlassCircle`, `GlassTag` and `LimeButton` are glass, `Segmented` is Apple's own segmented control and the settings switch is Apple's own switch (both through Expo UI, `src/ui/Native.ios.tsx`), and the tab bar is the native UITabBar (`(tabs)/_layout.tsx`). Any surface you draw yourself (a card, a row, a tile, a sheet, a badge plate) must be a kit surface or `Glass` from `@/ui`, never a View with a background colour or a gradient standing in for one. Images and video stay images; put the text that sits on them on a glass plate. The web preview cannot draw Liquid Glass (it shows the blur stand-in), so judge glass from the code and keep the fallback looking right.
5. Glass and motion: UIKit stops drawing glass while the opacity of the glass view or any parent is below 1. So never animate opacity on a Glass or on anything that contains one: animate transforms. `Glass` materializes by itself when it mounts (Apple's none-to-glass animation, prop `appear`). `Rise` on iOS 26 moves and scales only; give it `fade` only when the block holds no glass at all (plain text, an image). For items that appear in or leave a list (a filter changes, a row is added) use `entering={riseIn(i)}` and `layout={springLayout}` from `@/ui` on an `Animated.View`; never Reanimated's `FadeIn`/`FadeOut` around glass. Fading content INSIDE a glass surface is fine.
6. Arabic first, live direction. `Screen` sets the direction, so plain `flexDirection: 'row'` already flips.
   Never use the `start`/`end`/`paddingStart`/`marginEnd` style keys (they do not flip reliably): for absolute
   positions use `const { start, end } = useI18n()` then `start(12)`; for horizontal translations multiply by `sign`.
   Use symmetric padding or `Row` gaps instead of one-sided margins where you can.
7. Digits are always Western (0-9), set in the thin numeral styles (`numXL`..`numS`). Never Arabic-Indic digits.
   Never letter-space Arabic. Latin tracked caps (`v="track"`) are a brand device for small tags (e.g. "TALENT").
8. Copy is Egyptian Arabic as people speak it, short and warm, plus English: `const { tx, L } = useI18n()`;
   `tx('ارفع ماتش', 'Upload a match')` inline, `L(obj.name)` for data. Check that English also fits.
9. Navigation never cuts: every stack route has native animation off. Go forward with
   `irisPush(href, pressEvent)` (the black disc with a lime rim grows from the tapped element) and back with
   `irisBack()`. Inside a multi-step task do not navigate at all: use `Stage` and change the step. Tabs cross-fade.
   Native sheets are not used. Do not use `router.push` directly except right after an iris (see `Iris.tsx`).
10. Motion has meaning and is connected: things arrive in reading order with `Rise` (stagger), numbers count up,
    a selection makes its glow grow, a step change slides the panel content in the reading direction while the
    hero dissolves, success is felt (haptic) before it is read. Springs only from `spring` in `@/theme`. No bounce
    for its own sake, nothing loops forever except a slow breathing glow on the one thing waiting for the player.
11. Tap targets at least 44 pt. Every interactive element has a stable `testID` (the screenshot tool taps by it).
12. Keep to your own files (your prompt lists them). Do not edit `src/ui/*`, `src/theme`, `src/i18n/index.tsx`,
    `src/store/*`, `src/app/_layout.tsx` or `(tabs)/_layout.tsx`. Feature-specific components go in
    `src/features/<your-area>/`. If the kit lacks something, build it in your feature folder and mention it.
13. No dead ends and no lies: every button does something sensible in the demo, every state has an empty and a
    loading look, and the demo data (Youssef Adel, born 2010, Assiut, left winger, Score 61) reads as real.
14. Two looks, Night and Pearl (2026-12-19, see docs/DIRECTION_1219.md section 6). Never hard-code a colour and never
    build coloured styles at module level: `const { C, isLight } = useTheme()` inside the component for colours, and
    `const useStyles = makeStyles((C, mode) => ({ ... }))` at module level with `const s = useStyles()` inside the component
    for stylesheets that hold colours (layout-only StyleSheets can stay as they are). Slots: `C.lime` is the signal colour
    (lime in Night, petrol in Pearl), `C.plus` the paid/gold colour, `C.pill`/`C.pillInk` the high-emphasis pill and its
    text, `C.gold`/`goldHi`/`goldLo` foil, `C.rim` edge light, `C.scrim` the shade over imagery. Text that sits on imagery,
    video or a dark render (hero art, club art, the card) keeps fixed light colours (`C.white`, `'rgba(255,255,255,0.7)'`) in
    both looks, because the image does not change. Black gradients that fade content into the screen must use `C.bg`
    (with `withAlpha(C.bg, a)` from `@/ui`). Check every screen you touch in both looks:
    `node app.mjs --look pearl ...`. The look switch is in Settings (`irisTheme` from `@/ui`).
15. Light lives on the edges (DIRECTION section 5). Panels do not glow (the `glow` prop of `Panel` is ignored); a coloured
    glow is only for a selected state, small and pooled at one end (`Well selected` does it). No coloured halos, no
    coloured shadows under cards, no bright fills on resting surfaces.
16. Kit pieces added on 2026-12-19 for this: `C.onImage`/`C.onImage2` (text on imagery, both looks), `Rimmed` (gradient rim wrapper,
    recipes 'top' | 'side' | 'club' with a club `tint`), `Window` (the one dark hero per screen: graphite in Night, petrol with a
    gold rim in Pearl), `Sheet` (bottom sheet shell), `ActionSheet` (ellipsis menu; destructive last, confirm with
    `ConfirmSheet`), `irisTheme`. `PAD` is 20.
17. Simplicity (DIRECTION section 4, and docs/UX_SIMPLIFY.md, the binding spec): one job and one primary action per screen;
    a title and at most one short line at the top; nothing shown twice; details one tap deeper.

## 4. Screen anatomy
- Tab screens and lists: `Screen` (black, ambient arcs), content in a `ScrollView` with
  `paddingBottom: TABBAR_HEIGHT + insets.bottom + 70`, horizontal padding `PAD`. Big titles are `v="title"`/`"heading"`.
- Pushed detail screens: `Screen top={false}` + `TopBar` (glass back button) or a hero image at the top with the
  round glass back button floating on it.
- Multi-step tasks: `Stage` (see `src/app/upload.tsx` for a working example, and `stage_3.png`): a hero render
  that changes with the step, summary chips that collect, a panel with step dots, title, one decision, one button.
- Choices are `Well` tiles (selected = glow inside) or `Chip`s; never native pickers or switches unless told.
- Numbers that matter are big and thin; labels are small and quiet. Leave air: 20+ pt between groups.

## 5. The kit (`import { ... } from '@/ui'`)
`Screen`, `Ambient`, `Panel` (dark pillow card; `glow`), `Well` (inset tile; `selected`), `Glow` (light rising from an edge, any colour), `Hairline`,
`Txt` (`v`: numXL numL numM numS display title heading label body sub cap track; `color`; `align` start|center|end), `Row`, `Spacer`,
`Glass`, `GlassGroup`, `hasLiquidGlass()`, `Icon` (SF Symbol names; add missing web fallbacks only by telling the lead),
`Press` (spring + haptic; use it for everything tappable), `LimeButton` (`tone` lime|plus|white, `icon`, `disabled`, `loading`),
`GlassPill`, `GlassCircle` (`badge`), `WhitePill`, `Chip`, `GlassTag`, `StepDots`, `Segmented`,
`Stage`, `TopBar`, `Crest` (real club crest by club id), `Avatar`, `Ring` (progress ring, children in the centre), `Meter`,
`Rise` (`i` for stagger, `glass`), `useCountUp`, `Mark` (the symbol), `Wordmark` (حرّيف), `toast({message,tone})`,
`irisPush`, `irisBack`, `TABBAR_HEIGHT`.
Tokens (`@/theme`): `C` colours, `R` radii, `PAD`, `GAP`, `F` font weights, `TYPE`, `spring`, `ease`, `dur`, `STAGGER`, `haptic`.
Read the source of a component before using it; they are short.

## 6. Renders (Blender, Cycles) — `assets/render/<area>/` with a `manifest.json` each
Three artists are producing these while you work; check the folders and manifests when you start and again before
you finish. `player/` (boots: pair, profile, sole, the which-foot set, turntable; the athlete figure: stand,
strike_r, strike_l, dribble, turntable, foot map), `stadium/` (night stadium with real grass: pitch_low,
stadium_wide, centre_top, goal_net, pitch_board + pitch_board.json for the position picker, intro.mp4),
`objects/` (phone_tripod, trophy, medal, cones, whistle, corner_flag, mini_goal, stopwatch, tactics_board, padlock,
bell, shield, envelope: each on the light studio and with transparent background), `brand/` (icon, 3D mark,
mark_anim.mp4, dark card art `art_stripes_lime|white|plus`, `art_net_lime`).
Until a file exists use `assets/render/tmp/ball.png` in its place behind a single constant so it is a one-line swap.
Light-studio renders go in `Stage` heroes and light cards; dark/transparent ones on black. Club crests: `Crest`
(`src/data/clubMedia.ts` has `CLUB_LOGO` and `clubTint(id)`, the club colour used to light its cards).

## 7. Data and logic (carried over, working, do not restyle logic)
`useApp` (zustand store: session, profile, guardian, skills, footStats, posts, applications, isPlus, notifications,
chat; actions `startDemo`, `signIn`, `updateProfile`, `completeSetup`, `setGuardian`, `addPost`, `updatePost`,
`setSkills`, `addApplication`, `subscribe`, `signOut`...), `usePlayer()`, `checkEligibility`, `daysLeft`, `clubOf`
(`@/store/selectors`), `src/data/*` (24 skills in 5 groups, positions, 27 governorates, clubs, opportunities, demo
content, tips, FAQ, prices), `src/services/api.ts` (mock backend, OTP 123456), `src/services/ai/*` (on-device person
detection and tracking in a hidden WebView, with an offline fallback), `src/types.ts`. `src/i18n/strings/*` holds
the old copy by key (`t('key')`): mine it for wording if useful, but new screens use `tx()`.

## 8. See your work (mandatory)
A web preview runs at http://localhost:8088 (already started; do not start another server). Shoot at iPhone size:
```
cd d:\fotmob\studio
node app.mjs --out out/app/<area> [--lang en] demo "goto:/route" "tap:testID" "wait:800" "shot:name" "scroll:400" ...
```
`demo` signs in as Youssef from the intro (needs the `intro-demo` testID to exist; without `demo` you are a new
visitor). Steps: `goto:` `tap:` `tapxy:x,y` `wait:` `shot:` `scroll:` `hscroll:testID,px` `type:testID,text` `eval:js`.
Then Read the PNGs. The preview is the web build: Liquid Glass shows as a blur stand-in and SF Symbols as stand-in
icons; layout, type, colour, spacing and flow are real. Other agents are editing the same app, so if a shot shows
a red error from a file that is not yours, wait a little and retry.
For each screen: shoot, look, compare with the references and the two approved screens, fix, repeat until you would
put it next to them. Check Arabic and English, the top and the scrolled states, and empty states. Before you
finish run `npx tsc --noEmit -p d:\fotmob\hareef` and fix every error in your files.

## 9. Final report
List the screens you built (routes and files), paste nothing long, name the screenshots that show your best work
(`out/app/<area>/...png`), list what you are not happy with, what needs a render that did not exist, and any kit
change you want from the lead.
