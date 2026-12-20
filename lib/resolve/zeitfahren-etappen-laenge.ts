/**
 * ZEITFAHREN-ETAPPEN-LAENGE (20.12., Doku docs/design/zeitfahren-etappen-laenge-20-12.md).
 *
 * ANLASS: Sichtung Runde 3 (19.12.), Mangel Z1: in der Rundfahrt endet die Zeitfahr-Etappe mit einer Siegerzeit von 0:14 gegen 0:49 in den Feld-Etappen.
 * Ein 14-Sekunden-Rennen traegt keine Ausdauer-Wertung; Chris (14.12.): „1 Minute je Etappe ist zu knapp, Ausdauer soll Zeit haben zu wirken“.
 *
 * WAS DIE REGEL TUT (nur Rundfahrt mit Strecken-Abschnitten): die Strecke der Zeitfahr-Etappe ist 2,5-mal so lang (Motor 61-12, `zfRfStrecke`). Puste-Verbrauch und
 * -Erholung je Meter bleiben (64-02 teilt durch den Streckenfaktor), Einzelstart-Abstand und Feld-Etappen bleiben unveraendert. Siegerzeit dann etwa 0:35 statt
 * 0:14, die Etappe dauert im Bild gut anderthalb statt einer Minute; die Rundfahrt bleibt unter der Obergrenze 6:30 (Rundfahrt-Doku Abschnitt 10).
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.zeitfahrenEtappenLaenge`, Wechselliste), gesetzt beim Anlegen eines Spiels und beim
 * Saisonwechsel; die Lade-Migration holt alte Staende nach. Sie wirkt NUR zusammen mit der Zeitfahren-Rundfahrt (`zeitfahrenRundfahrt` = "rundfahrt");
 * ohne sie bleibt der Kader-Umschlag byte-gleich.
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`).
 *
 * SCHALTER `OLY_ZEITFAHREN_ETAPPEN_LAENGE` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   wie heute, kurze Zeitfahr-Etappe (Standard im Code)
 *   "neu" | "an" | "lang"                            neue Saisons mit der langen Zeitfahr-Etappe (ab dem naechsten Saisonwechsel)
 *   "aus-sofort"                                     NOTBREMSE: jeder Rechenweg rechnet sofort wieder die kurze Etappe (auch gestempelte Spiele)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { zeitfahrenRundfahrtFuer } from "@/lib/resolve/zeitfahren-rundfahrt";

export type ZeitfahrenEtappenLaenge = "alt" | "neu";

export type ZeitfahrenEtappenLaengeWechsel = RegelWechsel<ZeitfahrenEtappenLaenge>;

export type ZeitfahrenEtappenLaengeStempel = RegelStempel<ZeitfahrenEtappenLaenge>;

export const ZEITFAHREN_ETAPPEN_LAENGE_VORGABE: ZeitfahrenEtappenLaenge = "alt";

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

/** NOTBREMSE `OLY_ZEITFAHREN_ETAPPEN_LAENGE=aus-sofort`: die einzige Stelle, die den Prozess fragt (wie `zeitfahrenEtappenProfilNotbremse`). */
export function zeitfahrenEtappenLaengeNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZEITFAHREN_ETAPPEN_LAENGE"] ?? process.env["OLY_ZEITFAHREN_ETAPPEN_LAENGE"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function zeitfahrenEtappenLaengeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ZeitfahrenEtappenLaenge {
  if (zeitfahrenEtappenLaengeNotbremse()) return "alt";
  return kern.fuer(gameState, matchdayId);
}

/**
 * Der Umschlag-Teil: `{ zeitfahrenEtappenLaenge: "lang" }` nur wenn der Stempel an ist UND der Spieltag eine Rundfahrt ist -- jeder andere Umschlag
 * bleibt byte-gleich. Der Motor liest das Feld in 61-12 (`zfElAn`).
 */
export function zeitfahrenEtappenLaengeUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { zeitfahrenEtappenLaenge?: "lang" } {
  if (zeitfahrenRundfahrtFuer(gameState, matchdayId) !== "rundfahrt") return {};
  return zeitfahrenEtappenLaengeFuer(gameState, matchdayId) === "neu" ? { zeitfahrenEtappenLaenge: "lang" } : {};
}
