/**
 * REGEL NACHWUCHS_SCHUB (29.12., Doku `docs/regeln/wachstums-formel.md`, Abschnitt „Nachwuchs-Schub“).
 *
 * Befund (5-Saisons-Lauf): die Welt wird schwaecher, weil ein Neuanfang nach dem Karriereende bei rund 390 Attributpunkten startet, der Vorgaenger bei rund 590 aufhoert
 * und die Jungen ihn nie einholen. Chris, 28.12.: Ausnahmetalente "sollen auf jeden Fall 80 bis 100 Millionen Marktwert erreichen".
 *
 * "neu": junge Spieler wachsen nach Talentart schneller (`WACHSTUMS_FORMEL.nachwuchs`) und ein Neuanfang startet bei 72 bis 77 % statt 58 bis 63 % der Grundwerte
 * (`KARRIERE_ZAHLEN.nachwuchs`). Am Altersabbau aendert sich nichts. Laufende Spiele wechseln am naechsten Saisonwechsel.
 *
 * SCHALTER `OLY_NACHWUCHS_SCHUB` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type NachwuchsSchub = "alt" | "neu";

export type NachwuchsSchubWechsel = RegelWechsel<NachwuchsSchub>;

export type NachwuchsSchubStempel = RegelStempel<NachwuchsSchub>;

export const NACHWUCHS_SCHUB_VORGABE: NachwuchsSchub = "neu";

const kern = definiereRegelStempel<NachwuchsSchub>({
  feld: "nachwuchsSchub",
  envName: "OLY_NACHWUCHS_SCHUB",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: NACHWUCHS_SCHUB_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const nachwuchsSchubSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function nachwuchsSchubStempelNachLaden(gameState: RegelStempelQuelle, schalter: NachwuchsSchub = nachwuchsSchubSchalter()): NachwuchsSchubStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.nachwuchsSchub`. Rein und idempotent. */
export function stempleNachwuchsSchub<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function nachwuchsSchubFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): NachwuchsSchub {
  return kern.fuer(gameState, matchdayId);
}
