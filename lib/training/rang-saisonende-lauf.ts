/**
 * Der Teil vom Rang am Saisonende, der im Kindprozess läuft (`rang-saisonende-kind.ts`): liest den Spielstand selbst, nur lesend
 * (`query_only`), rechnet alle Spieler weiter und schickt nur das Ergebnis und die vorausgerechneten Werte je Team zurück.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { getDatabase } from "@/lib/persistence/sqlite";
import { berechneRangAmSaisonende, merkeTeamStaende, rangSaisonendeSignatur, teamStaendeVon } from "@/lib/training/rang-saisonende";
import type { RangKindAuftrag, RangKindAntwort } from "@/lib/training/rang-saisonende-kind";

function sende(nachricht: RangKindAntwort): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!process.send) return reject(new Error("rang-saisonende: nur als Kindprozess lauffaehig."));
    process.send(nachricht, undefined, undefined, (error) => (error ? reject(error) : resolve()));
  });
}

async function rechne({ saveId, teamId, plaene, staende }: RangKindAuftrag): Promise<void> {
  const persistence = createPersistenceService();
  getDatabase().pragma("query_only = ON");
  const save = persistence.getSaveById(saveId);
  if (!save) return sende({ art: "fehler", fehler: "save_not_found" });
  merkeTeamStaende(saveId, staende);
  const ergebnis = await berechneRangAmSaisonende({ gameState: save.gameState, teamId, saveKey: saveId, plaene });
  await sende({ art: "fertig", ergebnis, signatur: rangSaisonendeSignatur(save.gameState, teamId, plaene), staende: teamStaendeVon(saveId) });
}

// Ist der Server weg (Neustart), rechnet hier niemand weiter.
process.on("disconnect", () => process.exit(1));
process.once("message", (auftrag: RangKindAuftrag) => {
  void rechne(auftrag)
    .catch((error) => sende({ art: "fehler", fehler: error instanceof Error ? error.message : String(error) }))
    .finally(() => process.exit(0));
});
void sende({ art: "bereit" });
