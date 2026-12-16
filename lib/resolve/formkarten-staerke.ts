/**
 * REGEL FORMKARTEN_STAERKE (16.12., docs/design/formkarten-staerke-16-12.md).
 *
 * Chris 16.12.: „moment ne +4 karte soll +4 geben und +8 bei passender farbe das ist auch immer noch so! bitte anpassen und
 * im schnitt oder median sollten ja eher 50% der karten positiv und 50% negativ sein“.
 *   "neu"  Karte gibt ihren vollen Wert (+4 -> +4, passende Disziplinfarbe +8, Traeger +2 dazu); die KI legt ihre Minuskarten
 *          gleichmaessig ueber die Saison (`minusVerteilen`), damit nicht schon nach wenigen Spieltagen fast nur Minus gespielt wird.
 *   "alt"  halber Wert (Farbregel 18.11.), Minuskarten auf die billigsten fruehen Plaetze.
 * Nur Battle-Spielstaende. Abfrage nur ueber `resolveFormMoralRegeln(env, gameState, matchdayId).staerke`, nie ueber die Variable.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.formkartenStaerke`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_FORMKARTEN_STAERKE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type FormkartenStaerke = "alt" | "neu";

export type FormkartenStaerkeWechsel = RegelWechsel<FormkartenStaerke>;

export type FormkartenStaerkeStempel = RegelStempel<FormkartenStaerke>;

export const FORMKARTEN_STAERKE_VORGABE: FormkartenStaerke = "neu";

const kern = definiereRegelStempel<FormkartenStaerke>({
  feld: "formkartenStaerke",
  envName: "OLY_FORMKARTEN_STAERKE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: FORMKARTEN_STAERKE_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const formkartenStaerkeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function formkartenStaerkeStempelNachLaden(gameState: RegelStempelQuelle, schalter: FormkartenStaerke = formkartenStaerkeSchalter()): FormkartenStaerkeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.formkartenStaerke`. Rein und idempotent. */
export function stempleFormkartenStaerke<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function formkartenStaerkeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): FormkartenStaerke {
  return kern.fuer(gameState, matchdayId);
}
