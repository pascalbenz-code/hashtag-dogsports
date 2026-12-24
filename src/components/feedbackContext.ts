import { createContext, useContext, useEffect, useRef } from "react";
import type { FeedbackEvent } from "./feedbackQueue";

export const FeedbackContext = createContext<{
  notify: (event: FeedbackEvent) => string;
  dismiss: (id?: string) => void;
} | null>(null);

export function useFeedback() {
  const value = useContext(FeedbackContext);
  if (!value)
    throw new Error("useFeedback muss innerhalb des FeedbackProvider verwendet werden.");
  return value;
}

// Form snapshots are valid only until the form changes or leaves the screen.
export function useFormUndo() {
  const feedback = useContext(FeedbackContext);
  const id = useRef<string | undefined>(undefined);
  const dismiss = feedback?.dismiss;
  useEffect(() => () => {
    if (id.current) dismiss?.(id.current);
  }, [dismiss]);
  const invalidate = () => {
    if (id.current) dismiss?.(id.current);
    id.current = undefined;
  };
  return {
    invalidate,
    offer(title: string, undo: () => void) {
      invalidate();
      id.current = feedback?.notify({ kind: "cleared", title, undo });
    },
  };
}
