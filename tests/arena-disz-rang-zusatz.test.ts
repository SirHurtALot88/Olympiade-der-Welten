import { describe, expect, it } from "vitest";

import { diszRangZusatz } from "@/app/foundation/battle-arena/ArenaVorraum";

const basis = { gesamt: 25, gesamtVon: 40, quelle: "kader" as const };

describe("Rang unter der Teamkarte", () => {
  it("zählt in einer geteilten Liga nur die eigene Liga", () => {
    expect(diszRangZusatz({ ...basis, liga: 5, ligaName: "Liga 1", ligaGroesse: 20 })).toBe("Liga 1 · 5. von 20");
  });

  it("nimmt ohne Ligateilung den Rang unter allen", () => {
    expect(diszRangZusatz({ ...basis, liga: null, ligaName: null })).toBe("25. von 40");
  });
});
