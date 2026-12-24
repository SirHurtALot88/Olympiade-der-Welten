/** Wohin es nach der Anmeldung zurückgehen darf: nur ein Raum-Pfad dieser App, nie eine fremde Adresse. */
export function einladungsZiel(wert: string | null | undefined): string | null {
  return wert && /^\/room\/[A-Za-z0-9-]{1,32}\/?$/.test(wert) ? wert : null;
}
