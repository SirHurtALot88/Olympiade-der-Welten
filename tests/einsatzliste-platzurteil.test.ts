import { describe, expect, it } from "vitest";

import { feldAusschnitt, ordneVierergruppe } from "@/lib/lineups/einsatzliste-diszi-rang";
import { findeTausche, urteilePlaetze } from "@/lib/lineups/einsatzliste-platzurteil";

describe("urteilePlaetze", () => {
  it("nennt genau einen besten Platz und den fast gleich starken, schonenden", () => {
    const u = urteilePlaetze([
      { key: "duellant", wert: 63.7, last: 14.7 },
      { key: "angreifer", wert: 62.0, last: 19.4 },
      { key: "techniker", wert: 63.6, last: 11.2 },
      { key: "ohne", wert: null, last: null },
    ]);
    expect(u.get("duellant")?.art).toBe("bester");
    expect(u.get("techniker")).toMatchObject({ art: "schont", abstand: 0.1, ersparnis: 3.5 });
    expect(u.get("angreifer")).toMatchObject({ art: "rest", abstand: 1.7 });
    expect(u.has("ohne")).toBe(false);
  });

  it("nimmt bei Gleichstand den schonenderen Platz", () => {
    const u = urteilePlaetze([
      { key: "a", wert: 50, last: 20 },
      { key: "b", wert: 50, last: 15 },
    ]);
    expect(u.get("b")?.art).toBe("bester");
    expect(u.get("a")?.art).toBe("rest");
  });
});

describe("findeTausche", () => {
  const werte: Record<string, Record<string, number>> = {
    anna: { s1: 40, s2: 60 },
    ben: { s1: 60, s2: 40 },
    cem: { s1: 41, s2: 39 },
  };
  const rechne = (belegung: Record<string, string>) =>
    findeTausche({
      slotKeys: ["s1", "s2"],
      belegung,
      spielerIds: Object.keys(werte),
      wert: (id, s) => werte[id]![s]!,
      kannSpielen: () => true,
    });

  it("schweigt, wenn die Aufstellung schon die beste ist", () => {
    expect(rechne({ s1: "ben", s2: "anna" }).size).toBe(0);
  });

  it("schlägt den Platztausch einmal vor, nicht auf beiden Karten", () => {
    const t = rechne({ s1: "anna", s2: "ben" });
    expect([...t.values()]).toHaveLength(1);
    expect([...t.values()][0]?.gewinn).toBe(40);
  });

  it("nennt je freien Spieler höchstens einen Platz", () => {
    const t = findeTausche({
      slotKeys: ["s1", "s2"],
      belegung: { s1: "x", s2: "y" },
      spielerIds: ["x", "y", "stark"],
      wert: (id, s) => (id === "stark" ? (s === "s1" ? 80 : 70) : 30),
      kannSpielen: () => true,
    });
    expect([...t.entries()]).toEqual([["s1", { spielerId: "stark", vonSlot: null, gewinn: 50 }]]);
  });
});

describe("ordneVierergruppe", () => {
  const zeile = (teamId: string, gesamt: number | null) => ({ teamId, name: teamId, kuerzel: teamId, liga: null, ligaName: null, gesamt, gesamtVon: 40, quelle: "kader" as const });

  it("reiht alle vier nach Rang, ohne Rang hinten, und markiert das eigene Team", () => {
    const feld = ordneVierergruppe(zeile("wir", 14), [zeile("a", null), zeile("b", 3), zeile("c", 22)]);
    expect(feld.map((z) => z.teamId)).toEqual(["b", "wir", "c", "a"]);
    expect(feld.filter((z) => z.eigen).map((z) => z.teamId)).toEqual(["wir"]);
  });
});

describe("feldAusschnitt", () => {
  const feld = (anzahl: number, wir: number) => Array.from({ length: anzahl }, (_, i) => ({ platz: i + 1, eigen: i + 1 === wir }));
  const plaetze = (anzahl: number, wir: number) => feldAusschnitt(feld(anzahl, wir)).map((z) => z.platz);

  it("lässt die Vierergruppe ganz stehen", () => {
    expect(plaetze(4, 3)).toEqual([1, 2, 3, 4]);
  });

  it("zeigt aus der ganzen Liga die Spitze, den Vordermann und uns", () => {
    expect(plaetze(20, 14)).toEqual([1, 13, 14]);
    expect(plaetze(16, 16)).toEqual([1, 15, 16]);
  });

  it("zeigt die ersten drei, wenn wir selbst vorn stehen", () => {
    expect(plaetze(20, 1)).toEqual([1, 2, 3]);
    expect(plaetze(20, 3)).toEqual([1, 2, 3]);
    expect(plaetze(20, 4)).toEqual([1, 3, 4]);
  });
});
