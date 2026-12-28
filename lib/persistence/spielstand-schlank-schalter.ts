/** Rückweg `OLY_SPIELSTAND_SCHLANK=aus` (nur Server), s. `spielstand-schlank.ts`. Eigene Datei ohne Abhängigkeiten. */
export function spielstandSchlankAktiv(env: Record<string, string | undefined> = process.env): boolean {
  return env.OLY_SPIELSTAND_SCHLANK?.trim().toLowerCase() !== "aus";
}
