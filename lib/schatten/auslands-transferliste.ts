/**
 * TRANSFERLISTE UND AUSLAND (Chris 22.12., Doku `docs/regeln/transferliste.md`).
 *
 * Ein Mensch kann einem Auslandsklub keinen Spieler direkt anbieten. Der Weg ist die Transferliste: wer dort steht, bekommt ein Angebot
 * ueber die vorhandenen Auslandsangebote (`auslands-angebote.ts`: gleiche Kaeuferpruefung, gleiches Postfach, gleiche Ausfuehrung).
 * Fuer gelistete Spieler gelten die Grenzen gegen das Ausbluten nicht (nur die besten 35 Prozent, ein Verkauf je Team, Deckel der Liga),
 * denn der Verkauf ist gewollt. Geprueft wird weiter am Klub: Kasse, Kader, Passung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { alleTransferlisten, gueltigerWunschpreis, transferlisteAktiv } from "@/lib/market/transferliste";
import { kiMarktListeAktivFuer } from "@/lib/resolve/ki-markt-liste";

/** Bis zu diesem Vielfachen seiner eigenen Schaetzung zahlt ein Auslandsklub den Wunschpreis. */
export const AUSLAND_LISTE_MITGEHEN = 1.15;
/** Darueber bietet er nur noch seine Schaetzung; ueber diesem Vielfachen schreckt der Preis ab und er bietet gar nicht. */
export const AUSLAND_LISTE_ABSCHRECKEN = 1.5;

export type AuslandsListenEintrag = { wunschpreis: number | null };

/**
 * Die gelisteten Spieler (Spieler-Kennung), auf die sich Auslandsklubs melden: die von Menschen, deren Team selbst ueber Angebote entscheidet,
 * und mit `kiMarktListe` auch die unserer KI-Klubs (sie bieten an, um zu verkaufen).
 */
export function gelisteteFuerAusland(gameState: GameState, entscheidetMensch: (teamId: string) => boolean): Map<string, AuslandsListenEintrag> {
  const liste = new Map<string, AuslandsListenEintrag>();
  if (!(gameState.seasonState.transferliste?.length) || !transferlisteAktiv(gameState)) return liste;
  const kiListe = kiMarktListeAktivFuer(gameState);
  for (const e of alleTransferlisten(gameState)) {
    const vonMensch = e.quelle === "mensch" && entscheidetMensch(e.teamId);
    const vonKi = e.quelle === "ki" && kiListe && !istAuslandKlubId(e.teamId);
    if (!vonMensch && !vonKi) continue;
    liste.set(e.playerId, { wunschpreis: gueltigerWunschpreis(e.wunschpreis) });
  }
  return liste;
}

/** Was ein Klub bietet, der den Spieler selbst auf `eigen` schaetzt; `null` = der Wunschpreis ist ihm viel zu hoch. */
export function gebotAufListe(eigen: number, wunschpreis: number | null): number | null {
  if (wunschpreis == null) return eigen;
  if (wunschpreis <= eigen * AUSLAND_LISTE_MITGEHEN) return wunschpreis;
  return wunschpreis <= eigen * AUSLAND_LISTE_ABSCHRECKEN ? eigen : null;
}
