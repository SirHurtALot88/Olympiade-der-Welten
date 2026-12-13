/**
 * O25 "Spielstand verkleinern": Probe der gepackten Ablage am ECHTEN Live-Abbild.
 *
 * Nimmt eine KOPIE des Abbilds (nie das Original, nie den Server), laedt einen Spielstand ueber das
 * Repository, schreibt ihn mit `OLY_BLOB_ABLAGE=gz` zurueck, laedt ihn neu und vergleicht Wert fuer Wert.
 * Zeigt Groessen und Zeiten vorher/nachher. Endet mit 1, wenn nach dem Zurueckladen irgendetwas abweicht.
 *
 *     cp /tmp/abbild.sqlite /tmp/probe.sqlite
 *     OLY_APP_SQLITE_PATH=/tmp/probe.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 \
 *       npx tsx scripts/pruefe-blob-ablage-am-abbild.ts [saveId]
 */
import { isDeepStrictEqual } from "node:util";

import { istGepackteZeile } from "@/lib/persistence/blob-ablage";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { getDatabase, getDatabasePath } from "@/lib/persistence/sqlite";

function groesse(saveId: string) {
  const zeile = getDatabase().prepare("SELECT payload_json FROM season_states WHERE save_id = ?").get(saveId) as {
    payload_json: string | Buffer;
  };
  const roh = zeile.payload_json;
  return { bytes: typeof roh === "string" ? Buffer.byteLength(roh) : roh.length, gepackt: istGepackteZeile(roh) };
}

function mb(bytes: number) {
  return `${(bytes / 1e6).toFixed(2)} MB`;
}

async function main() {
  console.log(`Datenbank: ${getDatabasePath()}`);
  const persistence = createPersistenceService();
  const saveId =
    process.argv[2] ??
    (getDatabase().prepare("SELECT save_id FROM active_saves WHERE owner_id = 'user_local'").get() as { save_id?: string } | undefined)
      ?.save_id;
  if (!saveId) {
    console.error("kein Spielstand gefunden");
    process.exit(2);
  }
  const vorher = groesse(saveId);
  let t = Date.now();
  const alt = persistence.getSaveById(saveId);
  if (!alt) {
    console.error(`Spielstand ${saveId} nicht ladbar`);
    process.exit(2);
  }
  console.log(`Laden (${vorher.gepackt ? "gepackt" : "Text"}, ${mb(vorher.bytes)}): ${Date.now() - t} ms`);

  // Kontrolle: Text speichern und frisch (ohne Sitzungsablage) laden. Der Vergleich gilt gegen DIESEN Stand,
  // denn schon das normale Speichern/Laden normalisiert Felder; es geht nur um den Unterschied durch das Packen.
  process.env.OLY_BLOB_ABLAGE = "text";
  persistence.saveSingleplayerState(saveId, alt.gameState);
  invalidateSaveSessionCache(saveId);
  const kontrolle = persistence.getSaveById(saveId)!;

  process.env.OLY_BLOB_ABLAGE = "gz";
  t = Date.now();
  persistence.saveSingleplayerState(saveId, kontrolle.gameState);
  console.log(`Speichern mit gz: ${Date.now() - t} ms`);
  const nachher = groesse(saveId);
  console.log(`season_states: ${mb(vorher.bytes)} -> ${mb(nachher.bytes)} (${nachher.gepackt ? "gepackt" : "NICHT gepackt"})`);

  invalidateSaveSessionCache(saveId);
  t = Date.now();
  const neu = persistence.getSaveById(saveId);
  console.log(`Laden nach dem Packen (frisch aus der Datenbank): ${Date.now() - t} ms`);
  if (!neu) {
    console.error("nach dem Speichern nicht ladbar");
    process.exit(1);
  }
  const gleich = isDeepStrictEqual(kontrolle.gameState.seasonState, neu.gameState.seasonState);
  console.log(`seasonState Text == gepackt: ${gleich ? "JA" : "NEIN"}`);
  // `saveVersion` zaehlt bei jedem Speichern hoch und ist deshalb der einzige erlaubte Unterschied.
  const abweichend = Object.keys(kontrolle.gameState as Record<string, unknown>).filter(
    (k) =>
      k !== "saveVersion" &&
      !isDeepStrictEqual((kontrolle.gameState as Record<string, unknown>)[k], (neu.gameState as Record<string, unknown>)[k]),
  );
  const ganzGleich = abweichend.length === 0;
  console.log(`ganzer GameState Text == gepackt (ohne saveVersion): ${ganzGleich ? "JA" : `NEIN: ${abweichend.join(", ")}`}`);
  process.exit(gleich && ganzGleich && nachher.gepackt ? 0 : 1);
}

void main();
