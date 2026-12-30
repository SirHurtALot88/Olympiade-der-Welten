/**
 * REGEL SPONSOR_ZIEL_TAUSCH (30.12.). Doku: `docs/regeln/vorstand-ziele.md`.
 *
 * Koordinator 30.12.: ein Vorstandsziel „Sponsoren zufriedenstellen“ soll nicht gewaehlt sein, wenn der Vertrag kein Sponsorziel stellt; stattdessen
 * kommt das naechste passende Ziel. Die Vorstandsziele werden VOR der Unterschrift vergeben, darum wird beim Rechnen nach der Unterschrift getauscht.
 *
 * NUR NEUE SPIELE (`nur-neue-spiele.ts`).
 *
 * SCHALTER `OLY_SPONSOR_ZIEL_TAUSCH` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNeuesSpielMit, stempleNeuesSpielMarke, stempleNurNeueSpiele } from "@/lib/resolve/nur-neue-spiele";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorZielTausch = "alt" | "neu";

export type SponsorZielTauschWechsel = RegelWechsel<SponsorZielTausch>;

export type SponsorZielTauschStempel = RegelStempel<SponsorZielTausch>;

export const SPONSOR_ZIEL_TAUSCH_VORGABE: SponsorZielTausch = "neu";

const kern = definiereRegelStempel<SponsorZielTausch>({
  feld: "sponsorZielTausch",
  envName: "OLY_SPONSOR_ZIEL_TAUSCH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_ZIEL_TAUSCH_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sponsorZielTauschSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function sponsorZielTauschStempelNachLaden(gameState: RegelStempelQuelle, schalter: SponsorZielTausch = sponsorZielTauschSchalter()): SponsorZielTauschStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

type Stempelbar = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

/** SAISONWECHSEL, SPIELTAG und LADEN: nur ein als neu angelegtes Spiel wird fortgeschrieben. */
export function stempleSponsorZielTausch<T extends Stempelbar>(gameState: T): T {
  return stempleNurNeueSpiele(gameState, "sponsorZielTausch", kern.stemple);
}

/** NEUES SPIEL: ab Saison 1. */
export function stempleSponsorZielTauschNeuesSpiel<T extends Stempelbar>(gameState: T): T {
  return stempleNeuesSpielMarke(gameState, "sponsorZielTausch", kern.stemple, kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`. */
export function sponsorZielTauschFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SponsorZielTausch {
  return istNeuesSpielMit(gameState, "sponsorZielTausch") ? kern.fuer(gameState, matchdayId) : "alt";
}
