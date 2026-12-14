# Paket 06 — Wortmarke / Intro / malerischer Reveal

Status: [~] Bestehende Ein-Zeitbasis-Sequenz ist bis zur finalen Sprachwahl konsolidiert; Pinsel-/Materialphase und typografische Referenzfreigabe bleiben offen.
Arbeitsbranch: `qa/v1-studio-entry-recovery`

## Implementiert / vorhanden
- [x] Bestehende Intro-Phasen verwenden eine gemeinsame absolute Zeitbasis; spät geladene Werke treten in dieselbe Timeline ein, ohne die Sequenz neu zu starten.
- [x] Wortmarken-/Bild-Reveal bleiben in den bestehenden Intro-Modulen; die Gemälde selbst werden nicht verändert.
- [x] Finale Sprachwahl als letzte Phase ergänzt: Start 17,7s, Dauer 780ms, Sequenzende 18,48s.
- [x] Sprachwahl wird während des Intros nicht vorzeitig fokussierbar; bei Skip, Tabwechsel oder Reduced Motion wird sie sofort sichtbar.
- [x] Guide startet nach natürlichem Introabschluss erst nach 600ms Ruhe; bei nutzerinitiiertem Skip wird er nicht automatisch eingeblendet.

## Bewusst offen
- [ ] Originalquelle/Lizenz der Besuden Type 03 bleibt zu verifizieren; keine Originalfontfreigabe behauptet.
- [ ] Pinsel-/Handaufnahme, Materialtextur und 3–5 authentische Striche sind nicht implementiert; keine unbelegten Künstleraufnahmen oder synthetischen Assets als echt ausgegeben.
- [ ] Der vorhandene Pigment-Reveal ist die bestehende Canvas-/Splat-Implementierung; visuelle Authentizität und Referenztreue bleiben durch QA/Sichtfreigabe zu bestätigen.
- [ ] Wortmarkengeometrie, Schwarz-Erstframe, Inversionskante und alle Intro-Phasen benötigen die separate Browser-Sichtprüfung.

## QA
- [ ] Separater QA-Agent: Intro-Captures und DE/EN-Reveal an 320/390/768/1440px und Reduced Motion.
- [ ] Keine Vollfreigabe für Paket 06, solange Pinsel-/Typografie-Referenz und visuelle Endabnahme offen sind.

Keine Tests oder Browserabnahme durch diesen Implementierungsschritt behauptet. Keine Live-Veröffentlichung.
