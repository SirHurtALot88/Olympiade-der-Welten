/**
 * TDM ROLLEN-STAFFEL (20.12., Scheibe T2, docs/design/kampfsystem-leicht-15-12.md Abschnitt 22).
 *
 * Chris 14.12.: Die Figuren stehen dynamisch nach Rolle. Fernkaempfer halten Abstand, Heiler bleiben hinten bei ihren Leuten, Nahkaempfer gehen vorn rein,
 * kein Knaeuel, sichtbar wer wen trifft. Staffel von vorn nach hinten (Nahkampf, Fernkampf/Magie, Heiler), Heiler und Fernkaempfer weichen frueher aus,
 * die Zweikampf-Reviere liegen weiter auseinander. Gilt nur im TDM (Format Respawn) und nur zusammen mit `kampfLeicht` "neu"; reine Wege und Abstaende,
 * Schaden, Reichweiten und die 2-m-Regel der Schlaege bleiben unveraendert.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.tdmRollenAufstellung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * Im CODE bleibt der Standard ALT (Tests, Messlaeufe); auf dem SERVER steht er seit 21.12. auf "neu" (compose `OLY_TDM_ROLLEN`, wie `kampfLeicht`). Messung von rho, Pp, Dauer nur nach Chris' Ja.
 *
 * SCHALTER `OLY_TDM_ROLLEN` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   alte Regel (Standard bis zur Freigabe)
 *   "neu" | "an"                                    neue Regel (ab dem naechsten Saisonwechsel)
 *   "aus-sofort" | "alt-sofort"                     Notbremse (wie "alt")
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TdmRollenAufstellung = "alt" | "neu";

export type TdmRollenAufstellungWechsel = RegelWechsel<TdmRollenAufstellung>;

export type TdmRollenAufstellungStempel = RegelStempel<TdmRollenAufstellung>;

export const TDM_ROLLEN_AUFSTELLUNG_VORGABE: TdmRollenAufstellung = "alt";

const kern = definiereRegelStempel<TdmRollenAufstellung>({
  feld: "tdmRollenAufstellung",
  envName: "OLY_TDM_ROLLEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TDM_ROLLEN_AUFSTELLUNG_VORGABE,
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tdmRollenAufstellungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function tdmRollenAufstellungStempelNachLaden(gameState: RegelStempelQuelle, schalter: TdmRollenAufstellung = tdmRollenAufstellungSchalter()): TdmRollenAufstellungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.tdmRollenAufstellung`. Rein und idempotent. */
export function stempleTdmRollenAufstellung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function tdmRollenAufstellungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TdmRollenAufstellung {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt die Rollen-Staffel an diesem Spieltag (ohne `kampfLeicht` ohne Wirkung, der Motor prueft das selbst)? */
export function tdmRollenAufstellungAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return tdmRollenAufstellungFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.tdmRollen = "an"`); ohne Feld rechnet der Motor wie vorher. */
export function tdmRollenAufstellungUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { tdmRollen?: "an" } {
  return tdmRollenAufstellungAktivFuer(gameState, matchdayId) ? { tdmRollen: "an" } : {};
}
