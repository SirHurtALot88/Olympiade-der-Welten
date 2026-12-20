/**
 * REGEL AUSLAND_NIVEAU (20.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Auslandsstaerke nach Kontinent“).
 *
 * Anlass: Die Auslandsklubs waren viel staerker als unsere Teams (Top-6-Marktwert AUR 326, SOL 296, BRU 294, VES 270 gegen unsere Ligen 173/217),
 * weil der freie Pool die staerkeren Spieler stellt (Median-MW 27 gegen 17,5 in unseren Kadern). Chris 20.12.: Rangfolge AUR > SOL > unsere Liga > BRU > VES,
 * Kader 14/14/13/12 bleiben, keine harten Deckel, der Pool fuers Ausland soll schwaecher sein. "neu" = jeder Auslandsklub hat ein WEICHES Zielniveau
 * (Kontinent, Liga, Ruf, gemessen an unserem Schnitt); ueber dem Niveau wird ein Spieler nur noch mit sinkender Wahrscheinlichkeit genommen, er bleibt dann
 * frei (auch fuer unsere Teams). "alt" = wie bisher (Geld als einzige Bremse).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandNiveau`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLAND_NIVEAU` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandNiveau = "alt" | "neu";

export type AuslandNiveauWechsel = RegelWechsel<AuslandNiveau>;

export type AuslandNiveauStempel = RegelStempel<AuslandNiveau>;

export const AUSLAND_NIVEAU_VORGABE: AuslandNiveau = "neu";

const kern = definiereRegelStempel<AuslandNiveau>({
  feld: "auslandNiveau",
  envName: "OLY_AUSLAND_NIVEAU",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_NIVEAU_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandNiveauSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandNiveauStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandNiveau = auslandNiveauSchalter()): AuslandNiveauStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandNiveau`. Rein und idempotent. */
export function stempleAuslandNiveau<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandNiveauFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandNiveau {
  return kern.fuer(gameState, matchdayId);
}
