/**
 * Der Teil von `abschluss-nebenlauf.ts`, der im Kindprozess läuft: rechnet den Spieltagsabschluss vollständig im Speicher und schickt den
 * entstandenen Stand zurück. Er schreibt nie (`query_only` auf der Datenbank-Verbindung dieses Prozesses).
 */
import { deserialize, serialize } from "node:v8";

import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase } from "@/lib/persistence/sqlite";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { hoereAbschlussSchritte } from "@/lib/season/abschluss-fortschritt";
import type { NachrichtVomKind } from "@/lib/season/abschluss-nebenlauf";
import { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } from "@/lib/season/matchday-progress-service";

type Auftrag = { saveId: string; seasonId: string; stand: Uint8Array | null };

function sende(nachricht: NachrichtVomKind): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!process.send) return reject(new Error("abschluss-nebenlauf: nur als Kindprozess lauffaehig."));
    process.send(nachricht, undefined, undefined, (error) => (error ? reject(error) : resolve()));
  });
}

/**
 * Die KI-Aufstellungen des neuen Spieltags, genau wie `ai-batch-prewarm` sie rechnen wuerde. Nicht bei offenem Fenster zur Saisonmitte:
 * dort aendert die KI-Runde im Server gerade die Kader.
 */
function aufstellungenFolgen(save: PersistedSaveGame, naechsterSpieltag: string | null): boolean {
  if (process.env.OLY_ABSCHLUSS_AUFSTELLUNGEN?.trim().toLowerCase() === "aus") return false;
  return naechsterSpieltag != null && !istMittelFensterOffen(save.gameState);
}

async function rechneAufstellungen(saveId: string, stand: PersistedSaveGame): Promise<void> {
  const matchdayId = stand.gameState.matchdayState.matchdayId;
  const lauf = await nurImSpeicher(
    saveId,
    async () =>
      applyAiLegacyLineupBatchLocally(
        { saveId, seasonId: stand.gameState.season.id, matchdayId, dryRun: false, includeWarningTeams: false, overwriteExisting: false },
        createPersistenceService(),
      ),
    stand,
  );
  if (!lauf?.geaendert) return;
  await sende({ art: "aufstellungen", matchdayId, summary: lauf.ergebnis.summary, daten: serialize(lauf.stand.gameState) });
}

async function rechne(auftrag: Auftrag): Promise<void> {
  const { saveId, seasonId } = auftrag;
  getDatabase().pragma("query_only = ON");
  const vorgabe = deserialize(auftrag.stand!) as PersistedSaveGame;
  // Die Bytes nicht bis zum Ende festhalten (30 MB und mehr).
  auftrag.stand = null;
  // Die Rechnung laeuft ohne Pause; `process.send` schreibt trotzdem sofort in den Kanal (kleine Nachrichten).
  hoereAbschlussSchritte((schritt) => void sende({ art: "schritt", schritt }).catch(() => undefined));
  const lauf = await nurImSpeicher(
    saveId,
    () =>
      executeMatchdayAdvance(
        { saveId, seasonId, source: "sqlite", dryRun: false, execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN },
        createPersistenceService(),
      ),
    vorgabe,
  );
  if (!lauf || !lauf.ergebnis.applied || !lauf.geaendert) {
    return sende({ art: "fehler", fehler: `nicht angewandt: ${lauf?.ergebnis.blockingReasons.join(", ") ?? "Spielstand fehlt"}` });
  }
  const folgt = aufstellungenFolgen(lauf.stand, lauf.ergebnis.scope.nextMatchdayId);
  // Als ein Byte-Block zurueck: haelt beim Warten auf den Klick wenig Speicher. Vor den Aufstellungen verschickt, damit der Abschluss auch
  // dann steht, wenn diese scheitern.
  await sende({ art: "fertig", ergebnis: lauf.ergebnis, daten: serialize(lauf.stand.gameState), folgt });
  if (folgt) await rechneAufstellungen(saveId, lauf.stand);
}

// Ist der Server weg (Neustart), rechnet hier niemand weiter.
process.on("disconnect", () => process.exit(1));
process.once("message", (auftrag: Auftrag) => {
  void rechne(auftrag)
    .catch((error) => sende({ art: "fehler", fehler: error instanceof Error ? (error.stack ?? error.message) : String(error) }))
    .finally(() => process.exit(0));
});
void sende({ art: "bereit" });
