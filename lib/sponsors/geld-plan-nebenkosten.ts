/**
 * GELD_PLAN_KOSTEN (26.12., Doku `docs/regeln/geld-rest.md`): die Kosten einer abgeschlossenen Saison, die die Geldregel sonst nicht kennt: Kreditzinsen,
 * Gebaeude-Wartung, Ereignisse, Behandlung und Strafzinsen auf ein Minus. Aus denselben Zeilen wie der Kontoauszug (gezeigt = gebucht).
 *
 * `strafe_einbehalt` (Karten-Geldstrafe, die der Spieler zahlt) ist positiv und senkt die Nebenkosten: das Geld haette sonst als Gehalt
 * das Spiel verlassen, so bleibt die Kassensumme im Plan.
 *
 * Zinsen zaehlen nur, soweit sie das Spiel verlassen (Bank): Zinsen an einen verleihenden Klub bleiben in der Kassensumme.
 * Vor dem Saisonwechsel aufrufen: das Ereignisbuch wird beim Wechsel gekuerzt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildKontoauszuege, type KontoauszugArt } from "@/lib/finance/kontoauszug";

const ARTEN: ReadonlySet<KontoauszugArt> = new Set<KontoauszugArt>(["gebaeude_wartung", "ereignis", "marketing_aktion", "vorschuss_rate", "leiden_behandlung_spieltag", "strafzins_spieltag", "strafe_einbehalt"]);

/** Nebenkosten beider Ligen in C (positiv = Geld ist abgeflossen). */
export function geldNebenkostenDerSaison(gameState: GameState, seasonId: string): number {
  let summe = 0;
  for (const auszug of buildKontoauszuege(gameState, seasonId).values()) {
    for (const zeile of auszug.zeilen) if (ARTEN.has(zeile.art)) summe -= zeile.betrag;
  }
  const anKlubs = new Set((gameState.seasonState.loans ?? []).filter((l) => l.lenderType === "team").map((l) => l.loanId));
  for (const buchung of gameState.seasonState.spieltagFinanzen ?? []) {
    if (buchung.seasonId !== seasonId) continue;
    for (const posten of buchung.kredit ?? []) if (!anKlubs.has(posten.loanId)) summe += posten.zins;
  }
  return Math.round(summe * 10) / 10;
}
