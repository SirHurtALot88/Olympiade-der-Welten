import { describe, expect, it } from "vitest";

// Reiter „Leistung“ (22.12.): die Anzeige-Regeln der Tabelle „Einsatz für Einsatz“ (Bestwerte, Sortierung).
import { ausfallText, bestwerteDerSaison, sortiereZeilen } from "@/lib/foundation/spielerprofil-leistung-ansicht";
import type { SaisonZeile } from "@/lib/foundation/spielerprofil-leistung-saison";

const zeile = (spieltag: number, werte: Partial<SaisonZeile> = {}) =>
  ({ spieltag, art: "gespielt", pp: null, delta: null, platz: null, form: null, disziplinen: [], kaderRaenge: null, aufgestellt: null, ...werte }) as SaisonZeile;

const form = (nachher: number) => ({ vorher: 50, nachher, delta: nachher - 50, bremse: null });
const ctx = { label: (id: string) => id, hinweis: () => null };

describe("Reiter Leistung: Anzeige-Regeln", () => {
  it("findet den Bestwert je Spalte (mehr als zwei Werte)", () => {
    const zeilen = [
      zeile(1, { pp: 0.3, delta: -1, platz: 72, form: form(43) }),
      zeile(2, { pp: 3.5, delta: 0.4, platz: 53, form: form(41) }),
      zeile(3, { pp: 2.7, delta: 1.2, platz: 73, form: form(29) }),
      zeile(4, { art: "kommt", pp: 9, platz: 1 }),
    ];
    expect(bestwerteDerSaison(zeilen)).toEqual({ pp: 3.5, delta: 1.2, platz: 53, form: 43 });
  });

  it("kennt unter zwei Werten keinen Bestwert", () => {
    expect(bestwerteDerSaison([zeile(1, { pp: 3, delta: -0.5 })])).toEqual({ pp: null, delta: null, platz: null, form: null });
  });

  it("stellt Zeilen ohne Wert in beiden Richtungen ans Ende", () => {
    const zeilen = [zeile(1), zeile(2, { pp: 1 }), zeile(3, { pp: 4 })];
    expect(sortiereZeilen(zeilen, "pp", -1, ctx).map((z) => z.spieltag)).toEqual([3, 2, 1]);
    expect(sortiereZeilen(zeilen, "pp", 1, ctx).map((z) => z.spieltag)).toEqual([2, 3, 1]);
  });

  it("nennt bei einer Verletzung Diagnose und verpasste Disziplinen", () => {
    const z = zeile(4, { art: "verletzt", disziplinen: ["Staffel", "TDM"] });
    expect(ausfallText(z, ctx.label, { diagnose: "Zerrung", schwere: "leicht" }, false)).toBe("Verletzt gefehlt: Zerrung (leicht) · Staffel und TDM verpasst");
  });
});
