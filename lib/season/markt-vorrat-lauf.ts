/**
 * Der Teil von `markt-vorrat.ts`, der im Kindprozess läuft: rechnet die nächste Marktrunde im Speicher und legt den entstandenen Stand als
 * Datei ab. Er schreibt nie in den Spielstand (`query_only` auf der Datenbank-Verbindung dieses Prozesses).
 *
 * Stand hin und zurück als Datei statt über IPC (28.12.): IPC hält jeden Stand (rund 40 MB) in beiden Prozessen noch ein- bis zweimal.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deserialize, serialize } from "node:v8";

import { getDatabase } from "@/lib/persistence/sqlite";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import type { VorratVomKind } from "@/lib/season/markt-vorrat";
import { rechneMarktVorrat } from "@/lib/season/markt-vorrat-rechnung";

function sende(nachricht: VorratVomKind): void {
  process.send!(nachricht, undefined, undefined, () => process.exit(0));
}

process.once("message", async (auftrag: { ordner: string; stand: string }) => {
  try {
    getDatabase().pragma("query_only = ON");
    const ergebnis = await rechneMarktVorrat(deserialize(readFileSync(auftrag.stand)) as PersistedSaveGame);
    const lege = (name: string, gameState: unknown) => {
      const datei = path.join(auftrag.ordner, name);
      writeFileSync(datei, serialize(gameState));
      return datei;
    };
    sende({
      art: "fertig",
      ergebnis: ergebnis && {
        schritt: ergebnis.schritt,
        datei: lege("runde.v8", ergebnis.gameState),
        antwort: ergebnis.antwort && { teamId: ergebnis.antwort.teamId, zahlen: ergebnis.antwort.zahlen, datei: lege("antwort.v8", ergebnis.antwort.gameState) },
      },
    });
  } catch (error) {
    sende({ art: "fehler", fehler: error instanceof Error ? error.message : String(error) });
  }
});
process.send?.({ art: "bereit" } satisfies VorratVomKind);
