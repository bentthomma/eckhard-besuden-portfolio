# Paket 03 — Maus-Drag / Kamera / Streaming
Status: geplant. Noch keine Worker-Implementierung oder Tests.
Branch: qa/v1-03-camera
Foundation: qa/v1-foundation; SHA bei Start auflösen.
Nächster Schritt: Baseline und Punkt 1.

- [ ] 1. Reale Drag-Baseline und Frame-/Layout-/Decode-Trace erfassen.
- [ ] 2. Direkter Pointeranker, ein RAF, keine Layoutreads im Hotpath, Capture, Tap/Drag und Richtungswechsel.
- [ ] 3. Begrenzter zeitbasierter Nachlauf und nahtlose Rebase/Resize/Pinch.
- [ ] 4. Vorhersage, Hysterese, stabiler Tilecache, Decode-/Joblimits, keine Löcher.
- [ ] 5. Logarithmischer Zoom und Snapshot/Events für 05/08, noch kein unkontrollierter tiefer DOM-Zoom.
- [ ] 6. 3 Warmups/10 gleiche Messungen, p95, dropped frames, Ankerdrift, idle, Memory; realistische Desktop/Mobile.
- [ ] 7. Messbar verbessern, kein blindes Tuning.

## Evidenz / Commits
Noch keine.

## Blocker / Integrationsanfragen
Noch nicht untersucht.
