/**
 * KI_GELD_NUTZEN (Chris 22.12.: „wenn es für Gebäude gesperrt ist, müssten die doch eigentlich auch die Gebäude bauen“): direkt nach dem Startdraft baut jeder KI-Klub,
 * der im Vorstandsgespräch Gebäudegeld gebunden hat, aus genau diesem Geld ein bis zwei Gebäude nach dem Bedarf seines Plans. Mehr als das gebundene Geld und
 * mehr als die Kasse über der Rücklage gibt er nicht aus; was übrig bleibt, verfällt mit dem Saisonende (die Zusage gilt nur diese Saison).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { bedarfsRangfolge } from "@/lib/ai/ai-ueberschuss-bau-service";
import { buildAiTeamManagementPreview } from "@/lib/ai/ai-team-management-preview-service";
import { kiGeldRuecklage } from "@/lib/ai/ki-geld-ziel";
import { applyFacilityUpgrade, previewFacilityUpgrade } from "@/lib/facilities/facility-upgrade-service";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { kiGeldNutzenAktivFuer } from "@/lib/resolve/ki-geld-nutzen";

const MAX_BAUTEN = 2;

/** Baut auf `save` und gibt den neuen Stand zurück; ohne Regel oder ohne Gebäudegeld derselbe Stand. Schreibt nichts (der Draft-Lauf speichert selbst). */
export function bauKiNachStartdraft(save: PersistedSaveGame): PersistedSaveGame {
  if (!kiGeldNutzenAktivFuer(save.gameState)) return save;
  let stand = save;
  const persistence = {
    saveSingleplayerState: (_saveId: string, gameState: GameState) => {
      stand = { ...stand, gameState };
      return stand;
    },
  } as unknown as PersistenceService;
  const kontrolle = buildTeamControlSettingsMap(save.gameState.teams, save.gameState.seasonState.teamControlSettings);
  for (const team of save.gameState.teams) {
    const einstellung = kontrolle[team.teamId];
    const modus = einstellung?.controlMode ?? "manual";
    if (modus !== "ai" && !(modus === "manual" && isBereichDelegiert(einstellung, "gebaeude"))) continue;
    let rest = berechneVorstandBudgetStand(stand.gameState, team.teamId).hebel?.gebundenOffen ?? 0;
    const ruecklage = kiGeldRuecklage(stand.gameState, team.teamId) ?? 0;
    for (let i = 0; i < MAX_BAUTEN && rest >= 0.1; i += 1) {
      const kasse = stand.gameState.teams.find((t) => t.teamId === team.teamId)?.cash ?? 0;
      const grenze = Math.min(rest, kasse - ruecklage);
      const plan = buildAiTeamManagementPreview(stand.gameState, team.teamId)?.buildingPlan ?? [];
      let gebaut = false;
      for (const zeile of bedarfsRangfolge(plan)) {
        const vorschau = previewFacilityUpgrade(stand, team.teamId, zeile.buildingType);
        const kosten = vorschau.upgradeCost ?? Number.POSITIVE_INFINITY;
        if (!vorschau.ok || !vorschau.confirmToken || kosten > grenze + 1e-9) continue;
        if (!applyFacilityUpgrade(stand, team.teamId, zeile.buildingType, vorschau.confirmToken, undefined, persistence).applied) continue;
        rest -= kosten;
        gebaut = true;
        break;
      }
      if (!gebaut) break;
    }
  }
  return stand;
}
