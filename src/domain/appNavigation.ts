export type SportModule = "ths" | "ibgh";
export const PRIMARY_TABS = ["dashboard", "judge", "new", "results", "profiles"] as const;
export type PrimaryTab = (typeof PRIMARY_TABS)[number];
export type Tab = Exclude<PrimaryTab, "profiles"> | "stats";

export function primaryTab(tab: Tab, profiles: boolean): PrimaryTab {
  if (profiles) return "profiles";
  return tab === "stats" ? "results" : tab;
}

const screens: readonly Tab[] = ["dashboard", "judge", "new", "results", "stats"];

export function getTabTransitionDirection(current: Tab, next: Tab) {
  if (current === next) return "lateral" as const;
  return screens.indexOf(next) > screens.indexOf(current) ? "forward" as const : "backward" as const;
}

export function getNextSwipeTab(tab: Tab): Tab | null {
  return screens[screens.indexOf(tab) + 1] ?? null;
}
