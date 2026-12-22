/**
 * GEHALT BEI EINEM WECHSEL MITTEN IN DER SAISON (22.12., Transferpruefung): unsere Teams zahlen je Spieltag (nur solange der Spieler im Kader steht), die Auslandsklubs
 * einmal am Saisonende das volle Jahr fuer ihren Kader. Ohne Ausgleich wuerde das Gehalt der gespielten Spieltage gar nicht (Ausland zu uns) oder doppelt (uns ins
 * Ausland) bezahlt. Darum zahlt bzw. bekommt der Auslandsklub beim Wechsel seinen Anteil.
 *
 * Nach dem Saisonende rechnet der Abschluss der Auslandswelt schon (vor dem Wechselfenster), dann gibt es nichts auszugleichen.
 */
import { istJeSpieltagSaison, spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";

/** Anteil der laufenden Saison (0 bis 1), den ein Auslandsklub fuer den abgebenden Teil des Wechsels traegt. */
export function gelaufenerGehaltsAnteil(gameState: GameState): number {
  if ((gameState.gamePhase ?? "season_active") !== "season_active" || !istJeSpieltagSaison(gameState)) return 0;
  return Math.min(1, gebuchteSpieltage(gameState) / spieltageDerSaison(gameState));
}
