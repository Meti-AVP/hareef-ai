# HAREEF · director review (creative + motion)

Reviewed: Home; arrival (intro, sign-in, setup, guardian); Opportunities and Clubs; Match video (upload, tag, video page, reveal). Not reviewed: the player area.
All screenshots named below are mine, in `d:\fotmob\studio\out\app\director\` (files starting `_s_` are contact sheets, `_c_` are full-size crops). Motion findings are read from code, not seen moving: they are marked [code].

## 1. Verdict

1. It would not embarrass: sign-in, the club-lit opportunity cards, the apply flow, tagging and the structure of the reveal already sit next to arcone. It would not yet impress this founder, because the three things he asked for by name are the three weakest.
2. Real 3D: the athlete is a jointed robot mannequin on the four most important screens, the arrival climax is a visible collage (two footballs), and the opening film does not exist yet.
3. Connected motion: every navigation passes through black, the sign-up hero snaps size and cuts between light and dark on each step, and selections and summary chips pop in with no motion at all.
4. Never wonder where to tap: a brand-new player lands on a Home with an empty "for you" rail and no first step; every detail page collides with the status bar once scrolled; a few dead ends remain.
5. Six blockers and about fifteen should-fix items stand between this and "impress"; the rest is small polish.

## 2. Punch list

### Cross-cutting

**X1 · blocker · The athlete figure (Home hero, setup step 1, Finish, reveal card)**
Wrong: it is a segmented mannequin with gaps at every joint and mechanical fingers; in the dark version with glowing lime strips it reads as a robot, not a footballer. The founder asked for a character that looks realistic.
Fix (Blender): one skinned body with no joint gaps, closed human hands, and a football kit (shirt with a number, shorts, socks, the existing boot model). Lime only as kit trim, no emissive strips. Keep the head simple if a face is a risk. Until it exists, stop leading with the figure: Home hero uses the boots pair or `pitch_low`, the reveal card uses the player's own tagged video frame (see V7).
Shots: `_r_player.png`, `_c_home_hero.png`, `_c_fin.png`, `_c_rvl_end.png`

**X2 · blocker · Scrolled detail pages: opportunity, club, application, video**
Wrong: content scrolls under the status bar and under the floating glass back/bookmark buttons with nothing behind them. The title overlaps the clock, rows pass under the buttons. Seen in Arabic and English.
Fix: add a top scrim to these four pages: absolute, height `insets.top + 64`, gradient `#000 → rgba(0,0,0,0.85) → transparent`, opacity driven by scroll (0 at rest, 1 once the hero has left). It is a sibling under the glass buttons, not their parent, so the glass rule holds. Optionally fade the page title into that bar.
Shots: `opp_1.png`, `opp_2.png`, `club_1.png`, `app_3.png`, `en_opp_1.png`, `en_vid_1.png`, crop in `_s_crops.png`

**X3 · should fix · The iris transition (`src/ui/Iris.tsx`) [code]**
Wrong: forward is 480 ms grow + 70 ms hold + 220 ms fade (0.77 s, about 0.3 s of it pure black); back starts with a 150 ms full-screen fade to black before the disc closes (0.68 s). It is consistent, and no bare `router.push/back` exists anywhere, but nothing from the screen before survives into the screen after, so it is a wipe through black on every tap.
Fix: (a) shorten to 340 ms grow, no hold, 160 ms lift; back: grow a disc from the back button in 200 ms instead of fading the whole screen, then close onto the origin. (b) Carry the tapped image across on the four busiest routes: `irisPush(href, e, { carry: { source, from, to } })` draws the crest (or video poster) above the disc and moves it from the card to its hero position; the destination skips its own crest `Rise`. Routes: opportunity card to opportunity page, club tile to club page, application card to application page, video tile to video page.

**X4 · should fix · Selection and chips have no motion (`Well` in `src/ui/Surface.tsx`, chips in `src/ui/Stage.tsx`) [code]**
Wrong: `Well selected` mounts its glow instantly and `Chip` flips to white instantly; Stage summary chips are simply added to the row. The signature of the reference (the glow rising inside what you pick, choices collecting over the hero) is static in the kit.
Fix: in `Well`, keep the `Glow` mounted and animate it with `spring.snap` (scaleY 0.4 to 1 from the bottom edge, opacity 0 to 1, border colour). In Stage, wrap each new chip in `Rise glass` (scale in, 120 ms after the step change).

**X5 · should fix · Stage heroes: the object sits under the label and the chips (setup, upload, apply)**
Wrong: the top label pill lies on the object and the chips on its base: on the corner flag, the shield (also cut by the island), the envelope, the phone on the tripod, the tactics board, the ball. On the "where do you live" step the hero is 0.32 high and the label plus four chips leave a thin strip of stadium.
Fix: `features/arrival/StudioHero.tsx` already solves this for the figure. Move it into the kit and make it the default for every light-studio object hero at size 0.72 to 0.8, so the top 96 pt stays backdrop only. Region step: hero 0.42, chips in one row.
Shots: `_s_crops.png` (flag, shield), `up_0.png`, `up_1b.png`, `up_2.png`, `su_g0.png`, `su_gp0.png`, `su_reg0.png`, `ap_2.png`

**X6 · should fix · English shows Arabic data**
Wrong: Home greets with the Arabic name and initial although `nameEn` exists; match captions are Arabic in the apply flow and on the video page; the guardian's name is Arabic inside an English sentence.
Fix: Home uses `nameEn` when `lang === 'en'` (as `apply/[id].tsx` does); make demo post captions and the demo guardian name bilingual and read them with `L()`.
Shots: `en_home_0.png`, `en_ap_1.png`, `en_ap_3.png`, `en_vid_0.png`

**X7 · polish · Tokens drift**
Wrong: `dur` in the theme is used nowhere; the reviewed areas hard-code about 40 different durations. Panel radii in use: 22, 24, 26, 30, 32, 36, 38. Section titles are `heading` on Home and `label` on Opportunities. Tags on imagery exist three ways (kit `GlassTag`, opps `Tag onArt`, a hand-made chip on Home tiles). Springs are clean (all from `spring`).
Fix: UI transitions use `dur.fast/base/slow/cine` (the reveal timeline keeps its own clock); three radii (26 rows, 32 cards, 38 stage and sheets); one section-title style; Home tiles use `Tag onArt`.

**X8 · polish · Repeated and misleading objects**
Wrong: the envelope carries five different screens (guardian mobile, apply note, send moment, Home stamp, empty applications). The shield on "who is your guardian" already shows a big green tick before anyone has approved.
Fix: guardian mobile step uses the phone render; the shield appears without its tick until approval, and the tick arriving is the approval moment.

### Home

**H1 · blocker · New player's Home: empty rail, no first step**
Wrong: straight after "ادخل الملعب" the player sees the heading "فرص ليك" with nothing under it, a score pill that says "—", and no instruction. `index.tsx:71` only shows the next-step card for profile, guardian, tag and review, so "upload your first match" is never said.
Fix: show the next-step card for `upload` as well. When `forYou` is empty, fill the rail with the top three opportunities that fit him with the chip "محتاج ماتش متقيّم" (the Opportunities tab already computes this), so he sees what the upload unlocks. Replace "—" with "سكورك بعد أول ماتش".
Shots: `home_new_0.png`, `home_new_1.png` (sheet `_s_homenew.png`)

**H2 · should fix · Hero card composition**
Wrong: the Upload pill and the QR button lie across the figure's thighs, his feet are cut by the card edge, and the level is written twice ("المستوى 4 من 5" on the tab above, "TALENT · LV 4" on the card).
Fix: crop the subject as a deliberate waist-up portrait (about 380 pt tall, anchored to the top) so the buttons sit on the dark floor gradient; keep the level in one place.
Shots: `_c_home_hero.png`, `en_home_0.png`

**H3 · should fix · "فرص ليك" leads with what he already applied to**
Wrong: the first two tiles for Youssef are Al Ahly and Pyramids, both marked "قدّمت".
Fix: order open-and-eligible first, applied last (or leave applied out: they live in "تقديماتي").
Shot: `home_ar_1.png`

**H4 · should fix · Stamp cards go to the wrong place, and tab jumps use the iris**
Wrong: "ماتشات متقيّمة" opens the upload flow; "مهارات اتقيّمت" opens the Me tab although `/skills` exists. "الكل", the stamps and the avatar switch tabs through a full iris, while the tab bar cross-fades to the same place.
Fix: rated matches opens his matches (or the latest rated video page); skills opens `/skills`; anything that lands on a tab uses the tab cross-fade, not `irisPush`.

**H5 · should fix · Glass rule broken once**
Wrong: `index.tsx:234` `<Rise i={5}>` fades a parent of the yellow `LimeButton` (Liquid Glass on iOS 26).
Fix: add `glass`. (The same scan flags `me.tsx:130`, outside this review.)

**H6 · idea · Make the pass feel alive**
The hero is correct but still. Count the Score up inside the white pill on arrival, and let the ring in the pill draw to 61%. Tie the ribbed art to scroll with a few points of parallax.

### Arrival

**A1 · blocker · The opening film is not there**
Wrong: `features/arrival/assets.ts:39` has `FILM_FILES = null` and no `intro.mp4` exists in `assets/render/stadium` or in the studio output. What plays is a 2.3 s push on a still of the centre circle. This is the founder's first five seconds.
Fix: render the stadium film described in that file (floodlights bank by bank, low glide to the ball, rise to top-down), then swap the two lines.
Shots: `in_0.png`, `in_1.png` (sheet `_s_intro.png`)

**A2 · blocker · Finish screen ("الملعب مستنيك") is a collage**
Wrong: two footballs at different scales (a large one in the background plate, a small one under the figure's foot), the figure's shadow does not read on the grass, his light does not match the floodlit plate, and the lime button covers the foreground.
Fix: render this as one Blender shot: the athlete standing in the stadium scene behind the single ball on the spot, real shadow on the grass, with the bottom 15% composed as empty grass for the button.
Shot: `_c_fin.png`

**A3 · blocker · Sign-up hero snaps on every step [code]**
Wrong: `setup.tsx` gives the hero seven heights in a row (0.46, 0.42, 0.46, 0.30, 0.60, 0.46, 0.32) and Stage applies height as a plain style, so the panel edge jumps up to 255 pt. Steps that use `heroNode` (name, year, pitch) swap instantly, and the backdrop flips between light and dark with no dissolve.
Fix: Stage animates hero height with `spring.flow` and cross-dissolves two stacked hero layers including the backdrop colour (the pattern `ApplyHero` already uses). Use 0.44 for every step except the pitch.
Shots: `_s_auth.png`, `_s_setup1.png`, `_s_setup2.png` (compare panel tops)

**A4 · should fix · Position picker**
Wrong: eleven identical dots with no names until one is tapped; the summary chips sit on the player's own goal next to the goalkeeper dot; the "consent sent" toast drops onto the top of the pitch at the moment the step appears.
Fix: quiet permanent labels under every dot (10.5 pt, 60% white); no summary chips on this step; confirm the consent on the previous step (the button reads "اتبعت" for half a second) instead of a toast here.
Shots: `_c_pos.png`, `su_pos2.png`

**A5 · polish · Copy and small controls**
"ج.شمال", "ظ.يمين", "ق.د يمين" read like a form: write "جناح شمال" in tags and chips. The guardian-mobile subtitle is three lines of law: keep "هنبعتله رسالة على واتساب يوافق منها" and move the law to the small line under the field. "الحدود" here is "البحر الأحمر" on the Clubs tab: pick one. Foot tiles show Latin "L / L·R / R" above Arabic words: use the small boot renders. Region chips select in white while governorates select with the glow, on the same panel. The year wheel's neighbours are cut by the box edge: widen the side fades to about 90 pt.
Shots: `su_gp0.png`, `su_foot0.png`, `su_reg1.png`, `_s_crops.png` (year)

**A6 · idea · Finish**
Once it is one render, let each summary chip land with a floodlight bank coming on (four chips, four banks), then the name. The haptic already exists.

### Opportunities and Clubs

**O1 · should fix · Bookmark leads nowhere; "قدّمت" exists twice; the pill is a riddle**
Wrong: saving an opportunity says "هنفكّرك قبل ما تقفل" but `savedOpportunities` is read nowhere, so there is no saved list. The "قدّمت" segment and the "تقديماتي" page show the same applications in two designs. The page is reached through a pill that shows only an icon and "2".
Fix: segments become "ليك / الكل / المحفوظ"; applications live only on "تقديماتي"; the pill reads "تقديماتي 2".
Shots: `op_you_0.png`, `op_applied_0.png`, `apps_0.png`, `opp_saved.png`

**O2 · should fix · The application is "under review" four seconds after sending**
Wrong: `logic/opps/apply.ts` moves the status after `REVIEW_AFTER_MS = 4000`. The page opens on step 1, then the title changes to "تحت المراجعة" under the player's eyes and a toast covers the crest. It reads as fake, and the page's own text promises 48 hours.
Fix: stay on "قدّمت" for the visit. Advance with the same quiet DEMO control the guardian page uses.
Shots: `ap_sent.png`, `app_0.png`

**O3 · should fix · Opportunity page checklist**
Wrong: when everything passes, eight green rows take about 400 pt and push "عن الفرصة" two screens down.
Fix: at 8/8 show the ring and the line "كل الشروط عندك. قدّم وانت مطمّن" with a "شوف التفاصيل" expander; show rows by default only when something fails.
Shots: `opp_2.png`, `opp_3.png`

**O4 · should fix · Two ways to confirm a destructive act**
Wrong: withdrawing an application uses an inline pair of pills at the bottom of the page; deleting a video uses `ConfirmSheet`.
Fix: use `ConfirmSheet` for both.
Shot: `app_cancel.png`

**O5 · polish · Clubs tab filters**
Wrong: seven chips wrap into two ragged rows above the wall.
Fix: one `HScroll` row.
Shots: `cl_0.png`, `en_cl_0.png`

**O6 · polish · Small truths**
"التكلفة 0 ج.م" should read "مجاناً". On the club page the referred players are white circles with a letter and read as placeholders: show one named, signed player with his story (already in the data) and the count, or real photos.
Shots: `opp_0.png`, `club_0.png`

**O7 · idea · Send moment**
The ring is drawn full from the start and the envelope just sits in it. Let the ring draw while sending, then the envelope shrinks into the club crest badge as it lands, with the success haptic on contact.
Shots: `ap_send.png`, `ap_sent.png`

### Match video

**V1 · should fix · Tagging: the players are too small to tap**
Wrong: the 16:9 frame is letterboxed inside the hero, so each player is about 15 by 25 pt and the brackets are smaller than a fingertip (rule 11 asks for 44 pt).
Fix: open the frame already zoomed to the box that contains all detections (the zoom exists, it only starts after the lock), and give each bracket a 44 pt hit area.
Shot: `tg_0.png`

**V2 · should fix · Video page while analysts are rating**
Wrong: the only thing at the bottom is a disabled lime button that says "المحللين بيقيّموا ماتشك". A status dressed as a dead button, on a screen with nothing else to do.
Fix: the status stays in the journey panel; the button becomes an active white "ارفع ماتش تاني" (or back to Home). Add the DEMO control here too, in place of a rating that silently arrives after 9 seconds.
Shots: `vd_review.png`, `vd_fresh.png`

**V3 · should fix · Reveal: the climax undersells itself**
Wrong: the number counts from 0 to 62 although the player knows he was 61, then shows "+1". The third clue ("المستوى: موهبة") gives away the band before the number. The timeline itself is good.
Fix: start the ring filled to the old Score, hold, then tick up to the new one with a heavy haptic per point. Tune the demo rating so the first reveal gives at least +3 or crosses a level. Swap the third clue for the match rating ("تقييم الماتش 3.6 من 5") and keep the level for the card.
Shots: `rvl_2.png`, `rvl_3.png`, `rvl_end.png`

**V4 · should fix · Upload, analyst focus step: white means two things**
Wrong: the active group tab and the chosen skills are all white pills, three on one panel.
Fix: chosen skills use the glow (Well) or a lime dot; white stays for the tab.
Shot: `up_2b.png`

**V5 · polish · Reveal rhythm and legibility [code]**
The three clues land on an even 850 ms beat, and the Score follows 20 ms after the last one leaves. Use 900, 750, 600 ms and 350 ms of near-darkness before the ring. "كارت حرّيف بتاعك اتحدّث" is grey on the goal net: raise it to `text2` on a dark pill.
Shot: `_c_rvl_end.png`

**V6 · polish · Details**
Kind tiles mix thin numerals (11, 5) with dim icons: give all four the same device. "زمن الموديل 38 ms" is engineer talk: "الموديل ردّ في 38 ms" or drop it. The video page shows likes although nothing in the app can like: keep views only. English: "8 skills rated in this match" touches the "Replay reveal" pill.
Shots: `up_1.png`, `tg_0.png`, `en_vid_1.png`

**V7 · idea · The card should show him**
Use the player's own best tagged frame, cut around the ring the model drew under him, as the art of the reveal card and of the Home pass. Real video is allowed by the contract, it removes the mannequin from the two most personal surfaces, and "the ring means you" pays off.

## 3. Good, do not change

- Sign-in (phone and code): the closest screen to the reference. The light that rises with each digit, the red wash on a wrong code, the flood on success.
- Club-lit cards with real crests: the featured opportunity, the Clubs wall, the opportunity hero.
- The apply flow: four steps, the hero that follows the step, the review step, the honest fit lines and the checklist's reasons when something fails.
- The which-foot step: the chosen boot lights up in the render.
- Tagging: ring locks and follows, "ده انت؟", the upload ring becoming the iris.
- The reveal's single-clock timeline, haptic score and card turn. Change the content per V3, not the structure.
- The guardian page: three-point timeline, the ring lighting at approval, the small DEMO tag.
- Empty states: one object, one true line, one action.
- The stadium renders (low pitch, wide stadium, top-down board): real grass and floodlights, up to the bar.
- The tab bar with the record ring as the brand mark, and the big thin numerals everywhere.
- The Egyptian voice: "اسمك إيه؟", "بتلعب فين؟", "محدش من حرّيف هيطلب منك فلوس".

## 4. Not checked

- Motion as it actually plays, frame rate and haptics: every motion item is from code. A3 and X3 should be confirmed on the phone before work starts.
- Liquid Glass and SF Symbols (excluded by the brief).
- The returning-visitor logo film, and the opening film (it does not exist).
- Keyboard on the device: the name fields, and the apply note. `apply/[id].tsx` has no keyboard lift, unlike `setup.tsx`; check that the note field and button stay visible.
- Real camera and gallery picking, the live on-device model (the web preview uses bundled detections), real upload.
- English beyond a spot-check: Home, Opportunities, opportunity page, apply, video page, Clubs, upload steps 0 to 2, three reveal frames. English arrival was judged from the builders' sheet.
- Other phone sizes and large text: everything was shot at 393 by 852.
- Empty and blocked states of Opportunities, Clubs and video were judged from the builders' screenshots, not re-shot.
- Note for the builders: the `scroll:` step in `app.mjs` scrolls the hidden Home scroller when another tab is open, so scrolled shots of other tabs taken that way are not scrolled. I scrolled with an `eval:` step that finds the scroller from a testID.

---

# Second pass: player area

Reviewed: Me tab, `/skills`, `/player-card`, `/levels`, `/plus`, `/checkout`, `/report`, `/notifications`, `/settings`, `/assistant`, and Home again (demo player, and a brand-new player straight after sign-up).
Screenshots for this pass are mine, in `d:\fotmob\studio\out\app\director2\` (`_s_` files are contact sheets). I walked it as the free demo player, as a Plus member after paying, and as a new under-18 player whose guardian has not approved yet. Motion is read from code and marked [code].

## 1. Verdict

1. This is the best-built part of the app, and it would not embarrass: a stage with a figure you spin, big thin numbers against a pro line, feet capsules straight out of the reference's language, one yellow for everything paid.
2. It does not yet win the three arguments the founder had with the old app. The profile's hero is the robot. The right-versus-left picture is a bright ball between two boots you can hardly see. The card is a quiet dark rectangle with a code that does not scan.
3. Figure, boots, capsules: the turntable is the right idea on the wrong model; the boots are wasted (dark on black, upstaged by the ball); the capsules are good but live apart from the boots they describe.
4. Free versus paid is elegant (one tag, ghost content, padlock lens) but only partly clear: the rule is never said, the skill count changes between 24 and 21, and Home keeps selling Plus to a member. The Plus page would convince a CEO. Checkout would not: nobody pays anything.
5. Home: H2, H3, H4, H5 are closed. H1 is half closed, and two new defects appeared (the QR button falls off the new player's card; members are still sold Plus). This pass: 3 blockers, 11 should-fix.

## 2. Punch list

### Cross-cutting (player area)

**PX1 · blocker · X1 is still open, and this is where it costs most**
Wrong: the mannequin fills 55% of the Me tab's first screen, is the hero of Skills in five poses, stands on the card and in the report. The "celebrate" pose used for the Mental group reads as an unposed T-pose.
Fix: as X1 (one skinned body, kit, human hands). Replace celebrate with a real pose. Nothing in this area can stand in for the figure, so this decides whether the profile impresses.
Shots: `me_0.png`, `sk_0.png`, `p_sk_mental.png`, `card_0.png`, `p_rp_1.png`

**PX2 · should fix · X2 applies here too: Skills when scrolled**
Wrong: `FloatBar`'s scrim (0.78 to 0 over `insets.top + 62`) is too weak. Text passes under the clock and the locked row slides under the back button. The landing position of "بالتفصيل" from Me puts a row exactly there.
Fix: use the same solid scrim as X2 in `FloatBar` (black to 85% to clear).
Shots: `feet_focus.png`, `p_sk_3.png`, `e_sk_1.png`

**PX3 · should fix · Four ways to confirm something final**
Wrong: delete video uses `ConfirmSheet`; withdraw application uses inline pills; erase account is a row that says "tap again"; cancel Plus has no confirmation at all (one tap on small grey text and a 799 EGP membership is gone).
Fix: `ConfirmSheet` for all four, with the safe choice as the bright button.
Shots: `p_plus.png`, `st_2.png`

### Me tab

**M1 · should fix · The feet preview wastes the boot**
Wrong: one small onyx boot, side on, on a dark panel between the two numbers. It is a turntable inside a tappable card inside the scroller, so three gestures compete on a 172 pt object and nothing says it turns.
Fix: the chalk boot (or the lit pair from K1), about 220 pt, static here. Spinning belongs to the detail page.
Shots: `me_1.png`, `_s_misc.png`

**M2 · should fix · New player: the one lime button is faded and hidden**
Wrong: `me.tsx:130` `<Rise i={2}>` fades the panel that holds "ارفع أول ماتش" (glass rule), and on first view that button sits exactly behind the floating tab bar.
Fix: add `glass`; when there are no skills use a shorter stage (about 0.48 of the height) so the button clears the bar.
Shot: `n_me_0.png`

**M3 · idea · The ring he stands in should be his Score**
The floor ring is decoration and the Score ring is a second, small ring in the nameplate. Draw the floor ring to 61% in lime with the rest dim, and count the number up beside the figure. "The ring is you" then pays off on the one screen that is about him. Second step: his strong leg carries the light (the `footmap` renders already exist).

**M4 · polish · Small things**
The handle and code line at the bottom (`text4`, tracked caps) is unreadable. English: "Commitm…" is cut in the third tile. "تقرير الكشّاف · جاهز تبعته لأي نادي" tells a free player it is ready, then opens a lock: say "مكتوب · يتفتح مع بلس". With no applications the row jumps to the Opportunities tab through the iris: use the tab cross-fade.
Shots: `me_3.png`, `e_me_1.png`

### Skills and feet

**K1 · blocker · Right versus left: the picture is about the ball**
Wrong: in the feet picture the white ball is the brightest and largest thing; the two onyx boots sit at the edges and almost vanish into the black case. Choosing a foot adds a faint lime puddle. The capsules below are centred, not under the boots, so picture and data are two separate things. This is the "luxurious real-3D right foot versus left foot" the founder asked for, and the assistant even calls it "مقارنة الرجلين 3D".
Fix: make the boots the capsules. Blender: the pair upright, toes to camera, no ball, each boot rendered twice from the same camera (graphite, and fully lit lime). In the app, lay the lit render over the dark one and clip it from the sole up to that foot's share with the same 1.3 s fill; numbers stay outside. Until then: the chalk pair on a light card, no ball, each boot above its own capsule.
Shots: `p_sk_3.png`, `feet_focus.png`, `sk_4.png`

**K2 · should fix · The free Skills page is mostly a lock, and the rule is never said**
Wrong: a free player sees only his overall top three. In Attack that is one tile and "7 مهارات كمان"; in Defence nothing but the lock. The count is 24 on the intro, the empty states and the Plus page, and 21 on Me, Skills and the lock.
Fix: free shows every rated skill as a tile with its name and a three-step bar (under, on, above the pro line) without the number; the top three keep their numbers. Plus adds numbers, distance to the line and trend. One line under the title states it. Say 21 everywhere for outfield players.
Shots: `sk_0.png`, `sk_def.png`, `pl_0.png`

**K3 · should fix · The 3D leaves as soon as you read**
Wrong: the pose is at the top and scrolls away; the eight tiles are flat. The poses do not mean their groups: Defence is the standing pose (the same picture as the empty state), Physical is the dribble. Outfield players get a "حارس" tab that only says it is not for them.
Fix: keep a compact hero pinned (about 120 pt) while the tiles scroll. Ask for two renders: a block or tackle for Defence, a sprint for Physical. Hide the goalkeeper tab unless he is one (upload already filters this way).
Shots: `p_sk_1.png`, `sk_def.png`, `sk_gk.png`

**K4 · polish · Data that reads as invented**
Attack, Physical and Mental are all exactly 63. "الجودة 84 / 63" has no unit or scale. A notification still says "المراوغة 4.4 من 5" after everything else moved to 100.
Shots: `p_rp_0.png`, `p_sk_3.png`, `nt_0.png`

**K5 · idea · Put the skills on the body**
Tapping a skill tile lights where it lives on the figure (feet for dribbling, head for aerials, chest for strength), the way `footmap` lights one leg. That is the "3D view of skills" in one gesture.

### Player card and levels

**C1 · should fix · The card screen**
Wrong: no primary action (Share and the code button are both glass). The code is a made-up matrix, so a CEO who points a camera at it gets nothing. The six lines are Latin (DRB, SPD…) although Arabic labels exist in `CARD_STATS`, and in Arabic each number sits next to the wrong label. "DRB 71" is an average of four skills while Skills says "المراوغة 80".
Fix: "شارك الكارت" becomes the lime button. Generate a real QR for `hareef.app/p/<username>` and keep the mark in its centre. Use `L(s.label)`, number tight to its own label. Name the averaged line differently from the single skill (for example "بالكورة").
Shots: `card_0.png`, `card_1.png`, `_s_card.png`

**C2 · idea · Give the card a material**
Tilt, sheen and flip are right, but the body is a flat black gradient. Render the blank card in Blender (dark brushed metal, bevelled edge, lime foil rim) at three light angles and cross-fade them with the tilt; set the live data on top. It becomes an object.

### Plus, checkout, report

**P1 · blocker · Checkout: nothing is paid**
Wrong: choose a method, press "ادفع 799 ج.م", and 1.5 seconds later "بقيت بلس". No wallet number, no code, no card. With Fawry selected it still succeeds at once, which every Egyptian knows is impossible. The four methods have generic icons, not their marks (and "Vodafone Ca…" is cut in English). The buyer is 16 and nothing mentions his guardian.
Fix: one real step per method before success. Vodafone Cash (default): his number prefilled, the arrival keypad to edit, then "افتح فودافون كاش ووافق على الطلب" with the ring waiting. Fawry: a reference number in big thin numerals, copy, "ادفع خلال 48 ساعة", and the flow ends as waiting, with the DEMO control to complete it. Real brand marks, in white. On the total step: "الإيصال هيتبعت لولي أمرك على واتساب". Success shows a receipt number.
Shots: `ck_0.png`, `ck_0b.png`, `ck_1.png`, `ck_2.png`, `e_ck0.png` (sheet `_s_me3.png`)

**P2 · should fix · After paying**
Wrong: Home still shows "حرّيف بلس · جرّب" to a member (the card in `index.tsx` has no `isPlus` check). Coming back from success, the locked blocks are simply open: the moment he paid for is not shown. The three hero objects (padlock, medal, trophy) are unrelated.
Fix: Home shows the member state or nothing. On return, the lock he tapped opens once (padlock lens swings, numbers count up). In checkout keep one object: the padlock, closed, then open on success (one new render).
Shots: `p_home_end.png`, `ck_2.png`

**P3 · should fix · The report must be worth 799**
Wrong: it repeats numbers from Skills; the analyst's note is already free on the video page; the new thing is "قيمته التقديرية 125K – 195K ج.م", a price on a 16-year-old from a demo formula.
Fix: make it the document a club receives: letterhead, date, analyst's name and licence, report number, Score across his matches, his position against the average for his age, three concrete drills. Share as a PDF. Drop the valuation or replace it with the level he projects to.
Shots: `p_rp_0.png`, `p_rp_1.png`, `p_rp_2.png`

**P4 · polish · Plus and checkout details**
The yearly tile should say what it is per month (67 ج.م). Step dots are lime inside a yellow flow. The label pill sits on the padlock (X5). The price in Settings is typed by hand instead of read from `PLANS`.
Shots: `pl_0.png`, `ck_0.png`, `st_0.png`

### Notifications, settings, assistant

**N1 · polish · Three small honesty points**
Notifications: "من يومين" is listed above "امبارح". Assistant: "سارة من فريق حرّيف" joins 1.7 seconds after asking for a person; give it the DEMO tag or say when a person answers. Settings: "ابدأ الديمو من الأول" sits among real settings without the DEMO tag.
Shots: `nt_0.png`, `as_2.png`, `st_2.png`

### Home, checked again

| Item | Status | What I saw |
|---|---|---|
| H1 | half closed | The next-step card now covers upload, and the score pill says "سكورك بعد أول ماتش". But the default new player is under 18 with the guardian still pending: `checkEligibility` returns `guardian` for every opportunity, so "فرص ليك" is again a heading with nothing under it. Same if the profile is incomplete. |
| H2 | closed | Waist-up crop, buttons on the dark band, level said once. |
| H3 | closed | The rail leads with open trials. |
| H4 | closed | Stamps go to the latest rated video, applications and skills; tab jumps cross-fade. |
| H5 | closed | `glass` is on the Plus card. |

**HN1 · should fix · Finish H1**
Fix: when the reason is `guardian` or `profile`, still list the three trials that match his age and position, with the chip "بعد موافقة ولي أمرك" or "كمّل بروفايلك".
Shots: `n_home_0.png`, `n_home_1.png` (sheet `_s_nhome.png`)

**HN2 · should fix · New player: the QR button falls off the card**
Wrong: the long white pill plus "ارفع ماتش" plus the QR circle are wider than the card, so the QR is clipped away, and the Upload pill touches the card edge.
Fix: for a player with no Score, drop the QR (he has no card worth showing) or shorten the pill to "سكورك لسه".
Shot: `n_home_0.png`

**HN3 · polish · Iris origin**
The stamps and the score pill call `irisPush` without the press event, so the iris opens from the centre of the screen instead of from what was tapped. Pass the event.

## 3. Good, do not change

- The Me stage: a figure you turn with your thumb, standing in the ring, with haptic ticks. Keep the mechanic exactly; change the model.
- The nameplate with the Score ring, and three big numbers against the pro line.
- The feet capsules and their timing: they fill when they scroll into view, then the picture commits to the stronger foot.
- `LockedTeaser` and the report veil: real shape behind, padlock in a lens, one yellow glow, one line. Paid looks like an invitation.
- The Plus page: card, four lines, two price tiles, the price inside the button.
- The receipt step: ticket perforation, the saving as its own line, the thin total.
- Levels: five stops on the ring, the next level with his real numbers. The clearest screen in the area.
- Notifications (new glows, the rest is quiet) and the plain-words privacy panel in Settings.
- The card's tilt, sheen and flip.
- Every empty state for the new player: skills, report 0 / 12, levels, notifications.

## 4. Not checked

- Motion on the phone: turntable inertia, tilt sensor, capsule fill, card flip, checkout success. Judged from code only.
- Whether the count-ups stay smooth: `CountTxt` sets state on every frame on the JS thread, and Me runs six at once. Worth one look on the device.
- Share sheets, the assistant with the keyboard open, scanning the code.
- Plus-member versions of the video and application pages.
- Other phone sizes. English is a spot-check of every screen top, not every state.
- During my runs the bundle broke twice on half-saved edits in `opportunity/[id].tsx` and `club/[id].tsx` (other teams, mid-work). Not findings; I re-shot what they blanked.
