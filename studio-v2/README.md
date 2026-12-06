# Studio V2 — Eckhard Besuden
Independent experimental portfolio direction on `website-v2`. Visual inspiration: https://www.davidlee.studio/ and the OFF+BRAND case study https://www.itsoffbrand.com/our-work/david-lee-artist. Reference screenshots: Awwwards, David Lee, Artist (2023).
 
Studio 0.2 implements a genuine self-hosted Three.js WebGL room, with original architectural geometry, 3D furniture, real perspective camera, light and shadow, texture-mapped Besuden artwork, raycast hit testing, drag/zoom and multiple camera views. The older CSS composition remains a non-WebGL fallback. No source code, proprietary scene models or art from David Lee have been copied.

Build: `npm install --ignore-scripts --no-audit --no-fund` followed by `node --check studio-v2/studio.js && node --check studio-v2/atelier.mjs && node --test gallery-v2/gallery-core.test.mjs && node studio-v2/build.mjs`. Three.js 0.180.0 is copied locally with its MIT license. Existing gallery build validates all archive assets. Vercel serves `dist/`. Preview is noindex. Do not merge into master without approval.
 
Known limitations: room is an original procedural interpretation, not the original reference model or Besuden's real studio. No live browser screenshot comparison, no collision-based first-person walking. A WebGL failure leaves the earlier functional 2D gallery. The reference's complete interaction choreography and photorealistic baked assets remain to be refined.

## V2.2 — art-led refinement (2026-12-06)
- Preserve the independent orbiting digital atelier, not V3's walkable gallery.
- Lower camera to near eye level, closer framing, portrait-aware field of view, four named views; reduce parallax and respect reduced-motion preference.
- Use warm neutral materials and larger canvas, simplify controls, hide clock, provide explicit explore mode and touch pinch zoom. Keep original artwork texture proportions and preserve the non-WebGL fallback until the hero texture is ready.
- Open clicked paintings with a projected-screen-origin animation when source dimensions are known; keep previous/next, zoom and keyboard controls; return focus to the actual canvas/card. Keep the archive and bilingual interface intact.
- Neutral Inter is a temporary typeface until the Besuden family is finalized; no invented artist wordmark. No changes to V1, V3 or the admin branch. No claim that this is the artist's actual physical studio.
- Added eight unit tests for camera and gesture geometry. Real browser WebGL and mobile visual acceptance still required.

## V2.3 — direct interaction and reduction
Reviewed UI handbook 2.0 (library text, pages 1–8) and current sibling branch contracts (THOMMA portal DESIGN.md, admin CMS V2 UX, V4 experience). Exact newer private handbook blob f37bfaf900e3d62c2415d22671278f012a572189 located but its binary text not independently extracted in this pass. No private source copied into this public repo.
- One persistent, opaque bottom navigation; four stable labelled targets. Removed technical labels, clock, reset, separate explore mode, decorative floating controls, entrance reveals and unsolicited pointer parallax.
- Three direct actions at the artwork: change view (when WebGL is ready), view painting, next painting. Tap artwork or use controls; no required gesture. Touch vertical scroll remains native; horizontal drag changes view; keyboard remains available. Zoom stays in work detail; no intercepted page wheel.
- 48 CSS-pixel minimum target for controls, readable text, native inputs with persistent labels, clear empty/error states, retry without page reload, search accent-insensitive. Language switch retains visible archive count; detail language switch does not reset zoom.
- Artwork modal: close text, arrows, zoom labels, missing metadata omitted, image error state, history back closes detail; actual opener restored; no inquiry button. Pause 3D when detail open or page hidden. No continuous decorative animation.
- Native CSS and DOM; no new runtime dependency. V2 remains orbiting atelier; V3 walkable concept and all sibling branches untouched. Browser/device acceptance remains distinct from math/build tests.

Added seven deterministic interaction contract tests covering normalized archive search, category conjunction, missing metadata, retained pagination, browser-back intent and vertical touch separation. These are not full browser E2E tests.
