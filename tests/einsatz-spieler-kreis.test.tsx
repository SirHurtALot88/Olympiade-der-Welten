import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/data/mediaAssets", async (orig) => {
  const echt = await orig<typeof import("@/lib/data/mediaAssets")>();
  return { ...echt, getPlayerPortraitBrowserUrl: (id: string, url?: string | null) => (id === "abu-t" && !url ? null : echt.getPlayerPortraitBrowserUrl(id, url ?? null, null)) };
});

import { SpielerKreis } from "@/app/foundation/legacy-lineup-lab/SpielerKreis";

/** Chris 07.12.: im Kreis immer das echte Porträt, die Pixel-Figur klein daneben (nur wenn vorhanden); ohne Porträt die Figur groß; ohne beides Initialen. */
describe("Einsatzliste: Spieler-Kreis", () => {
  it("Porträt plus Figur: Porträt im Kreis, Figur klein", () => {
    const html = renderToStaticMarkup(<SpielerKreis klasse="x" name="Abu T" spielerId="abu-t" url="/portrait.png" />);
    expect(html).toContain('data-testid="elm-kreis-portrait"');
    expect(html).toContain("elm-kreis__fig is-klein");
    expect(html).not.toContain("is-gross");
  });
  it("ohne Porträt: Figur groß im Kreis", () => {
    const html = renderToStaticMarkup(<SpielerKreis klasse="x" name="Abu T" spielerId="abu-t" url={null} />);
    expect(html).not.toContain('data-testid="elm-kreis-portrait"');
    expect(html).toContain("elm-kreis__fig is-gross");
  });
  it("ohne beides: nur Initialen", () => {
    const html = renderToStaticMarkup(<SpielerKreis klasse="x" name="Zed Nobody" spielerId="gibt-es-nicht" url={null} />);
    expect(html).not.toContain("<img");
    expect(html).toContain("ZN");
  });
});
