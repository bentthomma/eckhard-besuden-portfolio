# Paket 03 — Maus-Drag / Kamera / Streaming

Status: [~] Adaptive Zoomsteuerung in den bestehenden V1-Kamera-/Galeriepfad integriert; vollständige Kamera-Performancearbeit und QA-Abnahme offen.
Arbeitsbranch: `qa/v1-studio-entry-recovery`
Snapshot: wird vom Integrator auf den aktuellen Branch-Head gepinnt.

## Implementiert
- [x] Zoomsteuerung bleibt oben links im selben Kamerakontext sichtbar: Werke, Ausstellungen, Über und Instagram. Detailansicht, Kontakt, Simulation und nicht-kamerabasierte Kontexte blenden sie aus; Zustand bleibt beim Zurückkehren erhalten.
- [x] Eigener Zustandscontroller für `intro-hidden → expanded-intro → expanded-active → collapsing → compact`.
- [x] Nach dem Intro startet kein automatisches Zusammenziehen ohne echte Erkundung.
- [x] Relevante Erkundung wird anhand von mindestens 48 CSS-Pixeln kumulierter Panbewegung oder mindestens 10 % Zoomänderung erkannt.
- [x] Nach erster relevanter Erkundung erfolgt das Kompaktieren nach 12 Sekunden; 2,5 Sekunden Ruhe nach letztem Control-Intent sind zusätzliche Mindestbedingung. Wheel-Modus-Schalter allein starten die Uhr nicht.
- [x] Kontinuierlicher Drag/Pinch, Pointer-Hold auf den Controls, Hover und Tastaturfokus verhindern das Zusammenziehen. Nach Release wird der verbleibende Timer fortgesetzt.
- [x] Kompakte Pille zeigt Lupensymbol und aktuellen Zoomwert; Tap, Tastaturfokus oder 180-ms-Mausannäherung öffnen sie ohne Zoom-Nebenwirkung.
- [x] Reduced Motion schaltet die Übergangsanimation ab; das Compact/Expanded-Verhalten bleibt verfügbar.
- [x] Gehaltener Maus-/Ein-Finger-Drag setzt die Zielkamera im nächsten zentralen RAF direkt um; die zusätzliche 22-ms-Zielglättung während des Haltens ist entfernt. Der optionale Nachlauf bleibt auf das Loslassen begrenzt.
- [x] Stage-Ursprung wird im Resize-Pfad aktualisiert; `localPoint()` liest bei Pinch-/Zoom-Input kein neues `getBoundingClientRect()` mehr.
- [x] Streaming-Render entfernt auslaufende FLIP-Knoten anhand berechneter Welt-/Viewport-Geometrie; keine `getBoundingClientRect()`-Leseoperationen mehr in dieser wiederholten Renderfenster-Prüfung.
- [x] Modal-/Guide-Kontexte und die untere Menü-/Filterpille blockieren den Timer. Öffentliche Live-Daten, Studio-/Preview-Verwaltung und Hauptnavigation bleiben getrennt.

## Technische Integration
- `gallery-v4/components/spatial-gallery.mjs`: optionale `onInteraction`-Events für echte Pan- und Zoomänderungen; bestehende API bleibt kompatibel.
- `gallery-v4/components/adaptive-zoom-pill.mjs`: Zustandsmaschine, Schwellen, Idle-/Control-Quiet-Timer, Hover, Fokus und Pointer-Holds.
- `gallery-v4/gallery.js`: Kamera-/Modal-/Dock-Kontext, Intro-Lebenszyklus und Scale-Label verbunden.
- `gallery-v4/index.html` und `gallery-v4/gallery.css`: kompakter Launcher und animierbare, oben links verankerte Einflächen-Pille.

## Offen / QA
- [ ] Separater QA-Agent: DOM-/Focus-/Hover-/Pointer-/Reduced-Motion-Abdeckung und Regressionstests.
- [ ] Separater QA-Agent: Browser-Sichtprüfung an 320/390/768/1440 px, DE/EN, Desktop-/Touch-Interaktion.
- [ ] Separater QA-Agent: Timerablauf, Pause bei gehaltenem Pointer, Context-Wechsel und Rückkehr aus Detail/Guide/Studio prüfen.
- [ ] Integrator: nach QA-Ergebnissen Fixes übernehmen; erst danach Paket 03 als abgeschlossen markieren.
- [ ] Reale Drag-/RAF-/Decode-Performancebaseline, p95-Framezeiten, dropped frames, Layoutread-/Memory-Traces und die vollständige Streaming-/Hystereseoptimierung bleiben offen; hier wurde keine Messung behauptet.

Keine Tests oder Browserabnahme durch diesen Implementierungsschritt behauptet. Keine Deployment-/Live-Änderung.
