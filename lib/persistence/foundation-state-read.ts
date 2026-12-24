import type { GameState } from "@/lib/data/olyDataTypes";
import { resolveSaveCreatedByOwnerId } from "@/lib/room/server-authoritative-write-guard";
import {
  foundationBrowserGameState,
  foundationBrowserGameStateJson,
  foundationBrowserStandAntwort,
  type FoundationBrowserStateInput,
} from "@/lib/persistence/foundation-browser-state-cache";
import {
  matchesFoundationSaveMode,
  normalizeFoundationSaveMode,
  resolveFoundationSaveMode,
  type FoundationSaveMode,
} from "@/lib/persistence/foundation-save-mode";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { standDeltaAktiv } from "@/lib/persistence/stand-delta/manifest";
import type { SaveSummary } from "@/lib/persistence/types";

export type FoundationPersistenceReadMeta = {
  source: "sqlite";
  readOnly: false;
  generatedAt: string;
  saveMode: FoundationSaveMode;
};

export type FoundationInitialPersistenceState = {
  save: { saveId: string; name: string; gameState: GameState };
  saves: SaveSummary[];
  _meta: FoundationPersistenceReadMeta;
};

function enrichSaveSummary(save: SaveSummary): SaveSummary {
  return {
    ...save,
    saveMode: resolveFoundationSaveMode(save),
  };
}

type FoundationInitialReadInput = {
  saveId?: string | null;
  saveMode?: string | null;
  /**
   * Owner of the current session (only set when auth is on). When present, the active-save
   * fallback resolves (read-only, never activates) THIS owner's active save instead of the shared
   * global one, so Chris and Franky never see or touch each other's active pointer. Null/undefined
   * -> unchanged global (auth-off/solo) behavior.
   */
  ownerId?: string | null;
};

type FoundationInitialRead = {
  saveId: string;
  name: string;
  saves: SaveSummary[];
  meta: FoundationPersistenceReadMeta;
  /** Schluessel fuer den Zwischenspeicher (`foundation-browser-state-cache.ts`). */
  stateInput: FoundationBrowserStateInput;
};

function readFoundationInitial(input?: FoundationInitialReadInput): FoundationInitialRead | null {
  const requestedSaveMode = normalizeFoundationSaveMode(input?.saveMode?.trim());
  const persistence = createPersistenceService();
  let allSaves = persistence.listSaves().map(enrichSaveSummary);
  if (allSaves.length === 0) {
    persistence.bootstrapSingleplayerSave();
    allSaves = persistence.listSaves().map(enrichSaveSummary);
  }

  const saveId = input?.saveId?.trim() || undefined;
  const ownerId = input?.ownerId?.trim() || undefined;
  // Audit S5: this is the /foundation page LOADER — a plain GET page load. It may resolve THIS
  // owner's active save (or the explicit saveId), but it must never activate/archive anything.
  // Falling back to "some other save in the list" and calling `activateSave` on it here is
  // exactly the S5 bug: it would silently repoint this owner's active_saves pointer at another
  // player's save (and flip that save's status) just because they opened the page. If neither an
  // explicit saveId nor an active save can be resolved for this owner, return `null` ("no save")
  // instead of guessing.
  const activeSave = persistence.getActiveSave(ownerId);
  const activeSaveSummary =
    activeSave && (requestedSaveMode === "all" || matchesFoundationSaveMode(requestedSaveMode, activeSave))
      ? activeSave
      : null;
  const save = saveId ? persistence.getSaveById(saveId) : activeSaveSummary;

  if (!save) {
    return null;
  }

  const responseModeSaves =
    requestedSaveMode === "all"
      ? allSaves
      : allSaves.filter((summary) => matchesFoundationSaveMode(requestedSaveMode, summary));

  return {
    saveId: save.saveId,
    name: save.name,
    saves: responseModeSaves,
    meta: {
      source: "sqlite",
      readOnly: false,
      generatedAt: new Date().toISOString(),
      saveMode: requestedSaveMode,
    },
    // Dieselben zwei Filter wie `GET /api/singleplayer-state` (route.ts): fremde Ausruestungs-Lager/Ruhm und fremde Kassen
    // der laufenden Saison (Nebel) duerfen auch NICHT im HTML der Seite (RSC-Nutzlast) stehen. Der Zwischenspeicher rechnet sie je
    // Stand UND Betrachter (`ownerId`, Urheber des Spielstands) einmal; der Betrachter steckt im Schluessel.
    stateInput: {
      quelle: save.gameState,
      saveId: save.saveId,
      name: save.name,
      updatedAt: save.updatedAt,
      ownerId: ownerId ?? null,
      erstellerId: ownerId ? resolveSaveCreatedByOwnerId(save.saveId) : null,
    },
  };
}

/** Server-side Foundation bootstrap payload (compact initial slice). */
export function loadFoundationInitialPersistenceState(input?: FoundationInitialReadInput): FoundationInitialPersistenceState | null {
  const gelesen = readFoundationInitial(input);
  if (!gelesen) return null;
  return {
    save: { saveId: gelesen.saveId, name: gelesen.name, gameState: foundationBrowserGameState(gelesen.stateInput) },
    saves: gelesen.saves,
    _meta: gelesen.meta,
  };
}

/**
 * Dieselbe Nutzlast als fertiger JSON-Text (fuer die Seite). Der Spielstand-Teil kommt aus dem Zwischenspeicher und wird nur
 * eingesetzt (kein neues `JSON.stringify` ueber 15 MB); Spielstandliste und `_meta` (Zeitstempel) sind je Aufruf frisch.
 */
export function loadFoundationInitialPersistenceStateJson(input?: FoundationInitialReadInput): string | null {
  const gelesen = readFoundationInitial(input);
  if (!gelesen) return null;
  const kopf = JSON.stringify({ saveId: gelesen.saveId, name: gelesen.name });
  // Umbauplan Schritt 3: die Seite bekommt die Kennung mit, damit schon das erste Nachladen nur die Aenderung holt.
  const antwort = standDeltaAktiv() ? foundationBrowserStandAntwort(gelesen.stateInput, null) : null;
  return (
    `{"save":${kopf.slice(0, -1)},"gameState":${antwort?.gameStateJson ?? foundationBrowserGameStateJson(gelesen.stateInput)}},` +
    `"saves":${JSON.stringify(gelesen.saves)},"_meta":${JSON.stringify(gelesen.meta)}${antwort ? `,"stand":${JSON.stringify({ kennung: antwort.kennung })}` : ""}}`
  );
}
