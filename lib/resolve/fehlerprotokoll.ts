/**
 * Schalter fuers automatische Fehlerprotokoll (Audit-Punkt 23).
 *
 * Standard: im Produktionsbau AN, lokal (`npm run dev`) und im Test AUS — sonst committet und pusht
 * jeder Entwicklungsfehler eine Meldung nach `bug-reports`, genau das, was die CLAUDE.md fuer den
 * lokalen Dev-Server ausschliesst. `OLY_FEHLERPROTOKOLL=aus` schaltet es auch auf dem Server ab,
 * `=an` erzwingt es (Messlaeufe). Nur Server; der Browser fragt nicht selbst, der Server antwortet.
 */
export function fehlerprotokollAktiv(): boolean {
  const wert = (process.env.OLY_FEHLERPROTOKOLL ?? "").trim().toLowerCase();
  if (wert === "aus") return false;
  if (wert === "an") return true;
  if (process.env.VITEST) return false;
  return process.env.NODE_ENV === "production";
}
