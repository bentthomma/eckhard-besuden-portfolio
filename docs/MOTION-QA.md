# V4 Motion-Lab — Prüfprotokoll (06.12.2026)

## Vercel-Build des Commits 81edc638
44/44 Node-Prüfungen, 758/758 Originalwerke, keine fehlenden oder ungültigen Bilddateien. 0 freigegebene AI-Derivate. Deployment READY: https://eckhard-besuden-548pc1fiu-benedikt-thomma.vercel.app/?motion=canvas

## Isolierte Chromium-Fixture, 7/7
- 320×568, 390×844, 844×390 und 1440×900: alle vier Bildschirmecken am Start dunkel (RGB max <30), nach 950 ms vollständig helle Leinwand (RGB min >230).
- WAAPI-Opacity beim Reparenting von 0.459 auf 0.541 weitergelaufen; kein Reset.
- Pointer-Input: schwarze Maske entfernt, Wortmarke und Dock sofort sichtbar.
- Reduced Motion: sofort Endzustand.

Reproduktion: python tests/browser/motion-fixture.py. Chromium und Playwright/Pillow müssen lokal vorhanden sein. Die Fixture ist eine bewusst reduzierte Reproduktion von SVG-Maske, Opacity-Zeitsteuerung und Reveal-Regeln mit synthetischen Elementen, **kein End-to-End-Test der produktiven Module**, keine Prüfung des ausgewählten Logo-Rasters, keine Geräteperformance-Messung. Chromium-Datei-Navigation war in der Testumgebung gesperrt; eigener HTML-Testinhalt wurde direkt via Playwright set_content geladen. GitHub und Vercel sind aus der lokalen Laufzeit nicht erreichbar. Kein Screenshot einer realen Website wird behauptet.

## Reale Startgeometrie im Build
Der Build prüft zusätzlich alle acht tatsächlichen Nachbarwerke der Startkomposition anhand der gelesenen JPEG-Abmessungen auf sechs Viewports. /lab/opening-geometry.json enthält pro Format die sichtbaren Breiten/Höhen und die Grösse der virtuellen Ladefenster. Es handelt sich um berechnete Geometrie, nicht um eine optische Abnahme oder Messung des Netzverkehrs.

## Noch offen
Optische Endabnahme der organischen Masken, des ausgewählten Schriftzugs, Fronttypografie und tatsächliche Geräte-/Netzwerkperformance. Kein Wechsel der Production-Domain. Keine AI-Hochskalierung durchgeführt.
