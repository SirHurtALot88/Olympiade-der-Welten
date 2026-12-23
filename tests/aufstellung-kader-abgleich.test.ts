import { describe, expect, it } from "vitest";

import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { formatLineupOperationalGapDetail, getMatchdayArenaReadiness } from "@/lib/foundation/matchday-arena-readiness";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { entferneAbgaengeAusAufstellungen, findeKaderFremdeEintraege } from "@/lib/lineups/aufstellung-kader-abgleich";
import { loadLocalLegacyLineupContext } from "@/lib/lineups/legacy-lineup-local-service";
import type { GameState, TeamControlSettings } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

/**
 * WER DEN KADER VERLAESST, STEHT IN KEINER OFFENEN AUFSTELLUNG MEHR (23.12., Haenger am Spieltag 11): die KI verkaufte zur
 * Saisonmitte Spieler, die schon aufgestellt waren. KI-Teams ohne `aiLineupApplyEnabled` (in jedem echten Spielstand alle)
 * wurden nie neu aufgestellt, der Spieltag blieb auf `missing_scores`.
 */

function createInMemoryPersistence(gameState: GameState): PersistenceService {
  let save: PersistedSaveGame = {
    saveId: "precheck-test-save",
    name: "Precheck Test Save",
    status: "active",
    createdAt: "2026-06-06T00:00:00.000Z",
    updatedAt: "2026-06-06T00:00:00.000Z",
    gameState: structuredClone(gameState),
  };

  return {
    bootstrapSingleplayerSave() {
      return { save, createdFromSeed: false };
    },
    getActiveSave() {
      return save;
    },
    getSaveById(saveId) {
      return save.saveId === saveId ? save : null;
    },
    saveSingleplayerState(saveId, nextGameState) {
      if (save.saveId !== saveId) {
        throw new Error(`Unknown save ${saveId}`);
      }
      save = {
        ...save,
        updatedAt: "2026-06-06T00:00:01.000Z",
        gameState: structuredClone(nextGameState),
      };
      return save;
    },
    createSave() {
      throw new Error("Not implemented in test persistence.");
    },
    createFreshSeasonOneSave() {
      throw new Error("Not implemented in test persistence.");
    },
    cloneSave() {
      throw new Error("Not implemented in test persistence.");
    },
    activateSave(saveId) {
      return save.saveId === saveId ? save : null;
    },
    getSaveVersionMetadata() {
      throw new Error("Not implemented in test persistence.");
    },
    createScenarioSnapshot() {
      throw new Error("Not implemented in test persistence.");
    },
    deleteSave() {
      throw new Error("Not implemented in test persistence.");
    },
    deleteSaves() {
      throw new Error("Not implemented in test persistence.");
    },
    listSaves() {
      return [
        { saveId: save.saveId, name: save.name, status: save.status, createdAt: save.createdAt, updatedAt: save.updatedAt },
      ];
    },
  };
}

// Wie `tests/ai-batch-partial-lineup.test.ts`: genug Kaderspieler, damit jedes Team beide
// Disziplinseiten des Spieltags vollstaendig besetzen KANN.
function topUpRostersForLineupMinimum(gameState: GameState, saveId: string) {
  const persistence = createInMemoryPersistence(gameState);
  const contextResult = loadLocalLegacyLineupContext(
    { saveId, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId, teamId: gameState.teams[0]!.teamId },
    persistence,
  );
  if (!contextResult.ok) {
    throw new Error(contextResult.errors.join(" | "));
  }

  const requiredUniquePlayers =
    (contextResult.context.matchdayContract?.discipline1?.requiredPlayers ?? 0) +
    (contextResult.context.matchdayContract?.discipline2?.requiredPlayers ?? 0);
  const usedPlayerIds = new Set(gameState.rosters.map((entry) => entry.playerId));
  const freePlayers = gameState.players.filter((player) => !usedPlayerIds.has(player.id));
  let poolIndex = 0;
  let rosterCounter = gameState.rosters.length;

  for (const team of gameState.teams) {
    const teamRoster = gameState.rosters.filter((entry) => entry.teamId === team.teamId);
    // Zwei Reserve-Spieler extra je Team: der Staleness-Fall unten "verkauft" gezielt einen
    // aufgestellten Spieler und braucht danach immer noch genug Kader fuer eine Neugenerierung.
    const shortfall = Math.max(0, requiredUniquePlayers + 2 - teamRoster.length);
    for (let index = 0; index < shortfall; index += 1) {
      const player = freePlayers[poolIndex];
      if (!player) {
        throw new Error("Not enough free players to top up lineup test rosters.");
      }
      poolIndex += 1;
      gameState.rosters.push({
        id: `precheck-roster-${rosterCounter}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: Math.round(player.salaryDemand),
        upkeep: Math.round(player.salaryDemand),
        purchasePrice: Math.round(player.marketValue),
        currentValue: Math.round(player.marketValue),
        joinedSeasonId: gameState.season.id,
      });
      rosterCounter += 1;
    }
  }

  return requiredUniquePlayers;
}

function setTeamControlSettings(gameState: GameState, teamId: string, overrides: Partial<TeamControlSettings>) {
  const existing = gameState.seasonState.teamControlSettings?.[teamId];
  if (!existing) {
    throw new Error(`Team ${teamId} has no default control settings in the fixture.`);
  }
  gameState.seasonState.teamControlSettings = {
    ...gameState.seasonState.teamControlSettings,
    [teamId]: { ...existing, ...overrides },
  };
}

function buildMixedFixture() {
  const saveId = "precheck-test-save";
  const gameState = createFreshSeasonOneGameState();
  topUpRostersForLineupMinimum(gameState, saveId);

  const [teamComplete, teamIncomplete, teamManual, teamPassive, teamBlocked, teamDisabled, teamStale] =
    gameState.teams.map((team) => team.teamId);

  // Schritt 1: fuer ALLE Teams eine echte, vollstaendige Aufstellung erzeugen (forceAiTeams
  // umgeht dafuer kurz die Freigabe-Pruefung) -- so stehen die Drafts in derselben Form da, die
  // ein Spieltag mit bereits abgegebenen Aufstellungen zeigen wuerde.
  const seedPersistence = createInMemoryPersistence(gameState);
  const seedResult = applyAiLegacyLineupBatchLocally(
    {
      saveId,
      seasonId: gameState.season.id,
      matchdayId: gameState.matchdayState.matchdayId,
      overwriteExisting: false,
      forceAiTeams: true,
      dryRun: false,
    },
    seedPersistence,
  );
  if (seedResult.summary.savedTeams < gameState.teams.length) {
    throw new Error(
      `Fixture-Vorbereitung unvollstaendig: nur ${seedResult.summary.savedTeams}/${gameState.teams.length} Teams erhielten eine Aufstellung.`,
    );
  }
  const seeded = structuredClone(seedPersistence.getSaveById(saveId)!.gameState);

  // Schritt 2: die einzelnen Sonderfaelle einrichten.
  setTeamControlSettings(seeded, teamManual!, { controlMode: "manual" });
  setTeamControlSettings(seeded, teamPassive!, { controlMode: "passive" });
  setTeamControlSettings(seeded, teamDisabled!, { controlMode: "ai", aiLineupApplyEnabled: false, aiLineupAutoApplyEnabled: false });
  setTeamControlSettings(seeded, teamComplete!, { controlMode: "ai", aiLineupApplyEnabled: true });
  setTeamControlSettings(seeded, teamIncomplete!, { controlMode: "ai", aiLineupApplyEnabled: true });
  setTeamControlSettings(seeded, teamStale!, { controlMode: "ai", aiLineupApplyEnabled: true });

  // teamIncomplete: Aufstellung komplett entfernen -- die Vorpruefung muss hier durchfallen und
  // den vollen Kontext fuer eine echte Neugenerierung laden.
  seeded.seasonState.lineupDrafts = (seeded.seasonState.lineupDrafts ?? []).filter(
    (draft) => !(draft.teamId === teamIncomplete && draft.matchdayId === gameState.matchdayState.matchdayId),
  );

  // teamBlocked: Team-Identity aus dem Save entfernen -- der volle Kontextaufbau liefert dafuer
  // `ok: false`. Die Vorpruefung muss das erkennen (`hasTeamAndIdentity`) und auf den vollen,
  // fehlertragenden Pfad zurueckfallen, statt selbst faelschlich "vollstaendig" zu meldden.
  seeded.teamIdentities = seeded.teamIdentities.filter((identity) => identity.teamId !== teamBlocked);

  // teamStale UND teamDisabled: je einen aufgestellten Spieler aus dem Kader "verkaufen" -- die
  // vorhandene Aufstellung ist damit formal vollstaendig, aber veraltet (genau der Fall aus
  // Meldung 32k3rk, s. `lib/ai/ai-lineup-freshness.ts`). `teamDisabled` braucht das zusaetzlich zu
  // seiner fehlenden Freigabe: `shouldSkipExistingAiDraft` (existing-Kurzschluss) steht VOR der
  // Freigabepruefung und greift bei einer frischen Aufstellung unabhaengig von `aiEligible` --
  // erst eine veraltete Aufstellung faellt durch bis zur Freigabepruefung und wird `skipped_disabled`.
  const sellOneDraftedPlayer = (teamId: string) => {
    const draft = (seeded.seasonState.lineupDrafts ?? []).find(
      (entry) => entry.teamId === teamId && entry.matchdayId === gameState.matchdayState.matchdayId,
    );
    if (!draft || draft.entries.length === 0) {
      throw new Error(`Fixture-Vorbereitung: ${teamId} hat keinen verwertbaren Draft.`);
    }
    const soldPlayerId = draft.entries[0]!.playerId;
    seeded.rosters = seeded.rosters.filter((entry) => !(entry.teamId === teamId && entry.playerId === soldPlayerId));
  };
  sellOneDraftedPlayer(teamStale!);
  // `teamDisabled` wird seit 23.12. ueber Erschoepfung veraltet, nicht ueber einen Verkauf: ein kaderfremder Spieler wird jetzt
  // immer ersetzt (`aufstellung-kader-abgleich.ts`, eigener Test `aufstellung-kader-abgleich.test.ts`).
  const muedeId = (seeded.seasonState.lineupDrafts ?? []).find(
    (entry) => entry.teamId === teamDisabled && entry.matchdayId === gameState.matchdayState.matchdayId,
  )!.entries[0]!.playerId;
  seeded.players = seeded.players.map((player) => (player.id === muedeId ? { ...player, fatigue: 100 } : player));

  return {
    gameState: seeded,
    saveId,
    teamIds: { teamComplete: teamComplete!, teamIncomplete: teamIncomplete!, teamManual: teamManual!, teamPassive: teamPassive!, teamBlocked: teamBlocked!, teamDisabled: teamDisabled!, teamStale: teamStale! },
  };
}

const SAVE = "precheck-test-save";

function scope(gameState: GameState) {
  return { saveId: SAVE, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId };
}

function entwurf(gameState: GameState, teamId: string) {
  return (gameState.seasonState.lineupDrafts ?? []).find(
    (draft) => draft.teamId === teamId && draft.matchdayId === gameState.matchdayState.matchdayId,
  )!;
}

/** Ein aufgestellter Spieler verlaesst den Kader, ohne dass die Aufstellung davon erfaehrt. */
function verkaufe(gameState: GameState, teamId: string) {
  const playerId = entwurf(gameState, teamId).entries[0]!.playerId;
  const nachher = { ...gameState, rosters: gameState.rosters.filter((r) => !(r.teamId === teamId && r.playerId === playerId)) };
  return { playerId, nachher };
}

describe("Aufstellungen folgen dem Kader", () => {
  const fixture = buildMixedFixture();
  const { teamDisabled: kiTeam, teamManual: mensch } = fixture.teamIds;

  it("haengender Stand: der KI-Batch stellt ein KI-Team ohne Freigabe trotzdem neu auf", () => {
    const { nachher, playerId } = verkaufe(fixture.gameState, kiTeam);
    const persistence = createInMemoryPersistence(nachher);
    const result = applyAiLegacyLineupBatchLocally({ ...scope(nachher), overwriteExisting: false, dryRun: false }, persistence);

    const danach = persistence.getSaveById(SAVE)!.gameState;
    expect(result.results.find((entry) => entry.teamId === kiTeam)?.result).toBe("saved");
    expect(entwurf(danach, kiTeam).entries.map((entry) => entry.playerId)).not.toContain(playerId);
    expect(findeKaderFremdeEintraege(danach).filter((entry) => entry.teamId === kiTeam)).toEqual([]);
    // Der frei gewordene Platz ist nachbesetzt: das KI-Team tritt nicht mit Luecke an.
    expect(entwurf(danach, kiTeam).entries).toHaveLength(entwurf(fixture.gameState, kiTeam).entries.length);
    expect(getMatchdayArenaReadiness(danach, kiTeam).openLineupSlots).toBe(0);
  });

  it("Mensch: der Abgang faellt aus der Aufstellung, die uebrigen bleiben, der Grund ist vermerkt", () => {
    const vorher = fixture.gameState;
    const { nachher, playerId } = verkaufe(vorher, mensch);
    const danach = entferneAbgaengeAusAufstellungen(vorher, nachher);

    expect(entwurf(danach, mensch).entries).toHaveLength(entwurf(vorher, mensch).entries.filter((e) => e.playerId !== playerId).length);
    expect(entwurf(danach, mensch).abgaenge).toEqual([playerId]);

    // Auch ueber den KI-Batch bleibt der Platz leer, der Mensch besetzt selbst; die Arena meldet ihn als offen.
    const persistence = createInMemoryPersistence(nachher);
    applyAiLegacyLineupBatchLocally({ ...scope(nachher), overwriteExisting: false, dryRun: false }, persistence);
    const gespeichert = persistence.getSaveById(SAVE)!.gameState;
    expect(entwurf(gespeichert, mensch).entries).toHaveLength(entwurf(vorher, mensch).entries.length - 1);
    const bereit = getMatchdayArenaReadiness(gespeichert, mensch);
    expect(bereit.openLineupSlots).toBe(1);
    expect(formatLineupOperationalGapDetail(bereit)).toContain(vorher.players.find((player) => player.id === playerId)!.name);
  });

  it("gebuchte Aufstellungen und Staende ohne Abgang bleiben unveraendert", () => {
    const vorher = fixture.gameState;
    expect(entferneAbgaengeAusAufstellungen(vorher, { ...vorher, rosters: [...vorher.rosters] }).seasonState).toBe(vorher.seasonState);
    const gebucht = {
      ...vorher,
      seasonState: {
        ...vorher.seasonState,
        lineupDrafts: vorher.seasonState.lineupDrafts!.map((draft) => ({ ...draft, status: "resolved" as const })),
      },
    };
    const { nachher } = verkaufe(gebucht, kiTeam);
    expect(entferneAbgaengeAusAufstellungen(gebucht, nachher)).toBe(nachher);
  });
});
