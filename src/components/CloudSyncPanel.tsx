import { useState } from "react";
import {
  CheckCircle2,
  CloudOff,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { CloudSyncController } from "../hooks/useCloudSync";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

const formatSyncTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("de-DE", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Berlin",
      }).format(new Date(value))
    : "Noch nicht synchronisiert";

function SyncState({ cloud }: { cloud: CloudSyncController }) {
  const icon =
    cloud.status === "syncing" ? (
      <LoaderCircle className="animate-spin" aria-hidden="true" />
    ) : cloud.status === "offline" ? (
      <CloudOff aria-hidden="true" />
    ) : cloud.status === "error" ? (
      <CloudOff aria-hidden="true" />
    ) : (
      <CheckCircle2 aria-hidden="true" />
    );
  const label =
    cloud.status === "syncing"
      ? "Synchronisierung läuft"
      : cloud.status === "offline"
        ? "Offline · späterer Abgleich"
        : cloud.status === "error"
          ? "Abgleich fehlgeschlagen"
          : cloud.pendingCount
            ? `${cloud.pendingCount} Änderung(en) warten`
            : "Cloud aktuell";
  return (
    <div className={`cloud-state ${cloud.status}`} role="status">
      {icon}
      <div>
        <strong>{label}</strong>
        <span>Letzter Abgleich: {formatSyncTime(cloud.lastSyncedAt)}</span>
      </div>
    </div>
  );
}

export function CloudSyncPanel({ cloud }: { cloud: CloudSyncController }) {
  const [newPassword, setNewPassword] = useState("");

  if (cloud.user && cloud.accessStatus !== "ready")
    return (
      <>
        <div>
          <p className="eyebrow text-teal">#DOGSPORTS KONTO</p>
          <h2>
            {cloud.accessStatus === "checking"
              ? "Kontozugriff wird vorbereitet"
              : "Kontozugriff gesperrt"}
          </h2>
          <p className="mt-2 text-sm text-muted">
            Angemeldet als <strong>{cloud.user.email}</strong>
          </p>
        </div>
        <Card className="space-y-4">
          <div
            className={`cloud-state ${
              cloud.accessStatus === "blocked" ? "error" : "syncing"
            }`}
            role="status"
          >
            {cloud.accessStatus === "checking" ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <LockKeyhole aria-hidden="true" />
            )}
            <div>
              <strong>
                {cloud.accessStatus === "checking"
                  ? "Lokales Konto wird geprüft"
                  : "Diese Installation ist einem anderen Konto zugeordnet"}
              </strong>
              <span>Die Fachmodule bleiben bis zur Freigabe gesperrt.</span>
            </div>
          </div>
          {cloud.message ? (
            <p className="cloud-message error" role="alert">
              {cloud.message}
            </p>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => void cloud.signOut()}
          >
            <LogOut aria-hidden="true" />
            Abmelden
          </Button>
        </Card>
      </>
    );

  if (cloud.user && cloud.recoveryMode)
    return (
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        void cloud.updatePassword(newPassword);
      }}>
        <h1>Neues Passwort festlegen</h1>
        <p className="text-muted">{cloud.user.email}</p>
        <label className="field">
          <span>Neues Passwort · mindestens 8 Zeichen</span>
          <input
            required
            type="password"
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
        </label>
        {cloud.message && <p className="cloud-message" role="status">{cloud.message}</p>}
        <Button className="w-full" disabled={newPassword.length < 8}>
          <LockKeyhole aria-hidden="true" />
          Passwort speichern
        </Button>
        <Button type="button" className="w-full" variant="ghost" onClick={() => void cloud.signOut()}>
          Abmelden
        </Button>
      </form>
    );

  if (cloud.user)
    return (
      <>
        <div>
          <p className="eyebrow text-teal">#DOGSPORTS CLOUD</p>
          <h1>Cloud-Sicherung</h1>
          <p className="mt-2 text-sm text-muted">
            Angemeldet als <strong>{cloud.user.email}</strong>
          </p>
        </div>
        <Card className="space-y-4">
          <SyncState cloud={cloud} />
          {cloud.message ? (
            <p className={`cloud-message ${cloud.status}`} role="status">
              {cloud.message}
            </p>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              disabled={cloud.loading || cloud.status === "syncing" || !cloud.online}
              onClick={() => void cloud.syncNow()}
            >
              <RefreshCw aria-hidden="true" />
              Jetzt synchronisieren
            </Button>
            <Button type="button" variant="ghost" onClick={() => void cloud.signOut()}>
              <LogOut aria-hidden="true" />
              Abmelden
            </Button>
          </div>
        </Card>
        <Card className="cloud-security">
          <ShieldCheck aria-hidden="true" />
          <div>
            <h3>Deine Daten bleiben auch offline verfügbar</h3>
            <p>
              Die App speichert Eingaben zuerst auf diesem Gerät. Supabase
              gleicht Ergebnisse sowie Hunde- und Hundeführerprofile anschließend
              verschlüsselt über HTTPS ab. Jedes Konto hat nur Zugriff
              auf die eigenen Daten.
            </p>
          </div>
        </Card>
      </>
    );

  return null;
}
