/**
 * DARF DIESER VERTRAGSLOSE JETZT SOFORT UNTERSCHREIBEN? (Regel `vereinslosSofort`, Doku `docs/regeln/vereinslos-sofort.md`.) Eine Antwort für Kaufweg,
 * Route, Fenster und KI. Rein und browser-tauglich.
 *
 * Sofort heißt nur: das GESCHLOSSENE Kauffenster sperrt nicht. Verhandlung, Forderung, Vorstand, Kasse, Kaderplatz und die Sperre „diese Saison verkauft
 * oder entlassen“ (`transfer-sold-cooldown`, sie verhindert „auflösen und gleich billiger zurückholen“) bleiben unverändert.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { vereinslosSofortFensterLage, type VereinslosSofortLage } from "@/lib/market/vereinslos-sofort-lage";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";

export { laufenderSpieltag, vereinslosSofortFensterLage, type VereinslosSofortLage } from "@/lib/market/vereinslos-sofort-lage";

/** Vertragslos: in keinem Kader unserer Liga und nicht bei einem Auslandsklub unter Vertrag. */
export function istVertragslos(gameState: GameState, playerId: string): boolean {
  return !gameState.rosters.some((entry) => entry.playerId === playerId) && !schattenSpielerIds(gameState).has(playerId);
}

export function vereinslosSofortLage(gameState: GameState, playerId: string): VereinslosSofortLage {
  const lage = vereinslosSofortFensterLage(gameState);
  if (!lage.moeglich || !istVertragslos(gameState, playerId)) return { moeglich: false };
  return lage;
}

/** Für den neuen Kadereintrag (vor dem Kauf gerechnet): wer unterschreibt, während der Spieltag schon feststeht, zählt erst ab dem nächsten. */
export function spielberechtigungFuerNeuzugang(gameState: GameState, playerId: string): { spielberechtigtAb?: { seasonId: string; matchdayIndex: number } } {
  const lage = vereinslosSofortLage(gameState, playerId);
  if (!lage.moeglich || lage.abSpieltag == null) return {};
  return { spielberechtigtAb: { seasonId: gameState.season.id, matchdayIndex: lage.abSpieltag } };
}
