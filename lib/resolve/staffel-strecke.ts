/**
 * STAFFEL-STRECKE „GELAENDE“ (19.12./20.12., Grosse Staffel, arena-engine/84-06).
 *
 * Chris 19.12., woertlich: „wir haben ja bei der Staffel keine Hindernisse. Aber du kannst ja trotzdem verschiedenes Terrain machen, dass es nicht einfach
 * nur dieses Oval ist, wo die dann sinnlos rumrennen, sondern Terrain kann unterschiedlich sein, es kann auch bergauf, bergab gehen, also ein bisschen
 * Variation mal da reinbringen und dass auch die Strecke mal breiter, mal enger ist, dass da wirklich um Positionen gekaempft werden muss, dass wenn ein
 * Spieler von der Strecke abgedraengt wird, dass das zwar passieren kann, aber man abseits der Strecke halt deutlich langsamer dann ist und dass man halt
 * versuchen muss, sich da irgendwie zu behaupten.“
 *
 * WAS DIE REGEL TUT (nur das Rennen der Grossen Staffel, 5 bis 20 Teams; das alte Vierer-Rennen bleibt Zeichen fuer Zeichen gleich): Der Rundkurs bekommt je Rennen
 * (aus der Rennsaat) ein Profil: Steigung (bergauf bremst, bergab traegt), Belag mit Wirkung (fest, Kies, Schlamm, Sand), wechselnde Breite mit Engstellen
 * (das Feld muss sich zusammenschieben, Platz wird erkaempft), und abseits der Strecke (Abdraengen) laeuft man deutlich langsamer. Keine Hindernisse.
 * Abdraengen geschieht nur bei echter Naehe (Kontakt-Regler, hoechstens 1,4 m), mit Akteur und Ziel im Ereignis.
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.staffelStrecke`, Wechselliste der laufenden Saison); neues Spiel ab Saison 1, ein laufender
 * Spielstand ab dem NAECHSTEN Saisonwechsel, gebuchte Spieltage behalten ihre Regel. Sie reist im Umschlag `formatByDisciplineId.staffelStrecke` (Host,
 * Chromium-Runner, Node-Motor) und im Eingabe-Hash der Pod-Buchung der Staffel. Jeder Rechenweg fragt `staffelStreckeFuer`, nie `process.env`.
 *
 * SCHALTER `OLY_STAFFEL_STRECKE` (Server, compose + deploy/hetzner/.env):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   altes Rennen auf dem flachen Oval (Standard im Code)
 *   "gelaende" (alles andere)                          Rundkurs mit Steigung, Belag, Engstellen und Gelaende neben der Strecke
 *   "aus-sofort" | "alt-sofort"                        wie "alt" (Notbremsen-Wort)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StaffelStrecke = "alt" | "gelaende";

export type StaffelStreckeWechsel = RegelWechsel<StaffelStrecke>;

export type StaffelStreckeStempel = RegelStempel<StaffelStrecke>;

/** Standard im Code: AUS (wie staffelFormat); eingeschaltet wird mit `OLY_STAFFEL_STRECKE=gelaende` (compose). */
export const STAFFEL_STRECKE_VORGABE: StaffelStrecke = "alt";

const kern = definiereRegelStempel<StaffelStrecke>({
  feld: "staffelStrecke",
  envName: "OLY_STAFFEL_STRECKE",
  altWert: "alt",
  neuWert: "gelaende",
  vorgabe: STAFFEL_STRECKE_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  // In jedem Spielmodus stempeln: Spielplan, Buchung und Anzeige lesen die Regel in jedem Modus gleich.
  nurBattle: false,
});


/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const staffelStreckeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function staffelStreckeStempelNachLaden(gameState: RegelStempelQuelle, schalter: StaffelStrecke = staffelStreckeSchalter()): StaffelStreckeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.staffelStrecke`. Rein und idempotent. */
export function stempleStaffelStrecke<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function staffelStreckeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): StaffelStrecke {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt das Gelaende-Rennen laut Stempel an diesem Spieltag? */
export function staffelStreckeAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return staffelStreckeFuer(gameState, matchdayId) === "gelaende";
}

/** Der Umschlag-Teil: `{ staffelStrecke: "gelaende" }` nur unter dem Stempel -- jeder andere Umschlag und Hash bleibt byte-gleich. */
export function staffelStreckeUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { staffelStrecke?: "gelaende" } {
  return staffelStreckeAktivFuer(gameState, matchdayId) ? { staffelStrecke: "gelaende" } : {};
}
