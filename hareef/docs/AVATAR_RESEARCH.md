# HAREEF: "your own face and hair on the 3D athlete" — research and recommendation

Research date: 2026-12-19. Method: public web pages only. Nothing was signed up for, no image was uploaded anywhere, no paid API was called.

How to read this: every factual claim has its source linked next to it. Anything marked **(inference)** is my own reasoning, not something a source states. Anything marked **(not verified)** I could not confirm today.

Limits of this research, stated up front:

- Reddit blocks the crawler I used, and I could not read X or YouTube comments. "What users say" below therefore comes from blogs, trade press, vendor forums (Google AI developer forum, OpenAI community, Hugging Face discussions) and one academic user study. There are no Reddit quotes in this report.
- I found **no independent, side-by-side likeness test** of the selfie-to-avatar SDKs (Avaturn, MetaPerson, KeenFace). Every likeness claim for them is the vendor's own.
- The live 3D Arena leaderboard page did not expose its table to my reader, so I do not quote its ranks.

---

## 1. The short answer

1. **Primary pipeline: identity-preserving image editing of our own Blender renders.** Send our rendered athlete still plus the player's selfie to a top image-editing model, get back "this player as the HAREEF athlete", check the result automatically with a face-recognition score, and paste only the head region back onto our untouched render. This fits an app that mostly shows pre-rendered stills, it handles hair far better than any 3D method, and it is the only family with strong public leaderboards behind it. Best current models by public arena ranking: OpenAI GPT-Image-2.5 Sunburst and GPT-Image-2.6 Sunburst ([LMArena image edit, 16 Dec 2026](https://arena.ai/leaderboard/image-edit), [multi-image edit](https://arena.ai/leaderboard/image-edit/multi-image-edit)).
2. **Runner-up: a true 3D head on our body**, re-rendered in Blender. Avatar SDK MetaPerson (head-only GLB with a generated haircut) or KeenFace (bald head in MetaHuman topology, more geometric detail, needs hair from us). This is what makes the 24-frame turntable consistent, but the look is "good game avatar", not photoreal, and it costs $800 a month or about €15 a head.
3. **Privacy-first fallback: fully on-device in the WebView.** MediaPipe face landmarks and hair segmentation, the player's own photo projected onto our head as a texture, hair picked from a preset library and tinted. The photo never leaves the phone. Recognisable from the front, weak from the side.
4. **"95% match" is not a real number in the way the founder means it.** No system, and not even two real photos of the same person, scores 0.95 on the standard metric. What can be honestly promised is a **pass rate**: "at least 95% of avatars are verified as the same person as the selfie by a face-recognition model, front view". Details in section 3.
5. **The biggest blocker is legal, not technical.** Google's image models (Nano Banana family) are contractually **not usable** in an app likely to be accessed by under-18s, on both the Gemini API and Vertex AI. OpenAI allows apps that serve minors, with conditions, but I could not confirm whether its image model accepts edits of a real teenager's photo. Egypt's data law treats children's data as sensitive and requires a licence for cross-border transfer. Details in section 4.

---

## 2. What changed in 2026 (landscape facts)

- **Ready Player Me is gone.** Netflix announced the acquisition on 19 December 2025 and said services, including the avatar creator and PlayerZero, would wind down on 31 January 2026 ([TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/)). A competitor's status roundup says the creator, PlayerZero and the developer APIs went offline on that date ([Avatar SDK blog, 31 Aug 2026](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)). Your belief is confirmed.
- **Union Avatars** "stopped responding in July 2026, with no public shutdown notice we could find", per the same competitor roundup ([Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)). Treat as dead. Single source, and that source is a competitor.
- **in3D** now sits under Goodsize Inc., the same company as Avaturn, per the same roundup ([Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)). I did not verify in3D's product status separately.
- **Still alive:** Avaturn, Avatar SDK (MetaPerson), Genies (stylized, Unity only), MetaHuman, Reallusion Character Creator ([same roundup](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)). Copresence is not in that roundup but still has a live App Store listing ([App Store](https://apps.apple.com/us/app/copresence/id6447062811)).
- **New entrant:** KeenFace, a photos-to-3D-head cloud service from KeenTools, launched October 2026 ([Digital Production, 22 Oct 2026](https://digitalproduction.com/2026/10/22/keenface-photos-3d-heads/)).
- **Image models moved fast.** The current image-editing leaders did not exist a year ago: GPT-Image-2.5 and 2.6 (OpenAI), MAI-Image-2.7 (Microsoft), Nano Banana 3 (Google, 8 Dec 2026), FLUX 3.1 Image (Black Forest Labs, 3 Dec 2026), Seedream 5.5 (ByteDance, 9 Nov 2026) ([Artificial Analysis editing leaderboard](https://artificialanalysis.ai/image/leaderboard/editing), [Google](https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/), [BFL](https://bfl.ai/blog/flux-3-1), [ByteDance Seed](https://seed.bytedance.com/en/blog/more-realistic-images-more-stable-editing-across-100-rounds-introducing-seedream-5-5)).

---

## 3. Is "95% match" real and measurable?

### 3.1 What engineers actually measure

| Metric | What it is | Used where |
|---|---|---|
| **Identity cosine similarity ("CSIM", "ID similarity")** | Run a face-recognition network (almost always ArcFace) on the selfie and on the avatar image. Each gives a vector. The cosine of the angle between them is the score, from about 0 (unrelated) to 1 (identical image). | Every head-avatar paper and every identity-preserving image paper cited below. |
| **Verification pass rate** | Pick a threshold on that cosine so that two *different* people pass only rarely (for example 0.1% of the time). Report the share of avatars that pass against their own selfie. | Biometrics practice. One benchmark calls it "identity match rate" ([Phota Labs benchmark, Sept 2026](https://arxiv.org/abs/2609.04151)). |
| **Rank-1 identification** | Among N players' selfies, is the avatar's nearest selfie the right one? | Avatar SDK's own test ([vendor blog](https://avatarsdk.com/blog/2023/06/08/avatars-you-can-recognize/)). |
| **NoW benchmark** | Face *shape* error in millimetres between a reconstructed mesh and a 3D scan. Only relevant for true 3D heads. | [NoW leaderboard](https://now.is.tue.mpg.de/nonmetricalevaluation.html) |
| **Human panel** | Show people the avatar and two selfies; ask which person it is. | Recommended for stylized looks ([StyleID, Apr 2026](https://arxiv.org/html/2604.21689v1)). |

### 3.2 What the best systems reach today

All numbers below are copied from the linked sources. None is mine.

| System type | Reported identity cosine | Source |
|---|---|---|
| One-shot 3D head avatars, **same video, near-frontal** (the easy case) | GAGAvatar 0.816 and 0.862; LAM 0.822 and 0.865 (VFHQ and HDTF datasets) | [LAM paper, tables 1 and 2](https://arxiv.org/html/2502.17796v2) |
| Newest one-shot head avatar, self-reported | OMG-Avatar 0.869 (VFHQ), 0.943 (HDTF) | [OMG-Avatar, CVPR 2026](https://arxiv.org/html/2603.01506v1) |
| The same head avatars seen from **new angles** | LAM 0.48 and 0.63; GAGAvatar 0.47 and 0.69; OMEGA-Avatar 0.54 and 0.67 | [OMEGA-Avatar, table 2](https://arxiv.org/html/2602.11693) |
| Commercial image editors given a reference photo | GPT-Image-2: 0.64 generation, 0.68 editing. "NB2" (the paper's abbreviation, presumably Nano Banana 2): 0.50 and 0.62. GPT-Image-2.5 Sunburst: 0.62 and 0.69 | [Phota Labs benchmark](https://arxiv.org/html/2609.04151v2). Caveat: written by a company that sells an identity product and ranks its own system first. |
| Same editors plus that vendor's "persistent identity layer" | 0.75 to 0.81 | [same paper](https://arxiv.org/html/2609.04151v2) |
| Open identity adapters on FLUX | InfiniteYou ID loss 0.209, PuLID-FLUX 0.225. ID loss is defined as 1 minus cosine, so about 0.79 and 0.78 | [InfiniteYou paper, table 1](https://arxiv.org/html/2503.16418v1) |
| Best face **shape** from one image | 0.76 to 0.90 mm median error (TokenFace, FlowFace, MICA) | [NoW leaderboard, updated 27 Oct 2025](https://now.is.tue.mpg.de/nonmetricalevaluation.html) |

Three facts that matter more than the table:

1. **Small faces lose identity.** When the face is under 10% of the image height, GPT-Image-2 drops from about 0.71 to 0.56 and NB2 from about 0.70 to 0.49 ([Phota Labs benchmark](https://arxiv.org/html/2609.04151v2)). A full-body athlete shot is exactly this case. **(inference)** Generate the head at large size and composite it; do not ask the model for a full-body image and hope the face survives.
2. **A stylized "3D look" breaks the measuring tool.** ArcFace similarity on the same people fell from 0.83 on photographic images to 0.44 on stylized ones, while a human-calibrated metric stayed around 0.80 to 0.83. The authors write that photo-trained identity encoders "exhibit severe brittleness under stylization" and that "identity preservation under stylization remains an unsolved evaluation problem" ([StyleID](https://arxiv.org/html/2604.21689v1)). **(inference)** If HAREEF goes for a photoreal CG look (EA FC style), the automatic score is meaningful. If it goes cartoon, the number will look bad even when the likeness is good, and only a human panel can judge.
3. **The ruler itself is not 95% accurate across poses.** The open ArcFace-class model I recommend for scoring reports 99.65% verification accuracy on easy frontal pairs (LFW) but 95.19% on frontal-versus-profile pairs (CFP-FP) and 90.93% on cross-pose pairs (CPLFW), on *real photographs* ([AuraFace model card](https://huggingface.co/fal/AuraFace-v1)).

### 3.3 What can honestly be promised

- **Not promisable:** "0.95 similarity". No published system reaches it outside one self-reported dataset result, and stylization pushes scores down.
- **Promisable, and verifiable in code (inference, to be confirmed by our own test in section 8):** "At least 95% of generated front-view avatars pass automated same-person verification against the player's selfie, at a threshold where two different players pass less than 0.1% of the time. Avatars that fail are regenerated automatically or the player is asked for a better photo." One study calibrated an ArcFace threshold of about 0.50 at a 0.1% false-match rate on its own dataset ([arXiv 2305.18216](https://arxiv.org/pdf/2305.18216), as summarised by search; thresholds are dataset-specific and must be calibrated on our own players).
- **In the app:** show a "match" badge only when the check passes. Do not show a raw percentage to the player; a 0.72 cosine is a strong match but reads as "72%" and will feel like a failure.

---

## 4. The legal and terms gate for under-18 faces

I am not a lawyer. This section flags what the published terms say; it needs Egyptian counsel before launch.

### 4.1 Egypt

- Children's data is classified as **sensitive**, alongside biometric data. Processing sensitive data requires "a permit or a licence from the Center" (the Personal Data Protection Centre) plus explicit written consent ([Chambers Data Protection 2026, Egypt](https://chambers.com/practice-guides/guides/data-protection-privacy-2026/egypt/law-and-practice)).
- **Under 15:** "valid consent must be obtained from the child's guardian in writing". **15 and over:** "the child, or their guardian, must give their written consent" ([same guide](https://chambers.com/practice-guides/guides/data-protection-privacy-2026/egypt/law-and-practice)). HAREEF's 14-year-olds fall under the guardian rule.
- Data collected in games and competitions must be minimal and "may not later be used in any operations involving profiling, tracking or behavioural monitoring of children" ([same guide](https://chambers.com/practice-guides/guides/data-protection-privacy-2026/egypt/law-and-practice)).
- **Cross-border transfer** needs a licence or permit from the Centre and an adequate destination country; data may go only to the countries named in the licence ([same guide](https://chambers.com/practice-guides/guides/data-protection-privacy-2026/egypt/law-and-practice)).
- The Executive Regulations were issued 1 November 2025 with a grace period that ended 31 October 2026, so the regime is now in force. Fines run from EGP 200,000 to EGP 5 million ([Clyde & Co, Jan 2026](https://www.clydeco.com/en/insights/2026/01/egypt-regulatory-update-on-data-privacy), [CMS](https://cms.law/en/are/legal-updates/egypt-s-pdpl-executive-regulations-issued-one-year-compliance-countdown-begins)).

**(inference)** Every cloud option in this report sends a child's face photo outside Egypt. That is a cross-border transfer of sensitive data and needs guardian consent plus the Centre's licence. Only the on-device pipeline avoids the transfer.

### 4.2 Provider terms

| Provider | What the terms say about under-18s | Effect on HAREEF |
|---|---|---|
| **Google Gemini API** (Nano Banana models) | "You must be 18 years of age or older to use the APIs." You may not use the services in an app that "is directed towards or is likely to be accessed by individuals under the age of 18." Terms effective 23 March 2026 ([Gemini API Additional Terms](https://aistudio.google.com/docs/terms)). | **Blocked.** HAREEF's users are 14 to 18. |
| **Google Vertex AI** | "Customer will not, and will not allow End Users to, use a Generative AI Service as part of a website, Customer Application, or other online service that is directed towards or is likely to be accessed by individuals under the age of 18." Section 20(d) ([Google Cloud Service Specific Terms](https://cloud.google.com/terms/service-terms)). | **Blocked**, same reason. |
| Google's answer when developers ask for clarification | "We can't provide specific legal guidance on this forum." ([thread 1, Oct 2026](https://discuss.ai.google.dev/t/clarification-on-under-18-restriction-for-a-parent-operated-image-service/195107), [thread 2, Oct 2026](https://discuss.ai.google.dev/t/age-restriction-under-18-is-routing-minors-away-from-gemini-api-acceptable/188423)) | No workaround is confirmed. |
| **OpenAI API** (GPT-Image) | Serving minors is allowed with safeguards. "You should not use OpenAI services to process any personal data of children under 13 or the applicable age of digital consent without first implementing zero data retention." Organisations must comply with child-protection and privacy law; OpenAI may audit ([Under-18 API guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)). | **Allowed in principle.** Requires zero data retention, age-appropriate safeguards, and compliance with Egyptian law. |
| OpenAI: will the image model accept a teenager's photo? | At the 4o image launch (March 2025) OpenAI's system card said "At launch, editing uploaded images of photorealistic children will not be allowed. We will evaluate whether we can safely allow edits in the future." I have this only through a search summary of a [mirrored copy of the card](https://www.rivista.ai/wp-content/uploads/2025/03/1743001533544.pdf); the [OpenAI addendum page](https://openai.com/index/gpt-4o-image-generation-system-card-addendum/) I could open does not show that passage. The [Images 2.5 system card, 8 Sept 2026](https://deploymentsafety.openai.com/chatgpt-images-2-5) says OpenAI runs "multiple evaluation stacks for higher-risk categories around minors" and checks all input images, but does not say whether such edits are now allowed. | **Not verified. This is the single biggest technical risk for the primary pipeline.** It must be answered by OpenAI in writing before any minor's photo is sent. |
| **Black Forest Labs** (FLUX) | The usage policy (revised 4 Aug 2026) bans sexual, violent or harmful depictions of minors and abusive depictions of real people. It states no age requirement for end users ([BFL usage policy](https://bfl.ai/legal/usage-policy)). | No contractual bar found. Moderation behaviour on teen photos not verified. |
| **fal.ai** (host for many models) | Account holders must be 18. The acceptable-use policy requires any "legally required age-gating and verification" for end users ([fal terms](https://fal.ai/terms), [fal AUP](https://fal.ai/legal/acceptable-use-policy)). | Usable as a host by an adult-run company; we carry the age-gating duty. |
| **BytePlus** (Seedream), **Microsoft** (MAI-Image), **Meta** (Muse Image) | I could not retrieve the relevant clauses ([BytePlus AUP page](https://docs.byteplus.com/en/docs/legal/acceptable_use_policy_byteplus_genai) returned navigation only). | **Not verified.** |
| **Avaturn** | "You must be at least 13 years of age." Under 18 only with a parent or guardian who agrees to the terms. Terms last updated 26 January 2023 ([Avaturn terms of use](https://docs.google.com/document/d/e/2PACX-1vT5_TR6-MNs29LqI-LLKHvIKHVE0iluuapOpHODGRVDaqyfuCsEgaiE3ZIliI1-FN_-9rxJZ3iVo_jJ/pub)). | Allowed with guardian involvement. Policy text is old (it still relies on "Privacy Shield", per its [privacy policy](https://docs.google.com/document/d/e/2PACX-1vT-lYthxjPO4SbgkB2kJN8dTFWvRVdF3srOs37oRBgL7IYXK0PAD62u-tF8JXo8ULV6_KVfRW_kuIMo/pub)). |
| **Avatar SDK (Itseez3D)** | The privacy policy does not mention children or age limits at all. It says "We may use data from Images (including depth data) in order to improve our products and services", including training. Storage on AWS in the US "or in other countries", naming Cyprus and Armenia, and it mentions a Russian affiliate to which images are "not copied" ([Avatar SDK privacy policy](https://avatarsdk.com/privacy-policy/)). A custom data-retention policy is offered on the Pro plan ([pricing](https://avatarsdk.com/pricing-cloud/)). | No stated bar, but silence is not permission. Needs a contract that forbids training on our players' photos. |
| **Self-hosted open models** (Qwen-Image-Edit-2511, FLUX.2 klein 4B, both Apache 2.0) | No provider terms, no provider moderation, no provider retention ([Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511), [FLUX.2 klein licences](https://docs.bfl.ai/flux_2)). | **(inference)** The cleanest cloud route for minors: the photo touches only a GPU we rent. Still a cross-border transfer if the GPU is outside Egypt. |

---

## 5. Findings by family

### 5.1 Photo-to-avatar services and SDKs

**Avaturn** (Goodsize Inc., Delaware)
- Input and output: the API takes a frontal photo plus two side photos and a body type; avatar comes back as GLB ([create avatar with API](https://docs.avaturn.me/docs/integration/api/create-avatar-with-api/)). Rigged body, ARKit blendshapes and visemes ([avaturn.me](https://avaturn.me/)).
- Integration: an iframe at `https://<subdomain>.avaturn.dev` driven by the `@avaturn/sdk` package; an `export` event fires with the GLB when the user presses Next ([web integration](https://docs.avaturn.me/docs/integration/web/html/)). That iframe can sit in a React Native WebView **(inference)**; the docs give no React Native example.
- Price: the docs say you can use Avaturn in your app for free and "There are no limits on the number of avatars created or number of exports" ([what is Avaturn](https://docs.avaturn.me/docs/what-is-avaturn/)). PRO is $800 a month for up to 1,000 avatars plus $0.15 each beyond that, and unlocks the API, your own branding and your own user management ([pricing](https://avaturn.me/pricing)).
- Terms that bite: avatars may be used commercially "only after notifying us"; you must credit and link to Avaturn; the avatar "shall vest in and remain the sole and exclusive property of Avaturn"; PRO is limited to startups founded after 2021 with revenue under $1M ([terms](https://docs.google.com/document/d/e/2PACX-1vT5_TR6-MNs29LqI-LLKHvIKHVE0iluuapOpHODGRVDaqyfuCsEgaiE3ZIliI1-FN_-9rxJZ3iVo_jJ/pub)).
- Data: stored on AWS and Google Cloud, region not named; "We may store anonimized video information for the technology improvement purposes" ([privacy policy](https://docs.google.com/document/d/e/2PACX-1vT-lYthxjPO4SbgkB2kJN8dTFWvRVdF3srOs37oRBgL7IYXK0PAD62u-tF8JXo8ULV6_KVfRW_kuIMo/pub)).
- Hair: chosen from a hairstyle library ([what is Avaturn](https://docs.avaturn.me/docs/what-is-avaturn/)). Not reconstructed.
- Likeness evidence: vendor words only ("recognizable and realistic"). A competitor describes Avaturn's output as leaning "more stylized" ([Avatar SDK blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)); that is a rival's opinion.

**Avatar SDK / MetaPerson** (Itseez3D Inc., Santa Clara)
- Input and output: one selfie to a rigged full-body avatar "in under a minute"; GLB, glTF or FBX ([MetaPerson Creator](https://avatarsdk.com/metaperson-creator/), [pricing](https://avatarsdk.com/pricing-cloud/)).
- Integration: iframe at `https://metaperson.avatarsdk.com/iframe.html` (desktop) or `https://mobile.metaperson.avatarsdk.com/generator` (mobile), controlled by postMessage; export options include format, level of detail, texture size, and **`headOnly`** (desktop version only); the `model_exported` event returns a file URL ([MetaPerson docs](https://docs.metaperson.avatarsdk.com/llms-full.txt)). A REST API also exists ([FAQ](https://avatarsdk.com/faq/)).
- Price: Pro $800 a month, for companies under $2M revenue and funding; 1,000 avatars a month, then $0.03 each, with no cut-off ([pricing](https://avatarsdk.com/pricing-cloud/)). Note a conflict: the vendor's own blog says the Pro plan covers 6,000 avatars ([blog](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)). The one-week trial requires an account and a payment source ([FAQ](https://avatarsdk.com/faq/)). "The first avatar and export are free" inside the Creator ([MetaPerson Creator](https://avatarsdk.com/metaperson-creator/)).
- On-premise: "local Head avatar compute" is listed in Pro; local compute for full MetaPerson avatars is Enterprise and still phones home for licence checks "without uploading images or any other data" ([pricing](https://avatarsdk.com/pricing-cloud/), [FAQ](https://avatarsdk.com/faq/)).
- Hair: two sources. Preset haircuts "modified during the avatar computation process to match each particular avatar head geometry", and a generated haircut that "is unique and generated for each particular avatar based on the source image" ([FAQ](https://avatarsdk.com/faq/)). The docs also mention a "Predicted haircut" used for long hair ([MetaPerson docs](https://docs.metaperson.avatarsdk.com/llms-full.txt)).
- Likeness evidence: the vendor says a face-recognition system matched every avatar to its own source photo, "consistent for 100% of the images in our test dataset", but names neither the model nor the dataset size ([vendor blog, 2023](https://avatarsdk.com/blog/2023/06/08/avatars-you-can-recognize/)). In 2026 the vendor itself wrote "None of those avatars are photorealistic, and that is the point" ([vendor blog, Aug 2026](https://avatarsdk.com/blog/2026/08/03/why-we-chose-recognizable-over-realistic/)). Read that as an honest ceiling: recognisable, not photoreal.

**KeenFace** (KeenTools, launched October 2026)
- Input and output: 1 to 15 photos; a frontal view plus two views about 40 degrees to each side is recommended. Output is a head with neck and shoulders in MetaHuman topology with identical vertex order every time, 4K colour, normal, roughness and specular maps, and 51 ARKit blendshapes, as GLB, OBJ or a MetaHuman ZIP ([Digital Production](https://digitalproduction.com/2026/10/22/keenface-photos-3d-heads/), [KeenFace](https://keenface.ai/solutions/digital-humans?moved=1)).
- Price: 150 credits a head at €0.10 a credit, so about €15 a head before VAT; 450 credits on sign-up, enough for three heads; failed heads are free ([pricing](https://keenface.ai/pricing)).
- Hair: **none.** "The generated base head is bald", and grooming is "planned for later updates" ([Digital Production](https://digitalproduction.com/2026/10/22/keenface-photos-3d-heads/)).
- Integration: plain REST with a bearer token; stated processing time 1 to 3 minutes; the vendor claims zero retention of photos ([KeenTools API page, as summarised by search](https://keentools.io/products/api); I did not open the privacy policy).
- Likeness evidence: the one trade-press piece explicitly did not judge likeness yet and recommends "checking likeness, deformation, material interpretation and scale against representative assets before adopting it" ([Digital Production](https://digitalproduction.com/2026/10/22/keenface-photos-3d-heads/)).
- **(inference)** For our case the fixed topology is valuable: one neck seam authored once in Blender fits every player.

**Others**
- **Copresence**: an iPhone app that needs a Face ID depth scan, not an uploaded photo; exports rigged heads with hair strands as .blend, .fbx, .glb ([80.lv](https://80.lv/articles/capture-a-fully-rigged-3d-head-scan-with-just-your-phone), [App Store](https://apps.apple.com/us/app/copresence/id6447062811)). Does not fit "upload a photo", and many Egyptian teens will not have a Face ID iPhone **(inference)**.
- **Roblox Photo-to-Avatar API**: Roblox-only ([Roblox dev forum](https://devforum.roblox.com/t/early-preview-alpha-release-of-photo-to-avatar-apis/3931624)).
- **Genies**: stylized, Unity-only ([Avatar SDK roundup](https://avatarsdk.com/blog/2026/08/31/avatar-platforms-2026-whos-alive-whos-gone/)).
- **Reallusion Headshot 3** (Character Creator 5) and **MetaHuman** (inside Unreal Engine 5.6+, free under $1M revenue) are desktop artist tools with Blender hand-off, not APIs ([Digital Production on Headshot 3](https://digitalproduction.com/2026/04/28/reallusion-ships-headshot-3-for-cc5/), [CG Channel on MetaHuman licensing](https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/)). **(inference)** Useful for hand-made hero avatars (the founder, a launch ambassador), not for every player.

**What an independent study says about realistic self-avatars.** Utrecht University tested 22 people with realistic (MetaHuman) and cartoon (Ready Player Me) doubles. Realistic avatars were rated eerier, self-avatars were the eeriest of all, and the authors conclude "humans are sensitive and critical of their own avatars" ([arXiv 2509.17748](https://arxiv.org/html/2509.17748v1)). **(inference)** A near-miss realistic face will be judged more harshly by the player himself than by anyone else. This argues for either very high fidelity or an openly stylized look, nothing in between.

### 5.2 General image-to-3D generators (Tripo, Meshy, Rodin, Hunyuan3D, TRELLIS.2)

Verdict: **good for bodies, kit and props; not good for a recognisable face.** Evidence:

- Tripo, tested on a real photo of a person (Aug 2026): "Everything below the neck looked close to identical to the source photo" but "Lips rendered as oversized and distorted, the nose shifted from its original shape" ([MindStudio](https://www.mindstudio.ai/blog/trippo-2-ai-3d-model-generator/)).
- Meshy, tested by a Make magazine writer on his own photo: 2024 "mostly failed to capture my likeness"; 2025 "it definitely hits that uncanny valley feeling". Rodin did better: 2024 "bared a striking resemblance to me despite polygon restrictions"; 2025 "The photo-to-model prompt worked great", with teeth and mouth issues ([Make, March 2026](https://makezine.com/article/technology/artificial-intelligence/generating-3d-model-figures-with-ai)).
- Meshy's own benchmark measures geometry alignment only and scores about 60% on surface detail from a single view; it does not measure identity ([Meshy on HackerNoon, Aug 2026](https://hackernoon.com/how-we-measure-whether-an-ai-3d-model-actually-matches-your-image)).
- The public 3D Arena ranks general object quality by human preference, not face identity ([3D Arena paper](https://arxiv.org/abs/2506.18787)).

Facts for reference:

| Tool | API and price | Rigging | Open weights | Free try |
|---|---|---|---|---|
| Meshy (7.1, 7.5) | API needs a Pro plan; image-to-3D 20 to 30 credits ([pricing](https://docs.meshy.ai/api/pricing), [changelog](https://docs.meshy.ai/api/changelog)) | 5 credits per rig, 3 per animation ([pricing](https://docs.meshy.ai/api/pricing)) | No | Web app free plan; output is CC BY 4.0 ([pricing](https://docs.meshy.ai/api/pricing)) |
| Tripo | Credit-billed API ([billing](https://developers.tripo3d.com/en/docs/billing)); per-model prices conflict across third-party pages **(not verified)** | About 25 credits per rig, third-party figure **(not verified)** | Older models only | Free credits exist; amount conflicts across sources **(not verified)** |
| Rodin Gen-2.5 (Hyper3D) | About $0.40 a generation on fal; has a T/A-pose flag ([fal](https://fal.ai/models/fal-ai/hyper3d/rodin/v2.5)) | Not verified | No | Not verified |
| Hunyuan3D | 3.0 via Tencent Cloud API; 20 free generations on Tencent's engine ([Gizmochina, Sept 2025](https://www.gizmochina.com/2025/09/17/tencent-hunyuan-3d-3-0-launched/)) | Not verified | 2.1 is open; 3.0 is not | Hugging Face Space `tencent/Hunyuan3D-2.1` |
| TRELLIS.2-4B (Microsoft) | Self-host; needs a 24 GB NVIDIA GPU; MIT, but its DINOv3 encoder has a separate Meta licence ([model card](https://huggingface.co/microsoft/TRELLIS.2-4B)) | No | Yes | Community Spaces |

Stability and CSM: not researched in depth, because nothing in this family passed the face test.

### 5.3 One-shot head and body avatar research models

"Gaussian" below means a 3D Gaussian-splat avatar: a cloud of soft coloured blobs that renders photorealistically and fast, but is not a mesh you can edit in Blender.

| Model | What it makes | Published likeness | Code and weights | Hardware and speed | Try it |
|---|---|---|---|---|---|
| **LAM** (Alibaba, SIGGRAPH 2025) | Animatable Gaussian head from one photo | 0.822 and 0.865 near-frontal ([paper](https://arxiv.org/html/2502.17796v2)); 0.48 and 0.63 at new angles ([OMEGA-Avatar](https://arxiv.org/html/2602.11693)) | Code Apache 2.0 ([repo](https://github.com/aigc3d/LAM)). Weights: a public question about commercial use and training-data provenance has had no answer since June ([HF discussion](https://huggingface.co/3DAIGC/LAM-20K/discussions/2)) | 1.4 s to build; 110+ FPS on a Xiaomi 14 phone; ships a WebGL renderer ([repo README](https://raw.githubusercontent.com/aigc3d/LAM/master/README.md)) | Space [`3DAIGC/LAM`](https://huggingface.co/spaces/3DAIGC/LAM) |
| **FaceLift** (Adobe, ICCV 2025) | Full 360° Gaussian head from one photo, not animatable | Not extracted | Code Apache 2.0; weights under the Adobe Research License ([repo](https://github.com/weijielyu/FaceLift)). Commercial use not established **(not verified)** | Server GPU | Space [`wlyu/FaceLift`](https://huggingface.co/spaces/wlyu/FaceLift) |
| **OMG-Avatar** (CVPR 2026) | Animatable Gaussian head, 0.2 s | 0.869 and 0.943, self-reported ([paper](https://arxiv.org/html/2603.01506v1)) | Authors say they "will" release under a restrictive licence. Artifacts beyond about ±60° of head turn ([paper](https://arxiv.org/html/2603.01506v1)) | A100 or RTX 4090 | None found |
| **OMEGA-Avatar** (Feb 2026) | 360° animatable head including hair | 0.54 and 0.67 at new angles ([paper](https://arxiv.org/html/2602.11693)) | Release status not stated | 30 s fitting plus 0.5 s; 6.6 GB on an RTX 4090 | Not verified |
| **FiCA** (Meta, June 2026) | Drivable Gaussian head in about 5 s | Claims the best identity score in its own table ([paper page](https://huggingface.co/papers/2606.24232)) | No release mentioned | n/a | None |
| **LHM / LHM++** (Alibaba) | Animatable full-body Gaussian human from one image | Not extracted | Apache 2.0 per an index of the repo ([LHM](https://github.com/aigc3d/LHM), [LHM++](https://lingtengqiu.github.io/LHM++)) | Server GPU | Not verified |
| **PSHuman**, **IDOL** | Full-body mesh or Gaussian human | Not extracted | MIT code ([IDOL repo](https://github.com/yiyuzhuang/IDOL); PSHuman's MIT file seen only in a [Space mirror](https://huggingface.co/spaces/Stylique/PSHuman/commit/0de41d8f0dbb51cb9801e212a5ab13110c5b6490), official repo not checked), with dataset and body-model dependencies that carry their own terms | Server GPU | Community Spaces |
| GAGAvatar, PanoLAM, UIKA, MeshLAM, Avat3r, CAP4D, PanoHead | Various | GAGAvatar 0.816 and 0.862 ([LAM paper](https://arxiv.org/html/2502.17796v2)) | Code or licence not verified today | | |

Reading of this family **(inference)**:
- Quality from the front is impressive and LAM can render live on a phone in a WebView, which would be a real "wow".
- Every one of them is weak at the side and back of the head, because they are trained on front-facing video. One paper says of LAM and GAGAvatar that this "often limits their ability to generalize to novel view synthesis under large camera poses" ([UIKA](https://arxiv.org/html/2601.07603v1)). A football turntable shows the back of the head.
- A Gaussian head does not relight with our Blender scene and cannot be merged cleanly into our mesh body.
- None has a hosted commercial API, and the licences are unresolved (weights provenance, plus dependencies on the FLAME and SMPL-X body models, which from my own knowledge are restricted for commercial use; I did not re-verify those licences today).
- Conclusion: a research track to watch, not something to ship to minors in 2026.

### 5.4 Identity-preserving image generation and editing

**Arena rankings (human preference votes, all edit tasks, not identity-specific)**

| Rank | LMArena single-image edit, 16 Dec 2026 ([source](https://arena.ai/leaderboard/image-edit)) | LMArena multi-image edit, 16 Dec 2026 ([source](https://arena.ai/leaderboard/image-edit/multi-image-edit)) | Artificial Analysis editing ([source](https://artificialanalysis.ai/image/leaderboard/editing)) |
|---|---|---|---|
| 1 | GPT-Image-2.5 Sunburst, 1518 | GPT-Image-2.5 Sunburst, 1529 | MAI-Image-2.7, 1218 |
| 2 | GPT-Image-2.5 Flare, 1485 | GPT-Image-2.6 Sunburst (Medium), 1492 | GPT Image 2.6 Sunburst (max), 1211 |
| 3 | GPT-Image-2.6 Sunburst (Medium), 1480 | Nano Banana 3, 1490 | GPT Image 2.6 Flare (max), 1207 |
| 4 | MAI-Image-2.7, 1475 | Muse Image 2 (Meta), 1480 | GPT Image 2.5 Sunburst (max), 1206 |
| 5 | Nano Banana 3, 1471 | GPT-Image-2.5 Flare, 1473 | GPT Image 2.5 Flare and Nano Banana 3, 1189 |
| Others | Seedream 5.5 at 1420; best open model Qwen-Image-2.1 at 90% of the top score | MAI-Image-2.7 at 1450; Seedream 5.5 at 1432 | FLUX 3.1 Image (Quality) 1168; Seedream 5.5 1156 |

The multi-image column is the one that matches our task (selfie plus our render as two references).

**Identity-specific tests (smaller, weaker evidence)**

- getimg.ai, 20 Oct 2026, one subject, human scoring, face identity out of 30: Nano Banana 2.1 scored 29 ("the person did not" change), Seedream 5.0 Pro 28, FLUX 3 28, GPT Image 2.5 Flare 25 ("It was the same type of person, not always the exact same person") ([getimg.ai](https://getimg.ai/blog/most-consistent-ai-image-model-test)). The author sells access to all four models; the test has one subject and one run per prompt.
- img.ly consistency benchmark: Seedream 5.0 Pro 4.58 out of 5, GPT Image 2 4.03, almost everything else 3.75; "every model drifts somewhere: outfits change, faces shift, props disappear" ([img.ly](https://img.ly/ai-benchmarks/findings/consistency/)). The character appears to be described in text, not given as a photo, so this is not a selfie-identity test.
- Phota Labs benchmark with ArcFace numbers: see section 3.2.

**(inference)** The arenas say OpenAI's models are the best general editors. The two small identity tests say Google's and ByteDance's models hold a face slightly better than OpenAI's Flare model, and none tested OpenAI's Sunburst (the precision-editing variant, per [OpenAI's image guide](https://developers.openai.com/api/docs/guides/image-generation)). Nobody has published a proper selfie-identity benchmark of the December 2026 models. Our own test in section 8 will be the first real evidence for our use case.

**Prices and speed**

| Model | Price | Speed | Reference images |
|---|---|---|---|
| GPT-Image-2.5 / 2.6 | $8 per million image-input tokens, $30 per million image-output tokens ([OpenAI guide](https://developers.openai.com/api/docs/guides/image-generation)); about $0.05 median per image on LMArena ([source](https://arena.ai/leaderboard/image-edit)), about $0.21 at maximum quality on Artificial Analysis ([source](https://artificialanalysis.ai/image/leaderboard/editing)) | "Complex prompts may take up to 2 minutes" ([OpenAI guide](https://developers.openai.com/api/docs/guides/image-generation)) | Several; masks are "entirely prompt-based" and may not follow the exact shape ([OpenAI guide](https://developers.openai.com/api/docs/guides/image-generation)) |
| FLUX 3.1 Image | "$0.015 per image at 1 MP" fast, "$0.030" quality, "Input images are included in both prices" ([BFL](https://bfl.ai/blog/flux-3-1)) | Vendor charts: 4.0 to 4.5 s per edit ([BFL](https://bfl.ai/blog/flux-3-1)) | Multiple references (examples use up to six). Brush-mask editing: "Everything outside that area stays intact". Vendor says it is "Trained for keeping people and products consistent" ([BFL](https://bfl.ai/blog/flux-3-1)) |
| Seedream 5.5 | $0.028 on Artificial Analysis ([source](https://artificialanalysis.ai/image/leaderboard/editing)); $0.02 median on LMArena ([source](https://arena.ai/leaderboard/image-edit)) | Not verified | Yes; the launch post is titled around stable editing across 100 rounds ([ByteDance Seed](https://seed.bytedance.com/en/blog/more-realistic-images-more-stable-editing-across-100-rounds-introducing-seedream-5-5)); behaviour on faces not verified |
| MAI-Image-2.7 | About $0.035 ([Artificial Analysis](https://artificialanalysis.ai/image/leaderboard/editing)) | Not verified | Up to 5 ([Azure catalog](https://ai.azure.com/catalog/models/MAI-Image-2.7), via search summary) |
| Nano Banana 3 | From $0.034 at 1K ([TestingCatalog](https://www.testingcatalog.com/google-launches-nano-banana-3-with-layers-and-object-editing/)) | Not verified | Yes. **Cannot be shipped to under-18s** (section 4.2) |

**Open models you can host yourself**

| Model | Licence | Notes |
|---|---|---|
| Qwen-Image-Edit-2511 | Apache 2.0 | "Improved character consistency"; works best with 1 to 3 input images ([model card](https://huggingface.co/Qwen/Qwen-Image-Edit-2511)). Official Space [`Qwen/Qwen-Image-Edit-2511`](https://huggingface.co/spaces/Qwen/Qwen-Image-Edit-2511). |
| FLUX.2 klein 4B | Apache 2.0 | Text-to-image, editing and multi-reference in one small model. The 9B variant is non-commercial ([BFL docs](https://docs.bfl.ai/flux_2)). |
| Qwen-Image-2.1 | Research-only licence since 20 Sept 2026 | The best open-weights editor on LMArena, but not usable commercially without a separate licence ([AlternativeTo news](https://alternativeto.net/news/2026/9/alibaba-launches-qwen-image-2-1-a-7b-ai-model-with-native-transparency-and-a-license-change/)). |
| InstantID, PuLID, InfiniteYou | Mixed | Strong identity numbers (section 3.2), but they depend on InsightFace face models, which "are available for non-commercial research purposes only" ([InsightFace README](https://raw.githubusercontent.com/deepinsight/insightface/HEAD/README.md)). Not shippable without buying that licence. |

**What users complain about**

- Google's image models over-block innocent edits of people: developers report `IMAGE_SAFETY` and `PROHIBITED_CONTENT` on fashion and clothing edits, with results that vary "from run to run for an identical request" ([Google AI forum, example 1](https://discuss.ai.google.dev/t/over-blocking-prohibited-content-on-a-benign-clothing-completion-edit-gemini-3-1-flash-image/186803), [example 2](https://discuss.ai.google.dev/t/possible-false-positive-image-safety-on-an-image-edit-gemini-api-gemini-nano-banana-2-1/195094)).
- OpenAI's image API over-refuses edits compared with the ChatGPT app, and a blocked edit can still be billed ([OpenAI community thread 1](https://community.openai.com/t/api-issue-moderation-over-refusals-on-gpt-image-2-with-moderation-low-where-chatgpt-always-succeeds/1388964), [thread 2](https://community.openai.com/t/image-generation-edits-qualify-as-broken-in-current-behavior/1247743)).
- OpenAI itself warns that the model "may occasionally struggle to maintain visual consistency for recurring characters" ([OpenAI guide](https://developers.openai.com/api/docs/guides/image-generation)).

### 5.5 On-device building blocks (run inside the WebView)

| Block | What it gives | Source |
|---|---|---|
| MediaPipe Face Landmarker (`@mediapipe/tasks-vision`) | 478 3D landmarks, expression blendshape scores, and a matrix that maps a canonical face model onto the detected face | [Face Landmarker web guide](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js) |
| MediaPipe Image Segmenter, SelfieMulticlass 256×256 | Per-pixel classes: background, hair, body skin, face skin, clothes, accessories. A dedicated 512×512 hair model also exists | [Image Segmenter](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter) |
| Canonical face mesh with texture coordinates | The standard way to stretch a photo over a 3D face in three.js | [Codrops tutorial, Sept 2026](https://tympanus.net/codrops/2026/09/06/building-a-real-time-3d-face-mask-with-mediapipe-threlte-and-three-js/), [FaceMeshFaceGeometry](https://spite.github.io/FaceMeshFaceGeometry) |
| OpenCV SFace (ONNX) | Face-embedding model, Apache 2.0, 38.7 MB, or about 9.9 MB quantized. Small enough for onnxruntime-web on a phone **(inference)** | [SFace on Hugging Face](https://huggingface.co/opencv/face_recognition_sface) |
| AuraFace v1 (ONNX) | ArcFace-class ResNet-100, Apache 2.0, trained on commercially usable data. Heavy; better on a server. Model card warns accuracy "may vary on the basis of ethnicity" | [AuraFace](https://huggingface.co/fal/AuraFace-v1) |
| InsightFace `buffalo_l`, `antelopev2`, `inswapper` | **Do not ship.** Non-commercial research only | [InsightFace README](https://raw.githubusercontent.com/deepinsight/insightface/HEAD/README.md) |
| WebGPU in the WebView | Enabled by default in iOS 26 Safari and WKWebView ([WebGPU implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status), [Apple forum](https://developer.apple.com/forums/thread/781602)). One 2026 report of a GPU-process crash on iPhone 15 under iOS 26.4 ([Apple forum](https://developer.apple.com/forums/thread/822200)), so keep a WebGL/WASM fallback | |
| `react-native-webview` | Ships inside Expo Go ([Expo docs](https://docs.expo.dev/versions/v59.0.0/sdk/webview.md)) | |
| LAM WebGL renderer | Displays a server-built Gaussian head in the browser at phone frame rates | [LAM README](https://raw.githubusercontent.com/aigc3d/LAM/master/README.md) |

Nothing "better in 2026" for on-device face reconstruction turned up that is both small enough for a phone WebView and licensed for commercial use. I looked; I did not find one.

### 5.6 Hair

| Approach | Who | How good | Usable by us? |
|---|---|---|---|
| **Generated in 2D by an image editor** | GPT-Image, FLUX, Seedream, Qwen | **(inference)** The best visual match to the photo, because the model simply paints the hair it sees. Only exists in the still. | Yes, in the primary pipeline |
| Generated haircut mesh per avatar | Avatar SDK ([FAQ](https://avatarsdk.com/faq/)) | Vendor claim; no independent test found | Yes, with the runner-up |
| Preset library, user picks | Avaturn ([docs](https://docs.avaturn.me/docs/what-is-avaturn/)) | Approximation | Yes |
| No hair | KeenFace ([Digital Production](https://digitalproduction.com/2026/10/22/keenface-photos-3d-heads/)) | n/a | Needs our own hair |
| Strand hair from a depth scan | Copresence ([80.lv](https://80.lv/articles/capture-a-fully-rigged-3d-head-scan-with-just-your-phone)) | Needs an iPhone scan | No |
| Strand hair from **one photo** | DiffLocks, CVPR 2025: outputs Alembic or .blend for Blender ([project](https://difflocks.is.tue.mpg.de/)) | Handles tightly curled hair, per the project | **Non-commercial licence**; commercial rights via Meshcapade ([licence](https://difflocks.is.tue.mpg.de/license.html)) |
| Newer strand methods | Im2Haircut ([paper](https://arxiv.org/abs/2509.01469)); HairLRM ([paper](https://arxiv.org/pdf/2606.15238)); an Aug 2026 method at about 3 minutes a portrait that describes Im2Haircut as needing "hours" and HairLRM as not open-sourced ([paper](https://arxiv.org/pdf/2608.13679)) | Research | Not today |
| Hair baked into a Gaussian head | LAM, FaceLift, OMEGA-Avatar | Front looks right; back is guessed | Research only |

**(inference)** For a real 3D head in 2026 the practical answer is a preset library: 20 to 30 Blender grooms covering the short cuts, fades and curls common among Egyptian teenage boys, selected and tinted automatically from the hair-segmentation mask. Only the 2D route gives a true per-player match today.

---

## 6. Comparison table

| Candidate | Output | Likeness evidence | Cost per player | Call from Expo | Minors and data | Try free |
|---|---|---|---|---|---|---|
| **GPT-Image-2.5 / 2.6 Sunburst** | Image | #1 and #2 on LMArena multi-image edit. ArcFace 0.62 to 0.69 in one vendor-written benchmark | About $0.05 to $0.21 per image | REST from our own backend | Allowed with safeguards and zero retention. Acceptance of teen photos **not verified** | No free API tier that I could confirm |
| **FLUX 3.1 Image** | Image | #9 on Artificial Analysis. Earlier FLUX 3 scored 28/30 on one face test | $0.015 to $0.03 | REST | No age bar found in the usage policy | Not verified |
| **Seedream 5.5** | Image | Its predecessor 5.0 Pro led one consistency test and scored 28/30 on one face test | About $0.02 to $0.03 | REST | Terms **not verified** | Not verified |
| **Nano Banana 3** | Image | #3 on LMArena multi-image; predecessor scored 29/30 on one face test | About $0.034 | REST | **Blocked for under-18 apps** | n/a |
| **Qwen-Image-Edit-2511, self-hosted** | Image | Below frontier | GPU time only | REST to our GPU | No third party sees the photo | Hugging Face Space |
| **Avatar SDK MetaPerson** | GLB, glTF, FBX; head-only option | Vendor: "recognizable", not photoreal | $800 a month, then $0.03 | iframe in WebView, or REST | Policy silent on children; may train on images unless contracted otherwise | First avatar free in the Creator |
| **KeenFace** | GLB, OBJ, MetaHuman ZIP; bald head | Vendor claims only | About €15 a head | REST | Vendor claims zero retention; terms not read | 3 heads on sign-up |
| **Avaturn** | GLB full body | Vendor claims only; a rival calls it more stylized | Free integration; $800 a month for API and branding | iframe in WebView | 13+, guardian for under 18; Avaturn keeps avatar ownership | Free developer sign-up |
| **LAM** | Gaussian head plus WebGL viewer | 0.82 to 0.87 front; 0.48 to 0.63 at new angles | GPU time only | WebView viewer; our GPU server builds it | Weights licence unresolved | Hugging Face Space |
| **FaceLift** | Gaussian 360° head | Not extracted | GPU time only | Our GPU server | Research licence on weights | Hugging Face Space |
| **Tripo, Meshy, Rodin, Hunyuan3D** | GLB mesh, riggable | Faces fail in hands-on tests | $0.2 to $1 | REST | Not researched | Various |
| **On-device MediaPipe pipeline** | Textured face on our head, in three.js | Uses the player's actual photo; front only | Zero | Runs in the WebView | **Photo never leaves the phone** | Yes, free and open |

---

## 7. Ranked recommendation

Our situation: the athlete body and kit are our own Blender asset, and the app mostly shows pre-rendered images plus a 24-frame turntable.

### 7.1 Primary: identity edit of our own renders (stills)

How it works:

1. In Blender, render two or three hero stills of the athlete with a neutral placeholder head, and for each one a matching **close-up head-and-shoulders crop** at high resolution, same camera and lighting.
2. The player picks a selfie in the app (expo-image-picker). The app sends it to our own small backend. The API key never lives in the app.
3. The backend calls the image-edit model with two references, the head crop and the selfie, and an instruction along the lines of: replace the placeholder head with this person's head and hair, keep the neck, kit, lighting and camera unchanged, photoreal CG athlete look.
4. The backend scores the result: face-embedding cosine between the output face and the selfie (AuraFace on the server). Below threshold: retry up to N times, then ask for a better photo.
5. The backend pastes **only the head region** back onto the original full render with a feathered mask. The body and kit pixels stay exactly ours.
6. The selfie is deleted as soon as the job ends. Only the finished render is stored.

Why this is first:
- It is the only family backed by large public leaderboards.
- Hair is solved for free.
- It fits the app's architecture with no 3D runtime.
- Cost is cents per player.
- The crop-and-paste design answers the two known weaknesses: small faces losing identity (section 3.2) and models drifting on parts that should stay fixed (section 5.4).

Which model:
- **Test first:** GPT-Image-2.5 Sunburst and GPT-Image-2.6 Sunburst, the top two on the multi-image arena.
- **Test alongside:** FLUX 3.1 Image (Quality), which is cheaper ($0.03 against roughly $0.05 to $0.21), answers in seconds, has true brush masks and no age clause that I found; and Seedream 5.5.
- **Benchmark only, cannot ship:** Nano Banana 3. Worth one adult test to know what we are missing.
- **Compliance-safe variant for production with minors:** Qwen-Image-Edit-2511 or FLUX.2 klein 4B on a GPU we rent, so no AI vendor's terms, moderation or retention apply. Expect lower quality than the frontier.

Realistic quality ceiling **(inference from the numbers in section 3.2)**: a front or three-quarter hero still that the player and his friends recognise at a glance, with his real hairstyle; an automatic score around 0.6 to 0.8; a pass rate that can reach the mid-90s with retries. It will not be a pixel-true likeness, and two generations of the same player will differ slightly.

What it cannot do: a flicker-free 24-frame turntable. Each frame would be generated separately and the face would shimmer. **(inference)** Use it for the card, the profile hero and at most three fixed angles, and keep the turntable on the placeholder head, or start the turntable facing away, until the runner-up is in place.

### 7.2 Runner-up: a true 3D head on our body

How it works: the selfie goes to a head-reconstruction service, a GLB head comes back, a headless Blender job on our server snaps it to the athlete's neck, adds hair, and re-renders all the stills and the 24 turntable frames with our lighting.

- **Avatar SDK MetaPerson, head-only export**: one selfie, a generated haircut included, under a minute, $800 a month. The fastest way to a complete result.
- **KeenFace**: better-specified geometry (fixed MetaHuman topology, 4K skin maps), about €15 a head, bald, best with three photos. **(inference)** Suits a paid "pro scan" tier or featured players, with hair from our own preset library.
- **Avaturn**: free to prototype, but it returns its own full body rather than a head, requires attribution, and keeps ownership of the avatar. Use it to judge the category, not to ship.

Realistic ceiling: consistent from every angle and correctly lit, but a "good video-game face": right face shape, skin tone and rough hairstyle, soft on fine detail. The vendor itself says its avatars are not photorealistic ([Avatar SDK blog](https://avatarsdk.com/blog/2026/08/03/why-we-chose-recognizable-over-realistic/)). Processing takes minutes per player including the Blender render, so it is an offline job with a "your avatar is ready" notification.

**(inference)** The two pipelines combine well: the 3D head gives consistent geometry and angles, and the image editor then polishes the front hero still using that render plus the selfie.

### 7.3 Privacy-first fallback: on-device, the photo never leaves the phone

How it works, entirely inside the WebView:

1. MediaPipe Face Landmarker finds 478 landmarks on the selfie.
2. The selfie's face region is projected as a texture onto the canonical face mesh, which sits on our head model in three.js.
3. Skin tone of our head and neck is matched to the face texture, and the edges are feathered.
4. The multiclass segmenter isolates the hair; its outline and average colour select and tint one of our preset hairstyles.
5. SFace runs in onnxruntime-web to score the result, on the device.
6. Only the finished avatar image is saved or uploaded, if at all.

Realistic ceiling **(inference)**: clearly him from the front, because it is literally his photo, with a "photo on a mannequin" quality that weakens past about 20 to 30 degrees of turn and fails in profile. The selfie's lighting is baked in and will not match our stadium lighting. Hair is an approximation. I would put it at roughly half the visual impact of the primary pipeline.

Why keep it anyway: zero cost, no vendor, no cross-border transfer, works offline, and it is the only option that is clean for a 14-year-old on day one. It is also the right **preview step** in the primary flow: show the instant on-device version, then replace it when the cloud render arrives.

### 7.4 Not recommended

- **General image-to-3D generators for the face** (section 5.2).
- **Shipping research Gaussian avatars** now (section 5.3). Revisit LAM-class models in 2027.
- **Any Google image model in the shipped app** (section 4.2).
- **Face-swap tools built on InsightFace's `inswapper`**: non-commercial licence ([InsightFace README](https://raw.githubusercontent.com/deepinsight/insightface/HEAD/README.md)). I did not research this family further.

---

## 8. Trial plan

**Ground rule: every trial uses the photo of a consenting adult on the team. No minor's photo goes to any service until section 4 is resolved.**

### 8.1 What can be tried today, and at what cost

| Candidate | No account, no cost | Free account | Notes |
|---|---|---|---|
| FaceLift | Browser UI of Space [`wlyu/FaceLift`](https://huggingface.co/spaces/wlyu/FaceLift) | Programmatic Gradio API with a free token | See the Hugging Face note below |
| LAM | Browser UI of Space [`3DAIGC/LAM`](https://huggingface.co/spaces/3DAIGC/LAM); also a ModelScope demo named `LAM_Large_Avatar_Model` ([README](https://raw.githubusercontent.com/aigc3d/LAM/master/README.md)) | Same | |
| Qwen-Image-Edit-2511 | Browser UI of Space [`Qwen/Qwen-Image-Edit-2511`](https://huggingface.co/spaces/Qwen/Qwen-Image-Edit-2511) | Same | The closest free stand-in for the primary pipeline |
| Hunyuan3D-2.1, Stable Fast 3D | Spaces `tencent/Hunyuan3D-2.1`, `stabilityai/stable-fast-3d` (listed as running in a late-2025 snapshot; live status not checked) | Same | Only to confirm the "faces fail" finding |
| GPT-Image, Nano Banana 3, MAI-Image, Seedream side by side | [arena.ai](https://arena.ai/leaderboard/image-edit) hosts these models for public comparison. Whether image upload works without login, and how uploads are shared with model providers, **I could not verify** | | Assume anything uploaded there is not private |
| MetaPerson | [metaperson.avatarsdk.com](https://avatarsdk.com/metaperson-creator/): "The first avatar and export are free". Whether an account is needed is not stated | API trial needs an account **and a payment source** ([FAQ](https://avatarsdk.com/faq/)) | |
| Avaturn | A `demo` subdomain exists for the iframe and "has limitations" ([docs](https://docs.avaturn.me/docs/integration/web/html/)); whether it works with no login is **not verified** | Free developer project at developer.avaturn.me ([docs](https://docs.avaturn.me/docs/what-is-avaturn/)) | |
| KeenFace | No | 450 credits, three heads ([pricing](https://keenface.ai/pricing)); card requirement not stated | |
| OpenAI, BFL, BytePlus APIs | No | Paid; no free tier that I could confirm | The real primary-pipeline test needs a few dollars |
| On-device pipeline | Yes: open libraries, runs locally | n/a | |

**Hugging Face note.** Official quotas for GPU Spaces: 2 minutes a day unauthenticated, 5 minutes a day with a free account ([ZeroGPU docs](https://huggingface.co/docs/hub/spaces-zerogpu)). The API notes on the FaceLift and Qwen Space pages say every programmatic request must carry `X-HF-Authorization: Bearer <token>` and that anonymous calls fail with "You have exceeded your ZeroGPU runs limit". So: **browser use with no account works within 2 minutes a day; calling a Space from code needs a free Hugging Face token.** I did not find any top candidate that is callable from code with no account at all.

### 8.2 The test itself

1. **Test set.** Five consenting adults from the team, varied skin tones and hairstyles. For each: one frontal selfie as input, and two other photos held back for scoring.
2. **Our references.** Three Blender renders: front hero, three-quarter, and the card crop, each with its close-up head crop.
3. **Scoring harness** (a small script):
   - AuraFace cosine between each output face and the input selfie, and against the two held-back photos.
   - Two baselines from the same people: the cosine between a person's own different photos (the real-world ceiling) and between different people (the impostor floor). The pass threshold comes from these, not from a paper.
   - A blind human check: show the output and two selfies, ask which person it is.
4. **Run, in this order:**
   - On-device pipeline (free, tells us the floor).
   - Qwen-Image-Edit-2511 Space (free, tells us the open-model level).
   - GPT-Image-2.5 Sunburst, GPT-Image-2.6 Sunburst, FLUX 3.1 Quality, Seedream 5.5 through their APIs (a few dollars in total).
   - MetaPerson free avatar and KeenFace free heads, dropped onto our body in Blender.
5. **Decide:**
   - Pass rate at our calibrated threshold, front view. Target 95% with up to three retries.
   - The founder's eye on the five results. This outranks the number.
   - Cost and seconds per accepted image.
6. **Before any minor's photo is processed:** written confirmation from the chosen provider about edits of under-18 photos and zero retention; guardian-consent flow in the app; advice from Egyptian counsel on the Centre's licence and cross-border permit.

---

## 9. Biggest risks

1. **The chosen cloud model refuses or silently degrades teenage faces.** Unverified for OpenAI (section 4.2). Mitigation: confirm in writing; keep a self-hosted open model ready.
2. **Egyptian law.** Children's data is sensitive, the licence regime is in force since 1 November 2026, and transfer abroad needs a permit (section 4.1). Mitigation: on-device by default for under-15s until consent and licence exist.
3. **The founder's "95%" expectation.** The standard metric tops out around 0.6 to 0.8 for image editors and falls further for stylized looks (section 3). Mitigation: agree now that the promise is a pass rate, and let him judge five real examples.
4. **Self-avatars are judged harshly.** People find their own realistic doubles the eeriest ([Utrecht study](https://arxiv.org/html/2509.17748v1)). Mitigation: a "regenerate" button, and never auto-publish a face the player has not approved.
5. **Turntable inconsistency** in the primary pipeline (section 7.1). Mitigation: stills first; 3D head for the turntable later.
6. **Vendor fragility.** Two avatar platforms died in 2026 (section 2), and Avatar SDK and Avaturn are small companies with old or thin policies. Mitigation: store finished renders and GLBs ourselves; keep the vendor behind our own backend interface.
7. **Over-blocking and billing for blocked edits** on OpenAI's API (section 5.4). Mitigation: budget for retries; log refusal rates in the trial.
8. **Deepfake optics.** We are generating realistic images of real minors. Mitigation: only the logged-in player's own face, guardian consent, visible "AI-generated" labelling, immediate selfie deletion, no public gallery of faces without approval.

---

## 10. What I could not verify

- Whether OpenAI's current image API accepts edits of a real under-18 person's photo.
- BytePlus, Microsoft and Meta terms on minors.
- Independent likeness quality of Avaturn, MetaPerson and KeenFace.
- Avatar SDK's monthly allowance (1,000 on the pricing page, 6,000 in its blog).
- Tripo's current API prices and free credits.
- The live 3D Arena ranking.
- Whether arena.ai allows anonymous image uploads, and its data-sharing terms.
- Whether Avaturn's demo and MetaPerson's first free avatar work without creating an account.
- The exact terms of the Adobe Research License on FaceLift's weights, and the current FLAME and SMPL-X licences.
- Any Reddit, X or YouTube user comments (not reachable with my tools).
