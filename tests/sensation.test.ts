import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { abstuerzeAm, abweichungenAm, papierStufe, sensationenAm } from "@/lib/season/sensation";

type Starter = { id: string; wert: number; platz: number };

/** Ein Spieltag mit einer Disziplin; `starter` ueberschreibt einzelne Plaetze eines Feldes, in dem sonst Wert = Platz ist. */
function stand(feld: number, starter: Starter[], status = "preview_applied"): GameState {
  const belegt = new Set(starter.map((s) => s.platz));
  const belegteWerte = new Set(starter.map((s) => s.wert));
  const freiePlaetze = Array.from({ length: feld }, (_, i) => i + 1).filter((p) => !belegt.has(p));
  const freieWerte = Array.from({ length: feld }, (_, i) => feld - i).filter((w) => !belegteWerte.has(w));
  const alle = [...starter, ...freiePlaetze.map((platz, i) => ({ id: `rest-${platz}`, wert: freieWerte[i]!, platz }))];
  return {
    season: { id: "season-1" },
    seasonState: {
      matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: "matchday-12", status }],
      playerDisciplinePerformances: alle.map((s) => ({
        matchdayResultId: "r1",
        disciplineId: "climbing",
        playerId: s.id,
        teamId: "P-C",
        baseValue: s.wert,
        rankInDiscipline: s.platz,
      })),
    },
  } as unknown as GameState;
}

/** Wert, der in einem 240er-Feld (Werte 1 bis 240) genau Rang `rang` ergibt. */
const wertFuerRang = (rang: number) => 240 - rang + 1;

describe("Sensation: Platz gegen Rang nach Werten", () => {
  it("erkennt den Prueffall (Rang 192 von 240, Platz 20)", () => {
    const gs = stand(240, [{ id: "bittersweet", wert: wertFuerRang(192), platz: 20 }]);
    const [s] = sensationenAm(gs, "matchday-12");
    expect(s).toMatchObject({ playerId: "bittersweet", teamId: "P-C", disciplineId: "climbing", platz: 20, rangNachWert: 192, feld: 240 });
    expect(s!.sprung).toBeCloseTo((192 - 20) / 240);
  });

  it("verlangt beides: vorderes Zehntel und mindestens das halbe Feld Sprung", () => {
    // Rang 143 auf Platz 18 reicht noch (Sprung 0,52), Platz 25 liegt ausserhalb des Zehntels, Rang 130 springt zu wenig.
    expect(sensationenAm(stand(240, [{ id: "a", wert: wertFuerRang(143), platz: 18 }]), "matchday-12")).toHaveLength(1);
    expect(sensationenAm(stand(240, [{ id: "b", wert: wertFuerRang(200), platz: 25 }]), "matchday-12")).toHaveLength(0);
    expect(sensationenAm(stand(240, [{ id: "c", wert: wertFuerRang(130), platz: 12 }]), "matchday-12")).toHaveLength(0);
  });

  it("nennt einen am selben Spieltag Verletzten nicht Absturz", () => {
    const gs = stand(240, [{ id: "favorit", wert: wertFuerRang(3), platz: 180 }]);
    gs.seasonState.injuryEvents = [{ seasonId: "season-1", matchdayId: "matchday-12", playerId: "favorit", result: "injured" }] as GameState["seasonState"]["injuryEvents"];
    expect(abstuerzeAm(gs, "matchday-12")).toEqual([]);
  });

  it("meldet den Absturz eines Favoriten", () => {
    const gs = stand(240, [{ id: "favorit", wert: wertFuerRang(3), platz: 180 }]);
    expect(abstuerzeAm(gs, "matchday-12")).toMatchObject([{ playerId: "favorit", rangNachWert: 3, platz: 180 }]);
    expect(sensationenAm(gs, "matchday-12")).toHaveLength(0);
  });

  it("schweigt bei kleinem Feld und bei nicht gewertetem Spieltag", () => {
    expect(abweichungenAm(stand(12, [{ id: "a", wert: 1, platz: 1 }]), "matchday-12")).toEqual([]);
    expect(abweichungenAm(stand(240, [{ id: "a", wert: 1, platz: 1 }], "preview_only"), "matchday-12")).toEqual([]);
  });

  it("nennt fuer die Anzeige nur eine Stufe", () => {
    expect([3, 40, 100, 160, 192].map((r) => papierStufe(r, 240))).toEqual(["spitze", "vorn", "mitte", "hinten", "ende"]);
    // Nur die letzten fuenf Prozent sind "letzte" (Gegenstueck zu "spitze").
    expect([228, 229, 235, 240].map((r) => papierStufe(r, 240))).toEqual(["ende", "letzte", "letzte", "letzte"]);
  });
});
