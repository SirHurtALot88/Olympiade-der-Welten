/**
 * EINE QUELLE FÜR AUF-/ABSTIEG (22.12.): Grenzen, Ergebnis je Team, Paarungen nach Tabelle und das am letzten Spieltag
 * festgeschriebene Duell (gezeigt = gebucht, auch wenn sich der Kader danach ändert).
 */
import { describe, expect, it } from "vitest";

import type { GameState, StandingRecord, Team } from "@/lib/data/olyDataTypes";
import { ereignisseFuerHeimspiel } from "@/lib/arena/arena-stand";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { aufAbErgebnis, aufAbGrenzen, bewegungsPlaetze, playoffPaarungenNachTabelle, playoffSatz } from "@/lib/season/auf-abstieg";
import { erstellePlayoffSerie, standDesDuells } from "@/lib/season/playoff-anlegen";
import type { LeagueTier } from "@/lib/season/league-split";

const N = 20;

function bauSpielstand(opts: { regel: "alt" | "neu"; staerke?: (teamId: string) => number }): GameState {
  const teams: Team[] = [];
  const leagueByTeamId: Record<string, LeagueTier> = {};
  const standings: Record<string, StandingRecord> = {};
  const players: unknown[] = [];
  const rosters: unknown[] = [];
  for (const [tier, praefix] of [["liga1", "A"], ["liga2", "B"]] as const) {
    for (let i = 1; i <= N; i++) {
      const teamId = `${praefix}${i}`;
      teams.push({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 100, cash: 100 } as Team);
      leagueByTeamId[teamId] = tier;
      standings[teamId] = { points: N - i + 1, rank: i } as StandingRecord;
      const wert = opts.staerke?.(teamId) ?? 60;
      const ratings = Object.fromEntries(DISZIPLINEN_GEORDNET.map((d) => [d, wert]));
      for (let k = 0; k < 6; k++) {
        players.push({ id: `${teamId}-p${k}`, name: `P ${teamId} ${k}`, disciplineRatings: ratings });
        rosters.push({ teamId, playerId: `${teamId}-p${k}` });
      }
    }
  }
  return {
    season: { id: "season-3", name: "Season 3", year: 3, matchdayIds: ["md-1"], currentMatchday: 1 },
    gamePhase: "season_review",
    matchdayState: { matchdayId: "md-1", status: "resolved", pendingTeamIds: [], resolvedFixtureIds: [] },
    scenarioMeta: { gameMode: "battle" },
    teams,
    players,
    rosters,
    disciplines: DISZIPLINEN_GEORDNET.map((id) => ({ id, name: `Disz ${id}` })),
    transferHistory: [],
    seasonState: {
      seasonId: "season-3",
      schedule: [],
      standings,
      leagueByTeamId,
      matchdayResults: [{ seasonId: "season-3", matchdayId: "md-1" }],
      aufstiegPlayoff: { seasonId: "season-3", wechsel: [{ ab: null, format: opts.regel }] },
    },
  } as unknown as GameState;
}

describe("Auf-/Abstieg: eine Quelle", () => {
  it("Grenzen und Zahl der umkämpften Plätze, alt und mit Playoff", () => {
    expect(aufAbGrenzen(20, false)).toEqual({ aufstiegBis: 3, aufstiegChanceBis: 3, abstiegVon: 18, gefahrVon: 18 });
    expect(aufAbGrenzen(20, true)).toEqual({ aufstiegBis: 2, aufstiegChanceBis: 4, abstiegVon: 19, gefahrVon: 17 });
    expect(bewegungsPlaetze(false)).toBe(3);
    expect(bewegungsPlaetze(true)).toBe(4);
  });

  it("Ergebnis je Team: feste Plätze und Duellsieger bzw. -verlierer", () => {
    const duell = { nr: 1, liga1TeamId: "A17", liga1Rang: 17, liga2TeamId: "B4", liga2Rang: 4, siegerTeamId: "B4", spiele: [] };
    expect(aufAbErgebnis({ liga: 1, rank: 17, ligaGroesse: 20, teamId: "A17", playoff: [duell] })).toEqual({ aufstieg: false, abstieg: true });
    expect(aufAbErgebnis({ liga: 2, rank: 4, ligaGroesse: 20, teamId: "B4", playoff: [duell] })).toEqual({ aufstieg: true, abstieg: false });
    expect(aufAbErgebnis({ liga: 1, rank: 18, ligaGroesse: 20, teamId: "A18", playoff: [] }).abstieg).toBe(false);
    expect(aufAbErgebnis({ liga: 1, rank: 18, ligaGroesse: 20, teamId: "A18", playoff: null }).abstieg).toBe(true);
  });

  it("nach dem Duell sagt der Satz den Ausgang; wer in keinem stand, bekommt keinen", () => {
    const duelle = [{ nr: 1, liga1TeamId: "A17", liga1Rang: 17, liga2TeamId: "B4", liga2Rang: 4, siegerTeamId: "A17", spiele: [] }];
    expect(playoffSatz("A17", duelle)).toBe("Playoff gewonnen · bleibt in Liga 1");
    expect(playoffSatz("B4", duelle)).toBe("Playoff verloren · bleibt in Liga 2");
    expect(playoffSatz("A1", duelle)).toBeNull();
    expect(playoffSatz(null, duelle)).toBeNull();
  });

  it("Paarungen nach heutigem Stand: 17. gegen 4., 18. gegen 3.", () => {
    const zeilen = (["liga1", "liga2"] as const).flatMap((leagueTier) =>
      Array.from({ length: N }, (_, i) => ({ teamId: `${leagueTier}-${i + 1}`, rank: i + 1, leagueTier })),
    );
    expect(playoffPaarungenNachTabelle(zeilen, N).map((p) => [p.liga1Rang, p.liga2Rang])).toEqual([[17, 4], [18, 3]]);
  });

  it("am letzten Spieltag: zwei Duelle mit je drei verschiedenen Disziplinen, noch ohne Ergebnis", () => {
    const serie = erstellePlayoffSerie(bauSpielstand({ regel: "neu" }));
    const duelle = serie.seasonState.playoffSerie!.duelle;
    expect(duelle).toHaveLength(2);
    for (const duell of duelle) {
      expect(new Set(duell.disziplinen).size).toBe(3);
      expect(duell.disziplinen).not.toContain("mini-dm");
      expect(duell.disziplinen).not.toContain("battlefield");
      expect(duell.disziplinen).not.toContain("time-trial");
      expect(standDesDuells(duell).naechstesSpiel).toBe(0);
    }
    expect(serie.seasonState.aufstiegPlayoffErgebnis).toBeUndefined();
    expect(erstellePlayoffSerie(serie)).toBe(serie);
  });

  it("alte Regel legt nichts an", () => {
    const spielstand = bauSpielstand({ regel: "alt" });
    expect(erstellePlayoffSerie(spielstand)).toBe(spielstand);
  });

  it("Arena-Ereignis Abstiegskampf: mit Playoff ab Platz 16, sonst ab 17", () => {
    const kontext = {
      seasonId: "season-3", saat: "s", index: 19, spieltage: 20, heimTage: [1, 3, 5, 7, 19], gegnerId: null,
      derbyIntensitaet: 0, eigenRang: 15, gegnerRang: null, ligaGroesse: 20, serie: 0,
    };
    const hat = (rang: number, abstiegsPlaetze?: number) =>
      ereignisseFuerHeimspiel({ ...kontext, eigenRang: rang, abstiegsPlaetze }).some((z) => z.id === "abstieg");
    expect(hat(15, 4)).toBe(true);
    expect(hat(15)).toBe(false);
    expect(hat(16)).toBe(true);
    expect(hat(14, 4)).toBe(false);
  });
});
