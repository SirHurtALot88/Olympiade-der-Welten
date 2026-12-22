import fs from "node:fs";
import zlib from "node:zlib";
import os from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { overwriteSaveFromSourceDb } from "@/lib/persistence/overwrite-save-from-source-db";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { istGepackteZeile } from "@/lib/persistence/blob-ablage";
import { ARCHIV_MARKE, schreibeArchivSaisons } from "@/lib/persistence/saison-archiv";
import { readSaveSliceHeadProjection } from "@/lib/persistence/save-projection-read";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { closeDatabaseForMaintenance, getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";

/** Ein Schnappschuss mit genug wiederholtem Inhalt, dass Packen sichtbar wirkt. */
function schnappschuss(seasonId: string, seed = 0): SeasonSnapshotRecord {
  return {
    seasonId,
    teams: Array.from({ length: 40 }, (_, i) => ({ teamId: `team-${i}`, rank: i + 1, points: 100 - i + seed })),
    playerPerformances: Array.from({ length: 800 }, (_, i) => ({ playerId: `player-${i}`, disciplineId: `d-${i % 20}`, pp: (i % 7) + seed })),
  } as unknown as SeasonSnapshotRecord;
}

const merkeEnv = { archiv: process.env.OLY_ARCHIV, pfad: process.env.OLY_APP_SQLITE_PATH };
let tempDir = "";

beforeEach(() => {
  delete process.env.OLY_ARCHIV;
  resetDatabaseForTests();
});

afterEach(() => {
  if (merkeEnv.archiv === undefined) delete process.env.OLY_ARCHIV;
  else process.env.OLY_ARCHIV = merkeEnv.archiv;
  if (merkeEnv.pfad === undefined) delete process.env.OLY_APP_SQLITE_PATH;
  else process.env.OLY_APP_SQLITE_PATH = merkeEnv.pfad;
  resetDatabaseForTests();
  if (tempDir && fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  tempDir = "";
});

function speichere(snapshots: SeasonSnapshotRecord[]) {
  const persistence = createPersistenceService();
  const erster = persistence.bootstrapSingleplayerSave();
  const gameState = createSingleplayerGameState();
  gameState.seasonState.seasonSnapshots = snapshots;
  persistence.saveSingleplayerState(erster.save.saveId, gameState);
  return { persistence, saveId: erster.save.saveId };
}

function blobZeile(saveId: string) {
  const roh = getDatabase().prepare("SELECT payload_json FROM season_states WHERE save_id = ?").get(saveId) as { payload_json: string | Buffer };
  const text = typeof roh.payload_json === "string" ? roh.payload_json : zlib.gunzipSync(roh.payload_json).toString("utf8");
  return JSON.parse(text) as Record<string, unknown>;
}

function archivZeilen(saveId: string) {
  return getDatabase()
    .prepare("SELECT season_id, payload_json, hash FROM season_archiv WHERE save_id = ? ORDER BY season_id")
    .all(saveId) as Array<{ season_id: string; payload_json: Buffer | string; hash: string }>;
}

describe("AR1 Saison-Archiv: Speichern und Laden", () => {
  it("lagert Saisons aus: Hauptspielstand leer plus Marke, je Saison eine gepackte Zeile, Laden bringt alles Zeichen fuer Zeichen zurueck", () => {
    const original = [schnappschuss("season-1"), schnappschuss("season-2", 1), schnappschuss("season-3", 2)];
    const { persistence, saveId } = speichere(original);

    const blob = blobZeile(saveId);
    expect(blob.seasonSnapshots).toEqual([]);
    expect(blob[ARCHIV_MARKE]).toEqual(["season-1", "season-2", "season-3"]);
    const zeilen = archivZeilen(saveId);
    expect(zeilen.map((z) => z.season_id)).toEqual(["season-1", "season-2", "season-3"]);
    expect(zeilen.every((z) => istGepackteZeile(z.payload_json))).toBe(true);

    const geladen = persistence.getSaveById(saveId)!.gameState.seasonState;
    expect(JSON.stringify(geladen.seasonSnapshots)).toBe(JSON.stringify(original));
    expect(Object.keys(geladen)).not.toContain(ARCHIV_MARKE);
  });

  it("zweites Speichern ohne Aenderung schreibt keine Archiv-Zeile neu, eine geaenderte alte Saison folgt", () => {
    const { persistence, saveId } = speichere([schnappschuss("season-1"), schnappschuss("season-2")]);
    const database = getDatabase();
    const vorher = archivZeilen(saveId).map((z) => z.hash);

    const unveraendert = persistence.getSaveById(saveId)!.gameState;
    const ergebnis = schreibeArchivSaisons(database, saveId, unveraendert.seasonState, true);
    expect(ergebnis.geschrieben).toBe(0);
    expect(ergebnis.entfernt).toBe(0);
    expect(archivZeilen(saveId).map((z) => z.hash)).toEqual(vorher);

    const geaendert = {
      ...unveraendert.seasonState,
      seasonSnapshots: [unveraendert.seasonState.seasonSnapshots![0]!, schnappschuss("season-2", 9)],
    };
    expect(schreibeArchivSaisons(database, saveId, geaendert, true).geschrieben).toBe(1);

    const neue = { ...geaendert, seasonSnapshots: [...geaendert.seasonSnapshots, schnappschuss("season-3")] };
    expect(schreibeArchivSaisons(database, saveId, neue, true).geschrieben).toBe(1);
    persistence.saveSingleplayerState(saveId, { ...unveraendert, seasonState: neue });
    expect(archivZeilen(saveId).map((z) => z.season_id)).toEqual(["season-1", "season-2", "season-3"]);
    expect(persistence.getSaveById(saveId)!.gameState.seasonState.seasonSnapshots).toEqual(neue.seasonSnapshots);
  });

  it("Rueckweg OLY_ARCHIV=alt: alles zurueck in den Hauptspielstand, Archiv leer, nichts geht verloren", () => {
    const original = [schnappschuss("season-1"), schnappschuss("season-2", 1)];
    const { persistence, saveId } = speichere(original);
    expect(archivZeilen(saveId)).toHaveLength(2);

    process.env.OLY_ARCHIV = "alt";
    const geladen = persistence.getSaveById(saveId)!.gameState;
    persistence.saveSingleplayerState(saveId, geladen);

    expect(archivZeilen(saveId)).toHaveLength(0);
    const blob = blobZeile(saveId);
    expect(blob[ARCHIV_MARKE]).toBeUndefined();
    expect(JSON.stringify(blob.seasonSnapshots)).toBe(JSON.stringify(original));
    expect(persistence.getSaveById(saveId)!.gameState.seasonState.seasonSnapshots).toEqual(original);
  });

  it("Lesen versteht alt und neu: ein Altstand mit Schnappschuessen im Hauptspielstand wird beim naechsten Speichern ausgelagert", () => {
    process.env.OLY_ARCHIV = "alt";
    const original = [schnappschuss("season-1")];
    const { persistence, saveId } = speichere(original);
    expect(archivZeilen(saveId)).toHaveLength(0);
    expect(persistence.getSaveById(saveId)!.gameState.seasonState.seasonSnapshots).toEqual(original);

    delete process.env.OLY_ARCHIV;
    const altStand = persistence.getSaveById(saveId)!.gameState;
    persistence.saveSingleplayerState(saveId, altStand);
    expect(archivZeilen(saveId)).toHaveLength(1);
    expect(persistence.getSaveById(saveId)!.gameState.seasonState.seasonSnapshots).toEqual(original);
  });

  it("der Kopf-Lesepfad laedt das Archiv nicht", () => {
    const { saveId } = speichere([schnappschuss("season-1")]);
    const kopf = readSaveSliceHeadProjection(saveId)!;
    expect(kopf.seasonState.seasonSnapshots).toEqual([]);
    expect(Object.keys(kopf.seasonState)).not.toContain(ARCHIV_MARKE);
  });

  it("fehlt eine Archiv-Zeile, bricht das Laden mit klarer Meldung ab statt still Saisons zu verlieren", () => {
    const { persistence, saveId } = speichere([schnappschuss("season-1"), schnappschuss("season-2")]);
    getDatabase().prepare("DELETE FROM season_archiv WHERE save_id = ? AND season_id = 'season-2'").run(saveId);
    invalidateSaveSessionCache(saveId);
    expect(() => persistence.getSaveById(saveId)).toThrow(/Saison-Archiv unvollstaendig.*season-2/);
  });

  it("doppelte Saison-Ids lagern nicht aus (bleiben im Hauptspielstand)", () => {
    const { persistence, saveId } = speichere([schnappschuss("season-1"), schnappschuss("season-1", 3)]);
    expect(archivZeilen(saveId)).toHaveLength(0);
    expect(persistence.getSaveById(saveId)!.gameState.seasonState.seasonSnapshots).toHaveLength(2);
  });

  it("Spielstand loeschen entfernt auch seine Archiv-Zeilen", () => {
    const { persistence, saveId } = speichere([schnappschuss("season-1")]);
    const anderer = persistence.createSave("Zweiter");
    persistence.setActiveSave?.(anderer.saveId);
    expect(persistence.deleteSave(saveId)).toBe(true);
    expect(archivZeilen(saveId)).toHaveLength(0);
  });

  it("Ueberschreiben aus einem Abbild kopiert die ausgelagerten Saisons mit", () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "oly-archiv-"));
    const quelle = path.join(tempDir, "quelle.sqlite");
    const ziel = path.join(tempDir, "ziel.sqlite");

    process.env.OLY_APP_SQLITE_PATH = quelle;
    resetDatabaseForTests();
    const original = [schnappschuss("season-1"), schnappschuss("season-2", 4)];
    const { saveId } = speichere(original);
    getDatabase().close();

    process.env.OLY_APP_SQLITE_PATH = ziel;
    resetDatabaseForTests();
    const zielSave = speichere([schnappschuss("season-9")]);
    getDatabase().close();
    // gleiche Id im Ziel: das Ziel bekommt den Stand der Quelle
    const zielDb = new Database(ziel);
    zielDb.prepare("UPDATE saves SET save_id = ? WHERE save_id = ?").run(saveId, zielSave.saveId);
    zielDb.close();

    overwriteSaveFromSourceDb({ sourceDbPath: quelle, targetDbPath: ziel, saveId });

    process.env.OLY_APP_SQLITE_PATH = ziel;
    closeDatabaseForMaintenance();
    invalidateSaveSessionCache();
    expect(archivZeilen(saveId).map((z) => z.season_id)).toEqual(["season-1", "season-2"]);
    expect(createPersistenceService().getSaveById(saveId)!.gameState.seasonState.seasonSnapshots).toEqual(original);
  });
});
