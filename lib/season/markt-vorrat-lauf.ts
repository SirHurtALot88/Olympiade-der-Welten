/**
 * Der Teil von `markt-vorrat.ts`, der im Kindprozess läuft: rechnet die nächste Marktrunde im Speicher und schickt den entstandenen Stand
 * zurück. Er schreibt nie (`query_only` auf der Datenbank-Verbindung dieses Prozesses).
 */
import { deserialize, serialize } from "node:v8";

import { getDatabase } from "@/lib/persistence/sqlite";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import type { VorratVomKind } from "@/lib/season/markt-vorrat";
import { rechneMarktVorrat } from "@/lib/season/markt-vorrat-rechnung";

function sende(nachricht: VorratVomKind): void {
  process.send!(nachricht, undefined, undefined, () => process.exit(0));
}

process.once("message", async (auftrag: { stand: Uint8Array }) => {
  try {
    getDatabase().pragma("query_only = ON");
    const ergebnis = await rechneMarktVorrat(deserialize(auftrag.stand) as PersistedSaveGame);
    sende({
      art: "fertig",
      ergebnis: ergebnis && {
        schritt: ergebnis.schritt,
        daten: serialize(ergebnis.gameState),
        antwort: ergebnis.antwort && { teamId: ergebnis.antwort.teamId, zahlen: ergebnis.antwort.zahlen, daten: serialize(ergebnis.antwort.gameState) },
      },
    });
  } catch (error) {
    sende({ art: "fehler", fehler: error instanceof Error ? error.message : String(error) });
  }
});
process.send?.({ art: "bereit" } satisfies VorratVomKind);
