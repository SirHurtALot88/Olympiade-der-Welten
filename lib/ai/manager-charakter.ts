/**
 * MANAGER-CHARAKTER, EINE STELLE (27.12., Chris: „das an den GM zu binden ist sehr, sehr sinnvoll … ob man das an mehreren Stellen noch einbauen
 * kann, auch für andere Sachen“). Wer eine KI-Entscheidung nach dem Manager faerben will (Aufstellung, Formkarten, spaeter Training, Bauen, Markt),
 * fragt `managerCharakterFuer`, statt selbst aus dem GM-Profil abzuleiten.
 *
 * Vier Typen: `draufgaenger` (pusht gern), `ruhig` (vorsichtig), `taktiker` (Fuchs, blufft), `hitzkopf` (Rivalen reizen ihn).
 * Quelle ist der GM des Klubs (Archetyp und Risikofreude); ohne GM die fruehere Ableitung aus Identitaet und Strategieprofil.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";

export type ManagerCharakter = "ruhig" | "draufgaenger" | "taktiker" | "hitzkopf";

/** Ohne GM: Ableitung aus Identitaet und Strategieprofil (so rechnet die Formkarten-Planung ohne die Regel `kiDuell`). */
export function charakterAusIdentitaet(gameState: GameState, teamId: string): ManagerCharakter {
  const identitaet = gameState.teamIdentities.find((t) => t.teamId === teamId);
  const profil = gameState.seasonState.teamStrategyProfiles?.[teamId];
  if (identitaet && identitaet.manners <= 2.5) return "hitzkopf";
  if (profil?.saveDiscipline === "high" || (identitaet && identitaet.men >= 8 && identitaet.men >= Math.max(identitaet.pow, identitaet.spe, identitaet.soc))) return "taktiker";
  if (profil?.spendAggression === "high" || profil?.riskToleranceLevel === "high") return "draufgaenger";
  return "ruhig";
}

/** Der Charakter des Managers, der diesen Klub fuehrt. Fest je Klub, ohne Zufall. */
export function managerCharakterFuer(gameState: GameState, teamId: string): ManagerCharakter {
  const gm = getTeamGeneralManager(gameState, teamId);
  if (!gm) return charakterAusIdentitaet(gameState, teamId);
  const { archetype, bias } = gm.profile;
  const risiko = bias.riskTolerance ?? 5;
  if (archetype === "rivalry_hawk" && risiko > 3) return "hitzkopf";
  if (risiko >= 8) return "draufgaenger";
  if (archetype === "systems_tinkerer" || archetype === "bargain_hunter") return "taktiker";
  return risiko <= 5 ? "ruhig" : "taktiker";
}
