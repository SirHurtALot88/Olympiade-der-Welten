import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueSaisonRekorde } from "@/lib/foundation/bestenlisten/rekorde-modell";
import { buildLeagueRecordBook } from "@/lib/foundation/league-record-book";
import { baueBesten, zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";

/** Ein gewerteter Spieltag, 40 Starter in einer Disziplin; das eigene Team „M“ hat den Außenseiter „jaguar“. */
function stand(mitKalender: boolean, jaguarWert = 0): GameState {
  const starter = Array.from({ length: 40 }, (_, i) => ({
    playerId: i === 0 ? "jaguar" : `p${i + 1}`,
    teamId: i === 0 ? "M" : "N",
    // Werte: jaguar ist auf dem Papier Letzter, landet aber auf Platz 2.
    baseValue: i === 0 ? jaguarWert : 41 - i,
    platz: i === 0 ? 2 : i === 1 ? 1 : i + 1,
  }));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", currentMatchday: 2, matchdayIds: ["md-1", "md-2", "md-3", "md-4"] },
    matchdayState: { matchdayId: "md-2", status: "planning" },
    gamePhase: "season_active",
    teams: [
      { teamId: "M", name: "Meine", shortCode: "M" },
      { teamId: "N", name: "Nachbarn", shortCode: "N" },
    ],
    players: starter.map((s) => ({ id: s.playerId, name: s.playerId })),
    disciplines: [{ id: "climbing", name: "Climbing" }],
    transferHistory: [],
    rosters: [],
    seasonState: {
      seasonId: "season-1",
      ...(mitKalender ? { saisonKalender: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
      matchdayResults: [{ id: "r1", seasonId: "season-1", matchdayId: "md-1", status: "preview_applied" }],
      disciplineResults: [],
      lineupDrafts: [],
      playerDisciplinePerformances: starter.map((s, i) => ({
        id: `pdp-${i}`,
        matchdayResultId: "r1",
        disciplineId: "climbing",
        disciplineSide: "d1",
        playerId: s.playerId,
        activePlayerId: s.playerId,
        teamId: s.teamId,
        baseValue: s.baseValue,
        finalPlayerScore: 100 - s.platz,
        rankInDiscipline: s.platz,
        rankInTeam: 1,
        slotIndex: 0,
        scoreContribution: 0,
        mutatorScoreBonus: 0,
        mutatorPpsBonus: 0,
        isTop10: false,
        isMvpCandidate: false,
      })),
    },
  } as unknown as GameState;
}

const mitPunkten = {
  pointEntries: [{ playerId: "jaguar", teamId: "M", seasonId: "season-1", matchdayId: "md-1", matchdayResultId: "r1", disciplineId: "climbing", disciplineSide: "d1", points: 4, finalPlayerScore: 90 }],
} as never;

describe("Die Besten nach dem Spieltag", () => {
  it("gibt es nur in Spielen mit Saisonkalender", () => {
    expect(zeigtDieBesten(stand(false))).toBe(false);
    expect(baueBesten(stand(false), "M", "md-1")).toBeNull();
    expect(zeigtDieBesten(stand(true))).toBe(true);
  });

  it("nennt je Disziplin die drei Besten, die eigenen Leute und die Überraschung", () => {
    const daten = baueBesten(stand(true), "M", "md-1")!;
    expect(daten.disziplinen).toHaveLength(1);
    expect(daten.disziplinen[0]!.beste.map((b) => b.playerId)).toEqual(["p2", "jaguar", "p3"]);
    expect(daten.leute).toMatchObject([{ playerId: "jaguar", rang: 40, platz: 2 }]);
    expect(daten.ueberraschung).toMatchObject({ playerId: "jaguar", platz: 2, feld: 40, eigener: true });
  });
});

describe("Rekorde mit Saisonkalender", () => {
  it("ersetzt „Meiste PP in einem Einsatz“ durch die größte Überraschung", () => {
    const mit = baueSaisonRekorde(stand(true), [{ id: "climbing", name: "Climbing", achse: "SPE" } as never]);
    const ids = mit.rekorde.map((r) => r.id);
    expect(ids).toContain("groesste-ueberraschung");
    expect(ids).not.toContain("best-appearance-points");
    const zeile = mit.rekorde.find((r) => r.id === "groesste-ueberraschung")!.zeilen[0]!;
    expect(zeile).toMatchObject({ playerId: "jaguar", rang: 1, anzeige: "2. von 40" });
    // Nebel: wo jemand auf dem Papier stand, steht nur als Stufe da.
    expect(zeile.zusatz).toContain("auf dem Papier ganz hinten");
  });

  it("unterscheidet weit hinten (80 %) von ganz hinten", () => {
    // Wert 9,5 ist Rang 32 von 40.
    const zeile = baueSaisonRekorde(stand(true, 9.5), [{ id: "climbing", name: "Climbing", achse: "SPE" } as never]).rekorde.find((r) => r.id === "groesste-ueberraschung")!.zeilen[0]!;
    expect(zeile.zusatz).toContain("auf dem Papier weit hinten");
  });

  it("lässt alte Spiele, wie sie waren", () => {
    const ids = baueSaisonRekorde(stand(false), []).rekorde.map((r) => r.id);
    expect(ids).not.toContain("groesste-ueberraschung");
    // Das Rekordbuch (auch im Spielerprofil) führt „Meiste PP in einem Einsatz“ nur noch ohne Kalender.
    const buch = (gs: GameState) => buildLeagueRecordBook(gs, mitPunkten).playerPoints.map((e) => e.id);
    expect(buch(stand(false))).toContain("best-appearance-points");
    expect(buch(stand(true))).not.toContain("best-appearance-points");
  });
});
