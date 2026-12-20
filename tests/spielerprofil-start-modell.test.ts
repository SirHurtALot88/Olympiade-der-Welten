import { describe, expect, it } from "vitest";

import { baueAbsolutFelder, baueEntwicklungStart, kaderPlatzNachOvr, medianWert } from "@/lib/foundation/spielerprofil-start-modell";

// Scheibe P1 der Profil-Startseite (20.12.): reine Rechnung hinter Skala „Absolut“, Kaderplatz und Entwicklung seit Saisonstart.
const spieler = (id: string, wert: number) => ({ id, currentDisciplineValues: { zeitfahren: wert }, attributeSheetStats: {} }) as never;

describe("Profil-Startseite: Modell", () => {
  it("medianWert: Mitte des Felds, leer = null", () => {
    expect(medianWert([])).toBeNull();
    expect(medianWert([3, 1, 2])).toBe(2);
    expect(medianWert([1, 2, 3, 10])).toBe(2.5);
  });

  it("baueAbsolutFelder nimmt ALLE Spieler im Spiel, nicht nur die besten sechs je Kader", () => {
    const gameState = { players: [spieler("a", 50), spieler("b", 60), spieler("c", 40)] } as never;
    const felder = baueAbsolutFelder(gameState, ["zeitfahren"], (id) => ({ a: 1, b: 2, c: 3 })[id as "a"]);
    expect(felder.disziplinen.get("zeitfahren")).toEqual([50, 60, 40]);
    expect(felder.ovr).toEqual([1, 2, 3]);
  });

  it("kaderPlatzNachOvr: Platz 1 ist der Beste, ohne Team null", () => {
    const gameState = { rosters: [{ teamId: "T", playerId: "a" }, { teamId: "T", playerId: "b" }, { teamId: "X", playerId: "c" }] } as never;
    const ovr = (id: string) => ({ a: 40, b: 60, c: 90 })[id as "a"];
    expect(kaderPlatzNachOvr(gameState, "T", "a", ovr)).toEqual({ platz: 2, von: 2 });
    expect(kaderPlatzNachOvr(gameState, "T", "b", ovr)).toEqual({ platz: 1, von: 2 });
    expect(kaderPlatzNachOvr(gameState, null, "a", ovr)).toBeNull();
  });

  it("baueEntwicklungStart: ohne Spieler oder Werte null", () => {
    expect(baueEntwicklungStart({ players: [], season: { id: "s1" } } as never, "x")).toBeNull();
  });
});
