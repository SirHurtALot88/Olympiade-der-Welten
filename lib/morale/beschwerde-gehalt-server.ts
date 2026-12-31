/** Haengt die Verlaengerungs-Rechnung in `beschwerde-gehalt.ts` ein (nur Server; einfach importieren). */
import { previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import { setzeForderungsRechner } from "@/lib/morale/beschwerde-gehalt";
import type { PersistedSaveGame } from "@/lib/persistence/types";

setzeForderungsRechner((gameState, saveId, teamId, playerId) => {
  const rest = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId)?.contractLength ?? 1;
  const vorschau = previewContractRenewalAction({
    ohneRueckschau: true,
    ohneFruehBoden: true,
    save: { saveId, gameState } as PersistedSaveGame,
    teamId,
    playerId,
    action: "renew",
    contractLength: Math.min(5, Math.max(2, rest + 1)),
  });
  return vorschau.negotiationPreview?.expectedSalary ?? null;
});
