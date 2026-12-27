/**
 * DIE KLEINE RESERVE DES KLUB-PLANS (Koordinator 27.12., `docs/regeln/klub-plan.md`): Gebäude-Unterhalt bis Saisonende plus ein Puffer nach Manager.
 * Eigenes Modul, weil Plan und Vorstand dieselbe Zahl lesen.
 */
import { gmReserveC } from "@/lib/ai/gm-reserve";
import { kiGeldRuecklage } from "@/lib/ai/ki-geld-ziel";
import { managerPlanungFuer, type ManagerPlanung } from "@/lib/ai/manager-planung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istJeSpieltagSaison, ungebuchterAnteil } from "@/lib/finance/finanzen-je-spieltag";
import { computeFacilitySeasonCash } from "@/lib/finance/season-end-guv";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";

/**
 * Rücklage, erklärbar: der Gebäude-Unterhalt bis Saisonende plus ein Puffer nach Manager (Draufgänger klein, Vorsichtiger groß).
 * Die Gehälter und Raten bis Saisonende haben eigene Töpfe. Ein Sparer-GM hält als Puffer weiter seine volle GM-Rücklage.
 */
export function klubPlanReserveFuer(gameState: GameState, teamId: string, planung: ManagerPlanung = managerPlanungFuer(gameState, teamId)): number {
  const offen = istJeSpieltagSaison(gameState) ? ungebuchterAnteil(gameState, teamId) : 1;
  const unterhalt = computeFacilitySeasonCash(gameState, teamId, null).paidUpkeep * offen;
  const archetyp = getTeamGeneralManager(gameState, teamId)?.profile?.archetype ?? null;
  if (archetyp === "bargain_hunter") {
    return unterhalt + (kiGeldRuecklage(gameState, teamId) ?? gmReserveC(archetyp, gameState.teamIdentities?.find((i) => i.teamId === teamId)?.finances));
  }
  const jahresGehalt = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);
  return unterhalt + jahresGehalt * planung.pufferAnteil;
}
