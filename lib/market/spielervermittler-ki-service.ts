/**
 * SPIELERVERMITTLER, KI-SEITE (19.12.): im Spieltagsabschluss schicken KI-Teams mit zu vollem Kader ihre Ueberzaehligen zum Vermittler
 * (`kiVermittlerAbschluss`). Nie beim Klick; ohne aktive Regel ein No-Op ohne Schreiben. Ein Fehler kippt den bereits persistierten
 * Spieltagswechsel nicht (Aufrufer faengt ab).
 */
import { kiVermittlerAbschluss } from "@/lib/market/spielervermittler";
import type { PersistenceService } from "@/lib/persistence/types";

export function fuehreKiVermittlerAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  const nachher = kiVermittlerAbschluss(save.gameState, save.gameState.matchdayState.matchdayId ?? null);
  if (nachher === save.gameState) return false;
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
