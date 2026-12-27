import type { CSSProperties } from "react";
import { ClipboardList, House, Plus, Scale, UserRound } from "lucide-react";
import { PRIMARY_TABS, type PrimaryTab } from "../domain/appNavigation";

const destinations = {
  dashboard: { icon: House, label: "Home" },
  judge: { icon: Scale, label: "Richter" },
  new: { icon: Plus, label: "Erstellen" },
  results: { icon: ClipboardList, label: "Ergebnisse" },
  profiles: { icon: UserRound, label: "Profil" },
};

export function ModuleNavigation({ active, onNavigate }: {
  active: PrimaryTab;
  onNavigate: (tab: PrimaryTab) => void;
}) {
  return (
    <nav
      className="module-nav"
      aria-label="Navigation"
      style={{ "--active-index": PRIMARY_TABS.indexOf(active) } as CSSProperties}
    >
      <div className="module-nav-track">
        <span className="module-nav-pill" aria-hidden="true" />
        {PRIMARY_TABS.map((key) => {
          const { icon: Icon, label } = destinations[key];
          return (
            <button
              key={key}
              type="button"
              aria-current={active === key ? "page" : undefined}
              aria-label={label}
              onClick={() => onNavigate(key)}
            >
              <Icon aria-hidden="true" />
              <span className="module-nav-name">{label}</span>
            </button>
          );
        })}
      </div>
      <select className="module-nav-compact" aria-label="Navigation"
        value={active} onChange={(event) => onNavigate(event.target.value as PrimaryTab)}>
        {PRIMARY_TABS.map(key => <option key={key} value={key}>{destinations[key].label}</option>)}
      </select>
    </nav>
  );
}
