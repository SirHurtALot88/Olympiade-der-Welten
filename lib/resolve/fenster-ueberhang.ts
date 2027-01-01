/**
 * REGEL FENSTER_UEBERHANG (01.01.): im Transferfenster kurz bis 20 Spieler, bei Fensterschluss hoechstens 18. docs/regeln/ki-ueberschuss-kauf.md.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.fensterUeberhang`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_FENSTER_UEBERHANG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type FensterUeberhang = "alt" | "neu";

export type FensterUeberhangWechsel = RegelWechsel<FensterUeberhang>;

export type FensterUeberhangStempel = RegelStempel<FensterUeberhang>;

export const FENSTER_UEBERHANG_VORGABE: FensterUeberhang = "neu";

const kern = definiereRegelStempel<FensterUeberhang>({
  feld: "fensterUeberhang",
  envName: "OLY_FENSTER_UEBERHANG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: FENSTER_UEBERHANG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const fensterUeberhangSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function fensterUeberhangStempelNachLaden(gameState: RegelStempelQuelle, schalter: FensterUeberhang = fensterUeberhangSchalter()): FensterUeberhangStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.fensterUeberhang`. Rein und idempotent. */
export function stempleFensterUeberhang<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function fensterUeberhangFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): FensterUeberhang {
  return kern.fuer(gameState, matchdayId);
}

export function fensterUeberhangAktivFuer(gameState: RegelStempelQuelle): boolean {
  return kern.fuer(gameState) === "neu";
}
