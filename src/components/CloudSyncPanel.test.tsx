import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";
import type { CloudSyncController } from "../hooks/useCloudSync";
import { CloudSyncPanel } from "./CloudSyncPanel";

const controller = (
  overrides: Partial<CloudSyncController> = {},
): CloudSyncController => ({
  configured: true,
  user: null,
  loading: false,
  initializing: false,
  accessStatus: "signed-out",
  online: true,
  status: "idle",
  pendingCount: 0,
  lastSyncedAt: null,
  message: "",
  recoveryMode: false,
  syncNow: vi.fn(async () => null),
  signIn: vi.fn(async () => true),
  signUp: vi.fn(async () => true),
  signOut: vi.fn(async () => undefined),
  sendPasswordReset: vi.fn(async () => true),
  updatePassword: vi.fn(async () => true),
  clearMessage: vi.fn(),
  ...overrides,
});

describe("CloudSyncPanel", () => {
  it("shows account, pending changes and last sync status", () => {
    const user = { id: "user-1", email: "alex@example.de" } as User;
    const html = renderToStaticMarkup(
      <CloudSyncPanel
        cloud={controller({
          user,
          accessStatus: "ready",
          status: "synced",
          pendingCount: 2,
          lastSyncedAt: "2026-11-06T12:00:00.000Z",
        })}
      />,
    );
    expect(html).toContain("alex@example.de");
    expect(html).toContain("2 Änderungen warten");
    expect(html).toContain("Jetzt synchronisieren");
    expect(html).toContain("Abmelden");
  });

  it("blocks module access when the local installation belongs to another account", () => {
    const user = { id: "user-2", email: "neu@example.de" } as User;
    const html = renderToStaticMarkup(
      <CloudSyncPanel
        cloud={controller({
          user,
          accessStatus: "blocked",
          status: "error",
          message: "Zugriff gesperrt: anderes Konto",
        })}
      />,
    );
    expect(html).toContain("Kontozugriff gesperrt");
    expect(html).toContain("Fachmodule bleiben bis zur Freigabe gesperrt");
    expect(html).toContain("Abmelden");
    expect(html).not.toContain("Jetzt synchronisieren");
  });

  it("keeps an offline restart separate from the last successful sync", () => {
    const user = { id: "user-1", email: "alex@example.de" } as User;
    for (const pendingCount of [0, 3]) {
      const html = renderToStaticMarkup(
        <CloudSyncPanel cloud={controller({
          user, accessStatus: "ready", online: false, status: "synced", pendingCount,
          lastSyncedAt: "2026-11-06T12:00:00.000Z", message: "Alle Daten sind aktuell.",
        })} />,
      );
      expect(html).toContain(">Offline</strong>");
      expect(html).toContain("Letzter erfolgreicher Abgleich");
      expect(html).toContain(pendingCount ? "3 Änderungen warten" : "Keine Änderungen ausstehend");
      expect(html).not.toContain("Alle Daten sind aktuell");
      expect(html).not.toContain(">Synchronisiert</strong>");
    }
  });
});
