/**
 * Welche Seiten eine Anmeldung brauchen (27.12.). `proxy.ts` prüft sie vor dem Rechnen; Seiten, die Spielstand-Daten
 * laden, prüfen zusätzlich selbst. Neue Seite unter `app/`: hier eintragen, sonst wird `tests/auth-seiten-schutz.test.ts` rot.
 */
const GESCHUETZT = /^\/(index|foundation|room|werkstatt|dev-arena)(?=$|[/.])/;

export function seiteBrauchtAnmeldung(pathname: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.OLY_AUTH_ENABLED !== "1") return false;
  const p = pathname.toLowerCase().replace(/\/{2,}/g, "/").replace(/(.)\/+$/, "$1");
  return p === "/" || GESCHUETZT.test(p);
}
