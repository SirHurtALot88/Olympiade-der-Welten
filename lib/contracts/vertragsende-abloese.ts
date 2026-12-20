import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { istDraftPickFestkonditionen } from "@/lib/contracts/verlaengerung-in-saison";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";

/**
 * VERTRAGSENDE IST ABLÖSEFREI (Scheibe W1, Stempel `geldKreislauf`, Chris 20.12.): wer am Vertragsende geht, bringt dem Klub 0 statt Verkaufswert.
 * Einzige Ausnahme ist der erste Vertrag aus dem Saison-1-Draft (`istDraftPickFestkonditionen`): er bringt am Ende von Saison 1 noch seinen Wert.
 * EINE Frage für Buchung (`buildContractExitValue`), Auslauf-Tabelle (`contract-negotiation-preview`) und alles, was daraus liest.
 */
export function vertragsendeBringtAbloese(gameState: GameState, entry: Pick<RosterEntry, "teamId" | "playerId"> & Partial<Pick<RosterEntry, "draftPickS1">> | null): boolean {
  if (geldKreislaufFuer(gameState) !== "neu") return true;
  if (!entry) return false;
  return istDraftPickFestkonditionen(gameState, entry);
}
