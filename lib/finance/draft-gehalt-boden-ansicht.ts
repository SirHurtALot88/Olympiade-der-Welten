/**
 * DRAFT_GEHALT_BODEN, Anzeige im laufenden Startdraft (Draft-Seite und Budget-Gespraech): nach dem Draft darf der Klub mindestens so viel Gehalt
 * zahlen, wie seine Draft-Spieler kosten. Die Zahl ist die Gehaltssumme bisher (am Draft-Ende dieselbe, die festgehalten und in den Finanzen genannt wird).
 * Bewusst keine Vorausrechnung: vor den letzten Picks steht das Budget nach dem Draft noch nicht fest.
 * `null`, wenn die Regel nicht gilt oder kein Startdraft laeuft.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istErsteSaison } from "@/lib/finance/draft-gehalt-boden";
import { draftGehaltBodenAktivFuer } from "@/lib/resolve/draft-gehalt-boden";

export function gehaltsbudgetNachDraft(gameState: GameState, teamId: string): number | null {
  const draft = gameState.seasonState?.ligaDraft;
  if (!draft || draft.status === "fertig" || !istErsteSaison(gameState) || !draftGehaltBodenAktivFuer(gameState)) return null;
  const gehaelter = gameState.rosters.filter((r) => r.teamId === teamId).reduce((summe, r) => summe + (r.salary ?? 0), 0);
  return Math.round(gehaelter * 100) / 100;
}

/** Der eine Satz fuer beide Stellen. */
export function nachDraftSatz(bisher: number, betrag: (wert: number) => string): string {
  return bisher > 0
    ? `Nach dem Draft darfst du mindestens ${betrag(bisher)} Gehalt je Saison zahlen, so viel kosten deine Draft-Spieler bisher.`
    : "Nach dem Draft darfst du mindestens so viel Gehalt je Saison zahlen, wie deine Draft-Spieler kosten.";
}
