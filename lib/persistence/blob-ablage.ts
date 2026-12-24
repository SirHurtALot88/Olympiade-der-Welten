import zlib from "node:zlib";

/**
 * Ablage der grossen JSON-Spalten (heute nur `season_states`, O25 "Spielstand verkleinern").
 *
 * Der Spielstand-Blob ist reines JSON mit sehr vielen Wiederholungen (Ids, Spaltennamen); er schrumpft
 * beim Packen auf etwa ein Zehntel (Live-Abbild 13.12.: 17,0 MB -> 1,7 MB, 9,5 MB -> 1,1 MB). Das aendert
 * nichts am GameState und nichts an der Wertung (Fingerabdruck bleibt), nur an der Spalte in SQLite.
 *
 * - Lesen versteht IMMER beides: Text (altes JSON) und gepackte Zeilen (gzip, erkennbar am Kopf 1f 8b).
 *   Eine gepackte Zeile ist ein BLOB, JSON-Text ist nie ein BLOB, die Unterscheidung ist also eindeutig.
 * - Schreiben haengt am Schalter `OLY_BLOB_ABLAGE`: Standard (leer, 14.12.) = packen, nur `text` schreibt wieder Text wie vor #2189.
 *   Das ist eine reine Ablageform ohne Spielregel, deshalb kein Stempel im Spielstand: jede Zeile
 *   traegt ihre Form selbst. Rueckweg: `OLY_BLOB_ABLAGE=text`, der naechste Speichervorgang schreibt wieder Text.
 *   Nie auf ein Image von vor #2189 zurueckgehen, solange gepackte Zeilen liegen (erst `text` setzen und einmal speichern lassen).
 * - Es wird nichts von Hand umgestellt: eine Zeile wird beim naechsten Speichern des Spielstands neu
 *   geschrieben, in der dann gewaehlten Form.
 * - Nur Zeilen ab `BLOB_MINDESTGROESSE` werden gepackt (kleine Tabellen bleiben mit `json_extract` lesbar).
 */

export type BlobAblageModus = "text" | "gz";

export const BLOB_MINDESTGROESSE = 64 * 1024;

const GZIP_KOPF_0 = 0x1f;
const GZIP_KOPF_1 = 0x8b;

export function blobAblageModus(env: Record<string, string | undefined> = process.env): BlobAblageModus {
  return env.OLY_BLOB_ABLAGE?.trim().toLowerCase() === "text" ? "text" : "gz";
}

export function istGepackteZeile(wert: unknown): boolean {
  return wert instanceof Uint8Array && wert.length >= 2 && wert[0] === GZIP_KOPF_0 && wert[1] === GZIP_KOPF_1;
}

/** Wert fuer die Spalte: JSON-Text oder gepackter BLOB, je nach Schalter und Groesse. */
export function kodiereJsonSpalte(json: string, modus: BlobAblageModus = blobAblageModus()): string | Buffer {
  if (modus !== "gz" || json.length < BLOB_MINDESTGROESSE) {
    return json;
  }
  return zlib.gzipSync(json, { level: blobPackStufe() });
}

/**
 * Packstufe (Tempo 24.12.): Stufe 1 statt 6. Jeder Speichervorgang packt rund 12 MB, mit Stufe 1 in etwa der halben Zeit (lokal 70 statt 130 ms,
 * auf dem Server rund das Dreifache), die Zeile wird rund ein Fünftel größer. Lesen bleibt gleich. `OLY_BLOB_ABLAGE=gz6` = wie vorher.
 */
export function blobPackStufe(env: Record<string, string | undefined> = process.env): number {
  return env.OLY_BLOB_ABLAGE?.trim().toLowerCase() === "gz6" ? 6 : 1;
}

/** JSON-Text aus dem Spaltenwert, egal ob Text oder gepackter BLOB. */
export function dekodiereJsonSpalte(wert: string | Uint8Array): string {
  if (typeof wert === "string") {
    return wert;
  }
  if (istGepackteZeile(wert)) {
    return zlib.gunzipSync(wert).toString("utf8");
  }
  // Ein BLOB ohne gzip-Kopf ist ungepackter Text, den ein Werkzeug als BLOB abgelegt hat.
  return Buffer.from(wert.buffer, wert.byteOffset, wert.byteLength).toString("utf8");
}

export function parseJsonSpalte<T>(wert: string | Uint8Array): T {
  return JSON.parse(dekodiereJsonSpalte(wert)) as T;
}
