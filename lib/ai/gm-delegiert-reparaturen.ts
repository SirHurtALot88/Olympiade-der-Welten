/**
 * GEBAEUDE AN DEN GM ABGEGEBEN (31.12.): die KI baute fuer diese Klubs schon, reparierte aber nie (die Preseason-Planung laeuft
 * nur fuer KI-Klubs, die Assistentin nur fuer selbst gefuehrte Bereiche). Nach dem Spieltag: alles unter der Wirkschwelle,
 * das Schlechteste zuerst, soweit die Kasse reicht.
 */
import { FACILITY_CONDITION_WARNING } from "@/lib/facilities/facility-condition";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { applyFacilityMaintenance, previewFacilityMaintenance } from "@/lib/facilities/facility-maintenance-service";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { mitGmBericht } from "@/lib/foundation/gm-bericht";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";

export function repariereDelegierteGebaeude(input: { saveId: string; persistence?: PersistenceService }): number {
  const persistence = input.persistence ?? createPersistenceService();
  let save = persistence.getSaveById(input.saveId);
  if (!save || !evaluateGamePhaseAction(save.gameState, "facility_apply").allowed) return 0;
  let repariert = 0;
  for (const { teamId } of save.gameState.teams) {
    if (!isBereichDelegiert(getTeamControlSettings(save.gameState, teamId), "gebaeude")) continue;
    const gameState = save.gameState;
    const faellig = (Object.keys(getTeamFacilityState(gameState, teamId).facilities) as FacilityId[])
      .map((facilityId) => previewFacilityMaintenance(save!, teamId, facilityId))
      .filter((v) => v.level > 0 && v.conditionPct < FACILITY_CONDITION_WARNING)
      .sort((a, b) => a.conditionPct - b.conditionPct);
    const namen: string[] = [];
    let kosten = 0;
    for (const { facility } of faellig) {
      if (!facility) continue;
      const vorschau = previewFacilityMaintenance(save, teamId, facility.facilityId);
      if (!vorschau.ok) continue;
      const ergebnis = applyFacilityMaintenance(save, teamId, facility.facilityId, vorschau.confirmToken, persistence);
      if (!ergebnis.applied) continue;
      save = persistence.getSaveById(input.saveId) ?? save;
      namen.push(facility.label);
      kosten += vorschau.maintenanceCost;
    }
    if (namen.length === 0) continue;
    repariert += namen.length;
    const stand = mitGmBericht(save.gameState, {
      teamId,
      art: "reparatur",
      schluessel: "gebaeude",
      titel: "Dein GM hat Gebäude repariert",
      text: `${namen.join(", ")} für ${kosten.toFixed(1).replace(".", ",")} C.`,
    });
    persistence.saveSingleplayerState(input.saveId, stand, { status: save.status });
    save = persistence.getSaveById(input.saveId) ?? save;
  }
  return repariert;
}
