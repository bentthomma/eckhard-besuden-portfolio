# Besuden Studio – Design & Integrationsvorschau

06.12.2026 · Branch admin-design-preview. Design-first, lokale Testdaten, keine produktive Administration.

## Aktive Website-Versionen
- V1: tatsächlicher Produktionscode master ee9a3354ceef58a32cf9df1f49684418b7f33454. Die aktive Build-Pipeline nutzt den Ordner gallery-v2 (historischer interner Name).
- V2 neu: bisherige V3.1, website-v3 e47d7d27ea4301137127b71848d174b2ad3290d1. Drei begehbare Räume, dynamische sichtfeldabhängige Texturen. Interne walk-v2-Bezeichnung behalten.
- Alte V2 (Projekt eckhard-besuden-v2, Branch website-v2 und frühere Tests) nicht in Studio eingebunden. Alte Git-Historie nicht blind löschen; die aktuelle V1 und V2 verwenden teilweise gleich benannte interne Module. Vercel-Projektlöschung erfordert separate Bestätigung im Dashboard. Bestehende V1/V3-Produktionsdeployments unverändert.
- Abgleich: gallery-v2-Dateien und bilder-metadaten.json auf beiden gepinnten Commits identisch. Bestehende Quelle 758 Werke plus ggf. zwei Schlüsselwerke aus dem Raummanifest, die nicht im Archiv stehen. Gemeinsame ID aus stabilem Originalpfad, nicht Titel/Kategorie.

## Designvertrag
Handbuch UI-Design-Handbuch.pdf (32 Seiten, Git-Blob f37bfaf900e3d62c2415d22671278f012a572189), V9-Pille, Confirmation V1, Action Sheet V1 und Dialog V1: Prinzipien übernehmen, nicht das visuelle D'Amico-Thema kopieren. Siehe docs/ADMIN-CMS-V2-UX.md und V3-Interaktionsvertrag. Reduktion: Kunst steht im Mittelpunkt; direkte sichtbare Hauptaktion; sekundäre Ausstellungen/Verlauf/Vorschau in Mehr; keine erzwungenen Gesten oder Überanimation. Vorschlag: bestehende Inter/Ortica Fonts, cremefarbener Hintergrund #f7f6f2, Graphit #242321, dezente Kontrastfarben, einheitliche Outline-Icons, 48px Ziele/54px primäre Aktionen, CSS/SVG statt Canvas im Studio, 150ms Druckfeedback und kurzer einseitiger Bestätigungshaken nach IDB-Transaktion. Reduced Motion, native Formulare/Dialoge und Tastatur. Keine behauptete visuelle Geräteabnahme ohne realen Test.

## Implementierte lokale Designvorschau
- Start mit echtem Werkarchiv, Suche, Kategorie/Sichtbarkeit, Lazy-Image-Loading und 48er-Paginierung.
- Gemeinsamer Editor für Foto/Datei, Bildvorschau, Titel/Kategorie, optionale Daten und Beschreibung, automatischer lokaler Entwurf mit Fehlerzustand. JPEG/PNG/WebP, Dateisignatur und Dekodierung geprüft, HEIC und grosse Bilder klar abgelehnt. Keine generative Bildbearbeitung. Lokale Originaldatei als Blob.
- Veröffentlichung nur nach sichtbarer Kanalvorschau; Website-Test mutiert veröffentlichte Fassung, Instagram ist ausdrücklich Simulation, kein Konto verbunden, kein echtes Posting. Altversion bleibt öffentlich bis Freigabe. Ausblenden/Wiederanzeigen, sichere Dialoge, Entwurf bleibt separat. Einmaliger testweiser Repost nur explizit.
- Optionaler Platz im 3D-Rundgang: drei Räume mit je zehn stabilen Plätzen. Neues Werk standardmässig im Archiv; ausdrücklich ausgewählten Platz belegen, vorhandenes Werk ggf. nur aus Raum entfernen, im Archiv belassen. Beim Ausblenden eines Werks keine stille Ersatzkuratur, Platz leer. V2-Renderer kann leere Plätze anzeigen; Bildtexturen bleiben lazy und vorhandene Varianten erhalten. Lokale Uploads ohne generierte Texturstufen.
- Ausstellungen: Ausgangsbeispiel Konstanz 27.–28.11.2026. Erstellen/bearbeiten/ausblenden/absagen, Status aus Datum in Europe/Berlin, beide Website-Testansichten lesen denselben öffentlichen Terminbestand. Keine KI. Vollständiger historischer Import und autorisierte Kalender-/Veranstaltersynchronisierung gemäss separater Spezifikation noch offen.
- Drei Oberflächen im selben Origin: / (Studio), /preview/v1/ (V1), /preview/v2/ (neue V2, bisher V3). Dieselbe lokale IndexedDB; echte bestehende Site-Quellen zur Buildzeit adaptiert, Original-Branches unverändert. V1 initiale SSR-Karten entfernt, damit ausgeblendete Werke nicht kurz aufblitzen. V2 Raumdaten zuerst, Archivmetadaten erst bei Bedarf. Offene Preview zeigt bei Storage-Änderung Aktualisieren-Button; kein erzwungener Reset während Rundgang. Stabile relative Assetpfade; lokale Blob-URLs nur für das jeweilige Fenster.
- Designvorschau kennt keine echte Benutzeranmeldung; nur Testbilder verwenden, keine vertraulichen Daten. Speicherung ist nur auf aktuellem Browser und Origin, kein Backend, keine geräteübergreifende Synchronisierung. Browserdatenverlust möglich; kein Produktionsversprechen. Public assets der ursprünglichen Website bleiben ausserhalb des Demos erreichbar. Original-/Revisionsarchiv in Produktion braucht separates Storage/DB. Social Caption-Vorschau ist Text/Foto-Test, noch kein reales Meta-konformes Format/Posting. Dubletten, vollständige Servervalidierung, OAuth, Backup, Autorisierung und Worker-Reconciliation sind im Architekturplan, nicht in der lokalen Demo implementiert. V1/V2 Testausgaben sind keine Live-Produktionsintegration.

## Build und Tests
node --test studio/catalog-core.test.mjs gallery-v2/gallery-core.test.mjs walk-v2/walk-core.test.mjs
node admin-lab/publication-model.test.mjs
node admin-lab/exhibition-dates.test.mjs
npm install --ignore-scripts --no-audit --no-fund
node studio/build.mjs
Vercel führt Syntaxprüfungen, Tests und den Build aus. Build scheitert bei nicht passenden Quelladaptern oder ungültigem Archiv. Keine browserbezogene Freigabe ohne tatsächliche Geräteprüfung.
