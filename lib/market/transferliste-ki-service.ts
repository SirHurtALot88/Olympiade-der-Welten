/**
 * TRANSFERLISTE, KI-SEITE (TL1, 19.12.): im Spieltagsabschluss tragen die KI-Teams ihre Ueberzaehligen ein (Regel `kiTransferlisteAbschluss`).
 * Nie beim Klick; ohne aktive Regel ein No-Op ohne Schreiben. Ein Fehler kippt den bereits persistierten Spieltagswechsel nicht (Aufrufer faengt ab).
 */
import { bucheListenStimmung } from "@/lib/market/listen-reaktion";
import { kiMarktListeAbschluss, kiMarktListeGilt } from "@/lib/market/ki-markt-liste";
import { kiTransferlisteAbschluss } from "@/lib/market/transferliste";
import type { PersistenceService } from "@/lib/persistence/types";

export function fuehreKiTransferlisteAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  const matchdayId = save.gameState.matchdayState.matchdayId ?? null;
  // KI_MARKT_LISTE (neue Spiele): alle 200 Klubs mit Grund und Preis; sonst die alte Wunschliste unserer KI-Klubs.
  const abschluss = kiMarktListeGilt(save.gameState, matchdayId) ? kiMarktListeAbschluss : kiTransferlisteAbschluss;
  const nachher = bucheListenStimmung(save.gameState, abschluss(save.gameState, matchdayId));
  if (nachher === save.gameState) return false;
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
