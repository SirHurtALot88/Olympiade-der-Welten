/**
 * ZWEITES TRANSFERFENSTER ZUR SAISONMITTE (Chris 18.12., Stempel `seasonState.transferMitte`, Regel `lib/resolve/transfer-mitte.ts`).
 *
 * Das Fenster liegt NACH der Haelfte der Spieltage und VOR dem naechsten: Spieltag `mitte` ist gewertet, der Spielstand steht auf
 * Spieltag `mitte + 1`, der noch offen ist und noch kein Ergebnis hat. Bei 20 Spieltagen heisst das: nach Spieltag 10, vor 11.
 * Kaufen UND Verkaufen sind dort offen, fuer Mensch und KI gleich. Wie das Fenster vor Spieltag 1 endet es von selbst, sobald der
 * naechste Spieltag gespielt wird.
 *
 * Diese Datei bewusst ohne Abhaengigkeit auf `transfer-window-policy.ts` (die ruft sie auf, nicht umgekehrt).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { transferMitteFuer } from "@/lib/resolve/transfer-mitte";

/** Abschlag auf den Verkaufswert, wenn ein Spieler ausserhalb eines Fensters SOFORT verkauft wird (Chris-Startwert 18.12.). */
export const SOFORT_VERKAUF_ABSCHLAG = 0.15;
/** Aufschlag beim SOFORT-Kauf ausserhalb eines Fensters (spiegelbildlich; der Kauf-Weg ist eine Folge, siehe docs/regeln/transfer-mitte.md). */
export const SOFORT_KAUF_AUFSCHLAG = 0.15;

/** Die Regel gilt fuer diesen Spielstand (Stempel „neu“). */
export function transferMitteAktiv(gameState: GameState): boolean {
  return transferMitteFuer(gameState) === "neu";
}

/** Der letzte Spieltag der ersten Saisonhaelfte (Anzahl der Spieltage durch zwei, abgerundet); `null` bei zu kurzer Saison. */
export function mittelSpieltagNummer(gameState: Pick<GameState, "season">): number | null {
  const anzahl = gameState.season.matchdayIds?.length ?? 0;
  if (anzahl < 4) return null;
  return Math.floor(anzahl / 2);
}

function hatErgebnisFuerAktuellenSpieltag(gameState: GameState): boolean {
  return (gameState.seasonState.matchdayResults ?? []).some(
    (result) => result.seasonId === gameState.season.id && result.matchdayId === gameState.matchdayState.matchdayId,
  );
}

/** Ist gerade das Fenster zur Saisonmitte offen? (Stempel „neu“, Spieltag mitte+1 steht an, noch nichts gewertet.) */
export function istMittelFensterOffen(gameState: GameState): boolean {
  if (!transferMitteAktiv(gameState)) return false;
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null) return false;
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return false;
  if ((gameState.season.currentMatchday ?? 1) !== mitte + 1) return false;
  if (gameState.matchdayState.status === "resolved") return false;
  return !hatErgebnisFuerAktuellenSpieltag(gameState);
}

/**
 * Darf ein Spieler gerade SOFORT (mit Abschlag) verkauft werden, obwohl kein Fenster offen ist? Nur in der laufenden Saison
 * (`season_active`) mit dem Stempel; in den Saisonende-Stationen ist ohnehin offen, vor Spieltag 1 und zur Mitte auch.
 */
export function sofortVerkaufMoeglich(gameState: GameState): boolean {
  if (!transferMitteAktiv(gameState)) return false;
  return (gameState.gamePhase ?? "season_active") === "season_active";
}
