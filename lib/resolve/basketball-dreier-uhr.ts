/**
 * REGEL BASKETBALL_DREIER_UHR (07.12.): knapper Countdown im Basketball-Dreier-Shootout (Doku
 * docs/design/basketball-dreier-countdown-07-12.md, Motor arena-engine/32-02-basketball-dreier-shootout.js `bdDurchgangUhr`).
 *
 * Chris am 07.12., woertlich: „und beim shootout muss n knapper coutner runter laufen damit geschwindigkeit auch was bringt,
 * leute die genau schißeen aber langsam sind schaffen dann nicht alle bälle zb“ und „geschwindigkeit soll sich im movement etc
 * zeigen“. Neu: jeder Ball kostet Aufnehmen + Wurfvorbereitung + Abwurf, die Laufwege zwischen den Staendern kommen aus der
 * Geometrie und der Laufgeschwindigkeit (Tempo-Kanal); die 30 Sekunden reichen nur den schnellen Schuetzen fuer alle 22 Baelle,
 * der Rest bleibt liegen. Die Laufgeschwindigkeit auf dem Bildschirm ist dieselbe Zahl (gezeigt = gebucht).
 *
 * Die Regel wirkt nur, wenn das Spiel als Dreier-Shootout gezogen ist (Format-Varianten); sie reist dann im Kader-Umschlag als
 * `formatByDisciplineId.basketballDreierUhr = "knapp"` (`basketballDreierUhrUmschlag`). Fehlt das Feld (alte Regel oder
 * Mannschaftsspiel), rechnet der Motor den Dreier-Shootout wie am 29.11. (Umschlag und Eingabe-Hash byte-gleich).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.basketballDreierUhr`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_BASKETBALL_DREIER_UHR` (Server):
 *   nicht gesetzt | "neu" | "knapp"   knappe Uhr (Standard): neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Spieltag
 *   "alt" | "aus" | "0" | "false"     Rueckweg: ab dem naechsten gewerteten Spieltag wieder der Ablauf vom 29.11.
 *   "aus-sofort" | "alt-sofort"       Notbremse: dasselbe wie "alt" (der Kern wechselt ohnehin schon am naechsten Spieltag);
 *                                     eigenes Wort, damit es nicht als "neu" gelesen wird. Gebuchte Spieltage behalten ihre Regel.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type BasketballDreierUhr = "alt" | "neu";

export type BasketballDreierUhrWechsel = RegelWechsel<BasketballDreierUhr>;

export type BasketballDreierUhrStempel = RegelStempel<BasketballDreierUhr>;

export const BASKETBALL_DREIER_UHR_VORGABE: BasketballDreierUhr = "neu";

const kern = definiereRegelStempel<BasketballDreierUhr>({
  feld: "basketballDreierUhr",
  envName: "OLY_BASKETBALL_DREIER_UHR",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BASKETBALL_DREIER_UHR_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const basketballDreierUhrSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function basketballDreierUhrStempelNachLaden(gameState: RegelStempelQuelle, schalter: BasketballDreierUhr = basketballDreierUhrSchalter()): BasketballDreierUhrStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.basketballDreierUhr`. Rein und idempotent. */
export function stempleBasketballDreierUhr<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function basketballDreierUhrFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): BasketballDreierUhr {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Der Umschlag-Teil: `{ basketballDreierUhr: "knapp" }` nur, wenn das Spiel als Dreier-Shootout gezogen ist UND der Spieltag die
 * knappe Uhr spielt. Sonst leer -- ein Standard- oder Alt-Umschlag bleibt byte-gleich (Eingabe-Hash unveraendert).
 */
export function basketballDreierUhrUmschlag(
  gameState: RegelStempelQuelle,
  matchdayId: string | null | undefined,
  istDreier: boolean,
): { basketballDreierUhr?: "knapp" } {
  return istDreier && basketballDreierUhrFuer(gameState, matchdayId) === "neu" ? { basketballDreierUhr: "knapp" } : {};
}
