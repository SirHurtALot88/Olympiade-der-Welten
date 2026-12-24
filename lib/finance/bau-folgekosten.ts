/**
 * LAUFENDE BAUTEN IN DER PROGNOSE (Chris, 24.12.: „wo sind die gebäude (invest?)“): ein Gebäude im Bau kostet ab dem Spieltag nach seiner
 * Fertigstellung Unterhalt und bringt ab dann Einnahmen. Ohne diesen Anteil stand in der GuV-Prognose nur der Unterhalt der heutigen Stufe.
 * Reine Vorschau, gebucht wird unverändert je Spieltag nach der dann geltenden Stufe. Am Saisonende ist der Anteil 0.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { bauPosition, bauSpieltageJeSaison, leseTeamBauten, verbleibendeSpieltage, gebaeudeName } from "@/lib/facilities/facility-bauzeit";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { calculateFacilitySeasonUpkeep, facilityBaseIncome, getTeamFacilityState } from "@/lib/facilities/facility-effects";

export type BauFolgen = { upkeep: number; income: number; namen: string[] };

const r2 = (v: number) => Math.round(v * 100) / 100;

export function bauFolgenDerSaison(gameState: GameState, teamId: string): BauFolgen {
  const bauten = leseTeamBauten(gameState, teamId);
  if (bauten.length === 0) return { upkeep: 0, income: 0, namen: [] };
  const n = bauSpieltageJeSaison(gameState);
  const saisonEnde = bauPosition(gameState) + verbleibendeSpieltage(gameState);
  const stand = getTeamFacilityState(gameState, teamId);
  let upkeep = 0;
  let income = 0;
  const namen: string[] = [];
  for (const bau of bauten) {
    const anteil = Math.max(0, saisonEnde - bau.fertigPos) / n;
    if (anteil <= 0) continue;
    const id = bau.facilityId as FacilityId;
    const nachher = { ...stand, facilities: { ...stand.facilities, [id]: { ...stand.facilities[id], level: bau.zielStufe, enabled: true, conditionPct: stand.facilities[id]?.level ? stand.facilities[id].conditionPct : 100 } } } as typeof stand;
    const mehrUnterhalt = calculateFacilitySeasonUpkeep(id, nachher) - calculateFacilitySeasonUpkeep(id, stand);
    const mehrEinnahme = facilityBaseIncome(nachher, id, bau.zielStufe) - facilityBaseIncome(stand, id, stand.facilities[id]?.level ?? 0);
    upkeep += mehrUnterhalt * anteil;
    income += mehrEinnahme * anteil;
    namen.push(gebaeudeName(bau.facilityId));
  }
  return { upkeep: r2(upkeep), income: r2(income), namen };
}
