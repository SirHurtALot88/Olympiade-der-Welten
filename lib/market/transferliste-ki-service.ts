/**
 * TRANSFERLISTE, KI-SEITE (TL1, 19.12.): im Spieltagsabschluss tragen die KI-Teams ihre Ueberzaehligen ein (Regel `kiTransferlisteAbschluss`).
 * Nie beim Klick; ohne aktive Regel ein No-Op ohne Schreiben. Ein Fehler kippt den bereits persistierten Spieltagswechsel nicht (Aufrufer faengt ab).
 */
import { bucheListenStimmung } from "@/lib/market/listen-reaktion";
import { kiTransferlisteAbschluss } from "@/lib/market/transferliste";
import type { PersistenceService } from "@/lib/persistence/types";

export function fuehreKiTransferlisteAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  const nachher = bucheListenStimmung(save.gameState, kiTransferlisteAbschluss(save.gameState, save.gameState.matchdayState.matchdayId ?? null));
  if (nachher === save.gameState) return false;
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
