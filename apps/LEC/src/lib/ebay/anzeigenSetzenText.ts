/** Rein (ohne Server-Abhängigkeiten): Zusammenfassung eines Setz-Laufs für Karte, Protokoll und Morgenbericht. */
export interface SetzZaehler {
  gesetzt: number;
  aktualisiert: number;
  verschoben: number;
  unveraendert: number;
  blockiert: number;
  /** Fehlt in älteren gespeicherten Ergebnissen. */
  beendet?: number;
  fehler: number;
  abweichungen: number;
}

export function zusammenfassung(e: { zaehler: SetzZaehler; trocken?: boolean }): string {
  const z = e.zaehler;
  const t = [`${z.gesetzt} ${e.trocken ? "neu anzulegen" : "neu gesetzt"}`, `${z.aktualisiert} ${e.trocken ? "zu ändern" : "geändert"}`, `${z.verschoben} ${e.trocken ? "zu verschieben" : "verschoben"}`, `${z.unveraendert} unverändert`, `${z.blockiert} blockiert`];
  if (z.beendet) t.push(`${z.beendet} beendet, übersprungen`);
  if (z.fehler) t.push(`${z.fehler} Fehler`);
  if (z.abweichungen) t.push(`${z.abweichungen} Abweichungen beim Rücklesen`);
  return t.join(", ");
}
