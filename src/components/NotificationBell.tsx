import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import type { useNotifications } from "../hooks/useNotifications";
import { Card } from "./ui/card";
import { Button } from "./ui/button";

export function NotificationBell({ unread, active, onClick }: {
  unread: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`header-cloud-button notification-bell ${active ? "active" : ""}`}
      aria-label={`Benachrichtigungen öffnen, ${unread} ungelesen`}
      aria-pressed={active}
      onClick={onClick}
    >
      <Bell aria-hidden="true" />
      {unread > 0 && <span className="notification-count" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
    </button>
  );
}

export function Notifications({ notifications, openFeed }: {
  notifications: ReturnType<typeof useNotifications>;
  openFeed: () => void;
}) {
  const { data, error, busy, refresh, markAllRead } = notifications;
  const [unreadOnly, setUnreadOnly] = useState(false);
  const events = unreadOnly ? data.events.filter(event => event.created_at > data.cursor) : data.events;
  useEffect(refresh, [refresh]);
  return (
    <Card className="space-y-4" aria-labelledby="notifications-title">
      <h2 id="notifications-title">Benachrichtigungen</h2>
      <p className="text-sm text-muted">
        Neuigkeiten aus deinen Vereinen. Aktualisierung alle 30 Sekunden,
        solange die App sichtbar ist.
      </p>
      {error ? <p role="alert">{error}</p> : null}
      <div className="community-tabs" role="group" aria-label="Benachrichtigungen filtern">
        <button type="button" className={!unreadOnly ? "active" : ""} aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>Alle</button>
        <button type="button" className={unreadOnly ? "active" : ""} aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>
          Ungelesen ({data.unread})
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={refresh}>
          Aktualisieren
        </Button>
        <Button
          size="sm"
          disabled={busy || !data.unread || !data.events.length}
          onClick={markAllRead}
        >
          Alle als gelesen markieren
        </Button>
      </div>
      {!events.length ? (
        <p>
          {unreadOnly ? "Keine ungelesenen Meldungen." : "Noch keine Neuigkeiten. Neue Beiträge und Beitritte erscheinen hier ab deinem Vereinsbeitritt."}
        </p>
      ) : (
        <ul className="space-y-3">
          {events.map((n) => (
            <li key={n.id} className="glass-inset p-3">
              <p className="font-bold">
                {n.dogsports_clubs.name}{" "}
                {n.created_at > data.cursor ? "· Ungelesen" : ""}
              </p>
              <p>
                {n.kind === "post_created"
                  ? "Ein neues Ergebnis wurde im Verein geteilt."
                  : "Ein neues Mitglied ist dem Verein beigetreten."}
              </p>
              <time className="text-sm text-muted" dateTime={n.created_at}>
                {new Date(n.created_at).toLocaleString("de-DE")}
              </time>
              <Button
                size="sm"
                variant="ghost"
                onClick={openFeed}
              >
                Zum Vereinsfeed
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">
        Die letzten 50 Meldungen. Eigene Aktionen werden nicht gemeldet.
      </p>
    </Card>
  );
}
