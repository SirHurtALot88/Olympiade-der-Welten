/**
 * AUSGABEN DER SPIELERLISTE (26.12., docs/regeln/spieler-ausgaben.md): ein Spielstand behaelt die Spieler, mit denen er begonnen
 * hat; neue Spiele nehmen die neueste Liste (`loadImportedPlayerStats`). Der Spielstand traegt seine Spieler selbst
 * (lib/persistence/save-repository.ts), der gemeinsame Katalog in der Datenbank aendert daran nichts.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

/** Nummer der Ausgabe, mit der ein neues Spiel beginnt. Zaehlt hoch, wenn eine neue Ausgabe freigeschaltet wird. */
export const SPIELER_AUSGABE_AKTUELL = 1;

/** Spielstaende ohne Stempel sind vor der Einfuehrung der Ausgaben begonnen worden, also mit Ausgabe 1. */
export function spielerAusgabeFuer(gameState: Pick<GameState, "seasonState">): number {
  return gameState.seasonState.spielerAusgabe ?? 1;
}
