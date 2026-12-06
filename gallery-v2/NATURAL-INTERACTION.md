# Galerie V3 – Natural Interaction

Ziel: Kunst zuerst, UI sekundär. Eigenständige Umsetzung mit aus der projektübergreifenden UI-Bibliothek abgeleiteten Bewegungs- und Zustandsprinzipien; kein privater Quellcode übernommen.

- Navigation: direkter logischer Ansichtswechsel, stabiler Selektor (260 ms), alle vier Seiten bleiben gemountet; inaktive Sektionen verborgen und nicht bedienbar. Galerie-, Filter- und Scrollzustand bleibt erhalten. Browser-Zurück/Vorwärts und Werk-Deep-Links.
- Bilderwand: erste 20 Werke mit Originalproportionen im HTML, danach eine kontinuierlich anwachsende zweite Wand. Der Banner ist der einzige absichtliche Schnitt. Geometrie aus Bildabmessungen, kürzeste Spalte zuerst, kein Neuverteilen vorhandener Werke beim Anhängen, Neuberechnung bei Breitenänderung. Keine dauerhafte Frame-Schleife.
- Werkansicht: natives viewportfüllendes Dialog-Top-Layer, durchgehender Bildtransport 340 ms / Rücklauf 240 ms, Opazität 200 ms. Bild wird nicht durch Popup-Kanten abgeschnitten. Unterbrechung über Animationsabbruch und Generationskennung; kein Warten auf Bild-Decoding vor dem Öffnen. Ausserhalb des sichtbaren Bildbereichs dezenter Fade. Reduced Motion überspringt Transport.
- Zoom: 1–4×, Doppeltipp, Zwei-Finger-Mittelpunkt, Pan, Tastatur +/−/0/Pfeile, Ctrl-/Cmd-Mausrad nur über dem Werk. Bei 1× kann vertikales Ziehen auf dem Bild den mobilen Dialog scrollen. Keine Haptik: im ruhigen Galerieerlebnis nicht notwendig.
- Linkkopie: stabiles Bedienelement, Erfolgsmarkierung ausschliesslich nach erfolgreicher Clipboard-Operation, manueller Fallback. Kein simuliertes Erfolgssignal.
- Bewusst nicht übernommen: radiale Produktionsnavigation, Scanner-/Kamera-Flows, dunkles App-Theme, schwere Filter, dauerhafte Canvas-Renderer und unnötige Bestätigungsdialoge.

Abnahme: 14 Geometrie-, Routing- und Zoom-Rechentests laufen vor jedem Vercel-Build; Bildbestand muss vollständig sein. Diese Tests sind keine Browser-, Gesten-, visuelle oder Hardware-Abnahme. Physische Mobile-Prüfung, tatsächliche Animationsdauer/Frame-Performance und Screenshotvergleich bleiben offen. Die ursprüngliche Website bleibt unverändert.

## Räumliche Galerie (Erweiterung)

Interaktionsreferenz: https://codepen.io/filipz/pen/dPPyJZX (Infinite Draggable Image Gallery). Der CodePen erzeugt räumliches Empfinden durch eine zweidimensional verschiebbare Oberfläche, nicht durch echte 3D-Geometrie. Die Galerie implementiert dieses Verhalten eigenständig mit Maus, Touch, Trackpad, Mausrad und Pfeiltasten. Zeitbasierte Dämpfung, begrenzter Impuls, virtualisierte sichtbare Kacheln, periodische Koordinaten und vollständige Originalproportionen. Keine Vignette, kein künstliches Filmkorn, kein WebGL, keine Fremdbibliothek. Kleine Filterresultate sind begrenzt statt endlos wiederholt. Bei Reduced Motion ist die normale Bilderwand die Standardansicht; die Raumansicht bleibt direkt ohne Trägheit bedienbar. Beim Öffnen friert die Kamera exakt auf der aktuellen Position ein, beim Schliessen bleibt diese erhalten. Der Partner-/Ausstellungsbanner steht unter der Raumansicht. 19 reine Rechentests insgesamt; reale Browser-Gesten und visuelle Prüfung bleiben erforderlich.

Zusätzliche Eingabeabsicherung: Pointer-Capture-Übergabe vom Werk zum Raum wird nicht als Gestenabbruch interpretiert; nur sichtbare Kacheln sind im Tab-Fokus; Shift-Mausrad verschiebt horizontal. Originale bleiben beim Flug verborgen und erscheinen bei Rückkehr wieder.

## V3.1 – Fullscreen

Die Raumansicht belegt die gesamte dynamische Viewportfläche ohne Seitenränder oder reservierte Header-/Footerhöhe. Navigation, Filter, Moduswahl und kompakte Ausstellungs-/Instagram-Verlinkung liegen als unabhängige Overlays darüber. Der normale Dokument-Scroll ist ausschliesslich in der Raumansicht gesperrt; Wand- und Textansichten behalten ihr normales Scrollverhalten. Die Wand-Scrollposition wird beim Moduswechsel gespeichert. Safe-Area-Ränder gelten nur für die Bedienoberflächen, nicht für die Galeriefläche. Keine Browser-Vollbildberechtigung oder neue Bibliothek erforderlich. Browser- und physischer Mobiltest noch offen.

## V3.2 – Transparent Gallery Dock

Ein einziger zentraler Dock am unteren Viewport-Rand (204 × 66 CSS-px) ersetzt Header, verstreute Filter und dauerhaften Banner. Drei direkte Aktionen: Werke, Entdecken (Suche, Filter, Raum/Wand, Mitte), Menü (Künstlername, Navigation, Sprache, letzter Ausstellungshinweis mit Instagram). Die ursprünglichen DOM-Bedienelemente werden verschoben statt dupliziert, dadurch bleibt ihre Logik erhalten. Keine gefüllten UI-Hintergründe, kein Backdrop-Blur, keine schwebenden Karten, nur Kapselkontur und kontrastierende Text-/Icon-Halos; die Gemälde und der neutrale Galerieträger bleiben unverändert. Menüs sind im geschlossenen Zustand hidden/inert; direkte Aktionen, 200-ms-Entfaltung ohne dauerhaften Frame-Takt, Escape und Aussenklick, Reduced Motion. Transparente Bedienelemente können über einzelnen kontrastreichen Werken visuell anspruchsvoll sein; reale Geräteabnahme bleibt offen.

## V3.3 – Lesbare UI-Oberflächen

Auf Nutzerkorrektur erhalten ausschliesslich die zentrale Pille und ihre geöffneten Menüs einen deckenden warmweissen Hintergrund (#f9f8f5), eine feine neutrale Kontur und einen statischen, zurückhaltenden Schatten. Die Text-/Icon-Halos entfallen. Aktive Bedienelemente werden mit #eae5dc hinterlegt. Keine Änderung der Bildwand, der Gemälde, des Gestenverhaltens oder der Animationslogik; kein Backdrop-Blur. Visuelle Browserprüfung weiterhin offen.
