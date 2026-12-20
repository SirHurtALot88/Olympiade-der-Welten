/**
 * REGEL KI_VORMERKEN (19.12.): die KI merkt jederzeit vor wie der Spieler (Chris 19.12.: „KI kann auch immer Angebote machen und erhalten und annehmen
 * ... nicht nur im Fenster, GENAU wie der Spieler“). Ausgefuehrt wird weiter nur im Fenster. Doku `docs/regeln/ki-vormerken.md`, Mechanik `lib/ai/ki-vormerken.ts`.
 *   - "neu": KI-Teams merken freie Wunschziele in derselben Liste vor wie der Mensch (gedrosselt, im Spieltagsabschluss); im Fenster gewinnt bei
 *     Konflikten das Hoechstgebot. Wirkt nur mit `transferImmer` aktiv.
 *   - "alt": wie vor dem Stempel (die KI handelt nur in ihren Fensterlaeufen).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiVormerken`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_VORMERKEN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiVormerken = "alt" | "neu";

export type KiVormerkenWechsel = RegelWechsel<KiVormerken>;

export type KiVormerkenStempel = RegelStempel<KiVormerken>;

export const KI_VORMERKEN_VORGABE: KiVormerken = "neu";

const kern = definiereRegelStempel<KiVormerken>({
  feld: "kiVormerken",
  envName: "OLY_KI_VORMERKEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_VORMERKEN_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiVormerkenSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiVormerkenStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiVormerken = kiVormerkenSchalter()): KiVormerkenStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiVormerken`. Rein und idempotent. */
export function stempleKiVormerken<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiVormerkenFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiVormerken {
  return kern.fuer(gameState, matchdayId);
}
