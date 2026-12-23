import { describe, expect, it } from "vitest";

import { budgetJeSpieler } from "@/lib/market/budget-je-spieler";

describe("Budget je Spieler (Chris 23.12.)", () => {
  it("teilt das freie Budget durch die bis zur Wunschgröße fehlenden Spieler", () => {
    expect(budgetJeSpieler({ frei: 100, kader: 7, wunsch: 14 })).toMatchObject({ art: "offen", fehlen: 7, jeSpieler: 14.2 });
    expect(budgetJeSpieler({ frei: 98, kader: 7, wunsch: 14 })).toMatchObject({ art: "offen", jeSpieler: 14 });
  });
  it("zeigt keinen Wert je Spieler, wenn die Wunschgröße erreicht ist", () => {
    expect(budgetJeSpieler({ frei: 100, kader: 14, wunsch: 14 })).toEqual({ art: "erreicht", wunsch: 14 });
    expect(budgetJeSpieler({ frei: 100, kader: 16, wunsch: 14 })).toEqual({ art: "erreicht", wunsch: 14 });
  });
  it("rechnet bei leerem oder überzogenem Topf mit 0 und schweigt ohne Wunschgröße", () => {
    expect(budgetJeSpieler({ frei: -5, kader: 10, wunsch: 12 })).toMatchObject({ jeSpieler: 0 });
    expect(budgetJeSpieler({ frei: 50, kader: 10, wunsch: null })).toBeNull();
    expect(budgetJeSpieler({ frei: Number.POSITIVE_INFINITY, kader: 10, wunsch: 12 })).toBeNull();
  });
});
