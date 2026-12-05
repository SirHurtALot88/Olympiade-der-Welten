/**
 * Next-Hook fuer Fehler, die aus einer Route, einer Server-Komponente oder einer Aktion
 * ungefangen herausfallen (Audit-Punkt 23, `quelle: "auto-server"`). Die Routen mit eigenem
 * `catch` laufen ueber `koopSchreibkonfliktAntwort`; hier landet der Rest.
 */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { meldeServerFehler } = await import("@/lib/bug-report/auto-meldung");
  meldeServerFehler(error, { methode: request.method, route: request.path.split("?")[0] });
}
