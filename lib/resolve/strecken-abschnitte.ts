/**
 * STRECKEN-ABSCHNITTE (14.12., Scheibe S1, docs/design/strecken-abschnitte-14-12.md, Konzept PR #2266).
 *
 * Chris 14.12., woertlich (Auszug): „Vielleicht muessen wir die Disziplin doch was laenger machen, damit auch Ausdauer Zeit hat zu wirken [...]
 * Vielleicht muesste man die Karten groesser machen." -- „Der Start [...] immer was breiter ist, dass dann bis zu 12 Leute auch dahin passen [...]
 * 6 Leute nebeneinander sein koennten und dann verengt sich das vielleicht auf den ersten Metern." -- „Die Startaufstellung [...] beide Teams
 * 3 Leute in der ersten Reihe und 3 Leute in der zweiten Reihe [...] je nachdem, wie man seine Aufstellung markiert."
 *
 * WAS S1 KANN (nur Rundfahrt): groessere Karte (104 x 72 statt 72 x 52), der Weg als Spuren (Start und Ziel 6 Spuren breit, danach Verengung auf 3),
 * Massenstart 6 x 2 und Einzelstart der Zeitfahr-Etappe nach den Aufstellungs-Slots. Abschnitte, Belaege, Engstellen, Koerpergroesse, Eis und Rollen
 * kommen in spaeteren Scheiben (Konzept Abschnitt 15).
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.streckenAbschnitte`, Wechselliste), gesetzt beim Anlegen eines Spiels und beim
 * Saisonwechsel; die Lade-Migration holt alte Staende nach. Sie wirkt NUR zusammen mit der Zeitfahren-Rundfahrt (`zeitfahrenRundfahrt` = "rundfahrt"):
 * ohne Rundfahrt-Satz bleibt der Kader-Umschlag byte-gleich.
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`). Der Stempel BLEIBT AUS,
 * bis die Abnahme steht.
 *
 * SCHALTER `OLY_STRECKEN_ABSCHNITTE` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   wie heute (Standard)
 *   "abschnitte" | "an" | "neu"                       neue Saisons mit groesserer Karte und breitem Start (ab dem naechsten Saisonwechsel)
 *   "aus-sofort"                                      NOTBREMSE: jeder Rechenweg faehrt sofort wieder wie heute (auch gestempelte Spiele)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { stempleZeitfahrenRundfahrt, zeitfahrenRundfahrtFuer } from "@/lib/resolve/zeitfahren-rundfahrt";
import { stempleZeitfahrenEtappenProfil } from "@/lib/resolve/zeitfahren-etappen-profil";
import { stempleZeitfahrenEtappenLaenge, zeitfahrenEtappenLaengeFuer } from "@/lib/resolve/zeitfahren-etappen-laenge";
import { stempleZeitfahrenEchteKarte } from "@/lib/resolve/zeitfahren-echte-karte";
import { stempleZeitfahrenKontaktNaehe } from "@/lib/resolve/zeitfahren-kontakt-naehe";

export type StreckenAbschnitte = "aus" | "abschnitte";

export type StreckenAbschnitteWechsel = RegelWechsel<StreckenAbschnitte>;

export type StreckenAbschnitteStempel = RegelStempel<StreckenAbschnitte>;

export const STRECKEN_ABSCHNITTE_VORGABE: StreckenAbschnitte = "aus";

const kern = definiereRegelStempel<StreckenAbschnitte>({
  feld: "streckenAbschnitte",
  envName: "OLY_STRECKEN_ABSCHNITTE",
  altWert: "aus",
  neuWert: "abschnitte",
  vorgabe: STRECKEN_ABSCHNITTE_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const streckenAbschnitteSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function streckenAbschnitteStempelNachLaden(gameState: RegelStempelQuelle, schalter: StreckenAbschnitte = streckenAbschnitteSchalter()): StreckenAbschnitteStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.streckenAbschnitte`. Rein und idempotent. */
export function stempleStreckenAbschnitte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/**
 * Die drei Stempel der Rundfahrt in EINEM Aufruf (neues Spiel, Saisonwechsel, Lade-Migration): erst `zeitfahrenRundfahrt`, dann `streckenAbschnitte`, dann
 * `zeitfahrenEtappenProfil` (19.12.).
 * Die drei Stempel-Ketten rufen nur diese Funktion; so bleibt die Reihenfolge an einer Stelle.
 */
export function stempleRundfahrtUndAbschnitte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleZeitfahrenEchteKarte(stempleZeitfahrenEtappenLaenge(stempleZeitfahrenKontaktNaehe(stempleZeitfahrenEtappenProfil(stempleStreckenAbschnitte(stempleZeitfahrenRundfahrt(gameState))))));
}

/**
 * NOTBREMSE `OLY_STRECKEN_ABSCHNITTE=aus-sofort`: die einzige Stelle, die den Prozess fragt (wie `zeitfahrenRundfahrtNotbremse`). Wirkt sofort fuer
 * jeden Spielstand; der Stempel bleibt gespeichert.
 */
export function streckenAbschnitteNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_STRECKEN_ABSCHNITTE"] ?? process.env["OLY_STRECKEN_ABSCHNITTE"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function streckenAbschnitteFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): StreckenAbschnitte {
  if (streckenAbschnitteNotbremse()) return "aus";
  return kern.fuer(gameState, matchdayId);
}

/**
 * Der Umschlag-Teil: `{ streckenAbschnitte: "abschnitte" }` nur wenn der Stempel an ist UND der Spieltag eine Rundfahrt ist -- jeder andere Umschlag
 * bleibt byte-gleich. Der Motor liest das Feld in 61-12 (`zfAbAn`).
 */
export function streckenAbschnitteUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { streckenAbschnitte?: "abschnitte"; zeitfahrenEtappenLaenge?: "neu" } {
  if (zeitfahrenRundfahrtFuer(gameState, matchdayId) !== "rundfahrt") return {};
  if (streckenAbschnitteFuer(gameState, matchdayId) !== "abschnitte") return {};
  // 20.12.: die Etappen-Laenge-Regel gilt nur zusammen mit den Abschnitten (Zahlen und Ziele rechnen mit der grossen Karte)
  return zeitfahrenEtappenLaengeFuer(gameState, matchdayId) === "neu" ? { streckenAbschnitte: "abschnitte", zeitfahrenEtappenLaenge: "neu" } : { streckenAbschnitte: "abschnitte" };
}
