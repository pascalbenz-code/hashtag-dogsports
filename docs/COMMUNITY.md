# Community: Architektur und Produktregeln

## Aktueller Umfang

Home zeigt Beiträge aus den eigenen Vereinen in chronologischer Reihenfolge mit den neuesten zuerst. Der Feed lädt jeweils 20 Beiträge und kann vor der Paginierung nach THS oder IBGH gefiltert werden. Der Cursor kombiniert den Veröffentlichungszeitpunkt mit der Beitrags-ID. Über Home und Profil lassen sich Vereine suchen, anlegen und öffnen. Die Namenssuche zeigt bis zu 50 Treffer. Nutzer können einem Verein direkt beitreten und ihn wieder verlassen.

Mitgliedschaft gehört zum Supabase-Konto, nicht zu einem einzelnen lokalen Hundeführerprofil. Ein Konto kann mehrere Profile verwalten und mehreren Vereinen beitreten. Das Freitextfeld `HandlerProfile.club` bleibt eine Stammdatenangabe und liefert nur Suchvorschläge. Es erteilt keine Zugriffsrechte und löst keinen automatischen Beitritt aus. Eine Community-Mitgliedschaft bestätigt keine offizielle Vereinsmitgliedschaft.

## Datenfluss und Zugriffsmodell

- Bestehende private Ergebnisse/Profile: unverändert Dexie → Sync → `dogsports_records`, ausschließlich Eigentümerzugriff.
- Gemeinsame Daten: direkt über den bestehenden authentifizierten Supabase-Client; keine zweite Benutzerverwaltung, keine lokale Community-Datenbank oder Offline-Schreibwarteschlange.
- `dogsports_clubs`: Name, Ort, Beschreibung, Ersteller, Zeitpunkt. Für angemeldete Nutzer auffindbar, nicht anonym.
- `dogsports_club_members`: zusammengesetzter Schlüssel `(club_id,user_id)`. Benutzer sehen und verwalten nur ihre eigene Mitgliedschaft.
- `dogsports_club_posts`: explizit veröffentlichte Zusammenfassung eines vollständigen THS- oder IBGH-Ergebnisses. Enthält Hundeführername, Hundename, Veranstaltung, Datum, Disziplin, Gesamtwert, Quellenänderungszeitpunkt, optionalen Beitragstext und Veröffentlichungszeitpunkt. Keine Geburtstage, Mitglieds-/Chip-/LU-Nummern, privaten Notizen oder vollständigen Ergebnis-/Profilobjekte.
- Feed-Lesen nur als aktuelles Vereinsmitglied; Veröffentlichen nur mit eigener `user_id` und Mitgliedschaft; Löschen nur durch Autor. Tabellen erlauben keine Updates. Doppelte Veröffentlichung desselben Ergebnisses je Konto/Verein wird durch Unique Constraint verhindert.
- Austritt entfernt über den Mitgliedschafts-Fremdschlüssel eigene Beiträge im betreffenden Verein. Private Ergebnisse bleiben erhalten. Andere Beiträge und Mitgliedschaften bleiben erhalten.
- Club-Erstellung und erster Beitritt laufen atomar über `dogsports_create_club` als SECURITY INVOKER mit RLS.

## Veröffentlichung und Aktualität

Jeder Beitrag erfordert explizite Auswahl von Verein und vollständigem Ergebnis sowie Zustimmung zur Veröffentlichung. Aktuelle und künftige Gruppenmitglieder sehen ihn. Private Ergebnisänderungen und -löschungen verändern den separat veröffentlichten Stand nicht. Zum Aktualisieren Beitrag zurückziehen und erneut teilen. Nachladen erfolgt beim Öffnen, beim Gruppenwechsel und über „Aktualisieren“; kein Realtime-Abonnement. Publizierte Ergebnisse sind Selbstauskünfte, keine serverseitig geprüften offiziellen Ergebnisse.

Der Feed zeigt Beiträge aus THS und IBGH in der Reihenfolge ihrer Veröffentlichung. Die Ergebnisauswahl nennt die Prüfungsstufe. Bei FCI-IBGH1, FCI-IBGH2 und FCI-IBGH3 übernimmt die App die manuell erfassten Gesamtpunkte in `total`. Die App und die Datenbank prüfen den Bereich von 0 bis 100 Punkten einschließlich der Grenzen. Entwürfe und Richterübungen bleiben privat.

## Direkt teilen und Benachrichtigungen

Bei vollständigen Ergebnissen beider Sportarten öffnet „Im Verein teilen“ in der Übersicht, der Liste und der Desktop-Tabelle einen Dialog mit Zusammenfassung und Vereinsauswahl. Die Vorschau zeigt Zielverein, sichtbare Felder und Empfängerkreis. Bei genau einem Verein wird dieser vorausgewählt. „Im Vereinsfeed veröffentlichen“ bestätigt die Veröffentlichung. „Speichern & im Verein teilen“ speichert zuerst lokal und öffnet denselben Dialog. Abbrechen oder fehlgeschlagenes Teilen verändert das gespeicherte Ergebnis nicht. Doppelte Veröffentlichungen bleiben durch den bestehenden Unique Constraint geschützt.

Die globale Glocke zeigt die Zahl ungelesener Meldungen sowie die letzten 50 Ereignisse. Server-Trigger erzeugen `post_created` und `member_joined`; bestehende Beiträge/Mitgliedschaften werden nicht rückwirkend gemeldet. Keine Meldungen für eigene Aktionen. RLS erlaubt Ereignisse nur aktuellen Mitgliedern und ab dem in der Mitgliedschaft gespeicherten Beitrittszeitpunkt. Ausgetretene Mitglieder verlieren den Zugriff. Zurückgezogene Beiträge entfernen ihr Ereignis über den Fremdschlüssel.

`dogsports_community_events` ist für Clients nur lesbar. Die Triggerfunktion liegt in `dogsports_private`, ist SECURITY DEFINER mit leerem Suchpfad und entzogenem Ausführungsrecht für API-Rollen, prüft `auth.uid() = new.user_id` und schreibt ausschließlich das zugehörige Ereignis. Kein privilegierter API-Endpunkt. `dogsports_notification_reads` speichert einen kontogebundenen Lesecursor; RLS schützt Lesen/Schreiben vor fremden Konten. „Alle als gelesen markieren“ bestätigt nur den geladenen Stand.

Aktualisierung alle 30 Sekunden bei sichtbarer App, bei Fokus/Rückkehr und nach lokalen Community-Aktionen. Offlinefehler werden in der Benachrichtigungsansicht angezeigt. Die Meldungen erscheinen nur in der geöffneten App. Die Implementierung liegt in `src/data/notifications.ts`, `src/hooks/useNotifications.ts` und `src/components/NotificationBell.tsx`. Den Dialog zum Teilen stellt `src/components/ShareResultDialog.tsx` bereit.

## Deployment und Prüfung

Additive Migration: `supabase/migrations/20261109202434_community_clubs.sql` (auf dem bestehenden Projekt angewendet). Keine neuen Umgebungsvariablen. Tabellenrechte werden zuerst vollständig entzogen und dann minimal für `authenticated` erteilt; RLS auf allen drei Tabellen. Keine Änderung vorhandener Stores, Backups oder Scoring-Regeln.

Benachrichtigungen: `supabase/migrations/20261109213230_community_notifications.sql` (angewendet). Zwei additive Tabellen, zwei Trigger und eine nicht öffentlich aufrufbare Triggerfunktion; keine neue Umgebungsvariable oder kostenpflichtige Integration.

Die Migration `supabase/migrations/20261226184306_allow_ibgh_club_posts.sql` erweitert die Disziplinen und prüft die IBGH-Gesamtpunkte. Sie lässt vorhandene Beiträge, Zugriffsrechte, Benachrichtigungen und den Schutz vor doppelten Beiträgen unverändert.

`src/domain/community.ts` prüft die Vollständigkeit mit `calculateScore` und stellt die freigegebenen Felder zusammen. `src/data/community.ts` übernimmt die API-Zugriffe. Die Oberfläche liegt in `src/components/Community.tsx` und `src/components/ShareResultDialog.tsx`. Die Tests in `community.test.ts`, `sportResults.test.ts` und `community.security.test.ts` prüfen die Beiträge und die Berechtigungen. Der Browsertest in `scripts/security-browser-check.mjs` prüft alle drei Wege zum Teilen.

## Spätere Erweiterungen (nicht implementiert)

Geschlossene Gruppen/Beitrittsfreigaben, verifizierte Vereinsadministratoren, Mitgliederverzeichnis, Moderation/Melden, Kommentare/Reaktionen, Medien und System-Push benötigen weitere Berechtigungen und Datenmodelle. Private Leistungsdaten bleiben unabhängig.
