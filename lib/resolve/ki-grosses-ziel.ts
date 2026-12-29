/**
 * REGEL KI_GROSSES_ZIEL (29.12., Doku `docs/regeln/ki-grosses-ziel.md`): KI-Klubs buendeln ihr Kaufgeld auf EINEN grossen Spieler und fuellen den Rest guenstig.
 * Anlass: Fuenf-Saisons-Lauf, nur 4 bis 6 % der Kaeufe waren Topspieler. Rechnung: `lib/ai/ki-grosses-ziel.ts`.
 * Laufende Spiele: ab dem naechsten Saisonwechsel.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiGrossesZiel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_GROSSES_ZIEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiGrossesZiel = "alt" | "neu";

export type KiGrossesZielWechsel = RegelWechsel<KiGrossesZiel>;

export type KiGrossesZielStempel = RegelStempel<KiGrossesZiel>;

export const KI_GROSSES_ZIEL_VORGABE: KiGrossesZiel = "neu";

const kern = definiereRegelStempel<KiGrossesZiel>({
  feld: "kiGrossesZiel",
  envName: "OLY_KI_GROSSES_ZIEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_GROSSES_ZIEL_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiGrossesZielSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiGrossesZielStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiGrossesZiel = kiGrossesZielSchalter()): KiGrossesZielStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiGrossesZiel`. Rein und idempotent. */
export function stempleKiGrossesZiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiGrossesZielFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiGrossesZiel {
  return kern.fuer(gameState, matchdayId);
}
