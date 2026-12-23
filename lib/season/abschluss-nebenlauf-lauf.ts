/**
 * Der Teil von `abschluss-nebenlauf.ts`, der im Rechen-Thread läuft: rechnet den Spieltagsabschluss vollständig im Speicher und gibt den
 * entstandenen Stand zurück. Er schreibt nie (`query_only` auf der Datenbank-Verbindung dieses Threads).
 */
import { deserialize, serialize } from "node:v8";
import { parentPort, workerData } from "node:worker_threads";

import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase } from "@/lib/persistence/sqlite";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";

async function main() {
  if (!parentPort) throw new Error("abschluss-nebenlauf: nur als Worker-Thread lauffaehig.");
  const { saveId, seasonId, stand } = workerData as { saveId: string; seasonId: string; stand: Uint8Array };
  getDatabase().pragma("query_only = ON");
  const lauf = await nurImSpeicher(
    saveId,
    () =>
      executeMatchdayAdvance(
        { saveId, seasonId, source: "sqlite", dryRun: false, execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN },
        createPersistenceService(),
      ),
    deserialize(stand) as PersistedSaveGame,
  );
  if (!lauf || !lauf.ergebnis.applied || !lauf.geaendert) {
    parentPort.postMessage({ ok: false, fehler: `nicht angewandt: ${lauf?.ergebnis.blockingReasons.join(", ") ?? "Spielstand fehlt"}` });
    return;
  }
  // Als ein Byte-Block zurueck: haelt beim Warten auf den Klick wenig Speicher und wird ohne Kopie uebergeben.
  const daten = new Uint8Array(serialize(lauf.stand.gameState));
  parentPort.postMessage({ ok: true, ergebnis: lauf.ergebnis, daten }, [daten.buffer as ArrayBuffer]);
}

main().catch((error) => {
  parentPort?.postMessage({ ok: false, fehler: error instanceof Error ? (error.stack ?? error.message) : String(error) });
});
