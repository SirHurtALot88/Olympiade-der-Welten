/**
 * Infofenster (07.12.): Erklärblöcke stehen an EINER Stelle (`lib/foundation/seiten-info.ts`), die Seiten tragen nur den ⓘ-Knopf.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { SEITEN_INFO, seitenInfoFuer, type SeitenInfoId } from "@/lib/foundation/seiten-info";
import { infoText } from "@/components/foundation/info-fenster/SeitenInfo";

describe("seiten-info", () => {
  it("jede Seite hat Titel und Abschnitte mit Inhalt", () => {
    for (const id of Object.keys(SEITEN_INFO) as SeitenInfoId[]) {
      const info = seitenInfoFuer(id);
      expect(info.titel.length).toBeGreaterThan(3);
      expect(info.abschnitte.length).toBeGreaterThan(0);
      for (const a of info.abschnitte) expect((a.absaetze?.length ?? 0) + (a.punkte?.length ?? 0)).toBeGreaterThan(0);
    }
  });

  it("Vorstandsseite ist nicht enthalten (kommt mit dem Mockup-Umbau)", () => {
    expect(Object.keys(SEITEN_INFO).some((k) => /vorstand|gespraech/i.test(k))).toBe(false);
  });

  it("**fett** wird zu <b>", () => {
    expect(renderToStaticMarkup(<>{infoText("a **b** c")}</>)).toBe("a <b>b</b> c");
  });

  it("jede Seiten-Id wird von mindestens einer Seite eingebunden", () => {
    const quellen = [
      "app/foundation/office/OfficePraemienTab.tsx",
      "app/foundation/finances/FinanzenModern.tsx",
      "app/foundation/sponsors-v2/SponsorenModern.tsx",
      "app/foundation/marketing/MarketingModern.tsx",
      "app/foundation/merkliste-v2/MerklisteClient.tsx",
      "app/foundation/transfermarkt-modern/TransfermarktModern.tsx",
      "app/foundation/team-modern/TeamDepthChart.tsx",
      "app/foundation/legacy-lineup-lab/EinsatzlisteGegnerTab.tsx",
    ].map((p) => readFileSync(p, "utf8")).join("\n");
    for (const id of Object.keys(SEITEN_INFO)) expect(quellen).toContain(`<SeitenInfo seite="${id}" />`);
  });
});
