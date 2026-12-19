import { useEffect, useRef } from "react";
import type { Backup } from "../data/backup";
import { Button } from "./ui/button";

export type ImportState =
  | { kind: "busy" }
  | { kind: "conflict"; count: number; backup: Backup }
  | { kind: "success" | "error"; message: string };

const titles = {
  busy: "Backup wird importiert …",
  conflict: "Vorhandene Datensätze",
  success: "Import abgeschlossen",
  error: "Import fehlgeschlagen",
};

export function BackupImportDialog({
  state,
  onResolve,
  onClose,
}: {
  state: ImportState;
  onResolve: (backup: Backup, replace: boolean) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    title.current?.focus();
  }, [state.kind]);

  return (
    <dialog
      ref={dialog}
      className="app-dialog"
      aria-labelledby="import-title"
      aria-describedby={state.kind === "busy" ? undefined : "import-message"}
      onCancel={(event) => {
        if (state.kind === "busy") event.preventDefault();
      }}
      onClose={onClose}
    >
      <h2 id="import-title" ref={title} tabIndex={-1}>{titles[state.kind]}</h2>
      {state.kind === "conflict" ? (
        <>
          <p id="import-message">
            {state.count === 1
              ? "Ein Datensatz aus dem Backup ist bereits vorhanden."
              : `${state.count} Datensätze aus dem Backup sind bereits vorhanden.`}{" "}
            Neue Datensätze werden bei beiden Optionen importiert.
          </p>
          <div className="grid gap-3">
            <Button type="button" onClick={() => onResolve(state.backup, false)}>
              Vorhandene überspringen
            </Button>
            <Button type="button" variant="secondary" onClick={() => onResolve(state.backup, true)}>
              Vorhandene ersetzen
            </Button>
            <Button type="button" variant="ghost" onClick={() => dialog.current?.close()}>
              Abbrechen
            </Button>
          </div>
        </>
      ) : state.kind !== "busy" && (
        <>
          <p id="import-message">{state.message}</p>
          <Button type="button" onClick={() => dialog.current?.close()}>
            {state.kind === "success" ? "Fertig" : "Schließen"}
          </Button>
        </>
      )}
    </dialog>
  );
}
