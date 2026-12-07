# VERBINDLICHE GLOBALE ENTWICKLUNGSRICHTLINIE — KOSTENKONTROLLE V1.0

Gültig ab 07.12.2026. User-Anweisung nach ungeplanten Vercel-Buildkosten von über 156 USD (Nutzerangabe). Vorrang vor allen älteren Agenten-, CI-, Integrations- und Release-Anweisungen. Gilt für alle Chats, Agenten, Repositories, Branches, Automationen und zukünftigen Aufträge. Vor jeder Fortsetzung lesen. Keine Änderung des fachlichen Endscopes oder der Qualitätsanforderungen.

## 1. Harte Kostengrenze

- Keine zusätzlichen ungeplanten Kosten. Keine kostenpflichtigen Aktionen ohne ausdrückliche Zustimmung des Nutzers; bei unklarer Kostenlage fail closed.
- Keine automatischen Vercel-Deployments, auch nicht auf Produktionsbranches. Kein Vercel-Build, Preview, Redeploy, Promote, Deploy Hook, automatischer Release, bezahlter Sandbox oder neue kostenpflichtige Ressourcen ohne neue ausdrückliche Freigabe.
- Nur fest konfigurierte Standard-Build-Maschinen; Enhanced, Turbo, elastic selection und On-Demand Concurrent Builds verboten. Auf enthaltene Namespace-Concurrency warten. Keine Erhöhung der Budgets oder Kontingente.
- Laufende kostenpflichtige Entwicklungsbuilds identifizieren und nur sicher abbrechen, ohne laufende Produktionsdienste zu beeinträchtigen. Bestehende Deployments, Domains, Datenbanken und Dienste nicht löschen, pausieren oder verändern.
- Kein Ausweichen auf kostenpflichtige GitHub Actions, andere Cloud-Anbieter, externe Rechenleistung oder neue Sandboxes.

## 2. Architektur und Quality Gate

Synchronisieren → analysieren/reflektieren → implementieren → lokal/geeignete nachweislich kostenfreie Umgebung bauen → Unit-, Browser- und Integrationstests → Ergebnisse überprüfen → Fehler beheben → sinnvoll committen → integrieren → weitere erforderliche Qualitätssicherung → Veröffentlichung erst nach ausdrücklicher Freigabe.

Vor jeder externen Aktion: Kostenrisiko, automatischen Build/CI-Trigger, Maschinentyp, verbleibendes Freikontingent und kostenlose Alternative prüfen. Vor jedem Git-Ref-Update die tatsächliche Deployment-Konfiguration des Zielprojekts und Zielcommits, alle Projekt-Root-Konfigurationen und CI-Trigger prüfen. Ist das Kostenrisiko nicht ausgeschlossen, keinen solchen Push oder Build auslösen; lokal weiterarbeiten, Ergebnisse sichern, Blocker dokumentieren. Ein Commit darf nie automatisch einen kostenpflichtigen Vercel-Build auslösen. Keine Probe-Deployments zur Verifikation.

## 3. Technische Sperren

- Vercel: Git-Auto-Deployments projektübergreifend deaktivieren, Preview-Sperre; Git-Integration gegebenenfalls nach Freigabe der erforderlichen administrativen Rechte trennen, ohne bestehende Deployments anzutasten. Ignored Build Step `exit 0` nur zusätzliche Sicherung: ignorierte Builds können Slots belegen. Nicht als alleinigen Kostenschutz betrachten.
- Alle relevanten `vercel.json` bzw. `vercel.ts` enthalten `git.deploymentEnabled: false`; in JSON zusätzlich `ignoreCommand: "exit 0"`. Bei mehreren Projekt-Roots jede konfigurieren. Keine Ausnahme für Produktionsbranches. Diese Sperren bei Integration/Cherry-pick/Branch-Erstellung nicht entfernen. Alte Branches vor einer Änderung gegen die aktuelle Kostenrichtlinie synchronisieren; keine pauschale Historienumschreibung.
- Neue Projekte/Repos erst nach überprüfter Kostensperre verknüpfen. Keine unbekannten Deploy-Hooks, API/CLI-Deployments oder Agenten-Releases. Diese Pfade nicht durch Testaufrufe prüfen.
- GitHub Actions: ausschließlich nachweislich kostenlose Standard-Runner. Besuden ist öffentlich; reguläre GitHub-hosted Runner sind laut GitHub kostenlos, größere Runner und Artefakt-/Cache-Speicher können Zusatzkosten auslösen. Private Repos oder unbekanntes Kontingent: keine Cloud-CI ohne verifizierte Freireserve. Keine automatischen paid runners, automatischen Releases oder externen Dienste. Artefaktupload nur wenn die Speicherreserve vorab überprüft ist; alte Nachweise erhalten, keine unnötigen Wiederholungen. Lokale visuelle Evidenz und vorhandene Artefakte wiederverwenden; ein fehlender visueller Nachweis bleibt ein offenes Quality Gate.
- CI auf einen exakten, notwendigen Kandidaten bündeln, nicht dieselben Änderungen auf Arbeits-, Kandidaten-, Integrations- und Release-Refs mehrfach bauen. Caching, gezielte Tests, Wiederverwendung bereits geprüfter Artefakte; keine endlosen Retries. Tests/Assertions nicht abschwächen. Ein voller grüner exakter Testlauf und unabhängige visuelle Abnahme bleiben erforderlich.
- Agenten dürfen parallel arbeiten; keine künstliche Begrenzung der Zahl der Agenten, Iterationen oder sinnvollen Commits im Rahmen nachweislich kostenfreier Ressourcen. Bestehende Pfadreservierungen und CAS-Integration bleiben bindend.

## 4. Veröffentlichung

Keine bisherige allgemeine Release-Anweisung ist eine neue Kostenfreigabe. Vor Veröffentlichung exakten geprüften SHA, Zielprojekt/Team, unabhängige Abnahme, erwartete zusätzliche Kosten, Freikontingente und Standard-Maschine/Concurrency dokumentieren. Explizite aktuelle Nutzerfreigabe erforderlich. Vorgefertigte Artefakte bevorzugen, wenn geprüft und tatsächlich kostenfrei/autorisiert. Eine Git-Ref-Änderung ist keine Veröffentlichung und kein Nachweis einer Live-Version. Nur kontrolliert gezielt veröffentlichen, danach Alias, ausgelieferten SHA und Erreichbarkeit verifizieren. Sperren bleiben anschließend aktiv. Keine automatische Produktion durch Merge.

## 5. Nachweis und verbleibende Risiken

Am 07.12.2026 wurden zwei Vercel-Teams mit insgesamt 34 Projekten erfasst; Abfragen BUILDING/QUEUED/INITIALIZING zeigten zum Prüfzeitpunkt keine laufenden oder wartenden Builds. Projekt-PATCH für Preview-Disable und Ignored Build Step wurde angenommen bzw. die Projektaktualisierung beobachtet; der verfügbare Lesezugriff gibt die beiden Felder nicht zurück. Das ist keine unabhängige Bestätigung des globalen Schalters. Deployment-Policy-Update wurde mit 404 (Deployment Policy not found) abgelehnt. Maschinen-/Elastic-Concurrency-Update wurde wegen fehlender Team-Owner/Projekt-Admin-Rechte abgelehnt. Filterabfragen im Team benedikt-thomma: 25 Projekte mit Elastic Concurrency und 24 mit enhanced/turbo/elastic. Hobby-Team ben-a958e9d0: je 0 Treffer dieser Filter. Admin muss Standard/fixed und On-Demand aus sowie vollständige Git-/Hook-Sperre im Dashboard überprüfen; bis dahin kein kostenpflichtiger Cloud-Build und keine Auslösung zu Testzwecken. Keine Dienste pausieren oder löschen.

Jede Änderung dokumentiert Einstellungen, Dateien/Commit, verhinderte Trigger, offene Kosten-/Berechtigungsrisiken, exakte Testnachweise und unveränderten Produktionsstand. Nicht getestete Punkte nicht als bestanden melden. Änderungen im Dispatch koordinieren. Bei Konflikt aktuelle Heads und Ledger neu lesen, niemals Force-Push.

Referenzen: https://vercel.com/docs/project-configuration/git-configuration ; https://vercel.com/docs/project-configuration/project-settings ; https://docs.github.com/en/billing/concepts/product-billing/github-actions .
