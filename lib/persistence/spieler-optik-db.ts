/**
 * Bildbeschreibungen der Spieler in der Datenbank (Tabelle `player_optik`, Schluessel = Spieler-ID).
 *
 * Quelle bleibt `data/generated/spieler-optik.json` (Beschreibung je Porträt, 2.983 Spieler). Die Tabelle ist ein
 * GLOBALER Katalog wie `player_baseline_catalog`: nicht je Spielstand, daher haben alle bestehenden und kuenftigen
 * Spielstaende dieselben Beschreibungen, ohne dass ein Spielstand veraendert wird.
 *
 * Laden: `ladeSpielerOptikInDb` beim Serverstart (server.ts). Ohne Aenderung der Datei (gleicher Hash) passiert nichts,
 * sonst werden die Zeilen ersetzt und Spieler, die nicht mehr in der Datei stehen, entfernt. Fehlt die Datei: nichts tun.
 * `zusatz` sind Beschreibungen freigeschalteter Werkstatt-Figuren (`lib/werkstatt/optik.ts`): sie zaehlen wie Dateizeilen
 * und ueberstehen so jedes Neuladen.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type Database from "better-sqlite3";

export const SPIELER_OPTIK_DATEI = "data/generated/spieler-optik.json";

export type SpielerOptikLadeErgebnis = {
  status: "geladen" | "unveraendert" | "datei-fehlt";
  anzahl: number;
};

export function ladeSpielerOptikInDb(
  database: Database.Database,
  pfad: string = path.join(/*turbopackIgnore: true*/ process.cwd(), SPIELER_OPTIK_DATEI),
  zusatz: Record<string, unknown> = {},
): SpielerOptikLadeErgebnis {
  if (!fs.existsSync(pfad)) {
    return { status: "datei-fehlt", anzahl: 0 };
  }
  const roh = fs.readFileSync(pfad);
  const summe = createHash("sha256").update(roh);
  if (Object.keys(zusatz).length) summe.update(JSON.stringify(zusatz));
  const hash = summe.digest("hex");
  const alt = database.prepare("SELECT quell_hash, anzahl FROM player_optik_quelle WHERE id = 1").get() as
    | { quell_hash: string; anzahl: number }
    | undefined;
  if (alt && alt.quell_hash === hash) {
    return { status: "unveraendert", anzahl: alt.anzahl };
  }

  const daten = { ...(JSON.parse(roh.toString("utf8")) as Record<string, unknown>), ...zusatz };
  const ids = Object.keys(daten);
  const jetzt = new Date().toISOString();
  const einfuegen = database.prepare(
    "INSERT INTO player_optik (player_id, payload_json, updated_at) VALUES (?, ?, ?) " +
      "ON CONFLICT(player_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at",
  );
  const loeschen = database.prepare("DELETE FROM player_optik WHERE player_id = ?");
  database.transaction(() => {
    const vorhanden = database.prepare("SELECT player_id FROM player_optik").all() as Array<{ player_id: string }>;
    const neu = new Set(ids);
    for (const zeile of vorhanden) {
      if (!neu.has(zeile.player_id)) loeschen.run(zeile.player_id);
    }
    for (const id of ids) {
      einfuegen.run(id, JSON.stringify(daten[id]), jetzt);
    }
    database
      .prepare(
        "INSERT INTO player_optik_quelle (id, quell_hash, anzahl, geladen_am) VALUES (1, ?, ?, ?) " +
          "ON CONFLICT(id) DO UPDATE SET quell_hash = excluded.quell_hash, anzahl = excluded.anzahl, geladen_am = excluded.geladen_am",
      )
      .run(hash, ids.length, jetzt);
  })();
  return { status: "geladen", anzahl: ids.length };
}

/** Beschreibung eines Spielers (strukturierte Felder plus `detail`), `null` wenn es keine gibt. */
export function holeSpielerOptik(database: Database.Database, playerId: string): Record<string, unknown> | null {
  const zeile = database.prepare("SELECT payload_json FROM player_optik WHERE player_id = ?").get(playerId) as
    | { payload_json: string }
    | undefined;
  return zeile ? (JSON.parse(zeile.payload_json) as Record<string, unknown>) : null;
}
