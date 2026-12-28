import type { Season, SeasonState } from "@/lib/data/olyDataTypes";
import type { PersistedSeasonDerivationsRecord } from "@/lib/foundation/materialize-season-derivations";
import { parseJsonSpalte } from "@/lib/persistence/blob-ablage";
import { seasonStateOhneArchiv } from "@/lib/persistence/saison-archiv";
import { getDatabase } from "@/lib/persistence/sqlite";
import { readSeasonDerivationsSidecar } from "@/lib/persistence/season-derivations-sidecar";

export type PersistedSeasonDerivationsProjection = {
  saveId: string;
  seasonId: string;
  contentSignature: string | null;
  persistedSeasonDerivations: PersistedSeasonDerivationsRecord | null;
  signatureMatches: boolean;
};

function loadSingletonPayload<T>(tableName: string, saveId: string): T | null {
  const database = getDatabase();
  const row = database.prepare(`SELECT payload_json FROM ${tableName} WHERE save_id = ?`).get(saveId) as
    | { payload_json: string | Uint8Array }
    | undefined;
  return row ? parseJsonSpalte<T>(row.payload_json) : null;
}

type ProjektionsKopf = {
  saisonRoh: string | Uint8Array;
  zustandRoh: string | Uint8Array;
  seasonId: string;
  embedded: PersistedSeasonDerivationsRecord | null;
};

/** Hoechstens so viele Spielstaende behalten ihren Kopf (aktiver Stand plus einer). */
const MAX_KOEPFE = 2;
const koepfe = new Map<string, ProjektionsKopf>();

function gleicherText(a: string | Uint8Array, b: string | Uint8Array) {
  if (typeof a === "string" || typeof b === "string") return a === b;
  return Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(b);
}

/**
 * Saison-Kennung und eingebettete Ableitungen, ohne beide Spalten jedes Mal neu zu parsen (nur Tempo; dieser Weg laeuft nach jedem Laden
 * und Abschliessen mehrmals). Gelesen wird immer frisch aus der Datenbank, geparst nur, wenn sich der gespeicherte Text geaendert hat.
 * So kann nie ein alter Stand zurueckkommen, egal wer geschrieben hat.
 */
function ladeProjektionsKopf(saveId: string): ProjektionsKopf | null {
  const database = getDatabase();
  const lies = (tableName: string) =>
    (database.prepare(`SELECT payload_json FROM ${tableName} WHERE save_id = ?`).get(saveId) as
      | { payload_json: string | Uint8Array }
      | undefined)?.payload_json;
  const saisonRoh = lies("seasons");
  const zustandRoh = lies("season_states");
  if (!saisonRoh || !zustandRoh) return null;

  const gemerkt = koepfe.get(saveId);
  if (gemerkt && gleicherText(gemerkt.saisonRoh, saisonRoh) && gleicherText(gemerkt.zustandRoh, zustandRoh)) return gemerkt;

  const season = parseJsonSpalte<Season>(saisonRoh);
  const seasonState = parseJsonSpalte<SeasonState>(zustandRoh);
  if (!season || !seasonState) return null;

  const kopf = {
    saisonRoh,
    zustandRoh,
    seasonId: season.id,
    embedded: (seasonState.persistedSeasonDerivations as PersistedSeasonDerivationsRecord | null | undefined) ?? null,
  };
  koepfe.delete(saveId);
  koepfe.set(saveId, kopf);
  if (koepfe.size > MAX_KOEPFE) koepfe.delete(koepfe.keys().next().value as string);
  return kopf;
}

/** Read persistedSeasonDerivations from SQLite without materializing full GameState. Das Ergebnis nur lesen. */
export function readPersistedSeasonDerivationsProjection(
  saveId: string,
  contentSignature?: string | null,
): PersistedSeasonDerivationsProjection | null {
  const database = getDatabase();
  const saveRow = database
    .prepare("SELECT save_id, content_signature FROM saves WHERE save_id = ?")
    .get(saveId) as { save_id: string; content_signature?: string } | undefined;

  if (!saveRow) {
    return null;
  }

  const kopf = ladeProjektionsKopf(saveId);
  if (!kopf) {
    return null;
  }

  const embeddedPersisted = kopf.embedded;
  const sidecarPersisted = readSeasonDerivationsSidecar(saveId);
  const rowSignature = saveRow.content_signature ?? null;
  const expectedSignature = contentSignature ?? rowSignature;

  const embeddedForSeason =
    embeddedPersisted && embeddedPersisted.seasonId === kopf.seasonId ? embeddedPersisted : null;
  const sidecarForSeason =
    sidecarPersisted && sidecarPersisted.seasonId === kopf.seasonId ? sidecarPersisted : null;

  const normalizedPersisted =
    expectedSignature &&
    sidecarForSeason?.contentSignature === expectedSignature
      ? sidecarForSeason
      : expectedSignature &&
          embeddedForSeason?.contentSignature === expectedSignature
        ? embeddedForSeason
        : sidecarForSeason ?? embeddedForSeason;

  return {
    saveId,
    seasonId: kopf.seasonId,
    contentSignature: rowSignature,
    persistedSeasonDerivations: normalizedPersisted,
    signatureMatches: Boolean(
      normalizedPersisted &&
        expectedSignature &&
        normalizedPersisted.contentSignature === expectedSignature,
    ),
  };
}

export type SaveSliceHeadProjection = {
  saveId: string;
  season: Season;
  seasonState: SeasonState;
  contentSignature: string | null;
};

/** Gelesen-Marken und Tisch-Runden, die das kleine Speichern neben dem Hauptspielstand ablegt (`kleines-speichern.ts`). */
function mitNachtrag(seasonState: SeasonState, saveId: string): SeasonState {
  const zeile = getDatabase()
    .prepare("SELECT json_extract(payload_json, '$.postfachNachtrag') AS marken, json_extract(payload_json, '$.spielerTischNachtrag') AS tisch FROM game_metadata WHERE save_id = ?")
    .get(saveId) as { marken: string | null; tisch: string | null } | undefined;
  if (!zeile?.marken && !zeile?.tisch) return seasonState;
  return { ...seasonState, ...(zeile.marken ? { inboxGelesen: JSON.parse(zeile.marken) } : {}), ...(zeile.tisch ? { spielerTisch: JSON.parse(zeile.tisch) } : {}) };
}

/** Minimal season + seasonState read for slice APIs (no players/teams materialize). */
export function readSaveSliceHeadProjection(saveId: string): SaveSliceHeadProjection | null {
  const database = getDatabase();
  const saveRow = database
    .prepare("SELECT save_id, content_signature FROM saves WHERE save_id = ?")
    .get(saveId) as { save_id: string; content_signature?: string } | undefined;

  if (!saveRow) {
    return null;
  }

  const season = loadSingletonPayload<Season>("seasons", saveId);
  const seasonState = loadSingletonPayload<SeasonState>("season_states", saveId);
  if (!season || !seasonState) {
    return null;
  }

  return {
    saveId,
    season,
    // AR1: dieser Kopf-Lesepfad braucht die Saison-Schnappschuesse nicht und laedt sie deshalb nie (`season_archiv` bleibt unberuehrt).
    seasonState: seasonStateOhneArchiv(mitNachtrag(seasonState, saveId)),
    contentSignature: saveRow.content_signature ?? null,
  };
}
