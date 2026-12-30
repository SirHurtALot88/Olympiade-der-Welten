import { describe, expect, it } from "vitest";

import { effizienzMindestEinsaetze, effizienzSortWert, effizienzText, ppJePreis } from "@/lib/foundation/bestenlisten/effizienz";

describe("Player Points je Marktwert und Gehalt", () => {
  it("genauer Preis ergibt eine Zahl", () => {
    const w = ppJePreis(24, { von: 10, bis: 10 });
    expect(effizienzText(w)).toBe("2,40");
    expect(effizienzText(w, 1)).toBe("2,4");
    expect(effizienzSortWert(w)).toBeCloseTo(2.4);
  });

  it("Spanne (Nebel) ergibt eine Spanne, sortiert nach der Untergrenze", () => {
    const w = ppJePreis(24, { von: 8, bis: 12 });
    expect(effizienzText(w)).toBe("2,0–3,0");
    expect(effizienzSortWert(w)).toBeCloseTo(2.0);
  });

  it("Gehaltsstufe ab 0 ist nach oben offen", () => {
    const w = ppJePreis(10, { von: 0, bis: 4 });
    expect(effizienzText(w)).toBe("ab 2,5");
    expect(effizienzSortWert(w)).toBeCloseTo(2.5);
  });

  it("ohne Preis keine Zahl", () => {
    expect(effizienzText(ppJePreis(10, null))).toBe("–");
    expect(ppJePreis(10, { von: 0, bis: 0 })).toBeNull();
  });

  it("Mindest-Einsätze sind ein Viertel der gespielten Spieltage", () => {
    expect(effizienzMindestEinsaetze(1)).toBe(1);
    expect(effizienzMindestEinsaetze(11)).toBe(3);
    expect(effizienzMindestEinsaetze(20)).toBe(5);
  });
});
