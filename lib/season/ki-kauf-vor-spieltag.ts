/**
 * NIEMAND KOMMT AN SPIELTAG 1, SOLANGE DIE KI NOCH KAUFT. Gefragt, bevor Preseason Woche 3 geschlossen wird. Läuft der
 * Lauf, gibt es die Meldung zurück. Ist er nie gelaufen (Server-Neustart mittendrin), wird er jetzt angestoßen.
 */
import { pruefeKiSaisonstartKaufLauf, starteKiSaisonstartKaufLaufImHintergrund } from "@/lib/ai/ai-preseason-background-service";
import { AI_PRESEASON_RUN_STALE_MS } from "@/lib/ai/ai-preseason-run-timing";
import type { PersistenceService } from "@/lib/persistence/types";
import { SAISONSTART_KAUF_MELDUNG, saisonstartKaufStand, starteSaisonstartKaufNebenlauf } from "@/lib/season/saisonstart-kauflauf";

export function kiKaufVorSpieltag(saveId: string, persistence: PersistenceService): string | null {
  if (saisonstartKaufStand(saveId)?.status === "laeuft") return SAISONSTART_KAUF_MELDUNG;
  const gameState = persistence.getSaveById(saveId)?.gameState;
  if (!gameState) return null;
  const lauf = gameState.seasonState.aiPreseasonAutomationRuns?.[gameState.season.id];
  if (lauf) {
    // Ein gescheiterter oder liegengebliebener Lauf hält nicht ewig auf.
    return lauf.status === "running" && Date.now() - Date.parse(lauf.startedAt) <= AI_PRESEASON_RUN_STALE_MS ? SAISONSTART_KAUF_MELDUNG : null;
  }
  if (!pruefeKiSaisonstartKaufLauf(saveId, persistence).ok) return null;
  const start = { saveId, scope: { room: null, participant: null, activeOwnerId: null }, persistence, logPrefix: "[preseason-woche-3]" };
  if (!starteSaisonstartKaufNebenlauf(start)) starteKiSaisonstartKaufLaufImHintergrund(start);
  return SAISONSTART_KAUF_MELDUNG;
}
