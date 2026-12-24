import {
  AlertTriangle,
  CheckCircle2,
  Dog,
  Eraser,
  Medal,
  Sparkles,
  Trophy,
  UserRound,
  Undo2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { FeedbackContext } from "./feedbackContext";
import {
  appendFeedback,
  getActiveFeedback,
  type FeedbackEvent,
  type FeedbackKind,
  type QueuedFeedback,
} from "./feedbackQueue";

const DEFAULT_DURATION: Record<FeedbackKind, number> = {
  saved: 1800,
  cleared: 1800,
  "profile-handler": 2200,
  "profile-dog": 2200,
  record: 3000,
  first: 3000,
  qualifications: 3200,
  error: 4000,
};

function FeedbackIcon({ kind }: { kind: FeedbackKind }) {
  const icon =
    kind === "cleared" ? (
      <Eraser />
    ) : kind === "profile-handler" ? (
      <UserRound />
    ) : kind === "profile-dog" ? (
      <Dog />
    ) : kind === "record" ? (
      <Trophy />
    ) : kind === "first" ? (
      <Sparkles />
    ) : kind === "qualifications" ? (
      <Medal />
    ) : kind === "error" ? (
      <AlertTriangle />
    ) : (
      <CheckCircle2 />
    );
  return <span className="feedback-icon" aria-hidden="true">{icon}</span>;
}

export function FeedbackCenter({
  feedback,
  onDismiss,
  onUndo,
}: {
  feedback: QueuedFeedback | null;
  onDismiss: () => void;
  onUndo?: () => void;
}) {
  return (
    <div
      className="feedback-viewport pointer-events-none fixed inset-x-4 bottom-24 z-[80] mx-auto max-w-md"
      aria-live="polite"
      aria-atomic="true"
    >
      {feedback ? (
        <section
          className={`feedback-card pointer-events-auto feedback-${feedback.kind}${feedback.undo ? " with-undo" : ""}`}
          role="status"
        >
          {!feedback.undo && <FeedbackIcon kind={feedback.kind} />}
          <div className="feedback-copy">
            <strong>{feedback.title}</strong>
            {feedback.message ? <p>{feedback.message}</p> : null}
            {feedback.qualifications?.length ? (
              <div
                className="feedback-qualifications"
                aria-label="Neu erreichte Qualifikationen"
              >
                {feedback.qualifications.map((qualification) => (
                  <span
                    className={`badge q-${qualification.color}`}
                    key={`${qualification.key}:${qualification.year ?? ""}`}
                  >
                    {qualification.label}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          {feedback.undo && (
            <button type="button" className="undo-action" onClick={onUndo}>
              <Undo2 aria-hidden="true" size={18} /> Rückgängig
            </button>
          )}
          <button
            type="button"
            className="feedback-close"
            aria-label="Meldung schließen"
            onClick={onDismiss}
          >
            <X aria-hidden="true" />
          </button>
        </section>
      ) : null}
    </div>
  );
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<QueuedFeedback[]>([]);
  const nextId = useRef(0);
  const active = getActiveFeedback(queue);
  const dismiss = useCallback(
    (id?: string) => setQueue((current) => id ? current.filter(item => item.id !== id) : current.slice(1)),
    [],
  );
  const notify = useCallback((event: FeedbackEvent) => {
    nextId.current += 1;
    const id = `feedback-${nextId.current}`;
    setQueue((current) => appendFeedback(current, event, id));
    return id;
  }, []);

  const settled = useRef<string | null>(null);
  const settle = useCallback(async (undo: boolean) => {
    if (!active || settled.current === active.id) return;
    settled.current = active.id;
    dismiss(active.id);
    try {
      if (undo) {
        await active.undo?.();
        notify({ kind: "saved", title: "Rückgängig gemacht" });
      } else {
        await active.onExpire?.();
      }
    } catch (error) {
      notify({
        kind: "error",
        title: undo ? "Wiederherstellung fehlgeschlagen" : "Änderung fehlgeschlagen",
        message: error instanceof Error ? error.message : "Bitte erneut versuchen.",
      });
    }
  }, [active, dismiss, notify]);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(
      () => void settle(false),
      active.durationMs ?? (active.undo ? 8000 : DEFAULT_DURATION[active.kind]),
    );
    return () => window.clearTimeout(timer);
  }, [active, settle]);

  return (
    <FeedbackContext.Provider value={{ notify, dismiss }}>
      {children}
      <FeedbackCenter feedback={active} onDismiss={() => void settle(false)} onUndo={() => void settle(true)} />
    </FeedbackContext.Provider>
  );
}

