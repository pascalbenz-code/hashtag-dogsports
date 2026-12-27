import { describe, expect, it } from "vitest";
import { makeResult } from "../test/factory";
import {
  clearResultFormStep,
  createBlankResult,
  loadResultFormStep,
  RESULT_FORM_DRAFT_KEY,
  RESULT_FORM_STEP_KEY_PREFIX,
  editDraftKey,
  newDraftKey,
  readResultDraft,
  removeResultDraft,
  writeResultDraft,
  saveResultFormStep,
} from "./resultForm";

describe("result form state", () => {
  const current = new Date("2026-11-06T08:30:00.000Z");

  it("creates a new, fully empty result form with safe defaults", () => {
    const result = createBlankResult({ id: "new-result", now: current });

    expect(result).toMatchObject({
      id: "new-result",
      date: "2026-11-06",
      competitionType: "Vereinsprüfung",
      className: "FCI-VK1",
      event: "",
      handlerId: "",
      dogId: "",
      obedience: null,
      notes: "",
      hurdlesLeash: "on",
      slalomLeash: "on",
      obstacleLeash: "on",
      obstacle2Leash: "on",
    });
    expect(result.hurdles).toEqual({
      time: null,
      faults: null,
      faultDetails: [],
    });
    expect(result.slalom).toEqual({
      time: null,
      faults: null,
      faultDetails: [],
    });
    expect(result.obstacle).toEqual({
      time: null,
      faults: null,
      faultDetails: [],
    });
    expect(result.obstacle2).toEqual({
      time: null,
      faults: null,
      faultDetails: [],
    });
    expect(result.crossCountry).toEqual({
      timeSeconds: null,
      distanceMeters: 1000,
      falseStart: false,
    });
  });

  it("keeps new, editing and legacy drafts independently recoverable", () => {
    const saved = makeResult({ event: "Gespeichert" });
    const newResult = createBlankResult({ id: "fresh-id", now: current });
    const values = new Map([[RESULT_FORM_DRAFT_KEY, JSON.stringify(saved)]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    };
    expect(readResultDraft(newDraftKey("ths"), "ths", storage)).toBeNull();
    writeResultDraft(storage, newDraftKey("ths"), newResult);
    writeResultDraft(storage, editDraftKey(saved.id), { ...saved, event: "Noch nicht gespeichert" });
    expect(readResultDraft(newDraftKey("ths"), "ths", storage)).toMatchObject({ id: "fresh-id", event: "" });
    expect(readResultDraft(editDraftKey(saved.id), "ths", storage)).toMatchObject({ event: "Noch nicht gespeichert" });
    removeResultDraft(storage, editDraftKey(saved.id));
    expect(values.has(RESULT_FORM_DRAFT_KEY)).toBe(true);
    expect(values.has(newDraftKey("ths"))).toBe(true);
  });

  it("stores and restores the current wizard step per result id", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };

    expect(loadResultFormStep("result-1", storage)).toBe(1);
    expect(saveResultFormStep("result-1", 2, storage)).toBe(true);
    expect(saveResultFormStep("result-2", 3, storage)).toBe(true);
    expect(loadResultFormStep("result-1", storage)).toBe(2);
    expect(loadResultFormStep("result-2", storage)).toBe(3);
    expect(values.get(`${RESULT_FORM_STEP_KEY_PREFIX}result-1`)).toBe("2");
  });

  it.each([null, "", "0", "4", "2.5", "NaN", "invalid"])(
    "falls back to step 1 for an invalid stored value %s",
    (stored) => {
      expect(
        loadResultFormStep("result-1", {
          getItem: () => stored,
        }),
      ).toBe(1);
    },
  );

  it("clears only the selected result step", () => {
    const values = new Map<string, string>([
      [`${RESULT_FORM_STEP_KEY_PREFIX}result-1`, "3"],
      [`${RESULT_FORM_STEP_KEY_PREFIX}result-2`, "2"],
      ["unrelated-setting", "keep"],
    ]);

    expect(
      clearResultFormStep("result-1", {
        removeItem: (key) => values.delete(key),
      }),
    ).toBe(true);
    expect(values.has(`${RESULT_FORM_STEP_KEY_PREFIX}result-1`)).toBe(false);
    expect(values.get(`${RESULT_FORM_STEP_KEY_PREFIX}result-2`)).toBe("2");
    expect(values.get("unrelated-setting")).toBe("keep");
  });

  it("handles unavailable browser storage without breaking the form", () => {
    const storageError = new Error("storage unavailable");
    expect(
      loadResultFormStep("result-1", {
        getItem: () => {
          throw storageError;
        },
      }),
    ).toBe(1);
    expect(
      saveResultFormStep("result-1", 2, {
        setItem: () => {
          throw storageError;
        },
      }),
    ).toBe(false);
    expect(
      clearResultFormStep("result-1", {
        removeItem: () => {
          throw storageError;
        },
      }),
    ).toBe(false);
    const storage = {
      getItem() { throw storageError; },
      setItem() { throw storageError; },
      removeItem() { throw storageError; },
    };
    expect(writeResultDraft(storage, newDraftKey("ths"), createBlankResult())).toBe(false);
    expect(removeResultDraft(storage, newDraftKey("ths"))).toBe(false);
  });
});
