import { describe, expect, it } from "vitest";
import { getNextSwipeTab, getTabTransitionDirection, isSportTab, PANEL_LABELS, primaryTab, PRIMARY_TABS } from "./appNavigation";

describe("primary navigation", () => {
  it("keeps the same five destinations and groups statistics under results", () => {
    expect(PRIMARY_TABS).toEqual(["dashboard", "judge", "new", "results", "profiles"]);
    expect(primaryTab("stats")).toBe("results");
    expect(primaryTab("profiles")).toBe("profiles");
  });

  it("keeps Home and profiles global and reserves the header back action for three panels", () => {
    expect([...PRIMARY_TABS, "stats" as const].filter(isSportTab)).toEqual(["judge", "new", "results", "stats"]);
    expect(Object.keys(PANEL_LABELS)).toEqual(["notifications", "cloud", "settings"]);
  });

  it("keeps screen transitions and swipe order consistent", () => {
    expect(getTabTransitionDirection("dashboard", "results")).toBe("forward");
    expect(getTabTransitionDirection("stats", "judge")).toBe("backward");
    expect(getNextSwipeTab("dashboard")).toBe("judge");
    expect(getNextSwipeTab("judge")).toBe("new");
    expect(getNextSwipeTab("new")).toBe("results");
    expect(getNextSwipeTab("results")).toBe("stats");
    expect(getNextSwipeTab("stats")).toBeNull();
  });
});
