/**
 * DRAFT-ANZEIGE 19.12.: OVR aus der Sicht (Nebel-treu), Stufenfarbe der Teams-Tafel und der Disziplin-Ränge, Kartenfarben-Zähler.
 */
import { describe, expect, it } from "vitest";

import { rangStufe, teamSpaltenStufe } from "@/app/foundation/draft-modern/draft-liga";
import { ovrAusEignungen, ovrAusSicht } from "@/app/foundation/draft-modern/draft-ovr";
import { baueKartenfarbenLage, zaehleKartenfarben } from "@/app/foundation/draft-modern/DraftMeinKopf";
import { baueSichtWert, type SpielerSicht } from "@/lib/market/transfermarkt-sicht";

const sicht = (stufe: number, werte: Record<string, number | null>): SpielerSicht =>
  ({ playerId: "p", name: "P", stufe, exakt: stufe >= 5, disziplinen: Object.fromEntries(Object.entries(werte).map(([d, w]) => [d, baueSichtWert(w, stufe)])), achsen: {} as never, attribute: {} }) as SpielerSicht;

describe("OVR im Draft-Brett", () => {
  it("gescoutet: exakter Ø; ungescoutet: nur die 10er-Stufe, nie eine Zahl dazwischen", () => {
    expect(ovrAusSicht(sicht(5, { a: 80, b: 60 })).text).toBe("70");
    const grob = ovrAusSicht(sicht(0, { a: 83, b: 77 }));
    expect(grob.exakt).toBe(false);
    expect(grob.text).toMatch(/^\d+–\d+$/);
    expect(grob.bis! - grob.von!).toBe(9);
  });
  it("ohne Werte ?, Pool-Mittel ignoriert fehlende Werte", () => {
    expect(ovrAusSicht(sicht(5, {})).text).toBe("?");
    expect(ovrAusEignungen({ a: 80, b: null, c: 60 })).toBe(70);
    expect(ovrAusEignungen(null)).toBeNull();
  });
});

describe("Stufenfarbe der Liga-Tafel", () => {
  const werte = Array.from({ length: 40 }, (_, i) => i + 1);
  it("Rang 1 ist immer der beste: Kosten niedrig = blau, Kasse hoch = blau", () => {
    expect(teamSpaltenStufe(werte, 1, false)).toEqual({ farbe: "blau", rang: 1 });
    expect(teamSpaltenStufe(werte, 40, true)).toEqual({ farbe: "blau", rang: 1 });
    expect(teamSpaltenStufe(werte, 40, false).farbe).toBe("rot");
    expect(teamSpaltenStufe(werte, 1, true).farbe).toBe("rot");
  });
  it("Gleichstand gibt allen dieselbe Farbe (Draft-Start)", () => {
    expect(teamSpaltenStufe([5, 5, 5, 5], 5, true).farbe).toBe("blau");
  });
  it("Disziplin-Rang: oberste 10 % blau, unterste 10 % rot", () => {
    expect(rangStufe(1, 40)).toBe("blau");
    expect(rangStufe(4, 40)).toBe("blau");
    expect(rangStufe(5, 40)).toBe("gruen");
    expect(rangStufe(20, 40)).toBe("gelb");
    expect(rangStufe(40, 40)).toBe("rot");
  });
});

describe("Kartenfarben im Kader", () => {
  it("zählt die Klassen nach Formkartenfarbe", () => {
    expect(zaehleKartenfarben(["Tank", "Warlord", "Rogue", "Mage", "Bard", "Quatsch", null])).toEqual({ red: 2, green: 1, blue: 1, yellow: 1 });
  });
});

describe("Kartenfarben-Lage im Draft", () => {
  it("Liga-Ø je Team und freie gute Spieler je Farbe", () => {
    const lage = baueKartenfarbenLage({
      kader: [
        { teamId: "A", className: "Warlord" },
        { teamId: "A", className: "Warlord" },
        { teamId: "B", className: "Warlord" },
        { teamId: "B", className: "Sprinter" },
      ],
      teamIds: ["A", "B"],
      freieObereStufe: ["Warlord", "Warlord", "Sprinter"],
    });
    const gesamt = Object.values(lage.liga).reduce((a, b) => a + b, 0);
    expect(gesamt).toBeCloseTo(2, 5);
    expect(Object.values(lage.frei).reduce((a, b) => a + b, 0)).toBe(3);
  });
});
