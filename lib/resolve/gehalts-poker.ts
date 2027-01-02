/**
 * REGEL GEHALTS_POKER (02.01., Doku `docs/regeln/gehalts-poker.md`). Chris: Ja zum Poker-Konzept, „auch loyale Spieler dürfen pokern, nur viel seltener“.
 *
 * NUR NEUE SPIELE (`nur-neue-spiele.ts`): laufende Spiele bleiben unveraendert. Rueckweg `OLY_GEHALTS_POKER=alt`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNeuesSpielMit, stempleNeuesSpielMarke, stempleNurNeueSpiele } from "@/lib/resolve/nur-neue-spiele";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GehaltsPoker = "alt" | "neu";

export type GehaltsPokerWechsel = RegelWechsel<GehaltsPoker>;

export type GehaltsPokerStempel = RegelStempel<GehaltsPoker>;

export const GEHALTS_POKER_VORGABE: GehaltsPoker = "neu";

const kern = definiereRegelStempel<GehaltsPoker>({
  feld: "gehaltsPoker",
  envName: "OLY_GEHALTS_POKER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEHALTS_POKER_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltsPokerSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gehaltsPokerStempelNachLaden(gameState: RegelStempelQuelle, schalter: GehaltsPoker = gehaltsPokerSchalter()): GehaltsPokerStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

type Stempelbar = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

/** SAISONWECHSEL, SPIELTAG und LADEN: nur ein als neu angelegtes Spiel wird fortgeschrieben. */
export function stempleGehaltsPoker<T extends Stempelbar>(gameState: T): T {
  return stempleNurNeueSpiele(gameState, "gehaltsPoker", kern.stemple);
}

/** NEUES SPIEL (einziger Weg nach `neu`). Rein und idempotent. */
export function stempleGehaltsPokerNeuesSpiel<T extends Stempelbar>(gameState: T): T {
  return stempleNeuesSpielMarke(gameState, "gehaltsPoker", kern.stemple, kern.schalter() === "neu");
}

export function gehaltsPokerFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GehaltsPoker {
  return istNeuesSpielMit(gameState, "gehaltsPoker") ? kern.fuer(gameState, matchdayId) : "alt";
}
