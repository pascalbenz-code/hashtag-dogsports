import { describe, expect, it } from "vitest";
import { makeResult } from "../test/factory";
import { resultPublication } from "./community";
import { classesForSport, COMPETITION_CLASSES, IBGH_MAX_POINTS, sportForClass } from "./disciplines";
import { getIbghDefinition, IBGH_LEVELS } from "./ibghJudging";
import { createBlankResult, draftKey, loadNewResultForm, resetResultForm } from "./resultForm";
import { bestIds } from "./results";
import { calculateScore } from "./scoring";

const ibgh = {
  ...createBlankResult({ sport: "ibgh", id: "ibgh" }),
  handlerId: "h", handler: "Alex", dogId: "d", dog: "Fiete",
  event: "Vereinsprüfung", ibghPoints: 89.5,
};

describe("shared sport selection", () => {
  it.each(COMPETITION_CLASSES)("assigns %s to exactly one sport", level => {
    const sport = sportForClass(level);
    expect(classesForSport(sport)).toContain(level);
    expect(classesForSport(sport === "ibgh" ? "ths" : "ibgh")).not.toContain(level);
  });

  it("uses separate drafts and retains the original THS key", () => {
    const ths = makeResult();
    const values = new Map([
      ["dogsport-form-draft", JSON.stringify(ths)],
      [draftKey("ibgh"), JSON.stringify(ibgh)],
    ]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      removeItem: (key: string) => values.delete(key),
    };
    expect(loadNewResultForm("ths", storage)).toMatchObject(ths);
    expect(loadNewResultForm("ibgh", storage)).toEqual(ibgh);
    expect(resetResultForm(storage, { sport: "ibgh" })).toMatchObject({
      className: "FCI-IBGH1", ibghPoints: null,
    });
    expect(values.has(draftKey("ibgh"))).toBe(false);
    expect(loadNewResultForm("ths", storage)).toMatchObject(ths);
    values.set(draftKey("ibgh"), JSON.stringify(ths));
    expect(loadNewResultForm("ibgh", storage).id).not.toBe(ths.id);
  });
});

describe("manually recorded IBGH totals", () => {
  it.each(IBGH_LEVELS)("keeps %s independent of THS runs and qualifications", className => {
    expect(getIbghDefinition(className).maxPoints).toBe(IBGH_MAX_POINTS);
    for (const ibghPoints of [0, 89.5, 100]) {
      expect(calculateScore({ ...ibgh, className, ibghPoints })).toEqual({
        complete: true, total: ibghPoints, errors: [], qualifications: [],
      });
    }
  });

  it.each([undefined, null, -0.01, 100.01, Infinity, NaN])("rejects %s as a complete result", ibghPoints => {
    expect(calculateScore({ ...ibgh, ibghPoints })).toMatchObject({
      complete: false, total: null, qualifications: [],
    });
  });

  it("requires the same event, date and profile references as THS", () => {
    for (const key of ["event", "date", "dogId", "handlerId", "dog", "handler"]) {
      expect(calculateScore({ ...ibgh, [key]: "" }).total).toBeNull();
    }
  });

  it("compares best results by level and excludes incomplete entries", () => {
    const ids = bestIds([
      ibgh, makeResult(), { ...ibgh, id: "lower", ibghPoints: 80 },
      { ...ibgh, id: "draft", event: "", ibghPoints: 100 },
      { ...ibgh, id: "second", className: "FCI-IBGH2", ibghPoints: 75 },
    ]).total;
    expect(ids).toEqual(new Set(["1", "ibgh", "second"]));
  });

  it.each(IBGH_LEVELS)("publishes only the club summary for %s", className => {
    for (const ibghPoints of [0, 94.5, 100]) {
      const result = { ...ibgh, className, ibghPoints, handlerBirthDate: "1990-02-01", notes: "privat" };
      expect(resultPublication(result)).toEqual({
        result_id: result.id, author_name: result.handler, dog_name: result.dog,
        event_name: result.event, result_date: result.date, discipline: className,
        total: ibghPoints, source_updated_at: result.updatedAt,
      });
    }
  });

  it("keeps incomplete or out-of-range IBGH results out of the feed", () => {
    for (const fields of [
      { event: "" }, { handlerId: "" }, { dogId: "" }, { ibghPoints: null },
      { ibghPoints: -0.01 }, { ibghPoints: 100.01 },
    ]) {
      expect(() => resultPublication({ ...ibgh, ...fields })).toThrow(/vollständige/);
    }
  });
});
