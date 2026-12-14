# Paket 07 — Fotorealistischer Pinsel / Material

Status: [~] Isoliertes, synthetisches Brush-/Material-Lab implementiert. Keine Integration in den V1-Introcontroller und keine Produktionsassets.
Branch: `qa/v1-07-brush`
Foundation: Integrations-Head `1964672cb89b7444b1c5415e491fd8142f8933da` zum Zeitpunkt der Branch-Erstellung.

## Implementiert
- [x] Eigenständiges `mountBrush({host,wordmarkRect,viewport,reducedMotion})`-Modul mit `prepare()`, `seek(progress)`, `finish()`, `resize()`, `dispose()` und Zustandsauskunft.
- [x] Vier überlappende, deterministische Strichzüge mit Druckaufbau/-entlastung, variabler Strichbreite, Richtungswechsel, kurzem überlagerndem Rückstrich und zulaufenden Enden.
- [x] Synthetische Borstenrillen, trockene Randborsten, weiche Kontakt-/Reliefschatten und variierende Deckkraft. Keine Fototextur und keine vorgetäuschte Künstleraufnahme.
- [x] Fortschritt ist absolut scrubbable von 0 bis 1; jeder Aufruf rendert nur den gefragten Frame. Kein eigener RAF, Timer oder Hintergrundloop.
- [x] DPR auf maximal 2 begrenzt; Canvas wird beim Resize neu vermessen und bei `dispose()` freigegeben.
- [x] Reduced Motion setzt beim `prepare()` direkt den Endzustand und reagiert auf später aktivierte Reduced-Motion-Einstellung.
- [x] Eigenständige Lab-Seite mit 0/25/50/75/100%-Kontrollen: `/lab/brush-v1/`.
- [x] Lab-Dateien liegen ausschliesslich in den für Paket 07 erlaubten Verzeichnissen. Keine Änderung an `gallery.js`, `index.html`, Intro-Timeline, Live-Seite oder Simulation.

## Provenienz / Grenzen
- [!] Die natürliche menschliche Malbewegung wurde nicht anhand autorisierter Künstleraufnahmen untersucht; im Repository wurde kein freigegebenes Brush-/Handvideo mit Provenienz gefunden.
- [!] Dies ist ausdrücklich ein synthetischer Material-/Timing-Prototyp, keine fotorealistische oder authentische Aufnahme und kein finales Besuden-Asset.
- [ ] Keine Hand-/Pinsel-Compositingebene; die Demonstration bildet nur den Farbauftrag und die Borstenstruktur ab.
- [ ] Finales transparentes Produktionsasset, exakte Wortmarkenregistrierung, separate Desktop-/Mobile-Komposition und reales Budget bleiben offen.
- [ ] QA-Agent: Browser-/Capture-Prüfung bei 0/25/50/75/100%, Resize, DPR 1/2, Reduced Motion und Dispose; keine bestandenen Tests werden hier behauptet.
- [ ] Integrator/Nutzer muss die Materialqualität und Referenztreue beurteilen. Erst danach Integrationsfreigabe an Paket 06 beantragen.

## Nächster Schritt
Ein autorisiertes, kurzes Referenzvideo bzw. freigegebene Pinsel-/Handaufnahme oder explizite Zustimmung zu einem rein synthetischen Endasset bereitstellen. Bis dahin bleibt das Lab isoliert; kein Import in den aktiven V1-Introablauf, kein Deployment und keine kostenpflichtige Assetgenerierung.
