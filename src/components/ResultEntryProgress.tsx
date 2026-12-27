import { useId } from "react";
import type { ResultFormStep } from "../domain/resultForm";

const steps: ReadonlyArray<{ step: ResultFormStep; label: string }> = [
  { step: 1, label: "Zuordnung" },
  { step: 2, label: "Prüfungsdaten" },
  { step: 3, label: "Leistungsdaten" },
];

export function ResultEntryProgress({
  step,
  onStepChange,
  motion,
}: {
  step: ResultFormStep;
  onStepChange: (step: ResultFormStep) => void;
  motion?: "tap" | "forward" | "backward";
}) {
  const descriptionId = useId();
  return (
    <nav
      className="result-entry-progress"
      data-motion={motion}
      aria-label="Fortschritt Ergebniserfassung"
    >
      <ol>
        {steps.map((item) => {
          const active = item.step === step;
          const completed = item.step < step;
          return (
            <li
              className={
                active ? "active" : completed ? "completed" : "pending"
              }
              key={item.step}
            >
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                aria-label={`${item.step} ${item.label}`}
                aria-describedby={`${descriptionId}-${item.step}`}
                onClick={() => onStepChange(item.step)}
              >
                <span className="result-entry-step-number" aria-hidden="true">
                  {item.step}
                </span>{" "}
                <span className="result-entry-step-label">{item.label}</span>
              </button>
              <span className="sr-only" id={`${descriptionId}-${item.step}`}>Schritt {item.step} von {steps.length}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
