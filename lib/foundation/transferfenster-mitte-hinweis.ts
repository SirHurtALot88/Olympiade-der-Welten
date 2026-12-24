/**
 * FENSTER ZUR SAISONMITTE ANKÜNDIGEN (23.12., nur Anzeige): Startseite und Postfach sagen, dass das Fenster kommt bzw. offen ist und
 * mit welchem Spieltag es schließt. Die Regel selbst steht in `lib/market/transfer-mitte-fenster.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istMittelFensterOffen, mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";

export type MittelFensterHinweis = { offen: boolean; titel: string; satz: string };

/** `null`: kein Hinweis (Regel aus, andere Spieltage, Fenster schon zu). */
export function mittelFensterHinweis(gameState: GameState): MittelFensterHinweis | null {
  if (!transferMitteAktiv(gameState) || (gameState.gamePhase ?? "season_active") !== "season_active") return null;
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null) return null;
  const schluss = mitte + 1;
  if (istMittelFensterOffen(gameState)) {
    return {
      offen: true,
      titel: `Transferfenster offen bis Spieltag ${schluss}`,
      satz: `Kaufen und Verkaufen geht jetzt. Sobald Spieltag ${schluss} gewertet wird, schließt das Fenster.`,
    };
  }
  // Ein Spieltag Vorlauf: während Spieltag `mitte` läuft.
  if ((gameState.season.currentMatchday ?? 1) !== mitte) return null;
  return {
    offen: false,
    titel: `Transferfenster nach Spieltag ${mitte}`,
    satz: `Nach diesem Spieltag öffnet das Fenster zur Saisonmitte. Es schließt, sobald Spieltag ${schluss} gewertet wird.`,
  };
}
