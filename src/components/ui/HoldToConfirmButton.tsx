import { useId, useLayoutEffect, useRef, useState } from "react";
import { Trash2, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "./button";

const HOLD_MS = 1200;
const duration = (HOLD_MS / 1000).toLocaleString("de-DE");
type Press = number | "Enter" | " ";

// A successful hold can replace the button before the finger lifts. The
// synthesized click must not hit a different control underneath it.
function consumeReleaseClick(pointerId: number) {
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const stop = () => controller.abort();
  window.addEventListener("pointerdown", stop, options);
  window.addEventListener("pointercancel", stop, options);
  window.addEventListener("blur", stop, { signal: controller.signal });
  window.addEventListener("pointerup", (event) => {
    if (event.pointerId === pointerId) window.setTimeout(stop, 600);
  }, options);
  window.addEventListener("click", (event) => {
    if (event.detail === 0) return; // Keyboard or assistive activation.
    event.preventDefault();
    event.stopImmediatePropagation();
    stop();
  }, options);
}

interface HoldToConfirmProps {
  label: string;
  confirmText?: string;
  onConfirm: () => void | Promise<void>;
  icon?: LucideIcon;
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}

export function HoldToConfirmButton({
  label,
  confirmText,
  onConfirm,
  icon: Icon = Trash2,
  compact = false,
  disabled = false,
  className,
}: HoldToConfirmProps) {
  const hintId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const active = useRef<{ press: Press; stop: () => void } | null>(null);
  const cancelledPointer = useRef(false);
  const [pending, setPending] = useState(false);

  // Never transfer a running hold or confirmation to a different action.
  useLayoutEffect(() => () => {
    active.current?.stop();
    dialog.current?.close();
  }, [disabled, label, confirmText]);

  const confirm = async () => {
    setPending(true);
    try {
      await onConfirm();
    } finally {
      setPending(false);
    }
  };
  const openDialog = () => {
    if (!disabled && !pending && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      cancelButton.current?.focus();
    }
  };

  function start(target: HTMLButtonElement, press: Press) {
    if (active.current || target.disabled || target.matches(":disabled") || document.hidden) return;
    const controller = new AbortController();
    const { signal } = controller;
    const started = performance.now();
    let frame: number;

    function stop() {
      cancelAnimationFrame(frame);
      controller.abort();
      target.style.removeProperty("--hold-progress");
      active.current = null;
    }

    function advance() {
      if (target.matches(":disabled") || !target.isConnected || document.hidden) return stop();
      const elapsed = performance.now() - started;
      if (elapsed >= HOLD_MS) {
        stop();
        if (typeof press === "number") consumeReleaseClick(press);
        void confirm();
        return;
      }
      target.style.setProperty("--hold-progress", String(elapsed / HOLD_MS));
      frame = requestAnimationFrame(advance);
    }

    active.current = { press, stop };
    window.addEventListener("blur", stop, { signal });
    document.addEventListener("visibilitychange", stop, { signal });
    document.addEventListener("pointerdown", stop, { signal, capture: true });
    document.addEventListener("keydown", (event) => {
      if (event.key !== press) stop();
    }, { signal, capture: true });
    frame = requestAnimationFrame(advance);
  }

  function cancel(press: string | number) {
    if (active.current?.press === press) active.current.stop();
  }
  function cancelPointer(pointerId: number) {
    if (active.current?.press !== pointerId) return;
    cancelledPointer.current = true;
    cancel(pointerId);
  }

  return (
    <>
    <Button
      ref={button}
      type="button"
      variant="danger"
      className={cn("hold-confirm", compact && "hold-confirm-compact", className)}
      disabled={disabled || pending}
      aria-busy={pending}
      aria-label={compact ? label : `${label} ${duration} s halten`}
      aria-describedby={hintId}
      title={label}
      onClick={event => {
        if (event.detail > 0 && cancelledPointer.current) return;
        openDialog();
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        cancelledPointer.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        start(event.currentTarget, event.pointerId);
      }}
      onPointerMove={({ currentTarget, pointerId, clientX, clientY }) => {
        // Touch capture keeps delivering events even outside the button.
        if (active.current?.press !== pointerId) return;
        const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
        if (clientX < left || clientX > right || clientY < top || clientY > bottom)
          cancelPointer(pointerId);
      }}
      onPointerUp={(event) => cancel(event.pointerId)}
      onPointerCancel={(event) => cancelPointer(event.pointerId)}
      onPointerLeave={(event) => cancelPointer(event.pointerId)}
      onLostPointerCapture={(event) => cancelPointer(event.pointerId)}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) start(event.currentTarget, event.key);
      }}
      onKeyUp={(event) => {
        if (active.current?.press !== event.key) return;
        cancel(event.key);
        openDialog();
      }}
      onBlur={() => active.current?.stop()}
    >
      <Icon aria-hidden="true" size={18} />
      {!compact && <span className="hold-confirm-label">
        {label}{" "}
        <span aria-hidden="true">{duration} s halten</span>
      </span>}
    </Button>
    <span className="sr-only" id={hintId}>
      Aktivieren, um einen Dialog zu öffnen, oder {duration} Sekunden halten, um direkt zu bestätigen.
      Mit der Tastatur funktioniert beides über die Eingabe- oder Leertaste.
    </span>
    <dialog
      ref={dialog}
      className="app-dialog hold-confirm-dialog"
      aria-labelledby={`${hintId}-title`}
      aria-describedby={`${hintId}-description`}
      onClose={() => {
        if (button.current?.isConnected && !button.current.matches(":disabled"))
          button.current.focus({ preventScroll: true });
      }}
    >
      <h2 id={`${hintId}-title`}>{label}</h2>
      <p id={`${hintId}-description`}>{confirmText ?? `Möchtest du „${label}“ ausführen?`}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" ref={cancelButton} variant="secondary" onClick={() => dialog.current?.close()}>
          Abbrechen
        </Button>
        <Button type="button" variant="danger" onClick={() => {
          dialog.current?.close();
          void confirm();
        }}>
          {label}
        </Button>
      </div>
    </dialog>
    </>
  );
}
