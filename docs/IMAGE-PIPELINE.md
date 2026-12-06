# Originale, Webvarianten und KI-Upscaling
Status: implementierter Offline-Pipeline-Entwurf; kein AI-Modelllauf ausgeführt. Keine hochskalierten Bilder als fertig ausgeben.

## Umfang
758 katalogisierte Werke. Die unveränderten JPEG-Dateien bleiben kanonische Quelle. Portraits, Duplikate und übrige Archivassets sind nicht automatisch Werkdatensätze.

1. `python tools/image-pipeline.py inventory` – Quelldatei, SHA-256, orientierte Abmessungen, Grösse erfassen.
2. `python tools/image-pipeline.py thumbs` – Galerievarianten bei 320/640/960 px langer Kante, ohne unnötiges Hochrechnen. ICC-Profil nach sRGB umrechnen; EXIF-Orientierung respektieren. WebP-Qualität als überprüfbarer Ausgangswert. Kein GPU-Bedarf. Manifest wird inkrementell aktualisiert.
3. Pilot: 12–20 repräsentative Werke aus allen Kategorien, verschiedene Auflösungen, Farben, Signaturen und Pinselstrukturen. Offizielle Real-ESRGAN-ncnn-vulkan-Binary und Modellordner prüfen; Modell- und Binary-SHA dokumentieren. Kein automatischer Modell-Download. Konservativer erster Modellkandidat realesrnet-x4plus, Vergleich realesrgan-x4plus. Keine Gesichtserkennung oder generative Neuschöpfung.
4. `python tools/image-pipeline.py candidate --binary /path/to/realesrgan-ncnn-vulkan --models /path/to/models --limit 12` – Kandidaten offline erstellen, 4× Modellinterpolation, 128-px Tiles, 1:1:1 Threads. Laufzeit und VRAM auf tatsächlich verfügbarer Hardware messen. Wiederaufnahme per Hash. Für die vollständige Serie ohne --limit. Kein Cloud-Zwang.
5. Je Werk Original und Kandidat bei gleicher Anzeigegrösse sowie 100%-Ausschnitten vergleichen (Signatur, Kanten, Farbe, Textur, Kachel-Nähte). KI kann Details erfinden; sie erzeugt keine echte zusätzliche Originalauflösung. Verfälschung -> Original behalten. Keine automatische Freigabe.
6. `python tools/image-pipeline.py approve --path 'assets/bilder/...jpg' --candidate-sha <SHA256> --reviewer '<Name>'` – nur nach visueller Freigabe. Ausgabe bis 2× Originalauflösung, maximal 2400 px lange Kante; WebP-Detaildatei mit Provenienz. Kandidaten liegen in .image-work/ (gitignored), Webvarianten in assets/derived/.
7. Build prüft SHA-256 der Quelle und jedes freigegebenen Derivats. Galerie lädt passende Variante nur für sichtbare/vorgeladene Werke; Detail fordert freigegebene grössere Variante separat an. Ohne Derivat Original-Fallback. AI-Aufbereitung bei Veröffentlichung als solche kennzeichnen; Originale unverändert verfügbar halten.

## Abnahme und Grenzen
- Python >=3.10 und Pillow mit WebP und LittleCMS; Versionen in tatsächlicher Laufumgebung festschreiben. Real-ESRGAN ncnn benötigt kompatible Vulkan-Hardware; auf anderer Hardware gegebenenfalls separat evaluieren.
- Keine verifizierte Beschleunigung, Qualitätssteigerung oder Kostenangabe ohne Pilot. Keine bezahlten Dienste ohne Zustimmung. Vor Serienlauf QA-Grenzen und Ressourcenbedarf festlegen.
- Die Pipeline ist noch nicht auf der vollständigen realen Bibliothek ausgeführt worden. Freigaben und tatsächliche Derivate fehlen.

Quellen: https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan ; https://github.com/xinntao/Real-ESRGAN ; https://pillow.readthedocs.io/en/stable/reference/ImageCms.html
