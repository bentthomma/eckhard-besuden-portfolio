# Paket 09 — Einführung / responsive Bedienerfahrung

Status: [~] Bestehender Guide ist in die reale V1-Galerie integriert und der Intro-/Sprach-/Guide-Zeitpunkt konsolidiert; Browser-/Accessibility-Abnahme bleibt beim separaten QA-Agenten.
Arbeitsbranch: `qa/v1-studio-entry-recovery`

## Implementiert
- [x] Guide verwendet neun echte Werke aus dem geladenen öffentlichen Katalog, keine externe Videopflicht.
- [x] Desktop zeigt Mausaktionen, Touch zeigt Wischen/Pinch/Tap; die unpassende Eingabevariante wird ausgeblendet.
- [x] Drei kurze Gestenhinweise und eine echte Bilddemo; Desktop-Demo im Split-Layout, mobile Demo vor den Gesten.
- [x] 8-Sekunden-Bewegungs-/Zoomschleife mit explizitem Pause/Play.
- [x] Guide bleibt einmalig pro lokaler Guide-Version, manuell über Hilfe erneut erreichbar.
- [x] Schliessen per Close, CTA, Escape oder Backdrop; Fokus wird nach dem Schliessen zum Hilfe-Button zurückgeführt.
- [x] Demo wird bei verborgenem Tab angehalten und startet beim Zurückkehren nicht ungefragt weiter.
- [x] Reduced Motion zeigt einen statischen, bedienbaren Zustand ohne Animationsloop.
- [x] Mobile Demo-Reihenfolge, 16:9-Demo, 48px-Close, 44px-Pause und 52px-CTA an den Pixelvertrag angenähert; weiche Vignette entfernt.
- [x] Die automatische Öffnung ist an das natürliche Ende der gemeinsamen Intro-Uhr gebunden: Sprachwahl erscheint ab 17,7s und ist bei 18,48s vollständig; Guide folgt nach 600ms Ruhe.
- [x] Wird das Intro durch Nutzerinteraktion oder Tabwechsel übersprungen, wird die Sprache sofort sichtbar und kein automatisches Guide-Popup nachgeschoben.
- [x] Hilfe kann in allen aktiven räumlichen Zielen geöffnet werden: Werke, Ausstellungen, Über und Instagram; Detail-, Kontakt-, Simulations- und Modal-Kontexte bleiben ausgeschlossen.

## Offen / QA
- [ ] Separater QA-Agent: 320/390/768/1440px, kurze Viewports, DE/EN, Fokusreihenfolge, Escape/Backdrop, Tastatur und Touch prüfen.
- [ ] Separater QA-Agent: Pause/Play, Hintergrundtab, Reduced Motion, einmalig-pro-Version sowie manuelles erneutes Öffnen prüfen.
- [ ] Nach QA-Captures nur belegte Layout-/Focusabweichungen korrigieren.

Keine Browser- oder Testabnahme durch diesen Implementierungsschritt behauptet. Keine Live-Veröffentlichung.
