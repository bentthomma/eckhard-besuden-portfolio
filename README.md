# Eckhard Besuden — V2016

Archiv der bisherigen öffentlichen Website: https://www.eckhard-besuden.de/.

V2016 ist die Projektbezeichnung für den Altauftritt, kein verifiziertes Datum der Erstveröffentlichung.

- `v2016/snapshot/original/`: unveränderte öffentlich ausgelieferte Antwortdateien.
- `v2016/snapshot/site/`: statische Ansichtsdateien mit lokalisierten Links, deaktivierten Formularen und Original-Assets.
- `v2016/snapshot/manifest.json`: erfasste URLs, HTTP-Status, Grösse, SHA-256, Zeit und fehlende/ausgeschlossene Dateien.
- `v2016/tools/capture.py`: nachvollziehbares, begrenztes, read-only Archivierungswerkzeug.
- Der GitHub-Actions-Lauf erfasst die Dateien einmalig und schreibt sie ausschliesslich auf diesen Archivbranch. Erst ein gespeichertes Manifest mit tatsächlichen Dateien belegt den Abschluss.

Lokale Ansicht nach erfolgreicher Erfassung: `python3 -m http.server 8000 --directory v2016/snapshot/site`.

Dies ist eine Archivkopie der öffentlichen Browser-Ausgabe, keine vollständige Server-Sicherung. Original-PHP, Datenbank, Zugangsdaten, nicht öffentliche Dateien und Gästebuch-Transaktionen sind nicht Bestandteil. Originalrechte verbleiben bei den jeweiligen Rechteinhabern. Keine Lizenzänderung. Keine Veröffentlichung als neues Vercel-Projekt vorgesehen. Andere Entwicklungsbranches bleiben unverändert.
