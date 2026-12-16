/** Edge-taugliche Hilfen (kein node:crypto), von der Middleware genutzt. */

/** Kennung vorne am Klartext, damit man ihn von anderen Schlüsseln unterscheiden kann. */
export const AGENT_TOKEN_PREFIX = "lecagent_";

/** Token aus `Authorization: Bearer lecagent_…`; nur dieser Weg, nie aus der Adresse (landet sonst in Protokollen). */
export function agentTokenAusKopf(authorization: string | null | undefined): string | null {
  const m = authorization?.match(/^Bearer\s+(lecagent_\S+)$/i);
  return m ? m[1] : null;
}

/** Wo ein Agent-Token überhaupt gilt: nur lesen (GET/HEAD) und nur unter /api, nie Anmeldung und Verwaltung der Schlüssel. */
export function agentZugangErlaubt(method: string, pathname: string): boolean {
  if (method !== "GET" && method !== "HEAD") return false;
  if (!pathname.startsWith("/api/")) return false;
  const gesperrt = ["/api/auth", "/api/agent-token", "/api/widget-schluessel"];
  return !gesperrt.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
