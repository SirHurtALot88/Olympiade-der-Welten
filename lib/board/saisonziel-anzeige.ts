/**
 * Wie ein Saisonziel im Saisonrückblick heißt. Reine Anzeige: an Status, Vertrauen und Buchung ändert sich nichts.
 *
 * Vor der Abrechnung ist alles, was weder erfüllt noch verfehlt ist, „offen“. Nach der Abrechnung darf nur noch „offen“ heißen,
 * was wirklich noch von einer Entscheidung abhängt:
 * - Sponsorziel: zählt, was dafür gebucht wurde (Sponsor-Buchung `…:topf:special`).
 * - Transfer-Bilanz: ein Urteil, kein Ziel. Das Wort steht schon in der Beschriftung.
 * - Lieblingsspieler: mit Stempel `lieblingZiel` zählt nur die Verlängerung; in der alten Regel heißt noch im Kader und kein Vertrag zu entscheiden „gehalten“.
 */
import { TRANSFER_BILANZ_ZIEL_ID } from "@/lib/board/transfer-bilanz-ziel";
import { lieblingZielNeuFuer } from "@/lib/board/liebling-ziel";
import { LIEBLING_ZIEL_ID, verlaengertDieseSaison } from "@/lib/board/vorstand-ziele-erweitert";
import { offeneVertragsentscheidungen } from "@/lib/contracts/vertragsentscheidung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { warBeiSaisonAbschlussImKader } from "@/lib/season/saison-abschluss-zeit";

export type SaisonzielAnzeige = { art: "erfuellt" | "verfehlt" | "offen" | "bewertet"; wort: string };

export type SaisonzielZeile = { objectiveId?: string | null; status: string; targetValue?: unknown };

const SPONSOR_ZIEL_ID = "sponsor-sterne-ziel";

export function saisonzielAnzeige(input: {
  gameState: GameState;
  teamId: string;
  row: SaisonzielZeile;
  abgerechnet: boolean;
}): SaisonzielAnzeige {
  const { gameState, teamId, row, abgerechnet } = input;
  if (row.status === "completed") return { art: "erfuellt", wort: "erfüllt" };
  if (row.status === "failed") return { art: "verfehlt", wort: "verfehlt" };
  if (!abgerechnet) return { art: "offen", wort: "offen" };

  if (row.objectiveId === SPONSOR_ZIEL_ID) {
    const buchung = (gameState.seasonState.sponsorPayoutLogs ?? []).find(
      (log) =>
        log.seasonId === gameState.season.id &&
        log.teamId === teamId &&
        log.phase === "season_end" &&
        Boolean(log.componentId?.endsWith(":topf:special")),
    );
    if (buchung) {
      return buchung.cashDelta > 0 ? { art: "erfuellt", wort: "erfüllt" } : { art: "verfehlt", wort: "verfehlt" };
    }
  }
  if (row.objectiveId === TRANSFER_BILANZ_ZIEL_ID) return { art: "bewertet", wort: "bewertet" };
  if (row.objectiveId === LIEBLING_ZIEL_ID) {
    // Die Spieler-Id steht im Ziel selbst (`targetValue`).
    const spielerId = typeof row.targetValue === "string" ? row.targetValue : null;
    // Verlängern-Ziel (24.12.): verlängert wäre „erfüllt“; was hier noch offen ist, wurde nicht verlängert.
    // Wer erst nach der Abrechnung unterschreibt, hat verlängert, gebucht wurde dafür nichts („bewertet“, nicht „erfüllt“).
    if (lieblingZielNeuFuer(gameState)) {
      return spielerId && verlaengertDieseSaison(gameState, teamId, spielerId) ? { art: "bewertet", wort: "verlängert" } : { art: "offen", wort: "nicht verlängert" };
    }
    // Gemessen am Saisonende: ein Verkauf im Saisonwechsel macht „gehalten“ nicht rückgängig.
    if (spielerId && warBeiSaisonAbschlussImKader(gameState, teamId, spielerId) && !offeneVertragsentscheidungen(gameState, teamId).some((offen) => offen.playerId === spielerId)) {
      return { art: "erfuellt", wort: "gehalten" };
    }
  }
  return { art: "offen", wort: "offen" };
}
