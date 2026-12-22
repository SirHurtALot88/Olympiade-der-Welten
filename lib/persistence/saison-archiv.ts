import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

import type Database from "better-sqlite3";

import type { SeasonSnapshotRecord, SeasonState } from "@/lib/data/olyDataTypes";
import { blobAblageModus, dekodiereJsonSpalte } from "@/lib/persistence/blob-ablage";

/**
 * AR1 "ABGESCHLOSSENE SAISONEN KOMPAKT ARCHIVIEREN" (19.12., Stempel `seasonState.archivSaisons`,
 * Rueckweg `OLY_ARCHIV=alt`, Regel `docs/regeln/archiv-saisons.md`).
 *
 * WAS: Der Saison-Schnappschuss (`seasonState.seasonSnapshots[]`, je abgeschlossener Saison etwa 3,3 MB JSON,
 * gepackt 0,33 MB) wird nicht mehr bei JEDEM Speichern mit dem ganzen Hauptspielstand neu geschrieben und
 * neu gepackt, sondern liegt je Saison in einer eigenen Zeile der Tabelle `season_archiv` (gzip, Ablage
 * `blob-ablage.ts`). Eine Saison wird nur geschrieben, wenn sie neu ist oder sich ihr Inhalt geaendert hat.
 *
 * WAS SICH NICHT AENDERT: der `GameState` im Speicher. `getSaveById` setzt die Schnappschuesse beim Laden
 * wieder an dieselbe Stelle (gleiche Reihenfolge, gleiche Schluessel), `seasonSnapshots` ist danach Zeichen
 * fuer Zeichen das, was gespeichert wurde. Nichts wird neu berechnet, jede Stat bleibt erhalten. Wertung und
 * Fingerabdruck sind nicht beruehrt.
 *
 * SELBSTBESCHREIBEND (wie die gepackte Ablage): im Hauptspielstand steht statt der Schnappschuesse
 * `seasonSnapshots: []` und `seasonSnapshotsArchiviert: ["season-1", ...]` (Reihenfolge der Liste). Fehlt die
 * Marke, ist der Spielstand "alt" und traegt die Schnappschuesse selbst; Lesen versteht beides. Der Stempel
 * entscheidet nur, was BEIM SCHREIBEN passiert: "neu" lagert aus, "alt" holt alles zurueck in den Hauptspielstand
 * und leert die Archiv-Zeilen. Nie auf ein Image von vor AR1 zurueckgehen, solange ausgelagerte Saisons liegen
 * (erst `OLY_ARCHIV=alt` setzen und einmal speichern lassen).
 *
 * SICHERUNG VOR DEM ERSTEN ARCHIVIEREN: weil es danach kein einfaches Zurueck auf ein aelteres Image gibt,
 * wird je Spielstand einmal vor der ersten Auslagerung die ganze Datenbank nach `sicherungen/` neben der
 * Datenbank kopiert (`sichereVorErstemArchivieren`). Gelingt die Kopie nicht, wird nicht ausgelagert.
 *
 * NUR BEI BEDARF: der Kopf-Lesepfad (`readSaveSliceHeadProjection`, Ableitungs-Projektion) liest nur den
 * Hauptspielstand und fasst `season_archiv` nicht an. Die volle Materialisierung (`getSaveById`) holt die
 * Saisons einmal und liegt danach im Session-Cache, nicht bei jedem Klick.
 */

export const SAISON_ARCHIV_TABELLE = "season_archiv";

/** Name der Marke im gespeicherten Hauptspielstand. Kommt nie im `GameState` im Speicher vor. */
export const ARCHIV_MARKE = "seasonSnapshotsArchiviert" as const;

type SeasonStateImBlob = SeasonState & { [ARCHIV_MARKE]?: string[] };

type DatenbankLeser = Pick<Database.Database, "prepare">;

type ArchivZeile = { season_id: string; payload_json: string | Uint8Array };

function hashVon(json: string) {
  return createHash("sha1").update(json).digest("hex");
}

/** Hat der gespeicherte Hauptspielstand ausgelagerte Saisons? */
export function archivierteSaisonIds(seasonState: unknown): string[] | null {
  const marke = (seasonState as SeasonStateImBlob | null | undefined)?.[ARCHIV_MARKE];
  return Array.isArray(marke) ? marke : null;
}

/** Hauptspielstand ohne Marke (der Zustand im Speicher kennt sie nicht), Schnappschuesse bleiben wie gegeben. */
function ohneMarke(seasonState: SeasonStateImBlob): SeasonState {
  const rest = { ...seasonState };
  delete rest[ARCHIV_MARKE];
  return rest as SeasonState;
}

/**
 * LESEN: setzt die ausgelagerten Saisons wieder ein. Ohne Marke kommt derselbe Zustand zurueck (alter Spielstand).
 * Fehlt eine Archiv-Zeile, wird NICHT still mit weniger Saisons weitergemacht (das waere Datenverlust beim
 * naechsten Speichern), sondern mit klarer Meldung abgebrochen.
 */
export function holeArchivSaisons(database: DatenbankLeser, saveId: string, seasonState: SeasonState): SeasonState {
  const ids = archivierteSaisonIds(seasonState);
  if (!ids) {
    return seasonState;
  }
  if (ids.length === 0) {
    return { ...ohneMarke(seasonState as SeasonStateImBlob), seasonSnapshots: [] };
  }
  const zeilen = database
    .prepare(`SELECT season_id, payload_json FROM ${SAISON_ARCHIV_TABELLE} WHERE save_id = ?`)
    .all(saveId) as ArchivZeile[];
  const nachId = new Map(zeilen.map((zeile) => [zeile.season_id, zeile.payload_json] as const));
  const schnappschuesse = ids.map((id) => {
    const roh = nachId.get(id);
    if (roh === undefined) {
      throw new Error(`Saison-Archiv unvollstaendig: Spielstand ${saveId} verweist auf ${id}, die Zeile in ${SAISON_ARCHIV_TABELLE} fehlt.`);
    }
    return JSON.parse(dekodiereJsonSpalte(roh)) as SeasonSnapshotRecord;
  });
  return { ...ohneMarke(seasonState as SeasonStateImBlob), seasonSnapshots: schnappschuesse };
}

/** Kopf-Lesepfad: Marke weg, Schnappschuesse leer, Archiv unberuehrt. Nur fuer Leser, die keine Schnappschuesse brauchen. */
export function seasonStateOhneArchiv(seasonState: SeasonState): SeasonState {
  if (!archivierteSaisonIds(seasonState)) {
    return seasonState;
  }
  return { ...ohneMarke(seasonState as SeasonStateImBlob), seasonSnapshots: [] };
}

/** Unterordner neben der Datenbank fuer die Sicherungen vor dem ersten Archivieren. */
export const ARCHIV_SICHERUNGS_ORDNER = "sicherungen";

/**
 * VOR DEM ERSTEN ARCHIVIEREN eines bestehenden Spielstands: Kopie der ganzen Datenbank (`VACUUM INTO`,
 * in sich stimmig, auch mit offenem WAL), in der die Saisons noch im Hauptspielstand stehen.
 * Muss AUSSERHALB der Speicher-Transaktion laufen. `true` = es darf ausgelagert werden (Sicherung angelegt,
 * oder keine noetig: schon archiviert bzw. ganz neuer Spielstand). `false` = Sicherung nicht moeglich
 * (z. B. Platte voll), dann bleiben die Saisons im Hauptspielstand und der naechste Speichervorgang
 * versucht es wieder.
 */
export function sichereVorErstemArchivieren(
  database: Database.Database,
  saveId: string,
  datenbankPfad: string,
  jetzt = new Date(),
): boolean {
  const schonArchiviert = database.prepare(`SELECT 1 FROM ${SAISON_ARCHIV_TABELLE} WHERE save_id = ? LIMIT 1`).get(saveId);
  const bestehenderStand = database.prepare("SELECT 1 FROM saves WHERE save_id = ?").get(saveId);
  if (schonArchiviert || !bestehenderStand) {
    return true;
  }
  const ordner = path.join(path.dirname(datenbankPfad), ARCHIV_SICHERUNGS_ORDNER);
  const name = `vor-saison-archiv-${saveId.replace(/[^A-Za-z0-9_-]/g, "_")}-${jetzt.toISOString().replace(/[:.]/g, "-")}.sqlite`;
  const ziel = path.join(ordner, name);
  try {
    fs.mkdirSync(ordner, { recursive: true });
    database.prepare("VACUUM INTO ?").run(ziel);
    console.log(`[saison-archiv] Sicherung vor dem ersten Archivieren: ${ziel}`);
    return true;
  } catch (fehler) {
    try {
      fs.rmSync(ziel, { force: true }); // halbe Kopie wegraeumen
    } catch {
      // Der Ordner selbst ist unbrauchbar, dann liegt dort auch keine halbe Kopie.
    }
    console.warn(`[saison-archiv] Sicherung fehlgeschlagen, Saisons bleiben im Hauptspielstand (${saveId}):`, fehler);
    return false;
  }
}

export type ArchivSchreibErgebnis = {
  /** Der Hauptspielstand, wie er in `season_states` geschrieben wird. */
  seasonState: SeasonState;
  /** Zeilen, die neu geschrieben oder aktualisiert wurden (der Rest war unveraendert). */
  geschrieben: number;
  /** Zeilen, die entfernt wurden (Saison weg oder Rueckweg). */
  entfernt: number;
};

/**
 * SCHREIBEN (innerhalb der Speicher-Transaktion): lagert die Schnappschuesse aus (`auslagern: true`) oder
 * holt sie in den Hauptspielstand zurueck und leert das Archiv (`auslagern: false`, Rueckweg).
 *
 * Eine Archiv-Zeile wird nur geschrieben, wenn ihr Hash vom Inhalt abweicht. Der Hash wird jedes Mal aus dem
 * Inhalt im Speicher gebildet (kein Merken am Objekt): wer einen alten Schnappschuss nachtraeglich aendert,
 * verliert die Aenderung nie, die Zeile folgt. Doppelte Saison-Ids (kommen in Altstaenden theoretisch vor)
 * lagern nicht aus, der Spielstand bleibt dann ganz im Hauptspielstand.
 */
export function schreibeArchivSaisons(
  database: DatenbankLeser,
  saveId: string,
  seasonState: SeasonState,
  auslagern: boolean,
): ArchivSchreibErgebnis {
  const schnappschuesse = seasonState.seasonSnapshots ?? [];
  const ids = schnappschuesse.map((schnappschuss) => schnappschuss.seasonId);
  const eindeutig = new Set(ids).size === ids.length && ids.every((id) => typeof id === "string" && id.length > 0);

  const vorhanden = new Map(
    (database.prepare(`SELECT season_id, hash FROM ${SAISON_ARCHIV_TABELLE} WHERE save_id = ?`).all(saveId) as Array<{
      season_id: string;
      hash: string;
    }>).map((zeile) => [zeile.season_id, zeile.hash] as const),
  );

  if (!auslagern || schnappschuesse.length === 0 || !eindeutig) {
    if (vorhanden.size > 0) {
      database.prepare(`DELETE FROM ${SAISON_ARCHIV_TABELLE} WHERE save_id = ?`).run(saveId);
    }
    return { seasonState: ohneMarkeWennNoetig(seasonState), geschrieben: 0, entfernt: vorhanden.size };
  }

  const upsert = database.prepare(
    `INSERT INTO ${SAISON_ARCHIV_TABELLE} (save_id, season_id, payload_json, roh_bytes, hash) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(save_id, season_id) DO UPDATE SET payload_json = excluded.payload_json, roh_bytes = excluded.roh_bytes, hash = excluded.hash`,
  );
  let geschrieben = 0;
  for (const schnappschuss of schnappschuesse) {
    const json = JSON.stringify(schnappschuss);
    const hash = hashVon(json);
    if (vorhanden.get(schnappschuss.seasonId) === hash) {
      continue;
    }
    upsert.run(saveId, schnappschuss.seasonId, kodiereArchivZeile(json), Buffer.byteLength(json), hash);
    geschrieben += 1;
  }

  const bleibt = new Set(ids);
  const weg = [...vorhanden.keys()].filter((id) => !bleibt.has(id));
  const loeschen = database.prepare(`DELETE FROM ${SAISON_ARCHIV_TABELLE} WHERE save_id = ? AND season_id = ?`);
  for (const id of weg) {
    loeschen.run(saveId, id);
  }

  return {
    seasonState: { ...ohneMarke(seasonState as SeasonStateImBlob), seasonSnapshots: [], [ARCHIV_MARKE]: ids } as SeasonState,
    geschrieben,
    entfernt: weg.length,
  };
}

function ohneMarkeWennNoetig(seasonState: SeasonState): SeasonState {
  return archivierteSaisonIds(seasonState) ? ohneMarke(seasonState as SeasonStateImBlob) : seasonState;
}

/**
 * Archiv-Zeilen folgen der Ablage-Form aus `blob-ablage.ts` (Standard gepackt, `OLY_BLOB_ABLAGE=text` schreibt Text), ohne Mindestgroesse.
 * Gepackt wird mit Stufe 9 statt 6: eine Zeile wird nur einmal je Saison geschrieben, die 40 ms mehr kosten nichts, und die Zeile wird 6 % kleiner
 * (Messung 19.12.: 3,28 MB JSON -> 0,334 MB bei Stufe 6, 0,314 MB bei Stufe 9). Lesen erkennt beides am gzip-Kopf.
 */
function kodiereArchivZeile(json: string): string | Buffer {
  if (blobAblageModus() !== "gz") {
    return json;
  }
  return zlib.gzipSync(json, { level: 9 });
}
