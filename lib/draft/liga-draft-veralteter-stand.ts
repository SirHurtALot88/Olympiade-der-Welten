/**
 * VERALTETER BROWSER-STAND IM DRAFT (31.12.): Das volle Speichern der Seite (`PUT /api/singleplayer-state`) kann einen Stand von vor dem
 * letzten Draft-Schritt schicken, mit inzwischen nachgezogener Versionsnummer. Es überschrieb dann Startwahl und Picks. Solange der Server
 * beim Draft weiter ist als der Browser, gilt das Speichern als Konflikt und die Seite lädt neu.
 */
import { ligaDraftDieserSaison } from "@/lib/draft/liga-draft-modell";
import type { GameState } from "@/lib/data/olyDataTypes";

export function browserStandHinterDraft(client: GameState, server: GameState): boolean {
  const serverDraft = ligaDraftDieserSaison(server);
  if (!serverDraft) return false;
  const clientDraft = ligaDraftDieserSaison(client);
  if (!clientDraft) return true;
  if (Date.parse(serverDraft.aktualisiertAm) > Date.parse(clientDraft.aktualisiertAm)) return true;
  // Die Verpflichtung steht kurz vor dem Draft-Eintrag im Spielstand: im laufenden Draft zählt auch ein fehlender Kaderplatz.
  return serverDraft.status !== "fertig" && server.rosters.length > client.rosters.length;
}

/**
 * Dasselbe außerhalb des Drafts: die Transfer-Historie wächst nur (Kauf, Verkauf, KI-Handel, Ausland) und fährt vollständig zum Browser.
 * Fehlt ihm ein Eintrag des Servers, stammen seine Kader und Verträge von vor diesem Wechsel.
 */
export function browserStandFehltTransfer(client: GameState, server: GameState): boolean {
  if (client.season.id !== server.season.id) return true;
  const bekannt = new Set((client.transferHistory ?? []).map((eintrag) => eintrag.id));
  return (server.transferHistory ?? []).some((eintrag) => !bekannt.has(eintrag.id));
}
