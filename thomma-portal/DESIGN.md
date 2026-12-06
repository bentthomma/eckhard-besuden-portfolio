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

## IT-Projekt und Einstieg (06.12.2026)
- Button auf unabhängiger horizontaler Mittelachse, unterhalb der Wortmarke, Abstand zum unteren Viewport und Safe Area. Ruhige Kontur, einheitliche Strichfarbe, echtes Druckfeedback. Kein Scroll-, Timer- oder Hover-Trigger für den Flug. 208 × mindestens 54 CSS-Pixel als Entwurfswert; auf kleinen Displays angepasst. Optische Abnahme auf realen Geräten offen.
- Ein Live-Frame für V1/V2/V3 oder Admin-Demo. Laden erst nach Eintritt, Wechsel oder explizitem Öffnen; nicht sichtbare Vorschau wird entladen. Desktop-/Mobilbreite, separate Original-URL als Fallback. Kein falsches Erfolgsfeedback bei iframe-Ladeereignis.
- Portal stellt den IT-Projektstand, Architektur, Arbeitspakete und offenen Abnahmen dar. Admin-Demo ist separat als nichtproduktive Oberfläche gekennzeichnet; die laufende CMS-Entwicklung bleibt im eigenen Branch.

## Kundenportal – zwei Varianten und ein Admin-Panel
- Ausschliesslich V1 und V2 sowie Admin-Panel in der Kundenauswahl. Experimente in der technischen Dokumentation, keine zusätzlichen Vorschauseiten. Admin-Demo bis zur echten Integration klar als nichtproduktiv gekennzeichnet.
- Desktop: kompakter Kopf, eine grosse Live-Vorschau, ruhige Kontextspalte mit der ausgewählten Variante und Projektphasen. Kein zweiter konkurrierender Preview-Player. Mobile: derselbe Inhalt untereinander, direkte Bedienung.
- Einstieg: dieselbe SVG-Wortmarke auf Weiss, eigener optisch zentrierter Button. Klick-only; logarithmische Kameraskalierung mit zeitbasiertem S-Kurven-Verlauf, Maskenloch und Wortmarke bewegen sich geometrisch zusammen, keine Vollbildblende. Inhalt hinter der Maske erst nach Klick aufgebaut. 1450 ms Entwurfswert, Reduced Motion sofort, Escape beendet Übergang. Vor Eintritt kein iframe. Kleine Wortmarke im Header aus derselben Geometrie.
- Eine aktive Vorschau zur Ressourcenbegrenzung; Wechsel entlädt den vorherigen Frame. Auswahl und Informationsfilter bleiben bei der Rückkehr erhalten; iframe-interner Zustand wird nicht versprochen. Externe Original-URL immer erreichbar als Fallback; Vercel-Schutz nicht umgehen. Keine simulierten Screenshots oder erfundene Freigaben.
- Tests: Preview-Anzahl, genaue URLs, Archivabgrenzung, Maskenabdeckung in verschiedenen Viewports, monotone Easingkurve, Filterlogik, Datenintegrität, JS-Syntax. Reale Browser- und Geräteabnahme weiterhin separat.

## Eintritt – finale Gestaltungsrichtung des Buttons
Die bisherige voll umrandete Kapsel wird durch eine zusammengehörige, horizontal zentrierte Aktion ersetzt: „Projekt betreten“ in 16px (Mobil 15px) und ein einzelner 40px-Kreis (Mobil 38px) mit Vorwärtspfeil. Der Kreis greift das O der Wortmarke auf, ohne eine zweite Wortmarke oder ein zusätzliches dekoratives Element zu bilden. Die komplette Gruppe ist ein natives HTML-button mit mindestens 56px Touchhöhe (52px in niedrigen Querformaten). Die Beschriftung bleibt lesbar; kein Icon-only-Button. Der Kreis invertiert bei Hover, nur der Pfeil verschiebt sich 2px. Bei Druck komprimiert ausschliesslich der Kreis um 6%. Bei Auslösung endet die Interaktion ohne Wartezeit, der ganze Button blendet innerhalb 130ms aus, während der O-Flug bereits startet. Keine automatische Bewegung im Stillstand, keine zusätzlichen Timer oder Bibliotheken. Reduced Motion entfernt die Transformationen. Position ist horizontal die Viewportmitte und vertikal bewusst im unteren Bereich mit 12% Abstand zum unteren Rand, unter Beachtung der Safe Area und einer Querformatregel. Die Wortmarke bleibt dominant. Optische und funktionale lokale Browserprobe getrennt vom Live-Abnahmetest dokumentieren; Perfektion ist kein aus einem Buildstatus ableitbares Ergebnis.
