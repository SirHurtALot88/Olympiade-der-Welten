/**
 * PLAYOFF-PAARUNGEN AUS DER ENDTABELLE (23.12.). Gefunden beim Durchspielen mehrerer Saisons: die Paarungen entstanden schon nach
 * der ersten Disziplin des letzten Spieltags, die Formkarten-Strafe verschob die Ränge erst nach dem Playoff, und der Saisonwechsel
 * verwarf dann gespielte Duelle still. Geprüft über den echten Schreibweg der Tabellen-Buchung (nur die Vorschau ist gestellt).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState, StandingRecord, Team } from "@/lib/data/olyDataTypes";
import { buildAufstiegPlayoffMeldung } from "@/lib/foundation/inbox-aufstieg-playoff";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { applyFormCardPenaltyWithRerank, formkartenStrafeJeTeam, formkartenStrafeSatz } from "@/lib/season/form-card-penalty-service";
import { applyLeagueMovementOnce, computeLeagueMovement } from "@/lib/season/league-movement-service";
import type { LeagueTier } from "@/lib/season/league-split";
import { erstellePlayoffSerie } from "@/lib/season/playoff-anlegen";
import { spielePlayoffZuEnde } from "@/lib/season/playoff-arena";
import { playoffLage } from "@/lib/season/playoff-lage";
import { executeStandingsApply, STANDINGS_APPLY_CONFIRM_TOKEN } from "@/lib/standings/standings-apply-service";

const { buildStandingsPreview } = vi.hoisted(() => ({ buildStandingsPreview: vi.fn() }));
vi.mock("@/lib/standings/standings-preview-engine", () => ({ buildStandingsPreview }));

const N = 20;
const SAISON = "season-3";
const LETZTER = "md-2";
const ALLE = (["A", "B"] as const).flatMap((p) => Array.from({ length: N }, (_, i) => `${p}${i + 1}`));

/** Vor dem letzten Spieltag: Rang = Nummer. `menschen` stellen selbst auf, `minus` hält eine ungespielte Minuskarte. */
function spielstand({ menschen = [] as string[], minus = {} as Record<string, number> } = {}): GameState {
  const teams: Team[] = [];
  const leagueByTeamId: Record<string, LeagueTier> = {};
  const standings: Record<string, StandingRecord> = {};
  const players: unknown[] = [];
  const rosters: unknown[] = [];
  for (const teamId of ALLE) {
    const nr = Number(teamId.slice(1));
    teams.push({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 100, cash: 100 } as Team);
    leagueByTeamId[teamId] = teamId.startsWith("A") ? "liga1" : "liga2";
    standings[teamId] = { points: (N - nr + 1) * 10, rank: nr } as StandingRecord;
    for (let k = 0; k < 6; k++) {
      players.push({ id: `${teamId}-p${k}`, name: `P ${teamId} ${k}`, disciplineRatings: {} });
      rosters.push({ teamId, playerId: `${teamId}-p${k}` });
    }
  }
  return {
    season: { id: SAISON, name: "Season 3", year: 3, matchdayIds: ["md-1", LETZTER], currentMatchday: 2 },
    gamePhase: "season_active",
    matchdayState: { matchdayId: LETZTER, status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    scenarioMeta: { gameMode: "battle" },
    teams,
    players,
    rosters,
    contracts: [],
    teamIdentities: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    disciplines: DISZIPLINEN_GEORDNET.map((id) => ({ id, name: `Disz ${id}` })),
    seasonState: {
      seasonId: SAISON,
      schedule: [],
      standings,
      standingsApplyLogs: [],
      leagueByTeamId,
      matchdayResults: [],
      disciplineResults: [],
      // Zehn Einträge, sonst gilt der Plan als unvollständig und wird neu erzeugt; gebraucht wird nur der letzte Spieltag.
      disciplineSchedule: [LETZTER, ...Array.from({ length: 9 }, (_, i) => `x-${i}`)].map((matchdayId, i) => ({
        seasonId: SAISON,
        matchdayId,
        matchdayIndex: i + 1,
        discipline1: { disciplineId: "spurt" },
        discipline2: { disciplineId: "hockey" },
      })),
      formCards: Object.entries(minus).map(([teamId, wert]) => ({ id: `k-${teamId}`, seasonId: SAISON, teamId, cardValue: -wert, color: "red" })),
      teamControlSettings: Object.fromEntries(menschen.map((teamId) => [teamId, { teamId, controlMode: "manual", ownerId: "user_local" }])),
      aufstiegPlayoff: { seasonId: SAISON, wechsel: [{ ab: null, format: "neu" }] },
    },
  } as unknown as GameState;
}

function speicher(gameState: GameState) {
  const save = { saveId: "s", name: "s", status: "active", createdAt: "c", updatedAt: "c", gameState } as PersistedSaveGame;
  return {
    save,
    persistence: {
      getSaveById: () => save,
      saveSingleplayerState: (_id: string, neu: GameState) => {
        save.gameState = neu;
        return save;
      },
    },
  };
}

/** Bucht eine Disziplin des letzten Spieltags: Ergebniszeilen plus die Tabelle mit den Punkten `punkte` (Gesamtstand danach). */
async function bucheSeite(s: ReturnType<typeof speicher>, seite: "d1" | "d2", punkte: Record<string, number> = {}) {
  const stand = s.save.gameState;
  const ergebnisId = `r-${LETZTER}`;
  s.save.gameState = {
    ...stand,
    seasonState: {
      ...stand.seasonState,
      matchdayResults: [{ id: ergebnisId, seasonId: SAISON, matchdayId: LETZTER }],
      disciplineResults: [
        ...(stand.seasonState.disciplineResults ?? []),
        { id: `d-${seite}`, matchdayResultId: ergebnisId, disciplineSide: seite, disciplineId: seite === "d1" ? "spurt" : "hockey" },
      ],
    },
  } as unknown as GameState;

  const vorher = s.save.gameState.seasonState.standings!;
  const neuePunkte = (id: string) => punkte[id] ?? vorher[id]!.points;
  const rang = new Map<string, number>();
  for (const praefix of ["A", "B"]) {
    ALLE.filter((id) => id.startsWith(praefix))
      .sort((a, b) => neuePunkte(b) - neuePunkte(a) || a.localeCompare(b))
      .forEach((id, i) => rang.set(id, i + 1));
  }
  buildStandingsPreview.mockResolvedValue({
    items: ALLE.map((teamId) => ({
      teamId,
      teamName: `Team ${teamId}`,
      currentRank: vorher[teamId]!.rank,
      projectedRank: rang.get(teamId)!,
      currentPoints: vorher[teamId]!.points,
      projectedPoints: neuePunkte(teamId),
      pointsDelta: neuePunkte(teamId) - (vorher[teamId]!.matchdayBaselinePoints ?? vorher[teamId]!.points),
      resultStatus: "ready",
      warnings: [],
      blockedRules: [],
    })),
    summary: { totalTeams: ALLE.length, matchdayResultFound: true, readyTeams: ALLE.length, blockedTeamCount: 0 },
    blockedRules: [],
    tieGroups: [],
    scope: { saveId: "s", seasonId: SAISON, matchdayId: LETZTER },
  });
  const antwort = await executeStandingsApply(
    { saveId: "s", seasonId: SAISON, matchdayId: LETZTER, execute: true, confirm: STANDINGS_APPLY_CONFIRM_TOKEN, forceReplace: seite === "d2" },
    s.persistence as never,
  );
  expect(antwort.applied).toBe(true);
}

/** Nach der ersten Disziplin steht B9 auf Platz 4, nach der zweiten B12. */
const NACH_D1 = { B9: 175 };
const NACH_D2 = { B9: 120, B12: 176 };

const paarungen = (stand: GameState) => stand.seasonState.playoffSerie?.duelle.map((d) => `${d.liga1TeamId}-${d.liga2TeamId}`);

const siegLiga2 = (async (_s: unknown, fixtures: Array<{ homeTeamId: string; awayTeamId: string }>) => [
  { homeTeamId: fixtures[0]!.homeTeamId, awayTeamId: fixtures[0]!.awayTeamId, seiten: [1, 3], boxscore: [] },
]) as never;

beforeEach(() => buildStandingsPreview.mockReset());

describe("Playoff-Paarungen aus der Endtabelle", () => {
  it("entstehen erst nach der zweiten Disziplin; zwei Menschen, solange einer D2 offen hat, ohne Playoff", async () => {
    const s = speicher(spielstand({ menschen: ["A17", "B12"] }));
    await bucheSeite(s, "d1", NACH_D1);
    expect(s.save.gameState.seasonState.playoffSerie).toBeUndefined();
    for (const teamId of ["A17", "B12"]) {
      expect(playoffLage(s.save.gameState, teamId)).toBeNull();
      const team = s.save.gameState.teams.find((t) => t.teamId === teamId)!;
      expect(buildAufstiegPlayoffMeldung({ saveId: "s", gameState: s.save.gameState, team, createdAt: "c" })).toEqual([]);
    }
    await bucheSeite(s, "d2", NACH_D2);
    expect(paarungen(s.save.gameState)).toEqual(["A17-B12", "A18-B3"]);
    expect(playoffLage(s.save.gameState, "B12")).toMatchObject({ art: "aufstellen", duellNr: 1 });
    expect(playoffLage(s.save.gameState, "A17")).toMatchObject({ art: "aufstellen", duellNr: 1 });
  });

  it("die Formkarten-Strafe steht vor den Paarungen in der Tabelle und wird nicht doppelt gebucht", async () => {
    // B3 verliert 40 Punkte: 180 → 140, damit rückt B4 auf 3 und B5 auf 4.
    const s = speicher(spielstand({ minus: { B3: 80 } }));
    await bucheSeite(s, "d1");
    expect(s.save.gameState.seasonState.standings!.B3!.points).toBe(180);
    await bucheSeite(s, "d2");
    expect(s.save.gameState.seasonState.standings!.B3!.points).toBe(140);
    expect(paarungen(s.save.gameState)).toEqual(["A17-B5", "A18-B4"]);
    expect(applyFormCardPenaltyWithRerank(s.save.gameState, SAISON).applied).toBe(false);
    // Der Saisonstand erklärt den Abzug; Stände ohne gespeicherte Details rechnen ihn aus den Karten nach.
    const abzug = formkartenStrafeJeTeam(s.save.gameState, SAISON).get("B3")!;
    expect(formkartenStrafeSatz(abzug)).toBe("40 Punkte Abzug: 1 Minuskarte nicht gespielt");
    const ohneDetails = { ...s.save.gameState, seasonState: { ...s.save.gameState.seasonState, formCardPenaltyDetails: undefined } };
    expect([...formkartenStrafeJeTeam(ohneDetails, SAISON)]).toEqual([["B3", { punkte: 40, karten: 1 }]]);
    // Neuwertung desselben Spieltags: Punkte kommen ohne Strafe, sie wird genau einmal wieder abgezogen.
    await bucheSeite(s, "d2", { B3: 180 });
    expect(s.save.gameState.seasonState.standings!.B3!.points).toBe(140);
  });

  it("der Saisonwechsel bucht genau die gespielten Duelle", async () => {
    const s = speicher(spielstand({ minus: { B3: 80 } }));
    await bucheSeite(s, "d1", NACH_D1);
    await bucheSeite(s, "d2", NACH_D2);
    const gespielt = await spielePlayoffZuEnde(s.save.gameState, { saveId: "s", runner: siegLiga2 });
    const abgerechnet = applyFormCardPenaltyWithRerank(gespielt, SAISON).gameState;
    const bewegung = computeLeagueMovement(abgerechnet);
    expect(bewegung.playoffHinweis).toBeUndefined();
    expect(bewegung.playoff!.map((d) => d.siegerTeamId)).toEqual(paarungen(gespielt)!.map((p) => p.split("-")[1]));
    expect(bewegung.promoted).toHaveLength(4);
    expect(bewegung.relegated).toHaveLength(4);
  });
});

/** Ein alter Stand: Paarungen nach der ersten Disziplin gebildet, danach beide Disziplinen gebucht, Tabelle eine andere. */
async function alterStand(menschen: string[] = []) {
  const s = speicher(spielstand({ menschen }));
  await bucheSeite(s, "d1", NACH_D1);
  await bucheSeite(s, "d2", NACH_D1);
  const falsch = s.save.gameState.seasonState.playoffSerie!;
  await bucheSeite(s, "d2", NACH_D2);
  return { ...s.save.gameState, seasonState: { ...s.save.gameState.seasonState, playoffSerie: falsch } } as GameState;
}

describe("Laufende Spiele mit falsch gebildeten Paarungen", () => {
  it("noch nichts gespielt: neu bilden, verwaiste Aufstellungen verfallen", async () => {
    const stand = await alterStand();
    expect(paarungen(stand)).toEqual(["A17-B9", "A18-B3"]);
    const draft = (teamId: string, nr: number) => ({ lineupId: `l-${teamId}`, seasonId: SAISON, matchdayId: `${SAISON}-playoff-${nr}-r1`, teamId, entries: [] });
    const [erstes] = stand.seasonState.playoffSerie!.duelle;
    const mit = { ...stand, seasonState: { ...stand.seasonState, lineupDrafts: [draft(erstes!.liga1TeamId, 1), draft("B9", 2), draft("B9", 1)] } } as unknown as GameState;
    const geheilt = erstellePlayoffSerie(mit);
    expect(paarungen(geheilt)).toEqual(["A17-B12", "A18-B3"]);
    expect(geheilt.seasonState.lineupDrafts!.map((d) => d.lineupId)).toEqual([`l-${erstes!.liga1TeamId}`]);
    expect(erstellePlayoffSerie(geheilt)).toBe(geheilt);
  });

  it("schon gespielt: nicht anfassen, der Wechsel bucht die gespielten Duelle und meldet die Abweichung", async () => {
    const stand = await alterStand(["A1"]);
    const alt = paarungen(stand)!;
    const [erstes, ...rest] = stand.seasonState.playoffSerie!.duelle;
    const angefangen = {
      ...stand,
      seasonState: {
        ...stand.seasonState,
        playoffSerie: {
          seasonId: SAISON,
          duelle: [{ ...erstes!, spiele: [{ disziplinId: "spurt", siegerTeamId: erstes!.liga2TeamId, punkteLiga1: 1, punkteLiga2: 3, entwuerfe: [], replay: { gebuchtAm: `${SAISON}-playoff-1-r1` } }] }, ...rest],
        },
      },
    } as unknown as GameState;
    expect(erstellePlayoffSerie(angefangen)).toBe(angefangen);
    const fertig = await spielePlayoffZuEnde(angefangen, { saveId: "s", runner: siegLiga2 });
    expect(paarungen(fertig)).toEqual(alt);
    const gebucht = applyLeagueMovementOnce(fertig, { saveId: "s", seasonId: SAISON });
    expect(gebucht.result.playoff!.map((d) => `${d.liga1.teamId}-${d.liga2.teamId}`)).toEqual(alt);
    expect(gebucht.logRecord!.playoffHinweis).toContain("Die gespielten Duelle zählen");
    for (const d of gebucht.result.playoff!) expect(gebucht.logRecord!.promotedTeamIds).toContain(d.siegerTeamId);
    expect(gebucht.logRecord!.promotedTeamIds).toHaveLength(4);
    expect(gebucht.logRecord!.relegatedTeamIds).toHaveLength(4);
    const team = gebucht.gameState.teams.find((t) => t.teamId === "A1")!;
    const [meldung] = buildAufstiegPlayoffMeldung({ saveId: "s", gameState: gebucht.gameState, team, createdAt: "c" });
    expect(meldung!.description).toContain("passt nicht zum gespielten Playoff");
  });
});
