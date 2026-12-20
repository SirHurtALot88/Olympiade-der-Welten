/**
 * REGEL SPIELERVERMITTLER (19.12.): Verkauf ueber den Vermittler (Doku `docs/regeln/spielervermittler.md`).
 *
 * Chris 19.12. (wie im Football Manager): ein Knopf „Spielervermittler“, der eine Preisspanne am unteren Ende des Marktwerts zeigt; ausgefuehrt im
 * naechsten Transferfenster (kein Sofortverkauf, Regel 18.12.). Chris 17:35: KEIN garantierter Verkauf, der Vermittler muss ein Team finden, das den
 * Spieler REAL abnimmt, keine Geister-Transfers.
 *   - "neu": der Knopf ist da (nur mit Stempel `transferMitte` „neu“, weil er auf der Verkaufs-Vormerkung aufbaut).
 *   - "alt": kein neuer Auftrag. Schon gebuchte Auftraege laufen im Fenster noch zu Ende (Suche nach einem echten Team).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.spielervermittler`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SPIELERVERMITTLER` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Spielervermittler = "alt" | "neu";

export type SpielervermittlerWechsel = RegelWechsel<Spielervermittler>;

export type SpielervermittlerStempel = RegelStempel<Spielervermittler>;

export const SPIELERVERMITTLER_VORGABE: Spielervermittler = "neu";

const kern = definiereRegelStempel<Spielervermittler>({
  feld: "spielervermittler",
  envName: "OLY_SPIELERVERMITTLER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPIELERVERMITTLER_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spielervermittlerSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function spielervermittlerStempelNachLaden(gameState: RegelStempelQuelle, schalter: Spielervermittler = spielervermittlerSchalter()): SpielervermittlerStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.spielervermittler`. Rein und idempotent. */
export function stempleSpielervermittler<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function spielervermittlerFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): Spielervermittler {
  return kern.fuer(gameState, matchdayId);
}
