# Paket 08 — Adaptive Zoom-Pille / Hauptnavigation / Filter

Status: [~] Hauptpille, reversibles Menu-/Filterpanel und adaptive Zoom-Pille sind in der V1-Hauptgalerie integriert; Sicht-/Browserabnahme bleibt beim separaten QA-Agenten.
Arbeitsbranch: `qa/v1-studio-entry-recovery`

## Implementiert
- [x] Hauptdock mit vier dauerhaft verankerten Einträgen: Werke, Simulation, Entdecken, Menü.
- [x] Eine gemeinsame kontinuierliche Oberfläche wächst vom 272×66px-Unterdock zum Menü bzw. Filterpanel; vier Zielpositionen und horizontale Anker bleiben erhalten.
- [x] Menü A ist redaktionell und enthält die Hauptnavigation; kein Künstlername wird im Menü wiederholt.
- [x] Das Menü wächst aus derselben Fläche, Inhalt wird gestaffelt eingeblendet; Escape/Aussenklick schliessen, Fokus kehrt zum passenden Dockbutton zurück.
- [x] Filterpanel: Kategorie oben, breites Suchfeld darunter, Mitte/Reset separat; Custom-Listbox mit Pfeiltasten/Home/End/Escape, native Select-Quelle bleibt synchron.
- [x] Kategorien und Suchresultate bleiben mit bestehenden Werk-IDs verbunden; kein Ersatz durch eine zweite Galerie-Navigation.
- [x] Aktive Ziele sind No-op; Hauptdock und Menü bleiben vom Zoomregler getrennt.
- [x] Sprache bleibt oben rechts ausserhalb des wachsenden Menüs und wird im Intro zuletzt eingeblendet.
- [x] Zoom-Pille ist ein unabhängiger Controller mit expanded/compact Zuständen, 12s nach echter Erkundung, 2,5s Ruhe, Pointer-/Fokus-Schutz, Tap/Keyboard/Hover-Reopen und stabilem oberen linken Anker.
- [x] Filterpanel-Breite auf 418px, Suchfeld auf 52px und erweiterte Zoom-Pille auf 340×56px Desktop / 190×56px Mobile abgestimmt.
- [x] Kompakte Zoom-Pille 90×52px (bei ≤370px 88px breit), mit aktuellem Prozentwert auch im zugänglichen Namen.
- [x] Idle-Zeit wird in ausgeblendeten Nicht-Kamerakontexten pausiert und beim Zurückkehren fortgesetzt; Modalzeit lässt die Pille nicht sofort nachträglich einklappen.
- [x] Idle-Zeit wird auch bei geöffnetem Hauptmenü/Filter pausiert; beim Schliessen wird die Blockierdauer abgezogen, sodass die Pille nicht sofort nachträglich einklappt.
- [x] Kontext-, Modal-, Menü-/Filter-, Pointer-, Fokus-, Hover- und Tab-Pausen werden über gemeinsame Pausenreferenzen verwaltet, ohne überlappende Pausenzeiten doppelt zu zählen.
- [x] Wird eine Pause während `collapsing` ausgelöst, kehrt die Oberfläche reversibel in den erweiterten Zustand zurück; auch bewusster Hover kann während des Übergangs noch öffnen.
- [x] `dispose()` entfernt Root-, Window- und Document-Listener per AbortController, bricht Timer/Transitionhandler ab und entfernt den aktiven UI-Zustand.
- [x] Compact→Expanded nutzt 500ms, Expanded→Compact 780ms; Reduced Motion entfernt nur die Transition, nicht die Funktion.

## Offen / QA
- [ ] Separater QA-Agent: 320–2560px, 200% Browserzoom, Touch/Maus/Tastatur, DE/EN, Reduced Motion, Fokusverlust, Scroll/Resize und wiederholte No-op-Navigation.
- [ ] Separater QA-Agent: 12s-Timer, 2,5s Ruhe, gehaltene Pointer, Hover 180ms, Compact-Reopen und Übergangsunterbrechung prüfen.
- [ ] Visuelle Iteration anhand echter Browser-Captures; keine Freigabe allein aufgrund Quelltextprüfung.

Keine Browser- oder Testabnahme durch diesen Integrationsschritt behauptet. Keine Live-Veröffentlichung.
