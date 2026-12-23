/**
 * Der browser-taugliche Teil der Regel `vereinslosSofort` (ohne Auslandswelt): steht der Spieltag schon fest, und gibt es „sofort“ überhaupt?
 * Kaufweg, Route und KI fragen `vereinslos-sofort-kauf.ts`, das zusätzlich prüft, ob der Spieler wirklich vertragslos ist.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { vereinslosSofortAktivFuer } from "@/lib/resolve/vereinslos-sofort";

export type VereinslosSofortLage =
  | { moeglich: false }
  /** `abSpieltag` (1-basiert): erst dann einsetzbar und bezahlt; `null` = schon am aktuellen Spieltag. */
  | { moeglich: true; abSpieltag: number | null };

/** Der aktuelle Spieltag (1-basiert) und ob seine Besetzung schon feststeht: gewertet, teilweise gewertet oder eine gesperrte Aufstellung. */
export function laufenderSpieltag(gameState: GameState): { nummer: number; steht: boolean; gesamt: number } {
  const ids = gameState.season.matchdayIds ?? [];
  const matchdayId = gameState.matchdayState?.matchdayId;
  const index = matchdayId ? ids.indexOf(matchdayId) : -1;
  const nummer = index >= 0 ? index + 1 : (gameState.season.currentMatchday ?? 1);
  const id = matchdayId ?? ids[nummer - 1] ?? null;
  const seasonId = gameState.season.id;
  const steht =
    gameState.matchdayState?.status === "resolved" ||
    (gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === seasonId && r.matchdayId === id && r.status !== "voided") ||
    (gameState.seasonState.lineupDrafts ?? []).some((d) => d.seasonId === seasonId && d.matchdayId === id && (d.status === "locked" || d.status === "resolved"));
  return { nummer, steht, gesamt: ids.length || gameState.season.totalMatchdays || 20 };
}

/** Gilt „sofort“ in diesem Spielstand überhaupt (unabhängig vom Spieler)? Nur während der laufenden Saison bei geschlossenem Fenster. */
export function vereinslosSofortFensterLage(gameState: GameState): VereinslosSofortLage {
  if (!vereinslosSofortAktivFuer(gameState)) return { moeglich: false };
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return { moeglich: false };
  if (gameState.seasonState.leagueSetupStatus === "in_progress") return { moeglich: false };
  if (isTransferBuyPhaseOpen(gameState)) return { moeglich: false };
  const tag = laufenderSpieltag(gameState);
  if (!tag.steht) return { moeglich: true, abSpieltag: null };
  return tag.nummer < tag.gesamt ? { moeglich: true, abSpieltag: tag.nummer + 1 } : { moeglich: false };
}
