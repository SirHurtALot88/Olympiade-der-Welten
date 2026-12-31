/**
 * TRANSFERLISTE, KI-SEITE (TL1, 19.12.): im Spieltagsabschluss tragen die KI-Teams ihre Ueberzaehligen ein (Regel `kiTransferlisteAbschluss`).
 * Nie beim Klick; ohne aktive Regel ein No-Op ohne Schreiben. Ein Fehler kippt den bereits persistierten Spieltagswechsel nicht (Aufrufer faengt ab).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheListenStimmung, listenReaktion } from "@/lib/market/listen-reaktion";
import { aufstandAktiv, wortfuehrerVon } from "@/lib/morale/liste-aufstand";
import { kiHaeltWort } from "@/lib/morale/versprechen-kern";
import { kiMarktListeAbschluss, kiMarktListeGilt } from "@/lib/market/ki-markt-liste";
import { alleTransferlisten, kiTransferlisteAbschluss } from "@/lib/market/transferliste";
import type { PersistenceService } from "@/lib/persistence/types";

/**
 * LISTE_AUFSTAND: ein KI-Klub mit worttreuem Sportchef setzt keinen Rebellen NEU auf die Liste, nur weil er ueberzaehlig ist. Wer im letzten
 * Vertragsjahr steht, als Fehlkauf oder aus Geldnot geht, kommt trotzdem drauf.
 */
export function ohneUeberfluessigenAerger(vorher: GameState, nachher: GameState): GameState {
  if (vorher === nachher || !aufstandAktiv(nachher)) return nachher;
  const alt = new Set(alleTransferlisten(vorher).map((e) => `${e.teamId}|${e.playerId}`));
  const liste = nachher.seasonState.transferliste ?? [];
  const bleibt = liste.filter((e) => {
    if (e.quelle !== "ki" || e.grund !== "ueberzaehlig" || alt.has(`${e.teamId}|${e.playerId}`) || !kiHaeltWort(nachher, e.teamId, e.playerId)) return true;
    const reaktion = listenReaktion(vorher, e.teamId, e.playerId);
    return !reaktion || wortfuehrerVon(vorher, e.teamId, e.playerId, reaktion)?.typ !== "rebell";
  });
  return bleibt.length === liste.length ? nachher : { ...nachher, seasonState: { ...nachher.seasonState, transferliste: bleibt } };
}

export function fuehreKiTransferlisteAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  const matchdayId = save.gameState.matchdayState.matchdayId ?? null;
  // KI_MARKT_LISTE (neue Spiele): alle 200 Klubs mit Grund und Preis; sonst die alte Wunschliste unserer KI-Klubs.
  const abschluss = kiMarktListeGilt(save.gameState, matchdayId) ? kiMarktListeAbschluss : kiTransferlisteAbschluss;
  const nachher = bucheListenStimmung(save.gameState, ohneUeberfluessigenAerger(save.gameState, abschluss(save.gameState, matchdayId)));
  if (nachher === save.gameState) return false;
  input.persistence.saveSingleplayerState(input.saveId, nachher, { status: save.status });
  return true;
}
