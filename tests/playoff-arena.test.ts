/**
 * PLAYOFF IN DER ARENA (22.12.): Spiele rechnen und im Spielstand festhalten. Die Arena-Engine ist hier durch eine Attrappe
 * ersetzt; geprüft wird, was das Playoff selbst entscheidet (Saat, Remis, Gleichstand, Verletzte, gebuchtes Ergebnis).
 */
import { describe, expect, it } from "vitest";

import type { GameState, StandingRecord, Team } from "@/lib/data/olyDataTypes";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { computeLeagueMovement } from "@/lib/season/league-movement-service";
import type { LeagueTier } from "@/lib/season/league-split";
import { buildGameFlowState } from "@/lib/foundation/game-flow-controller";
import { buildAufstiegPlayoffMeldung } from "@/lib/foundation/inbox-aufstieg-playoff";
import { muedeKader, PlayoffAufstellungFehlt, spieleNaechstesPlayoffSpiel, spielePlayoffZuEnde } from "@/lib/season/playoff-arena";
import { erstellePlayoffSerie } from "@/lib/season/playoff-anlegen";
import { playoffEinsatzlisteSpieltag, playoffLage, playoffRundeOffen } from "@/lib/season/playoff-lage";
import { playoffSicht } from "@/lib/season/playoff-spielstand";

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
    teamIdentities: [],
    seasonState: {
      seasonId: "season-3",
      schedule: [],
      standings,
      leagueByTeamId,
      matchdayResults: [{ seasonId: "season-3", matchdayId: "md-1" }],
      playerAvailabilityState: Array.from({ length: verletzt }, (_, k) => ({ playerId: `A17-p${k}`, teamId: "A17", injuryStatus: "injured", injuredAtMatchdayId: "md-1" })),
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

/** A17 führt ein Mensch selbst; alles andere die KI. */
function mitMensch(stand: GameState, ...teamIds: string[]): GameState {
  const teamControlSettings = Object.fromEntries(
    teamIds.map((teamId) => [teamId, { teamId, controlMode: "manual", ownerId: "user_local" }]),
  );
  return { ...stand, seasonState: { ...stand.seasonState, teamControlSettings } } as unknown as GameState;
}

function mitAufstellung(stand: GameState, teamId: string, matchdayId: string): GameState {
  const draft = { lineupId: `l-${teamId}-${matchdayId}`, saveId: "s", seasonId: "season-3", matchdayId, teamId, status: "locked", entries: [{ disciplineId: "x", disciplineSide: "d1", slotIndex: 0, playerId: `${teamId}-p0`, activePlayerId: null }], createdAt: "c", updatedAt: "c" };
  return { ...stand, seasonState: { ...stand.seasonState, lineupDrafts: [...(stand.seasonState.lineupDrafts ?? []), draft] } } as unknown as GameState;
}

describe("Playoff als Extra-Spieltag", () => {
  const RUNDE1 = "season-3-playoff-1-r1";
  const RUNDE2 = "season-3-playoff-1-r2";
  const angelegt = () => erstellePlayoffSerie(mitMensch({ ...spielstand(), gamePhase: "season_active" } as GameState, "A17"));

  it("„Weiter“ will erst die Aufstellung und lässt die Saison vorher nicht abschließen", () => {
    const stand = angelegt();
    expect(playoffLage(stand, "A17")).toMatchObject({ art: "aufstellen", runde: 1, matchdayId: RUNDE1 });
    expect(playoffEinsatzlisteSpieltag(stand, "A17")).toBe(RUNDE1);
    const schritte = buildGameFlowState({ gameState: stand, activeTeamId: "A17" }).steps;
    expect(schritte.find((s) => s.stepId === "playoff_aufstellung")?.status).toBe("ready");
    expect(schritte.find((s) => s.stepId === "advance_to_next_matchday")?.blockers).toEqual(["playoff_offen"]);
    expect(buildAufstiegPlayoffMeldung({ saveId: "s", gameState: stand, team: stand.teams.find((t) => t.teamId === "A17")!, createdAt: "c" })[0]?.targetView).toBe("lineup");
  });

  it("ohne Aufstellung wird nicht gerechnet; mit ihr spielt genau sie, beide Spiele der Runde", async () => {
    const { runner } = attrappe([[3, 1], [1, 3]]);
    const stand = angelegt();
    await expect(spieleNaechstesPlayoffSpiel(stand, { saveId: "s", duellNr: 1, runner })).rejects.toThrow(PlayoffAufstellungFehlt);
    const abgegeben = mitAufstellung(stand, "A17", RUNDE1);
    expect(playoffLage(abgegeben, "A17")?.art).toBe("spielen");
    const nachEins = await spieleNaechstesPlayoffSpiel(abgegeben, { saveId: "s", duellNr: 1, runner });
    expect(playoffRundeOffen(nachEins, RUNDE1)).toBe(true);
    const nachZwei = await spieleNaechstesPlayoffSpiel(nachEins, { saveId: "s", duellNr: 1, runner });
    const spiele = nachZwei.seasonState.playoffSerie!.duelle[0]!.spiele;
    expect(spiele.map((s) => [s.replay.gebuchtAm, s.replay.side])).toEqual([[RUNDE1, "d1"], [RUNDE1, "d2"]]);
    expect(spiele[1]!.entwuerfe!.find((e) => e.teamId === "A17")?.lineupId).toBe(`l-A17-${RUNDE1}`);
    // 1:1: die Entscheidung ist ein eigener Teil mit eigener Aufstellung.
    expect(playoffLage(nachZwei, "A17")).toMatchObject({ art: "aufstellen", runde: 2, matchdayId: RUNDE2 });
    expect(playoffRundeOffen(nachZwei, RUNDE1)).toBe(false);
  });

  it("wer nicht dabei ist, kommt direkt zum Ergebnis; der Saisonwechsel wartet auf niemanden", async () => {
    const stand = erstellePlayoffSerie(mitMensch(spielstand(), "A1"));
    expect(playoffLage(stand, "A1")).toEqual({ art: "ergebnis", offen: true });
    const fertig = await spielePlayoffZuEnde(angelegt(), { saveId: "s", runner: attrappe([[2, 1]]).runner });
    expect(fertig.seasonState.aufstiegPlayoffErgebnis!.duelle).toHaveLength(2);
  });

  it("die Kopie mit dem Playoff-Spieltag entsteht nur einmal und lässt den Spielstand unberührt", () => {
    const stand = angelegt();
    const sicht = playoffSicht(stand, RUNDE1);
    expect(sicht.matchdayState.matchdayId).toBe(RUNDE1);
    expect(playoffSicht(sicht, RUNDE1)).toBe(sicht);
    expect(stand.season.matchdayIds).toEqual(["md-1"]);
    expect(playoffSicht(stand, "md-1")).toBe(stand);
  });
});

describe("Playoff als Extra-Spieltag: Buchung", () => {
  it("nach Spiel 2 werden Belastung und Verletzungswurf gebucht, nach Spiel 1 noch nicht", async () => {
    const start = erstellePlayoffSerie(spielstand());
    const duell = start.seasonState.playoffSerie!.duelle[0]!;
    const matchdayId = "season-3-playoff-1-r1";
    const entwurf = {
      teamId: duell.liga1TeamId,
      seasonId: "season-3",
      matchdayId,
      status: "submitted",
      entries: [0, 1].map((k) => ({ playerId: `${duell.liga1TeamId}-p${k}`, disciplineId: duell.disziplinen[0], disciplineSide: "d1", slotIndex: k })),
    };
    const stand = { ...start, seasonState: { ...start.seasonState, lineupDrafts: [entwurf] } } as unknown as GameState;
    const { runner } = attrappe([[2, 1]]);
    const eins = await spieleNaechstesPlayoffSpiel(stand, { saveId: "s", duellNr: 1, ohneWarten: true, runner });
    expect(eins.seasonState.injuryEvents ?? []).toHaveLength(0);
    const zwei = await spieleNaechstesPlayoffSpiel(eins, { saveId: "s", duellNr: 1, ohneWarten: true, runner });
    const wuerfe = (zwei.seasonState.injuryEvents ?? []).filter((e) => e.matchdayId === matchdayId);
    expect(wuerfe.map((e) => e.playerId).sort()).toEqual(entwurf.entries.map((e) => e.playerId).sort());
    // Andere Teams bleiben unberührt.
    expect((zwei.seasonState.playerAvailabilityState ?? []).every((e) => [duell.liga1TeamId, duell.liga2TeamId].includes(e.teamId))).toBe(true);
  });
});
