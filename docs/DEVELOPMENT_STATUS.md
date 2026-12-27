# Entwicklungsstand

Stand nach der Modulfusion, Branch `feature/ui-ux-modernization`. Die konkrete Produktionszuordnung ist in Git- und Vercel-Deployment-Historie zu prüfen. Der Branch ist noch nicht als Merge nach `main` dokumentiert.

## Implementiert

- Anmeldungspflicht über Supabase mit E-Mail/Passwort, Registrierung, Passwort-Reset/-Änderung und vollständigem Auth-Gate.
- Offline-First-Dexie-Speicherung plus benutzergebundener Supabase-Sync, RLS, Tombstones, Konfliktauflösung und sichtbarer Sync-Status.
- THS und IBGH nutzen gemeinsame Hundeführer- und Hundeprofile. In Ergebnissen verwendete Profile sind vor Löschung geschützt.
- THS-Erfassung und Bearbeitung für VDH-VK1/2/3, VDH-S-VK, VDH-HL und VDH-DK einschließlich Entwürfen, dreistufigem Wizard, Leinen-/1000-m-Sonderdaten, Gesamtpunkten und Qualifikationen.
- Optionale Detailfehler für Hürde, Slalom und Hindernis mit exakten Referenzgrafiken, interaktiven Treffern, Rotmarkierung und Summenabgleich.
- JSON-Backup/Restore, Legacy-Migration und CSV-Export.
- THS-Ergebnisliste mit Filtern; Statistik/Diagramm für vollständige Ergebnisse.
- Digitaler Leistungsrichter THS und IBGH mit Übungen, Detailkriterien, festen/manuellen Abzügen, Nullwertungen und Wertungstexten.
- FCI-IBGH1/2/3 einschließlich der fünf IBGH3-Varianten im Leistungsrichter.
- PWA-Installation/Offline-Assets, responsive mobile UI, System-/Hell-/Dunkel-Theme, Feedback-Center, Zurücknavigation und „Eingaben löschen“.
- Richtungsabhängige CSS-Seitenübergänge, Browser-Zurück und begrenzte horizontale Wischsteuerung ohne Editor-/Diagramm-/Tabellenkonflikte.
- Einheitliche Leistungsrichteranzeige: Fehlerwerte als `FP`, erreichte Werte und Abzüge als `Punkte`, deutsche Dezimaldarstellung ohne unnötige Nachkommastellen.
- CI mit Node 24, Abhängigkeitsprüfung, Tests, Lint und Build.
- Gemeinsame Oberfläche für THS und IBGH mit Vereinsfeed auf Home und Sportauswahl innerhalb der Fachansichten. Persönliche Übersicht und Bestleistungen sind unter Ergebnisse abrufbar.
- FCI-IBGH1/2/3 mit manueller Punktzahl im gemeinsamen Ergebnisformular, separaten Entwürfen, Speicherung, Bearbeitung, Backup und Statistik pro Stufe.

## Letzte relevante Änderungen

Phase B aus dem UI/UX-Audit auf `dd4f493` trennt Neuanlage, lokale Bearbeitungsentwürfe und gespeicherte Datensätze. Bei einer zwischenzeitlichen Änderung wählt der Nutzer zwischen der aktuellen Version und dem eigenen Entwurf. Dezimalstellen in manuellen Fehlerpunkten bleiben erhalten. Lokale Speicherung, offene Änderungen und der letzte Cloud-Abgleich werden getrennt angezeigt. Laufende Richterwertungen bleiben während der Sitzung beim Tabwechsel verfügbar.

Die Ergebnisliste rendert je Bildschirmgröße eine Darstellung mit zunächst 40 Treffern und erhält Filter und Position bei der Rückkehr. Die Desktop-Tabelle bietet einen Bearbeiten-Button. Profil-Tabs unterstützen Pfeiltasten. Halteaktionen bieten zusätzlich einen Bestätigungsdialog. Prognosen erscheinen als eigene Diagrammreihe. Der Vereinsfeed lässt sich nach Sportart filtern. Die Teilen-Vorschau nennt den Zielverein, Benachrichtigungen lassen sich auf ungelesene Ereignisse einschränken.

Vollständige IBGH-Ergebnisse lassen sich nach Bestätigung aus dem Vereinsfeed, der Ergebnisübersicht, der Liste oder beim Speichern teilen. Die Supabase-Migration `20261226184306_allow_ibgh_club_posts.sql` wurde angewendet. Sie erlaubt FCI-IBGH1/2/3 mit 0 bis 100 Punkten. Bereits gespeicherte Ergebnisse werden durch die Migration nicht veröffentlicht.

Die Modulfusion ersetzt die früheren Modulkacheln durch eine Sportauswahl im aktuellen Tab. Die Kopfzeile zeigt #Dogsports und nur für Benachrichtigungen, Cloud und Einstellungen einen Zurück-Pfeil. Die Prüfung umfasst 401 Tests in 47 Dateien, Lint, Produktionsbuild und beide Chromium-Tests mit simulierten Cloud-Daten. Der Test für den Editor prüft zusätzlich zu den 20 THS-Neuanlagen und Änderungen den Sportwechsel im Formular, getrennte Entwürfe und die IBGH-Statistik nach dem Speichern.

2026-11-16: Modulauswahl verwendet die beiden unveränderten PNG-Originalgrafiken aus dem bereitgestellten Archiv als nebeneinander liegende THS-/IBGH-Buttons. Kopfzeilen innerhalb der Module zeigen nur den Modulnamen; die bisherigen zusätzlichen Tabtitel entfallen. Beide Bilder sind im PWA-Precache enthalten. Keine Datenmigration oder fachliche Änderung. Browser-Harnesses verwenden zugängliche Buttonnamen statt des früheren Kacheltexts; der Security-Harness prüft zusätzlich Bildladen, Seitenverhältnis und Anordnung bei 320/390/640/1280 Pixeln sowie die Kopfzeilen aller fünf Tabs beider Module. Geprüft: 373 Tests in 45 Testdateien, Lint, Produktions-Build und vollständiger Security-Browser-Harness erfolgreich; keine CSP-/Laufzeitfehler im erfolgreichen Durchlauf. Mobile/Desktop- und Hell-/Dunkel-Ansichten visuell geprüft. Ein einmaliger Timeout beim Antippen einer Ergebniskarte nach Rückwärtswischen trat im ersten Browserdurchlauf auf; im erneuten vollständigen Durchlauf war er nicht reproduzierbar, die Wischlogik wurde nicht geändert.

2026-11-14: THS-Editor-Bug behoben: „Weiter“ in Schritt 2 konnte durch Wiederverwendung des Button-DOM-Elements als Submit ungewollt speichern und die Maske leeren. Getrennte React-Keys und unterbundene native Weiter-Standardaktion verhindern dies; die mobile Aktionsleiste darf umbrechen. Der neue isolierte Browser-Harness (`npm run test:browser:ths`) prüft 20 Neuanlagen und alle 20 nachträglichen Bearbeitungen über sechs Disziplinen, Gesamtwerte, Aufstiege und aktuelle Jahresflags, erhaltene IDs/Detailfehler, keine Schreibzugriffe bei Schrittwechsel, Persistenz nach Neuladen und Desktop-Tastaturbedienung. Die beiden gemeldeten Turniere sind zusätzlich mit synthetischen Profilen nachgestellt. Aktueller Stand einschließlich `f0bea4d`: 373 Tests in 45 Testdateien, Lint, Build und beide Browser-Harnesses erfolgreich; keine Laufzeit-/CSP-Fehler. Keine Datenmigration oder Änderung fachlicher Regeln. Ursache und Sollwertmatrix: `docs/THS_EDITOR_REGRESSION.md`.

2026-11-14: Meisterschaftszeiträume 2025–2027 in den drei THS-Qualifikationsdateien ergänzt. Anzeige ausschließlich als Jahresflag, Zeitraumprüfung am Veranstaltungsdatum mit eingeschlossenen Grenzen. DHV: Verbandsmeisterschaft im jeweiligen Kalenderjahr. Kumulative Leistungsbedingungen bleiben erhalten, Zeiträume werden unabhängig geprüft. Technische Kennungen und bestehende Filter bleiben erhalten; Erfolgsrückmeldungen unterscheiden zusätzlich das Meisterschaftsjahr. Bestehende Ergebnisse werden beim Laden automatisch nach den neuen Zeiträumen ausgewertet; durch einen Wiederöffnungstest abgesichert, ohne Datensatz- oder Sync-Änderung. Keine Datenmigration. Geprüft: 373 Tests in 45 Testdateien, Lint und Produktions-Build erfolgreich. Details: `docs/THS_RULE_CONFIGURATION.md`.


2026-11-14 (Commit `2593669`, veröffentlicht): THS-Aufstiegsbedingungen und swhv-/dhv-/VDH-Qualifikationsbedingungen einschließlich Flag-Text, Farbe, Veranstaltungsarten und kumulativer Vergabe in vier typisierte Konfigurationsdateien unter `src/domain/thsRules/` ausgelagert. Gemeinsame Auswertung in `scoring.ts`; bestehende Schwellen, Daten und technische IDs unverändert. Pflege und Deployment-Verhalten: `docs/THS_RULE_CONFIGURATION.md`. Geprüft: 331 Tests in 43 Testdateien, Lint und Produktions-Build erfolgreich; zusätzliche Grenzwert-, Veranstaltungsart-, Kumulations-, Flag- und Unvollständigkeitstests sowie Nachweis der direkten Konfigurationsanwendung.

2026-11-10: Dashboard-Modulkacheln in Einstellungen konfigurierbar (Standard alle, Speicherung pro Konto/Gerät). Freunde-Einladung per nativem Share-Menü mit Kopier-/manuellem Fallback in Community und Einstellungen. Zentrale sechsstellige Benutzer-/Hunde-/Vereinskennungen mit Bestandsmigration, stabilen technischen IDs und RLS; Anzeige in Einstellungen/Profilen/Vereinsseiten, Suche nach Vereins-ID. Migration `20261110053503_public_identifiers.sql` angewendet. Details und die ausdrücklich dokumentierte sechsstellige Konvention: `docs/PERSONALIZATION_AND_IDS.md`.

Direktes Teilen: Aktion an vollständigen Ergebnissen (Dashboard, Ergebnisliste/-tabelle), zusätzlich „Speichern & im Verein teilen“ in Schritt 3. Gemeinsamer Dialog mit Vereinsauswahl und expliziter Veröffentlichung. Globale Benachrichtigungsglocke für neue Vereinsbeiträge/Beitritte mit serverseitigen Ereignissen, kontogebundenem Lesecursor und 30-Sekunden-Abfrage bei sichtbarer App. Keine System-Pushs. Additive Migration `20261109213230_community_notifications.sql`; Details in `docs/COMMUNITY.md`.

Prüfung dieser Erweiterung: 308 Tests, Lint und Build erfolgreich. Mobiler Browser-Harness prüft Direktteilen, Speichern mit anschließendem Teilen, sichtbaren Fehler bei fehlgeschlagenem Teilen bei weiterhin gespeichertem Ergebnis, Lesestatus nach Neuladen sowie bestehende Navigation/Community-Abläufe; keine CSP- oder Laufzeitfehler.

Community-Erweiterung: globale Navigation, Vereinssuche/-anlage, Vereinsseiten, offener Beitritt/Austritt und Mitgliederfeed. Vollständige THS-Ergebnisse können nach expliziter Zustimmung als Zusammenfassung geteilt und zurückgezogen werden. Additive Supabase-Migration für drei RLS-geschützte Tabellen, atomare Vereinserstellung. Details und verbleibende Grenzen: `docs/COMMUNITY.md`. Geprüft mit 305 Unit-/Datenbanktests und mobilem Browser-Harness einschließlich Erstellung, Teilen, Zurückziehen, Austritt und Wiederbeitritt.

Commit `28fc5ac` modernisierte die Oberfläche ohne beabsichtigte Fachlogikänderung:

- einheitliche Design-Tokens und manuelle Theme-Auswahl;
- progressiver Ergebnis-Wizard mit Wischsteuerung und Wiederaufnahme;
- Feedback-Ereignisse für CRUD, Profile, persönliche Bestleistungen und Qualifikationen;
- besser lesbare Zahlen im Leistungsrichter;
- theme-fähige Diagramme; sichtbare Steigungs-/Trendanzeige entfernt;
- Import/Export nach unten verschoben und PWA-Asset-Precache erweitert.

Änderungen vom 2026-11-09:

- App-Swipes für logisch zusammenhängende Top-Level-Ansichten; Rand-, Formular-, Tabellen-, Diagramm- und Dialoginteraktionen sind geschützt;
- direkter visueller Gestenversatz, Rückfederung und richtungsabhängige 220-ms-Übergänge;
- Browser-History für Module, Tabs und globale Panels;
- richtungsabhängige Wizard-Schrittanimation bei unveränderter Entwurfssicherung;
- zentrale `MeasurementValue`-Darstellung für `0 FP`, `7 FP`, `55 Punkte`, `−7 Punkte` und Dezimalwerte.

Die aktuelle Prüfung nach Integration des Security-Audits umfasst 38 Testdateien mit 296 Tests, einen produktiven Dependency-Audit ohne Befund, warnungsfreies Lint, einen erfolgreichen Produktions-Build sowie den Browser-Security-Harness ohne CSP- oder Laufzeitfehler.

## Bekannte Fehler und Grenzen

Keine reproduzierbaren Laufzeitfehler sind für den dokumentierten Stand bekannt. Folgende funktionale Grenzen sind verifiziert:

- Leistungsrichter-Sitzungen werden weder gespeichert noch Profilen/Ergebnissen zugeordnet und stellen kein offizielles Prüfungsergebnis dar.
- IFH wurde absichtlich vollständig entfernt. `VITE_MAPTILER_KEY` in `.env.example` ist ungenutzt.
- Apple-Anmeldung ist nicht implementiert.
- Fachliche Originalquellen und Regelversionen fehlen im Repository; regelweise Provenienz ist nicht umgesetzt.
- `src/App.tsx` bündelt viele Ansichten und ist entsprechend groß; Umbauten bergen Regressionsrisiko.
- `README.md` enthält teilweise ältere UI-Beschreibungen und ist nicht die maßgebliche Übergabedokumentation.
- Vercel Deployment Protection war beim letzten Test aktiv; automatisierte Browserzugriffe benötigen geeignete Authentifizierung.

## Offene Aufgaben

Priorisiert, aber nicht automatisch autorisiert:

1. Aktuellen Branch prüfen und bewusst nach `main` mergen; Produktion danach erneut testen.
2. Fachliche Primärdokumente versionieren oder extern eindeutig referenzieren und Regel-Metadaten ergänzen.
3. Leistungsrichter-Persistenz und Übernahme in Ergebnisse nur nach geklärtem fachlichem Status entwerfen.
4. `App.tsx` schrittweise in Screens/Feature-Module zerlegen; Navigation und Berechnungen unverändert lassen.
5. Veraltete README-Aussagen mit dieser Dokumentation abgleichen.
6. Ungenutzte MapTiler-Konfiguration nach Bestätigung entfernen.

IFH, GPS/Karten und Apple OAuth sind keine aktiven Aufgaben. Sie benötigen einen neuen ausdrücklichen Auftrag.

## Empfohlener Ablauf für die nächste Session

1. `AGENTS.md` und die drei Dokumente lesen.
2. `git status`, aktuellen Branch/Commit und Abweichungen zu `main` prüfen.
3. Betroffene Domänendateien und Tests als letzte Wahrheit lesen.
4. Vor Fachänderungen Quelle, erwartete Grenzfälle und Datenmigration klären.
5. Gezielt implementieren, Tests ergänzen, anschließend `npm test`, `npm run lint`, `npm run build` ausführen.

## Noch fehlende Informationen

- Autoritative, versionierte Regelwerke für THS und IBGH samt Seiten-/Versionsbezug.
- Entscheidung, ob und wann der Feature-Branch nach `main` übernommen wird.
- Gewünschter langfristiger Umfang der IBGH-Ergebnisverwaltung.
- Ob Deployment Protection in Produktion beibehalten werden soll.
