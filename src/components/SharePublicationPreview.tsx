import { UsersRound } from "lucide-react";
import { CLASS_LABELS, isTimeResult } from "../domain/disciplines";
import { calculateScore } from "../domain/scoring";
import type { CompetitionResult } from "../domain/types";

export function SharePublicationPreview({ clubName, result, caption }: {
  clubName?: string;
  result: CompetitionResult;
  caption?: string;
}) {
  const score = calculateScore(result);
  const date = new Date(`${result.date}T12:00:00`).toLocaleDateString("de-DE");
  return (
    <div className="glass-inset p-3 space-y-2 wrap-anywhere">
      <p className="flex items-start gap-2 text-sm">
        <UsersRound size={18} aria-hidden="true" className="shrink-0" />
        {clubName ? (
          <span>Für aktuelle und künftige Mitglieder von <strong>{clubName}</strong> sichtbar.</span>
        ) : "Wähle für diese Vorschau einen Zielverein."}
      </p>
      <p className="font-bold">{result.handler} mit {result.dog}</p>
      <p className="text-sm">{result.event} · {CLASS_LABELS[result.className]} · {date}</p>
      <p className="text-2xl font-black tabular-nums">
        {score.total?.toLocaleString("de-DE", { maximumFractionDigits: 2 })}{" "}
        {isTimeResult(result.className) ? "Sekunden" : "Punkte"}
      </p>
      {caption?.trim() && <p className="whitespace-pre-wrap">{caption.trim()}</p>}
    </div>
  );
}
