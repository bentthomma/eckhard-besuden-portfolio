## Gallery V2

Vercel builds the new gallery via `node gallery-v2/build.mjs` and publishes `dist/`. Original site files are unchanged. The build reads the existing artwork metadata and JPEG dimensions, renders the first 20 works into HTML and emits a complete works.json file. Run the build and serve `dist/` with a static HTTP server locally. No dependencies or framework.

The exhibition banner uses the latest date listed on the official website and the verified artist Instagram account. It does not assert a separately verified partner. The source of exhibition information is https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch .

Artwork information is shown only where the original metadata provides it; no technique, size or availability has been invented. Existing artwork assets are copied unchanged.
