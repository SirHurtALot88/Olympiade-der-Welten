/**
 * VOLLZUGS-TAKT der Marktrunden (`docs/regeln/ki-marktrunden.md`): ein Klick soll nicht beliebig viele Wechsel nacheinander buchen.
 * KEIN Deckel fürs Spiel: was abgemacht ist und über den Takt hinausgeht, bleibt „angenommen“ und geht im nächsten Schritt durch.
 * Geschäfte mit Menschen und bereits bezahlte Wechsel warten nie.
 */
let takt: { rest: number } | null = null;

export function mitVollzugsTakt<T>(wechselJeKlick: number | null, ablauf: () => T): T {
  const vorher = takt;
  takt = wechselJeKlick == null ? null : { rest: wechselJeKlick };
  try {
    return ablauf();
  } finally {
    takt = vorher;
  }
}

/** Ist der Takt dieses Klicks voll? */
export function vollzugsTaktVoll(): boolean {
  return takt != null && takt.rest <= 0;
}

export function zaehleVollzug(): void {
  if (takt) takt.rest -= 1;
}
