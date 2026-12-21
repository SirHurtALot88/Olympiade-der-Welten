/**
 * VERHANDLUNG-ZAEHLER (21.12., Stempel `verhandlungSpielraum`): je Saison zaehlt der Spielstand mit, wie Verhandlungen zwischen Teams ausgehen (Angebote, Antworten, Annahmen, Gegenangebote,
 * letzte Angebote, Absagen, Scheitern). Grundlage fuer die spaetere Messung der Quoten (nur mit Chris' Ja), kein Einfluss auf die Wertung. Rein.
 */
import type { GameState, VerhandlungsZaehler } from "@/lib/data/olyDataTypes";

export type VerhandlungsEreignis = "angebot" | "angenommen" | "gegenangebot" | "letztes" | "abgelehnt" | "gescheitert";

const LEER = (seasonId: string): VerhandlungsZaehler => ({ seasonId, angebote: 0, runden: 0, angenommen: 0, gegenangebot: 0, letztes: 0, abgelehnt: 0, gescheitert: 0 });

/** Der Zaehler der laufenden Saison (leer, wenn es noch keinen gibt). */
export function verhandlungsZaehlerFuer(gameState: Pick<GameState, "season" | "seasonState">): VerhandlungsZaehler {
  return (gameState.seasonState?.verhandlungsZaehler ?? []).find((z) => z.seasonId === gameState.season.id) ?? LEER(gameState.season.id);
}

/** Zaehlt ein Ereignis in der laufenden Saison. `angebot` zaehlt einen neuen Vorgang, alles andere eine Antwort (Runde) plus die Art. Rein. */
export function zaehleVerhandlung<T extends Pick<GameState, "season" | "seasonState">>(gameState: T, ereignis: VerhandlungsEreignis): T {
  const alt = verhandlungsZaehlerFuer(gameState);
  const neu: VerhandlungsZaehler = ereignis === "angebot" ? { ...alt, angebote: alt.angebote + 1 } : { ...alt, runden: alt.runden + 1, [ereignis]: alt[ereignis] + 1 };
  const uebrige = (gameState.seasonState?.verhandlungsZaehler ?? []).filter((z) => z.seasonId !== gameState.season.id);
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungsZaehler: [...uebrige, neu] } };
}
