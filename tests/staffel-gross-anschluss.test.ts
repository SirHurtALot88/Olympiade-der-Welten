/**
 * GROSSE STAFFEL, ANSCHLUSS A (18.12.): Wertung, Spielplan und Buchung hinter dem Stempel `staffelFormat` (lib/resolve/staffel-format.ts).
 * Deckt ab: (a) Spielplan (eine Liga-Gruppe mit 16 Teams statt vier Vierergruppen, Rueckfall bei anderer Teamzahl, Rueckweg, gebuchter Tag behaelt),
 * (b) Punktetabelle je Pod-Groesse (4er unveraendert 2/1/0/0, 16er Leiter), (c) Buchung (Summe 36,5, Bilanz 4/4/4/4, keine Drei-Punkte-Anhebung,
 * PPS-Rueckfall), (d) Motor-Einstieg `spieleBahnPod("staffel", 16 Kader)` gleich dem Haken der Zeichnung (gezeigt = gebucht).
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { berechneBahnPodOverrides, type BahnPodRohdaten } from "@/lib/resolve/bahn-pod-resolve";
import { buildLegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-engine";
import { berechneMiniDmPodOverrides, MINI_DM_POD_TEAM_PUNKTE, podPunkteTabelle, podTeamPunkte } from "@/lib/resolve/mini-dm-pod-resolve";
import { teamPunkteMitDreiPunkte } from "@/lib/resolve/drei-punkte";
import { getPodsForMatchday } from "@/lib/season/mini-dm-pod-schedule";
import { summiereSaisonBilanz } from "@/lib/standings/standings-bilanz";
import { bilanzNachVierteln, summierePunkte } from "@/lib/standings/punkte-format";
import { erwartungPod, podUrteil } from "@/lib/foundation/spielplan-prognose";

const ID = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}-${String(i + 1).padStart(2, "0")}`);
const STAFFEL = "staffel";
const GROSS = { seasonId: "season-x", wechsel: [{ ab: null, format: "gross" }] };
const ALT = { seasonId: "season-x", wechsel: [{ ab: null, format: "alt" }] };

function spielstand(opts: { liga1: string[]; liga2?: string[]; staffelFormat?: unknown; zweiteDisziplin?: string | null; gebucht?: unknown[] }): GameState {
  const liga2 = opts.liga2 ?? [];
  const leagueByTeamId: Record<string, "liga1" | "liga2"> = {};
  for (const t of opts.liga1) leagueByTeamId[t] = "liga1";
  for (const t of liga2) leagueByTeamId[t] = "liga2";
  const slot = (id: string, name: string, order: number) => ({ disciplineId: id, displayName: name, order, playerCount: 6, category: "speed", occurrenceInSeason: 1 });
  return {
    season: { id: "season-x", name: "Season X", year: 1, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-x",
      schedule: [],
      disciplineSchedule: [
        {
          seasonId: "season-x", matchdayId: "md-1", matchdayIndex: 1, matchdayLabel: "Spieltag 1",
          discipline1: slot(STAFFEL, "Staffel", 1),
          discipline2: opts.zweiteDisziplin ? slot(opts.zweiteDisziplin, "Takeshi", 2) : null,
          sourceStatus: "season_seed", sourceNote: null,
        },
        { seasonId: "season-x", matchdayId: "md-2", matchdayIndex: 2, matchdayLabel: "Spieltag 2", discipline1: { ...slot("hockey", "Hockey", 3), category: "power" }, discipline2: null, sourceStatus: "season_seed", sourceNote: null },
      ],
      leagueByTeamId,
      standings: {},
      matchdayResults: (opts.gebucht ? [{ id: "res-1", seasonId: "season-x", matchdayId: "md-1", status: "preview_applied" }] : []),
      disciplineResults: opts.gebucht ?? [],
      ...(opts.staffelFormat ? { staffelFormat: opts.staffelFormat } : {}),
    },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    disciplines: [{ id: STAFFEL, name: "Staffel", category: "speed", weight: 1, playerCount: 6 }],
    teams: [...opts.liga1, ...liga2].map((teamId) => ({ teamId, name: teamId, shortCode: teamId.slice(0, 3) })),
  } as unknown as GameState;
}

describe("(a) Spielplan: eine Liga-Gruppe statt Vierergruppen", () => {
  const L1 = ID("l1", 16);
  const L2 = ID("l2", 16);

  it("ohne Stempel und mit Stempel alt: acht Vierergruppen, Zeichen fuer Zeichen gleich", () => {
    const ohne = getPodsForMatchday(spielstand({ liga1: L1, liga2: L2 }), "md-1", STAFFEL, { saveId: "s" });
    const alt = getPodsForMatchday(spielstand({ liga1: L1, liga2: L2, staffelFormat: ALT }), "md-1", STAFFEL, { saveId: "s" });
    expect(ohne).toHaveLength(8);
    expect(ohne.every((p) => p.teamIds.length === 4)).toBe(true);
    expect(JSON.stringify(alt)).toBe(JSON.stringify(ohne));
  });

  it("Stempel gross: je Liga EIN Pod mit allen 16 Teams der Liga, deterministisch, Takeshi am selben Tag bleibt bei Vierergruppen", () => {
    const gs = spielstand({ liga1: L1, liga2: L2, staffelFormat: GROSS, zweiteDisziplin: "takeshis-castle" });
    const pods = getPodsForMatchday(gs, "md-1", STAFFEL, { saveId: "s" });
    expect(pods).toHaveLength(2);
    for (const pod of pods) {
      expect(pod.teamIds).toHaveLength(16);
      expect(new Set(pod.teamIds).size).toBe(16);
      expect(pod.id).toMatch(/^staffel-pod:season-x:liga[12]:md-1:0$/);
    }
    expect([...pods.find((p) => p.leagueTier === "liga1")!.teamIds].sort()).toEqual(L1);
    expect([...pods.find((p) => p.leagueTier === "liga2")!.teamIds].sort()).toEqual(L2);
    expect(JSON.stringify(getPodsForMatchday(gs, "md-1", STAFFEL, { saveId: "s" }))).toBe(JSON.stringify(pods));
    // Anderer Spielstand (saveId) -> andere Startreihenfolge, gleiche Teams.
    const anders = getPodsForMatchday(gs, "md-1", STAFFEL, { saveId: "t" });
    expect(anders[0]!.teamIds).not.toEqual(pods[0]!.teamIds);
    // Der Partner kopiert nie einen Gross-Pod: Takeshi bleibt bei acht Vierergruppen.
    const takeshi = getPodsForMatchday(gs, "md-1", "takeshis-castle", { saveId: "s" });
    expect(takeshi).toHaveLength(8);
    expect(takeshi.every((p) => p.teamIds.length === 4)).toBe(true);
  });

  it("Rueckfall: nur eine Liga mit 16 oder 20 Teams laeuft als ein Rennen, jede andere Teamzahl bleibt bei Vierergruppen (auch bei Stempel gross)", () => {
    for (const n of [4, 8, 12, 15, 17, 18, 32]) {
      const gs = spielstand({ liga1: ID("a", n), staffelFormat: GROSS });
      const pods = getPodsForMatchday(gs, "md-1", STAFFEL, { saveId: "s" });
      expect(pods.every((p) => p.teamIds.length === 4), `n=${n}`).toBe(true);
      expect(pods).toHaveLength(Math.floor(n / 4));
    }
    // Gemischt: liga1 mit 16 = ein Rennen, liga2 mit 12 = drei Vierergruppen.
    const gemischt = getPodsForMatchday(spielstand({ liga1: L1, liga2: ID("l2", 12), staffelFormat: GROSS }), "md-1", STAFFEL, { saveId: "s" });
    expect(gemischt.filter((p) => p.leagueTier === "liga1").map((p) => p.teamIds.length)).toEqual([16]);
    expect(gemischt.filter((p) => p.leagueTier === "liga2").map((p) => p.teamIds.length)).toEqual([4, 4, 4]);
  });

  it("Liga mit 20 Teams (Chris 18.12.): ein Rennen mit allen 20, Leiter 5 bis 0, Bilanz 8-4-4-4", () => {
    const pods = getPodsForMatchday(spielstand({ liga1: ID("a", 20), staffelFormat: GROSS }), "md-1", STAFFEL, { saveId: "s" });
    expect(pods.map((p) => p.teamIds.length)).toEqual([20]);
    expect([...podPunkteTabelle(20)]).toEqual([5, 4.5, 4, 4, 3.5, 3.5, 3, 3, 2.5, 2.5, 2, 2, 1.5, 1.5, 1, 1, 0.5, 0.5, 0, 0]);
    expect(summierePunkte([...podPunkteTabelle(20)])).toBe(45.5);
    expect(Math.abs(summierePunkte([...podPunkteTabelle(20)]) / 20 - summierePunkte([...podPunkteTabelle(16)]) / 16)).toBeLessThan(0.01); // 2,275 gegen 2,281: beide „2,28“
    const bilanz = Array.from({ length: 20 }, (_, i) => bilanzNachVierteln(i + 1, 20));
    expect(bilanz.filter((b) => b === "3P")).toHaveLength(8);
    expect(bilanz.slice(8, 12)).toEqual(["2P", "2P", "2P", "2P"]);
    expect(bilanz.slice(12, 16)).toEqual(["U", "U", "U", "U"]);
    expect(bilanz.slice(16)).toEqual(["N", "N", "N", "N"]);
    expect(podUrteil(20, 8, 3)).toBe("sieg");
    expect(podUrteil(20, 9, 2.5)).toBe("knapp");
    expect(podUrteil(20, 17, 0.5)).toBe("nieder");
  });

  it("gebuchter Tag behaelt seinen Pod, auch wenn der Stempel danach auf alt steht (und umgekehrt der alte Pod bei gross)", () => {
    const gross = spielstand({ liga1: L1, liga2: L2, staffelFormat: GROSS });
    const pods = getPodsForMatchday(gross, "md-1", STAFFEL, { saveId: "s" });
    const zeilen = pods.flatMap((pod) =>
      pod.teamIds.map((teamId, i) => ({ matchdayResultId: "res-1", disciplineId: STAFFEL, teamId, miniDmPod: { podId: pod.id, platz: i + 1, teamIds: pod.teamIds, wert: 5 } })),
    );
    const nachRueckweg = spielstand({ liga1: L1, liga2: L2, staffelFormat: ALT, gebucht: zeilen });
    const wieder = getPodsForMatchday(nachRueckweg, "md-1", STAFFEL, { saveId: "s" });
    expect(wieder.map((p) => p.id).sort()).toEqual(pods.map((p) => p.id).sort());
    expect(wieder.every((p) => p.teamIds.length === 16)).toBe(true);
  });
});

describe("(b) Punktetabelle je Pod-Groesse", () => {
  it("Vierergruppe unveraendert 2/1/0/0, Paare und jede andere Groesse ebenfalls", () => {
    expect([0, 1, 2, 3, 4].map((i) => podTeamPunkte(4, i))).toEqual([2, 1, 0, 0, 0]);
    expect([...podPunkteTabelle(4)]).toEqual([...MINI_DM_POD_TEAM_PUNKTE]);
    expect(podTeamPunkte(12, 0)).toBe(2);
    expect(podTeamPunkte(18, 5)).toBe(0);
  });
  it("16 Teams: Chris' Leiter, Summe 36,5, Paare gleich", () => {
    const t = [...podPunkteTabelle(16)];
    expect(t).toEqual([4.5, 4, 3.5, 3.5, 3, 3, 2.5, 2.5, 2, 2, 1.5, 1.5, 1, 1, 0.5, 0.5]);
    expect(summierePunkte(t)).toBe(36.5);
  });
  it("Prognose liest dieselbe Tabelle: Platz 1 von 16 = 4,5, Vierergruppe wie bisher", () => {
    const raenge = Array.from({ length: 15 }, (_, i) => i + 2);
    expect(erwartungPod(1, raenge)).toEqual({ punkte: 4.5, platz: 1 });
    expect(erwartungPod(16, Array.from({ length: 15 }, (_, i) => i + 1))).toEqual({ punkte: 0.5, platz: 16 });
    expect(erwartungPod(2, [1, 3, 4])).toEqual({ punkte: 1, platz: 2 });
    expect(podUrteil(16, 4, 3.5)).toBe("sieg");
    expect(podUrteil(16, 8, 2.5)).toBe("knapp");
    expect(podUrteil(16, 13, 1)).toBe("nieder");
    expect(podUrteil(4, 3, 0)).toBe("nieder");
  });
});

// ---------------------------------------------------------------------------------------------
// (c) Buchung
// ---------------------------------------------------------------------------------------------
function kontext(teamId: string, scores: number[], gameState: GameState): LegacyLineupLoadedContext {
  const entries = scores.map((_, index) => ({ disciplineId: STAFFEL, disciplineSide: "d1" as const, slotIndex: index, playerId: `${teamId}-p${index}`, activePlayerId: `active-${teamId}-p${index}` }));
  return {
    saveId: "save-1", seasonId: "season-x", matchdayId: "md-1", teamId, gameState, entries,
    disciplinePlayerCounts: { [STAFFEL]: scores.length },
    activePlayers: entries.map((e) => ({ id: e.activePlayerId, saveId: "save-1", seasonId: "season-x", teamId, playerId: e.playerId })),
    disciplineScores: scores.map((score, index) => ({ playerId: `${teamId}-p${index}`, disciplineId: STAFFEL, score })),
    save: { id: "save-1", name: "Save 1", status: "active" },
    season: { id: "season-x", saveId: "save-1", name: "Season X", year: 1, currentMatchday: 1, status: "active" },
    matchday: { id: "md-1", seasonId: "season-x", index: 1, label: "Spieltag 1", status: "planning" },
    team: { id: teamId, shortCode: teamId, name: teamId },
    teamSeasonState: { id: `tss-${teamId}`, saveId: "save-1", seasonId: "season-x", teamId, cash: 100, budget: 100, rosterLimit: 10, playerOpt: 10 },
    teamIdentity: { pow: 10, spe: 10, men: 10, soc: 10 },
    rosterPlayers: entries.map((e) => ({ id: e.playerId, name: e.playerId, coreStats: { pow: 1, spe: 1, men: 1, soc: 1 } })),
    disciplines: [{ id: STAFFEL, name: "Staffel", category: "speed" }],
    disciplineWeights: [],
    seasonDisciplineConfigs: [{ disciplineId: STAFFEL, originalOrder: 1, displayOrder: 1, playerCount: scores.length, mutator1: null, mutator2: null }],
    existingDraft: {
      lineupId: `lineup-${teamId}`, saveId: "save-1", seasonId: "season-x", matchdayId: "md-1", teamId, status: "draft", entries,
      modifiers: { d1: { primaryFormCardId: null, secondaryFormCardId: null, mutatorTrait1: null, mutatorTrait2: null }, d2: { primaryFormCardId: null, secondaryFormCardId: null, mutatorTrait1: null, mutatorTrait2: null } },
      createdAt: "2026-12-18T00:00:00.000Z", updatedAt: "2026-12-18T00:00:00.000Z",
    },
    contextMeta: { saveId: "save-1", seasonId: "season-x", matchdayId: "md-1", teamId, d1DisciplineId: STAFFEL, d2DisciplineId: null },
    fatigueByPlayerId: null, fatigueSourceStatus: "missing_source", injuryByPlayerId: null, injurySourceStatus: "not_applied", contextLoadMode: "sqlite_local",
    formCardSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    mutatorSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    teamPowerSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    formCards: [],
  } as unknown as LegacyLineupLoadedContext;
}

/** Eine Liga mit n Teams im Legacy-Pool (ohne Liga-Split), sechs Slots, damit die Drei-Punkte-Regel zuschlagen WUERDE. */
function buchungsSpielstand(teamIds: string[], staffelFormat: unknown): GameState {
  const gs = spielstand({ liga1: [], staffelFormat });
  const ss = gs.seasonState as unknown as Record<string, unknown>;
  ss.leagueByTeamId = undefined;
  ss.schedule = teamIds.reduce<unknown[]>((liste, t, i) => (i % 2 === 0 ? [...liste, { id: `f${i}`, homeTeamId: t, awayTeamId: teamIds[i + 1], matchdayId: "md-1", status: "scheduled", leagueTier: null }] : liste), []);
  ss.dreiPunkte = { seasonId: "season-x", wechsel: [{ ab: null, format: "neu" }] };
  return { ...gs, scenarioMeta: { gameMode: "battle" }, rosters: [], players: [], teams: teamIds.map((teamId) => ({ teamId, name: teamId, shortCode: teamId })) } as unknown as GameState;
}

describe("(c) Buchung: ein Rennen mit 16 Teams", () => {
  const T = ID("t", 16);
  const scoresVon = (i: number) => Array.from({ length: 6 }, (_, s) => 100 - i * 5 - s); // Team 1 stark ... Team 16 schwach

  function rohVon(pod: { id: string; teamIds: readonly string[] }, reihenfolge: string[]): BahnPodRohdaten {
    return {
      podId: pod.id, disciplineId: STAFFEL, teamIds: pod.teamIds, playerCount: 6,
      teams: reihenfolge.map((teamId, i) => ({ teamId, eventPlatz: i + 1, teamWert: 20 + i * 0.7 })),
    };
  }

  it("Rennen: Platz 1 bis 16 nach dem Zieleinlauf, Summe 36,5, Bilanz je Viertel 4/4/4/4, keine Drei-Punkte-Anhebung (Platz 9 und 10 bleiben 2)", () => {
    const gs = buchungsSpielstand(T, GROSS);
    const [pod] = getPodsForMatchday(gs, "md-1", STAFFEL, { saveId: "save-1" });
    expect(pod!.teamIds).toHaveLength(16);
    // Rennen GEGEN die Eignung: das schwaechste Team gewinnt (Rennen schlaegt PPS).
    const reihenfolge = [...T].reverse();
    const preview = buildLegacyMatchdayResolvePreview(T.map((t, i) => kontext(t, scoresVon(i), gs)), {
      bahnPodRohdatenByDisciplineId: new Map([[STAFFEL, new Map([[pod!.id, rohVon(pod!, reihenfolge)]])]]),
    });
    const staffel = preview.disciplinePreviews.find((e) => e.disciplineId === STAFFEL)!;
    const byTeam = new Map(staffel.teamResults.map((r) => [r.teamId, r]));
    expect(reihenfolge.map((t) => byTeam.get(t)!.miniDmPod?.platz)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(reihenfolge.map((t) => byTeam.get(t)!.teamPoints)).toEqual([4.5, 4, 3.5, 3.5, 3, 3, 2.5, 2.5, 2, 2, 1.5, 1.5, 1, 1, 0.5, 0.5]);
    expect(summierePunkte(staffel.teamResults.map((r) => r.teamPoints))).toBe(36.5);
    // Drei-Punkte-Regel: eine 2 in einer Disziplin mit 6 Slots wuerde sonst 3 -- hier nicht.
    expect(teamPunkteMitDreiPunkte(gs, "md-1", 6, 2)).toBe(3);
    expect(teamPunkteMitDreiPunkte(gs, "md-1", 6, 2, 16)).toBe(2);
    expect(byTeam.get(reihenfolge[8]!)!.teamPoints).toBe(2);
    expect(byTeam.get(reihenfolge[9]!)!.teamPoints).toBe(2);
    for (const r of byTeam.values()) {
      expect(r.resolutionSource).toBe("mini_dm_pod");
      expect(r.miniDmPod!.quelle).toBe("bahn");
      expect(r.miniDmPod!.teamIds).toHaveLength(16);
    }
    // Viertel-Eintrag auf der Zeile, Zaehlung 4/4/4/4.
    expect(reihenfolge.map((t) => byTeam.get(t)!.miniDmPod!.bilanz)).toEqual([
      "3P", "3P", "3P", "3P", "2P", "2P", "2P", "2P", "U", "U", "U", "U", "N", "N", "N", "N",
    ]);
    const bilanzGs = {
      seasonState: {
        matchdayResults: [{ id: "res-1", seasonId: "season-x", status: "preview_applied" }],
        disciplineResults: staffel.teamResults.map((r) => ({ matchdayResultId: "res-1", teamId: r.teamId, resolutionSource: r.resolutionSource, teamPoints: r.teamPoints, miniDmPod: r.miniDmPod })),
      },
    } as unknown as GameState;
    const bilanz = summiereSaisonBilanz(bilanzGs, "season-x")!;
    const summen = { dreiP: 0, zweiP: 0, u: 0, n: 0 };
    for (const b of bilanz.values()) {
      summen.dreiP += b.siege3 ?? 0;
      summen.zweiP += b.siege - (b.siege3 ?? 0);
      summen.u += b.unentschieden;
      summen.n += b.niederlagen;
    }
    expect(summen).toEqual({ dreiP: 4, zweiP: 4, u: 4, n: 4 });
    expect(bilanz.get(reihenfolge[0]!)!.podPlaetzeGross?.[0]).toBe(1);
    expect(bilanz.get(reihenfolge[0]!)!.podPlaetze).toEqual([0, 0, 0, 0]);
  });

  it("Buchungsformel bahn-pod: Lappen-Rennen (Platz vor Zeit), 0-10-Werte nie steigend, Zero-Sum-Verhaeltnis, kaputte Rohdaten (15 Teams) -> null", () => {
    const gs = buchungsSpielstand(T, GROSS);
    const [pod] = getPodsForMatchday(gs, "md-1", STAFFEL, { saveId: "save-1" });
    const pps = new Map(T.map((t, i) => [t, 200 - i * 3] as const));
    // Teams 14..16 sind ueberrundet (spaetere Zielzeit, aber trotzdem hinten); Zeit allein waere hier falsch.
    const roh = rohVon(pod!, T);
    roh.teams.slice(13).forEach((t, i) => ((t as { teamWert: number }).teamWert = 19 + i * 0.1));
    const o = berechneBahnPodOverrides({ pods: [pod!], rohdatenByPodId: new Map([[pod!.id, roh]]), ppsScoreByTeamId: pps, disciplineId: STAFFEL, playerCount: 6 });
    const nachPlatz = [...o.values()].sort((a, b) => a.platz - b.platz);
    expect(nachPlatz.map((x) => x.teamId)).toEqual(T);
    expect(nachPlatz.map((x) => x.teamPoints)).toEqual([...podPunkteTabelle(16)]);
    for (let i = 1; i < 16; i += 1) expect(nachPlatz[i]!.wert).toBeLessThanOrEqual(nachPlatz[i - 1]!.wert);
    expect(nachPlatz[0]!.wert).toBeGreaterThan(nachPlatz[15]!.wert);
    expect(nachPlatz.reduce((s, x) => s + x.verhaeltnis, 0)).toBe(0);
    const kaputt = { ...roh, teams: roh.teams.slice(0, 15) };
    expect(berechneBahnPodOverrides({ pods: [pod!], rohdatenByPodId: new Map([[pod!.id, kaputt]]), ppsScoreByTeamId: pps, disciplineId: STAFFEL, playerCount: 6 }).size).toBe(0);
  });

  it("ohne Rohdaten (Vorlauf ausgefallen): PPS-Pod mit derselben Leiter statt eines geworfenen Fehlers", () => {
    const gs = buchungsSpielstand(T, GROSS);
    const preview = buildLegacyMatchdayResolvePreview(T.map((t, i) => kontext(t, scoresVon(i), gs)));
    const staffel = preview.disciplinePreviews.find((e) => e.disciplineId === STAFFEL)!;
    const nachPunkten = [...staffel.teamResults].sort((a, b) => (a.miniDmPod?.platz ?? 99) - (b.miniDmPod?.platz ?? 99));
    expect(nachPunkten.map((r) => r.teamId)).toEqual(T);
    expect(nachPunkten.map((r) => r.teamPoints)).toEqual([...podPunkteTabelle(16)]);
    expect(staffel.teamResults.every((r) => r.miniDmPod!.teamIds.length === 16 && r.miniDmPod!.quelle === undefined)).toBe(true);
    const direkt = berechneMiniDmPodOverrides({ pods: getPodsForMatchday(gs, "md-1", STAFFEL, { saveId: "save-1" }), scoreByTeamId: new Map(T.map((t, i) => [t, 500 - i] as const)), disciplineId: STAFFEL, playerCount: 6 });
    expect(direkt.size).toBe(16);
  });

  it("Stempel alt: dieselben 16 Teams buchen Vierergruppen mit 2/1/0/0 (Summe 3 je Gruppe), keine Viertel-Bilanz", () => {
    const gs = buchungsSpielstand(T, ALT);
    const preview = buildLegacyMatchdayResolvePreview(T.map((t, i) => kontext(t, scoresVon(i), gs)));
    const staffel = preview.disciplinePreviews.find((e) => e.disciplineId === STAFFEL)!;
    expect(staffel.teamResults.every((r) => r.miniDmPod!.teamIds.length === 4)).toBe(true);
    expect(staffel.teamResults.every((r) => r.miniDmPod!.bilanz === undefined)).toBe(true);
    expect(summierePunkte(staffel.teamResults.map((r) => r.teamPoints))).toBe(4 * 4); // 4 Gruppen: je 2 -> 3 (Drei-Punkte) + 1 + 0 + 0
  });
});

// ---------------------------------------------------------------------------------------------
// (d) Motor: spieleBahnPod("staffel", 16 Kader) = der Haken der Zeichnung
// ---------------------------------------------------------------------------------------------
type MotorErgebnis = { teams: Array<{ side: number; eventPlatz: number; ligaPunkte: number; zielzeit: number | null; wert: number | null }>; boxscore: Array<{ name: string; side: number; wert: number }> };

function kaderN(n: number): unknown[][] {
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"));
  const m = new Map<string, unknown[]>();
  for (const v of familie.varianten) { if (!m.has(v.heimName)) m.set(v.heimName, v.heim); if (!m.has(v.gastName)) m.set(v.gastName, v.gast); }
  const basis = [...m.values()] as Array<Array<Record<string, unknown>>>;
  return Array.from({ length: n }, (_, i) => {
    const b = basis[i % basis.length]!;
    const suf = i >= basis.length ? " " + "I".repeat(Math.floor(i / basis.length)) : "";
    return b.map((p) => ({ ...p, n: `${p.n}${suf}`, id: `${p.id}${suf}` }));
  });
}

describe("(d) Motor: Produktions-Einstieg", () => {
  let seite: Awaited<ReturnType<typeof oeffneNodeSeite>>;
  const T = kaderN(16);
  beforeAll(async () => {
    seite = await oeffneNodeSeite(path.resolve(process.cwd(), "public", "mockups"));
  }, 120_000);
  afterAll(() => seite?.schliessen?.());

  const pod = (n: number, k: number, saat: number) =>
    seite.evaluate(([teams, k2, saat2]: [unknown[][], number, number]) => {
      const A = (window as unknown as { __arena: { spieleBahnPod: (b: string, t: unknown[][], s: number, p: unknown, o: unknown) => unknown } }).__arena;
      return A.spieleBahnPod("staffel", teams.map((t) => t.slice(0, k2)), saat2, null, { formSaat: saat2, k: k2 });
    }, [T.slice(0, n), k, saat] as never) as Promise<MotorErgebnis>;

  it("16 Kader: Plaetze 1..16 lueckenlos, Leiter-Summe 36,5, Boxscore auf der Pod-Skala, gleiche Saat gleiches Rennen, gleich dem Haken der Zeichnung", async () => {
    const a = await pod(16, 6, 31);
    const b = await pod(16, 6, 31);
    expect(a).toEqual(b);
    expect(a.teams.map((t) => t.eventPlatz).sort((x, y) => x - y)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(summierePunkte(a.teams.map((t) => t.ligaPunkte))).toBe(36.5);
    expect(a.teams.every((t) => t.zielzeit != null && t.zielzeit === t.wert)).toBe(true);
    // Rangpunkte aller 96 Laeufer auf die Skala eines Vierer-Pods (24 Laeufer) abgebildet: 1 .. 24.
    expect(a.boxscore).toHaveLength(96);
    const werte = a.boxscore.map((e) => e.wert);
    expect(Math.min(...werte)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...werte)).toBeLessThanOrEqual(24);
    // Gezeigt = gebucht: der Haken der Zeichnung (staffelGross.lauf) mit denselben Eingaben liefert dieselbe Platzfolge.
    const haken = (await seite.evaluate(([teams, k2, saat2]: [unknown[][], number, number]) => {
      const A = (window as unknown as { __arena: { staffelGross: { lauf: (t: unknown[][], s: number, o: unknown) => { teams: Array<{ platz: number; zielzeit: number }> } } } }).__arena;
      return A.staffelGross.lauf(teams.map((t) => t.slice(0, k2)), saat2, { k: k2, formSaat: saat2 }).teams.map((t) => [t.platz, t.zielzeit]);
    }, [T, 6, 31] as never)) as Array<[number, number]>;
    expect(haken.map((t) => t[0])).toEqual(a.teams.map((t) => t.eventPlatz));
    // Zielzeit der Buchung in Sim-Sekunden (gezeigt wird mit STAFFEL_ZEIT_DEHNUNG 14,65 = echte Sekunden des Hakens).
    haken.forEach((t, i) => expect(a.teams[i]!.zielzeit! * 14.65).toBeCloseTo(t[1], 1));
  }, 120_000);

  it("vier Kader bleiben das alte Vier-Team-Rennen: vier Teams, 2/1/0/0", async () => {
    const r = await pod(4, 6, 31);
    expect(r.teams).toHaveLength(4);
    expect(r.teams.map((t) => t.ligaPunkte).sort((x, y) => y - x)).toEqual([2, 1, 0, 0]);
  }, 60_000);
});

describe("Aufraeumen der Umgebung", () => {
  const gemerkt = process.env.OLY_STAFFEL_FORMAT;
  beforeEach(() => { delete process.env.OLY_STAFFEL_FORMAT; });
  afterEach(() => { if (gemerkt === undefined) delete process.env.OLY_STAFFEL_FORMAT; else process.env.OLY_STAFFEL_FORMAT = gemerkt; });
  it("ohne Schalter kein Gross-Format im Spielplan", () => {
    const pods = getPodsForMatchday(spielstand({ liga1: ID("a", 16) }), "md-1", STAFFEL, { saveId: "s" });
    expect(pods.every((p) => p.teamIds.length === 4)).toBe(true);
  });
});
