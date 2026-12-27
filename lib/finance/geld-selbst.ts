/** Wer entscheidet ueber das Geld eines Teams? Eigene kleine Datei, damit Finanzseite und Kreditkern sie ohne Import-Kreis lesen. */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";

/** Menschliches Team, das Kaeufe, Verkaeufe und Vertraege selbst fuehrt (nicht an die KI delegiert). */
export function entscheidetUeberGeldSelbst(gameState: GameState, teamId: string): boolean {
  const kontrolle = getTeamControlSettings(gameState, teamId);
  return kontrolle?.controlMode === "manual" && !isBereichDelegiert(kontrolle, "transfers");
}

/** Legt die Bank diesem Team bei einem Minus nach dem Kauffenster ungefragt einen Kredit auf? (Stempel `abgangsRegeln`: Selbstentscheidern nicht.) */
export function bekommtPflichtkredit(gameState: GameState, teamId: string): boolean {
  return !(abgangsRegelnAktivFuer(gameState) && entscheidetUeberGeldSelbst(gameState, teamId));
}
