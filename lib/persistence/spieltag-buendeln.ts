/** Tempo 24.12.: Abgabe und Buchung am Spieltag schreiben den Spielstand nur noch einmal. Rückweg `OLY_SPIELTAG_BUENDELN=aus`. */
export function spieltagBuendeln(env: Record<string, string | undefined> = process.env): boolean {
  return env.OLY_SPIELTAG_BUENDELN?.trim().toLowerCase() !== "aus";
}
