## Gallery V2

Vercel builds the new gallery via `node gallery-v2/build.mjs` and publishes `dist/`. Original site files are unchanged. The build reads the existing artwork metadata and JPEG dimensions, renders the first 20 works into HTML and emits a complete works.json file. Run the build and serve `dist/` with a static HTTP server locally. No dependencies or framework.

The exhibition banner uses the latest date listed on the official website and the verified artist Instagram account. It does not assert a separately verified partner. The source of exhibition information is https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch .

Artwork information is shown only where the original metadata provides it; no technique, size or availability has been invented. Existing artwork assets are copied unchanged.

### Typography

Ortica Linear Light and Regular by Ben Bovani, and Apfel Grotezk Regular by Luigi Gorlero (Collletttivo), self-hosted original WOFF2 files with their upstream SIL OFL 1.1 licenses. Old font assets remain solely for the legacy site. Sources: https://github.com/collletttivo/ortica and https://github.com/collletttivo/apfel-grotezk.

### Natural Interaction (V3)

See [interaction design and validation](NATURAL-INTERACTION.md). Run `node --test gallery-v2/gallery-core.test.mjs` before building. The production build now rejects missing artwork assets.

The default spatial gallery supports free two-axis panning and bounded inertia, with a regular masonry wall as an alternative. Reduced-motion users start in the wall view. The spatial surface is virtualised and uses no third-party animation framework.
