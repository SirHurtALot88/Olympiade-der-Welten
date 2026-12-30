/**
 * NUR NEUE SPIELE (29.12., feste Regel „neue Regeln nur fuer neue Spiele"): nur der Weg „neues Spiel" setzt die Marke `ursprung: "neu"` am
 * Regel-Stempel. Ohne die Marke bleibt ein Spielstand unveraendert (kein Stempel, alte Regel). Die Marke wandert mit jedem Stempel weiter.
 */
type Stand = { seasonState?: unknown } | null | undefined;

const stempelVon = (gameState: Stand, feld: string) =>
  (gameState?.seasonState as Record<string, { ursprung?: string } | null | undefined> | undefined)?.[feld];

export function istNeuesSpielMit(gameState: Stand, feld: string): boolean {
  return stempelVon(gameState, feld)?.ursprung === "neu";
}

function markiere<T extends { seasonState?: unknown }>(gameState: T, feld: string): T {
  const stempel = stempelVon(gameState, feld);
  if (!stempel || stempel.ursprung === "neu") return gameState;
  return { ...gameState, seasonState: { ...(gameState.seasonState as object), [feld]: { ...stempel, ursprung: "neu" } } };
}

/** NEUES SPIEL: stempeln und, wenn der Schalter die neue Regel will, markieren. */
export function stempleNeuesSpielMarke<T extends { seasonState?: unknown }>(gameState: T, feld: string, stemple: (g: T) => T, neu: boolean): T {
  if (!gameState?.seasonState) return gameState;
  const stand = stemple(gameState);
  return neu ? markiere(stand, feld) : stand;
}

/** LADEN, SAISONWECHSEL, SPIELTAG: nur ein als neu angelegtes Spiel wird fortgeschrieben. */
export function stempleNurNeueSpiele<T extends { seasonState?: unknown }>(gameState: T, feld: string, stemple: (g: T) => T): T {
  return istNeuesSpielMit(gameState, feld) ? markiere(stemple(gameState), feld) : gameState;
}
