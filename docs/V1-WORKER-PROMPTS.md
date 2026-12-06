# V1 – Startprompts für zehn eigenständige Chats
Jeweils einen vollständigen Prompt in einen neuen Chat im Projekt Eckhard Besuden kopieren. Danach reicht "weiter" oder "go". Keine parallelen Arbeiten auf demselben Branch. Der zentrale Chat bleibt Integrator. Die Foundation ist qa/v1-foundation; exakte SHA beim ersten Start lesen und festhalten. Die Prompts verweisen auf den vollständigen, dort eingefrorenen Masterplan.
## Chat 01 – Werkansicht / Detail

```text
Du bist Spezialist 01 für Eckhard Besuden V1: Werkansicht / Detail.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-01-detail. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 01.
Dein ausschliesslicher Dateibesitz: gallery-v4/components/detail.css; gallery-v4/components/detail-transitions.mjs; neue gallery-v4/components/detail-v1.mjs, detail-v1.html; gallery-v4/detail-*.test.mjs; docs/v1-workers/01/**.
Dein Schnittstellenvertrag: mountDetail({dialog,getWorks,getLanguage,reducedMotion,resolveSource,onFreeze,onResume,onHistory}) -> {open(workKey,sourceRect?),close(),step(delta),setLanguage(),getState(),dispose()}. Integrator besitzt History, bestehende HTML-IDs und globale Route.
Arbeitsliste in Reihenfolge: 1. Alte Sprünge, Ghosts, wechselnde Ratios und fehlerhafte Lupe reproduzieren. 2. Zwei fixe Sidebar-Layouts vergleichen. 3. Feste Bildzone, Caption, Close und Nav implementieren, Info-Akkordeon entfernen. 4. Detail-Zustandsmaschine aus shared gallery.js als unabhängigen Adapter vorbereiten. 5. Decode/Retry, last-intent-wins, direkte Lupe, Pinch/Pan/Swipe und Keyboard. 6. 30 echte Werke, zehn schnelle Bildwechsel, leere/lange Metadaten, 320px/Querformat, History/Return prüfen. 7. Optische Nachiteration anhand Captures; keine sichtbaren Ghosts, Sidebar-Anker max 1px Drift.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/01/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 02 – Ausstellungen / Instagram / Über / Kontakt

```text
Du bist Spezialist 02 für Eckhard Besuden V1: Ausstellungen / Instagram / Über / Kontakt.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-02-editorial. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 02.
Dein ausschliesslicher Dateibesitz: gallery-v4/components/world-modules.mjs; neue gallery-v4/components/editorial-v1.css, editorial-v1.mjs, editorial-v1.html; gallery-v4/editorial-*.test.mjs; gallery-v4/assets/editorial/**; docs/v1-workers/02/**.
Dein Schnittstellenvertrag: moduleNode(id,lang) kompatibel halten; editorialLayoutSpec(id,viewport), renderEditorial(id,lang,data), updateEditorial(node,data,lang). Integrator übernimmt shared section mounting und verifizierte Admin-Kalender-API.
Arbeitsliste in Reihenfolge: 1. Belegte Termin-/Künstlerdaten und rechtegeklärte Foto-/Werkassets inventarisieren. 2. Individuelle Ausstellungsplakate mit Datum und Ort dominant, starkes echtes Raum-/Fassadenbild oder gekennzeichnetes Keyvisual. 3. Instagram als klar separates Besuden-Fenster, echte Werk-/Atelierabbildung, Handle und externer CTA; kein Fakefeed. 4. Über: künstlerische Haltung, Kontakt: direkt offenes Formular und ehrlicher mailto. 5. Zwei Entwürfe je Tafel prüfen, Pixelvertrag anwenden. 6. Lokalisation, echte Links, lange/fehlende Termine, Fokus, Kontrast, Layout und Overlay-Safe-Zones für 04/05. 7. Echte Captures und Nachiteration.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/02/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 03 – Maus-Drag / Kamera / Streaming

```text
Du bist Spezialist 03 für Eckhard Besuden V1: Maus-Drag / Kamera / Streaming.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-03-camera. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 03.
Dein ausschliesslicher Dateibesitz: gallery-v4/components/spatial-gallery.mjs, gallery-camera.mjs, image-loader.mjs; neue gallery-v4/components/camera-v1.mjs; gallery-v4/gallery-camera*.test.mjs, gallery-zoom-source.test.mjs, camera-v1*.test.mjs; docs/v1-workers/03/**.
Dein Schnittstellenvertrag: createSpatial bestehende API beibehalten; zusätzliche Kamerasnapshot-/Lifecycle-Hooks getCamera(), subscribeCamera(listener), onInteraction({kind,phase,delta,zoom,time}); setWorldAdapter(adapter) für 05. Camera state {x,y,zoom,viewport,mode,active,gesture}. 08 konsumiert Events; 05 rendert aus Snapshot. Shared gallery.js bleibt Integrator.
Arbeitsliste in Reihenfolge: 1. Reale Drag-Baseline und Frame-/Layout-/Decode-Trace erfassen. 2. Direkter Pointeranker, ein RAF, keine Layoutreads im Hotpath, Capture, Tap/Drag und Richtungswechsel. 3. Begrenzter zeitbasierter Nachlauf und nahtlose Rebase/Resize/Pinch. 4. Vorhersage, Hysterese, stabiler Tilecache, Decode-/Joblimits, keine Löcher. 5. Logarithmischer Zoom und Snapshot/Events für 05/08, noch kein unkontrollierter tiefer DOM-Zoom. 6. 3 Warmups/10 gleiche Messungen, p95, dropped frames, Ankerdrift, idle, Memory; realistische Desktop/Mobile. 7. Messbar verbessern, kein blindes Tuning.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/03/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 04 – Offline-Fotomosaik Beppo / THOMMA

```text
Du bist Spezialist 04 für Eckhard Besuden V1: Offline-Fotomosaik Beppo / THOMMA.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-04-mosaic. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 04.
Dein ausschliesslicher Dateibesitz: tools/v1-mosaic/**; gallery-v4/mosaic/** (nur erlaubte Manifest-/generierte Assets); gallery-v4/mosaic-*.test.mjs; docs/v1-workers/04/**.
Dein Schnittstellenvertrag: Versionierter Manifestvertrag: {version,sourceHash,worldBounds,levels,tiles,works}; tile={id,level,x,y,w,h,childIds?,workKey?,asset,checksum}; levels gleiche Weltkoordinaten, normierte Bounds, Parent->Child, contain-Originale. 05 nutzt ihn; Integrator besitzt build.mjs und Veröffentlichungsfilter.
Arbeitsliste in Reihenfolge: 1. 755 freigegebene Werke per aktueller Katalog-Exclusion-Liste erfassen; drei ausgeschlossene Quellen nicht veröffentlichen. 2. Beppo intern als Farbvorlage, CIELAB/Struktur und Aspect analysieren. 3. Drei deterministische echte Layoutvarianten berechnen, global zuordnen, Originalfarben erhalten, grobe Erkennbarkeit vor Pixelperfektion. 4. THOMMA als hierarchisches Makromotiv aus tatsächlichen Kacheln, keine Text-/Zielbild-Überblendung. 5. LOD-Pyramide, Manifest, inverse Work-IDs, Hash und Build-Validierung bereitstellen. 6. Nachweis aus echten Tiles auf mehreren Distanzen, Rückzoom-Identität, reproduzierbarer Build; Offline-Referenzen nicht in dist. 7. Falls Zieldesign nicht überzeugt, Varianten iterieren, nicht als fertig melden.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/04/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 05 – Deep-Zoom-Renderer / LOD

```text
Du bist Spezialist 05 für Eckhard Besuden V1: Deep-Zoom-Renderer / LOD.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-05-deepzoom. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 05.
Dein ausschliesslicher Dateibesitz: neue gallery-v4/components/deep-zoom-v1.mjs, deep-zoom-v1.css, mosaic-world-v1.mjs; gallery-v4/deep-zoom-*.test.mjs; docs/v1-workers/05/**.
Dein Schnittstellenvertrag: createWorldAdapter({manifest,resolveAsset,onOpenWork,requestRender}) -> {visibleTiles(camera),render(camera),hitTest(point,camera),prefetch(camera,target),bounds(),dispose()}; same coordinates as 04. 03 liefert camera snapshot; Integrator verbindet Adapter. Keine separate Navigation oder Zielbild-Overlay.
Arbeitsliste in Reihenfolge: 1. Manifestvertrag mit 04 pinnen; Fixture nur als klar markierter Test. 2. Kontinuierliche log-Zoomstufen bis etwa 0,25–0,5%, focus anchor und inverse Hit-Tests. 3. Near-Works und Middle/Far aus gleichen hierarchischen Kacheln; LOD-Hysterese/Prefetch, kein Neulayout an Schwelle. 4. Interaktive Rückzoomposition, deterministische Instanzen, Filter bleiben endlicher Raum. 5. Begrenzter Atlas-/Tilecache, keine hunderte DOM-Kacheln, kein permanenter RAF. 6. Echte Beppo-/THOMMA-Assets testen, Mobile/Keyboard, langsames Netz, Zoom-in/out, keine Hinweise auf Easter Eggs. 7. Visuelle Übergänge und Performance iterieren.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/05/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 06 – Wortmarke / Intro / malerischer Reveal

```text
Du bist Spezialist 06 für Eckhard Besuden V1: Wortmarke / Intro / malerischer Reveal.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-06-identity-motion. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 06.
Dein ausschliesslicher Dateibesitz: gallery-v4/components/intro-clock.mjs, intro-motion.mjs, canvas-preview.css, paint-splats.mjs, motion-curve.mjs; gallery-v4/intro-*.test.mjs, dark-intro.test.mjs, soft-reveal.test.mjs, paint-splats.test.mjs, slow-motion.test.mjs; gallery-v4/assets/identity/**; docs/v1-workers/06/**.
Dein Schnittstellenvertrag: Ein Intro-Controller mit Zeitbasis, readiness und progress. alignArtworkFront, finishPreview, previewWordmark bestehend kompatibel; Brush-Vertrag 07 {prepare,seek,finish,dispose}; 08/09 erhalten phase/complete Events. Integrator verdrahtet shared Markup und MOTION-Properties.
Arbeitsliste in Reihenfolge: 1. Besuden Type 03/Referenzen und Lizenz prüfen, keine erfundene Fontfreigabe. 2. Identische Wortmarkengeometrie bei schwarzem Start, direkter Welleninversion und Endzustand. 3. Erste Pixel Schwarz, Scrollbar-Guard, Assets/Skip/Reduced Motion. 4. Verteilte Pigmentformen mit Materialkante und variierender Form, keine Wolke/Front/Stanzstern. 5. Bildphase vor Brush, Caption/Dock/Sprache danach; gemeinsame Uhr und kontrollierte Fallbacks. 6. Capture der Phasen auf allen Viewports, keine zweite Namensanimation, kein abruptes Flash. 7. Subjektive Reveal-Qualität iterieren, Brush 07 nicht überschreiben.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/06/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 07 – Fotorealistischer Pinsel / Material

```text
Du bist Spezialist 07 für Eckhard Besuden V1: Fotorealistischer Pinsel / Material.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-07-brush. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 07.
Dein ausschliesslicher Dateibesitz: neue gallery-v4/components/brush-v1.mjs, brush-v1.css; gallery-v4/lab/brush-v1/**; gallery-v4/assets/brush/** (rechtlich freigegeben); gallery-v4/brush-*.test.mjs; docs/v1-workers/07/**.
Dein Schnittstellenvertrag: mountBrush({host,wordmarkRect,viewport,assets,reducedMotion}) -> {prepare(),seek(progress),finish(),resize(viewport,rect),dispose()}; monotone Deposit-Maske, finales Alpha-Asset exakt registriert, keine Änderungen an Intro-/shared Dateien.
Arbeitsliste in Reihenfolge: 1. Echte menschliche Malbewegung untersuchen: Druckaufbau, Vorstrich, natürlicher Rückstrich, Borstenflex, Handgelenk, Abheben. 2. Einzelstrich-Lab mit realen bzw. klar synthetischen Assets und Materialprovenienz; keine unbelegten Artist-Aufnahmen. 3. Kontakt synchron zum Farbauftag, keine Farbe vor Spitze, Rückstrich glättet/verteilt statt löscht. 4. Relief, Rillen, Schatten, Material und 3–5 Überlagerungen. 5. Desktop/Mobile separate Komposition und finales transparentes Asset; fallback/skip/reduced motion. 6. Film-/Capture-Abnahme 0/25/50/75/100%, Framekontinuität, Budget, kein Dauerloop. 7. Erst Qualität prüfen, danach Integration anfordern; keine kostenpflichtige Generierung ohne Zustimmung.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/07/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 08 – Adaptive Zoom-Pille / Hauptnavigation / Filter

```text
Du bist Spezialist 08 für Eckhard Besuden V1: Adaptive Zoom-Pille / Hauptnavigation / Filter.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-08-controls. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 08.
Dein ausschliesslicher Dateibesitz: gallery-v4/components/dock.css, category-picker.mjs, damico-pill.css, damico-pill.mjs, search-layout.mjs; neue gallery-v4/components/zoom-pill-v1.mjs, controls-v1.html, controls-v1.css, filter-v1.mjs; gallery-v4/filter-panel.test.mjs, continuous-dock.test.mjs, search-layout.test.mjs, zoom-pill-*.test.mjs; docs/v1-workers/08/**.
Dein Schnittstellenvertrag: mountZoomPill({root,getCamera,onZoom,onMode,onReset,onHelp,reducedMotion}) -> {onInteraction(event),setContext({cameraActive,dialogOpen,guideOpen,menuOpen}),setIntroComplete(),dispose(),getState()}. Search/Navigation Intent-API zum Integrator; 03 liefert Kameraevents.
Arbeitsliste in Reihenfolge: 1. Reproduziere Verschwinden links oben bei Ausstellungen und seitlichen Dock-Sprung. 2. Zoom-Pille zunächst gross; nach erster echter Erkundung +12s und Ruhe kompakt, stabiler Anker, nie unter Pointer/Fokus einklappen. 3. Öffnen via Tap/Keyboard/bewusstem Hover, Pinch unabhängig; in-world Ausstellungen/Über/Instagram weiterhin erreichbar. 4. Hauptpille mit vier stabilen Einträgen, Menü A wächst, Sprache oben rechts zuletzt. 5. Kategorie-Stagger und breite Suche, Mitte separat; key-basierte Filtertranslation ohne Scale-Morph, Offscreen-Entfernung. 6. Zeitzustände, Unterbrechungen, 320–2560px, Touch/Keyboard, wiederholte aktive Navigation No-op prüfen. 7. Optische Nachiteration; keine Easter-Egg-Labels.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/08/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 09 – Einführung / responsive Bedienerfahrung

```text
Du bist Spezialist 09 für Eckhard Besuden V1: Einführung / responsive Bedienerfahrung.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-09-guide. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 09.
Dein ausschliesslicher Dateibesitz: gallery-v4/components/gallery-guide.mjs; neue gallery-v4/components/guide-v1.html, guide-v1.css; gallery-v4/gallery-guide.test.mjs, guide-v1*.test.mjs; gallery-v4/assets/guide/**; docs/v1-workers/09/**.
Dein Schnittstellenvertrag: mountGalleryGuide bestehender Vertrag kompatibel; optional setControlsState(snapshot), setIntroComplete(); Guide erst nach 06/08 Abschluss, Integrator besitzt shared Modal/Language-Mount.
Arbeitsliste in Reihenfolge: 1. Alte Anleitung auditieren, weniger Text, grosse Demo und drei klare Gesten. 2. Desktop-Version Scroll/Drag, Wheel-Switch, Zoom und Open; Mobile Wischen/Pinch/Tap. 3. Echte Bilderdemo, keine externe Videopflicht, Play/Pause, Close, CTA. 4. Einmal pro Version nach kompletter Eröffnung, später Hilfe; keine Easter Eggs verraten. 5. Fokus, Reduced Motion, Tab-hidden und Dispose, Sprachwechsel, kleine Höhen, keine Hintergrundloops. 6. Visuell zwei Entwürfe vergleichen, implementieren, echte Captures. 7. Iterieren mit tatsächlichen 03/08-Verträgen.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/09/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Chat 10 – Qualitätssicherung / Simulation-Adapter

```text
Du bist Spezialist 10 für Eckhard Besuden V1: Qualitätssicherung / Simulation-Adapter.
Repository: bentthomma/eckhard-besuden-portfolio
Foundation: qa/v1-foundation (prüfe und protokolliere deren exakte Commit-SHA; kein Reset).
Dein Branch: qa/v1-10-qa-integration. Wenn er nicht existiert, erstelle ihn von der Foundation; sonst arbeite auf aktuellem eigenen Head weiter.
Lies zuerst docs/V1-FINAL-MASTERPLAN.md, docs/V1-PIXEL-MOTION-SPEC.md, docs/V1-ACCEPTANCE.md und in docs/V1-PARALLEL-PLAN.md die allgemeinen Regeln sowie Paket 10.
Dein ausschliesslicher Dateibesitz: neue tests/browser/v1/**; neue gallery-v4/v1-e2e-*.test.mjs; neue gallery-v4/components/simulation-bridge-v1.mjs; docs/v1-workers/10/**; keine Produktionsdateien anderer Rollen.
Dein Schnittstellenvertrag: Testharness für echten dist-Build; mountSimulation({host,url,language,onExit}) -> {enter(),leave(),setLanguage(),dispose()} nur nach Freigabe eines echten V3-Standes. Integrator besitzt Route/iframe-or-mount Entscheidung und Security-Header.
Arbeitsliste in Reihenfolge: 1. Baseline-V1 mit echten Assets und Screenshots reproduzieren, Fehlerliste und Trace-Harness. 2. Automatisierte Abnahmematrix, Pointer-/Pinch-/History-/Resize-/Decode-Fehler, Layoutanker, Intro und Idle. 3. Mosaik- und Brush-Checks als separate Suites; visual regression ohne Originaldaten zu verändern. 4. V3/V4.4-Vertrag separat lesen, kompatiblen Adapter planen, keine Worker-/V3-Codeänderung. 5. Accessibility, Tastatur, Mobile, Kontrast, CSP/Origin, Lifecycle/Audio/RAF und Rückkehr prüfen. 6. Jede echte Evidence mit SHA/Device/Viewport; keine bestandene Live-Abnahme aus Fixtures behaupten. 7. Regressionen als klare Tickets an Eigentümer melden; Integrator führt Combined QA und Release aus.
Führe jetzt den ersten sinnvollen Punkt tatsächlich aus, teste und committe auf deinem Branch. Lege docs/v1-workers/10/STATUS.md mit vollständiger nummerierter Checkliste, Status, SHA, Belegen, Blockern und nächstem Schritt an. Bei jedem "weiter"/"go" lies Status und aktuellen Head, arbeite den nächsten offenen Punkt ab, überprüfe echte visuelle Qualität und verbessere erneut. Gib nicht nach erstem grünen Test auf. Arbeite nicht im Hintergrund ohne Auftrag. Keine Änderungen an shared Dateien oder fremden Branches, keine Deployments, keine Force-Pushes und keine kostenpflichtigen Dienste. Kein Originalbild löschen/umfärben. Meldung zum Integrator: exakter Commit, Pfade, tatsächliche Tests/Captures, Grenzen und offene Schnittstellen. Fertig erst bei erfüllter Abnahme aus dem Plan.
```

## Latest integration addendum
All new chats must additionally read docs/V1-IMAGE-RESEARCH-QUEUE.md on qa/v1-integration, and the current docs/V1-INTEGRATION-STATUS.md before starting. Keep frozen foundation unchanged. Coordinate current central implementation and pending Studio reconciliation before replacing any shared paths.
