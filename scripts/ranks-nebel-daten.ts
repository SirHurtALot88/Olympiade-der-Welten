// Spielstand-KOPIE (OLY_APP_SQLITE_PATH) fuer das Ranks-Harness. Nutzung: npx tsx scripts/ranks-nebel-daten.ts <saveId> <aus.json>
import { writeFileSync } from "node:fs";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const [saveId, aus] = process.argv.slice(2);
if (!saveId || !aus) throw new Error("Nutzung: tsx ranks-nebel-daten.ts <saveId> <aus.json>");
writeFileSync(aus, JSON.stringify(createPersistenceService().getSaveById(saveId)!.gameState));
console.log("geschrieben:", aus);
