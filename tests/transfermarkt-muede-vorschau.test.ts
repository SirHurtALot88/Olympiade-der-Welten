import { describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { baueMuedeVorschau, baueSichtSpieler, heutigeErschoepfung, mitKandidat } from "@/lib/market/transfermarkt-muede-vorschau";

const TAGE = ["md1", "md2", "md3", "md4", "md5", "md6"];

const spieler = (id: string, hockey: number, extra: Record<string, unknown> = {}) =>
  ({ id, name: id.toUpperCase(), traitsPositive: [], traitsNegative: [], trainingMode: "mittel", fatigue: 30, disciplineRatings: { hockey, tdm: hockey - 5 }, ...extra }) as unknown as Player;

/** Kleiner Stand: vier eigene Spieler, jeden Spieltag Hockey und TDM mit je zwei Plätzen, dazu ein fremder Spieler. */
function stand(fremd: Record<string, unknown> = {}): GameState {
  return {
    season: { id: "season-1", matchdayIds: TAGE },
    matchdayState: { matchdayId: "md1", status: "open" },
    players: [spieler("a", 60), spieler("b", 55), spieler("c", 50), spieler("d", 45), spieler("x", 70, fremd)],
    rosters: [
      ...["a", "b", "c", "d"].map((playerId) => ({ id: `r-${playerId}`, teamId: "t1", playerId })),
      { id: "r-x", teamId: "t2", playerId: "x" },
    ],
    teams: [{ teamId: "t1" }, { teamId: "t2" }],
    seasonState: {
      disciplineSchedule: TAGE.map((matchdayId) => ({
        seasonId: "season-1",
        matchdayId,
        discipline1: { disciplineId: "hockey", playerCount: 2 },
        discipline2: { disciplineId: "tdm", playerCount: 2 },
      })),
      lineupDrafts: [],
      playerAvailabilityState: [],
    },
  } as unknown as GameState;
}

const kandidat = { playerId: "x", eignung: { hockey: 65, tdm: 62 } };

describe("Müdigkeits-Vorschau des Transfermarkts", () => {
  it("rechnet je restlichem Spieltag ohne und mit dem Neuen; mit ihm werden die eigenen Spieler weniger müde", () => {
    const v = baueMuedeVorschau(stand(), "t1", kandidat);
    expect(v.tage).toHaveLength(TAGE.length);
    const letzter = v.tage[v.tage.length - 1]!;
    expect(letzter.mit!).toBeLessThan(letzter.ohne);
    expect(v.entlastet.length).toBeGreaterThan(0);
    expect(v.entlastet.map((e) => e.playerId)).not.toContain("x");
    expect(v.kandidatSpitze).toBeGreaterThan(0);
  });

  it("ohne Kandidat gibt es nur die Linie „ohne“", () => {
    const v = baueMuedeVorschau(stand(), "t1", null);
    expect(v.tage.every((t) => t.mit === null)).toBe(true);
    expect(v.entlastet).toEqual([]);
    expect(v.kandidatSpitze).toBeNull();
  });

  it("verdeckte Werte des fremden Spielers ändern das Ergebnis nicht", () => {
    const harmlos = baueMuedeVorschau(stand(), "t1", kandidat);
    const verdeckt = baueMuedeVorschau(
      stand({
        disciplineRatings: { hockey: 1, tdm: 99 },
        traitsPositive: ["Ausdauernd", "Eisern"],
        traitsNegative: ["Zerbrechlich", "Faul"],
        trainingMode: "hart",
        fatigue: 95,
        attributeSheetStats: { stamina: 1 },
        seasonTrainingAccumulator: { seasonId: "season-1", accumulatedTrainingFatigue: 60 },
      }),
      "t1",
      kandidat,
    );
    expect(verdeckt).toEqual(harmlos);
  });

  it("der Neue wird aus einer Weißliste gebaut, nicht aus seinem Datensatz kopiert", () => {
    const neu = baueSichtSpieler(stand({ traitsPositive: ["Eisern"], fatigue: 80, attributeSheetStats: { power: 99 } }), kandidat);
    expect(neu.disciplineRatings).toEqual(kandidat.eignung);
    expect(neu.traitsPositive).toEqual([]);
    expect(neu.fatigue).toBe(0);
    expect(neu).not.toHaveProperty("attributeSheetStats");
  });

  it("schreibt nichts in den Spielstand", () => {
    const gs = stand();
    const vorher = JSON.stringify(gs);
    baueMuedeVorschau(gs, "t1", kandidat);
    mitKandidat(gs, "t1", kandidat);
    expect(JSON.stringify(gs)).toBe(vorher);
    expect(gs.rosters.find((r) => r.playerId === "x")?.teamId).toBe("t2");
  });

  it("heutige Erschöpfung gibt es nur für den eigenen Kader", () => {
    expect([...heutigeErschoepfung(stand(), "t1").keys()].sort()).toEqual(["a", "b", "c", "d"]);
  });
});
