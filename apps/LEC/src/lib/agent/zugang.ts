/** Edge-taugliche Hilfen (kein node:crypto), von der Middleware genutzt. */

/** Kennung vorne am Klartext, damit man ihn von anderen Schlüsseln unterscheiden kann. */
export const AGENT_TOKEN_PREFIX = "lecagent_";

/** Token aus `Authorization: Bearer lecagent_…`; nur dieser Weg, nie aus der Adresse (landet sonst in Protokollen). */
export function agentTokenAusKopf(authorization: string | null | undefined): string | null {
  const m = authorization?.match(/^Bearer\s+(lecagent_\S+)$/i);
  return m ? m[1] : null;
}

/** Der einzige Schreibweg des Agenten (Chris 27.12.2026): Entwürfe für neue eBay-Angebote anlegen. Prüfen, Ändern, Freigeben, Einstellen gehen nur mit Anmeldung. */
export const AGENT_SCHREIBWEG = "/api/einstellen/entwuerfe";

/** Wo ein Agent-Token überhaupt gilt: nur lesen (GET/HEAD) und nur unter /api, nie Anmeldung und Verwaltung der Schlüssel; Ausnahme: Entwürfe anlegen. */
export function agentZugangErlaubt(method: string, pathname: string): boolean {
  if (method === "POST" && pathname === AGENT_SCHREIBWEG) return true;
  if (method !== "GET" && method !== "HEAD") return false;
  if (!pathname.startsWith("/api/")) return false;
  const gesperrt = ["/api/auth", "/api/agent-token", "/api/widget-schluessel", "/api/tax/vouchers/file"];
  return !gesperrt.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
