import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import type { GameState, PlayerDisciplinePerformanceRecord, RosterEntry } from "@/lib/data/olyDataTypes";

/**
 * Spielstand fuer die Bilanz: Saison `saison` (Nummer), 20 Spieltage, vier Teams mit je sechs Spielern; im ersten Team sind vier
 * Neuzugaenge (stark, mittel, schwach, nur zwei Einsaetze). `gespielt` Spieltage sind mit Leistungen gebucht.
 */
export function baueTransferBilanzSpielstand(opt: { saison?: number; gespielt?: number; mensch?: string[] } = {}) {
  const nr = opt.saison ?? 2;
  const gespielt = opt.gespielt ?? 10;
  const gs = structuredClone(createFreshSeasonOneGameState()) as GameState;
  const seasonId = `season-${nr}`;
  const tage = Array.from({ length: 20 }, (_, i) => `${seasonId}-matchday-${i + 1}`);
  gs.season = { ...gs.season, id: seasonId, matchdayIds: tage } as GameState["season"];
  gs.seasonState = { ...gs.seasonState, seasonId, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], disciplineSchedule: [], boardConfidence: {} };
  const teams = gs.teams.slice(0, 4);
  for (const t of gs.teams) t.humanControlled = (opt.mensch ?? []).includes(t.teamId);
  const spieler = gs.players.slice(0, 24);
  const rosters: RosterEntry[] = [];
  teams.forEach((team, ti) => {
    for (let k = 0; k < 6; k += 1) {
      const p = spieler[ti * 6 + k]!;
      const neu = ti === 0 && k < 4;
      rosters.push({
        id: `r-${team.teamId}-${k}`,
        teamId: team.teamId,
        playerId: p.id,
        contractLength: 3,
        salary: neu ? 6 : 4,
        upkeep: 0,
        purchasePrice: neu ? 20 : null,
        currentValue: neu ? 20 : null,
        joinedSeasonId: neu ? seasonId : `season-${nr - 1}`,
        minimumSalary: 1,
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
      } as unknown as RosterEntry);
      if (neu) {
        p.marketValue = 20 + k;
        gs.transferHistory.unshift({
          id: `h-${p.id}`,
          playerId: p.id,
          seasonId,
          matchdayId: null,
          phase: "window",
          source: "manual_transfermarkt_buy",
          seasonLabel: "x",
          transferType: "buy",
          fromTeamId: null,
          toTeamId: team.teamId,
          fee: 20,
          salary: 6,
          marketValue: 20,
          remainingContractLength: 3,
          happenedAt: "2026-01-02T00:00:00.000Z",
        });
      }
    }
  });
  gs.rosters = rosters;
  const perfs: PlayerDisciplinePerformanceRecord[] = [];
  for (let m = 1; m <= gespielt; m += 1) {
    gs.seasonState.matchdayResults!.push({
      id: `res-${m}`,
      saveId: "s",
      seasonId,
      matchdayId: tage[m - 1]!,
      status: "preview_applied",
      sourceVersion: "t",
      teamsTotal: 4,
      teamsReady: 4,
      teamsUnderfilled: 0,
      teamsMissingLineup: 0,
      teamsInvalidLineup: 0,
      teamsMissingScoreCoverage: 0,
      warningsCount: 0,
      createdAt: "2026-06-06T12:00:00.000Z",
      updatedAt: "2026-06-06T12:00:00.000Z",
    });
    for (const [ti, team] of teams.entries()) {
      for (const seite of ["d1", "d2"] as const) {
        gs.seasonState.disciplineResults!.push({
          id: `dr-${m}-${team.teamId}-${seite}`,
          matchdayResultId: `res-${m}`,
          teamId: team.teamId,
          disciplineId: m % 2 ? "mini-dm" : "football",
          disciplineSide: seite,
          rank: ti + 1,
          baseScore: 40 - ti,
          totalScore: 40 - ti,
          readinessStatus: "ready",
          warnings: [],
          createdAt: "2026-06-06T12:01:00.000Z",
        } as never);
      }
    }
    rosters.forEach((r, i) => {
      const ti = Math.floor(i / 6);
      const k = i % 6;
      const neu = ti === 0 && k < 4;
      // Neuzugang 0 spielt immer, 1 an sieben, 2 an drei, 3 nur an zwei Spieltagen; die PP je Einsatz legt der Ledger fest.
      if (neu && m > [20, 7, 3, 2][k]!) return;
      const basis = 2.0;
      perfs.push({
        id: `perf-${m}-${i}`,
        matchdayResultId: `res-${m}`,
        teamId: r.teamId,
        playerId: r.playerId,
        activePlayerId: r.playerId,
        disciplineId: m % 2 ? "mini-dm" : "football",
        disciplineSide: "d1",
        slotIndex: k,
        baseValue: 30,
        finalPlayerScore: 30,
        scoreContribution: basis,
        rankInTeam: neu && k === 0 ? 1 : k + 1,
        rankInDiscipline: i + 1,
        isTop10: i < 3,
        isMvpCandidate: false,
        storyWeight: 0,
        createdAt: "2026-06-06T12:03:00.000Z",
      });
    });
  }
  gs.seasonState.playerDisciplinePerformances = perfs;
  // Stempel wie bei einer Saison, die mit der Regel begonnen hat (nichts war gewertet).
  gs.seasonState.transferBilanzRegel = { seasonId, wechsel: [{ ab: null, format: "neu" }] };
  return { gs, tage, team: teams[0]!, teams };
}
