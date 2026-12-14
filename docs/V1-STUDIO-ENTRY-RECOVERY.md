**VERBINDLICH 07.12.2026 — [KOSTENKONTROLLE V1.0](../COST-CONTROL.md).** Kein automatischer Vercel-Build oder Deployment. Entwicklung, lokale Tests, Integration und vollständige Abnahme laufen weiter. Veröffentlichung erst nach ausdrücklicher neuer Freigabe.

# V1 Studio entry recovery

Base: 130b3cc7e6e2739af12336cf1e5ba65c0aee9e11. Scope: gallery-v4 menu entry, presentation state, styling and regression tests. No changes to server authentication, PIN policy, cookies, database, invitations, artwork or Living Gallery (walk-v2).

A fresh browser previously had no visible link to the owner login. Provide a native /zugang/ link before session verification and on a failed initial request. Only an authenticated owner is labelled Admin; authenticated artists see Studio. Registered artist devices retain the existing unlock modal. Session-derived text follows the gallery language switch. A remembered owner still uses the existing protected PIN flow. A four-digit PIN alone must never authenticate a new browser.

Acceptance: Vercel build and regression tests pass; manual browser checks on desktop/mobile for DE/EN, fresh browser, expired owner session, authenticated owner, registered artist and artist unlock; confirm no database mutation or protection bypass. Production promotion requires the browser acceptance gate. No claim of credentialed E2E until verified with authorized test credentials.

## Lifecycle follow-up
Concurrent focus, pageshow and hash checks share a pending session request. Post-enrollment checks revalidate the changed cookie. A superseded hash navigation must not reopen the dialog. Close restores a pristine copy of the initial enrollment shell instead of cloning the current mutated stage. Four deterministic Node regression tests passed locally. Chromium URL navigation is blocked by the available environment, including an intercepted local fixture (ERR_BLOCKED_BY_ADMINISTRATOR); real owner/artist browser acceptance remains open. No production promotion.

## UI work queue — sign-in and access management
- [x] Same-document owner sign-in sheet, with native fallback, animated entrance/exit and reduced-motion support.
- [x] QA-only development PIN 1234, isolated mock transport with sample people and devices, no personal management link required for preview. Demo asset build gate excludes production and unrelated branches; no actual server authentication changes.
- [x] Demo Studio route: local catalogue edits and calendar, no authenticated event writes, separate IndexedDB namespace, explicit development notice.
- [ ] Visual refinement: login typography, PIN slots, button rhythm, errors, recovery copy and mobile keyboard/focus.
- [ ] Access overview: clear people/device hierarchy, consistent status indicators, person details, invitations, destructive confirmation and responsive layout.
- [ ] Visual motion acceptance: open/close/reverse, no flash, maintain gallery position and focus, reduced motion, 320/390/768/1440 px.
- [ ] Real owner and artist credentialed acceptance; production release only after review.
Decision: test PIN is a design fixture, not a production credential. Example mutations are local to browser session storage; they do not change real permissions. Preview links are visibly demo links.

## One product — integrated gallery editing (user direction)
The old "switch to Studio" concept is superseded. Preserve one gallery shell, one identity, one dock, current artwork, camera position, filter, language and scroll. Administration is a contextual authenticated mode of this site, not a second app, iframe or proxy. Existing /atelier and preview/studio routes remain legacy compatibility while capabilities migrate; they are not linked from the new preview navigation.
- [x] Preview authentication activates editing in place; owner access opens in the same dialog; sign out and editing toggle live in the gallery menu. No jump to Studio.
- [x] Existing artwork metadata can be edited directly from its detail panel. Same local catalogue transaction model, stable artwork ID and geometry, preserved drafts/placements; local preview only.
- [x] Preview-lokale Werkaufnahme, Bildersetzung und Hide/Restore sind in die bestehende Galerie integriert; Details und QA-Status stehen unter „Integrated work intake“ und „Integrated local artwork management“.
- [ ] Kategorien bestehender Werke, Veröffentlichungshistorie und Sammelaktionen in die Galerie übernehmen.
- [ ] Integrate the exhibition calendar and editing actions into the public exhibition section.
- [ ] Integrate Instagram and publication controls directly into work detail; no duplicate surface.
- [ ] Refine access management: grouped people/devices, clear status, compact sheets, live updates, consistent confirmations.
- [ ] Unified motion/design acceptance on desktop and mobile; no re-reveal, navigation jump or loss of focus/state.
- [ ] Server-authorized production persistence, full credentialed E2E and production rollout after integrated functionality is complete.
Acceptance for this slice: preview-only enablement, local metadata edits retain source assets, geometry, ordering and drafts, menu no longer routes to Studio, logout removes editor controls; public build retains existing protected route until migration is complete.

Login handoff: successful preview authentication closes the login sheet before loading the owner management panel; the separate Zugänge action is the only integrated owner-management entry. Empty German titles can be edited using their existing English title or filename as a form fallback.

### Access overview implementation
- [x] Compact people/device totals; registered means valid registration, not live online presence.
- [x] Native person disclosures, grouped device rows, contextual invitation actions; live refresh preserves disclosure state and focuses surviving controls.
- [x] In-dialog confirmation for device removal; legacy and individual-device permissions remain server controlled. Same popup and no Studio navigation in the preview.
- [ ] Actual visual acceptance on desktop/mobile and refinement of login typography/motion.

### Simplicity and motion — binding interaction direction
One task per sheet. The authentication popup opens over the existing gallery; use one readable heading, one PIN input with four visual slots, one obvious primary action, clear inline errors, loading feedback, keyboard focus, and an unobtrusive recovery path. No unnecessary text or jump to Studio; successful preview sign-in closes the sheet and enables contextual editing. The background gallery remains mounted and stops moving while the sheet is open. Preserve camera, filter, language and scroll. Closing returns focus to the persistent navigation, starts from the current rendered animation state, and respects reduced motion. New-work intake uses the same sheet language. Do not simplify away authorization in production.
- [x] Login typography and PIN slot feedback, prewarmed access module, direct preview session boot, interrupted-animation close, gallery freeze/resume and accessible focus return.
- [ ] Real-browser visual checks: fast open/close, keyboard and mobile keyboard, incorrect PIN, recovery, latency, large and small screens; confirm no flicker or overlapping dialog.

### Integrated work intake (preview)
- [x] Contextual Werk hinzufügen action only in edit mode, same native sheet and motion as sign-in.
- [x] Image selection, decoded preview, supported signature/type/size and pixel bounds, metadata and category validation; original image bytes retained.
- [x] Atomic local creation in the existing catalogue, stable UUID, no overwrite of base artwork, no central writes, no room-slot mutation.
- [x] Restores local additions from IndexedDB; adds them to gallery ordering and search; explicit Werk ansehen action; no automatic jump to a separate Studio.
- [ ] Browser visual and functional acceptance, especially large image decode, keyboard, mobile, filter retention and actual reload. Production publication remains a distinct future package.
Design defaults: 15 MiB / 40 megapixel guard, JPEG/PNG/WebP; title and category required; other metadata optional. No AI-invented artwork metadata or image transforms.

Refinement: only image, title and category are required on the main path; year, medium, dimensions and description are disclosed on demand. Categories load before selecting the image. A completed database transaction remains successful even if its gallery projection fails, with explicit recovery copy. Existing spatial nodes are eligible for reuse while the intake sheet freezes the camera.

### Isolated artist invitation preview
- [x] Preview owner-generated invitation links point to a dedicated `/preview/invite/` route, separate from the owner access page.
- [x] Preview accepts only the `demo-…` invitation-token format; production invitation-token validation remains the existing 64-hex server flow.
- [x] Local preview transport validates invitation enabled state and invitation PIN, counts failed attempts, supports PIN reissue/reset, and records a local device only after matching device-PIN confirmation.
- [x] Added regression coverage for wrong/correct invitation PIN, device-PIN mismatch, device registration, PIN rotation and the separate static artist route.
- [x] Artist completion links remain inside the isolated preview Studio route; demo invitation fragments are cleared after successful invitation-PIN verification.
- [ ] Run the complete repository test/build suite against the exact PR head and perform real-browser visual/functional checks. The preview transport is a design fixture only; it does not validate production invitation or server authorization behavior.

### Integrated local artwork management
- [x] Detail view offers preview-only image replacement for existing works, restricted to JPEG/PNG/WebP, 15 MiB and 40 MP. The catalogue transaction retains the stable work ID, metadata, draft and placement, replacing only the local preview image and clearing obsolete image variants.
- [x] Repeated image replacement rotates the cached Blob URL so a prior object URL cannot remain attached to the same work ID.
- [x] Existing published works can be hidden from the preview gallery and restored from a dedicated hidden-works sheet. Hide/restore updates the same local catalogue state and gallery projection; it does not delete source files.
- [x] Preview controls are gated by the authenticated local edit mode. No production API, database or public catalogue write path is used.
- [x] Regression tests cover image replacement data integrity, MIME/size validation, image projection, hidden-work filtering and UI wiring.
- [x] The gallery detail view exposes a per-work local change history, scoped by stable work ID and rendered as text (no HTML injection).
- [ ] Run Node test suites and build on the exact PR head, then visually verify image replacement, gallery reflow, hidden list and restore flow in a real browser at desktop and mobile viewports.

### Integrated exhibition management in the gallery preview
- [x] The existing gallery exhibition section remains the public display surface; no second Studio app or competing calendar was added.
- [x] Authenticated preview edit mode exposes an in-gallery exhibition manager.
- [x] Preview-only local actions: create/edit an event, cancel/restore cancellation, hide/show an event. Date ranges are validated and edits use expected event fields to reject stale concurrent changes.
- [x] Public preview exhibition list reads the same local IndexedDB catalogue and refreshes after manager mutations/reload. Production/live gallery continues using the existing same-origin public events endpoint.
- [x] Event groups distinguish current, upcoming, past and cancelled entries; the manager and form labels support DE/EN.
- [x] Added regression cases for the local event lifecycle, stale-edit/date validation, public grouping, preview/live source separation and preview edit-mode gating.
- [ ] Run the complete Node suite/build against the exact PR head and visually verify event creation/edit/cancel/hide/show at desktop/mobile sizes in DE/EN. The preview event manager is not a production server-backed calendar editor.

### Integrated local publishing and Instagram workflow
- [x] Authenticated preview edit mode exposes a publishing manager from the gallery menu and the selected artwork's detail view.
- [x] Manager lists catalogue works and shows website/draft, hidden and Instagram simulation status.
- [x] Per artwork, Website-preview update and Instagram simulation can be selected independently.
- [x] A separate review step precedes the local catalogue mutation. Existing publication concurrency is checked against the selected record's `updated` value.
- [x] Instagram caption is editable and capped at 2,200 characters. Repeating an already simulated Instagram post requires an explicit second confirmation.
- [x] Instagram remains a local simulated state; there is no Instagram API request, credential handling or real upload.
- [x] After local website release, the main gallery refreshes from the public local catalogue projection, including newly released draft works.
- [x] Publication success is kept separate from gallery-projection refresh warnings so a committed IndexedDB mutation is not misreported as a failed save.
- [ ] Browser, full test suite and build verification remain assigned to the separate QA agent; this implementation has not been visually or functionally browser-accepted.

## Current integration snapshot — 15 December 2026
- Main V1 branch: `qa/v1-studio-entry-recovery`.
- Snapshot: `371857efd03efa13f85f39553529561af8f97183`.
- Main integration PR: [#1](https://github.com/bentthomma/eckhard-besuden-portfolio/pull/1), OPEN / DRAFT.
- Two commits behind current `master`; no merge or deployment was performed.
- Exact-head GitHub CI: 0 check runs and 0 commit statuses; no green CI claim.
- Separate browser/test agent owns the real-browser and test-coverage acceptance. No test or browser pass is claimed here.

### Additional functional corrections in this integration line
- Adaptive zoom idle timer now pauses while a non-camera page/modal is active and while the dock menu/filter is open; those blocked intervals do not cause an immediate collapse on return.
- The compact zoom control includes the live percentage in its accessible name; desktop/mobile dimensions and expanded/collapse transition targets follow the V1 motion contract.
- The guide entry is available from all four spatial contexts: Works, Exhibitions, About and Instagram.
- Spatial streaming render removes outgoing FLIP nodes using world/viewport geometry rather than repeated per-frame layout reads.
- Exhibition feature explicitly labels the selected item Current / Upcoming / Most recent, and the About copy no longer uses an unsupported slogan.
- The spatial Contact panel has a short, factual invitation and uses the existing email/telephone destinations.

### Security/runtime work appearing on the shared branch
- Other-agent commits add opaque ID-only image delivery and separate invitation/device expiry settings. These remain subject to the separate review and runtime acceptance; this integration snapshot does not claim them tested.

### Isolated Brush package
- Brush/material work is on a separate branch `qa/v1-07-brush` and draft [PR #9](https://github.com/bentthomma/eckhard-besuden-portfolio/pull/9), based on this integration line.
- It is a synthetic, deterministic material prototype only; no artist recording, authentic hand, final transparent production asset, or active Intro integration is claimed.
- PR #9 is deliberately separate and must remain isolated until provenance and visual quality are accepted.

### Zoom-pill lifecycle follow-up — current as of `0c4ed69fd9fe5a455880216bab6f9750e14140c8`
- Context, modal, dock/filter, pointer, focus, hover and hidden-tab pauses now use a shared pause-reason set; overlapping pauses are not double-counted.
- If a pause begins during the compact transition, the CSS transition is reversed to expanded. The 12s idle window resumes only after all pause reasons clear.
- Hover reopen is also accepted during the compact transition.
- `dispose()` aborts root/window/document listeners and cancels timers/transition handlers.
- These are source-level integration changes only; the separate QA agent still owns test coverage and browser acceptance.
