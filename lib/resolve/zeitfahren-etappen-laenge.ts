/**
 * REGEL ZEITFAHREN_ETAPPEN_LAENGE (20.12., docs/design/zeitfahren-etappen-laenge-20-12.md).
 *
 * Chris 19.12., woertlich (Auszug): „Hattest du nicht mal gesagt beim Zeitfahren, dass die Etappen gross genug sind, dass die locker 2 Minuten dauern?
 * [...] Und die Disziplin soll ja nicht 15 Sekunden dauern. Also die kurze, wenn es jetzt Zeitfahren ist, ist das 1 Minute bis 1,5, aber die anderen
 * sind eher 1,5 bis 2 Minuten.“ Dazu: Boden soll sich spuerbar auswirken (Matsch, Schnee, Kopfstein, Dirt), echte Bergetappe mit Vorteil fuer Bergfahrer,
 * Abfahrts-Etappe mit Start oben.
 *
 * WAS SIE TUT (nur Rundfahrt MIT Abschnitten, `streckenAbschnitte`): Etappen mit Siegerzeit Zeitfahren etwa 60 bis 75 s, Feld etwa 100 bis 110 s (HUD-Zeit),
 * schaerfere Kosten je Streckentyp (Berg, Abfahrt, Kopfstein, Dirt) und: ist die Spitze einer Feld-Etappe im Ziel, rechnet der Motor den Rest des Felds mit
 * denselben Schritten zu Ende (keine Wertungsaenderung, nur kein Warten auf die Letzten). Ohne den Stempel bleibt alles wie bisher.
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.zeitfahrenEtappenLaenge`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ZEITFAHREN_ETAPPEN_LAENGE` (Server):
 *   nicht gesetzt                     im Code "alt" (Server-compose setzt "neu")
 *   "neu" | "an"                      neue Regel
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort"                      NOTBREMSE: jeder Rechenweg faehrt sofort wie vorher (auch gestempelte Spiele)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ZeitfahrenEtappenLaenge = "alt" | "neu";

export type ZeitfahrenEtappenLaengeWechsel = RegelWechsel<ZeitfahrenEtappenLaenge>;

export type ZeitfahrenEtappenLaengeStempel = RegelStempel<ZeitfahrenEtappenLaenge>;

export const ZEITFAHREN_ETAPPEN_LAENGE_VORGABE: ZeitfahrenEtappenLaenge = "alt";   // wie streckenAbschnitte: im Code aus, der Server schaltet per compose ein

const kern = definiereRegelStempel<ZeitfahrenEtappenLaenge>({
  feld: "zeitfahrenEtappenLaenge",
  envName: "OLY_ZEITFAHREN_ETAPPEN_LAENGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZEITFAHREN_ETAPPEN_LAENGE_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zeitfahrenEtappenLaengeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function zeitfahrenEtappenLaengeStempelNachLaden(gameState: RegelStempelQuelle, schalter: ZeitfahrenEtappenLaenge = zeitfahrenEtappenLaengeSchalter()): ZeitfahrenEtappenLaengeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.zeitfahrenEtappenLaenge`. Rein und idempotent. */
export function stempleZeitfahrenEtappenLaenge<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE `OLY_ZEITFAHREN_ETAPPEN_LAENGE=aus-sofort`: die einzige Stelle, die den Prozess fragt. */
export function zeitfahrenEtappenLaengeNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZEITFAHREN_ETAPPEN_LAENGE"] ?? process.env["OLY_ZEITFAHREN_ETAPPEN_LAENGE"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function zeitfahrenEtappenLaengeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ZeitfahrenEtappenLaenge {
  if (zeitfahrenEtappenLaengeNotbremse()) return "alt";
  return kern.fuer(gameState, matchdayId);
}
