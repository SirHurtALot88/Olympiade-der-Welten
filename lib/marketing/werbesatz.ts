/**
 * WERBESATZ DES TEAMS (Chris, 22.12.: „wir haben einen satz der für das ganze team gilt ... den satz vom marketing legt man im marketing selber
 * fest und wirkt sich dann auf alle spieler deren moral und das team cash aus“). Ersetzt mit der Star-Kurve die Werbeklausel je Vertrag: eine
 * Stufe je Team, gewaehlt auf der Marketing-Seite, in Verhandlungen nur angezeigt. Ohne eigene Wahl: KI-Teams (und delegierter Bereich) nach
 * Finanzwert, Menschen „Ausgewogen“.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { normalisiereFinanzwert } from "@/lib/finance/ki-ruecklage";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import type { Werbeklausel } from "@/lib/marketing/marketing-modell";

/** Die Stufe, die die KI fuer dieses Team waehlt (Finanzwert aus der Team-Matrix, 1 bis 10). */
export function kiKlauselFuerTeam(gameState: Pick<GameState, "teamIdentities">, teamId: string): Werbeklausel {
  const finanzwert = normalisiereFinanzwert(gameState.teamIdentities?.find((i) => i.teamId === teamId)?.finances ?? 5);
  return finanzwert >= 7 ? 1 : finanzwert < 4 ? -1 : 0;
}

/** Entscheidet bei diesem Team die KI ueber Vertraege? Reine KI-/passive Teams und ein delegierter Bereich „Kaeufe, Verkaeufe, Vertraege“. */
export function klauselEntscheidetKi(gameState: Pick<GameState, "seasonState">, teamId: string): boolean {
  const settings = gameState.seasonState?.teamControlSettings?.[teamId];
  if (!settings) return true;
  if (settings.controlMode !== "manual") return true;
  return isBereichDelegiert(settings, "transfers");
}

export function werbesatzFuer(gameState: Pick<GameState, "seasonState" | "teamIdentities">, teamId: string): Werbeklausel {
  const wahl = gameState.seasonState?.marketingSatz?.[teamId];
  if (wahl === -1 || wahl === 0 || wahl === 1) return wahl;
  return klauselEntscheidetKi(gameState, teamId) ? kiKlauselFuerTeam(gameState, teamId) : 0;
}
