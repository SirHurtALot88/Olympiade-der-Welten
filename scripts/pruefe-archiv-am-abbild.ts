/**
 * AR1 "Abgeschlossene Saisons kompakt archivieren": Groessen- und Gleichheitsprobe am ECHTEN Live-Abbild.
 *
 * Nimmt eine KOPIE des Abbilds (nie das Original, nie den Server), baut aus dem laufenden Spielstand einen echten
 * Saison-Schnappschuss (`buildSeasonSnapshot`, so gross wie ein fertiger) und stellt daraus `N` vergangene Saisons
 * her (Zahlen je Saison leicht verschoben, damit das Packen nicht von Wiederholungen profitiert, die es in echt nicht gibt).
 * Dann wird derselbe Stand einmal mit `OLY_ARCHIV=alt` (alles im Hauptspielstand) und einmal mit Auslagerung gespeichert,
 * gemessen und frisch zurueckgeladen. Endet mit 1, wenn nach dem Zurueckladen irgendetwas vom Original abweicht.
 *
 *     cp /tmp/abbild.sqlite /tmp/probe.sqlite
 *     OLY_APP_SQLITE_PATH=/tmp/probe.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 \
 *       npx tsx scripts/pruefe-archiv-am-abbild.ts [saveId] [saisons=5]
 */
import { isDeepStrictEqual } from "node:util";
import zlib from "node:zlib";

import type { SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleArchivSaisons } from "@/lib/resolve/archiv-saisons";
import { slimSeasonSnapshot } from "@/lib/persistence/save-payload-slimming";
import { readSaveSliceHeadProjection } from "@/lib/persistence/save-projection-read";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { getDatabase, getDatabasePath } from "@/lib/persistence/sqlite";
import { buildSeasonSnapshot } from "@/lib/season/season-snapshot-service";

const mb = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`;
const laenge = (roh: string | Uint8Array | undefined) => (roh === undefined ? 0 : typeof roh === "string" ? Buffer.byteLength(roh) : roh.length);

function groessen(saveId: string) {
  const db = getDatabase();
  const hauptspielstand = laenge((db.prepare("SELECT payload_json FROM season_states WHERE save_id = ?").get(saveId) as { payload_json: string | Buffer }).payload_json);
  const zeilen = db.prepare("SELECT payload_json FROM season_archiv WHERE save_id = ?").all(saveId) as Array<{ payload_json: string | Buffer }>;
  const archiv = zeilen.reduce((summe, z) => summe + laenge(z.payload_json), 0);
  return { hauptspielstand, archiv, zeilen: zeilen.length, summe: hauptspielstand + archiv };
}

/** Eine "andere Saison": gleiche Form und Ids, Zahlen leicht verschoben (deterministisch je Saison). */
function verschoben(snapshot: SeasonSnapshotRecord, nr: number): SeasonSnapshotRecord {
  let zaehler = nr * 7919;
  const text = JSON.stringify(snapshot, (_schluessel, wert) => {
    if (typeof wert === "number" && !Number.isInteger(wert)) {
      zaehler = (zaehler * 1103515245 + 12345) % 2147483648;
      return Number((wert * (0.9 + (zaehler / 2147483648) * 0.2)).toFixed(2));
    }
    return wert;
  });
  return { ...(JSON.parse(text) as SeasonSnapshotRecord), seasonId: `season-${nr}` };
}

function main() {
  console.log(`Datenbank: ${getDatabasePath()}`);
  const persistence = createPersistenceService();
  const saveId =
    process.argv[2] && !/^\d+$/.test(process.argv[2])
      ? process.argv[2]
      : (getDatabase().prepare("SELECT save_id FROM active_saves WHERE owner_id = 'user_local'").get() as { save_id?: string } | undefined)?.save_id;
  const saisons = Number(process.argv.find((a, i) => i >= 2 && /^\d+$/.test(a)) ?? 5);
  if (!saveId) {
    console.error("kein Spielstand gefunden");
    process.exit(2);
  }
  const start = persistence.getSaveById(saveId);
  if (!start) {
    console.error(`Spielstand ${saveId} nicht ladbar`);
    process.exit(2);
  }
  const echt = slimSeasonSnapshot(buildSeasonSnapshot(start.gameState, start.gameState.season.id, saveId));
  const vergangene = Array.from({ length: saisons }, (_, i) => verschoben(echt, i + 1));
  const roh = vergangene.reduce((s, x) => s + JSON.stringify(x).length, 0);
  console.log(`Ein Saison-Schnappschuss: ${mb(JSON.stringify(echt).length)} roh, ${mb(zlib.gzipSync(JSON.stringify(echt)).length)} gepackt; ${saisons} Saisons: ${mb(roh)} roh`);

  const mitSaisons = { ...start.gameState, seasonState: { ...start.gameState.seasonState, seasonSnapshots: vergangene } };
  const ergebnisse: Array<{ modus: string; ms: number; ladenMs: number; kopfMs: number; g: ReturnType<typeof groessen>; gleich: boolean }> = [];

  for (const modus of ["alt", "neu"] as const) {
    if (modus === "alt") process.env.OLY_ARCHIV = "alt";
    else delete process.env.OLY_ARCHIV;
    // Der Stempel entscheidet, nicht der Schalter allein: wie beim Serverstart wird er nach dem Umstellen des Schalters neu gesetzt.
    const zuSpeichern = stempleArchivSaisons(mitSaisons);
    let t = Date.now();
    persistence.saveSingleplayerState(saveId, zuSpeichern);
    const ms = Date.now() - t;
    // zweites Speichern ohne Aenderung: das ist der Normalfall (jeder Klick, der speichert)
    t = Date.now();
    persistence.saveSingleplayerState(saveId, zuSpeichern);
    const zweitesMs = Date.now() - t;
    invalidateSaveSessionCache(saveId);
    t = Date.now();
    const neu = persistence.getSaveById(saveId);
    const ladenMs = Date.now() - t;
    t = Date.now();
    readSaveSliceHeadProjection(saveId);
    const kopfMs = Date.now() - t;
    const gleich = isDeepStrictEqual(neu?.gameState.seasonState.seasonSnapshots, vergangene);
    const g = groessen(saveId);
    ergebnisse.push({ modus, ms: zweitesMs, ladenMs, kopfMs, g, gleich });
    console.log(
      `\n[${modus}] erstes Speichern ${ms} ms, jedes weitere ohne Aenderung ${zweitesMs} ms, volles Laden ${ladenMs} ms, Kopf-Lesepfad ${kopfMs} ms` +
        `\n      Hauptspielstand ${mb(g.hauptspielstand)}, Archiv ${mb(g.archiv)} (${g.zeilen} Zeilen), zusammen ${mb(g.summe)}` +
        `\n      Saisonen nach frischem Laden Zeichen fuer Zeichen gleich: ${gleich ? "JA" : "NEIN"}`,
    );
  }
  const [alt, neu] = ergebnisse;
  console.log(`\nGroesse Hauptspielstand: ${mb(alt!.g.hauptspielstand)} -> ${mb(neu!.g.hauptspielstand)}; alles zusammen ${mb(alt!.g.summe)} -> ${mb(neu!.g.summe)}`);
  process.exit(alt!.gleich && neu!.gleich && alt!.g.zeilen === 0 && neu!.g.zeilen === saisons ? 0 : 1);
}

main();
