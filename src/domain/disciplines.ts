import type { SportModule } from "./appNavigation";
import { IBGH_LEVELS, type CompetitionClass, type CompetitionResult, type IbghLevel, type ThsClass } from "./types";

const THS_CLASSES: readonly ThsClass[] = [
  "FCI-VK1",
  "FCI-VK2",
  "FCI-VK3",
  "VDH-S-VK",
  "VDH-HL",
  "VDH-DK",
];

export const COMPETITION_CLASSES: readonly CompetitionClass[] = [...THS_CLASSES, ...IBGH_LEVELS];
export const classesForSport = (sport: SportModule): readonly CompetitionClass[] =>
  sport === "ibgh" ? IBGH_LEVELS : THS_CLASSES;

export const isIbgh = (value: CompetitionClass): value is IbghLevel =>
  IBGH_LEVELS.some(level => level === value);

export const sportForClass = (value: CompetitionClass): SportModule =>
  isIbgh(value) ? "ibgh" : "ths";

export const IBGH_MAX_POINTS = 100;

export const CLASS_LABELS: Record<CompetitionClass, string> = {
  "FCI-IBGH1": "FCI-IBGH1",
  "FCI-IBGH2": "FCI-IBGH2",
  "FCI-IBGH3": "FCI-IBGH3",
  "FCI-VK1": "VDH-VK1",
  "FCI-VK2": "VDH-VK2",
  "FCI-VK3": "VDH-VK3",
  "VDH-S-VK": "VDH-S-VK · Sprint-Vierkampf",
  "VDH-HL": "VDH-HL · Hindernislauf",
  "VDH-DK": "VDH-DK · Dreikampf",
};

export const isVierkampf = (className: CompetitionClass) =>
  className === "FCI-VK1" || className === "FCI-VK2" || className === "FCI-VK3";
export const isTimeResult = (className: CompetitionClass) => className === "VDH-HL";
export const hurdleReferenceClass = (
  className: ThsClass,
): "FCI-VK1" | "FCI-VK2" | "FCI-VK3" =>
  className === "VDH-S-VK"
    ? "FCI-VK3"
    : className === "VDH-DK"
      ? "FCI-VK2"
      : className === "VDH-HL"
        ? "FCI-VK1"
        : className;

export const normalizedCrossCountryTime = (result: CompetitionResult) => {
  const run = result.crossCountry;
  if (!run || run.timeSeconds === null || run.distanceMeters === null || run.distanceMeters <= 0)
    return null;
  return Math.round(((run.timeSeconds * 1000) / run.distanceMeters / 10) * 100) / 100;
};
