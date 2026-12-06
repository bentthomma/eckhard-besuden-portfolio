# QA-P05 — independent synchronization audit and acceptance checkpoint

Date: 07.12.2026 (Europe/Zurich). Immutable candidate: [227baef0ba906036876be1389bad6ccee728d2b6](https://github.com/bentthomma/eckhard-besuden-portfolio/commit/227baef0ba906036876be1389bad6ccee728d2b6). QA ownership: reports only in walk-v2/qa-v44/ on qa/v44-quality. No source, test, integration, staging, production or deployment writes.

**Checkpoint disposition: BLOCKIERT for full combined acceptance (exact run 47716026592 still in progress); product NO-GO.** Repository synchronization and static contract review are complete. No new confirmed P0. Two old P1 source-contract omissions are now corrected in the integrated implementation, pending exact runtime acceptance. The older P04 report is not a verdict on this new candidate.

## 1. Source of truth and actual refs

Read both live coordination documents at exact candidate SHA: V44-WORK-QUEUE.md (P05 supersedes prior assignments) and V44-PARALLEL-PLAN.md. Enumerated v44 branches, and queried actual HEAD independently of queue. The staging search found no other branches with "staging" in the name. HEADs are observations at audit time, not evidence of concurrent chat activity.

| Branch | Actual head | Scope/file comparison against integration | Exact push CI |
|---|---|---|---|
| qa/living-gallery-v44-integration | 227baef0ba906036876be1389bad6ccee728d2b6 | candidate | [47716026592](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47716026592) running; Validate and build PASS |
| qa/v44-packet-integration-r2 | 227baef0ba906036876be1389bad6ccee728d2b6 | identical HEAD; no outstanding staging changes | same exact run |
| qa/v44-packet-integration-r1 | f5cea31f07673479625b2209882e8e9adee5e3e4 | ancestor, 11 commits behind; no ahead changes | [47714972755](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47714972755) 134/134, full success |
| qa/v44-architecture | 2bbf6bd92e6ee53bafc8fdc1a305618c2b6a8c42 | 2/2 owned files byte-identical; AR-P04 improvement not yet delivered | [47710149589](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47710149589) 73/73, browser inherited id ReferenceError |
| qa/v44-camera | 0017481a3424c98254efe261fcfddf8a3af8baa5 | 3/3 owned files byte-identical; consumer newly wired by integrator | [47714246047](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47714246047) 100/100; browser philosophy arrival TimeoutError |
| qa/v44-compass | 4aa0d1393b21623c602839e05e69126941360654 | CSS/test exact, implementation with intentional integration adapter (section 2) | [47714459717](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47714459717) 79/79, browser inherited id ReferenceError |
| qa/v44-identity | 95db02881fedfea2288d472fcaf2a6d70550bcbd | 3/3 owned files byte-identical; ID-P04 refinement not yet delivered | [47710107818](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47710107818) 69/69, browser inherited id ReferenceError |
| qa/v44-lighting | fa7e4831fe88438191f29cc14ffe4b938108d6a2 | latest delta not imported; all five owned files exactly match previous 4424b40ed84b4efa9c4f3717f9517eb687f95d17 instead | [47714836053](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47714836053) 90/91, Validate/build fail; browser skipped |
| qa/v44-onboarding | 9fe4579c105e248ca39d526ce8ce1ffa35c8c7e4 | 4/4 owned files byte-identical | [47714903769](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47714903769) 96/96, full Chromium success |
| qa/v44-quality | 72ae9278ee48ec0b9de819a14460ab5432af7bfc | prior QA report only; not in integration, as intended | no push CI for QA report |
| website-v3 | edb07ea325a564933c4a5b17df9cd3ff4de59b39 | title V4.2: enforce swept collision across both substeps and full rendered frame | public alias not independently verified |

Comparisons used worker-vs-integration merge-base file lists to discover every owned changed path, then exact Git blob SHA comparisons at both immutable refs. A diverged worker history is NOT proof of missing imported content; integration uses scoped snapshot copies. Compared staging and integration histories independently. The candidate is eleven commits ahead of f5cea31, nine paths changed: queue, browser-smoke, compass test/implementation, four guide files, walk.mjs. No art source, architecture, identity, lighting or camera module changes in this delta. Code-level equality does not prove rendered equality.

### Blob evidence (worker = integration unless explicitly separated)
- Architecture: architecture-v44.test.mjs 6c355746fc206a6f6c716cb2811d5369c3ac5cd3; atrium.mjs 531a1299aa8f7fe8f5ecffe741181072e963b190.
- Camera: camera-v44-notes.md b47e7d9eeee35c8a3cff32a0d1ce62486e59cc10; view-v44.mjs 7acfce0f58423bd0f27401469c5e2bfcde73dcd0; view-v44.test.mjs f70fcd66de753bbb9cec6aaf106b0a8e5498fd93.
- Compass: compass-v44.css 51007d35eef52b71fd737240bcf74fadf3023209; compass-v44.test.mjs 9a8d44df4aa528d79d264ed9fb1d834c5a8664e7; simulation-compass.mjs worker f84536279e708b111789c69080c8bf0a37ae3003 vs integration 47c4252efb2d5389321a81e6fda04d3e89edf368.
- Identity: identity-assets/README.md 671f9f36f93b7ad6480ca4ed1f307e326ef390b3; identity-assets/wordmark.svg 5bf7491e15c73a070bb61338eb3eb178ec1f57a3; identity-v44.css 745269a67cba843b854903b10e0d6871aaebe262.
- Onboarding: guide-v44.css f24afefbb2325546cff1a1608cc34500ba54addd; guide-v44.html a27afbc90483ab88c33d0b87336127039c10429d; guide-v44.mjs 0dcafcad89e96cc0bf3a012687278dddf51f3911; guide-v44.test.mjs e06c4309ad03daa9a1ce9411c81d588d02f0a104.
- Lighting (latest worker / integrated): bake-museum.mjs 03c0ae0a8ad9bfd719a786b840f28bf807da110a / f0b14d9a40a92989d3f273702738bf563b486a1e; lighting-v44.test.mjs 4b052efce5e87a367360af592535133a2cbae413 / e5d9ec6a25adae5d0fdea57daf10ea21bf3bfe62; museum-light.mjs f61ff092aa777b0fb8fda21749131f02c9e8e358 / 20386362bd8d3560ed85b0fbb43b4883126c1e09; museum-materials.mjs ff60d81db17174489e3df52650d3246e784778aa / 74a9dff1743f17f0a93c3b66c3f9c8d90a18c2f4; museum-light.test.mjs identical 0328f6fc5a08a2bc32b8c98f56140d5b0d5bb7c0. All integrated lighting hashes equal earlier accepted 4424b40e.

## 2. Compatibility and test-failure diagnosis

Compass implementation textual difference examined at exact refs: worker uses wallOverview, center and hard-coded water/search points; integration uses shared exhibitionView/roomView. Integration also supplies context.viewFov to subjectInView while retaining standingFov for route distances. These are intended shared consumer adapters, not lost specialist work. No other unique nonempty lines identified in worker/integration line comparison; CSS and test exact. Do not blindly overwrite the integrated adapter.

Worker logs independently read:
- Architecture job 146273703090, compass 146287383520 and identity 146273564434 all successfully validate/build, then fail on old browser-smoke argument id rather than expected. Reproduced from exact logs: "ReferenceError: id is not defined". Not evidence of failing owned implementation. No weakening of tests needed; integrated harness uses expected.
- Camera job 146286694479: unit count 100/100; philosophy arrival timed out with motion idle, x=2.8194,z=-.4500, yaw=1.4330,pitch=.0194. This is shared runtime/harness evidence, not demonstrated camera-module failure. Earlier exact combined P04 passed philosophy wall; confirm again in P05.
- Onboarding job 146288782119: 96/96, full browser success including new 13 input/viewport combinations. Five actual worker guide screenshots reviewed (VISUAL_GUIDE_MOUSE_0, _1600, _3700, WEBGL_DESKTOP_HOLD and WEBGL_DESKTOP_MOVE); demo visibly changes cursor to crosshair during hold and returns arrow on release; copy matches runtime. The second WebGL screenshot captures chapter fade mid-transition, not a permanent low-contrast defect. White stats strip is explicit diagnostics, not production UI. Worker captures are NOT integrated P05 captures.
- Lighting job 146288552536: **specific correction to queue**. The failing test is "compact light layout preserves the legacy tile contract and halves decoded atlas memory", but error is "atlasUV is not defined", ReferenceError, lighting-v44.test.mjs:315:55. The test calls atlasUV at line 315 without importing it in line 3. museum-light.mjs exports atlasUV at line 311 on the exact worker SHA. Since earlier assert(compact.width*compact.height < legacy.width*legacy.height*.5) preceded the failing loop, that particular assertion did not fail in this run; actual decoded GPU memory savings are not yet verified. Fix missing import in owned test, retain all assertions, rerun full gate. Do not infer memory-budget defect from test name, and do not import unverified layout. Older lighting remains fully preserved.

## 3. P04 issue revalidation against exact integrated source

| Prior issue | Current status | Concrete evidence |
|---|---|---|
| QA-P04-01 WASD tutorial | FIXED IN SOURCE, exact UX files imported | guide-v44.html L9–12 and L22: WASD hold, automatic mouse, all release -> cursor back, Shift, Esc, optional M, right-drag, trackpad and constrained fallback. Diagrams use hold and release states. Worker CI and reviewed captures prove isolated function. |
| QA-P04-02 dynamic Search Wall | FIXED IN SOURCE, current runtime test pending | walk.mjs L203–205 caches actual selected art and best.point with optics; L226–231 retains same point for current art, recomputes when optics change and not on active motion route; L238 approach uses searchDestination; L103 compass navigate search invokes approach, L251 passes target plus physical viewFov. No static nominal-point mismatch for selected art anymore. |
| QA-P04-03 seating | IMPLEMENTED, visual result pending | walk.mjs L214–224 planSeat uses actual size, 96° cap and conservative frame; L251 reversible lens blend and fixed physical eye; L286 resize recomputes optics without assigning yaw/pitch. Route composition uses standingFov. |
| QA-P04-04 water/crowns | OPEN P2 visual quality | Architecture HEAD and both owned blobs unchanged since previous exact reviewed candidate. P04 actual VISUAL_ARCHITECTURE_WATER/RANDOM show short broken streaks, flat pool and thin crowns. New P05 appearance not yet independently seen; AR-P04 remains required. |
| QA-P04-05 light seams | OPEN P2 visual quality | Current integrated five lighting blobs identical to P04. Prior actual VISUAL_V44_MOBILE shows bright discontinuous skylight edge/diagonal seams. New unverified compact layout is not a fix proven by rendering; LI-P05 correction needed, then seam recheck. |
| QA-P04-06 identity/compass | identity P2 OPEN; compass integrated with preserved adapter | No refined identity snapshot beyond old provisional mark. Compass focus updates exact except planned shared adapter. No new compass-owned issue demonstrated. |

Exact runtime/test source links: [walk.mjs](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/227baef0ba906036876be1389bad6ccee728d2b6/walk-v2/walk.mjs), [browser-smoke.mjs L144–177](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/227baef0ba906036876be1389bad6ccee728d2b6/walk-v2/browser-smoke.mjs#L144-L177), [guide-v44.html](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/227baef0ba906036876be1389bad6ccee728d2b6/walk-v2/guide-v44.html), [simulation-compass.mjs](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/227baef0ba906036876be1389bad6ccee728d2b6/walk-v2/simulation-compass.mjs).

Browser harness newly asserts central seat actual art dimensions, optical plan target, physical anchor and eye 1.12 m, lens endpoints, resized viewport gaze and position unchanged, stand restoration, selected Search Wall actual point and compass distance < .45m at arrival. It also captures SEATED_PORTRAIT. No removal of the older browser assertion groups observed in the scope review. Caveats: the seated tests use a reduced-motion desktop context (portrait resize is not a physical touch device), optical expected value comes from the same pure module, not an independent projected artwork/DOM overlap measurement, and only one Search Wall sample is tested. The new browser assertions are test implementation, not claimed PASS until CI completes.

## 4. Exact combined acceptance status at audit checkpoint

[Run 47716026592](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47716026592), browser job 146292345977, exact 227baef0. Checkout, dependencies, Chromium install, Validate and build successful; Browser smoke tests in_progress; no published artifacts at audit. No claim of exact unit count or full browser success yet. Runtime checkpoint 26cdc820116e5dc4f3a7e53ecbaa9fc0577ef508 had no push workflow results; do not substitute staging SHA or previous combined run. No local browser run undertaken and no CI re-triggered by QA.

| Gate | Status (checkpoint) |
|---|---|
| Identity | NOT VERIFIED new integrated render; prior provisional mark and source provenance preserved. ID-P04 refinement open. |
| Genesis and voice | NOT VERIFIED exact P05; prior P04 complete browser success. |
| Compass | Source adapter correct and worker tests pass; NOT VERIFIED full integrated P05 behavior. |
| Lighting | Prior P2 visual seam defect remains a tracked issue; exact P05 NOT VERIFIED; latest LI worker not eligible for import until correction. |
| Architecture | Prior P2 water/crowns remain tracked; exact P05 NOT VERIFIED. |
| Interaction and collision | Three previous integration contracts now implemented; exact new browser seat/search, native/relative look, mobile and collision acceptance pending. |
| Performance | Validate/build PASS; P05 rendering metrics not verified. No real-device/total GPU/heap or FPS claim. |
| Release | NO-GO; exact full run pending and open visual quality requirements. |

## 5. Prioritized handoff / actionable next steps

- P1 QA-P05-LI-01 (test blocker, not proven product regression): lighting worker fix missing atlasUV import, preserve memory and gradient acceptance; verify exact new SHA unit/build, WebGL, captures and resource accounting; only then integrator imports appropriate owned diff. Do not overwrite 4424b40e before corrected evidence.
- QA-P05-IN-01: combined exact run required for seat/search/guide contract closure. If run fails, classify actual error and do not promote. On success inspect all VISUAL captures, especially SEATED and SEATED_PORTRAIT, verify stats overlay is excluded when assessing production HUD. Confirm true artwork bounds vs DOM control area, bounded lens, physical anchor, manual gaze preservation and standing restoration; additional wide/tall Search Wall formats and repeat navigation remain useful coverage if not asserted.
- P2 QA-P05-AR-01: carry forward already assigned AR-P04, not another package. Actual waterfall entrance/full view and crown density, no collision/resource changes; previous images linked in QA-P04 report.
- P2 QA-P05-ID-01: carry forward ID-P04, not another package. Refine current provisional wordmark and capture large black Genesis, narrow light/dark header. Artist approval and provenance must remain explicit.
- P2 QA-P05-LI-02: previous mobile skylight line/seam is a visual observation; after lighting correction review combined full-resolution capture, diagnose cause before reopening work. Do not assign parallel architecture/lighting changes speculatively.
- No additional compass or camera module development warranted by this audit. CA-P05 specialist reviews same actual seat captures after CI, central runtime remains central ownership.
- Product NO-GO until combined evidence and material visual requirements are resolved; production alias separately verified by integrator before promotion.

Status: QA-P05 BLOCKIERT only for missing exact P05 completed CI/current screenshots. Synchronization report written on own branch. Next user continuation: re-read live queue and current exact HEAD, use current CI evidence rather than infer acceptance from worker logs. No deployment.
