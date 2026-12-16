import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CloudSyncController } from "../hooks/useCloudSync";
import { ThemeProvider } from "../theme/ThemeProvider";
import { AuthGate } from "./AuthGate";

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

describe("AuthGate", () => {
  it("keeps the app locked when cloud config is absent", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider><AuthGate cloud={controller({ configured: false })} /></ThemeProvider>,
    );
    expect(html).toContain("Kontodienst nicht eingerichtet");
    expect(html).not.toContain('aria-label="Navigation');
  });

  it("renders sign-in, sign-up and password recovery controls", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider initialPreference="dark"><AuthGate cloud={controller()} /></ThemeProvider>,
    );
    expect(html).toContain("Willkommen zurück");
    expect(html).toContain(">Registrieren</button>");
    expect(html).toContain("Passwort vergessen?");
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain(">Darstellung</legend>");
    expect(html).toContain('class="theme-option active" aria-pressed="true"');
  });

  it("shows only a session check while the stored login is loading", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider><AuthGate cloud={controller({ initializing: true, loading: true })} /></ThemeProvider>,
    );
    expect(html).toContain("Anmeldung wird geprüft");
    expect(html).not.toContain('autoComplete="current-password"');
    expect(html).not.toContain('class="access-form"');
  });

  it("shows the account controls but no application navigation when signed out", () => {
    const html = renderToStaticMarkup(<ThemeProvider><AuthGate cloud={controller()} /></ThemeProvider>);
    expect(html).toContain("Willkommen zurück");
    expect(html).toContain(">Registrieren</button>");
    expect(html).toContain("Geschützter Zugang");
    expect(html).not.toContain("Digitaler Leistungsrichter");
    expect(html).not.toContain("Neuer Eintrag");
  });
});
