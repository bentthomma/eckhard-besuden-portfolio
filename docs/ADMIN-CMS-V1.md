# Besuden Studio – Admin-CMS V1

Stand: 2026-12-06. Architekturentwurf, noch nicht produktiv. Branch admin-cms, keine Änderungen an bestehenden Websites.

## Ziel
Eckhard verwaltet seine Werke selbständig per Smartphone, Tablet oder Desktop. Ein Werk wird einmal erfasst und kann getrennt für Website und Instagram freigegeben werden. Alle Website-Versionen verwenden nach expliziter Integration dieselbe zentrale öffentliche Werk-API. THOMMA-Projektpinnwand bleibt davon getrennt; sie dient dem Projektverlauf und den Website-Previews.

## Oberfläche
- Start: Neues Werk, Meine Werke, Instagram, Archiv.
- Neues Werk: Foto aufnehmen oder Datei auswählen, Titel, Entstehungsjahr, Kategorie, Technik, Maße, Beschreibung; fehlende Angaben als unbekannt statt erfundene Werte. Vorschau der Website und des Instagram-Posts, getrennte Zielwahl, Entwurf oder explizite Veröffentlichung.
- Werke: Bildraster, Suche, Filter, Einzelbearbeitung, Bild ersetzen, hervorheben, ausblenden/wiederherstellen. Kein endgültiges Löschen im normalen Künstler-Workflow.
- Instagram: verbundenes Konto sichtbar, getrennte Caption, Vorschau mit unverändertem Kunstwerk (Rand statt erzwungener Beschnitt), Link zum veröffentlichten Beitrag, Status und verständliche Fehler. Kein automatisches Posten historischer Werke.
- Deutsch, große Touch-Ziele, klare Rückmeldungen; bestehende DE/EN Metadaten erhalten, Übersetzung optional und nur nach Bestätigung. Keine technischen Begriffe in der Künstleroberfläche.

## Bestehender Bestand
README nennt 758 Werkdatensätze in bilder-metadaten.json. master enthält Felder file, category, category_de, category_en, title_de, title_en, year, technique_de, technique_en, dimensions, path. js/gallery.js lädt bisher statisches JSON und benutzt item.path. website-v2 hat ebenfalls ein README mit diesem Bestand; konkrete Adapter für jede Version vor Aktivierung separat testen.
- Unveränderte Quellkopie mit Prüfsumme und Importmanifest; Quelldatei und Bilder niemals überschreiben.
- Stabiler eindeutiger legacy_key aus normalisiertem vollständigem Pfad; IDs nicht aus Titel ableiten.
- Import dry-run, Anzahl tatsächlicher Einträge, fehlende Bilder, Dubletten, leere Felder, Bildrechte und Pfadauflösung überprüfen; keine fehlenden Daten halluzinieren.
- Historische Werke übernehmen Sichtbarkeit anhand der bisherigen Website; kein Import löst einen Instagram-Publish-Job aus.
- Alle Versionen lesen dieselbe API mit absoluter Medien-URL (bestehende Bilder auf stabilem Asset-Host; später kontrollierte Migration). Vorschau-Websites können getrennte Staging-Daten benutzen und dürfen nie live posten.

## Architektur (Vorschlag, Provider noch nicht provisioniert)
Eigenständiges Admin-Frontend + serverseitige API auf Vercel; relationale Datenbank (z. B. Neon/PostgreSQL), Objektspeicher (z. B. Vercel Blob); serverseitige Authentifizierung und autorisierte Sessions. Kein GitHub-Schreibzugriff im Browser, keine GitHub-Commits pro Werk, keine Tokens im öffentlichen Repository.
Original privat archiviert; veröffentlichte Web-Varianten und zum Posten vorbereitete JPEGs separat. Vorschaubilder und unverzerrte WebP/JPEG-Versionen, Original-Seitenverhältnis und Farbwiedergabe respektieren. Keine generative Veränderung, kein Upscaling ohne gesonderte Freigabe. Validierung von tatsächlichem Bildformat, Größen, Pixelanzahl, EXIF/Standort entfernen aus Derivaten. Original-Upload direkt an Speicher via kurzlebiger eingeschränkter Autorisierung; Finalisierung prüft Besitz und Inhalt.

## Datenmodell
artworks: id, legacy_key, title_de/en, description_de/en, year nullable, category, technique_de/en, dimensions, visibility (draft/public/archived), featured, revision, created_at, updated_at.
artwork_assets: id, artwork_id, kind, storage_key, public_url nullable, mime_type, width/height, hash, version.
instagram_publications: id, artwork_id, artwork_revision, asset_id, caption, account_id, idempotency_key, status, container_id, media_id, permalink, last_error, timestamps.
audit_log: actor, action, artwork_id, revision, timestamp, safe metadata.
Admin accounts: only allowlisted users, separate Eckhard/Ben accounts, roles artist/admin, session revocation and audit.

## API contract
- GET /api/public/artworks – paginated only public artworks; old gallery shape via compatibility adapter, no private URLs or audit info. Cache + explicit invalidation, no fallback to outdated static JSON that would resurrect hidden works once live.
- GET /api/admin/artworks, POST /api/admin/artworks – authorized only.
- PATCH /api/admin/artworks/:id – optimistic revision check prevents overwriting edits.
- POST /api/admin/artworks/:id/assets – controlled upload workflow.
- POST /api/admin/artworks/:id/publish – explicitly selected channels, validated snapshot and idempotency key; website transaction updates published state, Instagram job is independent.
- POST /api/admin/artworks/:id/archive or restore – archive removes public listing and detail; storage backups retained. Public URLs previously shared may remain accessible unless separately revoked; UI must explain this.
- GET /api/admin/publications/:id – channel statuses and next action.
- Instagram connection management via OAuth callback with CSRF/state protection and server-side encrypted credentials.

## Instagram integration
Official Instagram API with Instagram Login; professional Creator or Business account required. Validate current API version, app permissions (basic/content publishing), account ownership, app mode/review and access level using real account before enabling publishing. Direct Instagram Login avoids compulsory linked Facebook Page.
Publish flow: obtain explicit user confirmation of preview; persist immutable snapshot/caption/asset; create media container with publicly reachable JPEG; poll readiness; publish container; persist media ID/permalink only after confirmed success. Use durable job state, per-account lock and unique idempotency key. If provider times out after publish, mark outcome unknown and reconcile; never blindly retry publishing. Retry known safe steps with backoff, display reconnect prompts when token expires. Keep credentials off client, support refresh and revocation.
Website and Instagram have separate statuses: e.g. website public + Instagram failed remains valid. Never remove the website work because Instagram fails. Editing or archiving website does not automatically edit/delete Instagram post. Instagram post edits are manual unless confirmed endpoint capability; any supported delete must be a separately confirmed action after permission verification. No unauthorized scraping.
Official reference: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/content-publishing ; https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/ ; https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/media_publish/

## Security / reliability
Allowlisted personal login (prefer passkey or email magic link via proven authentication provider), secure HttpOnly SameSite cookies, CSRF, rate limits, server checks on every admin action, no client-exposed secrets, text rendered as text (escape), strict validation, no arbitrary remote URL import. Private previews and staging isolated from live publish credentials. Backup database and original images; test restore. Audit for content changes, upload and channel publication. Prevent public cache leaking drafts. Disable publishing until an authorized account is connected.
No paid infrastructure or new account assumed.

## Delivery gates
1. Admin UI prototype, responsive interaction review (no pretend live status).
2. Provision separate staging storage, DB and auth only after configuration decision; import dry-run + reconciliation.
3. CRUD + upload pipeline + tests for permissions, archive/restore, concurrency, corrupt files, metadata and mobile.
4. Public API + adapter for each website version; verify all counts, image display, filtering, direct URL and hidden work behavior. No production change until cutover.
5. Connect Instagram test account with official OAuth. Test one approved image, expired token, duplicate click, asynchronous processing, partial failures, unknown outcome; no unsanctioned live posts.
6. Production migration, backups, audit, monitoring and handover to Eckhard.
