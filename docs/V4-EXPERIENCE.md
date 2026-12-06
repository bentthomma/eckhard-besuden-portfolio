# V4 — Infinite Exhibition Space
Stand 06.12.2026. Vollständiger Rückfallstand: archive/v3.3. Die folgenden Werte sind Entwurfs- und Testhypothesen, keine gemessenen Optima.

## Gestaltung
- Zentraler Einstieg: individuell gestaltete Wortmarke „Eckhard Besuden“ in zwei Zeilen (ausgewählte dritte Variante der letzten Schriftzug-Runde); kein CTA. Zusätzliche Herkunft/Beschreibung und typografische Hierarchie der übrigen Front bleiben offen. Originalgemälde rund um die Identität, responsive Geometrie für jede tatsächliche Bildschirmgrösse.
- Informationsinseln (Philosophie, Ausstellung, Partner/Instagram, Kontakt) gehören in dieselbe virtuelle Welt. Regelmässig zwischen Werken, nicht als fixe Overlays. Keine erfundenen Termine oder Partner.
- Navigationspille unten mittig, deckende warmweisse UI-Fläche, einheitliche Outline-Icons. Einmalige Entfaltung von unten. Kein Blur auf der UI.
- Werkansicht: maximales Bild, keine grosse Karte, kompakte Info daneben bzw. darunter. Kategorie, Titel, Jahr, Info nur bei tatsächlichen Werkdaten; Pfeile, Zoom, Schliessen. Anfrage und sichtbarer Teilen-Button entfallen; Werklinks bleiben.
- Alte FLIP-Idee (archive/v3.3/js/detail.js): Bild wächst aus der tatsächlichen Quellposition, jetzt 480/360 ms statt bis zu 900 ms, transformbasierter Transport. Zoom 1–4×, bei Schliessen aus gezoomtem Zustand Fade statt verzerrtem Flug.
- Intro: organischer Leinwand-Reveal aus Schwarz, ruhiger Opacity-Reveal der Wortmarke, anschliessend organische Bildmasken und zuletzt die Navigationspille. Neue verbindliche Gestaltungsrichtung und vorläufige Timing-Werte siehe unten; die bisher implementierte 420-ms-Identitätsanimation mit Translate und der einfache 620-ms-Bildeinstieg sind noch Altstand. Rand: stationäre Maske, nur beim Bewegen optional sehr lokaler Blur auf leistungsfähigen Geräten.
- Lazy Loading: nur sichtbare Elemente und kleiner priorisierter Vorladebereich; limitierte Parallelität, Knoten ausserhalb entfernen; Browsercache, Original-Fallback bis Derivate freigegeben. Kein dauerhaft aktiver Renderloop.

## Beschlossene Motion-Richtung — Leinwand und Identität (06.12.2026)

**Gestaltungsprinzip:** Leinwand und Kunstwerke verhalten sich organisch; Typografie und UI präzise und ruhig. Kein separater Loader, kein Ladebalken, kein zweiter Splashscreen, keine künstliche Wartepflicht. Die erste Leinwand bleibt derselbe Hintergrund bis in die interaktive Galerie. Diese Entscheidung betrifft das Intro und die Wortmarke; die übrige Frontend-Gestaltung ist noch nicht freigegeben.

### Ausgewählter Schriftzug

![Ausgewählte Wortmarke – verkleinerter Schwarzweiss-Referenzausschnitt](references/wordmark-selected.png)

Die dritte sichtbar gezeigte Variante der letzten Alternationsrunde wurde ausgewählt: exakt „Eckhard Besuden“, gemischte Gross-/Kleinschreibung, zweizeilige asymmetrische Editorial-Wortmarke, stark kontrastierende Strichstärken, markante Initialen E und B und individuell geformte Buchstaben. Kein generisches Ersetzen durch Georgia, Ortica oder eine beliebige Standardschrift. Die Abbildung ist ein verkleinerter, binarisierter Ausschnitt aus dem ausgewählten generierten Entwurf (Originaldatei `eckhard_besuden_auf_leinen.png`, 1086 × 1448, SHA-256 `425987c03dd42b1d7b00afe3e6d71494f7f2429c45b9236db6b7c2efff3e95d1`). Sie dokumentiert die Auswahl, nicht die endgültige Linienqualität oder Leinwandtextur; keine finale Logo-Datei. Später die Form sorgfältig als SVG ausarbeiten, optisch prüfen und freigeben lassen; semantischer zugänglicher Name im HTML bleibt erhalten.

### Zeitlicher Ablauf (Gestaltungsrichtwerte, nicht gemessene Optima)

| Phase | Zeitfenster | Bewegung |
|---|---|---|
| Ausgangspunkt | 0 ms | Vollständig dunkelschwarze Fläche. |
| Leinwand | 0–950 ms | Ein kleiner matter weisser Tropfen entsteht zentral und breitet sich organisch zu einer bildschirmfüllenden, fein strukturierten warmweissen Leinwand aus. |
| Name | 800–1500 ms | Sobald die gesamte Wortmarkenfläche von der Leinwand bedeckt ist, erscheint die Wortmarke an ihrer endgültigen Position durch Opacity 0 → 1 (Zieldauer 700 ms, weiches Ease-in-out). |
| Ruhe | 1500–1700 ms | Vollständiger ruhender Name, ohne zusätzliche Bewegung. |
| Gemälde | 1700–2450 ms | Originalbilder entfalten sich rundherum über organische Tropfenmasken, leicht zeitversetzt, ohne Verformung der Werke. |
| Navigationspille | 2200–2600 ms | Ruhige einmalige Einblendung/Entfaltung von unten, mit eigenem deckendem Hintergrund. |

Zeiten sind ein zusammenhängendes Richtprofil für bereits verfügbare Assets, keine erzwungene Blockade. Name darf nie vor seiner Leinwandfläche sichtbar sein. Kein Translate, Scale, Blur, Split-Text, Trackingwechsel, Schreibmaschinen- oder Morphing-Effekt am Schriftzug. Textur liegt in finaler Grösse hinter der Maske: keine mitwachsende grobe Textur, kein Glanz oder Flüssigkeitssimulation. Gemälde behalten Originalproportion und endgültige Position; individuelle Masken statt Zoom oder Verziehen. Keine zusätzliche Fullscreen-Überblendung beim Übergang in die Bilderwand.

### Umsetzung erst nach Frontend-Abstimmung

- Bestehendes initiales Identitäts-HTML und dieselbe virtuelle Welt verwenden; identische Wortmarkengeometrie vor und nach Übergabe, keine doppelte Identität, kein Flash/Re-Reveal bei Tabwechsel, Detailansicht, Filter oder Navigation. Eingabe während des Intros führt in einen sofort bedienbaren stabilen Endzustand.
- Statische Textur, kurze skalierende/organische Maske (SVG/CSS nach gemessenem Fit), Opacity und begrenzter Stagger. Keine zusätzliche Animationsengine, kein Dauerrenderloop, keine aufwendige Flüssigkeitssimulation. Finale konkrete Maskenform, Textur und Abmessungen anhand visueller Tests entscheiden.
- Initialen Inhalt früh verfügbar machen. Nur erste sichtbare Werke priorisieren; langsame/fehlende Bilder dürfen den Schriftzug oder die Navigation nicht blockieren. Nachgeladene Werke ohne erneutes Intro; bei Fehlern eindeutige zugängliche Fallbacks. Reduced Motion: direkt stabiler heller Endzustand ohne organischen Reveal; No-JS zugänglicher Inhalt.
- UI-Schriftfamilie, Überschriften/Fliesstext/Metadaten, genaue Front-Komposition, Dock-Details und responsive Varianten werden separat besprochen. Bestehende Collletttivo-Schriften sind Implementierungsstand, keine erneute gestalterische Freigabe.
- Spätere Prüfung: ausgewählter Schriftzug exakt und lesbar, Schwarz→Leinwand→Name→Werke kontinuierlich, Unterbrechung und langsames Netz, kein Layoutsprung oder Re-Reveal, Reduced Motion, mobile/desktop, Ladebudget und Framezeiten. Keine tatsächliche Laufzeitabnahme oder Implementierung in diesem Dokumentationscommit.

## Handbuchregeln
UI-Design-Handbuch V2.0 (03.12.2026, Nachtrag 04.12.2026), S. 2–4: direkte Aktionen, native Transform/Opacity, reduzierte Bewegung, kein Idle-Rendering; S. 5–7: Stagger ohne Wartepflicht, unterbrechbare Bewegung, reproduzierbare Abnahme; Nachtrag S. 27: konsistente Outline-Icons. Keine automatische Übernahme des Canvas-Renderers der Pille auf die Galerie; DOM/WAAPI eignet sich hier für semantische Bilder, Text und Fokus. Privates PDF wird nicht in dieses öffentliche Repo kopiert.

## Abnahme
Originalproportionen, Startkomposition 320/390/768/1440/2560 und Querformat, Tap/Drag-Trennung, Zurück/Zoom/Rotation, Sprachwechsel, sichtbare Knoten und Ladebudget, Reduced Motion, p95 Framezeit und 10 s Idle. Mathematische Tests sind keine physische Geräteabnahme. V4 erst auf Preview, bisherige Production bleibt erhalten, bis der Build geprüft ist.

## Implementierungsstand
V4-Preview auf eigenem Entwicklungszweig. Erster erfolgreicher integrierter Build: 31/31 Rechentests; 758/758 Originalwerke, 0 ungültige Dateien. Die zentrale Wortmarke ist im initialen HTML vorhanden und wird beim Aufbau der virtuellen Welt übernommen. Randunschärfe ist optional; schwächere Geräte verwenden nur die Maske. Sichtbare Werke werden vor dem Vorladebereich priorisiert. Weltkoordinaten werden periodisch verschoben, ohne die sichtbaren Bildknoten neu zu erzeugen. [Bildpipeline](IMAGE-PIPELINE.md) ist vorbereitet; keine AI-Kandidaten oder freigegebenen Derivate vorhanden. Browser- und Hardwareabnahme ausstehend. Der oben beschlossene neue Leinwand-/Wortmarken-Reveal ist noch nicht implementiert; die bisherigen Intro-CSS-/JS-Regeln bleiben bis zur gemeinsamen Frontend-Freigabe unverändert.

## Separates Motion-Lab – erster Umsetzungsentwurf

Opt-in `/?motion=canvas` (Link im Komponenten-Lab). Regulärer V4-Einstieg und übrige Front unverändert. Der gespeicherte 440×223-Referenzausschnitt ist bewusst nur ein Entwurfsplatzhalter, keine finale SVG-Wortmarke. Schwarze SVG-Maske mit festem organischen Pfad, einmalige Transform-Animation 950 ms, statische feine Leinwandtextur als Muster. Wortmarke nur Opacity 800–1500 ms. Werke ohne Scale, mit organischer Clip-Maske und radial maximal 180 ms versetzt; Pille 2200–2600 ms. Gemeinsame Zeitbasis; spät geladene Werke überspringen bereits abgelaufene Phasen. Bei Eingabe, Tab-Wechsel, Reduced Motion oder Fehler sofort stabiler Zustand. Die Maskenform und Textur sind Entwurfsentscheidungen und müssen visuell überprüft werden. Weitere Fronttypografie und Informationsumfang nicht als freigegeben behandeln. Kein Produktionswechsel.

### Prüfverbesserungen
Der erste Motion-Lab-Deploymentversuch scheiterte vor dem Build an Vercels 256-Zeichen-Limit für buildCommand. `verify.mjs` bündelt Syntax- und Rechentests. Die Wortmarke nutzt einen an `document.timeline` gebundenen Opacity-Verlauf beim Umhängen des Identitätsknotens, nicht einen neu startenden CSS-Delay. Sieben zusätzliche Queue-/Variantentests decken Priorität, logisches Parallelitätslimit, Abbruch, Pausieren, Fehler, Duplikate und Original-Fallback ab. Die Mock-Queue beweist keine physische Netzwerk-Abbruchgarantie oder echte Geräteperformance.

## Browser- und Geometrieprotokoll
[Prüfprotokoll](MOTION-QA.md) enthält die 7 lokalen Chromium-Fixture-Prüfungen, die 44 Node-Prüfungen und die Grenzen. Der Build prüft zusätzlich die tatsächlichen acht Einstiegsgemälde auf sechs Viewports und veröffentlicht die Rechendaten im Lab.

## Dichtekorrektur der Bilderwand
Nutzerwunsch: Gemälde etwas näher zusammen. Der Artwork-Zellenrand sinkt von 2,8 auf 1,7 % der kürzeren Viewportkante (Clamp 7–22 → 4–13 px; Abstand bei gleich ausfüllenden Nachbarzellen 8–26 statt 14–44 px). Die Informationsinseln und der Identitätsbereich behalten den bisherigen Innenabstand. Keine Streckung, kein Beschnitt, keine Änderung am Ladefenster oder an der Kamera. Prüfung der Originalproportionen, Zellgrenzen und sechs Startformate bleibt aktiv. Bei stark unterschiedlichen Seitenverhältnissen bleibt unvermeidbarer Freiraum.

## V1 — kompakte Hängung und visuelle Präsenz

Die Bezeichnung V1 ist der Produkt-/Entwicklungsstrang; `gallery-v4` bleibt sein interner Ordner. V2, Admin und Production bleiben unverändert. Das starre Zellraster wird in der unfiltrierten Galerie durch periodische, vollständig gefüllte Reihen mit variablen Werkbreiten/-höhen ersetzt. Gemeinsame horizontale und vertikale Fuge 5–11 CSS-px; jede Bildproportion bleibt exakt. Geometrie und Anker nur bei Katalog/Viewport-Wechsel vorberechnen; binäre Zeilenabfrage, begrenztes virtuelles Ladefenster und periodische Koordinaten ohne neue DOM-Knoten an der Naht. Informationsinseln bleiben im Raum. Eine statische, dezente Schattenkante betont die Gemälde, kein Farbfilter oder Hover-Zoom. Kameradämpfung direkter (22/76 ms Zeitkonstante), begrenzter Nachlauf und Mausradimpuls. `?identity=off` ist eine reversible Vergleichsansicht ohne den provisorischen zentralen Schriftblock; die Referenz-Wortmarke bleibt unverändert erhalten. Keine Originaldateien löschen. Die sichtbare Flächenbelegung wird im Build anhand tatsächlicher JPEG-Masse berechnet, nicht als wahrgenommene Designqualität ausgegeben.

### V1 – feste Domain und zusammenhängende Motion
V1 wird ab jetzt ausschliesslich unter https://eckhard-besuden-v1.vercel.app geführt; Domain ist dauerhaft an `v4-exhibition-space` gebunden. Jeder erfolgreiche Git-Deployment aktualisiert diese Adresse. Master, V2 und Admin bleiben unverändert. Das Handbuch S. 2–6 fordert sofort aktive Aktionen, 48-px-Ziele, 150-ms-Druckfeedback, stabilen Selektor, 150–200 ms Enter, 120–170 ms Exit, unterbrechbare Bewegung und statische Geometrie ausserhalb des Frame-Loops. Umsetzung: feststehende 204×66-Pille, genau ein gleitender Selektor (260 ms), überlagerte Menu-/Filter-Panels (200/160 ms) mit sofortiger logischer Auswahl und inert im Ausklang; gemeinsames Outline-Icon- und Druckfeedback mit Werkansicht. Randmaske 9–24 px, Blur beim Scrollen 1 px; keine UI ausblenden. Reale Hängungsprüfung akzeptiert eine maximale Randlücke von einer regulären Fuge, nicht einen künstlich erzwungenen Bildbeschnitt. Normale Reihen haben ein Werk statt Informationsmodul im horizontalen Zentrum. Erste Build-Prüfung hatte 56/56 Tests, scheiterte aber am zu strikten Randkontakt auf 390×844. Die Korrektur wird erneut mit realen JPEG-Abmessungen geprüft. Visuelle Abnahme und Messung auf realen Geräten bleiben erforderlich.

## V1 – bewusst ruhiger Einstieg (Nutzerkorrektur)
Der vorherige 950-ms-Schwarz/Leinwand-Übergang wurde als hektisch abgelehnt. Neue verbindliche Vorschau-Hypothese: 0–2800 ms organischer Leinwand-Reveal; 2800–3900 ms reine Opacity der Identität; 3900–4200 ms Ruhe; 4200–5400 ms Gemäldemasken einschliesslich maximal 200 ms radialer Staffelung; 5200–5800 ms Pille. Keine zusätzlichen Schleifen, kein künstliches Warte-Gating, sofortiger Endzustand bei Eingabe oder Reduced Motion. Zeitwerte kommen aus einer zentralen JS-Konfiguration; CSS erhält dieselben Werte als Custom Properties. Der neue Einstieg ist beim direkten Aufruf von V1 aktiv; Werk-Deep-Links und einzelne Lab-Ansichten werden nicht durch den Introablauf aufgehalten. Der bisherige 440×223-Raster-Schriftzug ist ausschliesslich über `?motion=canvas&wordmark=reference` als Archivvergleich verfügbar. Bis zur Wiederbeschaffung der bereits entwickelten Besuden-Display-02-/Textschnitt-Quelldateien bleibt der Name eine explizit vorläufige Textsetzung. Keine neue Font-Family als fertig ausgeben, vorhandene Schriftstudie nicht überschreiben. Visuelle Abnahme der tatsächlichen Experience bleibt offen. V1-Domain bleibt unverändert; V2 und Production nicht verändert.

## V1 – Titel als gemeinsamer Reveal-Ursprung

Nutzerkorrektur: Die Bilder entstehen vom Titel „Eckhard Besuden“ nach aussen, nicht jeweils aus ihrer eigenen Mitte. In der ruhigen bestehenden Zeitsequenz bleibt die Leinwand 0–2800 ms, Identität 2800–3900 ms, Ruhe bis 4200 ms. Von 4200–5400 ms wächst **eine** organische Kontur um den Weltursprung (Mitte der Identität). Alle sichtbaren Bildkacheln verwenden denselben Verlauf in lokalen Koordinaten und dieselbe document.timeline. Die dem Titel zugewandten Bildränder erscheinen zuerst. Kein zusätzlicher individueller Stagger, keine Skalierung, kein Verschieben, keine geänderten Bildproportionen. Die ganze Kachel wird maskiert, damit nicht vorher ein Rechteckschatten sichtbar ist. Kreis-Fallback bei fehlender path-Unterstützung; bei Unterbrechung, Fehler oder Reduced Motion direkt Endzustand. Vorladebereich wird nicht animiert; spät geladene Werke übernehmen den aktuellen Stand. Drei isolierte Geometrietests der Hilfsfunktion lokal ausgeführt; vollständige Browser-/Geräteabnahme bleibt offen. Die vorherigen Zeitparameter und die vorläufige Wortmarke bleiben erhalten.
