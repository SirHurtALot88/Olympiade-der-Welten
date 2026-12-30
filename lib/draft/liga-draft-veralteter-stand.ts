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
