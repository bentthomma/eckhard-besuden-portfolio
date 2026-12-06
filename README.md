# Eckhard Besuden — V4
Aktive Entwicklung: gallery-v4/. Frühere Website und V3.3 unverändert auf [archive/v3.3](https://github.com/bentthomma/eckhard-besuden-portfolio/tree/archive/v3.3). Die Originalbilder und Werkmetadaten sind erhalten.

- [V4 Design- und Engineering-Plan](docs/V4-EXPERIENCE.md)
- [Komponenten](gallery-v4/components/)
- [Komponenten-Lab](gallery-v4/lab/index.html) (nach Build /lab/)
- Lokal: node --test gallery-v4/gallery-core.test.mjs; node gallery-v4/build.mjs; python -m http.server 8000 --directory dist

Entwicklungsstand, keine abgeschlossene visuelle Abnahme.

- [Offline Bildpipeline und KI-Upscaling](docs/IMAGE-PIPELINE.md)
- [Ausführbares Pipeline-Skript](tools/image-pipeline.py)
- Weitere Rechentests: node --test gallery-v4/gallery-core.test.mjs gallery-v4/world.test.mjs

- Neuer isolierter Motion-Entwurf: `/?motion=canvas` (im Komponenten-Lab). Die gewählte Wortmarken-Referenz ist eine vorläufige Grafik, nicht die finale Vektordatei. Regulärer V4-Einstieg bleibt unverändert.

- Alle lokalen Syntax- und Rechentests: `node gallery-v4/verify.mjs`.

- [Motion-Lab Prüfprotokoll](docs/MOTION-QA.md). Isolierte Browser-Reproduktion: `python tests/browser/motion-fixture.py`.
- Reale Startgeometrie im Build: `/lab/opening-geometry.json`.

**Feste V1-Vorschau:** https://eckhard-besuden-v1.vercel.app — Branch `v4-exhibition-space`, automatische Aktualisierung nach erfolgreichem Build. Keine commitabhängigen Vorschau-URLs für V1 weitergeben.

- V1 Opening: 2,8 s Leinwand-Reveal; vollständige Intro-Timeline 5,8 s (sofort unterbrechbar). Die Besuden-Display-Schriftdateien fehlen noch; Rasterreferenz nur im Lab.
