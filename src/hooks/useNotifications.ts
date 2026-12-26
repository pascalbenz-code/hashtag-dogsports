import { useCallback, useEffect, useState } from "react";
import {
  loadNotifications,
  markNotificationsRead,
  type CommunityNotification,
} from "../data/notifications";
export function useNotifications(userId: string) {
  const [data, setData] = useState<{
    events: CommunityNotification[];
    unread: number;
    cursor: string;
  }>({ events: [], unread: 0, cursor: "1970-01-01T00:00:00Z" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((r) => r + 1), []);
  useEffect(() => {
    let active = true;
    loadNotifications(userId)
      .then((value) => {
        if (active) {
          setData(value);
          setError("");
        }
      })
      .catch(() => {
        if (active) setError("Benachrichtigungen derzeit nicht erreichbar.");
      });
    return () => {
      active = false;
    };
  }, [userId, revision]);
  useEffect(() => {
    const refreshVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(refreshVisible, 30000);
    window.addEventListener("focus", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    window.addEventListener("dogsports-community-changed", refreshVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
      window.removeEventListener("dogsports-community-changed", refreshVisible);
    };
  }, [refresh]);
  const markAllRead = async () => {
    if (!data.events.length || busy) return;
    setBusy(true);
    try {
      await markNotificationsRead(userId, data.events[0].created_at);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lesestatus nicht gespeichert.");
    } finally {
      setBusy(false);
    }
  };
  return { data, error, busy, refresh, markAllRead };
}
