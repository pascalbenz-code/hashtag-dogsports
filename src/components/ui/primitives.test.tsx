import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { Card } from "./card";
import { HoldToConfirmButton } from "./HoldToConfirmButton";

describe("UI primitives", () => {
  it("uses semantic button variants and sizes", () => {
    const html = renderToStaticMarkup(
      <Button variant="danger" size="sm">
        Löschen
      </Button>,
    );
    expect(html).toContain("app-button");
    expect(html).toContain("app-button-danger");
    expect(html).toContain("app-button-sm");
  });

  it("uses the semantic app card surface", () => {
    const html = renderToStaticMarkup(<Card>Inhalt</Card>);
    expect(html).toContain('class="app-card"');
  });

  it("keeps a compact hold action named, described and safe inside a form", () => {
    const html = renderToStaticMarkup(
      <HoldToConfirmButton compact label="Datensatz löschen" disabled onConfirm={() => {}} />,
    );
    expect(html).toContain('type="button"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-label="Datensatz löschen"');
    expect(html).toContain("1,2 Sekunden halten");
    expect(html).toContain(">Abbrechen</button>");
    expect(html).toContain("Eingabe- oder Leertaste");
    const hint = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(hint).toBeTruthy();
    expect(html).toContain(`id="${hint}"`);
  });
});
