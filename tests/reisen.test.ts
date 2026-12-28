import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheReisen, reisetopfAnteile, setzeReiseWahl, zahleReisetopfAus } from "@/lib/reisen/reisen-buch";
import { automatischeReiseStufe, auswaertsfahrt, reisekostenCent } from "@/lib/reisen/reisen-kern";
import { stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

/** V-W (Nachtburg) auswärts bei H-T (Landefeld): eine weite Fahrt; A-A auswärts bei R-C. */
function spielstand(): GameState {
  const gs = {
    season: { id: "season-1", matchdayIds: ["matchday-1", "matchday-2"] },
    matchdayState: { matchdayId: "matchday-1" },
    teams: ["V-W", "H-T", "A-A", "R-C"].map((teamId) => ({ teamId, name: teamId, cash: 50, humanControlled: teamId === "V-W" })),
    players: ["p1", "p2", "p3"].map((id) => ({ id, fatigue: 10 })),
    seasonState: {
      seasonId: "season-1",
      schedule: [
        { id: "f1", homeTeamId: "H-T", awayTeamId: "V-W", matchdayId: "matchday-1", status: "resolved" },
        { id: "f2", homeTeamId: "R-C", awayTeamId: "A-A", matchdayId: "matchday-1", status: "resolved" },
      ],
      leagueByTeamId: { "V-W": "liga2", "H-T": "liga2", "A-A": "liga2", "R-C": "liga2" },
      playerDisciplinePerformances: [{ matchdayResultId: "r1", teamId: "V-W", playerId: "p1" }],
      playerAvailabilityState: [{ playerId: "p1", teamId: "V-W", fatigue: 10 }],
    },
  } as unknown as GameState;
  // Gestempelt wird vor der ersten Wertung, wie bei einem neuen Spiel.
  const neu = stempleMenschenRegelNeuesSpiel(gs);
  return { ...neu, seasonState: { ...neu.seasonState, matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: "matchday-1" }] } } as unknown as GameState;
}

const summe = (gs: GameState) => Math.round(gs.teams.reduce((s, t) => s + t.cash * 100, 0));
const kasse = (gs: GameState, id: string) => gs.teams.find((t) => t.teamId === id)!.cash;

describe("Auswärtsreisen", () => {
  it("kostet nach Entfernung, ohne Wahl normal, Müdigkeit nur für Eingesetzte, einmal je Spieltag", () => {
    const gs = spielstand();
    const fahrt = auswaertsfahrt(gs, "V-W", "matchday-1")!;
    expect(fahrt.weit).toBe(true);
    expect(auswaertsfahrt(gs, "H-T", "matchday-1")).toBeNull();
    const nach = bucheReisen(gs, "matchday-1");
    expect(kasse(nach, "V-W")).toBeCloseTo(50 - reisekostenCent(fahrt.entfernung, false, "normal") / 100, 2);
    expect(kasse(nach, "H-T")).toBe(50);
    expect(nach.players.map((p) => p.fatigue)).toEqual([11, 10, 10]);
    expect(nach.seasonState.playerAvailabilityState![0]!.fatigue).toBe(11);
    expect(bucheReisen(nach, "matchday-1")).toBe(nach);
  });

  it("die eigene Wahl gilt, „immer so“ bleibt nach der Buchung", () => {
    const gs = setzeReiseWahl(spielstand(), { teamId: "V-W", matchdayId: "matchday-1", stufe: "guenstig", immer: true });
    const nach = bucheReisen(gs, "matchday-1");
    expect(nach.seasonState.reisen!.fahrten!.find((f) => f.t === "V-W")!.st).toBe("guenstig");
    expect(nach.players[0]!.fatigue).toBe(13);
    expect(nach.seasonState.reisen!.wahl!["V-W"]).toEqual({ immer: "guenstig", spieltag: {} });
  });

  it("der Reisetopf gibt je Liga alles zurück, am Blockende und nur einmal", () => {
    const gs = spielstand();
    const gefahren = bucheReisen(gs, "matchday-1");
    expect(zahleReisetopfAus(gefahren, { matchdayId: "matchday-1", gewertet: 1, letzter: false })).toBe(gefahren);
    const zurueck = zahleReisetopfAus(gefahren, { matchdayId: "matchday-1", gewertet: 4, letzter: false });
    expect(summe(zurueck)).toBe(summe(gs));
    expect(zahleReisetopfAus(zurueck, { matchdayId: "matchday-1", gewertet: 4, letzter: false })).toBe(zurueck);
  });

  it("verteilt drei Viertel nach Weg, ein Viertel gleich, auf den Cent", () => {
    const anteile = reisetopfAnteile(["a", "b", "c"], [{ t: "a", km: 900, c: 75 }, { t: "b", km: 100, c: 26 }]);
    expect([...anteile.values()].reduce((s, c) => s + c, 0)).toBe(101);
    expect(anteile.get("a")!).toBeGreaterThan(anteile.get("b")!);
    expect(anteile.get("c")!).toBeGreaterThan(0);
  });

  it("Automatik: leere Kasse günstig, müde und reich komfortabel; ohne Teil passiert nichts", () => {
    expect(automatischeReiseStufe(5, [80, 80, 80])).toBe("guenstig");
    expect(automatischeReiseStufe(30, [50, 50, 50])).toBe("komfort");
    expect(automatischeReiseStufe(30, [50, 10, 10])).toBe("normal");
    const ohne = { ...spielstand(), seasonState: { ...spielstand().seasonState, menschenRegel: null } } as GameState;
    expect(bucheReisen(ohne, "matchday-1")).toBe(ohne);
  });
});
