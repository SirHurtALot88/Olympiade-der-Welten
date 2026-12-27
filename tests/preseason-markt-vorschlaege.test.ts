import { describe, expect, it } from "vitest";

import { waehleVorschlaege, type VorschlagKandidat } from "@/app/foundation/saison-woche/preseason/markt-vorschlaege";

const k = (daten: string, gehalt: number, plaetze: number[], fee = 0, handgeld = 0): VorschlagKandidat<string> => ({ daten, gehalt, plaetze, fee, handgeld });
const offen = { gehaltFrei: Infinity, transferFrei: Infinity, kasse: 100, kaderPlaetze: 3 };
const namen = (wahl: { daten: string }[]) => wahl.map((w) => w.daten);

describe("Marktvorschläge der Assistentin", () => {
  it("schlägt nur vor, was zusammen ins Gehaltsbudget passt", () => {
    const zeilen = [k("teuerA", 8, [4, 0, 0]), k("teuerB", 8, [0, 4, 0]), k("teuerC", 8, [0, 0, 4]), k("billig", 1, [0, 0, 3])];
    const wahl = waehleVorschlaege(zeilen, { ...offen, gehaltFrei: 17 });
    expect(wahl.reduce((s, w) => s + w.gehalt, 0)).toBeLessThanOrEqual(17);
    expect(namen(wahl)).toEqual(["teuerA", "teuerB", "billig"]);
  });

  it("nimmt keinen, der allein mehr als das halbe freie Gehalt frisst", () => {
    const wahl = waehleVorschlaege([k("star", 15, [9, 9, 9]), k("normal", 8, [2, 0, 0])], { ...offen, gehaltFrei: 18 });
    expect(namen(wahl)).toEqual(["normal"]);
  });

  it("füllt verschiedene Lücken statt dreimal dieselbe", () => {
    const wahl = waehleVorschlaege([k("a", 1, [5, 0, 0]), k("b", 1, [4, 0, 0]), k("c", 1, [0, 2, 0]), k("d", 1, [0, 0, 1])], offen);
    expect(namen(wahl)).toEqual(["a", "c", "d"]);
    expect(wahl.map((w) => w.disziplin)).toEqual([0, 1, 2]);
  });

  it("achtet auf Kasse mit Handgeld und auf den Kaderplatz", () => {
    const zeilen = [k("a", 1, [3, 0], 6, 2), k("b", 1, [0, 3], 6, 2)];
    expect(waehleVorschlaege(zeilen, { ...offen, kasse: 10 })).toHaveLength(1);
    expect(waehleVorschlaege(zeilen, { ...offen, kaderPlaetze: 0 })).toEqual([]);
    expect(waehleVorschlaege(zeilen, { ...offen, transferFrei: 5 })).toEqual([]);
  });

  it("zeigt weniger als drei, wenn nichts Neues dazukommt", () => {
    expect(namen(waehleVorschlaege([k("a", 1, [5, 5]), k("b", 1, [3, 3])], offen))).toEqual(["a"]);
  });
});
