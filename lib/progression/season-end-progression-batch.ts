import { wendeKlassenAusgleichAn } from "@/lib/training/klassen-saisonwechsel";
import {
  applySeasonEndProgressionMutations,
  buildEconomyPreviewContext,
  buildPreComputedSeasonXpMap,
  finalizeSeasonEndProgressionLeagueEconomy,
  previewSeasonEndXpSpend,
  type SeasonEndProgressionTeamApply,
} from "@/lib/progression/season-end-xp-apply-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { aktualisiereLohnKlassen } from "@/lib/contracts/lohn-klassen-spielstand";
import { aktualisiereLeistungsGehalt } from "@/lib/contracts/leistungs-gehalt-spielstand";
import { entwickleNichtGefuehrteSpieler, schattenSaisonende, schattenSaisonwechselAktiv } from "@/lib/schatten/schatten-spielstand";

/**
 * Der Schatten-Teil des Saisonendes allein (Entwicklung der Spieler ohne Kader, Neu-Rangen der Liga, Lohnklassen, Jahresabschluss der Auslandsklubs), wie ihn
 * `runSeasonEndProgressionBatch` rechnet. Fuer den Admin-Saisonsimulator (`lib/admin/season-simulation-runner.ts`): dort entwickelt die Phase „xp_development"
 * unsere Teams selbst, der Batch am Ende findet dann keine Team-Arbeit mehr (`teamApplies` leer) und ueberspringt den ganzen Schatten-Teil. Ohne Schatten-Stempel/Schalter
 * unveraendert zurueck.
 */
export function wendeSchattenSaisonendeAn(gameState: GameState): GameState {
  if (!schattenSaisonwechselAktiv(gameState)) return gameState;
  const entwicklung = entwickleNichtGefuehrteSpieler(gameState);
  const nachEntwicklung = finalizeSeasonEndProgressionLeagueEconomy({
    gameState: entwicklung.gameState,
    seasonId: gameState.season.id,
    progressedPlayerIds: entwicklung.ids,
    disciplineBaselinesBefore: entwicklung.vorher,
  });
  return schattenSaisonende(aktualisiereLeistungsGehalt(aktualisiereLohnKlassen(nachEntwicklung)));
}

export type SeasonEndProgressionBatchResult = {
  save: PersistedSaveGame;
  teamsProcessed: number;
  teamsApplied: number;
  humanOrganicTeams: number;
  /** @deprecated Always 0 — manual AI XP spend removed. Kept for log compatibility. */
  aiPlannedTeams: number;
  /** @deprecated Renamed path: organic apply for AI teams. Kept for log compatibility. */
  aiOrganicFallbackTeams: number;
  playerEventsCreated: number;
  warnings: string[];
  blockingReasons: string[];
};

function createProgressionCapturePersistence(input: {
  save: PersistedSaveGame;
  delegate: PersistenceService;
  skipDelegateWrites?: boolean;
}): { persistence: PersistenceService; getSave: () => PersistedSaveGame } {
  let currentSave = structuredClone(input.save);
  const cloneOnRead = !input.skipDelegateWrites;
  const readSave = () => (cloneOnRead ? structuredClone(currentSave) : currentSave);
  const persistence: PersistenceService = {
    ...input.delegate,
    bootstrapSingleplayerSave() {
      return { save: readSave(), createdFromSeed: false };
    },
    getActiveSave() {
      return readSave();
    },
    getSaveById(saveId) {
      return saveId === currentSave.saveId ? readSave() : input.delegate.getSaveById(saveId);
    },
    saveSingleplayerState(saveId, nextGameState) {
      if (input.skipDelegateWrites) {
        if (saveId === currentSave.saveId) {
          currentSave = {
            ...currentSave,
            updatedAt: new Date().toISOString(),
            gameState: nextGameState,
          };
        }
        return currentSave;
      }
      const saved = input.delegate.saveSingleplayerState(saveId, nextGameState);
      if (saveId === currentSave.saveId) {
        currentSave = {
          ...currentSave,
          updatedAt: saved.updatedAt ?? new Date().toISOString(),
          gameState: structuredClone(nextGameState),
        };
      }
      return readSave();
    },
  };
  return {
    persistence,
    getSave: readSave,
  };
}

export type SeasonEndProgressionBatchPreview = {
  /** Per-team organic dry-run previews (the exact objects the apply consumes) — no mutations/persistence. */
  teamApplies: SeasonEndProgressionTeamApply[];
  teamsProcessed: number;
  teamsApplied: number;
  humanOrganicTeams: number;
  aiOrganicFallbackTeams: number;
  warnings: string[];
  blockingReasons: string[];
};

/**
 * Audit #5: single-source DRY-RUN of the season-end organic progression for ALL rostered teams. This is
 * exactly the per-team `previewSeasonEndXpSpend` pass that `runSeasonEndProgressionBatch` runs before it
 * applies mutations — extracted so BOTH the apply path AND the pre-season workflow preview consume the same
 * computation (⇒ "Vorschau == Apply" by construction, replacing the legacy hardcoded `power +1` preview).
 * Pure: builds the shared economy context + O(n²)-guarded pre-computed XP map ONCE and performs no writes.
 */
export function previewSeasonEndProgressionBatch(save: PersistedSaveGame): SeasonEndProgressionBatchPreview {
  // L2 (19.11.): Der Dry-Run ist reine Funktion des Spielstands; eine Saisonwechsel-Anfrage rief ihn
  // mehrfach fuer dasselbe `gameState`-Objekt auf (Vorschau + Apply, je ~60 s). Memo je Objekt-Identitaet
  // plus saveId und updatedAt (Schutz gegen ein spaeter in place geaendertes, neu gespeichertes Objekt):
  // wird der Stand geaendert (neues Objekt), rechnet er neu -- Ergebnis bleibt bit-gleich. Listen werden
  // kopiert, weil Aufrufer `warnings`/`blockingReasons` weiterbefuellen.
  const memo = progressionPreviewMemo.get(save.gameState);
  if (memo && memo.saveId === save.saveId && memo.updatedAt === save.updatedAt) {
    return {
      ...memo.result,
      teamApplies: [...memo.result.teamApplies],
      warnings: [...memo.result.warnings],
      blockingReasons: [...memo.result.blockingReasons],
    };
  }
  const result = rechnePreviewSeasonEndProgressionBatch(save);
  progressionPreviewMemo.set(save.gameState, { saveId: save.saveId, updatedAt: save.updatedAt, result });
  return {
    ...result,
    teamApplies: [...result.teamApplies],
    warnings: [...result.warnings],
    blockingReasons: [...result.blockingReasons],
  };
}

const progressionPreviewMemo = new WeakMap<
  PersistedSaveGame["gameState"],
  { saveId: string; updatedAt: string; result: SeasonEndProgressionBatchPreview }
>();

function rechnePreviewSeasonEndProgressionBatch(save: PersistedSaveGame): SeasonEndProgressionBatchPreview {
  const materializationSave: PersistedSaveGame = { ...save, status: "active" };
  const gameState = materializationSave.gameState;
  const completedSeasonId = gameState.season.id;
  const teamControlSettings = gameState.seasonState.teamControlSettings ?? {};
  const warnings: string[] = [];
  const blockingReasons: string[] = [];
  let teamsProcessed = 0;
  let teamsApplied = 0;
  let humanOrganicTeams = 0;
  let aiOrganicFallbackTeams = 0;

  // Perf: shared context + precompute map built EXACTLY once (buildPreComputedSeasonXpMap is the
  // O(n²)-avoidance from the apply service). Both are reused across every team below.
  const sharedEconomyContext = buildEconomyPreviewContext(gameState);
  const sharedPreComputedSeasonXp = buildPreComputedSeasonXpMap(materializationSave);
  const teamApplies: SeasonEndProgressionTeamApply[] = [];

  console.error(`[season-end-xp] ${completedSeasonId}: preview ${gameState.teams.length} teams…`);

  for (const team of gameState.teams) {
    const rosterCount = gameState.rosters.filter((entry) => entry.teamId === team.teamId).length;
    if (rosterCount === 0) continue;
    teamsProcessed += 1;
    if (teamsProcessed === 1 || teamsProcessed % 8 === 0 || teamsProcessed === gameState.teams.length) {
      console.error(`[season-end-xp] ${completedSeasonId}: preview team ${teamsProcessed}/${gameState.teams.length} (${team.shortCode})`);
    }
    const controlMode = teamControlSettings[team.teamId]?.controlMode ?? (team.humanControlled === false ? "ai" : "manual");

    const preview = previewSeasonEndXpSpend(
      materializationSave,
      team.teamId,
      sharedEconomyContext,
      { skipAfterEconomyAudit: true, fastDisciplineLeague: true },
      sharedPreComputedSeasonXp,
    );
    if (!preview.confirmToken || !preview.ok) {
      const softReasons = preview.blockingReasons.filter((reason) => reason !== "season_xp_no_unmaterialized_xp");
      warnings.push(...preview.warnings.map((warning) => `${team.shortCode}:${warning}`));
      warnings.push(...softReasons.map((reason) => `${team.shortCode}:${reason}`));
      continue;
    }

    teamApplies.push({ teamId: team.teamId, preview });
    teamsApplied += 1;
    if (controlMode === "ai") aiOrganicFallbackTeams += 1;
    else humanOrganicTeams += 1;
  }

  return { teamApplies, teamsProcessed, teamsApplied, humanOrganicTeams, aiOrganicFallbackTeams, warnings, blockingReasons };
}

export function runSeasonEndProgressionBatch(input: {
  save: PersistedSaveGame;
  persistence: PersistenceService;
  /** When true (default), writes the batched final state once to the delegate persistence. */
  persistFinalState?: boolean;
}): SeasonEndProgressionBatchResult {
  const materializationSave: PersistedSaveGame = {
    ...input.save,
    status: "active",
  };
  const capture = createProgressionCapturePersistence({
    save: materializationSave,
    delegate: input.persistence,
    skipDelegateWrites: true,
  });
  const completedSeasonId = input.save.gameState.season.id;

  // Identical dry-run as the pre-season workflow preview (Vorschau == Apply): read the capture's save so
  // the teamApplies are computed against the very gameState the mutations are then applied to.
  const {
    teamApplies,
    teamsProcessed,
    teamsApplied,
    humanOrganicTeams,
    aiOrganicFallbackTeams,
    warnings,
    blockingReasons,
  } = previewSeasonEndProgressionBatch(materializationSave);

  const beforeBatchSave = capture.getSave();
  let batchedGameState = beforeBatchSave.gameState;

  if (teamApplies.length > 0) {
    console.error(
      `[season-end-xp] ${completedSeasonId}: apply progression mutations once (${teamApplies.length} teams)…`,
    );
    const mutations = applySeasonEndProgressionMutations({
      gameState: beforeBatchSave.gameState,
      teamApplies,
    });
    console.error(
      `[season-end-xp] ${completedSeasonId}: league discipline + market value recalc once (${batchedGameState.players.length} players)…`,
    );
    const leagueRecalcStartedAt = Date.now();
    // SCHATTEN-WELT (T1, 19.12.): Spieler ohne Kader (Ausland und freier Pool) entwickeln sich mit, BEVOR die Marktwerte der ganzen Liga neu gerangt werden.
    let progressionState = mutations.gameState;
    let progressedIds: string[] = mutations.progressedPlayerIds;
    const baselinesBefore = mutations.disciplineBaselinesBefore;
    if (schattenSaisonwechselAktiv(progressionState)) {
      const schattenEntwicklung = entwickleNichtGefuehrteSpieler(progressionState);
      progressionState = schattenEntwicklung.gameState;
      progressedIds = [...progressedIds, ...schattenEntwicklung.ids];
      // Zugaenge mitten in der Saison tauchen in beiden Listen auf: der aeltere Stand (vor der Kader-Buchung) gewinnt.
      for (const [id, vorher] of schattenEntwicklung.vorher) if (!baselinesBefore.has(id)) baselinesBefore.set(id, vorher);
    }
    batchedGameState = finalizeSeasonEndProgressionLeagueEconomy({
      gameState: progressionState,
      seasonId: completedSeasonId,
      progressedPlayerIds: progressedIds,
      disciplineBaselinesBefore: baselinesBefore,
    });
    // LOHNKLASSEN (Schritt 4, Stempel `lohnKlassen`): die vier Niveaus ziehen nach, BEVOR die Auslandswelt ihre neuen Vertraege schliesst (ohne Stempel dieselbe Referenz).
    batchedGameState = aktualisiereLohnKlassen(batchedGameState);
    // LEISTUNGS-GEHALT (Stempel `leistungsGehaltRegel`): Rangliste der Saison festhalten, ebenfalls vor den neuen Auslandsvertraegen.
    batchedGameState = aktualisiereLeistungsGehalt(batchedGameState);
    // Welt anlegen, Jahresabschluss oder (Rueckweg) aufloesen: mit den frischen Marktwerten.
    batchedGameState = schattenSaisonende(batchedGameState);
    // KLASSEN-AUSGLEICH (Stempel `klassenAusgleich`): einmal je Saison ueber alle Spieler der Welt, nach aller Entwicklung.
    batchedGameState = wendeKlassenAusgleichAn(batchedGameState, completedSeasonId);
    console.error(
      `[season-end-xp] ${completedSeasonId}: league recalc done in ${Date.now() - leagueRecalcStartedAt}ms`,
    );
  }

  const playerEventsCreated = (batchedGameState.playerProgressionEvents ?? []).filter(
    (event) => event.seasonId === completedSeasonId,
  ).length;
  if (teamsProcessed > 0 && playerEventsCreated === 0) {
    blockingReasons.push("season_end_progression_no_player_events");
  }

  console.error(`[season-end-xp] ${completedSeasonId}: persist batch state once…`);
  const persistFinalState = input.persistFinalState !== false;
  if (persistFinalState) {
    input.persistence.saveSingleplayerState(beforeBatchSave.saveId, batchedGameState);
    console.error(`[season-end-xp] ${completedSeasonId}: persist done`);
  } else {
    capture.persistence.saveSingleplayerState(beforeBatchSave.saveId, batchedGameState);
  }

  const batchedSave: PersistedSaveGame = {
    ...beforeBatchSave,
    gameState: batchedGameState,
    updatedAt: new Date().toISOString(),
  };

  return {
    save: batchedSave,
    teamsProcessed,
    teamsApplied,
    humanOrganicTeams,
    aiPlannedTeams: 0,
    aiOrganicFallbackTeams,
    playerEventsCreated,
    warnings: [...new Set(warnings)],
    blockingReasons: [...new Set(blockingReasons)],
  };
}
