# THOMMA – Gestaltungsregeln

Abgeleitet aus dem internen UI-Design- und Engineering-Handbuch (Scanner V5, 04.12.2026), insbesondere S. 1–4 und 7–8. Allgemeine Prinzipien gelten auch ausserhalb der Pille; Canvas ist kein Standard für jede Komponente.

- Keine Punkte an der THOMMA-Wortmarke; Schwarz auf Weiss.
- Typografie, Abstände und Haarlinien statt einer flächendeckenden Karten-, Badge- und Statistik-Oberfläche.
- Zwei Hauptentwürfe visuell hervorgehoben. Alle anderen Inhalte in geordneten, offenen Zeilen. Keine simulierten Screenshots.
- Eine Kategorie-Navigation, eine Suche, optionale Entwicklungsdetails. Technische Daten nicht in der Kundenansicht.
- Knappe konkrete Texte statt wiederholter Nutzen- und Statusbeschreibungen.
- Echter Button für den Einstieg; keine automatische Animation. Ein zeitbasierter RAF-Takt nur während des Flugs, sofortiger Abschluss bei Hintergrundwechsel, Reduced Motion ohne Flug.
- Inhalt erst bei Betreten initialisieren. Filter ändern Sichtbarkeit statt das gesamte DOM neu aufzubauen; Eingaben und Zustand bleiben bei Filterwechsel erhalten. Native HTML-Elemente, CSS, SVG. Keine weiteren Laufzeitabhängigkeiten.
- Abnahme: Klick und Tastatur, mobile Bedienflächen, Rückkehr, Reduced Motion, Filter- und Suchkombinationen, visuelle Balance, keine dauerhaften Frames oder Timer. Buildprüfung ist keine Browser- oder Performance-Abnahme.
