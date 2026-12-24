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
  onConfirm: () => void | Promise<void>;
  icon?: LucideIcon;
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}

export function HoldToConfirmButton({
  label,
  onConfirm,
  icon: Icon = Trash2,
  compact = false,
  disabled = false,
  className,
}: HoldToConfirmProps) {
  const hintId = useId();
  const active = useRef<{ press: Press; stop: () => void } | null>(null);
  const [pending, setPending] = useState(false);

  // Never transfer a running hold to a disabled, unmounted or renamed action.
  useLayoutEffect(() => () => active.current?.stop(), [disabled, label]);

  function start(button: HTMLButtonElement, press: Press) {
    if (active.current || button.disabled || document.hidden) return;
    const controller = new AbortController();
    const { signal } = controller;
    const started = performance.now();
    let frame: number;

    function stop() {
      cancelAnimationFrame(frame);
      controller.abort();
      button.style.removeProperty("--hold-progress");
      active.current = null;
    }

    async function confirm() {
      setPending(true);
      try {
        await onConfirm();
      } finally {
        setPending(false);
      }
    }

    function advance() {
      if (button.disabled || !button.isConnected || document.hidden) return stop();
      const elapsed = performance.now() - started;
      if (elapsed >= HOLD_MS) {
        stop();
        if (typeof press === "number") consumeReleaseClick(press);
        void confirm();
        return;
      }
      button.style.setProperty("--hold-progress", String(elapsed / HOLD_MS));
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

  return (
    <Button
      type="button"
      variant="danger"
      className={cn("hold-confirm", compact && "hold-confirm-compact", className)}
      disabled={disabled || pending}
      aria-busy={pending}
      aria-label={label}
      aria-describedby={hintId}
      title={`${label} – ${duration} s halten`}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start(event.currentTarget, event.pointerId);
      }}
      onPointerMove={({ currentTarget, pointerId, clientX, clientY }) => {
        // Touch capture keeps delivering events even outside the button.
        if (active.current?.press !== pointerId) return;
        const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
        if (clientX < left || clientX > right || clientY < top || clientY > bottom)
          cancel(pointerId);
      }}
      onPointerUp={(event) => cancel(event.pointerId)}
      onPointerCancel={(event) => cancel(event.pointerId)}
      onPointerLeave={(event) => cancel(event.pointerId)}
      onLostPointerCapture={(event) => cancel(event.pointerId)}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) start(event.currentTarget, event.key);
      }}
      onKeyUp={(event) => cancel(event.key)}
      onBlur={() => active.current?.stop()}
    >
      <Icon aria-hidden="true" size={18} />
      <span className="hold-confirm-label" aria-hidden="true">
        {!compact && label}
        <span>{duration} s halten</span>
      </span>
      <span className="sr-only" id={hintId}>
        Zum Bestätigen {duration} Sekunden gedrückt halten. Mit der Tastatur
        die Eingabe- oder Leertaste halten. Früher loslassen, um abzubrechen.
      </span>
    </Button>
  );
}
