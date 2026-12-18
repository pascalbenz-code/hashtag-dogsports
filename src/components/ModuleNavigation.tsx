import type { CSSProperties } from "react";
import { BarChart3, ClipboardList, Home, Plus, Scale } from "lucide-react";
import { TAB_ORDER, type SportModule, type Tab } from "../domain/appNavigation";

const destinations = {
  dashboard: { icon: Home, label: "Dashboard", compact: "Dashboard" },
  judge: { icon: Scale, label: "Leistungsrichter", compact: "Richter" },
  results: { icon: ClipboardList, label: "Ergebnisse", compact: "Ergebnisse" },
  new: { icon: Plus, label: "Neuer Eintrag", compact: "Neu" },
  stats: { icon: BarChart3, label: "Statistik", compact: "Statistik" },
};

interface ModuleNavigationProps {
  sportModule: SportModule;
  tab: Tab;
  onNavigate: (next: Tab) => void;
}

export function ModuleNavigation({ sportModule, tab, onNavigate }: ModuleNavigationProps) {
  return (
    <nav
      className="module-nav"
      aria-label={`Navigation ${sportModule.toUpperCase()}`}
      style={{
        "--active-index": TAB_ORDER.indexOf(tab),
        "--inactive-count": TAB_ORDER.length - 1,
      } as CSSProperties}
    >
      <div className="module-nav-track">
        <span className="module-nav-pill" aria-hidden="true" />
        {TAB_ORDER.map((key) => {
          const { icon: Icon, label, compact } = destinations[key];
          const active = key === tab;
          return (
            <button
              key={key}
              type="button"
              aria-label={label}
              title={label}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (!active) onNavigate(key);
              }}
            >
              <Icon aria-hidden="true" />
              <span className="module-nav-name" aria-hidden="true">
                <span className="nav-full">{label}</span>
                <span className="nav-compact">{compact}</span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
