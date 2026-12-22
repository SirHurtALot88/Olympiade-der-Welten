import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { istDraftPickFestkonditionen } from "@/lib/contracts/verlaengerung-in-saison";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { vertragsendeOhneGeldAktivFuer } from "@/lib/resolve/vertragsende-ohne-geld";

/**
 * VERTRAGSENDE IST ABLÖSEFREI (Scheibe W1, Stempel `geldKreislauf`, Chris 20.12.): wer am Vertragsende geht, bringt dem Klub 0 statt Verkaufswert.
 * Einzige Ausnahme ist der erste Vertrag aus dem Saison-1-Draft (`istDraftPickFestkonditionen`): er bringt am Ende von Saison 1 noch seinen Wert.
 * EINE Frage für Buchung (`buildContractExitValue`), Auslauf-Tabelle (`contract-negotiation-preview`) und alles, was daraus liest.
 * Stempel `vertragsendeOhneGeld` (22.12., nur neue Spiele): dann entfällt auch die Draft-Ausnahme, Vertragsende bringt immer 0.
 */
export function vertragsendeBringtAbloese(gameState: GameState, entry: Pick<RosterEntry, "teamId" | "playerId"> & Partial<Pick<RosterEntry, "draftPickS1">> | null): boolean {
  if (vertragsendeOhneGeldAktivFuer(gameState)) return false;
  if (geldKreislaufFuer(gameState) !== "neu") return true;
  if (!entry) return false;
  return istDraftPickFestkonditionen(gameState, entry);
}
