/**
 * ZEITFAHREN AUF DER ECHTEN KARTE (22.12., Doku docs/design/zeitfahren-echte-karte-22-12.md).
 *
 * BEFUND: In der Rundfahrt rechnete die Buchung (Node, ohne Kulisse) auf einer festen Strecke von 126 m, die sichtbare Arena auf der gemalten Karte (238 bis 276 m).
 * Windschatten, Gruppen und Kontakte liefen anders: die Arena zeigte andere Punkte als gebucht, in einem von drei Testrennen einen anderen Sieger.
 *
 * WAS DIE REGEL TUT (nur Rundfahrt): Buchung und Arena rechnen auf derselben Karte (Weglaenge, Wegverlauf, Hoehen), egal welche Ansicht laeuft. Die Karte haengt
 * nur am Saat-Wert des Rennens, Etappe und Gebiet. Die Regel schliesst die echte Naehe (zeitfahren-kontakt-naehe) ein: Kontakte zaehlen in Metern derselben Karte.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.zeitfahrenEchteKarte`, Wechselliste); gebuchte Spieltage behalten ihren Wert.
 * AB WANN: neues Spiel ab Saison 1, ein laufender Spielstand ab dem NAECHSTEN noch nicht gewerteten Spieltag.
 *
 * SCHALTER `OLY_ZEITFAHREN_KARTE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort"                      NOTBREMSE: jeder Rechenweg rechnet sofort wie vorher (auch gestempelte Spiele)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { zeitfahrenRundfahrtFuer } from "@/lib/resolve/zeitfahren-rundfahrt";

export type ZeitfahrenEchteKarte = "alt" | "neu";

export type ZeitfahrenEchteKarteWechsel = RegelWechsel<ZeitfahrenEchteKarte>;

export type ZeitfahrenEchteKarteStempel = RegelStempel<ZeitfahrenEchteKarte>;

export const ZEITFAHREN_ECHTE_KARTE_VORGABE: ZeitfahrenEchteKarte = "neu";

const kern = definiereRegelStempel<ZeitfahrenEchteKarte>({
  feld: "zeitfahrenEchteKarte",
  envName: "OLY_ZEITFAHREN_KARTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZEITFAHREN_ECHTE_KARTE_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zeitfahrenEchteKarteSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function zeitfahrenEchteKarteStempelNachLaden(gameState: RegelStempelQuelle, schalter: ZeitfahrenEchteKarte = zeitfahrenEchteKarteSchalter()): ZeitfahrenEchteKarteStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.zeitfahrenEchteKarte`. Rein und idempotent. */
export function stempleZeitfahrenEchteKarte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE `OLY_ZEITFAHREN_KARTE=aus-sofort`: die einzige Stelle, die den Prozess fragt. */
export function zeitfahrenEchteKarteNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZEITFAHREN_KARTE"] ?? process.env["OLY_ZEITFAHREN_KARTE"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function zeitfahrenEchteKarteFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ZeitfahrenEchteKarte {
  if (zeitfahrenEchteKarteNotbremse()) return "alt";
  return kern.fuer(gameState, matchdayId);
}

/** Der Umschlag-Teil: `{ zeitfahrenKarte: "echt" }` nur wenn der Stempel an ist UND der Spieltag eine Rundfahrt ist; jeder andere Umschlag bleibt byte-gleich. Der Motor liest das Feld in 61-12 (`zfKaFlag`). */
export function zeitfahrenEchteKarteUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { zeitfahrenKarte?: "echt" } {
  if (zeitfahrenRundfahrtFuer(gameState, matchdayId) !== "rundfahrt") return {};
  return zeitfahrenEchteKarteFuer(gameState, matchdayId) === "neu" ? { zeitfahrenKarte: "echt" } : {};
}
