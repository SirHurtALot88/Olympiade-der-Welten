/**
 * REHA_VERLETZUNG (21.12.): Anzeige der Reha-Wirkung auf Verletzungsdauer und -chance am Gebaeude.
 * Gezeigt = gebucht: der Zusatz erscheint nur, wo `rehaMinderungWirktFuer` die Minderung auch rechnet (neue Spiele mit Stempel `rehaVerletzung` und `verletzungsFolgen`).
 * Die Zahl kommt aus derselben Funktion wie der Wurf (`lib/verletzung/verletzungs-reha.ts`), die Stufenwirkung ist nominal wie alle Katalogtexte (der Zustand des Gebaeudes skaliert sie im Wurf).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { rehaMinderungWirktFuer } from "@/lib/resolve/reha-verletzung";
import { rehaWirkungText } from "@/lib/verletzung/verletzungs-reha";

/** Der Zusatz fuer eine Reha-Stufe (leer ausserhalb der Reha, ohne Regel oder bei Stufe 0). */
export function rehaZusatzFuer(gameState: GameState | null | undefined, facilityId: FacilityId, stufe: number): string {
  if (facilityId !== "recovery_center" || stufe <= 0 || !rehaMinderungWirktFuer(gameState)) return "";
  return rehaWirkungText(stufe);
}

/** Katalogtext der Stufe, bei Reha mit Regel um die Verletzungswirkung ergaenzt. */
export function effektMitReha(gameState: GameState | null | undefined, facilityId: FacilityId, stufe: number, text: string): string {
  const zusatz = rehaZusatzFuer(gameState, facilityId, stufe);
  return zusatz ? `${text} · ${zusatz}` : text;
}
