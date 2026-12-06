# Galerie V3 – Natural Interaction

Ziel: Kunst zuerst, UI sekundär. Eigenständige Umsetzung mit aus der projektübergreifenden UI-Bibliothek abgeleiteten Bewegungs- und Zustandsprinzipien; kein privater Quellcode übernommen.

- Navigation: direkter logischer Ansichtswechsel, stabiler Selektor (260 ms), alle vier Seiten bleiben gemountet; inaktive Sektionen verborgen und nicht bedienbar. Galerie-, Filter- und Scrollzustand bleibt erhalten. Browser-Zurück/Vorwärts und Werk-Deep-Links.
- Bilderwand: erste 20 Werke mit Originalproportionen im HTML, danach eine kontinuierlich anwachsende zweite Wand. Der Banner ist der einzige absichtliche Schnitt. Geometrie aus Bildabmessungen, kürzeste Spalte zuerst, kein Neuverteilen vorhandener Werke beim Anhängen, Neuberechnung bei Breitenänderung. Keine dauerhafte Frame-Schleife.
- Werkansicht: natives viewportfüllendes Dialog-Top-Layer, durchgehender Bildtransport 340 ms / Rücklauf 240 ms, Opazität 200 ms. Bild wird nicht durch Popup-Kanten abgeschnitten. Unterbrechung über Animationsabbruch und Generationskennung; kein Warten auf Bild-Decoding vor dem Öffnen. Ausserhalb des sichtbaren Bildbereichs dezenter Fade. Reduced Motion überspringt Transport.
- Zoom: 1–4×, Doppeltipp, Zwei-Finger-Mittelpunkt, Pan, Tastatur +/−/0/Pfeile, Ctrl-/Cmd-Mausrad nur über dem Werk. Bei 1× kann vertikales Ziehen auf dem Bild den mobilen Dialog scrollen. Keine Haptik: im ruhigen Galerieerlebnis nicht notwendig.
- Linkkopie: stabiles Bedienelement, Erfolgsmarkierung ausschliesslich nach erfolgreicher Clipboard-Operation, manueller Fallback. Kein simuliertes Erfolgssignal.
- Bewusst nicht übernommen: radiale Produktionsnavigation, Scanner-/Kamera-Flows, dunkles App-Theme, schwere Filter, dauerhafte Canvas-Renderer und unnötige Bestätigungsdialoge.

Abnahme: 14 Geometrie-, Routing- und Zoom-Rechentests laufen vor jedem Vercel-Build; Bildbestand muss vollständig sein. Diese Tests sind keine Browser-, Gesten-, visuelle oder Hardware-Abnahme. Physische Mobile-Prüfung, tatsächliche Animationsdauer/Frame-Performance und Screenshotvergleich bleiben offen. Die ursprüngliche Website bleibt unverändert.
