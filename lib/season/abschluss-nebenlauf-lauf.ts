/**
 * Der Teil von `abschluss-nebenlauf.ts`, der im Kindprozess läuft: rechnet den Spieltagsabschluss vollständig im Speicher und schickt den
 * entstandenen Stand zurück. Er schreibt nie (`query_only` auf der Datenbank-Verbindung dieses Prozesses).
 */
import { deserialize, serialize } from "node:v8";

import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase } from "@/lib/persistence/sqlite";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { hoereAbschlussSchritte } from "@/lib/season/abschluss-fortschritt";
import type { NachrichtVomKind } from "@/lib/season/abschluss-nebenlauf";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";

type Auftrag = { saveId: string; seasonId: string; stand: Uint8Array };

function sende(nachricht: NachrichtVomKind): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!process.send) return reject(new Error("abschluss-nebenlauf: nur als Kindprozess lauffaehig."));
    process.send(nachricht, undefined, undefined, (error) => (error ? reject(error) : resolve()));
  });
}

async function rechne({ saveId, seasonId, stand }: Auftrag): Promise<NachrichtVomKind> {
  getDatabase().pragma("query_only = ON");
  // Die Rechnung laeuft ohne Pause; `process.send` schreibt trotzdem sofort in den Kanal (kleine Nachrichten).
  hoereAbschlussSchritte((schritt) => void sende({ art: "schritt", schritt }).catch(() => undefined));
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
    return { art: "fehler", fehler: `nicht angewandt: ${lauf?.ergebnis.blockingReasons.join(", ") ?? "Spielstand fehlt"}` };
  }
  // Als ein Byte-Block zurueck: haelt beim Warten auf den Klick wenig Speicher.
  return { art: "fertig", ergebnis: lauf.ergebnis, daten: new Uint8Array(serialize(lauf.stand.gameState)) };
}

// Ist der Server weg (Neustart), rechnet hier niemand weiter.
process.on("disconnect", () => process.exit(1));
process.once("message", (auftrag: Auftrag) => {
  void rechne(auftrag)
    .catch((error): NachrichtVomKind => ({ art: "fehler", fehler: error instanceof Error ? (error.stack ?? error.message) : String(error) }))
    .then(sende)
    .finally(() => process.exit(0));
});
void sende({ art: "bereit" });
