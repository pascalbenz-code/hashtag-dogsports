import { useId, useState } from "react";
import { parseGermanDecimalDraft } from "../domain/decimalInput";

export function LocaleNumberInput({
  id,
  value,
  onValueChange,
  placeholder,
  max,
  maxFractionDigits,
  allowNegative,
  ariaLabel,
  className,
  readOnly,
  validate,
}: {
  id?: string;
  value: number | null;
  onValueChange: (value: number | null) => void;
  placeholder?: string;
  max?: number;
  maxFractionDigits?: number;
  allowNegative?: boolean;
  ariaLabel?: string;
  className?: string;
  readOnly?: boolean;
  validate?: boolean;
}) {
  const [rawValue, setRawValue] = useState(
    value === null ? "" : String(value).replace(".", ","),
  );
  const [lastValue, setLastValue] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();
  if (value !== lastValue) {
    setLastValue(value);
    setRawValue(value === null ? "" : String(value).replace(".", ","));
    setInvalid(false);
  }

  return (
    <>
    <input
      id={id}
      className={className}
      type="text"
      inputMode="decimal"
      enterKeyHint="next"
      autoComplete="off"
      aria-label={ariaLabel}
      aria-invalid={validate && invalid && !readOnly || undefined}
      aria-describedby={validate && invalid && !readOnly ? errorId : undefined}
      readOnly={readOnly}
      placeholder={placeholder}
      value={rawValue}
      onChange={(event) => {
        const parsed = parseGermanDecimalDraft(event.target.value, {
          max,
          maxFractionDigits,
          allowNegative,
        });
        if (!parsed.valid && !validate) return;
        setInvalid(!parsed.valid);
        setRawValue(parsed.normalized);
        if (parsed.committable || !parsed.valid) {
          setLastValue(parsed.value);
          onValueChange(parsed.value);
        }
      }}
    />
    {validate && invalid && !readOnly && (
      <small id={errorId} role="status" className="text-sm text-[var(--danger)]">
        Gib eine Zahl ein, zum Beispiel 1,5.
      </small>
    )}
    </>
  );
}
