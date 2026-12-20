# HAREEF · حرّيف

*A SYRA product. Football talent discovery and digital tryouts for Egypt. Demo build for Expo Go on iOS 26.*

A young player uploads match video, tags himself with on-device AI, certified analysts rate 24 skills, he gets a
Score and applies to club trials. "حرّيف" is Egyptian for a player who can really play.

## Run it on an iPhone (Expo Go)
1. Install **Expo Go** (SDK 58) on an iPhone running **iOS 26** (real Liquid Glass). Older iOS and Android get a blur stand-in.
2. On this computer:
   ```bash
   cd d:\fotmob\hareef
   npx expo start --no-dev --minify     # add --tunnel if the phone is on another network
   ```
3. Scan the QR code with the iPhone camera.
4. On the opening screen tap **"جرّب كـ يوسف"** to enter as the demo player. The sign-up code in the real flow is **123456**.

## What is where
| Path | Contents |
|---|---|
| `src/app` | Screens (Expo Router). Tabs: Home, Opportunities, Clubs, Me; the centre of the tab bar is the record button |
| `src/ui` | The design system: panels, wells, glow, Apple Liquid Glass wrappers, buttons, the `Stage` step flow, the iris transition |
| `src/features` | Screen-specific components per area |
| `src/data`, `src/store`, `src/services`, `src/logic` | Demo data (Egyptian clubs, opportunities, 24 skills, 27 governorates), state, mock backend, on-device AI |
| `assets/render` | 3D imagery rendered in Blender (Cycles): night stadium with real grass, boots, the athlete figure, objects, the brand mark |
| `assets/clubs` | Real club crests (trademarks of their clubs; demo use only) |
| `docs/DESIGN.md` | The design contract every screen follows |
| `docs/DEMO_SCRIPT_AR.md` | The 8-minute demo script (Arabic), with the pre-meeting checklist |
| `docs/DIRECTOR_REVIEW.md` | The independent creative-director review (two passes) the build was corrected against |
| `d:\fotmob\studio` | The render studio: Blender scripts, `LOOK.md`, and `app.mjs`, which screenshots the app at iPhone size |

## Design in one paragraph
One black stage, one signal. Black and white are the identity; lime `#B0FF00` marks the primary action and whatever
is selected; yellow `#D9E342` is the paid tier. Content sits on dark panels; Apple Liquid Glass (through
`expo-glass-effect`) is used only for floating controls; icons are SF Symbols. The symbol is a ball inside a ring,
and the ring is the record button, the marker the AI puts under the tagged player, the Score, and the transition.

## AI in this build
| Feature | Runs where | Model |
|---|---|---|
| Tag yourself + tracking | On the phone, in a hidden WebView (WASM) | MediaPipe Tasks Vision · EfficientDet-Lite0 (person) + a SORT-style tracker; offline fallback for the bundled clips |
| Help assistant | Offline brain by default; optional Claude API | `claude-opus-5-5` when `EXPO_PUBLIC_ANTHROPIC_API_KEY` is set (demo only: never ship a key in a client) |
| Analyst rating, Score | Simulated in the mock backend | |

## Notes
- Demo data only. Players are fictional. Club names and crests are real and used without any partnership: a release needs each club's permission.
- The athlete is a faceless mannequin in a football kit; its body is derived from the Mixamo "Y Bot" (Adobe). Rendered images are understood to be usable commercially, but confirm against Adobe's terms, or replace it with a licensed human model, before a public release.
- The boots in the renders are photogrammetry scans from Google Scanned Objects (CC-BY 4.0) with the maker's marks removed; replace them with licensed or original models before release. Other 3D sources are listed in `d:\fotmob\studio\SOURCES.md`.
- Rating, analyst notes, payments (Vodafone Cash, Fawry, InstaPay, Meeza), the guardian consent message and the human hand-off in the assistant are simulated; small "DEMO" controls advance them during a presentation.
- Not yet run on a physical iPhone: everything was verified in a web preview at iPhone size (layout, copy, flow) and by building the iOS and Android bundles. Liquid Glass, SF Symbols, haptics, video and the on-device model need a pass on the device.
- Expo Go always shows its own icon; the HAREEF icon (`assets/hareef.icon`, layered for iOS 26) appears in a development or store build.
