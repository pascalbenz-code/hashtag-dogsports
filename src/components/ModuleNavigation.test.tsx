import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ModuleNavigation } from "./ModuleNavigation";
import { PRIMARY_TABS } from "../domain/appNavigation";

describe("persistent navigation", () => {
  it.each(PRIMARY_TABS)("shows all five labels when %s is selected", active => {
    const html = renderToStaticMarkup(
      <ModuleNavigation active={active} sportModule="ths" onNavigate={vi.fn()} />,
    );
    expect(html.match(/<button /g)).toHaveLength(5);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    const labels = Array.from(html.matchAll(/class="module-nav-name">([^<]+)</g), m => m[1]);
    expect(labels).toEqual(["Home", "Richter", "Erstellen", "Ergebnisse", "Profil"]);
    expect(html).toContain(`aria-current="page" aria-label="${labels[PRIMARY_TABS.indexOf(active)]}"`);
  });
});
