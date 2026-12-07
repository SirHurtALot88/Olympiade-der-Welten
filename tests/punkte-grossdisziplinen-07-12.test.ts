/**
 * PUNKTE NACH GROESSE DER DISZIPLIN + SPIELTAGS-PROGRAMM DER ARENA (07.12., docs/design/punkte-grossdisziplinen-07-12.md).
 *
 * Chris: „diszis mit 2-4 spielern als sieg 2 punkte, bei 5-6 spieler 3 punkte fuer den sieger, unentschieden 1,5, 4er battles 3-2-1-0“
 * und „arena wird eher gefuellt bei grossereignissen und 6er als 2er spielen, beliebt sind immer die 4er kaempfe“.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { DisciplineResultRecord, GameState } from "@/lib/data/olyDataTypes";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { buildLegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-engine";
import { mapLegacyMatchdayResolvePreviewToResultPayload } from "@/lib/resolve/legacy-matchday-result-mapper";
import {
  GROSS_AB_STARTERN,
  PUNKTE_TAFEL_GROSS,
  PUNKTE_TAFEL_KLEIN,
  ausgangDerZeile,
  grundPunkteDerZeile,
  istGrossdisziplin,
  maxPunkteDerTafel,
  punkteNachTafel,
  punkteTafelFuer,
  punkteTafelNachRegel,
  punkteText,
  tafelDerZeile,
} from "@/lib/resolve/punkte-regel";
import { duellPunkteJeDisziplin, formAusVerlauf, istDuellVerlauf, stehtAufDemSpiel } from "@/lib/season/saisonstand-modern-logik";
import { summiereSaisonBilanz } from "@/lib/standings/standings-bilanz";
import { baueMatchwinnerListe } from "@/lib/season/saisonstand-matchwinner";
import { bestReachableRank, buildTitleRace } from "@/lib/season/title-race";
import { ruhmFuerErgebnis } from "@/lib/ausruestung/ausruestung-ruhm";
import { normiereTagespunkte } from "@/lib/arena/arena-stand";
import { punkteStufe4 } from "@/lib/foundation/spielplan-modell";
import { maxDuellPunkteJeSpieltag } from "@/lib/foundation/build-field-race-ledger";
import {
  PROGRAMM_FAKTOR_JE_STARTER,
  VIERER_KAMPF_BONUS,
  arenaProgrammAktiv,
  arenaProgrammSchalter,
  programmFaktorDerDisziplin,
  programmRohFaktor,
  spieltagsProgramm,
} from "@/lib/arena/arena-programm";
import { arenaRegelFuerNeueSaison } from "@/lib/arena/arena-regel";
import { rechneHeimspiel } from "@/lib/arena/arena-modell";
import { maxPunkteDesSpieltags, maxRestPunkte } from "@/lib/season/punkte-je-spieltag";

/* ------------------------------------------------------------------------------------------------ Tafel */

describe("Punkte-Tafel je Groesse (Variante A)", () => {
  it("2–4 Starter: Sieg 2 / Remis 1 / Niederlage 0, Vierergruppe 2-1-0-0; 5–6 Starter: 3 / 1,5 / 0, Vierergruppe 3-2-1-0", () => {
    expect(GROSS_AB_STARTERN).toBe(5);
    for (const k of [2, 3, 4]) expect(punkteTafelNachRegel("neu", k)).toBe(PUNKTE_TAFEL_KLEIN);
    for (const k of [5, 6]) expect(punkteTafelNachRegel("neu", k)).toBe(PUNKTE_TAFEL_GROSS);
    expect(PUNKTE_TAFEL_KLEIN).toMatchObject({ sieg: 2, remis: 1, niederlage: 0, pod: [2, 1, 0, 0] });
    expect(PUNKTE_TAFEL_GROSS).toMatchObject({ sieg: 3, remis: 1.5, niederlage: 0, pod: [3, 2, 1, 0] });
  });

  it("alte Regel: immer die kleine Tafel, auch bei 6 Startern; unbekannte Groesse ist klein", () => {
    for (const k of [2, 3, 4, 5, 6]) expect(punkteTafelNachRegel("alt", k)).toBe(PUNKTE_TAFEL_KLEIN);
    expect(istGrossdisziplin(null)).toBe(false);
    expect(istGrossdisziplin(undefined)).toBe(false);
    expect(punkteTafelNachRegel("neu", null)).toBe(PUNKTE_TAFEL_KLEIN);
  });

  it("Umbuchen: Duell 2→3, 1→1,5, 0→0; Vierergruppe nach Platz 3-2-1-0; kleine Tafel unveraendert", () => {
    expect([2, 1, 0].map((p) => punkteNachTafel(p, PUNKTE_TAFEL_GROSS))).toEqual([3, 1.5, 0]);
    expect([1, 2, 3, 4].map((platz) => punkteNachTafel(0, PUNKTE_TAFEL_GROSS, platz))).toEqual([3, 2, 1, 0]);
    expect([2, 1, 0].map((p) => punkteNachTafel(p, PUNKTE_TAFEL_KLEIN))).toEqual([2, 1, 0]);
  });

  it("Ausgang und Grundpunkte einer gebuchten Zeile (Vierergruppe Platz 2 = Remis, wie bei 2-1-0-0)", () => {
    expect(ausgangDerZeile(3, { punkteStufe: "gross" })).toBe("sieg");
    expect(ausgangDerZeile(1.5, { punkteStufe: "gross" })).toBe("remis");
    expect(ausgangDerZeile(0, { punkteStufe: "gross" })).toBe("niederlage");
    expect(ausgangDerZeile(2, {})).toBe("sieg");
    expect(ausgangDerZeile(1, {})).toBe("remis");
    expect(ausgangDerZeile(2, { podPlatz: 2, punkteStufe: "gross" })).toBe("remis");
    expect(ausgangDerZeile(1, { podPlatz: 3, punkteStufe: "gross" })).toBe("niederlage");
    expect(grundPunkteDerZeile(3, { punkteStufe: "gross" })).toBe(2);
    expect(grundPunkteDerZeile(1.5, { punkteStufe: "gross" })).toBe(1);
    expect(grundPunkteDerZeile(2, { punkteStufe: "gross", podPlatz: 2 })).toBe(1);
    expect(grundPunkteDerZeile(1, { punkteStufe: "gross", podPlatz: 3 })).toBe(0);
    expect(grundPunkteDerZeile(2, {})).toBe(2);
    expect(maxPunkteDerTafel(tafelDerZeile({ punkteStufe: "gross" }))).toBe(3);
    expect(maxPunkteDerTafel(tafelDerZeile({}))).toBe(2);
    expect(punkteText(1.5)).toBe("1,5");
    expect(punkteText(43.5)).toBe("43,5");
    expect(punkteText(3)).toBe("3");
  });

  it("Manager-Spielstand: immer die kleine Tafel", () => {
    const manager = { scenarioMeta: { gameMode: "manager" }, season: { id: "s1", matchdayIds: ["m1"] }, seasonState: { seasonId: "s1", matchdayResults: [] } };
    expect(punkteTafelFuer(manager as never, "m1", 6)).toBe(PUNKTE_TAFEL_KLEIN);
  });
});

/* ------------------------------------------------------------------------------------------------ Engine */

function kontext(input: { teamId: string; disziplinen: Array<{ id: string; seite: "d1" | "d2"; scores: number[] }>; gameState: GameState }): LegacyLineupLoadedContext {
  const entries = input.disziplinen.flatMap((d) =>
    d.scores.map((_, index) => ({
      disciplineId: d.id,
      disciplineSide: d.seite,
      slotIndex: index,
      playerId: `${input.teamId}-${d.seite}-${index}`,
      activePlayerId: `active-${input.teamId}-${d.seite}-${index}`,
    })),
  );
  const d1 = input.disziplinen.find((d) => d.seite === "d1")?.id ?? null;
  const d2 = input.disziplinen.find((d) => d.seite === "d2")?.id ?? null;
  return {
    saveId: "save-1",
    seasonId: "season-1",
    matchdayId: "matchday-1",
    teamId: input.teamId,
    gameState: input.gameState,
    entries,
    disciplinePlayerCounts: Object.fromEntries(input.disziplinen.map((d) => [d.id, d.scores.length])),
    activePlayers: entries.map((entry) => ({ id: entry.activePlayerId, saveId: "save-1", seasonId: "season-1", teamId: input.teamId, playerId: entry.playerId })),
    disciplineScores: input.disziplinen.flatMap((d) => d.scores.map((score, index) => ({ playerId: `${input.teamId}-${d.seite}-${index}`, disciplineId: d.id, score }))),
    save: { id: "save-1", name: "Save 1", status: "active" },
    season: { id: "season-1", saveId: "save-1", name: "Season 1", year: 1, currentMatchday: 1, status: "active" },
    matchday: { id: "matchday-1", seasonId: "season-1", index: 1, label: "Spieltag 1", status: "planning" },
    team: { id: input.teamId, shortCode: input.teamId, name: input.teamId },
    teamSeasonState: { id: `tss-${input.teamId}`, saveId: "save-1", seasonId: "season-1", teamId: input.teamId, cash: 100, budget: 100, rosterLimit: 10, playerOpt: 10 },
    teamIdentity: { pow: 10, spe: 10, men: 10, soc: 10 },
    rosterPlayers: entries.map((entry) => ({ id: entry.playerId, name: entry.playerId, coreStats: { pow: 1, spe: 1, men: 1, soc: 1 } })),
    disciplines: input.disziplinen.map((d) => ({ id: d.id, name: d.id, category: "power" })),
    disciplineWeights: [],
    seasonDisciplineConfigs: input.disziplinen.map((d, i) => ({ disciplineId: d.id, originalOrder: i + 1, displayOrder: i + 1, playerCount: d.scores.length, mutator1: null, mutator2: null })),
    existingDraft: {
      lineupId: `lineup-${input.teamId}`,
      saveId: "save-1",
      seasonId: "season-1",
      matchdayId: "matchday-1",
      teamId: input.teamId,
      status: "draft",
      entries,
      modifiers: {
        d1: { primaryFormCardId: null, secondaryFormCardId: null, mutatorTrait1: null, mutatorTrait2: null },
        d2: { primaryFormCardId: null, secondaryFormCardId: null, mutatorTrait1: null, mutatorTrait2: null },
      },
      createdAt: "2026-06-03T00:00:00.000Z",
      updatedAt: "2026-06-03T00:00:00.000Z",
    },
    contextMeta: { saveId: "save-1", seasonId: "season-1", matchdayId: "matchday-1", teamId: input.teamId, d1DisciplineId: d1, d2DisciplineId: d2 },
    fatigueByPlayerId: null,
    fatigueSourceStatus: "missing_source",
    injuryByPlayerId: null,
    injurySourceStatus: "not_applied",
    contextLoadMode: "sqlite_local",
    formCardSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    mutatorSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    teamPowerSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    formCards: [],
  } as unknown as LegacyLineupLoadedContext;
}

const FIXTURES = [
  { id: "f1", homeTeamId: "A", awayTeamId: "B", matchdayId: "matchday-1", status: "scheduled", leagueTier: null },
  { id: "f2", homeTeamId: "C", awayTeamId: "D", matchdayId: "matchday-1", status: "scheduled", leagueTier: null },
];

function spielstand(k: number, extra: Record<string, unknown> = {}): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    rosters: [],
    players: [],
    teams: ["A", "B", "C", "D"].map((t) => ({ teamId: t, name: t, shortCode: t })),
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: 1, matchdayIds: ["matchday-1"] },
    disciplines: [
      { id: "mini-dm", name: "Mini DM", category: "power", weight: 1, playerCount: k },
      { id: "basketball", name: "Basketball", category: "tactics", weight: 1, playerCount: k },
    ],
    seasonState: {
      seasonId: "season-1",
      schedule: FIXTURES,
      matchdayResults: [],
      disciplineSchedule: [
        {
          seasonId: "season-1",
          matchdayId: "matchday-1",
          matchdayIndex: 1,
          matchdayLabel: "Spieltag 1",
          discipline1: { disciplineId: "mini-dm", displayName: "Mini DM", order: 1, playerCount: k, category: "power", occurrenceInSeason: 1 },
          discipline2: { disciplineId: "basketball", displayName: "Basketball", order: 2, playerCount: k, category: "tactics", occurrenceInSeason: 1 },
          sourceStatus: "season_seed",
          sourceNote: null,
        },
      ],
      ...extra,
    },
  } as unknown as GameState;
}

/** A gewinnt das Duell gegen B klar, D gewinnt gegen C; im Pod A > D > C > B. */
function vierTeams(gs: GameState, k: number) {
  const reihe = (basis: number) => Array.from({ length: k }, (_, i) => basis - i);
  return [
    kontext({ teamId: "A", gameState: gs, disziplinen: [{ id: "mini-dm", seite: "d1", scores: reihe(100) }, { id: "basketball", seite: "d2", scores: reihe(90) }] }),
    kontext({ teamId: "B", gameState: gs, disziplinen: [{ id: "mini-dm", seite: "d1", scores: reihe(20) }, { id: "basketball", seite: "d2", scores: reihe(10) }] }),
    kontext({ teamId: "C", gameState: gs, disziplinen: [{ id: "mini-dm", seite: "d1", scores: reihe(50) }, { id: "basketball", seite: "d2", scores: reihe(50) }] }),
    kontext({ teamId: "D", gameState: gs, disziplinen: [{ id: "mini-dm", seite: "d1", scores: reihe(80) }, { id: "basketball", seite: "d2", scores: reihe(70) }] }),
  ];
}

const ENV = ["OLY_PUNKTE_REGEL", "NEXT_PUBLIC_OLY_PUNKTE_REGEL", "OLY_ARENA", "OLY_ARENA_PROGRAMM"] as const;
const gemerkt: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

function punkteJeTeam(gs: GameState, k: number) {
  const preview = buildLegacyMatchdayResolvePreview(vierTeams(gs, k));
  const zeile = (d: string, t: string) => preview.disciplinePreviews.find((x) => x.disciplineId === d)!.teamResults.find((r) => r.teamId === t)!;
  return { preview, zeile };
}

describe("Engine: die Tabellenpunkte folgen der Groesse, wer gewinnt nicht", () => {
  it("k = 6: Duell 3 / 0, Vierergruppe 3-2-1-0, Vermerk punkteStufe gross", () => {
    const { zeile } = punkteJeTeam(spielstand(6), 6);
    expect(zeile("basketball", "A").teamPoints).toBe(3);
    expect(zeile("basketball", "B").teamPoints).toBe(0);
    expect(zeile("basketball", "D").teamPoints).toBe(3);
    expect(zeile("basketball", "C").teamPoints).toBe(0);
    expect(zeile("basketball", "A").punkteStufe).toBe("gross");
    expect(["A", "D", "C", "B"].map((t) => zeile("mini-dm", t).miniDmPod?.platz)).toEqual([1, 2, 3, 4]);
    expect(["A", "D", "C", "B"].map((t) => zeile("mini-dm", t).teamPoints)).toEqual([3, 2, 1, 0]);
    expect(zeile("mini-dm", "B").punkteStufe).toBe("gross");
  });

  it("k = 4: unveraendert 2 / 1 / 0 und 2-1-0-0, kein Vermerk", () => {
    const { zeile } = punkteJeTeam(spielstand(4), 4);
    expect(zeile("basketball", "A").teamPoints).toBe(2);
    expect(zeile("basketball", "C").teamPoints).toBe(0);
    expect(["A", "D", "C", "B"].map((t) => zeile("mini-dm", t).teamPoints)).toEqual([2, 1, 0, 0]);
    expect(zeile("basketball", "A").punkteStufe).toBeUndefined();
  });

  it("Wertung unveraendert: Ausgang, Pod-Platz, Verhaeltnis und Spieler-PP sind bei k = 6 mit und ohne neue Regel gleich", () => {
    const neu = punkteJeTeam(spielstand(6), 6);
    const alt = punkteJeTeam(spielstand(6, { punkteRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] } }), 6);
    for (const d of ["basketball", "mini-dm"]) {
      for (const t of ["A", "B", "C", "D"]) {
        const a = alt.zeile(d, t);
        const n = neu.zeile(d, t);
        expect(n.miniDmPod?.platz ?? null).toBe(a.miniDmPod?.platz ?? null);
        expect(n.verhaeltnis ?? null).toBe(a.verhaeltnis ?? null);
        expect(n.rank).toBe(a.rank);
        expect(n.entries.map((e) => e.pointsAwarded)).toEqual(a.entries.map((e) => e.pointsAwarded));
        expect(a.teamPoints).toBe(grundPunkteDerZeile(n.teamPoints ?? 0, { punkteStufe: n.punkteStufe ?? null, podPlatz: n.miniDmPod?.platz ?? null }));
      }
    }
    expect(alt.zeile("basketball", "A").teamPoints).toBe(2);
    expect(alt.zeile("basketball", "A").punkteStufe).toBeUndefined();
  });

  it("Persistenz-Mapper reicht den Vermerk durch (gezeigt = gebucht)", () => {
    const { preview } = punkteJeTeam(spielstand(5), 5);
    const bundle = mapLegacyMatchdayResolvePreviewToResultPayload({ preview, sourceVersion: "test" } as never);
    const a = bundle.disciplineResultPayloads.find((z) => z.teamId === "A" && z.disciplineId === "basketball")!;
    expect(a.teamPoints).toBe(3);
    expect(a.punkteStufe).toBe("gross");
  });

  it("Spieltags-Hoechstpunkte aus dem Spielplan: k=6 + k=6 = 6, k=4 + k=4 = 4, alte Regel = 4", () => {
    expect(maxPunkteDesSpieltags(spielstand(6), "matchday-1")).toBe(6);
    expect(maxPunkteDesSpieltags(spielstand(4), "matchday-1")).toBe(4);
    expect(maxPunkteDesSpieltags(spielstand(6, { punkteRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] } }), "matchday-1")).toBe(4);
    expect(maxRestPunkte(spielstand(5))).toBe(6);
  });
});

/* ------------------------------------------------------------------------------------------------ Abnehmer */

function zeile(teamId: string, disciplineId: string, teamPoints: number, extra: Partial<DisciplineResultRecord> = {}): DisciplineResultRecord {
  return { id: `${teamId}-${disciplineId}`, matchdayResultId: "mr-1", teamId, disciplineId, disciplineSide: "d1", rank: 1, baseScore: 0, totalScore: 0, formModifier: null, readinessStatus: "ready", warnings: [], teamPoints, pointSource: "x", resolutionSource: "pps_duell", ...extra } as DisciplineResultRecord;
}

describe("Abnehmer bleiben konsistent", () => {
  const gebucht = {
    seasonState: {
      matchdayResults: [{ id: "mr-1", seasonId: "season-1", matchdayId: "md-1", status: "preview_applied" }],
      disciplineResults: [
        zeile("A", "basketball", 3, { punkteStufe: "gross" }),
        zeile("B", "basketball", 0, { punkteStufe: "gross" }),
        zeile("C", "hockey", 1.5, { punkteStufe: "gross" }),
        zeile("D", "hockey", 1.5, { punkteStufe: "gross" }),
        zeile("A", "mini-dm", 3, { punkteStufe: "gross", resolutionSource: "mini_dm_pod", miniDmPod: { platz: 1 } as never }),
        zeile("D", "mini-dm", 2, { punkteStufe: "gross", resolutionSource: "mini_dm_pod", miniDmPod: { platz: 2 } as never }),
        zeile("C", "mini-dm", 1, { punkteStufe: "gross", resolutionSource: "mini_dm_pod", miniDmPod: { platz: 3 } as never }),
        zeile("B", "mini-dm", 0, { punkteStufe: "gross", resolutionSource: "mini_dm_pod", miniDmPod: { platz: 4 } as never }),
      ],
      playerDisciplinePerformances: [],
    },
    players: [],
  } as unknown as GameState;

  it("Bilanz S-U-N: Sieg 3 = Sieg, Remis 1,5 = Remis, Vierergruppe Platz 2 (2 Punkte) = Remis, Platz 3 (1 Punkt) = Niederlage", () => {
    const bilanz = summiereSaisonBilanz(gebucht, "season-1")!;
    expect(bilanz.get("A")).toMatchObject({ siege: 2, unentschieden: 0, niederlagen: 0 });
    expect(bilanz.get("D")).toMatchObject({ siege: 0, unentschieden: 2, niederlagen: 0 });
    expect(bilanz.get("C")).toMatchObject({ siege: 0, unentschieden: 1, niederlagen: 1 });
    expect(bilanz.get("B")).toMatchObject({ siege: 0, unentschieden: 0, niederlagen: 2 });
  });

  it("Matchwinner zaehlt nur Siege (Vierergruppe Platz 1), nicht Platz 2 mit 2 Punkten", () => {
    const gs = {
      ...gebucht,
      players: [{ id: "pA", name: "Ada" }, { id: "pD", name: "Dora" }],
      seasonState: {
        ...gebucht.seasonState,
        playerDisciplinePerformances: [
          { matchdayResultId: "mr-1", teamId: "A", disciplineId: "mini-dm", playerId: "pA", rankInTeam: 1 },
          { matchdayResultId: "mr-1", teamId: "D", disciplineId: "mini-dm", playerId: "pD", rankInTeam: 1 },
        ],
      },
    } as unknown as GameState;
    const mw = baueMatchwinnerListe(gs, "season-1");
    expect(mw.map((e) => e.playerId)).toEqual(["pA"]);
  });

  it("Duellpunkte je Disziplin: moeglich 3 je Einsatz in der Grossdisziplin, Ausgang aus der Tafel", () => {
    const m = duellPunkteJeDisziplin([
      {
        matchdayIndex: 0,
        paarungen: [{ homeTeamId: "A", awayTeamId: "B", disziplinen: [{ disciplineId: "basketball", gespielt: true, punkteHeim: 3, punkteGast: 0, ergebnisNormiert: [8, 2], seiten: null, miniDmPodIdHeim: null, miniDmPodIdGast: null, grossdisziplin: true }] }],
        miniDmPods: [{ disciplineId: "mini-dm", grossdisziplin: true, mitglieder: [{ teamId: "D", platz: 2, teamPoints: 2 }, { teamId: "A", platz: 1, teamPoints: 3 }] }],
      } as never,
    ]);
    expect(m.get("A")!.get("basketball")).toMatchObject({ punkte: 3, moeglich: 3 });
    expect(m.get("A")!.get("basketball")!.einsaetze[0]!.ausgang).toBe("sieg");
    expect(m.get("D")!.get("mini-dm")).toMatchObject({ punkte: 2, moeglich: 3 });
    expect(m.get("D")!.get("mini-dm")!.einsaetze[0]!.ausgang).toBe("remis");
  });

  it("Form-Kaestchen werten den Anteil an den Hoechstpunkten; bei 4 Hoechstpunkten die alten Schwellen", () => {
    expect(formAusVerlauf([3, 2, 1, 4].map((p) => ({ played: true, tagespunkte: p, cumulativePoints: 0 }))).map((f) => f.ton)).toEqual(["s", "u", "n", "s"]);
    expect(formAusVerlauf([4.5, 3, 1.5, 6].map((p) => ({ played: true, tagespunkte: p, cumulativePoints: 0, maxPunkte: 6 }))).map((f) => f.ton)).toEqual(["s", "u", "n", "s"]);
    // Ein Duell-Verlauf mit 6 Punkten an einem Grossdisziplin-Spieltag bleibt ein Duell-Verlauf.
    expect(istDuellVerlauf({ spieltage: [{ nummer: 1, played: true }], byTeamId: { A: [{ played: true, tagespunkte: 6, cumulativePoints: 6, maxPunkte: 6 }] } })).toBe(true);
    expect(istDuellVerlauf({ spieltage: [{ nummer: 1, played: true }], byTeamId: { A: [{ played: true, tagespunkte: 33.3, cumulativePoints: 33.3 }] } })).toBe(false);
  });

  it("Was auf dem Spiel steht: halbe Punkte deutsch, Rest nach Spielplan", () => {
    const liga = [
      { teamId: "A", teamName: "A", rank: 1, points: 20.5, leagueTier: "liga1" as const },
      { teamId: "B", teamName: "B", rank: 2, points: 19, leagueTier: "liga1" as const },
    ];
    const z = stehtAufDemSpiel(liga[1]!, liga, 3, 15);
    expect(z.find((x) => x.id === "titel")?.wert).toBe("−1,5 Pkt");
    expect(z.find((x) => x.id === "rest")?.wert).toBe("bis 15 Pkt");
    expect(stehtAufDemSpiel(liga[1]!, liga, 3).find((x) => x.id === "rest")?.wert).toBe("bis 12 Pkt");
  });

  it("Titelrennen und Vorstand: die noch moeglichen Punkte kommen aus dem Spielplan (maxRestPoints)", () => {
    const teams = [
      { teamId: "A", points: 30 },
      { teamId: "B", points: 25 },
    ];
    expect(buildTitleRace(teams, { maxPointsPerMatchday: 4, remainingMatchdays: 1 }).contenderIds.has("B")).toBe(false);
    expect(buildTitleRace(teams, { maxRestPoints: 6 }).contenderIds.has("B")).toBe(true);
    expect(bestReachableRank("B", teams, { maxRestPoints: 4 })).toBe(2);
    expect(bestReachableRank("B", teams, { maxRestPoints: 5 })).toBe(1);
  });

  it("Ruhm bleibt bei „Sieg 2, Remis 1“: eine gross gebuchte Zeile zaehlt mit ihren Grundpunkten", () => {
    expect(ruhmFuerErgebnis({ teamPoints: 3, punkteStufe: "gross" })).toBe(2);
    expect(ruhmFuerErgebnis({ teamPoints: 1.5, punkteStufe: "gross" })).toBe(1);
    expect(ruhmFuerErgebnis({ teamPoints: 2, punkteStufe: "gross", miniDmPod: { platz: 2 } as never })).toBe(1);
    expect(ruhmFuerErgebnis({ teamPoints: 2 })).toBe(2);
  });

  it("Arena-Stimmung rechnet auf der Skala „hoechstens 4“: 6 von 6 = 4, 3 von 6 = 2, bei 4 Hoechstpunkten unveraendert", () => {
    expect(normiereTagespunkte(6, 6)).toBe(4);
    expect(normiereTagespunkte(3, 6)).toBe(2);
    expect(normiereTagespunkte(3, 4)).toBe(3);
  });

  it("Spielplan-Farbe: Anteil in fuenf Stufen, bei 4 Hoechstpunkten die Punktzahl selbst", () => {
    expect([0, 1, 2, 3, 4].map((p) => punkteStufe4(p, 4))).toEqual([0, 1, 2, 3, 4]);
    expect([0, 1.5, 3, 4.5, 6].map((p) => punkteStufe4(p, 6))).toEqual([0, 1, 2, 3, 4]);
  });

  it("Feld-Rennen: Hoechstpunkte je gewertetem Spieltag aus den gebuchten Zeilen", () => {
    const m = maxDuellPunkteJeSpieltag(gebucht);
    // basketball 3 + hockey 3 + mini-dm 3 (drei Disziplinen in diesem kuenstlichen Spieltag)
    expect(m.get("md-1")).toBe(9);
  });
});

/* ------------------------------------------------------------------------------------------------ Arena */

describe("Arena: Spieltagsprogramm (Teil D)", () => {
  it("Faktoren je Starter 0,85 … 1,15 (Mittel 1,00), Vierer-Kampf ×1,10", () => {
    expect(PROGRAMM_FAKTOR_JE_STARTER).toEqual({ 2: 0.85, 3: 0.925, 4: 1.0, 5: 1.075, 6: 1.15 });
    const mittel = [2, 3, 4, 5, 6].reduce((s, k) => s + PROGRAMM_FAKTOR_JE_STARTER[k]!, 0) / 5;
    expect(mittel).toBeCloseTo(1, 10);
    expect(VIERER_KAMPF_BONUS).toBe(1.1);
    expect(programmFaktorDerDisziplin(6, true)).toBeCloseTo(1.265, 10);
    expect(programmFaktorDerDisziplin(null, false)).toBe(1);
    expect(programmRohFaktor([{ disciplineId: "a", name: "a", starter: 2, viererKampf: false }, { disciplineId: "b", name: "b", starter: 6, viererKampf: false }])).toBeCloseTo(1, 10);
  });

  it("Saison-Norm: das Mittel der Spieltagsfaktoren ist genau 1 (Umverteilung, keine Inflation)", () => {
    const disziplinen = [
      ["mini-dm", 6], ["basketball", 2], ["hockey", 5], ["fechten", 3], ["tennis", 4], ["climbing", 6],
    ] as const;
    const gs = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-1", matchdayIds: ["m1", "m2", "m3"], currentMatchday: 1 },
      disciplines: disziplinen.map(([id, k]) => ({ id, name: id, category: "power", playerCount: k })),
      seasonState: {
        seasonId: "season-1",
        disciplineSchedule: [0, 1, 2].map((i) => ({
          seasonId: "season-1",
          matchdayId: `m${i + 1}`,
          matchdayIndex: i + 1,
          matchdayLabel: `Spieltag ${i + 1}`,
          discipline1: { disciplineId: disziplinen[2 * i]![0], displayName: disziplinen[2 * i]![0], order: 1, playerCount: disziplinen[2 * i]![1], category: "power", occurrenceInSeason: 1 },
          discipline2: { disciplineId: disziplinen[2 * i + 1]![0], displayName: disziplinen[2 * i + 1]![0], order: 2, playerCount: disziplinen[2 * i + 1]![1], category: "power", occurrenceInSeason: 1 },
          sourceStatus: "season_seed",
          sourceNote: null,
        })),
      },
    } as unknown as GameState;
    const faktoren = ["m1", "m2", "m3"].map((id) => spieltagsProgramm(gs, id)!.faktor);
    expect(faktoren.reduce((s, f) => s + f, 0) / 3).toBeCloseTo(1, 2);
    // Spieltag 1 (Mini-DM 6er als Vierer-Kampf + 2er) liegt vorn, Spieltag 2 (5er + 3er) in der Mitte.
    expect(faktoren[0]!).toBeGreaterThan(faktoren[1]!);
    expect(spieltagsProgramm(gs, "m1")!.label).toContain("Vierer-Kampf");
  });

  it("Stempel: neue Saison bekommt programm \"an\", Rueckweg aus ohne; Notbremse schaltet die Wirkung ab", () => {
    expect(arenaRegelFuerNeueSaison("season-2", null, true).programm).toBe("an");
    process.env.OLY_ARENA_PROGRAMM = "aus";
    expect(arenaRegelFuerNeueSaison("season-2", null, true).programm).toBeUndefined();
    expect(arenaProgrammSchalter()).toBe("aus");
    process.env.OLY_ARENA_PROGRAMM = "aus-sofort";
    expect(arenaProgrammSchalter()).toBe("aus-sofort");
    expect(arenaProgrammAktiv({ season: { id: "s" }, seasonState: { seasonId: "s", arenaRegel: { seasonId: "s", regel: "an", saat: "x", programm: "an" } } } as never)).toBe(false);
  });

  it("die Programm-Zeile wirkt wie jedes Ereignis auf die Nachfrage (gezeigt = gebucht)", () => {
    const basis = { plaetze: { steh: 3000, sitz: 1000, loge: 0 }, fanbasis: 4000, stimmung: 50, liga1: false, sponsorStufe: 0.5, tabellenAnteil: 0.5 };
    const ohne = rechneHeimspiel(basis);
    const mit = rechneHeimspiel({ ...basis, ereignis: { steh: 1.15, sitz: 1.15, loge: 1.15 } });
    expect(mit.nachfrage.steh + mit.nachfrage.sitz).toBeGreaterThan(ohne.nachfrage.steh + ohne.nachfrage.sitz);
    expect(mit.tickets).toBeGreaterThan(ohne.tickets);
  });
});
