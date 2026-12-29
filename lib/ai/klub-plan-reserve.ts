/**
 * DIE KLEINE RESERVE DES KLUB-PLANS (Koordinator 27.12., `docs/regeln/klub-plan.md`): Gebäude-Unterhalt bis Saisonende plus ein Puffer nach Manager.
 * Eigenes Modul, weil Plan und Vorstand dieselbe Zahl lesen.
 */
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { getTeamOutstandingDebt } from "@/lib/finance/loan-service";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { kiGrossesZielFuer } from "@/lib/resolve/ki-grosses-ziel";
import { gmReserveC } from "@/lib/ai/gm-reserve";
import { kiGeldRuecklage } from "@/lib/ai/ki-geld-ziel";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { managerPlanungFuer, type ManagerPlanung } from "@/lib/ai/manager-planung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istJeSpieltagSaison, ungebuchterAnteil } from "@/lib/finance/finanzen-je-spieltag";
import { computeFacilitySeasonCash } from "@/lib/finance/season-end-guv";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";

/** Startwerte (ungemessen): ab wann ein Klub zur Saisonmitte dringend Verstärkung braucht und wie viel Puffer er dafür abgibt. */
export const WINTER_DRINGEND = { verletzteKernspieler: 2, unterKaderZiel: 3, schwacheDisziplinen: 2, schwacherRang: 16, pufferRest: 0.5 } as const;

/** Braucht der Klub dringend Verstärkung? Kernspieler verletzt, Kader weit unter dem Ziel oder gleich mehrere Disziplinen am Ligaende. */
export function klubPlanBedarfDringend(gameState: GameState, teamId: string): boolean {
  const plan = klubPlanVon(gameState, teamId);
  if (!plan) return false;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).length;
  return (
    plan.merker.verletzt.length >= WINTER_DRINGEND.verletzteKernspieler ||
    kader <= plan.kaderZiel - WINTER_DRINGEND.unterKaderZiel ||
    plan.schwaechen.filter((s) => s.rang >= WINTER_DRINGEND.schwacherRang).length >= WINTER_DRINGEND.schwacheDisziplinen
  );
}

/**
 * Rücklage, erklärbar: der Gebäude-Unterhalt bis Saisonende plus ein Puffer nach Manager (Draufgänger klein, Vorsichtiger groß).
 * Die Gehälter und Raten bis Saisonende haben eigene Töpfe. Ein Sparer-GM hält als Puffer weiter seine volle GM-Rücklage.
 */
export function klubPlanReserveFuer(
  gameState: GameState,
  teamId: string,
  planung: ManagerPlanung = managerPlanungFuer(gameState, teamId),
  /** Zur Saisonmitte bei dringendem Bedarf: nur noch der halbe Puffer, und auch ein Sparer hält nicht seine volle Rücklage. */
  dringend = false,
): number {
  const offen = istJeSpieltagSaison(gameState) ? ungebuchterAnteil(gameState, teamId) : 1;
  const unterhalt = computeFacilitySeasonCash(gameState, teamId, null).paidUpkeep * offen;
  return unterhalt + klubPlanPufferFuer(gameState, teamId, planung, dringend);
}

/** Nur der Puffer nach Manager, ohne Gebäude-Unterhalt (den rechnet die Kassen-Vorschau schon mit). */
export function klubPlanPufferFuer(
  gameState: GameState,
  teamId: string,
  planung: ManagerPlanung = managerPlanungFuer(gameState, teamId),
  dringend = false,
): number {
  const archetyp = getTeamGeneralManager(gameState, teamId)?.profile?.archetype ?? null;
  if (archetyp === "bargain_hunter" && !dringend) {
    return kiGeldRuecklage(gameState, teamId) ?? gmReserveC(archetyp, gameState.teamIdentities?.find((i) => i.teamId === teamId)?.finances);
  }
  const jahresGehalt = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);
  return jahresGehalt * planung.pufferAnteil * (dringend && archetyp !== "bargain_hunter" ? WINTER_DRINGEND.pufferRest : 1);
}

/**
 * Zusatzfreigabe des Vorstands für das große Ziel: schuldenfreie KI-Klubs, deren feste Einnahmen die Gehälter decken, dürfen bis auf die kleine
 * Plan-Reserve an ihre Kasse (wie in der Preseason). `null` = keine Zusatzfreigabe. Liest keine Kassen-Vorschau (die ruft selbst den Vorstand).
 */
export function zielReserveFuer(gameState: GameState, teamId: string): number | null {
  if (kiGrossesZielFuer(gameState) !== "neu" || getTeamControlSettings(gameState, teamId)?.controlMode !== "ai") return null;
  if (getTeamOutstandingDebt(gameState, teamId) > 0) return null;
  const gehaelter = gameState.rosters.filter((r) => r.teamId === teamId).reduce((s, r) => s + (r.salary ?? 0), 0);
  if (festeEinnahmenFuer(gameState, teamId) < gehaelter) return null;
  return klubPlanReserveFuer(gameState, teamId);
}
