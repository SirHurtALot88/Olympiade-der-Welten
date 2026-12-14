// Sichtprüfung Trainingsseite (13.12., Korridor neu4): holt aus einer SPIELSTAND-KOPIE (OLY_APP_SQLITE_PATH, nie der echte Stand) den Spielstand
// und schreibt ihn für das Harness (scripts/training-korridor-harness.tsx). Der Lade-Weg stempelt wie im Spiel (Entwicklungsregel, Deckel).
//   OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/training-korridor-daten-extrahieren.ts <saveId> <ausgabe.json>
import { writeFileSync } from "node:fs";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const [saveId, aus] = process.argv.slice(2);
if (!saveId || !aus) throw new Error("Nutzung: tsx training-korridor-daten-extrahieren.ts <saveId> <aus.json>");
const gs = createPersistenceService().getSaveById(saveId)!.gameState;
console.log("Entwicklungsregel:", JSON.stringify(gs.seasonState.entwicklungsRegel), "Deckel:", JSON.stringify((gs.seasonState as { saisonZuwachsDeckel?: unknown }).saisonZuwachsDeckel));
writeFileSync(aus, JSON.stringify(gs));
console.log("geschrieben:", aus);
