/**
 * ERST FRAGEN, DANN VERKAUFEN (Stempel `erstVerlaengern`, `docs/regeln/vertrags-mitte.md`): das Ausland bietet ab Spieltag 3, die KI fragt ihre
 * sechs Wertvollsten aber erst ab Spieltag 4, und wer nur ein Jahr bekaeme (Alter), den verlaengert erst der Saisonwechsel. Bis dahin ging jeder mit
 * auslaufendem Vertrag fuer jedes Gebot.
 */
import { klubPlanZeileFuer } from "@/lib/ai/klub-plan-lesen";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { VERTRAGS_MITTE, vertragsMitteFristenGelten } from "@/lib/contracts/vertrags-mitte";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { erstVerlaengernFuer } from "@/lib/resolve/erst-verlaengern";

/**
 * Will der Klub diesen auslaufenden Leistungstraeger erst selbst behalten? Nur die sechs Wertvollsten, nie bei Kasse im Minus, nie nach einer Absage
 * (Abgabe-Merker, gescheiterte Verlaengerung, Freigabe, Klub-Plan „abgeben“). `rang` 1 = hoechster Marktwert im Kader.
 */
export function klubHaeltVorerstFest(gameState: GameState, teamId: string, eintrag: RosterEntry, rang: number): boolean {
  if (rang > VERTRAGS_MITTE.STERN_RANG || erstVerlaengernFuer(gameState) !== "neu" || !vertragsMitteFristenGelten(gameState)) return false;
  if ((gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) < 0 || istFreigegeben(gameState, eintrag)) return false;
  const derselbe = (f: { teamId: string; playerId: string }) => f.teamId === teamId && f.playerId === eintrag.playerId;
  if (abgabeMerker(gameState).some(derselbe)) return false;
  if ((gameState.seasonState.gescheiterteVerlaengerungen ?? []).some((f) => f.seasonId === gameState.season.id && derselbe(f))) return false;
  return klubPlanZeileFuer(gameState, teamId, eintrag.playerId)?.urteil !== "abgeben";
}
