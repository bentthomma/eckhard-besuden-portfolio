# V4 — Infinite Exhibition Space
Stand 06.12.2026. Vollständiger Rückfallstand: archive/v3.3. Die folgenden Werte sind Entwurfs- und Testhypothesen, keine gemessenen Optima.

## Gestaltung
- Zentraler Einstieg: typografische Wortmarke Eckhard Besuden, Malerei, kurze Herkunft/Beschreibung; kein CTA. Originalgemälde an den Rändern, responsive Geometrie für jede tatsächliche Bildschirmgrösse.
- Informationsinseln (Philosophie, Ausstellung, Partner/Instagram, Kontakt) gehören in dieselbe virtuelle Welt. Regelmässig zwischen Werken, nicht als fixe Overlays. Keine erfundenen Termine oder Partner.
- Navigationspille unten mittig, deckende warmweisse UI-Fläche, einheitliche Outline-Icons. Einmalige Entfaltung von unten. Kein Blur auf der UI.
- Werkansicht: maximales Bild, keine grosse Karte, kompakte Info daneben bzw. darunter. Kategorie, Titel, Jahr, Info nur bei tatsächlichen Werkdaten; Pfeile, Zoom, Schliessen. Anfrage und sichtbarer Teilen-Button entfallen; Werklinks bleiben.
- Alte FLIP-Idee (archive/v3.3/js/detail.js): Bild wächst aus der tatsächlichen Quellposition, jetzt 480/360 ms statt bis zu 900 ms, transformbasierter Transport. Zoom 1–4×, bei Schliessen aus gezoomtem Zustand Fade statt verzerrtem Flug.
- Intro Identität 420 ms, Randbilder ca. 620 ms, kurzer radialer Stagger, Pille 420 ms; sofort unterbrechbar. Rand: stationäre Maske, nur beim Bewegen optional sehr lokaler Blur auf leistungsfähigen Geräten.
- Lazy Loading: nur sichtbare Elemente und kleiner priorisierter Vorladebereich; limitierte Parallelität, Knoten ausserhalb entfernen; Browsercache, Original-Fallback bis Derivate freigegeben. Kein dauerhaft aktiver Renderloop.

## Handbuchregeln
UI-Design-Handbuch V2.0 (03.12.2026, Nachtrag 04.12.2026), S. 2–4: direkte Aktionen, native Transform/Opacity, reduzierte Bewegung, kein Idle-Rendering; S. 5–7: Stagger ohne Wartepflicht, unterbrechbare Bewegung, reproduzierbare Abnahme; Nachtrag S. 27: konsistente Outline-Icons. Keine automatische Übernahme des Canvas-Renderers der Pille auf die Galerie; DOM/WAAPI eignet sich hier für semantische Bilder, Text und Fokus. Privates PDF wird nicht in dieses öffentliche Repo kopiert.

## Abnahme
Originalproportionen, Startkomposition 320/390/768/1440/2560 und Querformat, Tap/Drag-Trennung, Zurück/Zoom/Rotation, Sprachwechsel, sichtbare Knoten und Ladebudget, Reduced Motion, p95 Framezeit und 10 s Idle. Mathematische Tests sind keine physische Geräteabnahme. V4 erst auf Preview, bisherige Production bleibt erhalten, bis der Build geprüft ist.

## Implementierungsstand
V4-Preview auf eigenem Entwicklungszweig. Erster erfolgreicher integrierter Build: 31/31 Rechentests; 758/758 Originalwerke, 0 ungültige Dateien. Die zentrale Wortmarke ist im initialen HTML vorhanden und wird beim Aufbau der virtuellen Welt übernommen. Randunschärfe ist optional; schwächere Geräte verwenden nur die Maske. Sichtbare Werke werden vor dem Vorladebereich priorisiert. Weltkoordinaten werden periodisch verschoben, ohne die sichtbaren Bildknoten neu zu erzeugen. [Bildpipeline](IMAGE-PIPELINE.md) ist vorbereitet; keine AI-Kandidaten oder freigegebenen Derivate vorhanden. Browser- und Hardwareabnahme ausstehend.
