# QA-P04 — unabhängige Gesamtprüfung / f5cea31

Datum: 07.12.2026 (Europe/Zurich). Prüfobjekt: exakt `f5cea31f07673479625b2209882e8e9adee5e3e4`, Branch qa/living-gallery-v44-integration. QA-Branch: qa/v44-quality. Umfang: ausschliesslich Bericht, keine Produktivcode-, Test-, Integrations- oder Deployment-Änderung.

**Entscheid: keine Release-Freigabe. Teilprüfung abgeschlossen; vollständige visuelle und funktionale Abnahme BLOCKIERT durch noch laufende exakte CI und fehlende aktuelle Bildnachweise.** Kein bestätigter P0-Produktfehler. P1-Integrationslücken sind anhand des fixierten Quellstands nachgewiesen; die konkreten Laufzeitfolgen ausserhalb der statischen Befunde sind noch zu messen.

## 1. Beleglage und Methode

- [Exakter Integrationscommit](https://github.com/bentthomma/eckhard-besuden-portfolio/commit/f5cea31f07673479625b2209882e8e9adee5e3e4); live V44-WORK-QUEUE und V44-PARALLEL-PLAN gelesen. QA-P04 ist die einzige Zuweisung.
- [Exakte CI 47714972755](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47714972755), Job 146289000362: Checkout, pinned dependencies, Chromium installation und Validate and build erfolgreich. Browser smoke tests beim letzten Abruf **in_progress**, keine Artefakte. Joblog vor Abschluss lieferte BlobNotFound/404. Kein Testzähler oder Browser-PASS für diesen SHA behauptet.
- [Vergleich mit zuletzt vollständig grünem Integrationsstand](https://github.com/bentthomma/eckhard-besuden-portfolio/compare/454f90729979f0521ff855502a96a1f0279606aa...f5cea31f07673479625b2209882e8e9adee5e3e4): 16 Commits voraus, 16 geänderte Dateien, u.a. guide, compass, view, museum light/materials und walk.mjs; atrium, identity, Genesis/audio-Module und Browser-Harness nicht in der Dateiliste. Unveränderte Dateien bedeuten nicht unveränderte Darstellung oder Laufzeit.
- [Baseline 454f907, Run 47713791864](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47713791864), [Job 146285297335](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47713791864/job/146285297335): abgeschlossen erfolgreich. Joblogs eigenständig gelesen und 12 tatsächliche JPEG-Browserbilder aus den VISUAL-Markern dekodiert und betrachtet. **Diese Bilder gehören ausschliesslich zur Baseline 454f907**, nicht zu f5cea31. Desktop 1100×760; Mobile 412×824, Chromium-Emulation, kein physisches Telefon. JPEGs im Log auf 700 px Breite verkleinert; keine pixelgenaue Farb-/Kontrastzertifizierung.
- Exakte f5cea31-Quellprüfung: guide-v44.html, walk.mjs, simulation-compass.mjs, view-v44.mjs, browser-smoke.mjs, camera-v44-notes.md sowie diff-Dateiliste. Kein eigener vollständiger lokaler WebGL-Lauf: GitHub-Netzwerk/DNS im lokalen Runner nicht verfügbar. CI wurde nur gelesen, nicht neu ausgelöst. Kein Screenshot simuliert oder einem falschen SHA zugeordnet.

## 2. Priorisierte Befunde am konkreten Prüfobjekt

Priorität: P0 = kritischer Ausfall; P1 = verbindliche Anforderung / wesentliche Interaktionslücke; P2 = materielle visuelle Qualität; P3 = kleinere Verfeinerung. Evidenzarten: STATIC = Quellstand nachgewiesen; BASELINE VISUAL = tatsächliches früheres Bild; CURRENT VISUAL = aktuelles Bild (in diesem Bericht noch nicht vorhanden). P1-Laufzeitfolgen nicht automatisch als beobachteter Browserfehler interpretieren.

### QA-P04-01 — P1 / FAIL (STATIC): Anleitung erklärt neuen WASD-Maus-Vertrag nicht
Owner: **UX-P04 / qa/v44-onboarding**; bereits zugewiesenes Paket, keine zusätzliche parallele Aufgabe.
Reproduktion am exakten SHA: [guide-v44.html](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/guide-v44.html) Kapitel 01 und 02 lesen. Kapitel 01: "Rechte Maustaste halten und ziehen", "M Freie Maussteuerung · Esc beenden"; Kapitel 02 nennt WASD und Shift, aber weder automatisches Mouse-Look beim Halten noch Freigabe nach der letzten Bewegungstaste. Die Diagramme zeigen M/Rechtsklick und WASD getrennt. Dagegen [walk.mjs L251–261](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/walk.mjs#L251-L261): movementHeld → mouseLook.beginAuto(), letzte Bewegungstaste → endAuto(), Escape stoppt. [browser-smoke.mjs L58–67](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/browser-smoke.mjs#L58-L67) spezifiziert auch Pointer-Lock-Fallback.
Erwartet: Lehrtext und Demo erklären kombinierte WASD+Maus-Bedienung, Cursor-Rückkehr, Shift, optionales M, Escape, stationäres Rechtsziehen; Fallback nicht als unbegrenzte Maussteuerung versprechen. Touch unverändert. Akzeptanz: tatsächliche Guide-Captures (320–430 px, kurz/quer, Desktop), 12-Viewport-Fixture, Kapitel/Fokus/Dismiss/Reduced Motion/Lifecycle. Keine Änderung am Laufzeitvertrag.

### QA-P04-02 — P1 / FAIL (STATIC contract): dynamischer Search-Wall-Zielpunkt nicht an Kompass und Wiederanlauf gekoppelt
Owner: **IN-P04 / Hauptchat**, keine Compass- oder Camera-Scope-Änderung erforderlich.
Reproduktion: Suchwerk wählen (sehr breites und sehr hohes Werk getrennt); tatsächliche Ankunft abwarten; Kompass Search Wall, Distanz und erneut ausgelöste Navigation prüfen. Erwartung: dasselbe sichere, werkgrössenabhängige Ziel für Ankunft, Wegdistanz und Wiederanlauf. Statischer Nachweis:
- [walk.mjs L197–208](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/walk.mjs#L197-L208) berechnet artworkView(p, slot, art.size, camera.fov, camera.aspect), navigiert mit best.point/best.route.
- [walk.mjs L223–234](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/walk.mjs#L223-L234) visitWall benutzt exhibitionView(kind,...) und compass.update erhält pitch, viewPosition, lookActive, aber kein target.
- [view-v44.mjs L102–104](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/view-v44.mjs#L102-L104) Search-Preset verwendet center(SEARCH_ROOM) und maxW/maxH statt tatsächlicher Kunstgrösse.
- [simulation-compass.mjs L201–242](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/simulation-compass.mjs#L201-L242) optionales target-Override ist vorhanden, wird vom Verbraucher nicht geliefert.
Damit fehlen die gemeinsamen dynamischen Zielkoordinaten als Datenvertrag; eine numerische Distanzabweichung/Fehlankunft ist in dieser Runde noch nicht im Browser reproduziert. Baseline-Bild VISUAL_V44_SEARCH_WALL zeigt für **ein** Werk korrekt "Hier"; das widerlegt die grössenabhängige Vertragslücke nicht. Akzeptanz: mehrere Werkformate, tatsächliche Position vs. Kompassziel, Distanz nahe null bei Ankunft, kein leerer Wall/Popup, erneuter Anlauf und Resize sicher, statischer Fallback ohne Suchwerk. Private Search Wall respektieren.

### QA-P04-03 — P2 / BASELINE VISUAL + STATIC: sitzende Betrachtung vs. HUD und Festbrennweite
Owner: **IN-P04 / Hauptchat** (Kamera-Paket liefert API; nicht beim Kamera-Spezialisten erneut öffnen).
Baseline-Bild VISUAL_V44_SEATED: Gemälde vollständig im Bildschirm, aber Kompass-Readout oben auf Bildfläche; Aufstehen und Pille über unterem Bildbereich. Der f5cea31-Quellstand importiert seatView, nicht seatedComposition/seatedLensFov; sit(b) ruft seatView ohne Werkgrösse und Opt-in auf, resize setzt standing cameraFov, updateCamera blendet Augenhöhe/Position, nicht FOV ([walk.mjs L215–234](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/walk.mjs#L215-L234), [L269](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/walk.mjs#L269); [view-v44.mjs L216–220](https://github.com/bentthomma/eckhard-besuden-portfolio/blob/f5cea31f07673479625b2209882e8e9adee5e3e4/walk-v2/view-v44.mjs#L216-L220)). Das Fehlen des Opt-ins ist bewiesen, eine aktuelle HUD-Überdeckung noch nicht. Der neue feste-Linse-Fallback kann bereits eine Verbesserung bewirken.
Repro: Menü → zentrale Bank → Ankunft, 1100×760, dann 320×568, 360×800, 412×824 mit breitem/hohem Random-Werk; aktuelle Bildschirmkoordinaten Bildfläche vs. sichtbare HUD-Rechtecke messen, sitzen/aufstehen/Resize/manuelle Maus prüfen.
Akzeptanz: realer Sitzanker/1.12-m-Auge erhalten; möglichst vollständiges Werk ohne Controls über Motiv; keine optische Verzerrung oder autonome Neuausrichtung während manueller Eingabe. Unmögliche Extremformate ehrlich als physikalische Grenze dokumentieren; vorgeschlagene 96°-Obergrenze ist kein freigegebener Laufzeitwert. Gaze/FOV gemeinsam prüfen.

### QA-P04-04 — P2 / BASELINE VISUAL: Wasser und Vegetation wirken synthetisch
Owner: **AR-P04 / qa/v44-architecture**, bereits zugewiesen.
Beleg: VISUAL_ARCHITECTURE_WATER zeigt die gesamte Installation, aber isolierte helle Striche statt erkennbar zusammenhängendem fallendem Wasser; flaches dunkles Becken, Übergang zum Auftreffen schwach. VISUAL_ARCHITECTURE_RANDOM zeigt schmale, lückenhafte Kronen und wenig organische Volumenvariation. VISUAL_BAKED zeigt Bank, Wasser und Werk in kohärenter Komposition. Das sind visuelle Qualitätsurteile, kein Nachweis fehlerhafter Physik. atrium.mjs ist seit Baseline nicht geändert; Lichtintegration ist geändert, daher aktuelle Erscheinung nicht als beobachtet behauptet. Repro: gleiche Eingangspose, Random- und Waterfall-Preset, mehrere zeitlich versetzte Bilder/kurzer Clip. Akzeptanz: zusammenhängender abwärts gerichteter Fluss, klarer aber zurückhaltender Aufprall, plausible Beckenreflexion, reichere Kronen innerhalb bisheriger Kollisionshülle, keine zusätzlichen Artefakte oder Budgetüberschreitung. Kein künstlicher Ersatz für Originalkunst.

### QA-P04-05 — P2 / BASELINE VISUAL: Deckenfugen und räumliche Lichtwirkung
Owner: **LI-P04 / qa/v44-lighting** für Material/Licht; IN-P04 falls Geometrie-/Consumer-Ursache; noch kein neuer Worker-Auftrag ohne aktuelle Reproduktion.
Beleg: VISUAL_BAKED und VISUAL_V44_MOBILE zeigen helle gestrichelte/gezackte Linien entlang der Skylight-Einfassung und dünne helle Fugen bis zur Wand. VISUAL_V44_ROOM_2 / ROOM_3 zeigen eher uniforme Raumflächen und breite leere Flächen, Werke bleiben lesbar. JPEG-Kompression/Antialiasing können feine Linien verstärken. Die aktuellen museum-materials/museum-light Änderungen sind noch nicht visuell bewertet; keine aktuelle Regression behauptet.
Repro: identical pose baked/legacy, 1100×760 und 412×824, zusätzlich volle PNGs für Deckenrand, Wand/Boden und Feature-Slabs. Beleuchtung vs. Geometrie-/UV-/Rasterursache isolieren. Akzeptanz: keine störenden Lichtlecks/Streifen, ruhige Tiefe und Kontaktverschattung, neutrale Kunstwiedergabe; exakt zwei native Feature-Attachments baked und null legacy.

### QA-P04-06 — P2 / BASELINE VISUAL: Wortmarke und Kompass
Owner: **ID-P04 / qa/v44-identity** (bereits zugewiesen); CO-P04 nur bei neuer spezifischer Regression.
Beleg: VISUAL_GENESIS_SEED zeigt individuell gezeichnete, grosse weisse Wortmarke auf fast Schwarz; header in VISUAL_BAKED und VISUAL_V44_MOBILE unboxed. Die feinen Verbindungen im kleinen Desktop-Header sind schwierig zu beurteilen; Wortmarke im Mobile auf hell/kontrastreich. Kein Künstler-Approval, keine verifizierte Besuden Text 03. Baseline-Kompass visuell breit, transparente Schiene; Random-Blickpunkt am Sitz und Mobile als alter Richtungs-/HUD-Konflikt. Aktuelle Compass-Version ergänzt Route/Werkrichtung und Hysterese; kein aktueller Fehler behauptet.
Akzeptanz: tatsächliche Genesis/kleine Header-Captures auf hell/dunkel, 320–430 px/1100 px; P04-Kompass auf Ankunft, manuelle 360°-Drehung, Kontrast über Art, Zielwechsel, Tastatur/Touch/Forced Colors prüfen. Keine Neugestaltung auf Verdacht.

## 3. Mandatory gates (exakter f5cea31)
| Gate | Status | Begründung / noch fehlender Nachweis |
|---|---|---|
| 1 Identity | NOT VERIFIED | Provisorische Herkunft in Plan dokumentiert (keine falsche Font-Behauptung); exakte kombinierte Capture fehlt. |
| 2 Genesis/Signal/Stimme | NOT VERIFIED | Baseline: Black .911 → .001, echter Render-Capture, gleicher Pose, Audio decoded/mute/reload/explicit skip PASS. Aktueller Browserjob läuft; Audioqualität hörend, tab pause und reale Geräte nicht eigenständig bestätigt. |
| 3 Compass | NOT VERIFIED | Aktuelle Ziel-/Werkrichtungsdarstellung, Kontrast, Rotation und UI-Grenzen benötigen aktuelle Bilder. STATIC FAIL für dynamischen Search-Consumer unter Gate 6. |
| 4 Lighting | NOT VERIFIED | Neue native Material-/Lichtänderungen; Bildnachweis an allen Posen und aktueller Shader-Lauf fehlen. |
| 5 Architecture | NOT VERIFIED | Baseline-Bildkritik und vollständige Wasseransicht vorhanden; aktueller Lichtverbund und P04-Architektur noch nicht abgenommen. |
| 6 Interaction / camera / collision | FAIL (Teilkriterien STATIC) | QA-P04-01 und -02; aktueller Browser- und Geometrie-Teststatus nicht komplett. Seating-Overlay in Baseline, aktuell nachprüfen. Kein bestätigtes Durch-Wand-Laufen. |
| 7 Performance / resources | NOT VERIFIED | Baseline streaming PASS, geschätzte Texturbytes unter Budget; keine aktuelle quantitative Framezeit/Heap/GPU-/Leckmessung, keine echte Mobilhardware. |
| 8 Release | NOT VERIFIED / NO-GO | Validate and build PASS; exakte CI Browser und aktueller visueller Gesamtvergleich noch offen. Produktionsalias nicht unabhängig geprüft; Queue nennt V4.2. Keine Promotion. |

## 4. Tatsächlich gelesene Baseline-CI-Befunde (nicht f5cea31)
121 Tests, 121 pass, 0 fail. Vollständiger Chromium-Abschluss. Rechtsdrag ohne Bewegung, WASD/capture/release, erzwungener relativer Fallback und Escape, Shift, Texteingabe ohne Bewegung, sichere Route, sechs Ziele auswählbar, parallele Walk/Look, Doppelklick, Archive/Art Freeze, Trackpad, Touch-Drag ohne Walking, Multitouch unterdrückt Navigation, kompakte Shell, Philosophie-Wall-Ankunft, Hilfe, cold atlas + 5 rapid turns, predictive detail, Random ready-swap/pause, echter Sitz/Stand, private Search Wall ohne Popup, collection cycles und keine uncaught Browser/WebGL-Fehler.
- 3668 diffuse light patches; keine Aussage über kalibrierte Beleuchtung.
- Mobile Eingang: 7,240,796 / 25,165,824 geschätzte Artwork-Bytes (24 MiB Budget). Desktop predictive detail 9,602,056 / 41,943,040; Raum 2 12,602,524 / 41,943,040 und Raum 3 14,447,772 / 41,943,040. 40 MiB Desktopbudget. Diese Werte sind Artwork-Streaming-Schätzungen, **kein** Gesamtprozess-, GPU-VRAM- oder JS-Heap-Verbrauch, keine FPS-Zahl.
- Mobile zentrale Kunst vollständig, keine Wordmark/Compass-Kollision im einen getesteten Format; New Creations drei Bilder vollständig; Rear Room 2 und 3 vollständig komponierte Dreiergruppen; einzelne Search Wall gross und vollständig. Baseline-Bildbelege unten.
- Aktuelle Browser-Suite testet nur eine emulierte Portrait-Mobile-Grösse (412×824) im integrierten Hauptlauf. Isolierte responsive Fixtures sind hilfreich, aber keine vollständige Gallery-Interaktionsabnahme auf 320/360/390/430 px bzw. landscape. Auswahl aller sechs Ziele ist nicht dasselbe wie tatsächliche Ankunft an allen sechs Zielen. Für vollständiges QA-Gate mit bestehendem Harness zusätzlich tatsächliche Ankunft, Kollision bei Ecken/Wasser/Bank und Input-Wechsel an den sechs Zielorten prüfen; keine Änderung der Tests durch QA.

## 5. Bildnachweisregister (tatsächlich betrachtet)
Alle folgenden Marker sind Base64-JPEGs im Log des erfolgreichen [Baseline-Jobs 146285297335](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47713791864/job/146285297335). Die angegebenen PNG-Dateinamen sind die Ausgaben des Harness; die dekodierten Logbilder, nicht ein f5cea31-Screenshot, wurden visuell geprüft. Kein separater Bild-Commit notwendig.
| Ansicht / Marker | Baseline-Beobachtung |
|---|---|
| VISUAL_BAKED | Eingang, Hauptwerk/Wasser/Bank; gutes Gesamtlayout, Wasserstriche, Deckenrand auffällig. |
| VISUAL_ARCHITECTURE_NEW (v310-new.png) | Drei Werke komplett, Wandfläche ruhig, viel negative Fläche. |
| VISUAL_ARCHITECTURE_RANDOM (v310-random.png) | Zentrales Werk komplett; Kronen dünn. |
| VISUAL_ARCHITECTURE_WATER (v41-waterfall.png) | Ganze Installation; gebrochene Lichtstriche, flaches Becken. |
| VISUAL_V44_ROOM_2 (v44-room_2.png) | Drei Werke ausgewogen, gleichmässige Wand. |
| VISUAL_V44_ROOM_3 (v44-room_3.png) | Drei Werke vollständig; viel leere Wand. |
| VISUAL_GENESIS_SEED / RESOLVE / FINAL (v39-genesis-*.png) | Dunkler Start, tatsächlicher pixeliger Auflösungszustand, echte Galerie danach. |
| VISUAL_V44_MOBILE (v44-mobile.png) | Vollständiges zentrales Bild; Deckenfugen; Bank im Vordergrund, HUD ausserhalb zentralem Bild. |
| VISUAL_V44_SEATED (v44-seated.png) | Kunst/HUD überlagern sich; keine abgeschnittenen Bildkanten bei diesem Werk. |
| VISUAL_V44_SEARCH_WALL (v44-search_wall.png) | Werk vollständig, Status Hier; obere Wandbeschriftung nahe Bildschirmkante. |

## 6. Nächster Abnahmeschritt
Keine erfundene Zusatzaufgabe und kein Warten als Ausführung. Hauptchat kann QA-P04-01 und -02 sofort auswerten; QA-P04-03 als Integrationsaufgabe mit bereits vorhandenem API-Handoff, 04/06 in bestehende Pakete, 05 erst bei bestätigter aktueller Sichtbarkeit. Bei nächstem Weiter die Live-Queue und Integration HEAD neu lesen; zunächst den noch offenen exakten CI-/Bildnachweis dieses SHA prüfen, falls noch relevant. Nur nach Erfolg alle Gates des neuen Kandidaten beurteilen; ältere Befunde nicht ungeprüft übernehmen. Gesamtfreigabe bleibt beim Integrator.
