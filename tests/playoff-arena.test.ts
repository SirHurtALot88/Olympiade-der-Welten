/**
 * PLAYOFF IN DER ARENA (22.12.): Spiele rechnen und im Spielstand festhalten. Die Arena-Engine ist hier durch eine Attrappe
 * ersetzt; geprüft wird, was das Playoff selbst entscheidet (Saat, Remis, Gleichstand, Verletzte, gebuchtes Ergebnis).
 */
import { describe, expect, it } from "vitest";

import type { GameState, StandingRecord, Team } from "@/lib/data/olyDataTypes";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { computeLeagueMovement } from "@/lib/season/league-movement-service";
import type { LeagueTier } from "@/lib/season/league-split";
import { muedeKader, spieleNaechstesPlayoffSpiel, spielePlayoffZuEnde } from "@/lib/season/playoff-arena";

const N = 20;

/** Zwei Ligen, je Team `kader` Spieler; `verletzt` Spieler von A17 sind verletzt. */
function spielstand({ kader = 12, verletzt = 0 } = {}): GameState {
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
      for (let k = 0; k < kader; k++) {
        players.push({ id: `${teamId}-p${k}`, name: `P ${teamId} ${k}`, disciplineRatings: {} });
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
      playerAvailabilityState: Array.from({ length: verletzt }, (_, k) => ({ playerId: `A17-p${k}`, injuryStatus: "injured" })),
      aufstiegPlayoff: { seasonId: "season-3", wechsel: [{ ab: null, format: "neu" }] },
    },
  } as unknown as GameState;
}

type Runner = NonNullable<Parameters<typeof spieleNaechstesPlayoffSpiel>[1]["runner"]>;

/** Attrappe: liefert die Ergebnisse der Reihe nach und merkt sich Saat und gesperrte Spieler. */
function attrappe(ergebnisse: Array<[number, number]>) {
  const saaten: unknown[] = [];
  const gesperrt: string[][] = [];
  let i = 0;
  const runner = (async (_stand, fixtures, _disziplin, optionen) => {
    saaten.push(fixtures[0]!.seed);
    gesperrt.push([...(optionen?.verletzungsstand?.gesperrt ?? [])].sort());
    return [{ homeTeamId: fixtures[0]!.homeTeamId, awayTeamId: fixtures[0]!.awayTeamId, seiten: ergebnisse[i++ % ergebnisse.length]!, boxscore: [] }];
  }) as Runner;
  return { runner, saaten, gesperrt };
}

describe("Playoff in der Arena", () => {
  it("dreimal Unentschieden: die Liga-1-Teams bleiben, und der Saisonwechsel bucht genau das", async () => {
    const { runner } = attrappe([[10, 10]]);
    const fertig = await spielePlayoffZuEnde(spielstand(), { saveId: "s", runner });
    const ergebnis = fertig.seasonState.aufstiegPlayoffErgebnis!.duelle;
    expect(ergebnis.map((d) => d.siegerTeamId)).toEqual(["A17", "A18"]);
    expect(ergebnis[0]!.spiele.map((s) => s.siegerTeamId)).toEqual([null, null, null]);
    const gebucht = computeLeagueMovement(fertig);
    expect(gebucht.promoted.map((t) => t.teamId)).toEqual(["B1", "B2"]);
    expect(gebucht.relegated.map((t) => t.teamId)).toEqual(["A19", "A20"]);
  });

  it("Best of 3: nach zwei Siegen kein drittes Spiel, und nichts wird neu gewürfelt", async () => {
    const erst = attrappe([[1, 3]]);
    const fertig = await spielePlayoffZuEnde(spielstand(), { saveId: "s", runner: erst.runner });
    expect(fertig.seasonState.playoffSerie!.duelle.map((d) => d.spiele.length)).toEqual([2, 2]);
    expect(computeLeagueMovement(fertig).promoted.map((t) => t.teamId).sort()).toEqual(["B1", "B2", "B3", "B4"]);
    const nochmal = attrappe([[3, 1]]);
    expect(await spielePlayoffZuEnde(fertig, { saveId: "s", runner: nochmal.runner })).toBe(fertig);
    expect(nochmal.saaten).toEqual([]);
    const zweiterLauf = attrappe([[1, 3]]);
    await spielePlayoffZuEnde(spielstand(), { saveId: "s", runner: zweiterLauf.runner });
    expect(zweiterLauf.saaten).toEqual(erst.saaten);
    expect(new Set(erst.saaten).size).toBe(4);
  });

  it("wer schon gespielt hat, geht müder ins nächste Spiel", () => {
    const kader = ["x", "y"].map((id) => ({ id, d: { spurt: 80 }, a: { speed: 60 } }));
    const [x, y] = muedeKader(kader, [{ eingesetzt: ["x"] }, { eingesetzt: ["x"] }]);
    expect(x).toEqual({ id: "x", d: { spurt: 72 }, a: { speed: 54 } });
    expect(y).toBe(kader[1]);
  });

  it("Verletzte fehlen, solange sechs einsatzfähige bleiben; sonst darf der ganze Kader antreten", async () => {
    const genug = attrappe([[2, 1]]);
    await spielePlayoffZuEnde(spielstand({ kader: 12, verletzt: 6 }), { saveId: "s", runner: genug.runner });
    expect(genug.gesperrt[0]).toHaveLength(6);
    const zuWenig = attrappe([[2, 1]]);
    const fertig = await spielePlayoffZuEnde(spielstand({ kader: 12, verletzt: 7 }), { saveId: "s", runner: zuWenig.runner });
    expect(zuWenig.gesperrt[0]).toEqual([]);
    expect(fertig.seasonState.aufstiegPlayoffErgebnis!.duelle).toHaveLength(2);
  });
});
