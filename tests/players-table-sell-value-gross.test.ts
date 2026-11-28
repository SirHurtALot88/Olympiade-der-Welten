import { describe, expect, it } from "vitest";

import fs from "node:fs/promises";
import path from "node:path";

// Die MW-Spalte der Spielerliste zeigt (seit 28.11., Chris: „MW = aktueller VK und in Klammern die Diff
// zum normalen MW“) den BRUTTO-Verkaufspreis (Marktwert x Verkaufsfaktor), nicht den Netto-Erloes.
// Der Buyout haengt am Vertrag, nicht am Spieler, und machte die Zahl bei Mehrjahresvertraegen negativ.

async function read(relativePath: string): Promise<string> {
  return fs.readFile(path.join(process.cwd(), relativePath), "utf8");
}

function stripComments(source: string): string {
  return source
    .split("\n")
    .filter((line) => {
      const trimmed = line.trimStart();
      return !trimmed.startsWith("//") && !trimmed.startsWith("*") && !trimmed.startsWith("/*");
    })
    .join("\n");
}

describe("MW-Spalte zeigt den Bruttopreis (VK)", () => {
  it("rendert grossSalePrice (ueber resolveMwVkAnzeige) statt des Netto-Erloeses", async () => {
    const source = stripComments(await read("app/foundation/players-table/FoundationPlayersTableNewLook.tsx"));

    expect(source).toContain("vkBrutto: row.sellPreview?.grossSalePrice");
    expect(source).not.toContain("vkBrutto: row.sellPreview?.expectedSellValue");
  });

  it("sortiert nach demselben Wert, der angezeigt wird", async () => {
    // Anzeige != Sortierschluessel waere ein stiller Bug: die Spalte sortiert dann sichtbar falsch.
    const source = stripComments(await read("lib/foundation/tabs/use-foundation-cross-tab-player-directory.ts"));

    expect(source.match(/vkBrutto: row\.sellPreview\?\.grossSalePrice/g)?.length).toBe(2);
    expect(source).not.toContain("vkBrutto: row.sellPreview?.expectedSellValue");
  });

  it("weist den Buyout weiterhin aus, statt ihn zu verschweigen", async () => {
    const source = await read("app/foundation/players-table/FoundationPlayersTableNewLook.tsx");
    const cell = source.slice(source.indexOf('isColumnVisible("mw")'));

    expect(cell).toContain("buyoutCost");
    expect(cell).toContain("netto");
  });
});
