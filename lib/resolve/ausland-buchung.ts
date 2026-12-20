/**
 * REGEL AUSLAND_BUCHUNG (20.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Gleiche Buchung fuer alle 200 Klubs“).
 *
 * Anlass: Chris 20.12.: „Das Wirtschaftssystem soll fuer alle Teams moeglichst gleich sein, mit einer Eingangs- und einer Ausgangsbuchung.“ Die Messung am
 * Rechenmodell (`/mnt/project-files/wirtschafts-benchmark/auslands-notkredite-20-12/bericht.md`) zeigte: schwache Auslandsligen nahmen 4,7 Notkredite je Saison, weil
 * ein Auslandsklub beim Aufruesten den Ersetzten in den freien Pool warf (Abfindung 0,5 x Restgehalt, Geld weg), waehrend unsere Teams ihn verkaufen.
 * "neu" = (1) ein ersetzter Auslandsspieler geht zuerst an einen anderen Klub, der ihn bezahlen kann (Ablöse, Kaeufer uebernimmt den Vertrag); nur ohne Kaeufer
 * bleibt der Pool mit Abfindung (letzter Weg). (2) Die Einnahmen der Auslandsklubs folgen wie bei uns einem Sponsor-Topf: Topf = Ligagehaelter (mit Bremse
 * +-6 % je Saison) nach Ruf verteilt, dazu ein fester Ueberschuss je Klub. "alt" = Pool mit Abfindung und freie Einnahmenformel.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandBuchung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLAND_BUCHUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandBuchung = "alt" | "neu";

export type AuslandBuchungWechsel = RegelWechsel<AuslandBuchung>;

export type AuslandBuchungStempel = RegelStempel<AuslandBuchung>;

export const AUSLAND_BUCHUNG_VORGABE: AuslandBuchung = "neu";

const kern = definiereRegelStempel<AuslandBuchung>({
  feld: "auslandBuchung",
  envName: "OLY_AUSLAND_BUCHUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_BUCHUNG_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandBuchungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandBuchungStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandBuchung = auslandBuchungSchalter()): AuslandBuchungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandBuchung`. Rein und idempotent. */
export function stempleAuslandBuchung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandBuchungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandBuchung {
  return kern.fuer(gameState, matchdayId);
}
