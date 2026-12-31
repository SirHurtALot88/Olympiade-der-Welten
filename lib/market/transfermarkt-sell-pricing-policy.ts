import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import {
  buildTransfermarktRosterTokenCounts,
  calculateTransfermarktFit,
  type TransfermarktRosterTokenCounts,
} from "@/lib/market/transfermarkt-fit";
import type { TransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { getTransferWindowStatus } from "@/lib/market/transfer-window-policy";
import { istTransferfensterGemeinsam } from "@/lib/market/transferfenster-gemeinsam";
import { deckeleVerkaufAnMarkt } from "@/lib/market/markt-preis-gleich";

export type SellPricingPolicyBreakdown = {
  seasonStartDiscount: number;
  timingMultiplier: number;
  liquidationMalus: number;
  identityFitMultiplier: number;
  combinedMultiplier: number;
  notes: string[];
};

function round(value: number, digits = 3) {
  return Number(value.toFixed(digits));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Absolute-loss cap (in MW units — same units as market value / fees; "5 mio" = 5) tolerated on ANY
 * sale before the value-aware floor bites. See resolveValueAwareSellFloor.
 */
export const VALUE_AWARE_SELL_MAX_ABS_LOSS = 5;
/** Percentage-loss cap on a sale (25 % of MW). See resolveValueAwareSellFloor. */
export const VALUE_AWARE_SELL_MAX_PCT_LOSS = 0.25;

/**
 * Owner rule: a player should never lose more than max(25 % of MW, 5 mio) on a sale. Expressed as a
 * realized-sale-price FLOOR that is the higher of the two allowances (whichever LOSES LESS money):
 *
 *     floor = min(0.75 × MW, MW − 5)
 *
 * - MW > 20 → the 25 % term wins (0.75 × MW), capping the loss at a quarter of the value.
 * - MW ≤ 20 → the absolute term wins (MW − 5), capping the loss at 5 mio (a larger % is tolerated
 *   because the absolute money at stake is small).
 * - MW ≤ 5 → MW − 5 ≤ 0 ⇒ floor ≤ 0 ⇒ no effective protection (a trivial-value sale can go to ~0).
 *
 * Applies to NON-distressed (voluntary) sells only; distressed sellers (cash < 0) retain the lower
 * base-0.65 behaviour so forced sales can still clear. PURE.
 */
export function resolveValueAwareSellFloor(marketValue: number | null | undefined): number {
  if (marketValue == null || !Number.isFinite(marketValue) || marketValue <= 0) {
    return 0;
  }
  return Math.min(
    (1 - VALUE_AWARE_SELL_MAX_PCT_LOSS) * marketValue,
    marketValue - VALUE_AWARE_SELL_MAX_ABS_LOSS,
  );
}

/**
 * True when a realized sale price breaches the value-aware floor — i.e. the loss vs MW exceeds
 * max(25 % of MW, 5 mio). Shared by the mechanical price floor (Part 1) and the organic "think twice"
 * decision gate (Part 2) so both use identical math. PURE.
 */
export function isBigHaircut(
  marketValue: number | null | undefined,
  realizedPrice: number | null | undefined,
): boolean {
  if (marketValue == null || !Number.isFinite(marketValue) || marketValue <= 0) {
    return false;
  }
  if (realizedPrice == null || !Number.isFinite(realizedPrice)) {
    return false;
  }
  // 1e-6 tolerance so a price sitting exactly on the floor (rounding noise) is not treated as a breach.
  return realizedPrice < resolveValueAwareSellFloor(marketValue) - 1e-6;
}

/**
 * Distress signal for the sell-pricing stage: a seller is DISTRESSED when its cash is negative — the
 * exact input Stage-B's liquidationMalus already keys off (getLiquidationMalus checks team.cash < 0).
 * Distressed sellers are exempt from the raised value-aware floor so forced fire-sales can still clear
 * (they retain the lower base-0.65 behaviour). PURE.
 */
export function isSellerDistressed(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams?.find((entry) => entry.teamId === teamId);
  if (!team) {
    return false;
  }
  return Number.isFinite(team.cash) && team.cash < 0;
}

/** Kader je Team samt Zählung für den Team-Fit. Nur für EINEN Durchgang über einen unveränderten Stand (Stapelrechnung). */
export type TeamFitKaderMerker = Map<string, { teamPlayers: Player[]; rosterTokenCounts: TransfermarktRosterTokenCounts }>;

function teamFitKader(gameState: GameState, teamId: string, merker?: TeamFitKaderMerker) {
  const gemerkt = merker?.get(teamId);
  if (gemerkt) return gemerkt;
  // Saisonwechsel-Tempo (23.11.): vorher players x rosters je Aufruf (~1 Mio. Vergleiche, je Spieler); jetzt eine Id-Menge je Team.
  const teamPlayerIds = new Set<string>();
  for (const roster of gameState.rosters) {
    if (roster.teamId === teamId) teamPlayerIds.add(roster.playerId);
  }
  const teamPlayers = gameState.players.filter((entry) => teamPlayerIds.has(entry.id));
  const kader = { teamPlayers, rosterTokenCounts: buildTransfermarktRosterTokenCounts(teamPlayers) };
  merker?.set(teamId, kader);
  return kader;
}

function getIdentityFitMultiplier(
  gameState: GameState,
  teamId: string,
  player: Player | null | undefined,
  merker?: TeamFitKaderMerker,
) {
  if (!player) {
    return 1;
  }

  const { teamPlayers, rosterTokenCounts } = teamFitKader(gameState, teamId, merker);
  const fit = calculateTransfermarktFit(player, teamPlayers, { teamId, rosterTokenCounts }).teamFit;
  if (fit == null || !Number.isFinite(fit)) {
    return 1;
  }

  // Strong team fit keeps resale value; poor fit trims the achievable price.
  return round(clamp(0.92 + fit * 0.1, 0.88, 1.08), 3);
}

/**
 * Timing-Zuschlag auf den Verkaufspreis — an der PHASE festgemacht, nicht an `window.label`.
 *
 * Vorher las diese Funktion die Anzeige-Beschriftung („Verkaufsfenster", „Saisonstart-Setup").
 * Das koppelte die Preisbildung an einen Text, der aus `canSell`/`canBuy` abgeleitet wird — und
 * kippte damit still, sobald sich die Fenster-Regel aendert: seit `preseason_management` ein
 * reines Verkaufsfenster ist, traegt es die Beschriftung „Verkaufsfenster" und waere von 0.98 auf
 * 1 gesprungen, ohne dass jemand an der Preisbildung etwas aendern wollte.
 *
 * Die Zuordnung hier ist exakt die, die der Label-Vergleich urspruenglich ergab — nur direkt
 * hingeschrieben, damit sie beim naechsten Regel-Umbau nicht wieder mitwandert.
 */
function getTimingMultiplier(gameState: GameState) {
  const phase = gameState.gamePhase ?? "season_active";

  if (phase === "transfer_sell_phase") {
    return 1;
  }
  // FENSTER ZUR SAISONMITTE (Chris 18.12.): ein echtes Fenster, voller Faktor wie am Saisonstart (kein Abschlag fuer „zu spaet“).
  if (getTransferWindowStatus(gameState).isMitteFenster) {
    return 1;
  }
  if (getTransferWindowStatus(gameState).isSeasonStartSetup) {
    // EIN GEMEINSAMES FENSTER (Chris 18.11.): der Saisonstart ist jetzt DAS Verkaufsfenster, kein
    // verspaeteter Nachzuegler mehr. Der Abschlag fuer „zu spaet verkauft" (0.95) entfaellt; es gilt der
    // volle Faktor der bisherigen Verkaufsphase (`transfer_sell_phase`), damit die Erloese der KI nicht
    // allein durch die Verlegung um 5 % sinken.
    return istTransferfensterGemeinsam() ? 1 : 0.95;
  }
  if (phase === "season_end_management") {
    return 0.98;
  }
  return 0.92;
}

/**
 * DER KADERDRUCK BEGINNT EINE STUFE FRUEHER — Ticket #38.
 *
 * CHRIS' MELDUNG, woertlich: „der VK Faktor soll schon ab 8 spielern beginnen, zumindest fuer die
 * top und bottom 2 spieler ungefaehr — selbe logik wie bisher aber auch!"
 *
 * Vorher griff der Abschlag ausschliesslich UNTER dem Minimum (`rosterAfter < playerMin`). Bei
 * einem Minimum von 8 hiess das: aus einem Neunmannkader verkaufen liess acht zurueck, also kein
 * Abschlag — der Kaeufer sah einem Team, das gerade an die Untergrenze rutscht, keinerlei Not an.
 * Erst der Verkauf aus dem Achtmannkader (sieben zurueck, Kader kaputt) wurde bestraft.
 *
 * Jetzt gibt es zwei Stufen statt einer Kante:
 *   - GENAU AM MINIMUM (`rosterAfter === playerMin`): milder Abschlag. Das Team kann noch
 *     antreten, hat aber keine Reserve mehr — das ist eine Verhandlungsposition, keine Notlage.
 *   - UNTER DEM MINIMUM: der bisherige volle Abschlag, unveraendert („selbe logik wie bisher").
 *
 * WARUM DAS FUER DIE TOP- UND BOTTOM-SPIELER BESONDERS ZAEHLT, und warum es trotzdem KEINE eigene
 * Sonderregel dafuer braucht: der Abschlag ist multiplikativ. An einem teuren Spieler bewegt
 * derselbe Faktor absolut ein Vielfaches dessen, was er an einem billigen bewegt — die Wirkung
 * konzentriert sich also von allein dort, wo Chris sie erwartet. Eine zusaetzliche Rangregel
 * haette eine zweite Rechenstelle fuer denselben Effekt geschaffen.
 */
const KADERDRUCK_MALUS_UNTER_MINIMUM = 0.9;
const KADERDRUCK_MALUS_AM_MINIMUM = 0.95;

function getLiquidationMalus(gameState: GameState, teamId: string, rosterAfter: number, playerMin: number | null) {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  if (!team) {
    return 1;
  }

  let malus = 1;
  if (Number.isFinite(team.cash) && team.cash < 0) {
    malus *= 0.88;
  }
  if (playerMin != null) {
    if (rosterAfter < playerMin) {
      malus *= KADERDRUCK_MALUS_UNTER_MINIMUM;
    } else if (rosterAfter === playerMin) {
      malus *= KADERDRUCK_MALUS_AM_MINIMUM;
    }
  }
  return round(malus, 3);
}

export function buildSellPricingPolicyBreakdown(input: {
  gameState: GameState;
  teamId: string;
  player: Player | null | undefined;
  rosterEntry?: RosterEntry | null;
  baseBreakdown: TransfermarktSaleFactorBreakdown;
  rosterAfter: number;
  teamFitKaderMerker?: TeamFitKaderMerker;
}): SellPricingPolicyBreakdown {
  const identity = input.gameState.teamIdentities.find((entry) => entry.teamId === input.teamId);
  const profile = getTeamStrategyProfile(input.gameState, input.teamId);
  const playerMin = identity?.playerMin ?? profile?.rosterMinTarget ?? null;
  const notes: string[] = [];

  const seasonStartDiscount =
    input.baseBreakdown.factorSource === "fallback_no_ranked_group" ? 0.92 : 1;
  if (seasonStartDiscount < 1) {
    notes.push("Saisonstart ohne Ranking: leichter Preisabschlag.");
  }

  const timingMultiplier = getTimingMultiplier(input.gameState);
  if (timingMultiplier < 1) {
    notes.push("Verkauf außerhalb des idealen Verkaufsfensters.");
  }

  const liquidationMalus = getLiquidationMalus(input.gameState, input.teamId, input.rosterAfter, playerMin);
  if (liquidationMalus < 1) {
    // Der Grund gehoert dazu: „Kaderdruck" ohne Angabe, WELCHER, ist von einem Rechenfehler nicht
    // zu unterscheiden. Am Minimum steht etwas anderes als darunter.
    notes.push(
      playerMin != null && input.rosterAfter === playerMin
        ? `Kader genau am Minimum (${playerMin}): keine Reserve mehr, der Preis gibt leicht nach.`
        : "Liquidations-/Kaderdruck reduziert den erzielbaren Preis.",
    );
  }

  // VK_WEG (Stempel `vkWeg`): der Preis liegt nie ueber dem Marktwert, auch ein starker Team-Fit hebt ihn nicht darueber.
  const identityFitRoh = getIdentityFitMultiplier(input.gameState, input.teamId, input.player, input.teamFitKaderMerker);
  const identityFitMultiplier = input.baseBreakdown.factorSource === "vk_weg" ? Math.min(1, identityFitRoh) : identityFitRoh;
  if (identityFitMultiplier > 1.02) {
    notes.push("Starker Team-Fit stützt den Verkaufspreis.");
  } else if (identityFitMultiplier < 0.98) {
    notes.push("Schwacher Team-Fit drückt den Verkaufspreis.");
  }

  const combinedMultiplier = round(
    seasonStartDiscount * timingMultiplier * liquidationMalus * identityFitMultiplier,
    3,
  );

  return {
    seasonStartDiscount,
    timingMultiplier,
    liquidationMalus,
    identityFitMultiplier,
    combinedMultiplier,
    notes,
  };
}

export function applySellPricingPolicyToBreakdown(input: {
  gameState: GameState;
  teamId: string;
  player: Player | null | undefined;
  rosterEntry?: RosterEntry | null;
  baseBreakdown: TransfermarktSaleFactorBreakdown;
  rosterAfter: number;
  teamFitKaderMerker?: TeamFitKaderMerker;
}) {
  const policy = buildSellPricingPolicyBreakdown(input);
  const baseFactor = input.baseBreakdown.saleFactor ?? 1;
  const basePrice = input.baseBreakdown.salePrice ?? input.baseBreakdown.baseMarketValue;
  const saleFactor = round(baseFactor * policy.combinedMultiplier, 3);
  // Stage-B price BEFORE the value-aware floor — the natural market price. Kept on the result so the
  // organic "think twice" gate (Part 2) can see the true haircut the floor would otherwise mask.
  const preFloorSalePrice =
    basePrice != null ? round(basePrice * policy.combinedMultiplier, 2) : input.baseBreakdown.salePrice;

  // VALUE-AWARE FLOOR (Part 1): for NON-distressed (voluntary) sells, never realize below
  // min(0.75 × MW, MW − 5) — cap the loss at max(25 % of MW, 5 mio). Distressed sellers (cash < 0) are
  // exempt so forced fire-sales still clear at the lower base-0.65 price. Never LOWERS a price that is
  // already above the floor (Math.max semantics).
  const marketValue = input.baseBreakdown.baseMarketValue;
  const distressed = isSellerDistressed(input.gameState, input.teamId);
  let salePrice = preFloorSalePrice;
  let flooredSaleFactor = saleFactor;
  let floorApplied = false;
  if (
    !distressed &&
    marketValue != null &&
    marketValue > 0 &&
    preFloorSalePrice != null &&
    Number.isFinite(preFloorSalePrice)
  ) {
    const floor = resolveValueAwareSellFloor(marketValue);
    if (floor > preFloorSalePrice) {
      salePrice = round(floor, 2);
      flooredSaleFactor = round(salePrice / marketValue, 3);
      floorApplied = true;
    }
  }

  // MARKT_PREIS_GLEICH (20.12.): Verkaufserloes an den Markt hoechstens der Kaufpreis desselben Spielers (eine Rechenstelle, ohne Bracket-Aufschlag).
  const breakdown = deckeleVerkaufAnMarkt(
    input.gameState,
    { ...input.baseBreakdown, saleFactor: flooredSaleFactor, salePrice },
    input.player,
    null,
    input.rosterEntry ?? null,
  );

  return {
    policy,
    preFloorSalePrice,
    floorApplied,
    breakdown,
  };
}
