import { describe, expect, it } from "vitest";
import { wirkungJe30Tage, wirkungSumme, type WirkungInput } from "./wirkung";

const row = (o: Partial<WirkungInput> = {}): WirkungInput => ({ rate: 9, newRate: 8, action: "-1", adRevenue30: 100, ...o });

describe("Wirkung der Vorschläge in Euro", () => {
  it("-1 Punkt bei 100 € Anzeigenumsatz in 30 Tagen spart 1 €", () => {
    expect(wirkungJe30Tage(row())).toBe(-1);
    expect(wirkungJe30Tage(row({ action: "+1", rate: 5, newRate: 6, adRevenue30: 250 }))).toBe(2.5);
  });
  it("ohne Änderung oder ohne Umsatzzahl: null", () => {
    expect(wirkungJe30Tage(row({ action: "halten", newRate: 9 }))).toBeNull();
    expect(wirkungJe30Tage(row({ adRevenue30: null }))).toBeNull();
  });
  it("Summe und umsatzgewichteter Schnitt", () => {
    // A: 9 % auf 300 € Umsatz → 8 %; B: 9 % auf 100 € bleibt: Schnitt jetzt 9,00 %, danach (8×300 + 9×100)/400 = 8,25 %
    const s = wirkungSumme([row({ adRevenue30: 300 }), row({ action: "halten", newRate: 9, adRevenue30: 100 }), row({ adRevenue30: null })]);
    expect(s.gebuehrDelta).toBe(-3);
    expect(s.schnittJetzt).toBe(9);
    expect(s.schnittDanach).toBe(8.25);
    expect(s.mitVorschlag).toBe(2);
    expect(s.mitZahl).toBe(1);
  });
});
