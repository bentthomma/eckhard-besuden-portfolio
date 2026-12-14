# Paket 02 — Ausstellungen / Instagram / Über / Kontakt

Status: [~] Öffentliche redaktionelle Tafeln und Preview-Verwaltung in der Hauptgalerie integriert; Sicht-/Browserabnahme an separaten QA-Agenten übergeben.

Arbeitsbranch: `qa/v1-studio-entry-recovery`

## Umsetzung
- [x] Öffentliche Ausstellungs-Tafel liest den bestehenden öffentlichen Events-Endpunkt; aktuelle, kommende, vergangene und abgesagte Einträge werden getrennt dargestellt.
- [x] Räumliche Ausstellungs-Tafel kennzeichnet den gezeigten Termin als `Aktuell`, `Demnächst` oder `Zuletzt`; Datum, Titel und Veranstaltungsort haben eine eigene typografische Hierarchie. Ein vergangener Termin wird nicht mehr wie ein bevorstehender dargestellt.
- [x] Preview-Manager im selben Galeriekontext: Termine anlegen/bearbeiten, absagen/zurücknehmen, aus-/einblenden. Preview schreibt ausschliesslich in den lokalen IndexedDB-Katalog; Live-Galerie bleibt am bisherigen Server-Endpunkt.
- [x] Instagram-Tafel im Spatial-World-Modul zeigt ein einzelnes Werk aus dem freigegebenen `/works.json`-Katalog über den vorhandenen Galerie-Bildresolver, dazu Handle und externen Profil-CTA. Kein Feed, kein Scraping und keine fingierten Posts.
- [x] Eigenständiger Instagram-Bereich der normalen Seitenansicht mit Künstlerportrait, Handle und externem CTA.
- [x] About-/Kontaktbereiche bleiben mit belegten Aussagen, vorhandenem Portrait und ehrlich beschriftetem `mailto`-Übergang bestehen.
- [x] Räumliche Kontakt-Tafel enthält eine kurze, nicht werbliche Einladung für Fragen zu Werken/Ausstellungen sowie die bestehenden E-Mail-/Telefonziele.
- [x] Räumliche Über-Tafel verwendet nur den belegten Leitsatz, Antideterminismus und den Ort Allensbach; der unbelegte Slogan wurde entfernt.
- [x] Zoomsteuerung bleibt in der aktiven Bilderwelt bei `Werke`, `Ausstellungen`, `Über` und `Instagram` verfügbar; Kontakt und Simulation bleiben ausserhalb des Kamerakontexts.
- [x] Instagram-Bildfehler entfernen das optionale Motiv sauber, statt ein defektes Bild stehen zu lassen.

## Grenzen / offen
- [ ] Individuelle Veranstaltungs-Fotoplakate sind nicht ergänzt: im geprüften Stand liegt kein verifiziertes Foto eines konkreten Veranstaltungsortes/Anlasses vor. Der bestehende typografische Terminblock bleibt daher ehrlich und ohne erfundenes Keyvisual.
- [ ] Responsives Layout, visuelle Qualität, Fokus, Kontrast und echte Datenfälle müssen durch den separaten Browser-QA-Agenten abgenommen werden.
- [ ] Der separate Test-Agent deckt Event-CRUD, lokale/public Projektion, externe Links und Kamerasteuerung ab.
- [ ] Paket 02 erst nach Sichtnachweis und QA-Evidenz auf `[x]` setzen.

## Nächster Integrationsschritt
Browser-/Datenabnahme durch den separaten QA-Agenten. Fotoplakate bleiben offen, bis verifizierte Veranstaltungsbilder mit Rechte-/Provenienzangabe vorliegen. Kein Mosaik-/Brush-Neudesign ohne bestätigte aktuelle Referenz.
