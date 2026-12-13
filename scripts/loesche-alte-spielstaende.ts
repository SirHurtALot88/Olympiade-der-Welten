/**
 * LOESCHT ALTE SPIELSTAENDE, BEHAELT GENAU EINEN (O25 "Spielstand verkleinern").
 *
 * ANLASS (Chris, 13.12.): "Also eigentlich kann alles ausser CF1 weg." Auf dem Server liegen sechs alte Test- und
 * Probespiele (zusammen etwa 220 MB von 240 MB). Gemessen am Live-Abbild vom 09.12.
 *
 * ES WIRD NICHTS GESCHRIEBEN, solange `--apply` fehlt (dann nur die Liste: bleibt / wird geloescht).
 *
 *     npx tsx scripts/loesche-alte-spielstaende.ts --behalte <saveId>            nur Liste
 *     npx tsx scripts/loesche-alte-spielstaende.ts --behalte <saveId> --apply    LOESCHT (App vorher anhalten, sichern)
 *
 * Mit --apply:
 *   1. Zeiger anderer Besitzer in `active_saves`, die auf einen zu loeschenden Stand zeigen, werden ENTFERNT
 *      (nicht umgebogen: ein Zeiger auf fremde Spielstaende waere Raten; ohne Zeiger faellt `getActiveSave` auf den
 *      zuletzt benutzten aktiven Stand zurueck, und das ist dann der behaltene). Der Zeiger des Behalten-Standes bleibt.
 *   2. Geloescht wird ueber `deleteSaves` der Persistenzschicht (alle Kindtabellen, Sitzungs-Ablagen, Nebendateien).
 *   3. Danach `wal_checkpoint(TRUNCATE)` und `VACUUM`, sonst wird die Datei nicht kleiner.
 *
 * Auf dem Server nicht von Hand starten, sondern: `bash deploy/hetzner/alte-spielstaende-loeschen.sh`.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase, getDatabasePath } from "@/lib/persistence/sqlite";
import fs from "node:fs";

function argWert(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function mb(bytes: number) {
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

function groesseJeSpielstand(saveId: string): number {
  const db = getDatabase();
  let summe = 0;
  for (const t of ["seasons", "season_states", "matchday_states", "game_metadata", "mapping_reports", "players", "teams", "rosters", "transfer_history", "game_logs"]) {
    const z = db.prepare(`SELECT COALESCE(SUM(LENGTH(payload_json)), 0) AS b FROM ${t} WHERE save_id = ?`).get(saveId) as { b: number };
    summe += Number(z.b);
  }
  return summe;
}

function main() {
  const behalte = argWert("--behalte");
  const anwenden = process.argv.includes("--apply");
  if (!behalte) {
    console.error("FEHLER: --behalte <saveId> fehlt (es bleibt genau ein Spielstand).");
    process.exit(2);
  }
  const db = getDatabase();
  console.log(`Datenbank: ${getDatabasePath()}`);
  const alle = db
    .prepare("SELECT save_id, name, updated_at, season_id, matchday_id FROM saves ORDER BY updated_at DESC")
    .all() as Array<{ save_id: string; name: string; updated_at: string; season_id: string; matchday_id: string }>;
  if (!alle.some((s) => s.save_id === behalte)) {
    console.error(`FEHLER: Spielstand ${behalte} nicht gefunden. Es wird NICHTS geloescht.`);
    process.exit(2);
  }
  const zeiger = db.prepare("SELECT owner_id, save_id FROM active_saves").all() as Array<{ owner_id: string; save_id: string }>;
  const weg = alle.filter((s) => s.save_id !== behalte);

  let freiBytes = 0;
  for (const s of alle) {
    const b = groesseJeSpielstand(s.save_id);
    const bleibt = s.save_id === behalte;
    if (!bleibt) freiBytes += b;
    const von = zeiger.filter((z) => z.save_id === s.save_id).map((z) => z.owner_id);
    console.log(
      `${bleibt ? "BLEIBT  " : "WIRD WEG"}  ${s.save_id}  ${s.season_id}/${s.matchday_id}  ${s.updated_at.slice(0, 10)}  ${mb(b)}  ${s.name}${von.length ? `  [aktiv fuer: ${von.join(", ")}]` : ""}`,
    );
  }
  console.log(`\nFrei wuerden etwa ${mb(freiBytes)} (Nutzdaten, die Datei schrumpft erst durch VACUUM).`);
  if (weg.length === 0) {
    console.log("Es gibt nichts zu loeschen.");
    return;
  }
  if (!anwenden) {
    console.log("\nNur Liste. Zum Loeschen: --apply (App vorher anhalten und sichern).");
    return;
  }

  const zuLoeschen = new Set(weg.map((s) => s.save_id));
  const entfernt = db
    .prepare("SELECT owner_id, save_id FROM active_saves")
    .all()
    .filter((z) => zuLoeschen.has((z as { save_id: string }).save_id)) as Array<{ owner_id: string; save_id: string }>;
  const loeschZeiger = db.prepare("DELETE FROM active_saves WHERE owner_id = ?");
  db.transaction(() => {
    for (const z of entfernt) loeschZeiger.run(z.owner_id);
  })();
  for (const z of entfernt) console.log(`Zeiger entfernt: ${z.owner_id} -> ${z.save_id}`);

  const geloescht = createPersistenceService().deleteSaves([...zuLoeschen]);
  const uebrig = (db.prepare("SELECT save_id FROM saves").all() as Array<{ save_id: string }>).map((s) => s.save_id);
  console.log(`Geloescht: ${geloescht.length} von ${zuLoeschen.size}. Uebrig: ${uebrig.join(", ")}`);
  if (uebrig.length !== 1 || uebrig[0] !== behalte || geloescht.length !== zuLoeschen.size) {
    console.error("FEHLER: Ergebnis passt nicht zum Plan. Zurueckdrehen mit der Sicherung (siehe Skript).");
    process.exit(1);
  }

  const vorher = fs.statSync(getDatabasePath()).size;
  db.pragma("wal_checkpoint(TRUNCATE)");
  db.exec("VACUUM");
  db.pragma("wal_checkpoint(TRUNCATE)");
  console.log(`Datei: ${mb(vorher)} -> ${mb(fs.statSync(getDatabasePath()).size)}`);
  const pruefung = db.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
  console.log(`integrity_check: ${pruefung.integrity_check}`);
  process.exit(pruefung.integrity_check === "ok" ? 0 : 1);
}

main();
