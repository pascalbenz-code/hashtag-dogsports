import type { SportModule } from "./appNavigation";
import { classesForSport } from "./disciplines";
import type { CompetitionResult } from "./types";

export const RESULT_FORM_DRAFT_KEY = "dogsport-form-draft";
export const draftKey = (sport: SportModule) =>
  sport === "ths" ? RESULT_FORM_DRAFT_KEY : `${RESULT_FORM_DRAFT_KEY}:ibgh`;
export const RESULT_FORM_STEP_KEY_PREFIX = "dogsport-form-step:";
export const newDraftKey = (sport: SportModule) => `dogsport-form-new:${sport}`;
export const editDraftKey = (id: string) => `dogsport-form-edit:${encodeURIComponent(id)}`;

export type ResultFormStep = 1 | 2 | 3;
export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createDraftStorage(): DraftStorage {
  const session = new Map<string, string | null>();
  return {
    getItem: (key) => session.has(key) ? session.get(key) ?? null : localStorage.getItem(key),
    setItem(key, value) {
      try {
        localStorage.setItem(key, value);
        session.delete(key);
      } catch (error) {
        session.set(key, value);
        throw error;
      }
    },
    removeItem(key) {
      try {
        localStorage.removeItem(key);
        session.delete(key);
      } catch (error) {
        session.set(key, null);
        throw error;
      }
    },
  };
}

interface ResultFormDefaults {
  id?: string;
  now?: Date;
  sport?: SportModule;
}

type DraftReader = Pick<Storage, "getItem">;
type StepStorageReader = Pick<Storage, "getItem">;
type StepStorageWriter = Pick<Storage, "setItem">;
type StepStorageRemover = Pick<Storage, "removeItem">;

const stepStorageKey = (resultId: string) =>
  `${RESULT_FORM_STEP_KEY_PREFIX}${encodeURIComponent(resultId)}`;

const isResultFormStep = (value: number): value is ResultFormStep =>
  value === 1 || value === 2 || value === 3;

export function loadResultFormStep(
  resultId: string,
  storage: StepStorageReader = localStorage,
): ResultFormStep {
  if (!resultId) return 1;
  try {
    const value = Number(storage.getItem(stepStorageKey(resultId)));
    return isResultFormStep(value) ? value : 1;
  } catch {
    return 1;
  }
}

export function saveResultFormStep(
  resultId: string,
  step: ResultFormStep,
  storage: StepStorageWriter = localStorage,
): boolean {
  if (!resultId || !isResultFormStep(step)) return false;
  try {
    storage.setItem(stepStorageKey(resultId), String(step));
    return true;
  } catch {
    return false;
  }
}

export function clearResultFormStep(
  resultId: string,
  storage: StepStorageRemover = localStorage,
): boolean {
  if (!resultId) return false;
  try {
    storage.removeItem(stepStorageKey(resultId));
    return true;
  } catch {
    return false;
  }
}

export function createBlankResult(
  defaults: ResultFormDefaults = {},
): CompetitionResult {
  const sport = defaults.sport ?? "ths";
  const current = defaults.now ?? new Date();
  const timestamp = current.toISOString();
  return {
    id: defaults.id ?? crypto.randomUUID(),
    date: timestamp.slice(0, 10),
    competitionType: "Vereinsprüfung",
    event: "",
    handlerId: "",
    handlerBirthDate: "",
    handlerGender: "",
    dogId: "",
    dog: "",
    handler: "",
    className: classesForSport(sport)[0],
    obedience: null,
    hurdles: { time: null, faults: null, faultDetails: [] },
    slalom: { time: null, faults: null, faultDetails: [] },
    obstacle: { time: null, faults: null, faultDetails: [] },
    ...(sport === "ibgh"
      ? { ibghPoints: null }
      : {
          hurdlesLeash: "on",
          slalomLeash: "on",
          obstacleLeash: "on",
          obstacle2: { time: null, faults: null, faultDetails: [] },
          obstacle2Leash: "on",
          crossCountry: {
            timeSeconds: null,
            distanceMeters: 1000,
            falseStart: false,
          },
        }),
    notes: "",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function readResultDraft(
  key: string,
  sport: SportModule,
  storage: DraftReader,
): CompetitionResult | null {
  try {
    const saved = storage.getItem(key);
    if (!saved) return null;
    const draft = JSON.parse(saved) as Partial<CompetitionResult> | null;
    if (!draft?.id || typeof draft.id !== "string" ||
        !draft.className || !classesForSport(sport).includes(draft.className) ||
        typeof draft.event !== "string" || typeof draft.updatedAt !== "string")
      return null;
    return { ...createBlankResult({ sport, id: draft.id }), ...draft };
  } catch {
    return null;
  }
}

export function writeResultDraft(storage: DraftStorage, key: string, value: CompetitionResult) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeResultDraft(storage: DraftStorage, key: string) {
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
