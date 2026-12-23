/** Sicherheitsnetz fuer Buchungswege ohne eigenen KI-Batch: nennt eine offene Aufstellung Spieler ohne Kader, neu aufstellen. */
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { findeKaderFremdeEintraege } from "@/lib/lineups/aufstellung-kader-abgleich";
import type { PersistenceService } from "@/lib/persistence/types";

export function stelleBeiKaderFremdenNeuAuf(
  persistence: PersistenceService,
  scope: { saveId: string; seasonId: string; matchdayId: string },
): void {
  const save = persistence.getSaveById(scope.saveId);
  if (!save || findeKaderFremdeEintraege(save.gameState).length === 0) return;
  applyAiLegacyLineupBatchLocally({ ...scope, dryRun: false, includeWarningTeams: true, overwriteExisting: false }, persistence);
}
