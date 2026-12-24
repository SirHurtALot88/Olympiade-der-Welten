import type Database from "better-sqlite3";

import { verlieheneSpielstaende } from "@/lib/pc-abgleich/ausleihe";
import { getLiveRoomSaveIds } from "@/lib/room/live-room-save-registry";
import type { SaveStatus } from "@/lib/persistence/types";

export type SaveRetentionBucket = "singleplayer" | "multiplayer";
export type SaveRetentionCategory =
  | "manual"
  | "autosave"
  | "pre-deploy"
  | "pre-season"
  | "post-season"
  | "emergency"
  | "recovery"
  | "legacy";

type MetadataPayload = {
  saveCategory?: unknown;
  scenarioMeta?: {
    saveCategory?: unknown;
    roomId?: unknown;
    roomCode?: unknown;
    roomParticipants?: unknown[];
    scenarioType?: unknown;
  } | null;
} | null;

type SaveRetentionRow = {
  save_id: string;
  status: SaveStatus;
  metadata_json: string | null;
};

const ROLLING_SAVE_LIMIT = 5;
const ROTATING_CATEGORIES = new Set<SaveRetentionCategory>([
  "autosave",
  "pre-deploy",
  "pre-season",
  "post-season",
  "legacy",
]);
const PROTECTED_CATEGORIES = new Set<SaveRetentionCategory>(["manual", "emergency", "recovery"]);
const SAVE_RETENTION_CATEGORIES: SaveRetentionCategory[] = [
  "manual",
  "autosave",
  "pre-deploy",
  "pre-season",
  "post-season",
  "emergency",
  "recovery",
  "legacy",
];

export function normalizeSaveRetentionCategory(value: unknown): SaveRetentionCategory {
  return SAVE_RETENTION_CATEGORIES.includes(value as SaveRetentionCategory)
    ? (value as SaveRetentionCategory)
    : "legacy";
}

export function parseSaveRetentionMetadata(value: string | null): MetadataPayload {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as MetadataPayload;
  } catch {
    return null;
  }
}

export function resolveSaveRetentionCategory(metadata: MetadataPayload): SaveRetentionCategory {
  return normalizeSaveRetentionCategory(metadata?.scenarioMeta?.saveCategory ?? metadata?.saveCategory);
}

export function resolveSaveRetentionBucket(metadata: MetadataPayload): SaveRetentionBucket {
  const meta = metadata?.scenarioMeta;
  const hasRoomContext = Boolean(
    meta?.roomId ||
      meta?.roomCode ||
      (Array.isArray(meta?.roomParticipants) && meta.roomParticipants.length > 0) ||
      meta?.scenarioType === "manager_multiplayer_test",
  );
  return hasRoomContext ? "multiplayer" : "singleplayer";
}

export function isProtectedSaveRetentionCategory(category: SaveRetentionCategory) {
  return PROTECTED_CATEGORIES.has(category);
}

/**
 * Liest je Spielstand nur die fuenf Felder, die die Aufbewahrung braucht (Kategorie, Raum-Kennung, Teilnehmerzahl,
 * Szenario-Typ), direkt per SQLite-JSON statt die komplette `game_metadata` jedes Spielstands (Megabytes) nach JS zu
 * holen und dort zu parsen — das kostete bei jedem Speichern ~100 ms (Auftrag 0c, 28.11.). Bei kaputtem JSON wirft
 * SQLite; dann greift der alte Weg.
 */
function ladeAufbewahrungsZeilen(database: Database.Database): Array<{ row: SaveRetentionRow; metadata: MetadataPayload }> {
  try {
    const schlank = database
      .prepare(
        `SELECT saves.save_id AS save_id, saves.status AS status,
                json_extract(m.payload_json, '$.scenarioMeta.saveCategory') AS kategorie_szenario,
                json_extract(m.payload_json, '$.saveCategory') AS kategorie_roh,
                json_extract(m.payload_json, '$.scenarioMeta.roomId') AS raum_id,
                json_extract(m.payload_json, '$.scenarioMeta.roomCode') AS raum_code,
                json_array_length(m.payload_json, '$.scenarioMeta.roomParticipants') AS teilnehmer,
                json_extract(m.payload_json, '$.scenarioMeta.scenarioType') AS szenario_typ,
                m.payload_json IS NOT NULL AS hat_metadaten
         FROM saves
         LEFT JOIN game_metadata m ON m.save_id = saves.save_id
         WHERE saves.status != 'template'
         ORDER BY saves.updated_at DESC, saves.created_at DESC, saves.save_id DESC`,
      )
      .all() as Array<{
      save_id: string;
      status: SaveStatus;
      kategorie_szenario: unknown;
      kategorie_roh: unknown;
      raum_id: unknown;
      raum_code: unknown;
      teilnehmer: number | null;
      szenario_typ: unknown;
      hat_metadaten: number;
    }>;
    return schlank.map((zeile) => ({
      row: { save_id: zeile.save_id, status: zeile.status, metadata_json: null },
      metadata: zeile.hat_metadaten
        ? {
            saveCategory: zeile.kategorie_roh ?? undefined,
            scenarioMeta: {
              saveCategory: zeile.kategorie_szenario ?? undefined,
              roomId: zeile.raum_id ?? undefined,
              roomCode: zeile.raum_code ?? undefined,
              roomParticipants: new Array(Math.max(0, zeile.teilnehmer ?? 0)).fill(null),
              scenarioType: zeile.szenario_typ ?? undefined,
            },
          }
        : null,
    }));
  } catch {
    const rows = database
      .prepare(
        `SELECT saves.save_id, saves.status, game_metadata.payload_json AS metadata_json
         FROM saves
         LEFT JOIN game_metadata ON game_metadata.save_id = saves.save_id
         WHERE saves.status != 'template'
         ORDER BY saves.updated_at DESC, saves.created_at DESC, saves.save_id DESC`,
      )
      .all() as SaveRetentionRow[];
    return rows.map((row) => ({ row, metadata: parseSaveRetentionMetadata(row.metadata_json) }));
  }
}

export function enforceRollingSaveRetention(
  database: Database.Database,
  protectedSaveIds: string[] = [],
) {
  const rows = ladeAufbewahrungsZeilen(database);

  // A save may be "live" (in active use) without status='active' visible in this call's own
  // protectedSaveIds argument: another owner's per-user active_saves pointer (see
  // save-repository.ts setActiveSave), or an in-memory co-op room's bound save (created
  // "archived" on purpose, see createRoomCoopSave). Rolling retention must never delete those —
  // a demoted-but-still-in-use save cascading out of the rolling limit is a data-loss bug, not a
  // cleanup. Union the explicit protect list with every current active_saves pointer and every
  // live room save id so a write from ONE owner/context can never sweep away another's live save.
  const activeSavesPointerRows = database.prepare("SELECT DISTINCT save_id FROM active_saves").all() as Array<{
    save_id: string;
  }>;
  const protectedSaveIdSet = new Set([
    ...protectedSaveIds,
    ...activeSavesPointerRows.map((row) => row.save_id),
    ...getLiveRoomSaveIds(),
    ...verlieheneSpielstaende(database),
  ]);
  const rowsByRetentionKey = new Map<string, SaveRetentionRow[]>();

  for (const { row, metadata } of rows) {
    const category = resolveSaveRetentionCategory(metadata);
    if (isProtectedSaveRetentionCategory(category)) {
      continue;
    }
    if (!ROTATING_CATEGORIES.has(category)) {
      continue;
    }

    const bucket = resolveSaveRetentionBucket(metadata);
    const retentionKey = `${bucket}:${category}`;
    rowsByRetentionKey.set(retentionKey, [...(rowsByRetentionKey.get(retentionKey) ?? []), row]);
  }

  const deleteStatement = database.prepare("DELETE FROM saves WHERE save_id = ?");

  for (const retentionRows of rowsByRetentionKey.values()) {
    if (retentionRows.length <= ROLLING_SAVE_LIMIT) {
      continue;
    }

    const keepIds = new Set<string>();

    for (const row of retentionRows) {
      if (protectedSaveIdSet.has(row.save_id) || row.status === "active") {
        keepIds.add(row.save_id);
      }
    }

    for (const row of retentionRows) {
      if (keepIds.size >= ROLLING_SAVE_LIMIT) {
        break;
      }
      keepIds.add(row.save_id);
    }

    for (const row of retentionRows) {
      if (!keepIds.has(row.save_id)) {
        deleteStatement.run(row.save_id);
      }
    }
  }
}
