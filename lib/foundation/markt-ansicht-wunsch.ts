/**
 * Ein Knopf anderswo will den Transfermarkt auf einem bestimmten Reiter öffnen (A8: „Noch einen Spieler anbieten“ → Verkauf).
 * Lebt nur bis zum nächsten Öffnen der Seite; ein gemerkter Seitenstand („Zurück“) geht vor.
 */
export type MarktReiterWunsch = "verkauf";

let wunsch: MarktReiterWunsch | null = null;

export function wuenscheMarktReiter(reiter: MarktReiterWunsch): void {
  wunsch = reiter;
}

export function leseMarktReiterWunsch(): MarktReiterWunsch | null {
  return wunsch;
}

export function vergissMarktReiterWunsch(): void {
  wunsch = null;
}
