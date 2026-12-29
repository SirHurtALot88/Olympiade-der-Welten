import { describe, expect, it } from "vitest";

import { schliesseAnsage } from "@/lib/ansage/ansage";
import type {
  GameState,
  MatchdayResultRecord,
  Player,
  PlayerDisciplinePerformanceRecord,
  RosterEntry,
  Team,
} from "@/lib/data/olyDataTypes";
import { setzeFeierGesehen } from "@/lib/feier/feier-gesehen";
import { setzeInboxGelesen } from "@/lib/foundation/inbox-gelesen";
import {
  leistungsStand,
  merkeLeistungslistenUnveraendert,
  merkeListenUnveraendert,
  nachladeVersion,
  vergissNachladeVersionen,
} from "@/lib/foundation/nachlade-version";
import { buildPlayerDirectorySlice } from "@/lib/foundation/player-directory-slice";
import { buildSeasonRatingsSlice } from "@/lib/foundation/season-ratings-slice";
import { setzeKartenMerker } from "@/lib/foundation/start-kalender/merker";
import { buildTeamOverviewSlice } from "@/lib/foundation/team-overview-slice-build";
import { setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import { SALE_FACTOR_MIN_RANK_POOL } from "@/lib/market/transfermarkt-sale-factor";
import { setzeTutorialStand } from "@/lib/tutorial/tutorial-stand";

/**
 * NUR NACHLADEN, WAS SICH GEÄNDERT HAT (`lib/foundation/nachlade-version.ts`). Wächter: die Klicks, nach denen die Seite ihre
 * Listen NICHT neu holt, dürfen an diesen Listen nichts ändern. Wird dieser Test rot, liest eine Liste neuerdings ein solches Feld:
 * dann den Schreibweg aus `merkeListenUnveraendert` herausnehmen, nicht den Test anpassen.
 */
const SEASON_ID = "season-1";
const SAVE_ID = "save-sell-value-slice";
const MATCHDAY_ID = "matchday-1";
const RESULT_ID = "result-md1";
/** Ein Bracket wird erst ab dieser Pool-Groesse geranked — sonst greift Faktor 1,0. */
const POOL_SIZE = SALE_FACTOR_MIN_RANK_POOL + 2;

function createTeam(): Team {
  return {
    teamId: "A-A",
    shortCode: "A-A",
    name: "Armageddon Aftermath",
    budget: 500,
    cash: 500,
    identityId: "A-A",
    humanControlled: true,
    rosterLimit: 40,
    logoPath: null,
  };
}

function createPlayer(id: string, marketValue: number): Player {
  return {
    id,
    name: id,
    rating: 70,
    marketValue,
    salaryDemand: 10,
    displayMarketValue: marketValue,
    displaySalary: 10,
    className: "Hero",
    race: "Human",
    alignment: "N",
    gender: "f",
    referenceClass: null,
    imageSource: null,
    bracketLabel: null,
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: [],
    disciplineRatings: { d1: 70 },
    disciplineTierCounts: { above20: 1, above40: 1, above60: 1, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 0,
    potential: 0,
    portraitPath: null,
    portraitUrl: null,
  };
}

function createRosterEntry(playerId: string, marketValue: number): RosterEntry {
  return {
    id: `roster-${playerId}`,
    teamId: "A-A",
    playerId,
    contractLength: 1,
    salary: 10,
    upkeep: 10,
    purchasePrice: marketValue,
    currentValue: marketValue,
    joinedSeasonId: SEASON_ID,
  };
}

function createPerformance(playerId: string, index: number): PlayerDisciplinePerformanceRecord {
  return {
    id: `perf-${playerId}`,
    matchdayResultId: RESULT_ID,
    teamId: "A-A",
    playerId,
    activePlayerId: `roster-${playerId}`,
    disciplineId: "d1",
    disciplineSide: "d1",
    slotIndex: index,
    baseValue: 70,
    finalPlayerScore: 70,
    // Verschiedene Beitraege => verschiedene Raenge im Bracket => verschiedene Faktoren.
    scoreContribution: POOL_SIZE - index,
    rankInTeam: index + 1,
    rankInDiscipline: index + 1,
    isTop10: index < 10,
    isMvpCandidate: index === 0,
    storyWeight: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function createAppliedResult(): MatchdayResultRecord {
  return {
    id: RESULT_ID,
    saveId: SAVE_ID,
    seasonId: SEASON_ID,
    matchdayId: MATCHDAY_ID,
    status: "preview_applied",
    sourceVersion: "test",
    teamsTotal: 1,
    teamsReady: 1,
    teamsUnderfilled: 0,
    teamsMissingLineup: 0,
    teamsInvalidLineup: 0,
    teamsMissingScoreCoverage: 0,
    warningsCount: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

/**
 * Ein Kader, dessen Spieler alle im SELBEN Bracket liegen (Marktwerte dicht
 * beieinander) und die alle gewertete Punkte haben — damit greift das
 * Bracket-Ranking und der Verkaufsfaktor weicht von 1,0 ab.
 *
 * Der AKTIVE Spieltag ist bewusst ein anderer (`matchday-2`) als der gewertete
 * (`matchday-1`): genau die Lage aus der Meldung — gespielte Spieltage liegen
 * hinter einem, der aktive ist noch in Planung.
 */

function createGameState(): GameState {
  const marketValues = Array.from({ length: POOL_SIZE }, (_, index) => 20 + index * 0.1);
  const players = marketValues.map((value, index) => createPlayer(`p${index + 1}`, value));
  const rosters = marketValues.map((value, index) => createRosterEntry(`p${index + 1}`, value));

  return {
    gamePhase: "in_season",
    season: {
      id: SEASON_ID,
      name: "Season 1",
      year: 2026,
      currentMatchday: 2,
      matchdayIds: [MATCHDAY_ID, "matchday-2"],
    },
    seasonState: {
      seasonId: SEASON_ID,
      schedule: [],
      standings: {},
      playerDisciplinePerformances: players.map((player, index) => createPerformance(player.id, index)),
      seasonSnapshots: [],
      matchdayResults: [createAppliedResult()],
    },
    matchdayState: {
      matchdayId: "matchday-2",
      status: "planning",
      pendingTeamIds: [],
      resolvedFixtureIds: [],
    },
    teams: [createTeam()],
    teamIdentities: [],
    players,
    disciplines: [
      {
        id: "d1",
        name: "Team Deathmatch",
        category: "power",
        playerCount: 5,
      },
    ],
    rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: {
      mappingSource: "test",
      teamSource: "test",
      generatedAt: "2026-01-01T00:00:00.000Z",
      processedMappingRows: 0,
      importedPlayerCount: 0,
      matchedRosterCount: 0,
      teamCount: 1,
      unmappedPlayers: [],
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      warnings: [],
    },
  } as unknown as GameState;
}

const listen = (gameState: GameState) => {
  const eingabe = { gameState, saveId: SAVE_ID, seasonId: SEASON_ID, contentSignature: "fest" };
  const ohneZeit = (wert: unknown) => JSON.stringify(wert, (name, v) => (name === "generatedAt" ? undefined : v));
  return {
    wertungen: ohneZeit(buildSeasonRatingsSlice({ ...eingabe, requestingTeamId: "A-A" })),
    verzeichnis: ohneZeit(buildPlayerDirectorySlice(eingabe)),
    teamUebersicht: ohneZeit(buildTeamOverviewSlice(eingabe)),
  };
};

describe("Listen bleiben bei reinen Merk- und Lese-Klicks gleich", () => {
  const basis = createGameState();
  // Ein freier Spieler, damit der Stern auch Wunschliste und Beobachtungsliste beschreibt.
  const stand: GameState = { ...basis, rosters: basis.rosters.slice(1) };
  const vorher = listen(structuredClone(stand));

  const klicks: Array<[string, (s: GameState) => GameState]> = [
    ["Stern (freier Spieler)", (s) => setzeFavorit({ gameState: s, teamId: "A-A", playerId: "p1", an: true, saveId: SAVE_ID })],
    ["Stern (eigener Spieler)", (s) => setzeFavorit({ gameState: s, teamId: "A-A", playerId: "p2", an: true, saveId: SAVE_ID })],
    ["Nachricht gelesen", (s) => setzeInboxGelesen(s, "user_local", ["x"], true)],
    ["Feier gesehen", (s) => setzeFeierGesehen(s, "user_local", SEASON_ID)],
    ["Tutorial", (s) => setzeTutorialStand(s, "user_local", { aktion: "tour_gesehen", tourId: "x" })],
    ["Startkarten", (s) => setzeKartenMerker(s, "A-A", { seasonId: SEASON_ID, woche: 1, vergeben: {} })],
    ["Ansage schließen", (s) => schliesseAnsage(s, "A-A", "matchday-2")],
  ];

  it.each(klicks)("%s", (_name, klick) => {
    expect(listen(klick(structuredClone(stand)))).toEqual(vorher);
  });

  it("Gegenprobe: ein geänderter Marktwert fällt auf", () => {
    const anders = structuredClone(stand);
    anders.players[1] = { ...anders.players[1]!, marketValue: 99, displayMarketValue: 99 };
    expect(listen(anders)).not.toEqual(vorher);
  });
});

describe("nachladeVersion", () => {
  it("bleibt über mehrere eigene Klicks bei der zuletzt geladenen Version", () => {
    vergissNachladeVersionen();
    merkeListenUnveraendert("s", 7, 8);
    merkeListenUnveraendert("s", 8, 9);
    expect(nachladeVersion("s", 9)).toBe(7);
    expect(nachladeVersion("anderer", 9)).toBe(9);
  });

  it("lädt neu, sobald jemand anderes dazwischen geschrieben hat", () => {
    vergissNachladeVersionen();
    merkeListenUnveraendert("s", 7, 9);
    expect(nachladeVersion("s", 9)).toBe(9);
    merkeListenUnveraendert("s", undefined, 1);
    merkeListenUnveraendert("s", 7, 7);
    expect(nachladeVersion("s", 7)).toBe(7);
    // Fremde Änderung nach eigenem Klick: ihre Version ist nie zugeordnet.
    merkeListenUnveraendert("s", 9, 10);
    expect(nachladeVersion("s", 11)).toBe(11);
  });
});

describe("Aufstellung speichern: Wertungen und Spielerverzeichnis bleiben stehen", () => {
  const stand = createGameState();
  stand.seasonState.formCards = [
    { id: "karte-plus", seasonId: SEASON_ID, teamId: "A-A", playerId: "p1", value: 8 },
    { id: "karte-minus", seasonId: SEASON_ID, teamId: "A-A", playerId: "p1", value: -8 },
  ] as never;
  const mitAufstellung = structuredClone(stand);
  mitAufstellung.seasonState.lineupDrafts = [
    {
      seasonId: SEASON_ID,
      matchdayId: "matchday-2",
      teamId: "A-A",
      status: "submitted",
      entries: [{ disciplineId: "d1", disciplineSide: "d1", slotIndex: 0, activePlayerId: "roster-p1", playerId: "p1" }],
      modifiers: { d1: { formCardId: "karte-plus" }, d2: { formCardId: "karte-minus" } },
    },
  ] as never;

  it("die beiden Listen lesen die Aufstellung nicht", () => {
    const vorher = listen(structuredClone(stand));
    const nachher = listen(structuredClone(mitAufstellung));
    expect(nachher.wertungen).toEqual(vorher.wertungen);
    expect(nachher.verzeichnis).toEqual(vorher.verzeichnis);
  });

  it("die Kennung bleibt nur für diesen Bereich stehen, auch über folgende Merk-Klicks", () => {
    vergissNachladeVersionen();
    // Ein Speichern zählt intern mehrere Schritte (im echten Spielstand 717 auf 720).
    merkeLeistungslistenUnveraendert("s", 7, { versionVorher: 7, neu: 10 }, 0);
    expect(leistungsStand("s", 10, 1)).toEqual({ version: 7, entwuerfe: 0 });
    // Saisonstand und Team-Übersicht laden neu.
    expect(nachladeVersion("s", 10)).toBe(10);
    merkeListenUnveraendert("s", 10, 11);
    expect(leistungsStand("s", 11, 1)).toEqual({ version: 7, entwuerfe: 0 });
    expect(nachladeVersion("s", 11)).toBe(10);
  });

  it("zwei Menschen im Raum: hat der andere dazwischen geschrieben, lädt alles neu", () => {
    vergissNachladeVersionen();
    // Ich stehe auf 7, die Mitspielerin schreibt (8), dann speichere ich.
    merkeLeistungslistenUnveraendert("s", 7, { versionVorher: 8, neu: 11 }, 0);
    expect(leistungsStand("s", 11, 1)).toEqual({ version: 11, entwuerfe: 1 });
    // Schalter aus (keine Version vor dem Schreiben gemeldet).
    merkeLeistungslistenUnveraendert("s", 11, { versionVorher: null, neu: 14 }, 1);
    expect(leistungsStand("s", 14, 1)).toEqual({ version: 14, entwuerfe: 1 });
    // Ihre Änderung nach meinem Speichern hat eine eigene, nie zugeordnete Version.
    merkeLeistungslistenUnveraendert("s", 14, { versionVorher: 14, neu: 17 }, 1);
    expect(leistungsStand("s", 18, 1)).toEqual({ version: 18, entwuerfe: 1 });
  });
});
