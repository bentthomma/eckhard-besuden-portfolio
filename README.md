# Eckhard Besuden — V4
Aktive V1-Entwicklung: gallery-v4/. Frühere Website und V3.3 unverändert auf [archive/v3.3](https://github.com/bentthomma/eckhard-besuden-portfolio/tree/archive/v3.3). Die Originalbilder und Werkmetadaten sind erhalten.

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

**Feste V1-Vorschau:** https://eckhard-besuden-v1.vercel.app — Branch `v4-exhibition-space`, keine automatische Aktualisierung; Veröffentlichung nur nach ausdrücklicher Freigabe. Keine commitabhängigen Vorschau-URLs für V1 weitergeben.

- Historischer V1-Opening-Stand: siehe archivierte Design-/QA-Notizen. Massgeblich für die nächste Iteration ist der neue Masterplan.

## V1 — neue verbindliche Planungsbasis (06.12.2026)
[Final Masterplan](docs/V1-FINAL-MASTERPLAN.md) · [Pixel/Motion](docs/V1-PIXEL-MOTION-SPEC.md) · [Parallelplan](docs/V1-PARALLEL-PLAN.md) · [Worker-Prompts](docs/V1-WORKER-PROMPTS.md) · [Abnahme](docs/V1-ACCEPTANCE.md). Die Dokumente ersetzen ältere widersprechende Designentscheidungen; keine neue Implementierung in diesem Planungscommit.

## Verbindliche Kostenkontrolle
Vor Entwicklung, CI und Git-Push [COST-CONTROL.md](COST-CONTROL.md) und [AGENTS.md](AGENTS.md) lesen. Keine automatische Veröffentlichung oder kostenpflichtigen Builds. Bestehende Live-Version bleibt unverändert; lokale Entwicklung und vollständige Abnahme laufen weiter.
