import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, RefreshCw } from "lucide-react";

type Gesture = "back" | "refresh";
const threshold = { back: 72, refresh: 88 };
const controls = "input,textarea,select,button,a,dialog,summary,[role=button],.hurdle-course,[contenteditable=true],[role=slider],table,.recharts-wrapper,.overflow-x-auto";

// Only claim a gesture after its axis is clear. Normal scrolling, zooming and
// the form's horizontal step gestures must continue to work.
export function ScreenGestures({ onRefresh, onBack, viewKey }: {
  onRefresh?: () => Promise<void>;
  onBack?: () => void;
  viewKey: string;
}) {
  const [gesture, setGesture] = useState<{ kind: Gesture; ready: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const callbacks = useRef({ onRefresh, onBack });
  useEffect(() => { callbacks.current = { onRefresh, onBack }; });
  useEffect(() => {
    let origin: { x: number; y: number; top: boolean } | null = null;
    let axis: Gesture | null = null;
    const cancel = () => {
      origin = null;
      axis = null;
      setGesture(null);
    };
    const start = (event: TouchEvent) => {
      cancel();
      if (busy || event.touches.length !== 1 || document.querySelector("dialog[open]") ||
          !(event.target instanceof Element) || event.target.closest(controls) ||
          window.visualViewport && window.visualViewport.scale > 1) return;
      const { clientX: x, clientY: y } = event.touches[0];
      if ((window.scrollY <= 0 && callbacks.current.onRefresh) || (x <= 24 && callbacks.current.onBack)) {
        origin = { x, y, top: window.scrollY <= 0 };
      }
    };
    const move = (event: TouchEvent) => {
      if (!origin) return;
      if (event.touches.length !== 1) return cancel();
      const dx = event.touches[0].clientX - origin.x;
      const dy = event.touches[0].clientY - origin.y;
      if (!axis) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (callbacks.current.onBack && origin.x <= 24 && dx > 1.6 * Math.abs(dy)) axis = "back";
        else if (callbacks.current.onRefresh && origin.top && dy > 1.6 * Math.abs(dx)) axis = "refresh";
        else return cancel();
      }
      if (event.cancelable) event.preventDefault();
      const distance = axis === "back" ? dx : dy;
      const ready = distance >= threshold[axis];
      const kind = axis;
      setGesture(old => old?.kind === kind && old.ready === ready ? old : { kind, ready });
    };
    const end = (event: TouchEvent) => {
      if (!origin || !axis || !event.changedTouches.length) return cancel();
      const dx = event.changedTouches[0].clientX - origin.x;
      const dy = event.changedTouches[0].clientY - origin.y;
      const kind = axis;
      cancel();
      if (kind === "back") {
        if (dx >= threshold.back && dx > 1.6 * Math.abs(dy)) {
          // A nested screen uses the same action as its visible Back control.
          const stepBack = document.querySelector<HTMLButtonElement>(".app-swipe-surface:not([hidden]) .app-view [data-screen-back]");
          if (stepBack) stepBack.click();
          else callbacks.current.onBack?.();
        }
      } else if (callbacks.current.onRefresh && dy >= threshold.refresh && dy > 1.6 * Math.abs(dx)) {
        setBusy(true);
        void callbacks.current.onRefresh().finally(() => setBusy(false));
      }
    };
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", cancel);
    window.addEventListener("popstate", cancel);
    return () => {
      document.removeEventListener("touchstart", start);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", end);
      document.removeEventListener("touchcancel", cancel);
      window.removeEventListener("popstate", cancel);
      cancel();
    };
  }, [busy, viewKey]);
  if (!busy && !gesture) return null;
  const back = gesture?.kind === "back";
  return (
    <div className="gesture-indicator" role="status">
      {busy ? <RefreshCw className="animate-spin" /> : back ? <ArrowLeft /> : <ArrowDown />}
      {busy ? "Wird aktualisiert …" : back ? (gesture?.ready ? "Loslassen für Zurück" : "Zurück")
        : (gesture?.ready ? "Zum Aktualisieren loslassen" : "Zum Aktualisieren ziehen")}
    </div>
  );
}
