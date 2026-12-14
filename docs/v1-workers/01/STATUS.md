# Paket 01 — Werkansicht / Detail

Status: [~] Feste Bildzone und stabile Sidebar sind in den bestehenden V1-Detaildialog integriert; Browser-/Visuelle QA bleibt beim separaten Agenten.
Arbeitsbranch: `qa/v1-studio-entry-recovery`

## Implementiert
- [x] Desktop-Detailpanel hat eine feste Bildzone und feste Sidebar-Breite; die Bildratio verändert nicht mehr die Panelbreite.
- [x] Sidebar ist in einen scrollbaren Metadaten-/Editorbereich und einen persistenten Navigationsfooter geteilt.
- [x] Info-Akkordeon entfernt; vorhandene Metadaten werden direkt angezeigt, fehlende Felder nehmen keinen Platz ein.
- [x] Close, zurück, Stand, vor und Zoom bleiben im festen Footer; Bild bleibt `object-fit: contain`.
- [x] Mobile Portrait nutzt Bildzone oben und scrollbare Caption darunter, mit persistentem Footer.
- [x] Bestehende Decode-/last-intent-wins-/Werkwechsel-/Pinch-/Zoom-/Keyboard-Logik bleibt im gemeinsamen Detaildialog bestehen.

## Offen / QA
- [ ] Separater QA-Agent: reale Bildfolgen mit unterschiedlichen Ratios, leeren/lange Metadaten und zehn schnellen Bildwechseln prüfen.
- [ ] Separater QA-Agent: 320/390/768/1440 px, kurze Querformate, DE/EN, Tastatur, Fokus, Zoom und History/Return visuell und funktional abnehmen.
- [ ] Nach QA-Ergebnissen verbleibende Sprünge/Ghosts/Ankerdrift korrigieren.
- [ ] Detail-Zustandsmaschine bleibt im bestehenden zentralen Dialog; kein zweiter konkurrierender Detailcontroller wird eingeführt.

Keine Browser- oder Testabnahme durch diesen Integrationsschritt behauptet. Keine Live-Veröffentlichung.
