/**
 * FORMKARTEN-ABZUG SICHTBAR MACHEN (23.12., nur Anzeige): wer Minuskarten liegen lässt, verliert am Saisonende Punkte
 * (`applyFormCardPenaltyWithRerank`). Diese Datei sagt, wie viele das sind, und ob sie schon in den Punkten stecken.
 * Gerechnet wird mit demselben Audit wie die Buchung, es wird nichts neu entschieden.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildFormCardSeasonUsageAudit } from "@/lib/lineups/legacy-lineup-modifiers";

export type FormkartenAbzug = { punkte: number; karten: number; gebucht: boolean };

/** `null`: nichts liegen geblieben (oder keine Karte mit Strafpunkten). */
export function formkartenAbzugFuer(gameState: GameState, teamId: string | null | undefined): FormkartenAbzug | null {
  if (!teamId) return null;
  const seasonId = gameState.season.id;
  const zeile = buildFormCardSeasonUsageAudit(gameState, seasonId).rows.find((row) => row.teamId === teamId);
  if (!zeile || zeile.negativePenaltyPoints <= 0) return null;
  return {
    punkte: zeile.negativePenaltyPoints,
    karten: zeile.unusedNegativeCards,
    gebucht: (gameState.seasonState.formCardPenaltyAppliedSeasonIds ?? []).includes(seasonId),
  };
}

export function formkartenAbzugSatz({ punkte, karten, gebucht }: FormkartenAbzug): string {
  const p = `${punkte.toLocaleString("de-DE")} ${punkte === 1 ? "Punkt" : "Punkte"}`;
  const k = `${karten} ${karten === 1 ? "Minuskarte wurde" : "Minuskarten wurden"} nicht gespielt`;
  return gebucht ? `${p} Abzug: ${k}.` : `Bei der Saisonabrechnung werden noch ${p} abgezogen: ${k}.`;
}
