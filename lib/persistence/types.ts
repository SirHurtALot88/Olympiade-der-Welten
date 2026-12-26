import type { Player } from "@/lib/data/olyDataTypes";
import type { GameState, OlySeedData, SaveGameState, ScenarioMeta } from "@/lib/data/olyDataTypes";

export type SaveStatus = "active" | "archived" | "template";

export type SaveSummary = {
  saveId: string;
  name: string;
  status: SaveStatus;
  createdAt: string;
  updatedAt: string;
  /**
   * Owner-ID dessen, der den Spielstand ANGELEGT hat — nicht dessen, der zuletzt
   * gespeichert hat (das steht in `updatedAt`). `null` fuer Spielstaende aus der Zeit
   * vor dieser Spalte und fuer alles, was ohne Login entstanden ist.
   */
  createdBy?: string | null;
  scenarioMeta?: ScenarioMeta;
  // Paket 2: an `ScenarioMeta["saveMode"]` gehaengt statt einer eigenen Kopie der Werte-Liste --
  // spart HIER wenigstens die dritte Kopie derselben Groesse (Fund/Begruendung an ScenarioMeta.saveMode,
  // lib/data/olyDataTypes.ts).
  saveMode?: NonNullable<ScenarioMeta["saveMode"]>;
};

export type PersistedSaveGame = SaveGameState & {
  name: string;
  status: SaveStatus;
};

export type SaveVersionMetadata = {
  saveId: string;
  updatedAt: string;
  seasonId: string;
  matchdayId: string;
  contentSignature?: string;
  matchdayResults: unknown[];
  standingsApplyLogs: unknown[];
  seasonSnapshots: unknown[];
  disciplineResults: unknown[];
  saveVersion?: number;
  lineupDraftCount: number;
  transferHistoryCount: number;
};

export type PersistenceBootstrapResult = {
  save: PersistedSaveGame;
  createdFromSeed: boolean;
};

export type SaveRepository = {
  /**
   * Resolves the active save. When `ownerId` is supplied and that owner has a per-owner
   * `active_saves` pointer to a still-existing save, that save is returned; otherwise it falls
   * back to the global (status='active', most recent) behavior. Omitting `ownerId` (auth off /
   * solo) is byte-for-byte the original single-global-active-save behavior.
   */
  getActiveSave(ownerId?: string | null): PersistedSaveGame | null;
  getSaveById(saveId: string): PersistedSaveGame | null;
  getSaveVersionMetadata(saveId: string): SaveVersionMetadata | null;
  listSaves(): SaveSummary[];
  /** Wie viele Teams je Spielstand unter Menschen stehen (`teams.humanControlled`), ohne die Spielstaende zu laden. Fuer die Startseite. */
  countHumanTeamsBySave(): Record<string, number>;
  /**
   * Activates a save. With `ownerId` it upserts ONLY that owner's `active_saves` pointer (and
   * marks the save active for compatibility) without archiving any other owner's active save.
   * Without `ownerId` it keeps the global behavior: blanket-archive every other active save,
   * then mark this one active.
   */
  setActiveSave(saveId: string, ownerId?: string | null): PersistedSaveGame | null;
  createSaveFromSeed(input: {
    saveId: string;
    name: string;
    status: SaveStatus;
    seedData: OlySeedData;
    /** Owner-ID des Anlegenden — wird als Urheberschaft festgeschrieben (SaveSummary.createdBy). */
    ownerId?: string | null;
  }): PersistedSaveGame;
  cloneSave(input: {
    sourceSaveId: string;
    saveId: string;
    name: string;
    status: SaveStatus;
    /**
     * See SaveRepository.setActiveSave — threaded to the internal activate-on-clone so cloning
     * never blanket-archives another owner's active save. Doubles as the Urheberschaft of the
     * CLONE (SaveSummary.createdBy): wer klont, legt einen neuen Spielstand an.
     */
    ownerId?: string | null;
  }): PersistedSaveGame;
  createScenarioSnapshot(input: {
    sourceSaveId: string;
    saveId: string;
    name: string;
    status: SaveStatus;
    scenarioMeta: ScenarioMeta;
    /** See SaveRepository.setActiveSave — threaded to the internal activate-on-snapshot so snapshotting never blanket-archives another owner's active save. */
    ownerId?: string | null;
  }): PersistedSaveGame;
  saveGameState(input: {
    saveId: string;
    name?: string;
    status?: SaveStatus;
    gameState: GameState;
    /** Spielstand-Schutz: Version, die der Aufrufer als gespeichert gelesen hat (`spielstand-schutz.ts`). */
    erwarteteVersion?: number;
  }): PersistedSaveGame;
  /** Deletes a single save (and all child rows). Returns false if the save is the active save or doesn't exist. */
  deleteSave(saveId: string): boolean;
  /**
   * Deletes multiple saves in one transaction. The active save is always skipped (never
   * deleted). Returns the saveIds that were actually deleted (a subset of the input).
   */
  deleteSaves(saveIds: string[]): string[];
};

export type PersistenceService = {
  bootstrapSingleplayerSave(): PersistenceBootstrapResult;
  /** See SaveRepository.getActiveSave — resolves the per-owner active save (or global fallback). */
  getActiveSave(ownerId?: string | null): PersistedSaveGame | null;
  getSaveById(saveId: string): PersistedSaveGame | null;
  getSaveVersionMetadata(saveId: string): SaveVersionMetadata | null;
  saveSingleplayerState(
    saveId: string,
    gameState: GameState,
    input?: {
      status?: SaveStatus;
      /**
       * "Dieser Schreibvorgang stellt ABSICHTLICH einen aelteren Stand wieder her."
       *
       * Nur fuer `runWithSaveRecovery` (lib/persistence/atomic-save-write.ts): dessen ganzer Zweck
       * ist es, nach einem gescheiterten Ablauf den Stand von VOR dem Ablauf zurueckzuschreiben.
       * Der Riegel gegen gleichzeitiges Schreiben (Befund F3, `koop-schreibkonflikt.ts`) sieht
       * genau das als Konflikt — er wuerde die Wiederherstellung abweisen und aus einer behebbaren
       * Stoerung eine unbehebbare machen.
       *
       * Ausdruecklich benannt statt heimlich am Riegel vorbei: wer diese Flagge setzt, sagt damit,
       * dass der Rueckschritt gewollt ist. Es gibt genau einen Aufrufer.
       */
      restoresPreviousState?: boolean;
    },
  ): PersistedSaveGame;
  /**
   * `ownerId` (session user, auth-on only): threaded to the internal activate so creating a save
   * moves ONLY that owner's active-save pointer, never another owner's.
   *
   * `manualTeamIds`: welche Teams der Spieler SELBST steuert. Ohne Angabe uebernimmt der neue
   * Spielstand das Team des gerade geladenen Standes — siehe `createSave` in
   * `persistence-service.ts`, dort steht auch warum ein Spielstand ohne eigenes Team keiner ist.
   */
  createSave(name: string, ownerId?: string | null, manualTeamIds?: string[] | null): PersistedSaveGame;
  createFreshSeasonOneSave(input?: {
    /** Spieler-Werkstatt: geänderte Spieler schon beim ersten Schreiben, sonst hielte die Grundwerte-Wache die alten fest. */
    spielerAnpassen?: (players: Player[]) => Player[];
    saveId?: string;
    name?: string;
    status?: SaveStatus;
    activate?: boolean;
    /** See createSave — threaded to the internal activate-on-create. */
    ownerId?: string | null;
  }): PersistedSaveGame;
  /** See createSave — threaded to the internal activate-on-clone. */
  cloneSave(sourceSaveId: string, name: string, ownerId?: string | null, options?: { activate?: boolean }): PersistedSaveGame;
  createScenarioSnapshot(input: {
    sourceSaveId: string;
    name: string;
    status?: SaveStatus;
    scenarioMeta: ScenarioMeta;
    /** See createSave — threaded to the internal activate-on-snapshot. */
    ownerId?: string | null;
  }): PersistedSaveGame;
  /** See SaveRepository.setActiveSave — activates per-owner (no blanket archive) or globally. */
  activateSave(saveId: string, ownerId?: string | null): PersistedSaveGame | null;
  listSaves(): SaveSummary[];
  /** Siehe `SaveRepository.countHumanTeamsBySave`. Optional, damit Test-Doubles nichts nachruesten muessen. */
  countHumanTeamsBySave?(): Record<string, number>;
  /** Deletes a single save (and all child rows). Returns false if the save is the active save or doesn't exist. */
  deleteSave(saveId: string): boolean;
  /**
   * Deletes multiple saves in one transaction. The active save is always skipped (never
   * deleted). Returns the saveIds that were actually deleted (a subset of the input).
   */
  deleteSaves(saveIds: string[]): string[];
};
