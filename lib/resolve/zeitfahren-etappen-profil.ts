/**
 * ZEITFAHREN-ETAPPEN-PROFIL (19.12., Scheibe nach PR #2580, Doku docs/design/zeitfahren-etappen-profil-19-12.md).
 *
 * Chris 19.12., woertlich: „und ich glaube in allen 3 rennen obwohl die unterschiedlich sein sollten von der beschaffenheit und von benoetigten skills
 * enden sie alle EXAKT mit den gleichen platzierungen -> das darf auch nicht so passieren.“
 *
 * BEFUND: in der Rundfahrt (61-12) haben alle drei Etappen dieselbe Staerke und dieselben Skill-Gewichte (BAHN_ART["time-trial"].rezept); der Streckentyp
 * verschiebt nur Kosten. Etappe 1 und 2 korrelieren mit rho 0,95, die Top 3 sind identisch.
 *
 * WAS DIE REGEL TUT (nur Rundfahrt): jede Etappe liest ihr eigenes Rezept. Die acht Subskills (ANTRITT, ENDTEMPO, TECHNIK, WENDIGKEIT, STEHEN, WUCHT, ROBUST,
 * GESPUER) mischen die Attribute je Streckentyp anders (flach: Speed und Power; bergig: Stamina und Power; Kopfstein: Dexterity und Awareness; Dirt:
 * Dexterity und Torment). Die Zahlen stehen als Tabelle in arena-engine/61-12 (`ZF_RF_PROFIL`), die Wirkung geht allein ueber `spurtWerte` (62-07): kein neuer
 * Wurf, kein neues Feld am Laeufer. Die Tabelle ist so gebaut, dass der Satz-Durchschnitt (flach 3, Kopfstein 2, bergig 2, Dirt 1, Klassik 1 von 9 Etappen) auf
 * das Basisrezept zurueckfuehrt: die Matrixgewichte kommen ueber viele Spiele wie vorher an (Tests/zeitfahren-etappen-profil-tabelle.test.ts).
 *
 * GEZEIGT = GEBUCHT: die Regel steht IM SPIELSTAND (`seasonState.zeitfahrenEtappenProfil`, Wechselliste), gesetzt beim Anlegen eines Spiels und beim
 * Saisonwechsel; die Lade-Migration holt alte Staende nach. Sie wirkt NUR zusammen mit der Zeitfahren-Rundfahrt (`zeitfahrenRundfahrt` = "rundfahrt"): ohne
 * Rundfahrt-Satz bleibt der Kader-Umschlag byte-gleich.
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`). Standard ALT, bis Chris es einschaltet.
 *
 * SCHALTER `OLY_ZEITFAHREN_ETAPPEN_PROFIL` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   wie heute, gleiches Rezept in allen Etappen (Standard)
 *   "neu" | "an" | "profil"                          neue Saisons mit eigenem Rezept je Etappe (ab dem naechsten Saisonwechsel)
 *   "aus-sofort"                                     NOTBREMSE: jeder Rechenweg rechnet sofort wieder das gleiche Rezept (auch gestempelte Spiele)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { zeitfahrenRundfahrtFuer } from "@/lib/resolve/zeitfahren-rundfahrt";

export type ZeitfahrenEtappenProfil = "alt" | "neu";

export type ZeitfahrenEtappenProfilWechsel = RegelWechsel<ZeitfahrenEtappenProfil>;

export type ZeitfahrenEtappenProfilStempel = RegelStempel<ZeitfahrenEtappenProfil>;

export const ZEITFAHREN_ETAPPEN_PROFIL_VORGABE: ZeitfahrenEtappenProfil = "alt";

const kern = definiereRegelStempel<ZeitfahrenEtappenProfil>({
  feld: "zeitfahrenEtappenProfil",
  envName: "OLY_ZEITFAHREN_ETAPPEN_PROFIL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZEITFAHREN_ETAPPEN_PROFIL_VORGABE,
  zusatzAltWoerter: ["aus-sofort"],
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zeitfahrenEtappenProfilSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function zeitfahrenEtappenProfilStempelNachLaden(gameState: RegelStempelQuelle, schalter: ZeitfahrenEtappenProfil = zeitfahrenEtappenProfilSchalter()): ZeitfahrenEtappenProfilStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.zeitfahrenEtappenProfil`. Rein und idempotent. */
export function stempleZeitfahrenEtappenProfil<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/**
 * NOTBREMSE `OLY_ZEITFAHREN_ETAPPEN_PROFIL=aus-sofort`: die einzige Stelle, die den Prozess fragt (wie `streckenAbschnitteNotbremse`). Wirkt sofort fuer
 * jeden Spielstand; der Stempel bleibt gespeichert.
 */
export function zeitfahrenEtappenProfilNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZEITFAHREN_ETAPPEN_PROFIL"] ?? process.env["OLY_ZEITFAHREN_ETAPPEN_PROFIL"] ?? "").trim().toLowerCase();
  return roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function zeitfahrenEtappenProfilFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ZeitfahrenEtappenProfil {
  if (zeitfahrenEtappenProfilNotbremse()) return "alt";
  return kern.fuer(gameState, matchdayId);
}

/**
 * Der Umschlag-Teil: `{ zeitfahrenEtappenProfil: "neu" }` nur wenn der Stempel an ist UND der Spieltag eine Rundfahrt ist -- jeder andere Umschlag
 * bleibt byte-gleich. Der Motor liest das Feld in 61-12 (`zfRfProfilAn`).
 */
export function zeitfahrenEtappenProfilUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { zeitfahrenEtappenProfil?: "neu" } {
  if (zeitfahrenRundfahrtFuer(gameState, matchdayId) !== "rundfahrt") return {};
  return zeitfahrenEtappenProfilFuer(gameState, matchdayId) === "neu" ? { zeitfahrenEtappenProfil: "neu" } : {};
}
