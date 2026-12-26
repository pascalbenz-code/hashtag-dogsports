export type SportModule = "ths" | "ibgh";
export const PRIMARY_TABS = ["dashboard", "judge", "new", "results", "profiles"] as const;
export type PrimaryTab = (typeof PRIMARY_TABS)[number];
export type Tab = PrimaryTab | "stats";
export const PANEL_LABELS = {
  notifications: "Benachrichtigungen schließen",
  cloud: "Cloud-Sicherung schließen",
  settings: "Einstellungen schließen",
};
export type AppPanel = keyof typeof PANEL_LABELS;

export const isSportTab = (tab: Tab) => tab !== "dashboard" && tab !== "profiles";

export function primaryTab(tab: Tab): PrimaryTab {
  return tab === "stats" ? "results" : tab;
}

const screens: readonly Tab[] = ["dashboard", "judge", "new", "results", "stats", "profiles"];

export function getTabTransitionDirection(current: Tab, next: Tab) {
  if (current === next) return "lateral" as const;
  return screens.indexOf(next) > screens.indexOf(current) ? "forward" as const : "backward" as const;
}

export function getNextSwipeTab(tab: Tab): Tab | null {
  if (tab === "stats") return null;
  return screens[screens.indexOf(tab) + 1] ?? null;
}
