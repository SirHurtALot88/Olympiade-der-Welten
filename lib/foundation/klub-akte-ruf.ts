/**
 * Welchen Klub die Klub-Akte beim nächsten Öffnen zeigen soll (Postfach: jede Anruf-Meldung öffnet ihren eigenen Anruf).
 * Nur Anzeige, nur im Browser; `KlubAkteSeite` liest den Wunsch beim Aufbau und löscht ihn danach.
 */
let wunsch: string | null = null;

export function merkeKlubAkteWahl(teamId: string | null): void {
  wunsch = teamId;
}

export function gewuenschteKlubAkteWahl(): string | null {
  return wunsch;
}
