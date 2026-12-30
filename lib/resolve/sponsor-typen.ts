/**
 * REGEL SPONSOR_TYPEN (29.12., Doku `docs/regeln/sponsor-vertragsform.md`, Abschnitt "Sponsor-Typen"): drei Sponsor-Charaktere. Wirkt nur zusammen mit `sponsorMix`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.sponsorTypen`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SPONSOR_TYPEN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorTypen = "alt" | "neu";

export type SponsorTypenWechsel = RegelWechsel<SponsorTypen>;

export type SponsorTypenStempel = RegelStempel<SponsorTypen>;

export const SPONSOR_TYPEN_VORGABE: SponsorTypen = "neu";

const kern = definiereRegelStempel<SponsorTypen>({
  feld: "sponsorTypen",
  envName: "OLY_SPONSOR_TYPEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_TYPEN_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorTypenSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function sponsorTypenStempelNachLaden(gameState: RegelStempelQuelle, schalter: SponsorTypen = sponsorTypenSchalter()): SponsorTypenStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.sponsorTypen`. Rein und idempotent. */
export function stempleSponsorTypen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function sponsorTypenFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SponsorTypen {
  return kern.fuer(gameState, matchdayId);
}
