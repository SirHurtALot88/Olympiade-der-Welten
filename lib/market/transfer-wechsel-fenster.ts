/**
 * TRANSFERFENSTER ZUM SAISONWECHSEL (Chris 19.12., Stempel `seasonState.transferWechsel`, Regel `lib/resolve/transfer-wechsel.ts`).
 *
 * Es gibt zwei Fenster, in denen Kaufen UND Verkaufen offen sind: das zur Saisonmitte (`transfer-mitte-fenster.ts`) und dieses hier.
 * Es liegt zwischen dem Ende der einen und dem Start der naechsten Saison: alles davor (Apron-Abrechnung, Auszahlung, Playoff, Vertraege
 * und Verlaengerungen in `season_end_management`) ist durch, alles danach (Aufstellung, Training) beginnt nach dem Fenster.
 *
 * Verkaufen war am Saisonende und vor Spieltag 1 schon offen; neu ist das KAUFEN ab der Station `transfer_sell_phase`, also sobald
 * die Vertraege entschieden sind. Dort liegen die Ablösefreien (Vertragsende) schon auf dem Markt: die Vertragsalterung lief beim
 * Betreten von `season_end_management` und laeuft kein zweites Mal. Vor Spieltag 1 der neuen Saison bleibt das Fenster offen wie bisher
 * (`isEarlySeasonTransferSetup`, Draft und KI-Lauf der Folgesaison unveraendert).
 *
 * Diese Datei bewusst ohne Abhaengigkeit auf `transfer-window-policy.ts` (die ruft sie auf, nicht umgekehrt).
 */
import type { GamePhase, GameState } from "@/lib/data/olyDataTypes";
import { istTransferfensterGemeinsam } from "@/lib/market/transferfenster-gemeinsam";
import { kiWechselLaufFuer } from "@/lib/resolve/ki-wechsel-lauf";
import { transferWechselFuer } from "@/lib/resolve/transfer-wechsel";

/** Stationen der Saisonende-Kette, in denen das Fenster offen ist (nach den Vertraegen, vor dem Saisonstart). */
export const WECHSEL_FENSTER_PHASEN: ReadonlySet<GamePhase> = new Set<GamePhase>([
  "transfer_sell_phase",
  "transfer_buy_phase",
  "lineup_setup",
  "next_season_ready",
]);

/** Stationen davor: die Saison ist zu Ende, das Fenster aber noch nicht offen (Abrechnung, Auszeichnungen, Entwicklung, Vertraege). */
const VOR_DEM_WECHSEL_FENSTER: ReadonlySet<GamePhase> = new Set<GamePhase>([
  "season_completed",
  "season_review",
  "season_rewards",
  "player_development",
  "season_end_management",
]);

/**
 * Die Regel gilt fuer diesen Spielstand (Stempel „neu“). Nur im gemeinsamen Transferfenster (Standard, `OLY_TRANSFERFENSTER_GEMEINSAM`):
 * der alte Ablauf mit getrennten Verkaufs- und Kaufphasen (Schalter auf 0) bleibt unveraendert.
 */
export function transferWechselAktiv(gameState: GameState): boolean {
  return istTransferfensterGemeinsam() && transferWechselFuer(gameState) === "neu";
}

/** Ist gerade das Fenster zum Saisonwechsel (Station nach den Vertraegen) offen? Ohne die Pruefung der laufenden Saisonwechsel-Buchung. */
export function istWechselFensterOffen(gameState: GameState): boolean {
  if (!transferWechselAktiv(gameState)) return false;
  return WECHSEL_FENSTER_PHASEN.has(gameState.gamePhase ?? "season_active");
}

/** Liegt das Fenster zum Saisonwechsel noch vor uns (laufende Saison oder Saisonende bis einschliesslich Vertraege)? */
export function wechselFensterLiegtVoraus(gameState: GameState): boolean {
  if (!transferWechselAktiv(gameState)) return false;
  const phase = gameState.gamePhase ?? "season_active";
  return phase === "season_active" || VOR_DEM_WECHSEL_FENSTER.has(phase);
}

/**
 * KI-LAUF IM FENSTER ZUM SAISONWECHSEL (Stempel `kiWechselLauf`, Regel `lib/resolve/ki-wechsel-lauf.ts`): gilt nur zusammen mit dem
 * Fenster selbst. Eine Quelle fuer den Ausloeser und die vier Sperrstellen der Saisonende-Kette in `lib/ai/`.
 */
export function kiWechselLaufAktiv(gameState: GameState): boolean {
  return transferWechselAktiv(gameState) && kiWechselLaufFuer(gameState) === "neu";
}

/** Darf die KI jetzt kaufen und verkaufen, obwohl der Spielstand noch in der Saisonende-Kette steht? (Fenster offen UND Stempel „neu“.) */
export function istKiWechselFensterOffen(gameState: GameState): boolean {
  return kiWechselLaufAktiv(gameState) && istWechselFensterOffen(gameState);
}
