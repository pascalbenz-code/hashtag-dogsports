# #Dogsports

**Design- und UI-Konzept für die Web-App**

Die Oberfläche folgt zwei Situationen im Hundesport. Beim Einstieg sollen Sportlerinnen und Sportler ihre Disziplin sofort erkennen. Am Platz müssen sie mit wenigen Blicken eine Zeit erfassen, einen Abzug prüfen oder den letzten Lauf vergleichen können. Deshalb prägt Sportfotografie den Einstieg. In der Arbeit mit Ergebnissen übernehmen Zahlen, Beschriftungen und klare Gruppen die Führung.

<!-- screen:login1440 -->

### Prioritäten der Analyse

Für Hierarchie, Typografie, Bildaufbau, Navigation und Interaktion haben die Human Interface Guidelines von Apple das größte Gewicht. WCAG 2.2 liefert messbare Kriterien für die Umsetzung im Browser. Wo eine visuelle Präferenz und die Lesbarkeit konkurrieren, gibt die Lesbarkeit den Ausschlag.

Die Analyse ist eine heuristische Prüfung des bestehenden Codes und der neuen Ansichten. Sie enthält keine Nutzungsstudie. Sämtliche Webmaße und Umbruchpunkte sind Entwurfsentscheidungen für #Dogsports. Apples native Punktgrößen lassen sich nicht pauschal in CSS-Pixel umrechnen.

## 01 · Lesbarkeit und Rhythmus

### Die bestehende Oberfläche

Einige Beschriftungen und Statusmarken lagen bei 0,55 bis 0,65 rem. Bei einer Basis von 16 Pixeln sind das rund 9 bis 10 Pixel. Große Laufweite, Versalien und Gewichte bis 900 erschwerten es, die wichtigsten Informationen vom übrigen Text zu unterscheiden. Auf kleinen Geräten kürzte die Navigation lange Begriffe ab. Das wiederholte Markenbanner verdrängte aktuelle Werte aus dem ersten sichtbaren Bereich.

### Schriftrollen

Apple nutzt abgestufte Textstile und unterstützt dynamische Schriftgrößen. Für die Web-App ergibt sich daraus eine kleine Skala in rem mit flexiblen Überschriften. Auf Apple-Geräten hat die Systemschrift Vorrang. Die in den Einstellungen gewählte Darstellung bleibt verfügbar. Auf anderen Plattformen steht Inter variabel und lokal bereit.

| Rolle | Größe bei 16 px Basis | Anwendung |
|---|---:|---|
| Seitentitel | 30–38 px | Eine klare Aufgabe pro Ansicht |
| Abschnitt | 24 px | Verlauf und Bestleistungen |
| Gruppentitel | 18 px | Zuordnung, Übungen, Kontodaten |
| Fließtext und Eingabe | 16 px | Lesen und direktes Bearbeiten |
| Aktion und Erklärung | 14–15 px | Feldnamen, Tasten und ergänzende Hinweise |
| Kompakte Information | 10,5–13 px | Navigation, Status und kurze Metadaten |
| Kennzahl | 32–56 px | Turnieranzahl und Gesamtwertung |

Die Überschriften verwenden etwa 1,18 Zeilenhöhe und leicht engere Laufweite. Fließtext erhält meist 1,5 Zeilenhöhe. Für Zeiten und Punkte bleiben Ziffernbreiten konstant. So lässt sich eine geänderte Wertung leichter mit der vorherigen vergleichen.

### Abstand und Form

Ein 4-Pixel-Grundraster verbindet kleine und große Gruppen. Zwischen Feldname und Eingabe liegen etwa 6–8 Pixel, zwischen verwandten Elementen 12–16 Pixel, innerhalb einer Karte meist 20 Pixel und zwischen Hauptabschnitten 24 Pixel. Die Außenränder wachsen von 16 auf 32 Pixel. Die Inhaltsbreite endet bei 68 rem, die kompakteren Profil-, Cloud- und Richteransichten bei 48 rem.

Einzeilige Felder, Auswahllisten und Schaltflächen haben die Kapselform der Navigation. Mehrzeilige Eingaben und eingebettete Bereiche erhalten 16 Pixel Radius, Karten 24 Pixel und Dialoge 30 Pixel. Einzelne Symbolaktionen sitzen in Kreisen. So bleibt die Form auch bei unterschiedlichen Textlängen erkennbar.

## 02 · Markenfarben und Material

Die sechs Farben des bisherigen Banners bleiben erhalten. Ihre Rolle richtet sich nach dem Untergrund und der Bedeutung eines Elements. Zusätzliche neutrale Abstufungen strukturieren die Flächen. Die 60/30/10-Regel steuert das visuelle Gewicht je Ansicht. Rund 60 Prozent entfallen auf den neutralen Grund, rund 30 Prozent auf die blaugrauen Glasflächen und rund 10 Prozent auf die Akzente Hauptblau und Cyan. Dabei zählen Fotos und wechselnde Nutzerdaten als Inhalt. Die Anteile sind Gestaltungsrichtwerte. Rot kennzeichnet ausschließlich Löschen und Fehler. Positive Qualifikationen, ungelesene Mitteilungen und Offline-Hinweise verwenden eigene Farbrollen.

<!-- colors -->

| Markenfarbe | Hex | Rolle |
|---|---|---|
| Anthrazit | #111212 | Haupttext, Schrift auf Blau und Wertungsfläche |
| Weiß | #FEFEFE | Helle Karten und helle Schrift auf dunklem Grund |
| Stahlblau | #1776A7 | Links, Fokus und Diagrammlinie im Hellmodus |
| Hauptblau | #31ABE4 | Primäraktion und Markenakzent |
| Cyan | #59D3F9 | Hervorhebung auf Fotos und dunklen Flächen |
| Neutralblau | #A2C0CE | Sekundärtext im Dunkelmodus |

### Was der Kontrast entscheidet

Die Werte beruhen auf der relativen sRGB-Luminanz. Der Quotient ergibt sich aus der helleren Luminanz plus 0,05 geteilt durch die dunklere Luminanz plus 0,05. WCAG 2.2 AA verlangt für normalen Text mindestens 4,5 zu 1 und für großen Text mindestens 3 zu 1.

| Vordergrund auf Hintergrund | Verhältnis | Entscheidung |
|---|---:|---|
| Weiß auf Hauptblau | 2,58 zu 1 | Für normalen Text verwerfen |
| Anthrazit auf Hauptblau | 7,22 zu 1 | Primäre Aktion |
| Stahlblau auf Weiß | 4,97 zu 1 | Links und interaktive Beschriftungen |
| Cyan auf #1B1E20 | 9,66 zu 1 | Aktion im Dunkelmodus |
| Neutralblau auf #1B1E20 | 8,75 zu 1 | Ergänzende Informationen |

### Liquid Glass in der gesamten App

Die Lichtkante, die blauen Akzente und die aktive Kapsel der Navigation verbinden Anmeldung, Modulauswahl, THS, IBGH, Profile, Cloud, Einstellungen und Community. Drei Ebenen bestimmen die Wirkung.

- **Dialoge und schwebende Leisten** zeichnen den Inhalt dahinter weich. Die stärker getönte Dialogfläche hält längere Texte gut lesbar. Meldungen zum Backup verwenden denselben Dialograhmen wie Teilen und Benachrichtigungen.
- **Karten und Tabellen** lassen den ruhigen Farbverlauf der Seite durchscheinen. Ein feiner Rand und ein flacher Schatten trennen Gruppen. Lange Listen benötigen keinen eigenen Weichzeichner pro Zeile.
- **Felder und Eingaben** wirken leicht eingelassen. Beim Bearbeiten markieren ein blauer Ring und eine deckende Fläche den Fokus. Große Wertungen behalten ihren dunklen Hintergrund und tabellarische Ziffern.

Bei reduziertem Transparenzeffekt oder erhöhter Kontrastpräferenz erhalten die Flächen deckende Farben. Auch ohne Unterstützung für Weichzeichnung bleiben schwebende Leisten und Dialoge deckend. Statusangaben wie „Entwurf“ oder „Vollständig“ sind ausgeschrieben.

## 03 · Einstieg und Orientierung

<!-- screen:start1280 -->

### Bildsprache

Die drei KI-generierten Motive zeigen Sprung, Fußarbeit und Slalom bei ähnlichem Seitenlicht. Bei der Sportwahl ergänzt jedes Motiv eine Textbezeichnung. Die technischen Schaubilder der Parcours bleiben erhalten. Ihre Markierungen müssen zu den bewertbaren Positionen passen.

### Anmeldung

Auf dem Desktop belegt das Foto 51 Prozent des Inhaltsbereichs. Die Anmeldekarte ist bis zu 31,5 rem breit. Bis einschließlich 800 Pixel überlappt sie den unteren Bildrand. Im Hilfedialog lassen sich Systemdarstellung, Hellmodus oder Dunkelmodus auswählen. Der Bildwechsel erfolgt bewusst per Taste, ohne Zeitdruck. Die Hilfe öffnet einen nativen Dialog. Formulare für Registrierung, Anmeldung und Rücksetzung übernehmen die eingegebene Adresse. Das Passwort wird beim Wechsel verworfen.

### Navigation

Die fünf Ziele behalten nach der Anmeldung ihre Position. Von links nach rechts stehen Home, Richter, Erstellen, Ergebnisse und Profil. Home führt im Sportbereich zur jeweiligen Übersicht. Der Markenname führt zur Modulauswahl. Auf der Startseite fragt die App bei mehreren passenden Sportbereichen nach, welches Modul geöffnet werden soll. „Ergebnisse“ fasst Liste und Statistik zusammen. Im IBGH-Modul verweisen die vorbereiteten Bereiche auf den verfügbaren Leistungsrichter.

Die Umsetzung orientiert sich an Nielsens Prinzipien der sichtbaren Systemrückmeldung, des Wiedererkennens und der Benutzerkontrolle. Jedes Symbol trägt ein sichtbares Textlabel. Die blaue Kapsel markiert das aktive Ziel zusätzlich zu `aria-current="page"`. Ein X beendet einen Ablauf oder schließt einen Dialog. Ein Pfeil nach links führt eine Ansicht oder einen Schritt zurück. Eine Lupe zeigt die Suche, das Zahnrad öffnet Einstellungen und die Glocke die Mitteilungen.

Unter 71 rem schwebt die Leiste über dem unteren Bildschirmrand. Schritttasten und Speichern bleiben darüber erreichbar. Dialoge öffnen sich im unteren Bildschirmbereich. Auf breiten Bildschirmen sitzt die Leiste mittig in der Kopfzeile.

Eine Rechtsgeste ab den ersten 24 CSS-Pixeln am linken Rand führt bei mindestens 72 Pixeln Weg zum vorherigen Schritt oder zur vorherigen Ansicht. Am Seitenanfang löst Herunterziehen um mindestens 88 Pixel beim Loslassen einen neuen Datenabgleich aus. Offene Eingaben bleiben im aktuellen Formular. Systemgesten des Browsers können Vorrang haben. Formfelder, Dialoge, Schaltflächen, Tabellen und Diagramme lösen keine dieser Gesten aus.

Bei der Ergebniserfassung zeigt die aktive Kapsel auf kleinen Bildschirmen Nummer und Namen des Schritts. Die anderen Schritte bleiben als nummerierte Tasten erreichbar. Auch Profilarten, Vereinsansichten und Prüfungsstufen nutzen die blaue Auswahlkapsel. Die Beschriftung bleibt dort für alle Optionen sichtbar.

## 04 · Erfassen und auswerten

<!-- screen:dashboard1280 -->

### Dashboard und Verlauf

Die THS-Übersicht beginnt mit der Erfassung und den wichtigsten Summen. Bestleistungen erscheinen erst mit einem vollständigen Ergebnis. Für den Vergleich zählt die Disziplin des jüngsten vollständigen Eintrags. Die Hauptaktion im Dashboard öffnet die Ergebniserfassung.

Die Kurve zeigt einzelne Messpunkte. Eine gestrichelte Linie und ein Zahlenwert kennzeichnen den Mittelwert. Unter der Grafik stehen die Werte aufklappbar mit Datum und Turnier bereit. Eine statistische Schätzung ist als Prognose bezeichnet. Die mobile Ergebnisliste gruppiert die Angaben pro Turnier. Große Bildschirme bieten die vollständige horizontal scrollbare Tabelle.

### Wertung und Korrektur

Beim digitalen Leistungsrichter steht die laufende Summe neben der Prüfungsstufe oder direkt darunter. Die Stufen bilden eine zusammenhängende Auswahl. Jede Übung trennt Kriterien, Hinweise und Eingaben. Wer eine Regel nachlesen muss, kann sie direkt am betreffenden Kriterium öffnen. Im IBGH-Dashboard führt die Hauptaktion zum Leistungsrichter. Noch nicht verfügbare IBGH-Bereiche bleiben gekennzeichnet.

## 05 · Mobile Bedienung und Prüfung

<!-- phones -->

### Interaktion im Browser

Für Tippflächen gilt eine Mindestgröße von 44 × 44 CSS-Pixeln. Bei Kontrollkästchen gehört die zugehörige Beschriftung zur aktiven Fläche. Die Anmeldung nutzt 54 Pixel hohe Felder. Bei sehr schmalen Geräten lassen sich die Parcoursgrafiken horizontal verschieben. Apples verbreitete Empfehlung von 44 × 44 pt für iOS dient als Orientierung. WCAG 2.2 unterscheidet beim AA-Kriterium 2.5.8 eine Mindestgröße von 24 × 24 CSS-Pixeln mit Ausnahmen und beim AAA-Kriterium 2.5.5 die erweiterte Größe von 44 × 44 CSS-Pixeln.

Sichtbarer Tastaturfokus, dauerhaft sichtbare Feldnamen, Passwortanzeige und passende Autovervollständigung helfen bei der Eingabe. Das Systemfarbschema steuert Hell- und Dunkelmodus. Reduzierte Bewegung deaktiviert CSS-Übergänge und Animationen. Bilder und Schrift sind im PWA-Cache enthalten.

### Backup importieren

Bei gleichen IDs ist „Vorhandene überspringen“ die hervorgehobene Option. „Vorhandene ersetzen“ überschreibt die übereinstimmenden Datensätze. Beide Optionen übernehmen neue Datensätze. „Abbrechen“ und Escape beenden die Auswahl ohne Import. Nach Abschluss zeigt die App die Anzahl neuer, ersetzter und übersprungener Einträge.

### Löschen durch Gedrückthalten

Löschaktionen verwenden den gemeinsamen `HoldToConfirmButton`. Die Taste zeigt die Haltedauer und den Fortschritt direkt an. Nach 1,2 Sekunden ununterbrochenem Halten führt sie die Aktion einmal aus. Das funktioniert mit Finger, Stift, Maus, Eingabe- und Leertaste. Wer früher loslässt, aus der Taste herauszieht, Escape drückt oder das Fenster wechselt, bricht ab.

Das gilt für Datensätze, aktuelle Eingaben, beide Profilarten, einzelne Detailfehler, das Zurücksetzen der Richterbewertung, das Zurückziehen von Beiträgen und den Vereinsaustritt. Beim Austritt weist die Vereinsseite auf die Entfernung der geteilten Beiträge hin. Der Löschschutz für Profile, die in Ergebnissen verwendet werden, bleibt bestehen.

„Rückgängig“ erscheint für acht Sekunden. Ergebnisse und Profile behalten beim Wiederherstellen ihre ID und ihren Erstellungszeitpunkt. Ein neuer Änderungszeitpunkt sorgt für den Cloud-Abgleich. Ein bestehender Eintrag oder eine geänderte Kontobindung verhindert das Überschreiben. Bei Formularen und Bewertungen gilt das Angebot bis zur nächsten Eingabe oder bis zum Verlassen der Ansicht. Ein Beitrag oder eine Mitgliedschaft wird erst nach Ablauf der Frist oder Verwerfen der Meldung serverseitig entfernt. Das Schließen der App vor Ablauf kann die Aktion abbrechen.

### Qualitätssicherung

Die Browserprüfung mit Chromium umfasst 320, 390, 768, 1024, 1280 und 1440 Pixel breite Ansichten je nach Bildschirm. Für die geschützten Bereiche setzt der lokale Browser-Test synthetische Sitzungen und simulierte Supabase-Antworten ein. Die gezeigten Werte stammen aus Testdaten. Die echte Anmeldung und die Synchronisierung mit Supabase wurden mangels Projektkonfiguration nicht live geprüft.

## 06 · Quellen und Pflege

### Apple als gestalterische Hauptreferenz

- [Human Interface Guidelines · Typography](https://developer.apple.com/design/human-interface-guidelines/typography) und [Layout](https://developer.apple.com/design/human-interface-guidelines/layout) für Schriftrollen, Hierarchie, flexible Flächen und Sicherheitsabstände.
- [Color](https://developer.apple.com/design/human-interface-guidelines/color) und [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode) für bedeutungsbezogene Farbrollen auf hellen und dunklen Flächen.
- [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) und [Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) für die Trennung von Navigation und Inhalt sowie stabile Ziele.
- [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) und [UI Design Dos and Don’ts](https://developer.apple.com/design/tips/) für Aktionshierarchie, Lesbarkeit und Bedienflächen.

### Usability-Heuristiken

- [Jakob Nielsen · 10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-usability-heuristics/) für erkennbare Navigation, Rückmeldung und Fehlervermeidung.

### Webstandards als Prüfkriterien

- [WCAG 2.2 · Kontrast](https://www.w3.org/TR/WCAG22/#contrast-minimum), [Textvergrößerung](https://www.w3.org/TR/WCAG22/#resize-text) und [Reflow](https://www.w3.org/TR/WCAG22/#reflow).
- [Sichtbarer Fokus](https://www.w3.org/TR/WCAG22/#focus-visible), [nicht verdeckter Fokus](https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum) sowie [Mindestgröße](https://www.w3.org/TR/WCAG22/#target-size-minimum) und [erweiterte Zielgröße](https://www.w3.org/TR/WCAG22/#target-size-enhanced).

**Quellenstand.** Die Arbeitsumgebung blockierte die direkten Abrufe mit HTTP 403. Die Zuordnung beruht auf bekannten Inhalten dieser Leitfäden. Die Links dienen dem Nachlesen. Die aktuelle Fassung der Veröffentlichungen konnte nicht live abgeglichen werden.

### Umsetzung im Projekt

Die zentralen Farbrollen, Textstile und Layouts liegen in `src/index.css`. `src/glass.css` definiert die gemeinsamen Glasflächen, Eingabefelder und Auswahlzustände. Die Navigation in `src/module-navigation.css` und der Einstieg in `src/access.css` verwenden dieselben Variablen. Gemeinsame Karten und Schaltflächen liegen in `src/components/ui`. Änderungen an Eingabefeldern immer auch im Richterformular und mit langen deutschen Namen prüfen. Neue lokale Medientypen müssen in die Cache-Regeln in `vite.config.ts` aufgenommen werden.

**Offene Prüfungen vor einer Freigabe.** Auf realen iPhones in Safari und als installierte PWA testen, einschließlich Bildschirmtastatur, VoiceOver und großer Schrift. Die Kontraststichprobe und die Browserchecks sind keine vollständige WCAG-Konformitätsprüfung.
