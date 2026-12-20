# Validation photos: sources and licences

> ملخص: دي صور الاختبار الوحيدة المسموح بيها في المشروع، وكلها بورتريهات رسمية لشخصيات عامة بالغة.
> a1 و b1 و b2 ملكية عامة (أعمال موظفين في الحكومة الأمريكية)، ومحطوطين هنا.
> a2 مش ملكية عامة (رخصتها CC BY 3.0) شلناها من الريبو؛ لو محتاجها نزّلها بنفسك من الرابط تحت.

The engine tests use four official portraits of two adult public figures: `a1` and `a2` show one man, `b1` and `b2`
another. The identity checks depend on that pairing. The images are 960 px wide copies of the Wikimedia Commons files
listed below. Their embedded IPTC captions name the photographer, and the source was matched on those captions.

| id | In this repo | Commons file | Photographer, date | Licence | Size, SHA-256 (first 16 hex) |
|---|---|---|---|---|---|
| a1 | yes | [File:President_Barack_Obama.jpg](https://commons.wikimedia.org/wiki/File:President_Barack_Obama.jpg) (White House Flickr 8390033709, P120612PS-0463) | Pete Souza, Official White House Photo, 2012-12-06 | Public domain, `PD-USGov-POTUS` (work of an employee of the Executive Office of the President) | 960x1199, 0b290c69894c6779 |
| a2 | **no** | [File:Official_portrait_of_Barack_Obama.jpg](https://commons.wikimedia.org/wiki/File:Official_portrait_of_Barack_Obama.jpg) (Change.gov newsroom) | Pete Souza, The Obama-Biden Transition Project, 2009-01-13 | **CC BY 3.0**, not public domain. The embedded metadata says "© 2008 Pete Souza", "Copyrighted" | 960x1307, ff969230b4a2262c |
| b1 | yes | [File:Joe_Biden_presidential_portrait.jpg](https://commons.wikimedia.org/wiki/File:Joe_Biden_presidential_portrait.jpg) (whitehouse.gov) | Adam Schultz, Official White House Photo, 2021-03-03 | Public domain, `PD-USGov-POTUS` | 960x1200, 97b6d17c2fbee83a |
| b2 | yes | [File:Biden_2013.jpg](https://commons.wikimedia.org/wiki/File:Biden_2013.jpg) (White House Flickr 8508244102, V011013DL-0556) | David Lienemann, Official White House Photo, 2013-01-10 | Public domain, `PD-USGov-POTUS` | 960x1202, 37237d49070baa80 |

Licences were checked on the Commons file pages on 2026-12-20.

## Why a2 is not in the repo
The project's rule is that the test set is public domain only. a2 was taken during the presidential transition and was
released on Change.gov under CC BY 3.0. That licence allows reuse with attribution ("Pete Souza, The Obama-Biden
Transition Project", a link to the licence, and a note of changes), but the photo is not public domain. To run the
four-photo tests, download it locally into `studio/avatar/validate/a2.jpg` and keep the attribution. Then rebuild its
cut-out with `studio/photo/page_test.mjs a2`. The derived landmark and mask data for a2
(`studio/look/out/faces/a2.json`, `studio/look/out/hair/a2.json`) are numbers, not the image, so they stay in the
repo. The attribution above covers them.

## Conditions that are not copyright (read before any use beyond internal tests)
- The embedded captions of a1, b1 and b2 carry the White House's usual notice: the photo "may not be manipulated in
  any way" and may not be used in "commercial or political materials, advertisements, emails, products, promotions
  that in any way suggests approval or endorsement". Commons treats this as a non-copyright restriction. The images
  are still public domain under US copyright law.
- The people shown have personality rights. Commons flags this on b1.
- Use: internal evaluation of the face pipeline only. Do not put these photos, their cut-outs or renders of the 3D
  head made from them in marketing, store screenshots, demos to third parties or anything public.

## Derived files in this repo
| File | What it is |
|---|---|
| `studio/photo/out/cut_{a1,b1,b2}.png` | The photo engine's card cut-outs of a1, b1 and b2: 1200x1040 RGBA PNG. These are the exact inputs of the 3D slots |
| `studio/photo/out/cuts.json` | Cut timings and pose for a1, a2, b1 and b2 (numbers only) |
| `studio/look/out/faces/{a1,a2,b1,b2}.json` | Face Landmarker output on each cut-out: points, z, blend, matrix |
| `studio/look/out/hair/{a1,a2,b1,b2}.json` | The hair mask (128x128, base64) and measures for each cut-out |
| `studio/look/out/likeness/likeness.json`, `studio/look/out/hair/{auto,stress}.json`, `studio/look/out/k2/*` | Metrics |

## Rules for adding test photos
- Adults only. Never a photo of a minor, including the app's own users, in any test, sheet or repo.
- Public domain or a written consent that covers this use. Record the source and licence here before the file lands.
- Never fetch other people's photos from social media or search results.
