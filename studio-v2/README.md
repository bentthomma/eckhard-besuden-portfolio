# Studio V2 — Eckhard Besuden
Independent experimental portfolio direction on `website-v2`. Visual inspiration: https://www.davidlee.studio/ and the OFF+BRAND case study https://www.itsoffbrand.com/our-work/david-lee-artist. Reference screenshots: Awwwards, David Lee, Artist (2023).
 
Studio 0.2 implements a genuine self-hosted Three.js WebGL room, with original architectural geometry, 3D furniture, real perspective camera, light and shadow, texture-mapped Besuden artwork, raycast hit testing, drag/zoom and multiple camera views. The older CSS composition remains a non-WebGL fallback. No source code, proprietary scene models or art from David Lee have been copied.

Build: `npm install --ignore-scripts --no-audit --no-fund` followed by `node --check studio-v2/studio.js && node --check studio-v2/atelier.mjs && node --test gallery-v2/gallery-core.test.mjs && node studio-v2/build.mjs`. Three.js 0.180.0 is copied locally with its MIT license. Existing gallery build validates all archive assets. Vercel serves `dist/`. Preview is noindex. Do not merge into master without approval.
 
Known limitations: room is an original procedural interpretation, not the original reference model or Besuden's real studio. No live browser screenshot comparison, no collision-based first-person walking. A WebGL failure leaves the earlier functional 2D gallery. The reference's complete interaction choreography and photorealistic baked assets remain to be refined.
