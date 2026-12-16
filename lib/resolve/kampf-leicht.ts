/**
 * KAMPF LEICHT (16.12., Scheibe K4 des leichten Kampfsystems, docs/design/kampfsystem-leicht-15-12.md, Abschnitt 6).
 *
 * Chris am 15.12. (Paket „Empfehlung“): Ruestung kostet weder Tempo noch Puste. Durchdringung D0 bis D3 aus der Waffe, Schaden-Rohwert
 * 1 - 0,12 x max(0, R - D), doppelt ausgeglichen (jede Waffen- und jede Ruestungsklasse im Schnitt 1,00). Selbstheilung ohne Deckel, langsam,
 * ausserhalb des Gefechts doppelt. Rollen nie fest verteilen. Gilt im TDM (Format Respawn); das alte Best of 3 bleibt unberuehrt.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kampfLeicht`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * STANDARD AUS bis zur Schlussabnahme (Messung nur nach Chris' Ja): der Umschlag traegt nur "neu" in den Motor.
 *
 * SCHALTER `OLY_KAMPF_LEICHT` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   alte Regel (Standard bis zur Abnahme)
 *   "neu" | "an"                                    neue Regel (ab dem naechsten Saisonwechsel)
 *   "aus-sofort" | "alt-sofort"                     Notbremse (wie "alt")
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KampfLeicht = "alt" | "neu";

export type KampfLeichtWechsel = RegelWechsel<KampfLeicht>;

export type KampfLeichtStempel = RegelStempel<KampfLeicht>;

export const KAMPF_LEICHT_VORGABE: KampfLeicht = "alt";

const kern = definiereRegelStempel<KampfLeicht>({
  feld: "kampfLeicht",
  envName: "OLY_KAMPF_LEICHT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAMPF_LEICHT_VORGABE,
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kampfLeichtSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kampfLeichtStempelNachLaden(gameState: RegelStempelQuelle, schalter: KampfLeicht = kampfLeichtSchalter()): KampfLeichtStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kampfLeicht`. Rein und idempotent. */
export function stempleKampfLeicht<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kampfLeichtFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KampfLeicht {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt die neue Kampf-Regel (Ruestung, Durchdringung, Taumeln, Selbstheilung) an diesem Spieltag? */
export function kampfLeichtAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return kampfLeichtFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.kampfLeicht = "an"`); ohne Feld rechnet der Motor wie vorher. */
export function kampfLeichtUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { kampfLeicht?: "an" } {
  return kampfLeichtAktivFuer(gameState, matchdayId) ? { kampfLeicht: "an" } : {};
}
