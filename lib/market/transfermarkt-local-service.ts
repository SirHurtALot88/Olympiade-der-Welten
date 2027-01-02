import { ruhestaendlerIds } from "@/lib/alter/karriere-aus-lesen";
import { gesamtPunkteFaktor } from "@/lib/contracts/vertrags-punkte";
import { mitAbgangsGrund } from "@/lib/morale/abgangs-grund";
import { mindestGehaltFuerSpieler } from "@/lib/market/wechsel-gehalt";
import { frischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { klubName, wechselKlubs } from "@/lib/foundation/wechsel-wege";
import { SCHON_VERKAUFT_GRUND, spielerSchonBezahlt } from "@/lib/finance/transfer-geld-vorab";
import { draftGehaltSpanneVon, startDraftOffen } from "@/lib/draft/draft-gehalt-anzeige";
import { draftGehaltSpanneAktivFuer } from "@/lib/resolve/draft-gehalt-spanne";
import { draftLaufzeitFaktor } from "@/lib/draft/draft-laufzeit";
import { draftLaufzeitAktivFuer } from "@/lib/resolve/draft-laufzeit";
import { istVertragslos, spielberechtigungFuerNeuzugang, vereinslosSofortLage } from "@/lib/market/vereinslos-sofort-kauf";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { istUnverkaeuflich, UNVERKAEUFLICH_GRUND } from "@/lib/market/unverkaeuflich";
import { scoutPotenzialWert } from "@/lib/scouting/scout-potenzial-wert";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { forderungMarktHoverText } from "@/lib/market/forderung-markt-text";
import { forderungVerhaeltnisFuer } from "@/lib/contracts/selbstangebot-spielstand";
import { vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { auslandDirektkaufMoeglich, auslandVertragVon, verlasseAuslandsKlub } from "@/lib/market/ausland-direktkauf";
import { gelisteteMarktSpieler } from "@/lib/market/transferliste-markt";
import { vertragsPlanAktiv, vertragswertAnzeige, vertragswertKaufKontext } from "@/lib/contracts/vertragswert-spielstand";
import { kiLaufzeitPlanFuerKauf } from "@/lib/contracts/laufzeit-plan-spielstand";
import { KAUF_MIT_VERTRAG_GRUND, kaufMitVertragLaufzeit } from "@/lib/market/kauf-mit-vertrag";
import { laufzeitNachlassFuer } from "@/lib/resolve/laufzeit-plan";
import { raeumeAusruestungAuf } from "@/lib/ausruestung/ausruestung-ausruesten";
import { laufzeitFensterFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { laufzeitForderungsFaktor } from "@/lib/contracts/laufzeit-forderung";
import { draftStammMassstab, draftVertragsPunkte } from "@/lib/draft/draft-vertragspunkte";
import { ausstiegBisSaisonNr, praemieJeEinsatz } from "@/lib/market/spieler-klauseln";
import { vertragslosPunkte } from "@/lib/contracts/tisch-vertragspunkte";
import { wendeVertragsPunkteAn } from "@/lib/contracts/vertrags-punkte-rechnung";
import type { VertragsPunkteAnsicht } from "@/lib/contracts/vertrags-punkte";
import { draftExtraHandgeld, handgeldBlockiertNicht, handgeldBuchung, handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { handgeldHoverText } from "@/lib/contracts/handgeld";
import { aufschlagBetrag, handgeldBonusFuer } from "@/lib/market/handgeld-aufschlag";
import { handgeldAufschlagAktivFuer } from "@/lib/resolve/handgeld-aufschlag";
import { angebotsRegelAktivFuer } from "@/lib/resolve/angebots-regel";
import type { KaufZusageKonditionen } from "@/lib/data/olyDataTypes";
import { standMitFestenVerkaeufen } from "@/lib/market/feste-verkaeufe";
import { handschlagGebunden, kaderMitZusagen, zugesagtAnderswo, ZUGESAGT_ANDERSWO_GRUND, zusageFensterLage, zusagenReserviert } from "@/lib/market/kauf-zusage";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { forderungAufschlagCacheSchluessel, forderungAufschlagEingabeFuer } from "@/lib/contracts/forderung-aufschlag";
import { baueVerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import { scoutPlanEinordnungFuer } from "@/lib/scouting/scout-plan-ansicht";
import { spielerEinschaetzungFuer } from "@/lib/scouting/scout-auftraege-ansicht";
import { baueMarktMarketability } from "@/lib/marketing/marketing-markt";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { pflichtKaderFuer, pruefeKaufGegenVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { kiKaufOhneKreditTragbar } from "@/lib/ai/ki-kredit-sperre";
import { mindestkaderSperreFrei, vereinslosMarktwertFuer } from "@/lib/resolve/mindestkader-ausnahme";
import { vertragsloseOhneRuecklageSperre } from "@/lib/resolve/kader-sicherung";
import { createHash, randomUUID } from "node:crypto";

import { entferneEntwurfNachUnterschrift } from "@/lib/contracts/verhandlungs-entwuerfe";
import { verdiktBlocker } from "@/lib/market/contract-negotiation-preview";
import type { ContractShape, ContractYearSalary, GameState, Player, RosterEntry, RosterPromisedRole, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { resolveTeamRosterMarketValue } from "@/lib/ai/planner-cash-buffer-policy";
import { getContractShapeTeamContext } from "@/lib/market/contract-shape-context";
import { gehaltAusJahresplan, resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { friereKaufErwartungEin } from "@/lib/board/transfer-bilanz";
import { buildGameStateContentSignature, getSeasonDerivations } from "@/lib/foundation/get-season-derivations";
import { getTeamPlayerMax, deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { applyDefaultTrainingFieldsToRosteredPlayers } from "@/lib/training/player-training-backfill";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { scoutListenSichtFuer, scoutNurSpannen } from "@/lib/scouting/scout-sicht";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { marktwertAnzeigeFuerTeam } from "@/lib/marktwert/marktwert-sicht";
import { getEffectiveScoutingLevel } from "@/lib/scouting/facility-scout-pipeline-service";
import { buildPlayerStarScoutingSnapshot, type PlayerStarScoutingSnapshot } from "@/lib/scouting/player-star-scouting-bridge";
import { buildPlayerScoutPotentialFromGameState } from "@/lib/progression/player-potential-service";
import { buildPlayerProgressionForecast } from "@/lib/training/player-progression-forecast";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { zieheSaisonstandGuvNachImSaisonendfenster } from "@/lib/finance/season-guv-nachbuchung";
import { withIncrementalSeasonDerivationsAfterTransfer } from "@/lib/foundation/incremental-season-derivations";
import type { PersistenceService, PersistedSaveGame } from "@/lib/persistence/types";
import { calculateTransfermarktFit, getTransfermarktBracket, hasMercenaryTrait } from "@/lib/market/transfermarkt-fit";
import {
  buildContractNegotiationPreview,
  buildPlayerContractPreference,
  recommendContractOfferForPlayer,
  resolveContractLengthSalaryFactor,
  resolveContractShapeSalarySurcharge,
} from "@/lib/market/contract-negotiation-preview";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import {
  buildRecentlySoldByTeam,
  getRecentlySoldBySameTeam,
  RECENTLY_SOLD_SAME_PRESEASON_BLOCKER,
  RECENTLY_SOLD_SAME_PRESEASON_OVERRIDE_WARNING,
} from "@/lib/market/anti-rebuy-guard";
import { assessFreeAgentDispositionTowardTeam } from "@/lib/morale/player-morale-service";
import { buildTransfermarktSaleFactorBreakdown, normalizeVisibleRosterMoney } from "@/lib/market/transfermarkt-sale-factor";
import { abloeseAnzeige, abloeseFuer } from "@/lib/market/abloese-modell";
import { istMarktAbgabe, marktAbgabeFuer, vertragBisSaison } from "@/lib/market/abgabe-aufloesung";
import { aufloesungMitVerzicht } from "@/lib/market/aufloesung-verzicht";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { ersteRateFuer, legeAbfindungsPlanAn, zahlungFuer } from "@/lib/finance/abfindungs-raten";
import { vertragAufloesenAktivFuer } from "@/lib/resolve/vertrag-aufloesen";
import { marktKaufpreisFuer } from "@/lib/market/markt-preis-gleich";
import { preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import { vereinslosKaufpreis } from "@/lib/market/vereinslos-kaufpreis";
import { buildTransfermarktSellCoachingView } from "@/lib/market/transfermarkt-sell-coaching-service";
import { applySellBoardReactionToGameState } from "@/lib/market/transfermarkt-sell-board-reaction";
import { applySellPricingPolicyToBreakdown } from "@/lib/market/transfermarkt-sell-pricing-policy";
import { resolveTransfermarktSellProceeds } from "@/lib/market/transfermarkt-sell-proceeds";
import {
  baueSoldCooldownBlocker,
  buildSoldPlayerSeasonBans,
  getSoldPlayerSeasonBan,
  rueckkehrMindestAbloese,
  SOLD_PLAYER_SEASON_COOLDOWN_OVERRIDE_WARNING,
  sperreGiltFuer,
} from "@/lib/market/transfer-sold-cooldown";
import {
  isSeasonTransitionBookingRunning,
  isTransferBuyPhaseOpen,
  isTransferSellPhaseOpen,
  LOCAL_TRANSFER_WINDOW_PHASE,
  TransferWindowClosedError,
} from "@/lib/market/transfer-window-policy";
import { buildTransfermarktPoolAudit } from "@/lib/market/transfermarkt-pool-audit";
import { buildTransfermarktDoubleLoadWarnings } from "@/lib/market/transfermarkt-double-load";
import {
  buildScoutedDisciplineTiers,
  getScoutedNumericEstimate,
  getScoutedTraitView,
} from "@/lib/market/transfermarkt-scouting";
import { getCanonicalSeasonLabel, getCanonicalSeasonLabelAtOffset } from "@/lib/season/season-label";
import { planBeschriftungsBasis } from "@/lib/contracts/vertragslaufzeit";
import { ermittleFensterSaisonId, ermittleLetzteSpieltageJeSaison } from "@/lib/foundation/transfer-window-zuordnung";
import { istTransferfensterGemeinsam } from "@/lib/market/transferfenster-gemeinsam";
import { resolveSeasonOneMarketBuyBlocker, isSeasonOneDraftBuySource } from "@/lib/season/transfer-season-policy";
import { recordFreeAgentFeed } from "@/lib/ai/transfer-window-profiler";
import {
  applyTransferBudgetSpend,
  resolveMarketSpendableCashForPlanner,
} from "@/lib/ai/ai-manager-apply-service";
import {
  buildSeasonDisciplinePlayerCountDisplayMap,
  buildSeasonDisciplinePlayerCountMap,
} from "@/lib/season/season-discipline-schedule";
import { getTransfermarktTierFromPoints, type TransfermarktRatingTier } from "@/lib/market/transfermarkt-sheet-stats";
import { ANGEBOT_QUELLE as ANGEBOT_TRANSFER_QUELLE } from "@/lib/market/angebot-lesen";
import { verbucheNoGo, zweiJaFuerKauf } from "@/lib/wechsel/zwei-ja-spielstand";
import { heimkehrMarke } from "@/lib/wechsel/herz";
import { evaluateAiNeeds } from "@/lib/ai/aiNeedsEngine";
import { computeTeamDisciplineRanks } from "@/lib/lineups/team-discipline-ranks";
import { buildLegacyMatchdayReadiness, type LegacyMatchdayReadinessStatus } from "@/lib/lineups/legacy-matchday-readiness";
import { loadLocalLegacyLineupContextFromGameState } from "@/lib/lineups/legacy-lineup-local-service";
import type { AiNeedSummary } from "@/lib/ai/types";
import { gehaltsNachlassFaktorFuerAbschluss, gehaltsNachlassKontext } from "@/lib/contracts/gehalts-nachlass-spielstand";
import { GEHALTS_POKER, istReicherKlub, pokerAusstiegVon } from "@/lib/contracts/gehalts-poker";
import { alleTraitsVon, klauselFuerVertrag, klauselTraitInfo, klauselZeilen } from "@/lib/marketing/marketing-klausel";
import { gehaltMitKlausel, klauselErlaubt } from "@/lib/marketing/marketing-modell";
import { werbesatzFuer } from "@/lib/marketing/werbesatz";
import { werbeKurveFuer, werbeklauselAktiv } from "@/lib/marketing/marketing-regel";
import type {
  DraftSteckbrief,
  TransfermarktBuyExecuteResult,
  TransfermarktBuyParams,
  TransfermarktBuyPreview,
} from "@/lib/market/transfermarkt-buy-service";
import type {
  AufloesungVorschau,
  TransfermarktSellExecuteResult,
  TransfermarktSellParams,
  TransfermarktSellPreview,
} from "@/lib/market/transfermarkt-sell-service";
import type {
  TransferHistoryReadParams,
  TransferHistoryReadResult,
} from "@/lib/market/transfer-history-read-service";
import type {
  TransfermarktFreeAgentItem,
  TransfermarktReadParams,
  TransfermarktReadResult,
} from "@/lib/market/transfermarkt-read-service";
import { neuerVertragEndSaison, vertragsEndSaison } from "@/lib/contracts/vertragsende";
import { teamKernAktivFuer } from "@/lib/resolve/team-kern";
import { geldplanSperrtKauf } from "@/lib/finance/klub-geldplan";
import { handelsklubSperrtKauf } from "@/lib/finance/handelsklub";

function roundValue(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}


const LOCAL_SYSTEM_SELL_SOURCES = new Set([
  "ai_preseason_market_sell",
  // Vorgemerkter Verkauf (Stempel `transferMitte`): laeuft, sobald das Fenster offen ist, fuer das Team des Menschen.
  "verkauf_vormerkung",
  // Angebot zwischen Teams (Stempel `angebotVorgang`): laeuft im offenen Fenster, Verkauf zum angenommenen Betrag.
  "angebot_vorgang",
  // Organic-squad-builder season-end sell cycle (flag OLY_ORGANIC_SQUAD_BUILDER). Like the other
  // AI-driven batch sell sources it runs inside the season_end transfer-window session, so it must
  // bypass the interactive sell-window gate — otherwise every organic sell is blocked with
  // "sell_only_at_season_end" and no trader/surplus flip ever executes across seasons.
  "ai_organic_squad_sell",
  // Weak-team upgrade swap (flag OLY_WEAK_TEAM_UPGRADE_SWAP): a distinct source for the season-end
  // hoarder churn-out so it is countable/auditable separately from ordinary surplus/profit sells.
  "ai_organic_squad_upgrade_sell",
  "emergency_negative_cash_liquidation",
  "preseason_proactive_cash_recovery_sell",
  "full_churn_roster_sell",
  "identity_vd_women_only_repair",
  "season1_autoprep_topup",
]);

function isLocalTransferSellWindowOpen(gameState: GameState) {
  if (isTransferSellPhaseOpen(gameState)) {
    return true;
  }
  // EIN GEMEINSAMES FENSTER (Chris 18.11.): verkauft wird nur noch im Transferfenster der neuen Saison.
  // Der Sonderweg „letzter Spieltag ist durch, die Saison steht aber noch auf season_active" war ein
  // Vorlauf des Saisonende-Verkaufsfensters und faellt mit ihm weg.
  if (istTransferfensterGemeinsam()) {
    return false;
  }
  const phase = gameState.gamePhase ?? "season_active";
  if (phase !== "season_active") {
    return false;
  }

  const matchdayIds = gameState.season.matchdayIds ?? [];
  const lastMatchdayId = matchdayIds[matchdayIds.length - 1] ?? gameState.matchdayState.matchdayId;
  const lastFixtures = gameState.seasonState.schedule.filter((fixture) => fixture.matchdayId === lastMatchdayId);
  const lastFixturesResolved = lastFixtures.length === 0 || lastFixtures.every((fixture) => fixture.status === "resolved");
  const hasLastMatchdayResult = (gameState.seasonState.matchdayResults ?? []).some(
    (result) => result.seasonId === gameState.season.id && result.matchdayId === lastMatchdayId,
  );
  const hasLastStandingsApply = (gameState.seasonState.standingsApplyLogs ?? []).some(
    (log) => log.seasonId === gameState.season.id && log.matchdayId === lastMatchdayId,
  );
  const activeMatchdayIsLast =
    gameState.matchdayState.matchdayId === lastMatchdayId || gameState.season.currentMatchday >= matchdayIds.length;

  return activeMatchdayIsLast &&
    gameState.matchdayState.status === "resolved" &&
    (lastFixturesResolved || (hasLastMatchdayResult && hasLastStandingsApply));
}

function isSystemTransferSellSource(source: string | null | undefined) {
  return typeof source === "string" && LOCAL_SYSTEM_SELL_SOURCES.has(source);
}

// S7: the buy transfer window (`isTransferBuyPhaseOpen`) was previously only checked at the route
// layer (`app/api/transfermarkt/buy`'s `evaluateGamePhaseAction`) — any other caller of this
// service bypassed it entirely. Every AI/system/admin buy path already labels itself with an
// explicit `transferSource` (e.g. "ai_roster_fill", "ai_preseason_market_buy") and runs its own
// season/phase gating upstream (these buys are frequently, and legitimately, executed outside the
// human buy_players/transfer_buy_phase window — e.g. the season-1 preseason draft). Only a call
// with NO transferSource — which is exactly what the human-facing buy route sends — is gated here,
// so this closes the human-facing gap (defense in depth on top of the route's own check) without
// re-litigating AI scheduling.
function isHumanInitiatedTransferSource(source: string | null | undefined) {
  return source == null || source.trim().length === 0;
}

/**
 * Vorstand plus SAISON_KREDIT (22.12., `lib/ai/ki-kredit-sperre.ts`): die KI schliesst einen teuren Vertrag nur, wenn die Vorschau bis Saisonende ihn ohne
 * weiteren Kredit traegt. Derselbe Sperrgrund wie beim Gehaltsrahmen, damit Planer und Anzeige damit umgehen wie bisher.
 */
export function pruefeKaufMitKreditSperre(gameState: GameState, teamId: string, input: Parameters<typeof pruefeKaufGegenVorstandFreigabe>[2], playerId: string) {
  // KAUF_ZUSAGE: was das Team schon zugesagt hat, ist aus beiden Töpfen und dem Kader vergeben.
  const zugesagt = zusagenReserviert(gameState, teamId, playerId);
  // HANDSCHLAG: angenommene Angebote (und KI-Gebote an Menschen) binden Ablöse, Gehalt und Platz genauso.
  const hand = handschlagGebunden(gameState, teamId, playerId);
  const gebunden = { abloese: zugesagt.abloese + hand.abloese, gehalt: zugesagt.gehalt + hand.gehalt, kader: zugesagt.kader + hand.kader };
  const vorstand = pruefeKaufGegenVorstandFreigabe(
    gameState,
    teamId,
    gebunden.kader === 0 ? input : { ...input, fee: input.fee + gebunden.abloese, salary: input.salary + gebunden.gehalt, rosterBefore: input.rosterBefore + gebunden.kader },
  );
  if (!vorstand.ok) return vorstand;
  // KLUB_GELDPLAN: die KI kauft nur, was ihr Geldplan uebrig laesst.
  if (geldplanSperrtKauf(gameState, teamId, { fee: input.fee, gehalt: input.salary, gehaltZugesagt: gebunden.gehalt, kaderVorher: input.rosterBefore + gebunden.kader, vertragslos: input.vereinslosMarktwert != null, kommtZumWechsel: zusageFensterLage(gameState)?.fenster === "wechsel" })) {
    return { ...vorstand, ok: false, reason: "vorstand_gehaltsbudget_nicht_freigegeben" };
  }
  // HANDELSKLUB: kauft nicht klar ueber Marktwert und nicht aus dem Kassensockel (bis zum Pflichtkader frei).
  if (input.rosterBefore >= pflichtKaderFuer(gameState) && !zusageImStartdraft(gameState) && handelsklubSperrtKauf(gameState, teamId, playerId, input.fee)) {
    return { ...vorstand, ok: false, reason: "vorstand_gehaltsbudget_nicht_freigegeben" };
  }
  const tragbar = kiKaufOhneKreditTragbar(gameState, teamId, { fee: input.fee, gehalt: input.salary, kaderVorher: input.rosterBefore, vertragslos: input.vereinslosMarktwert != null });
  return tragbar ? vorstand : { ...vorstand, ok: false, reason: "vorstand_gehaltsbudget_nicht_freigegeben" };
}

/** Startdraft: dort gilt der Draft-Plan, nicht die Kaufregel des Handelsklubs. */
const zusageImStartdraft = (gameState: GameState) => gameState.seasonState.leagueSetupStatus === "in_progress" || /(^|-)1$/.test(gameState.season.id);

/** Geschlossenes Fenster sperrt nicht: „Sofort“ für Vertragslose, oder eine Einigung, die erst im Fenster gebucht wird (nur Vorschau). */
function fensterSperreAufgehoben(gameState: GameState, params: Pick<TransfermarktBuyParams, "sofort" | "fuerFenster" | "playerId">): boolean {
  if (params.sofort && vereinslosSofortLage(gameState, params.playerId).moeglich) return true;
  return params.fuerFenster === true && zusageFensterLage(gameState) != null && istVertragslos(gameState, params.playerId);
}

function buildDiverseFreeAgentSlice(items: TransfermarktFreeAgentItem[], limit: number) {
  const bySportProfile = [...items].sort((left, right) => {
    const priceDelta = (left.marketValue ?? Number.POSITIVE_INFINITY) - (right.marketValue ?? Number.POSITIVE_INFINITY);
    if (priceDelta !== 0) {
      return priceDelta;
    }
    const leftAxisAverage = ((left.pow ?? 0) + (left.spe ?? 0) + (left.men ?? 0) + (left.soc ?? 0)) / 4;
    const rightAxisAverage = ((right.pow ?? 0) + (right.spe ?? 0) + (right.men ?? 0) + (right.soc ?? 0)) / 4;
    const axisDelta = rightAxisAverage - leftAxisAverage;
    if (axisDelta !== 0) {
      return axisDelta;
    }
    return left.name.localeCompare(right.name, "de", { numeric: true, sensitivity: "base" });
  });

  const classBuckets = new Map<string, TransfermarktFreeAgentItem[]>();
  for (const item of bySportProfile) {
    const key = item.className.trim().toLowerCase() || "unknown";
    const bucket = classBuckets.get(key) ?? [];
    bucket.push(item);
    classBuckets.set(key, bucket);
  }

  const orderedBuckets = [...classBuckets.entries()]
    .sort((left, right) => right[1].length - left[1].length)
    .map(([, bucket]) => bucket);

  const selected: TransfermarktFreeAgentItem[] = [];
  const seen = new Set<string>();
  const add = (item: TransfermarktFreeAgentItem | undefined) => {
    if (!item || seen.has(item.playerId) || selected.length >= limit) {
      return;
    }
    selected.push(item);
    seen.add(item.playerId);
  };

  const sportProfileTarget = Math.min(limit, Math.ceil(limit * 0.55));
  for (const item of bySportProfile) {
    add(item);
    if (selected.length >= sportProfileTarget) {
      break;
    }
  }

  let didAdd = true;

  while (selected.length < limit && didAdd) {
    didAdd = false;
    for (const bucket of orderedBuckets) {
      const next = bucket.shift();
      if (!next) {
        continue;
      }
      const before = selected.length;
      add(next);
      didAdd = didAdd || selected.length > before;
      if (selected.length >= limit) {
        break;
      }
    }
  }

  for (const item of bySportProfile) {
    add(item);
    if (selected.length >= limit) {
      break;
    }
  }

  return selected;
}

function buildAiPreviewFreeAgentSlice(items: TransfermarktFreeAgentItem[], limit: number) {
  const selected: TransfermarktFreeAgentItem[] = [];
  const seen = new Set<string>();
  const add = (item: TransfermarktFreeAgentItem | undefined) => {
    if (!item || seen.has(item.playerId) || selected.length >= limit) {
      return;
    }
    selected.push(item);
    seen.add(item.playerId);
  };

  const affordableCoverageTarget = Math.min(limit, Math.max(40, Math.ceil(limit * 0.35)));
  const affordableByValue = [...items]
    .filter((item) => item.marketValue != null && item.marketValue <= 35)
    .sort((left, right) => {
      const priceDelta = (left.marketValue ?? Number.POSITIVE_INFINITY) - (right.marketValue ?? Number.POSITIVE_INFINITY);
      if (priceDelta !== 0) return priceDelta;
      const leftAxisAverage = ((left.pow ?? 0) + (left.spe ?? 0) + (left.men ?? 0) + (left.soc ?? 0)) / 4;
      const rightAxisAverage = ((right.pow ?? 0) + (right.spe ?? 0) + (right.men ?? 0) + (right.soc ?? 0)) / 4;
      return rightAxisAverage - leftAxisAverage;
    });

  for (const item of affordableByValue) {
    add(item);
    if (selected.length >= affordableCoverageTarget) {
      break;
    }
  }

  for (const item of buildDiverseFreeAgentSlice(items, limit)) {
    add(item);
  }

  for (const item of affordableByValue) {
    add(item);
  }

  return selected;
}

type TransfermarktFreeAgentBrowseIndexEntry = Pick<
  TransfermarktFreeAgentItem,
  | "playerId"
  | "name"
  | "className"
  | "race"
  | "alignment"
  | "gender"
  | "subclasses"
  | "traitsPositive"
  | "traitsNegative"
  | "marketValue"
  | "salary"
  | "bracket"
  | "mercenary"
  | "pow"
  | "spe"
  | "men"
  | "soc"
>;

/**
 * Marktliste je Spielstand-Stand (Schlüssel: `marketContext.cacheKey`, ein neuer je Änderung am Stand). Darunter liegen die Varianten
 * (Ansicht, eigene Sperren). LECK (24.12.): beide Zwischenspeicher hatten keine Grenze, jeder neue Stand blieb bis zum Neustart liegen
 * (3 bis 4 MB). Jetzt bleiben nur die zuletzt benutzten Stände. Rückweg/Stellschraube: `OLY_MARKT_CACHE_STAENDE`.
 */
type FreeAgentStandCache = {
  base: Map<string, TransfermarktFreeAgentItem[]>;
  browse: Map<string, TransfermarktFreeAgentBrowseIndexEntry[]>;
};

const MARKT_CACHE_STAENDE_STANDARD = 2;
const freeAgentStandCaches = new Map<string, FreeAgentStandCache>();
/** Fuer wie viele Spielstaende die Markt-Zwischenspeicher etwas behalten (Freienliste und Markt-Kontext). */
const marktCacheStaende = () => Math.max(1, Math.round(Number(process.env.OLY_MARKT_CACHE_STAENDE) || MARKT_CACHE_STAENDE_STANDARD));

function freeAgentCacheFuer(standKey: string): FreeAgentStandCache {
  const eintrag = freeAgentStandCaches.get(standKey) ?? { base: new Map(), browse: new Map() };
  // Ans Ende hängen: verdrängt wird der am längsten nicht benutzte Stand.
  freeAgentStandCaches.delete(standKey);
  freeAgentStandCaches.set(standKey, eintrag);
  const grenze = marktCacheStaende();
  for (const alt of freeAgentStandCaches.keys()) {
    if (freeAgentStandCaches.size <= grenze) break;
    freeAgentStandCaches.delete(alt);
  }
  return eintrag;
}

export function freeAgentCacheStaendeForTests() {
  return freeAgentStandCaches.size;
}

/**
 * Finding #178: `localMarketContextCache` war ein VOELLIG unbegrenztes `Map` — kein Deckel, nicht
 * einmal ein Eintrags-Zaehler. Der Schluessel (`getLocalMarketContextKey`) enthaelt u. a.
 * `getPlayerPotentialCacheSignature()` und `getPlayerMarketCacheSignature()`, je ein sortierter
 * String-Dump UEBER ALLE SPIELER — bei einem vollen Save mehrstellig MB gross. Jeder je
 * angefasste Save erzeugte so einen neuen, nie verworfenen Eintrag (mehrere MB Schluesselstring +
 * ein `LocalMarketContext` mit eigenen Maps/Aggregaten je Team), fuer die Lebensdauer des
 * Prozesses. Gleiche LRU-Idiomatik wie `save-session-cache.ts`/`season-derivations-cache.ts`:
 * Eintrags-Deckel als Sicherheitsnetz, Byte-Deckel als eigentliche Grenze.
 */
type LocalMarketContextCacheEntry = {
  context: LocalMarketContext;
  approxBytes: number;
};

const DEFAULT_MAX_LOCAL_MARKET_CONTEXT_CACHE_ENTRIES = 8;
// `LocalMarketContext` haelt ueberwiegend Maps/Sets auf bereits existierende Objekte aus
// `gameState` (keine Tiefenkopie) — JSON.stringify wuerde das ohnehin nicht korrekt erfassen
// (Map/Set serialisieren zu "{}") und dabei den referenzierten `save` unnoetig komplett
// durchstringifizieren. Die Schaetzung nimmt deshalb die verlaesslich MESSBARE Groesse (den
// Schluesselstring, der den Potenzial-/Markt-Signatur-Dump traegt) plus einen kleinen Aufschlag
// je Spieler/Roster-Eintrag fuer die pro Team aufgebauten Aggregate.
const DEFAULT_MAX_LOCAL_MARKET_CONTEXT_CACHE_BYTES = 150_000_000;

let maxLocalMarketContextCacheEntries = DEFAULT_MAX_LOCAL_MARKET_CONTEXT_CACHE_ENTRIES;
let maxLocalMarketContextCacheBytes = DEFAULT_MAX_LOCAL_MARKET_CONTEXT_CACHE_BYTES;
let localMarketContextCacheApproxBytes = 0;

const localMarketContextCache = new Map<string, LocalMarketContextCacheEntry>();
const localMarketContextKeyCache = new WeakMap<GameState, string>();

/**
 * CI-OOM-FUND (15.11., Heap-Snapshot-Diff an `tests/arena-vorlauf-service.test.ts`, NACH dem
 * Finding-#178-Fix und NACH der Datei-Isolation aus PR #1452 -- die Datei crashte danach immer
 * noch GANZ ALLEIN): derselbe Fehler wie Finding #178, nur einen Cache weiter. `localNegotiationPreviewCache`
 * war ein VOELLIG unbegrenztes `Map` -- kein Eintrags-Deckel, kein Byte-Deckel -- UND fehlte
 * komplett in `invalidateLocalTransfermarktCachesForSave()`. Sein Schluessel
 * (`negotiationCacheKey` unten) beginnt mit `marketContext.cacheKey` -- demselben mehrstelligen-
 * MB-grossen Potenzial-/Markt-Signatur-Dump wie bei Finding #178 -- gefolgt von teamId/playerId/
 * Vertragsparametern. Jede einzelne vom KI-Draft GEPRUEFTE (nicht nur jede GEKAUFTE) Spieler-
 * Verhandlung erzeugt damit einen EIGENEN, nie verworfenen Eintrag mit demselben riesigen
 * Schluessel-Praefix. Gemessen an EINEM vollen 32-Team-Ligadraft (Heap-Snapshot nach
 * `invalidateLocalTransfermarktCachesForSave()` + Vollzyklus-GC): 366 Eintraege, 270 MB NUR an
 * Schluesselstrings (Werte nicht mitgerechnet) -- und `invalidateLocalTransfermarktCachesForSave()`
 * liess diese 366 Eintraege unveraendert stehen, weil die Funktion diesen Cache gar nicht kannte.
 * Vier solcher Baus (vier `it()`-Bloecke bzw. Setup-Versuche in einer Testdatei) haetten damit
 * schon ueber 1 GB allein in diesem einen, bis dahin unbeachteten Cache gehalten -- genau die
 * Groessenordnung, die den Default-Heap (~2 GB) sprengte. Gleiche Abwehr wie bei
 * `localMarketContextCache`: Eintrags-Deckel als Sicherheitsnetz, Byte-Deckel als eigentliche
 * Grenze, UND Aufnahme in die Save-Aufraeumfunktion.
 */
type LocalNegotiationPreviewCacheEntry = {
  value: ReturnType<typeof buildContractNegotiationPreview>;
  approxBytes: number;
};

const DEFAULT_MAX_LOCAL_NEGOTIATION_PREVIEW_CACHE_ENTRIES = 64;
// Der Wert selbst (eine Verhandlungs-Vorschau FUER EINEN Spieler) ist klein -- der Schluessel
// traegt praktisch die ganze Groesse (s. Fund oben). Der Byte-Deckel ist deshalb bewusst kleiner
// als bei `localMarketContextCache` (dort haelt JEDER Eintrag einen vollen Liga-Kontext vor, hier
// reicht ein Vielfaches weniger, weil ein Save binnen eines Laufs hunderte Verhandlungs-Varianten
// desselben Spielers pruefen kann, ohne dass das je ueber wenige zehn MB hinauswachsen soll).
const DEFAULT_MAX_LOCAL_NEGOTIATION_PREVIEW_CACHE_BYTES = 40_000_000;

let maxLocalNegotiationPreviewCacheEntries = DEFAULT_MAX_LOCAL_NEGOTIATION_PREVIEW_CACHE_ENTRIES;
let maxLocalNegotiationPreviewCacheBytes = DEFAULT_MAX_LOCAL_NEGOTIATION_PREVIEW_CACHE_BYTES;
let localNegotiationPreviewCacheApproxBytes = 0;

const localNegotiationPreviewCache = new Map<string, LocalNegotiationPreviewCacheEntry>();

function estimateLocalNegotiationPreviewApproxBytes(cacheKey: string): number {
  // Siehe Fund oben: der Schluessel (der den Markt-Kontext-Signatur-Dump als Praefix traegt) ist
  // der dominante Anteil -- der Wert selbst ist eine Handvoll Zahlen/Strings fuer EINEN Spieler.
  return cacheKey.length * 2 + 512;
}

function evictLocalNegotiationPreviewCacheToLimit() {
  while (
    localNegotiationPreviewCache.size > 0 &&
    (localNegotiationPreviewCache.size > maxLocalNegotiationPreviewCacheEntries ||
      localNegotiationPreviewCacheApproxBytes > maxLocalNegotiationPreviewCacheBytes)
  ) {
    const oldestKey = localNegotiationPreviewCache.keys().next().value;
    if (!oldestKey) {
      break;
    }
    const oldestEntry = localNegotiationPreviewCache.get(oldestKey);
    if (oldestEntry) {
      localNegotiationPreviewCacheApproxBytes -= oldestEntry.approxBytes;
    }
    localNegotiationPreviewCache.delete(oldestKey);
  }
  if (localNegotiationPreviewCache.size === 0) {
    localNegotiationPreviewCacheApproxBytes = 0;
  }
}

export function setLocalNegotiationPreviewCacheMaxEntries(maxEntries: number) {
  maxLocalNegotiationPreviewCacheEntries = Math.max(1, Math.round(maxEntries));
  evictLocalNegotiationPreviewCacheToLimit();
}

export function getLocalNegotiationPreviewCacheMaxEntries() {
  return maxLocalNegotiationPreviewCacheEntries;
}

export function setLocalNegotiationPreviewCacheMaxBytes(maxBytes: number) {
  maxLocalNegotiationPreviewCacheBytes = Math.max(1, Math.round(maxBytes));
  evictLocalNegotiationPreviewCacheToLimit();
}

export function getLocalNegotiationPreviewCacheMaxBytes() {
  return maxLocalNegotiationPreviewCacheBytes;
}

export function localNegotiationPreviewCacheSizeForTests() {
  return localNegotiationPreviewCache.size;
}

export function localNegotiationPreviewCacheApproxBytesForTests() {
  return localNegotiationPreviewCacheApproxBytes;
}

function estimateLocalMarketContextApproxBytes(cacheKey: string, gameState: GameState): number {
  const keyBytes = cacheKey.length * 2;
  const perPlayerOverheadBytes = gameState.players.length * 160;
  const perRosterOverheadBytes = gameState.rosters.length * 96;
  return keyBytes + perPlayerOverheadBytes + perRosterOverheadBytes;
}

function evictLocalMarketContextCacheToLimit() {
  while (
    localMarketContextCache.size > 0 &&
    (localMarketContextCache.size > maxLocalMarketContextCacheEntries ||
      localMarketContextCacheApproxBytes > maxLocalMarketContextCacheBytes)
  ) {
    const oldestKey = localMarketContextCache.keys().next().value;
    if (!oldestKey) {
      break;
    }
    const oldestEntry = localMarketContextCache.get(oldestKey);
    if (oldestEntry) {
      localMarketContextCacheApproxBytes -= oldestEntry.approxBytes;
    }
    localMarketContextCache.delete(oldestKey);
  }
  // Die Byte-Schaetzung oben zaehlt den ganzen Spielstand NICHT mit, den jeder Kontext ueber `save`/`gameState` festhaelt (am Live-Abbild
  // 28.12.: rund 50 MB je altem Stand, bei 8 Eintraegen knapp 400 MB). Darum zusaetzlich: Eintraege nur fuer die juengsten Staende.
  const behalten = new Set<GameState>();
  const grenze = marktCacheStaende();
  // Vom juengsten Eintrag rueckwaerts: die ersten `grenze` Staende bleiben, Eintraege aelterer Staende gehen.
  for (const [key, entry] of [...localMarketContextCache.entries()].reverse()) {
    if (behalten.size < grenze) behalten.add(entry.context.gameState);
    if (!behalten.has(entry.context.gameState)) {
      localMarketContextCacheApproxBytes -= entry.approxBytes;
      localMarketContextCache.delete(key);
    }
  }
  if (localMarketContextCache.size === 0) {
    localMarketContextCacheApproxBytes = 0;
  }
}

export function setLocalMarketContextCacheMaxEntries(maxEntries: number) {
  maxLocalMarketContextCacheEntries = Math.max(1, Math.round(maxEntries));
  evictLocalMarketContextCacheToLimit();
}

export function getLocalMarketContextCacheMaxEntries() {
  return maxLocalMarketContextCacheEntries;
}

export function setLocalMarketContextCacheMaxBytes(maxBytes: number) {
  maxLocalMarketContextCacheBytes = Math.max(1, Math.round(maxBytes));
  evictLocalMarketContextCacheToLimit();
}

export function getLocalMarketContextCacheMaxBytes() {
  return maxLocalMarketContextCacheBytes;
}

export function localMarketContextCacheSizeForTests() {
  return localMarketContextCache.size;
}

export function localMarketContextCacheApproxBytesForTests() {
  return localMarketContextCacheApproxBytes;
}

// MARKT_PREIS_GLEICH (20.12.): der Kaufpreis am Markt und die Verkaufs-Deckelung lesen dieselbe Funktion (`lib/market/markt-preis-gleich.ts`).
// MARKTWERT-MODELL (21.12., Stempel `marktwertModell`): der Kaufpreis ist der neue Marktwert; ohne Stempel `neu` wie bisher.
const getPlayerMarketValue = (player: Player, gameState?: GameState | null) => marktKaufpreisFuer(player, gameState);
const getPlayerSalary = (player: Player) => resolvePlayerEconomyContract({ player }).salary;

function getQuickPotentialBand(score: number | null | undefined) {
  const value = typeof score === "number" && Number.isFinite(score) ? score : 0;
  if (value >= 88) return "elite" as const;
  if (value >= 72) return "high" as const;
  if (value >= 50) return "medium" as const;
  return "low" as const;
}

function mapStarScoutingFields(snapshot: PlayerStarScoutingSnapshot) {
  return {
    axisStarsDisplay: snapshot.revealedCurrentStars.displayLabel,
    axisStarsOverall: snapshot.revealedCurrentStars.overall,
    axisStarsPow: snapshot.revealedCurrentStars.pow,
    axisStarsSpe: snapshot.revealedCurrentStars.spe,
    axisStarsMen: snapshot.revealedCurrentStars.men,
    axisStarsSoc: snapshot.revealedCurrentStars.soc,
    potentialStarsDisplay: snapshot.revealedPotentialStars.displayLabel,
    potentialStarsMin: snapshot.revealedPotentialStars.overallMin,
    potentialStarsMax: snapshot.revealedPotentialStars.overallMax,
    potentialGapStars: snapshot.potentialGap,
  };
}

function buildStarFieldsForPlayer(input: {
  gameState: GameState;
  player: Player;
  saveId: string;
  scoutingLevel: number;
}) {
  if (input.scoutingLevel <= 0) {
    return {
      axisStarsDisplay: "Scouting nötig",
      axisStarsOverall: null,
      axisStarsPow: null,
      axisStarsSpe: null,
      axisStarsMen: null,
      axisStarsSoc: null,
      potentialStarsDisplay: "Potenzial unbekannt",
      potentialStarsMin: null,
      potentialStarsMax: null,
      potentialGapStars: null,
    };
  }
  return mapStarScoutingFields(
    buildPlayerStarScoutingSnapshot({
      gameState: input.gameState,
      player: input.player,
      saveId: input.saveId,
      scoutingLevel: input.scoutingLevel,
    }),
  );
}

function getQuickProgressionTier(score: number | null | undefined): TransfermarktFreeAgentItem["currentAbilityTier"] {
  const value = typeof score === "number" && Number.isFinite(score) ? score : 0;
  if (value >= 99) return "99";
  return getTransfermarktTierFromPoints(value) as TransfermarktFreeAgentItem["currentAbilityTier"];
}

export type LocalTransfermarktRunContext = {
  persistence: PersistenceService;
  save: PersistedSaveGame;
  deferredWrites: number;
  pendingDerivationPlayerIds: string[];
};

function trackDerivationPlayerId(context: LocalTransfermarktRunContext, playerId: string) {
  if (!context.pendingDerivationPlayerIds.includes(playerId)) {
    context.pendingDerivationPlayerIds.push(playerId);
  }
}

function persistTransfermarktGameState(
  persistence: PersistenceService,
  saveId: string,
  gameState: GameState,
  affectedPlayerIds: string[] = [],
) {
  const materialized = withIncrementalSeasonDerivationsAfterTransfer(gameState, affectedPlayerIds);
  /**
   * JEDE Transfer-Buchung im Saisonende-Fenster zieht die gespeicherte GuV nach — Kauf wie
   * Verkauf verschieben Gehälter, und damit die Zahl, die der Finanzen-Reiter aus dem Spielstand
   * liest. Ohne das veraltete sie ab der ersten Buchung wieder gegenüber dem live rechnenden
   * Saisonstand (Meldung `1rh8lx`).
   *
   * HIER und nicht an den einzelnen Aufrufern, weil hier alle Schreibwege zusammenlaufen — und
   * zwar in der richtigen Körnung: Einzelaktionen des Spielers schreiben direkt (eine
   * Nachbuchung je Aktion), KI-Läufe sammeln über `LocalTransfermarktRunContext` und schreiben
   * gebündelt über `flushLocalTransfermarktRunContext` (eine Nachbuchung je Lauf, nicht je
   * verkauftem Spieler). Am Aufrufer verteilt wäre genau diese Bündelung verlorengegangen.
   *
   * Außerhalb des Saisonende-Fensters ist der Aufruf ein Nichtstun — siehe die beiden Riegel in
   * `zieheSaisonstandGuvNachImSaisonendfenster`.
   */
  return persistence.saveSingleplayerState(saveId, zieheSaisonstandGuvNachImSaisonendfenster(materialized));
}

function getPlayerPotentialCacheSignature(gameState: GameState) {
  return (gameState.playerPotential ?? [])
    .map((entry) => `${entry.playerId}:${entry.hiddenPotentialScore ?? "-"}:${entry.confidence ?? 0}:${entry.source}`)
    .sort()
    .join("|");
}

function getPlayerMarketCacheSignature(gameState: GameState) {
  return gameState.players
    .map((player) =>
      [
        player.id,
        player.name,
        player.className,
        player.race,
        getPlayerMarketValue(player, gameState) ?? "-",
        getPlayerSalary(player) ?? "-",
        player.coreStats.pow,
        player.coreStats.spe,
        player.coreStats.men,
        player.coreStats.soc,
      ].join(":"),
    )
    .sort()
    .join("|");
}

function normalizeTransfermarktTier(value: string | null | undefined): TransfermarktRatingTier | null {
  if (!value) {
    return null;
  }

  return ["S+", "S", "A", "B", "C", "D", "E", "F"].includes(value)
    ? (value as TransfermarktRatingTier)
    : null;
}

type NeedAxis = "pow" | "spe" | "men" | "soc";

function getNeedMatchLabel(score: number | null) {
  if (score == null) {
    return null;
  }
  if (score >= 72) return "Top-Bedarf";
  if (score >= 48) return "guter Bedarf";
  if (score >= 26) return "situativ";
  return "kaum Bedarf";
}

function getNeedMatchTone(score: number | null): TransfermarktFreeAgentItem["needMatchTone"] {
  if (score == null) {
    return null;
  }
  if (score >= 72) return "strong";
  if (score >= 48) return "good";
  if (score >= 26) return "thin";
  return "none";
}

function buildNeedMatchSignal(input: {
  item: Pick<TransfermarktFreeAgentItem, "pow" | "spe" | "men" | "soc" | "preferredDisciplineIds" | "bracket" | "marketValueSalaryRatio">;
  needs: AiNeedSummary | null;
  rosterCount: number;
  playerMin: number | null;
  playerOpt: number | null;
}) {
  if (!input.needs) {
    return {
      needMatchScore: null,
      needMatchLabel: null,
      needMatchTone: null,
      needMatchAxes: [],
      needMatchReasons: [],
      needMatchBreakdown: null,
    };
  }

  const axisValues: Record<NeedAxis, number> = {
    pow: input.item.pow ?? 0,
    spe: input.item.spe ?? 0,
    men: input.item.men ?? 0,
    soc: input.item.soc ?? 0,
  };
  const identityAxisEntries = (Object.entries(input.needs.identityAxisWeights) as Array<[NeedAxis, number]>)
    .sort((left, right) => right[1] - left[1]);
  const axisNeedEntries = (Object.entries(input.needs.axisDeficits) as Array<[NeedAxis, number]>)
    .filter(([, deficit]) => deficit > 0.04)
    .sort((left, right) => right[1] - left[1]);
  const identityFitScore = identityAxisEntries.reduce((sum, [axis, weight], index) => {
    const axisValue = axisValues[axis];
    const normalized = Math.max(0, Math.min(1, (axisValue - 35) / 30));
    const priorityMultiplier = index === 0 ? 1.18 : index === 1 ? 1.02 : 0.76;
    return sum + weight * normalized * 38 * priorityMultiplier;
  }, 0);
  const weightedAxisScore = axisNeedEntries.reduce((sum, [axis, deficit], index) => {
    const axisValue = axisValues[axis];
    const normalized = Math.max(0, Math.min(1, (axisValue - 38) / 34));
    const specialistLift = Math.max(0, axisValue - 58) / 26;
    const priorityMultiplier = index === 0 ? 1.24 : index === 1 ? 1.08 : 0.92;
    return sum + deficit * normalized * 34 * priorityMultiplier + specialistLift * deficit * 10;
  }, 0);
  const bestAxisValue = Math.max(axisValues.pow, axisValues.spe, axisValues.men, axisValues.soc);
  const averageAxisValue = (axisValues.pow + axisValues.spe + axisValues.men + axisValues.soc) / 4;
  const rosterGapScore = input.needs.rosterGap * Math.max(0, Math.min(15, (averageAxisValue - 34) / 4.5));
  const belowMinimumPressure =
    input.playerMin != null && input.rosterCount < input.playerMin
      ? Math.max(0, Math.min(1, (input.playerMin - input.rosterCount) / Math.max(input.playerMin, 1)))
      : 0;
  const depthQualityScore =
    belowMinimumPressure > 0
      ? (3 + Math.max(0, Math.min(5, (bestAxisValue - 42) / 8)) + Math.max(0, Math.min(4, (input.item.marketValueSalaryRatio ?? 0) * 0.8))) *
        belowMinimumPressure
      : 0;
  const preferredDisciplineScore = input.item.preferredDisciplineIds.some((disciplineId) => input.needs?.topNeedDisciplineIds.includes(disciplineId))
    ? 10
    : 0;
  const valueReliefScore = input.item.marketValueSalaryRatio != null ? Math.min(8, input.item.marketValueSalaryRatio * 1.1) : 0;
  const premiumOverfillPenalty =
    input.playerOpt != null &&
    input.rosterCount >= input.playerOpt &&
    input.item.bracket != null &&
    input.item.bracket <= 2
      ? 10
      : 0;
  const score = roundValue(
    Math.max(
      0,
      Math.min(
        100,
        identityFitScore +
          weightedAxisScore +
          rosterGapScore +
          depthQualityScore +
          preferredDisciplineScore +
          valueReliefScore -
          premiumOverfillPenalty,
      ),
    ),
    1,
  );
  const axes = input.needs.uncoveredNeedAxes
    .filter((axis) => axisValues[axis] >= 45)
    .sort((left, right) => (input.needs?.axisDeficits[right] ?? 0) * axisValues[right] - (input.needs?.axisDeficits[left] ?? 0) * axisValues[left])
    .slice(0, 3);
  const reasons: string[] = [];
  if (axes.length > 0) {
    reasons.push(`deckt ${axes.map((axis) => axis.toUpperCase()).join("/")}`);
  }
  if (rosterGapScore >= 3 || depthQualityScore >= 4) {
    reasons.push("gute Kader-Tiefe");
  }
  if (preferredDisciplineScore > 0) {
    reasons.push("trifft Top-Diszi-Bedarf");
  }
  if (valueReliefScore >= 4) {
    reasons.push("gutes MW/Gehalt");
  }
  if (premiumOverfillPenalty > 0) {
    reasons.push("Premium bei vollem Kader");
  }

  return {
    needMatchScore: score,
    needMatchLabel: getNeedMatchLabel(score),
    needMatchTone: getNeedMatchTone(score),
    needMatchAxes: axes,
    needMatchReasons: reasons,
    needMatchBreakdown: {
      identityFitScore: roundValue(identityFitScore, 1),
      axisScore: roundValue(weightedAxisScore, 1),
      rosterGapScore: roundValue(rosterGapScore, 1),
      depthQualityScore: roundValue(depthQualityScore, 1),
      preferredDisciplineScore: roundValue(preferredDisciplineScore, 1),
      valueReliefScore: roundValue(valueReliefScore, 1),
      premiumOverfillPenalty: roundValue(premiumOverfillPenalty, 1),
      totalScore: score,
    },
  };
}

function getTeamRosterCacheSignature(gameState: GameState, teamId: string) {
  return gameState.rosters
    .filter((entry) => entry.teamId === teamId)
    .map((entry) => `${entry.id}:${entry.playerId}:${entry.salary}:${entry.currentValue ?? "-"}:${entry.contractLength}:${entry.contractShape ?? "-"}:${entry.yearlySalarySchedule?.map((row) => row.salary).join(",") ?? "-"}`)
    .sort()
    .join("|");
}

function getRosterPlayers(playersById: Map<string, Player>, rosterEntries: RosterEntry[]) {
  return rosterEntries
    .map((entry) => ({
      entry,
      player: playersById.get(entry.playerId) ?? null,
    }))
    .filter((item): item is { entry: RosterEntry; player: Player } => Boolean(item.player));
}

function getVisibleRosterSalaryTotal(rosterPlayers: Array<{ entry: RosterEntry; player: Player }>) {
  return roundValue(
    rosterPlayers.reduce(
      (sum, item) => sum + (resolvePlayerEconomyContract({ player: item.player, rosterEntry: item.entry }).salary ?? 0),
      0,
    ),
    2,
  );
}

function getVisibleRosterMarketValueTotal(rosterPlayers: Array<{ entry: RosterEntry; player: Player }>) {
  return roundValue(
    rosterPlayers.reduce(
      (sum, item) => sum + (resolvePlayerEconomyContract({ player: item.player, rosterEntry: item.entry }).marketValue ?? 0),
      0,
    ),
    2,
  );
}

function getTopDisciplineScores(input: {
  saveId: string;
  disciplinesById: Map<string, string>;
  disciplinePlayerCountById?: Map<string, number | null>;
  // W4 (docs/design/battle-mode-20-spieltage-recherche-06-09.md Abschnitt 1.8/5): Anzeige-Label
  // dazu -- bei zwei unterschiedlichen Saison-Vorkommen (Battle Mode, repeat=2) "4 · 6" statt nur
  // die eine Zahl aus `disciplinePlayerCountById`.
  disciplinePlayerCountLabelById?: Map<string, string | null>;
  teamDisciplineRankById?: Map<string, number | null>;
  player: Player;
  scoutingLevel?: number | null;
}) {
  return buildScoutedDisciplineTiers({
    saveId: input.saveId,
    playerId: input.player.id,
    scoutingLevel: input.scoutingLevel,
    disciplines: Object.entries(input.player.disciplineRatings).map(([disciplineId, score]) => ({
      disciplineId,
      disciplineName: input.disciplinesById.get(disciplineId) ?? disciplineId,
      score,
    })),
    topN: 5,
  }).map((entry) => {
    const playerCount = input.disciplinePlayerCountById?.get(entry.disciplineId) ?? null;
    return {
      disciplineId: entry.disciplineId,
      disciplineName: entry.disciplineName,
      scoreTier: entry.scoreTier,
      displayedScore: entry.displayedScore,
      ppsLastSeason: null,
      playerCount,
      playerCountLabel:
        input.disciplinePlayerCountLabelById?.get(entry.disciplineId) ??
        (playerCount != null ? String(playerCount) : null),
      teamRank: input.teamDisciplineRankById?.get(entry.disciplineId) ?? null,
    };
  });
}

function buildLocalTeamDisciplineRankMap(gameState: GameState, teamId: string) {
  const disciplineIds = gameState.disciplines.map((discipline) => discipline.id);
  const scoreByPlayerAndDiscipline = new Map<string, number>();
  for (const player of gameState.players) {
    Object.entries(player.disciplineRatings ?? {}).forEach(([disciplineId, score]) => {
      if (typeof score === "number" && Number.isFinite(score)) {
        scoreByPlayerAndDiscipline.set(`${player.id}::${disciplineId}`, score);
      }
    });
  }
  const ranks = computeTeamDisciplineRanks({
    teamId,
    teamIds: gameState.teams.map((team) => team.teamId),
    disciplineIds,
    rosterAssignments: gameState.rosters.map((entry) => ({
      teamId: entry.teamId,
      playerId: entry.playerId,
    })),
    scoreByPlayerAndDiscipline,
  });
  return new Map(Object.entries(ranks).map(([disciplineId, rankEntry]) => [disciplineId, rankEntry.rank ?? null] as const));
}

function derivePromisedRoleForBuy(input: {
  explicitRole?: RosterPromisedRole | null;
  contractLength: number;
  purchasePrice: number | null;
  rosterBefore: number;
}): RosterPromisedRole {
  if (input.explicitRole) {
    return input.explicitRole;
  }

  if (input.contractLength >= 4 || (input.purchasePrice ?? 0) >= 35 || input.rosterBefore < 6) {
    return "starter";
  }
  if (input.contractLength >= 2 || (input.purchasePrice ?? 0) >= 18) {
    return "rotation";
  }
  return "prospect";
}

function resolveLocalSave(saveId?: string) {
  const persistence = createPersistenceService();
  const requestedSave = saveId ? persistence.getSaveById(saveId) : null;
  if (saveId && !requestedSave) {
    throw new Error(`SQLite save ${saveId} could not be resolved.`);
  }
  // Den aktiven Stand nur laden, wenn keiner verlangt ist: im Abschluss-Kindprozess kostete das sonst einen zweiten ganzen Spielstand
  // aus der Datenbank (rund 1,4 s und dessen Speicher), der gleich wieder verworfen wurde.
  const save =
    requestedSave ??
    persistence.getActiveSave() ??
    persistence.bootstrapSingleplayerSave().save;

  if (!save) {
    throw new Error("SQLite save could not be loaded.");
  }

  return { persistence, save };
}

function getLocalRunContext(params: { localRunContext?: unknown }): LocalTransfermarktRunContext | null {
  const candidate = params.localRunContext as LocalTransfermarktRunContext | null | undefined;
  if (!candidate || typeof candidate !== "object" || !candidate.save || !candidate.persistence) {
    return null;
  }
  return candidate;
}

export function createLocalTransfermarktRunContext(input: {
  save: PersistedSaveGame;
  persistence?: PersistenceService;
}): LocalTransfermarktRunContext {
  return {
    persistence: input.persistence ?? createPersistenceService(),
    save: input.save,
    deferredWrites: 0,
    pendingDerivationPlayerIds: [],
  };
}

export function flushLocalTransfermarktRunContext(context: LocalTransfermarktRunContext) {
  context.save = persistTransfermarktGameState(
    context.persistence,
    context.save.saveId,
    context.save.gameState,
    context.pendingDerivationPlayerIds,
  );
  context.deferredWrites = 0;
  context.pendingDerivationPlayerIds = [];
  return context.save;
}

type LocalTransfermarktBuyContext = {
  marketContext: LocalMarketContext;
  save: ReturnType<typeof resolveLocalSave>["save"];
  gameState: GameState;
  team: GameState["teams"][number] | null;
  player: Player | null;
  teamIdentity: GameState["teamIdentities"][number] | null;
  teamStrategyProfile: ReturnType<typeof getTeamStrategyProfile> | null;
  teamRoster: RosterEntry[];
  rosterPlayers: Array<{ entry: RosterEntry; player: Player }>;
  playerAlreadyOwned: boolean;
  recentlySoldBySameTeam: ReturnType<typeof getRecentlySoldBySameTeam>;
  purchasePrice: number | null;
  marketValueReference: number | null;
  salary: number | null;
  cashBefore: number | null;
  salaryBefore: number | null;
  marketValueBefore: number | null;
  rosterBefore: number;
  contractLength: number;
  contractShape: ContractShape;
  priorRejectedNegotiation: boolean;
  /** Affront-Regel (verhandlung-rework.md Abschnitt 4.3), s. resolveLocalTransfermarktBuyContext. */
  affrontRetreat: boolean;
  /** Verhandlungsgedaechtnis aus dem Draft (verhandlung-rework.md Abschnitt 9.1/9.3). */
  priorDefianceSurchargePct: number;
  lastCounterSalary: number | null;
  lastNegotiatedSalary: number | null;
  genannteForderungGehalt: number | null;
  promisedRole: RosterPromisedRole;
  /** VERTRAGS_PUNKTE: Rolle und Klauseln am Draft-Tisch, sonst `null`. */
  vertragsPunkte: VertragsPunkteAnsicht | null;
  blockingReasons: string[];
  warnings: string[];
  /** FESTE VERKÄUFE: der Stand nach den sicheren Verkäufen, nur bei einer Einigung fürs Fenster. */
  fest: ReturnType<typeof standMitFestenVerkaeufen> | null;
};

type LocalTeamMarketContext = {
  team: GameState["teams"][number];
  teamIdentity: GameState["teamIdentities"][number] | null;
  teamStrategyProfile: ReturnType<typeof getTeamStrategyProfile>;
  rosterEntries: RosterEntry[];
  rosterPlayers: Array<{ entry: RosterEntry; player: Player }>;
  visiblePlayers: Player[];
  rosterCount: number;
  salaryTotal: number;
  marketValueTotal: number;
  playerMin: number | null;
  playerOpt: number | null;
  cash: number;
  rosterCacheSignature: string;
};

type LocalMarketContext = {
  save: ReturnType<typeof resolveLocalSave>["save"];
  gameState: GameState;
  playersById: Map<string, Player>;
  teamsById: Map<string, GameState["teams"][number]>;
  teamIdentityById: Map<string, GameState["teamIdentities"][number]>;
  disciplinesById: Map<string, string>;
  rosterPlayerIds: Set<string>;
  rostersByTeamId: Map<string, RosterEntry[]>;
  teamContextsById: Map<string, LocalTeamMarketContext>;
  cacheKey: string;
};

function getLocalMarketContextKey(save: ReturnType<typeof resolveLocalSave>["save"]) {
  const gameState = save.gameState;
  const cached = localMarketContextKeyCache.get(gameState);
  if (cached) {
    return cached;
  }

  // TEMPO (24.12.): der Inhalts-Dump ist rund 400 kB lang und steckte als Vorsatz in jedem Verhandlungs-Schluessel
  // (je geprueftem Spieler neu zusammengesetzt und gehasht). Darum steht im Schluessel nur sein Fingerabdruck.
  const inhalt = [
    buildGameStateContentSignature(gameState),
    gameState.season.id,
    gameState.players.length,
    gameState.rosters.length,
    gameState.transferHistory.length,
    getPlayerPotentialCacheSignature(gameState),
    getPlayerMarketCacheSignature(gameState),
    gameState.schattenWelt ? `sw${gameState.schattenWelt.letzterAbschluss}` : "",
  ].join(":");
  // Der Spielstand-Name bleibt vorne: `invalidateLocalTransfermarktCachesForSave` raeumt nach diesem Vorsatz.
  const cacheKey = `${save.saveId}:${createHash("sha1").update(inhalt).digest("base64")}`;
  localMarketContextKeyCache.set(gameState, cacheKey);
  return cacheKey;
}

/**
 * Schluessel je Spielstand-OBJEKT statt je Inhalt (Liga-Draft, 19.11., docs/design/draft-ki-tempo-19-11.md): der Inhaltsschluessel
 * (`getLocalMarketContextKey`) summiert und sortiert die Daten aller ~3000 Spieler und kostete ~70 ms je KI-Pick — gut die
 * Haelfte der Rechenzeit eines Picks. Im Draft bringt jeder Kauf einen neuen Spielstand mit neuem Inhalt, der Zwischenspeicher
 * trifft also nie; ein je Objekt eindeutiger Schluessel liefert dieselben Ergebnisse (Treffer nur fuer genau diesen Stand, wie
 * der Inhaltsschluessel) und der Kontext landet nicht im Zwischenspeicher. 22.12.: gilt fuer JEDEN Kauf im Laufkontext, auch
 * den Blocklauf (dort kostete der Inhaltsschluessel rund 14 % der Draftzeit).
 */
const localRunContextKeyCache = new WeakMap<GameState, string>();
let localRunContextKeyCounter = 0;
function getLocalRunContextKey(save: ReturnType<typeof resolveLocalSave>["save"]) {
  let key = localRunContextKeyCache.get(save.gameState);
  if (!key) {
    localRunContextKeyCounter += 1;
    key = `${save.saveId}:lauf:${localRunContextKeyCounter}`;
    localRunContextKeyCache.set(save.gameState, key);
  }
  return key;
}

function buildLocalMarketContext(
  save: ReturnType<typeof resolveLocalSave>["save"],
  options?: { ohneInhaltsSchluessel?: boolean },
): LocalMarketContext {
  const gameState = save.gameState;
  const ohneZwischenspeicher = options?.ohneInhaltsSchluessel === true;
  const cacheKey = ohneZwischenspeicher ? getLocalRunContextKey(save) : getLocalMarketContextKey(save);
  const cached = ohneZwischenspeicher ? undefined : localMarketContextCache.get(cacheKey);
  if (cached) {
    // LRU-Touch: bei einem Treffer an die juengste Position verschieben (Delete+Set aendert bei
    // einer Map die Iterationsreihenfolge), damit ein wiederholt genutzter Save nicht verdraengt
    // wird, waehrend sich der Deckel an seltener genutzten Eintraegen abarbeitet.
    localMarketContextCache.delete(cacheKey);
    localMarketContextCache.set(cacheKey, cached);
    return cached.context;
  }

  const playersById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const teamsById = new Map(gameState.teams.map((team) => [team.teamId, team] as const));
  const teamIdentityById = new Map(gameState.teamIdentities.map((identity) => [identity.teamId, identity] as const));
  const disciplinesById = new Map(gameState.disciplines.map((discipline) => [discipline.id, discipline.name] as const));
  const rosterPlayerIds = new Set(gameState.rosters.map((entry) => entry.playerId));
  // SCHATTEN-WELT (T1, 19.12.): wer im Ausland unter Vertrag steht, ist hier nicht frei (Markt, KI-Kaeufe, Kaufpruefung).
  for (const schattenId of schattenSpielerIds(gameState)) rosterPlayerIds.add(schattenId);
  const rostersByTeamId = new Map<string, RosterEntry[]>();
  for (const rosterEntry of gameState.rosters) {
    const roster = rostersByTeamId.get(rosterEntry.teamId);
    if (roster) {
      roster.push(rosterEntry);
    } else {
      rostersByTeamId.set(rosterEntry.teamId, [rosterEntry]);
    }
  }

  const teamContextsById = new Map<string, LocalTeamMarketContext>();
  for (const team of gameState.teams) {
    const rosterEntries = rostersByTeamId.get(team.teamId) ?? [];
    const rosterPlayers = getRosterPlayers(playersById, rosterEntries);
    const teamIdentity = teamIdentityById.get(team.teamId) ?? null;
    teamContextsById.set(team.teamId, {
      team,
      teamIdentity,
      teamStrategyProfile: getTeamStrategyProfile(gameState, team.teamId),
      rosterEntries,
      rosterPlayers,
      visiblePlayers: rosterPlayers.map((item) => item.player),
      rosterCount: rosterEntries.length,
      salaryTotal: getVisibleRosterSalaryTotal(rosterPlayers),
      marketValueTotal: getVisibleRosterMarketValueTotal(rosterPlayers),
      playerMin: teamIdentity?.playerMin ?? null,
      playerOpt: teamIdentity?.playerOpt ?? null,
      cash: team.cash,
      rosterCacheSignature: getTeamRosterCacheSignature(gameState, team.teamId),
    });
  }

  const context: LocalMarketContext = {
    save,
    gameState,
    playersById,
    teamsById,
    teamIdentityById,
    disciplinesById,
    rosterPlayerIds,
    rostersByTeamId,
    teamContextsById,
    cacheKey,
  };
  if (ohneZwischenspeicher) return context;
  const approxBytes = estimateLocalMarketContextApproxBytes(cacheKey, gameState);
  localMarketContextCache.set(cacheKey, { context, approxBytes });
  localMarketContextCacheApproxBytes += approxBytes;
  evictLocalMarketContextCacheToLimit();
  return context;
}

type KaufVerhandlungsFelder = Pick<
  LocalTransfermarktBuyContext,
  | "marketContext"
  | "gameState"
  | "team"
  | "player"
  | "teamIdentity"
  | "teamStrategyProfile"
  | "rosterPlayers"
  | "contractLength"
  | "contractShape"
  | "priorRejectedNegotiation"
  | "affrontRetreat"
  | "priorDefianceSurchargePct"
  | "lastCounterSalary"
  | "lastNegotiatedSalary"
  | "genannteForderungGehalt"
  | "vertragsPunkte"
> & {
  /** Das Draft-Gehalt (nur fuer die Draft-Verhandlung gebraucht). */
  salary?: number | null;
};

/** Der Steckbrief am Draft-Tisch: dieselbe Einschätzung wie in der Fundliste der Aufträge (im Nebel nur Spannen). */
function draftSteckbriefFuer(gameState: GameState, teamId: string, player: NonNullable<LocalTransfermarktBuyContext["player"]>): DraftSteckbrief {
  const { alterAnzeige } = spielerEinschaetzungFuer(gameState, teamId, player);
  return {
    alter: alterAnzeige.alter,
    alterWort: alterAnzeige.worte.risiko?.wort ?? alterAnzeige.worte.verlauf?.wort ?? null,
    ...scoutPlanEinordnungFuer(gameState, teamId, player),
  };
}

/** EXTRA-HANDGELD (Stempel `handgeldAufschlag`): wo es Handgeld gibt (Vertragslose, Vorvertrag) und am Draft-Tisch (dort nur das Extra, `draftExtraHandgeld`). */
function kaufHandgeldAufschlag(params: TransfermarktBuyParams, gameState: GameState, player: LocalTransfermarktBuyContext["player"]) {
  const moeglich =
    (params.draftFestkonditionen !== true || params.draftVerhandlung === true) &&
    player != null &&
    handgeldAufschlagAktivFuer(gameState) &&
    (params.purchasePriceOverrideReason === "vorvertrag" || (!params.klubAbloese && !gameState.rosters.some((entry) => entry.playerId === player.id)));
  return { moeglich, betrag: moeglich ? aufschlagBetrag(params.handgeldAufschlag) : 0 };
}

/** Die Verhandlung eines Kaufs (Forderung, Angebot, Jahresplan): EINE Rechnung fuer Verhandlungstisch, Kauf und Markt-Liste. */
function kaufVerhandlung(params: TransfermarktBuyParams, felder: KaufVerhandlungsFelder) {
  const {
    marketContext,
    gameState,
    team,
    player,
    teamIdentity,
    teamStrategyProfile,
    rosterPlayers,
    contractLength,
    contractShape,
    priorRejectedNegotiation,
    affrontRetreat,
    priorDefianceSurchargePct,
    lastCounterSalary,
    lastNegotiatedSalary,
    genannteForderungGehalt,
  } = felder;
  const scoutingLevel = team ? getFacilityLevel(getTeamFacilityState(gameState, team.teamId), "scouting_office") : 0;
  // LAUFZEIT-FORDERUNG (28.11.): Fenster des Spielers (Stempel `laufzeitForderung`); Draft-Festkonditionen sind ausgenommen (1 Jahr fest).
  const laufzeitFensterKauf =
    params.draftFestkonditionen === true && params.draftVerhandlung !== true ? null : laufzeitFensterFuer(gameState, player, { profil: teamStrategyProfile, teamId: params.teamId });
  // DRAFT_VERHANDLUNG: die Ausgangsforderung ist das Draft-Gehalt mal Laengenfaktor, dieselbe Preisliste wie bisher beim Pick.
  const draftForderung =
    params.draftVerhandlung === true && player != null && felder.salary != null
      ? {
          grundGehalt: felder.salary,
          laufzeitFaktor: draftLaufzeitFaktor(gameState, params.teamId, player, contractLength),
          // VERTRAGS_PUNKTE: dieselben Grenzen wie der Rollen-Faktor beim Kauf.
          punkteFaktor: gesamtPunkteFaktor(felder.vertragsPunkte),
        }
      : null;
  // GEHALTSKURVE (L1): Draft-Festkonditionen tragen sie schon im Grundgehalt der Kaufkontext-Rechnung, die Verhandlung hier in der Forderung.
  // VERHANDLUNG-SPIELER (S5): das versprochene Rollen-Gewicht skaliert die Forderung (nicht das Gebot); begrenzt auf 0,85 bis 1,6 (Reserve statt Star = +50 %).
  // VERTRAGS_PUNKTE: am Tisch eines Vertragslosen dieselbe Stellschraube (am Draft-Tisch wirkt sie ueber `draftForderung`).
  const gewichtKauf = params.draftVerhandlung === true ? params.rollenFaktor : (params.rollenFaktor ?? felder.vertragsPunkte?.faktor);
  const rollenFaktorKauf =
    (params.draftFestkonditionen === true || typeof gewichtKauf !== "number" || !Number.isFinite(gewichtKauf) ? 1 : Math.min(1.6, Math.max(angebotsRegelAktivFuer(gameState) ? 0.7 : 0.85, gewichtKauf))) *
    (params.draftVerhandlung === true || params.draftFestkonditionen === true ? 1 : (felder.vertragsPunkte?.erfolg?.faktor ?? 1));
  const gehaltskurveFaktorKauf = (params.draftFestkonditionen === true ? 1 : gehaltskurveFaktorFuer(gameState, player)) * rollenFaktorKauf;
  // FORDERUNGS-AUFSCHLAEGE (V4): Ego, Potenzial, Interessenten; Draft-Festkonditionen sind ausgenommen. `null` solange die Unterstempel alt sind.
  const forderungAufschlagKauf = params.draftFestkonditionen === true ? null : forderungAufschlagEingabeFuer(gameState, player, { teamId: params.teamId });
  const { betrag: handgeldAufschlag } = kaufHandgeldAufschlag(params, gameState, player);
  // GEHALTSNACHLASS (24.12.): Draft zu Festkonditionen rechnet den Nachlass direkt im Gehalt (unten), nicht in der Vorschau.
  const nachlassBasis =
    player && !(params.draftFestkonditionen === true && params.draftVerhandlung !== true) ? gehaltsNachlassKontext(gameState, params.teamId) : null;
  // Startdraft: „wäre Stammspieler“ misst gegen den erwarteten vollen Kader, nicht gegen die paar schon Gedrafteten.
  const erwarteterKader = nachlassBasis && player && params.draftVerhandlung === true ? draftStammMassstab(gameState, params.teamId, player.id) : undefined;
  const nachlassKontext = nachlassBasis && erwarteterKader ? { ...nachlassBasis, erwarteterKader } : nachlassBasis;
  // GEHALTS_POKER: nach geplatztem Poker nimmt er beim reichen Klub seinen Poker-Aufschlag, sonst weniger als seinen Wert.
  const pokerAusstieg = params.draftFestkonditionen === true ? null : pokerAusstiegVon(gameState, player);
  const gehaltsPokerKauf = pokerAusstieg
    ? {
        haltung: pokerAusstieg.haltung,
        faktorNachAusstieg: istReicherKlub(gameState.teams, params.teamId) ? pokerAusstieg.haltung.aufschlag : GEHALTS_POKER.nachAusstieg,
        vonTeamName: gameState.teams.find((t) => t.teamId === pokerAusstieg.vonTeamId)?.name ?? null,
      }
    : null;
  const negotiationCacheKey = [
    marketContext.cacheKey,
    handgeldAufschlag > 0 ? `hga${handgeldAufschlag}` : "-",
    params.teamId,
    params.playerId,
    contractLength,
    contractShape,
    // NICHT `?? salary`: ohne Angebot rechnet die Vorschau mit der FORDERUNG als Angebot, nicht
    // mit dem Grundgehalt. Mit `salary` als Platzhalter teilten sich „kein Angebot" und „Angebot
    // genau in Hoehe des Grundgehalts" einen Schluessel — das getippte Angebot bekam dann die
    // Vorschau des Forderungs-Angebots, und der Verhandeln-Klick schrieb die Forderung als
    // eigenes Angebot in den Draft (Nachtrag 10.11. in verhandlung-rework.md).
    params.offeredSalary ?? "no-offer",
    scoutingLevel,
    priorRejectedNegotiation ? "prior_rejected" : "fresh",
    affrontRetreat ? "affront" : "no_affront",
    // Verhandlungsgedaechtnis gehoert in den Cache-Schluessel: dieselbe Eingabe liefert bei
    // anderem Gedaechtnis ein anderes Verdikt (Abschnitt 9.1/9.3). Ohne die drei Werte zeigte
    // die Vorschau nach dem Verhandeln noch die Zahlen der Vorrunde.
    priorDefianceSurchargePct,
    lastCounterSalary ?? "-",
    lastNegotiatedSalary ?? "-",
    genannteForderungGehalt ?? "-",
    laufzeitFensterKauf ? `lzf${laufzeitFensterKauf.mindest}-${laufzeitFensterKauf.hoechst}-${laufzeitFensterKauf.festigkeit}-${laufzeitFensterKauf.wunsch}-${laufzeitFensterKauf.tendenz?.aufschlagFaktor ?? "x"}` : "-",
    gehaltskurveFaktorKauf === 1 ? "-" : `gk${gehaltskurveFaktorKauf.toFixed(4)}`,
    forderungAufschlagCacheSchluessel(forderungAufschlagKauf),
    draftForderung ? `df${draftForderung.grundGehalt}x${draftForderung.laufzeitFaktor}x${draftForderung.punkteFaktor}` : "-",
    nachlassKontext ? `gn${nachlassKontext.ruf ?? "x"}${nachlassKontext.alsForderung ? "k" : "m"}${nachlassKontext.erwarteterKader?.join(",") ?? ""}` : "-",
    gehaltsPokerKauf ? `gp${gehaltsPokerKauf.faktorNachAusstieg}` : "-",
    player && nachlassKontext?.herz ? `hz${nachlassKontext.herz(player)?.anteil ?? 0}` : "-",
    params.saveId ?? marketContext.save.saveId,
  ].join(":");
  let negotiationPreview = localNegotiationPreviewCache.get(negotiationCacheKey)?.value;
  if (!negotiationPreview) {
    negotiationPreview = buildContractNegotiationPreview({
      saveId: params.saveId,
      seasonId: gameState.season.id,
      teamId: params.teamId,
      team,
      teamIdentity,
      teamStrategyProfile,
      player,
      rosterPlayers: rosterPlayers.map((item) => item.player),
      contractLength,
      contractShape,
      offeredSalary: params.offeredSalary ?? null,
      scoutingLevel,
      priorBadExperience: priorRejectedNegotiation,
      affrontRetreat,
      priorDefianceSurchargePct,
      lastCounterSalary,
      lastNegotiatedSalary,
      genannteForderungGehalt,
      laufzeitFenster: laufzeitFensterKauf,
      gehaltskurveFaktor: gehaltskurveFaktorKauf,
      forderungAufschlag: forderungAufschlagKauf,
      draftForderung,
      handgeldAufschlag,
      handgeldWertNeu: angebotsRegelAktivFuer(gameState),
      laufzeitNachlass: laufzeitNachlassFuer(gameState),
      gehaltsNachlass: nachlassKontext,
      gehaltsPoker: gehaltsPokerKauf,
      ...planBeschriftungsBasis(gameState),
    });
    const approxBytes = estimateLocalNegotiationPreviewApproxBytes(negotiationCacheKey);
    localNegotiationPreviewCache.set(negotiationCacheKey, { value: negotiationPreview, approxBytes });
    localNegotiationPreviewCacheApproxBytes += approxBytes;
    evictLocalNegotiationPreviewCacheToLimit();
  }
  return negotiationPreview;
}

/** KAUF_ZUSAGE: gebucht wird genau, was bei der Einigung stand (Gehalt je Jahr, Klausel), nicht die heutige Forderung. */
/** Was auch einen fest vereinbarten, schon bezahlten Wechsel noch stoppt: nur fehlende Daten oder ein Spieler, der schon woanders unter Vertrag steht. */
const VEREINBART_HARTE_GRUENDE = new Set(["team_not_found", "player_not_found", "player_not_free_agent_in_scope", "market_value_missing", "salary_demand_missing"]);

function mitZusageKonditionen(preview: TransfermarktBuyPreview, zusage: KaufZusageKonditionen): TransfermarktBuyPreview {
  const jahre = (preview.yearlySalarySchedule ?? []).map((jahr, index) => ({ ...jahr, salary: zusage.jahresGehaelter[index] ?? zusage.gehalt }));
  return {
    ...preview,
    offeredSalary: zusage.gehalt,
    gehaltMitKlausel: zusage.gehalt,
    salaryAfter: preview.canBuy && preview.salaryBefore != null ? preview.salaryBefore + zusage.gehalt : preview.salaryBefore,
    yearlySalarySchedule: jahre,
    totalSalary: Math.round(jahre.reduce((summe, jahr) => summe + jahr.salary, 0) * 100) / 100,
    klausel: preview.klausel && zusage.klausel != null ? { ...preview.klausel, gewaehlt: zusage.klausel } : preview.klausel,
  };
}

function buildLocalTransfermarktBuyPreviewFromContext(
  params: TransfermarktBuyParams,
  context: LocalTransfermarktBuyContext,
): TransfermarktBuyPreview {
  const {
    gameState,
    team,
    player,
    teamIdentity,
    purchasePrice,
    marketValueReference,
    salary,
    cashBefore,
    salaryBefore,
    marketValueBefore,
    rosterBefore,
    contractLength,
    contractShape,
    promisedRole,
    blockingReasons,
    warnings,
    priorRejectedNegotiation,
    rosterPlayers,
    fest,
  } = context;
  const rechenStand = fest?.gameState ?? gameState;
  const rechenKader = Math.max(0, rosterBefore - (fest?.verkaeufe.length ?? 0));
  const rechenKasse = rechenStand.teams.find((entry) => entry.teamId === params.teamId)?.cash ?? team?.cash ?? 0;
  const negotiationPreview = kaufVerhandlung(params, context);
  const { moeglich: aufschlagMoeglich, betrag: handgeldAufschlag } = kaufHandgeldAufschlag(params, gameState, player);
  // Liga-Draft (Festkonditionen): angezeigtes Gehalt, ohne Verdikt/Zuschlag; sonst unveraendert.
  const festkonditionen = params.draftFestkonditionen === true && params.draftVerhandlung !== true && salary != null;
  // DRAFT_LAUFZEIT (23.12.): die gewählte Länge hat ihren Preis; der Vertrag läuft mit gleichem Gehalt je Saison.
  const laufzeitPreis = festkonditionen && params.draftLaufzeitPreis === true && player != null && draftLaufzeitAktivFuer(gameState);
  const festGehaltOhneNachlass = laufzeitPreis ? roundValue((salary as number) * draftLaufzeitFaktor(gameState, params.teamId, player, contractLength), 2) : (salary as number);
  // GEHALTSNACHLASS (24.12.): KI- und Auto-Picks zahlen ihn wie ein verhandelnder Mensch.
  const festGehalt = festkonditionen
    ? roundValue(
        festGehaltOhneNachlass *
          gehaltsNachlassFaktorFuerAbschluss(gameState, params.teamId, player, { teamFit: negotiationPreview.teamFit, rosterPlayers: rosterPlayers.map((item) => item.player) }),
        2,
      )
    : festGehaltOhneNachlass;
  const festForm: ContractShape = laufzeitPreis ? "balanced" : contractShape;
  const festSchedule = festkonditionen
    ? buildFastLocalYearlySalarySchedule({ salary: festGehalt, contractLength, contractShape: festForm, seasonId: planBeschriftungsBasis(gameState).seasonIdBase })
    : null;
  const contractSalaryBasis = festkonditionen ? festGehalt : (negotiationPreview.offeredSalary ?? salary);
  // WERBEKLAUSEL (23.11.): das gebuchte Gehalt ist das verhandelte Gehalt mit dem Klausel-Faktor; Draft-Festkonditionen bleiben Standard.
  const klauselAktiv = werbeklauselAktiv(gameState) && !festkonditionen && player != null;
  const klauselTraits = player ? alleTraitsVon(player) : [];
  const klauselGewaehlt = klauselAktiv && player ? klauselFuerVertrag(gameState, params.teamId, player, params.marketingKlausel) : 0;
  const teamSatz = klauselAktiv && werbeKurveFuer(gameState) ? werbesatzFuer(gameState, params.teamId) : null;
  const klauselBlocker = teamSatz == null && klauselAktiv && params.marketingKlausel === 1 && !klauselErlaubt(1, klauselTraits) ? ["werbeklausel_vom_spieler_abgelehnt"] : [];
  const contractSalary = contractSalaryBasis != null && klauselAktiv ? gehaltMitKlausel(contractSalaryBasis, klauselGewaehlt, klauselTraits) : contractSalaryBasis;
  const klauselFaktor = contractSalaryBasis != null && contractSalaryBasis > 0 && contractSalary != null ? contractSalary / contractSalaryBasis : 1;
  const klauselSchedule =
    klauselFaktor === 1 || festSchedule
      ? null
      : negotiationPreview.yearlySalarySchedule.map((jahr) => ({ ...jahr, salary: Math.round(jahr.salary * klauselFaktor * 100) / 100 }));
  const klauselVorschau =
    klauselAktiv && player && contractSalaryBasis != null
      ? {
          gewaehlt: teamSatz ?? klauselGewaehlt,
          ...(teamSatz != null ? { teamSatz: true as const } : {}),
          zeilen: klauselZeilen(gameState, params.teamId, player, contractSalaryBasis, contractLength, null, true),
          ...klauselTraitInfo(player),
        }
      : null;
  /**
   * DAS VERDIKT ZAEHLT ERST HIER — und deshalb wird `canBuy` auch erst hier entschieden.
   *
   * Vorher stand `canBuy = blockingReasons.length === 0` oberhalb dieser Zeile, also BEVOR die
   * Verhandlungsvorschau ueberhaupt gebaut war. Ein abgelehntes Angebot konnte damit gar nicht
   * blocken: die Antwort trug `verdict: "reject_lowball"` und `canBuy: true` nebeneinander.
   */
  // HANDGELD (H1, Stempel `handgeldRegel`): einmalig bei Unterschrift, sofort aus der Kasse, nie ueber die freie Kasse hinaus und durch die
  // Vorstands-Freigabe wie die Ablöse. Draft-Festkonditionen sind ausgenommen.
  const zusage = params.zusage ?? null;
  // Keine Abloese, kein Handgeld gilt auch umgekehrt: ein Draft-Pick zahlt die Abloese, also kein Handgeld der Marktklasse; verhandelt zaehlt nur das freiwillige Extra.
  const handgeld = zusage
    ? zusage.handgeld
    : !player
      ? null
      : params.draftFestkonditionen !== true
        ? handgeldFuerKauf(gameState, player, { jahresgehalt: contractSalary ?? salary, laufzeit: contractLength, mitAbloese: params.klubAbloese, aufschlag: handgeldAufschlag })
        : params.draftVerhandlung === true
          ? draftExtraHandgeld(gameState, player, { jahresgehalt: contractSalary ?? salary, laufzeit: contractLength, aufschlag: handgeldAufschlag })
          : null;
  const handgeldBetrag = handgeld?.betrag ?? 0;
  const handgeldBlocker: string[] = [];
  // VORSTANDS-SPERRE (22.12.): geprueft wird genau das Gehalt, das gebucht wird (erste Saison des Jahresplans), nicht das Grundgehalt.
  const gebuchtesGehalt = gehaltAusJahresplan(festSchedule ?? klauselSchedule ?? negotiationPreview.yearlySalarySchedule, contractSalary ?? salary) ?? 0;
  const pruefeVorstand = (fee: number, stand: GameState = rechenStand, kader: number = rechenKader) =>
    pruefeKaufMitKreditSperre(stand, params.teamId, {
      fee,
      salary: gebuchtesGehalt,
      rosterBefore: kader,
      playerMin: teamIdentity?.playerMin ?? null,
      laufzeit: contractLength,
      vereinslosMarktwert: vereinslosMarktwertFuer(gameState, params.playerId),
      ...(params.tauschGehalt ? { tauschGehalt: params.tauschGehalt } : {}),
    }, params.playerId);
  // KAUF_ZUSAGE: über Ablöse und Gehalt hat der Vorstand schon bei der Einigung entschieden.
  if (team && purchasePrice != null && salary != null && !zusage) {
    // ABLOESE-RATEN (21.12.): nur der Teil der Ablöse, der in dieser Saison vom Topf abgeht (Anzahlung plus Rate dieser Saison).
    const vorstand = pruefeVorstand(params.abloeseRaten ? Math.min(purchasePrice, params.abloeseRaten.saisonAnteil) : purchasePrice);
    if (!vorstand.ok && vorstand.reason) blockingReasons.push(vorstand.reason);
  }
  // Mindestkader: unter der Pflichtgroesse blockiert das Handgeld eines billigen Vertragslosen nicht (ein freiwilliges Extra schon).
  const handgeldFrei = handgeldAufschlag === 0 && handgeldBlockiertNicht(rechenStand, rechenKader, vereinslosMarktwertFuer(gameState, params.playerId));
  if (team && handgeldBetrag > 0 && purchasePrice != null && !handgeldFrei) {
    const frei = resolveControlAwareBuyAffordabilityCash({
      gameState: rechenStand,
      teamId: params.teamId,
      teamCash: rechenKasse,
      rosterBefore: rechenKader,
      playerMin: teamIdentity?.playerMin ?? null,
      seasonId: gameState.season.id,
      transferSource: params.transferSource,
      playerId: params.playerId,
    });
    // Ein freiwilliges Extra muss immer gedeckt sein, auch wenn schon die Kasse ohne Handgeld nicht reicht.
    if ((frei >= purchasePrice || handgeldAufschlag > 0) && frei < purchasePrice + handgeldBetrag) handgeldBlocker.push("insufficient_cash_handgeld");
    const vorstand = zusage ? { ok: true as const, reason: null } : pruefeVorstand(purchasePrice + handgeldBetrag);
    if (!vorstand.ok && vorstand.reason && !blockingReasons.includes(vorstand.reason)) handgeldBlocker.push(vorstand.reason);
  }
  // Die Handgeld-Blocker kommen in die Liste, bevor sie mit dem Verdikt zusammengefuehrt wird (die Zeile darunter ist durch `tests/verdikt-riegel.test.ts` festgeschrieben).
  for (const blocker of handgeldBlocker) if (!blockingReasons.includes(blocker)) blockingReasons.push(blocker);
  // ZWEI JA (28.12.): Spieler und Klub. Nicht im Startdraft, nicht nach einer Einigung, und nicht beim Vollzug eines Angebots (dort schon gefragt).
  const zweiJa =
    player && !festkonditionen && !zusage && !params.vereinbart && params.purchasePriceOverrideReason !== ANGEBOT_TRANSFER_QUELLE
      ? zweiJaFuerKauf(gameState, {
          playerId: params.playerId,
          teamId: params.teamId,
          gehaltNeu: negotiationPreview.offeredSalary ?? salary,
          gehaltMarkt: negotiationPreview.expectedSalary,
          abloese: purchasePrice,
          laufzeit: contractLength,
          mensch: isHumanInitiatedTransferSource(params.transferSource),
        })
      : null;
  if (zweiJa) {
    for (const grund of zweiJa.sperren) if (!blockingReasons.includes(grund)) blockingReasons.push(grund);
    warnings.push(...zweiJa.hinweise);
  }
  const blockingReasonsMitVerdikt = festkonditionen || zusage ? [...blockingReasons] : [...blockingReasons, ...verdiktBlocker(negotiationPreview.verdict), ...klauselBlocker];
  // TRANSFER_GELD_SOFORT: fuer diesen Wechsel ist schon Geld geflossen, Geld, Vorstand, Kaderplatz und Gespraech wurden bei der Einigung geklaert.
  if (params.vereinbart) blockingReasonsMitVerdikt.splice(0, blockingReasonsMitVerdikt.length, ...blockingReasonsMitVerdikt.filter((grund) => VEREINBART_HARTE_GRUENDE.has(grund)));
  const canBuy = blockingReasonsMitVerdikt.length === 0;
  // FESTE VERKÄUFE: hängt der Kauf an ihnen, d. h. ginge er ohne sie an Kasse, Vorstandstopf oder Kader schief?
  let festeVerkaeufe: TransfermarktBuyPreview["festeVerkaeufe"] = null;
  if (fest && fest.verkaeufe.length > 0 && team && purchasePrice != null) {
    const kosten = purchasePrice + handgeldBetrag;
    const freiOhne = resolveControlAwareBuyAffordabilityCash({ gameState, teamId: params.teamId, teamCash: team.cash, rosterBefore, playerMin: teamIdentity?.playerMin ?? null, seasonId: gameState.season.id, transferSource: params.transferSource, playerId: params.playerId });
    // Nur wenn er MIT den Verkäufen an Kasse, Topf und Kader durchgeht: sonst hängt er nicht an ihnen, er geht so oder so nicht.
    const mitGut = ![...blockingReasonsMitVerdikt].some((grund) => grund.startsWith("insufficient_cash") || grund.startsWith("vorstand_") || grund === "roster_limit_reached");
    const ohneSchlecht =
      freiOhne < kosten ||
      !pruefeVorstand(kosten, gameState, rosterBefore).ok ||
      kaderVollFuerKauf(gameState, params.teamId, params.playerId, rosterBefore + zusagenReserviert(gameState, params.teamId, params.playerId).kader, getTeamPlayerMax(team, teamIdentity));
    const verkauft = new Set(fest.verkaeufe.map((v) => v.activePlayerId));
    festeVerkaeufe = {
      namen: fest.verkaeufe.map((v) => v.name),
      erloes: roundValue(fest.verkaeufe.reduce((summe, v) => summe + v.erloes, 0), 2),
      gehalt: roundValue(gameState.rosters.filter((r) => verkauft.has(r.id)).reduce((summe, r) => summe + (r.salary ?? 0), 0), 2),
      noetig: mitGut && ohneSchlecht,
    };
  }

  const vorschau: TransfermarktBuyPreview = {
    zweiJa: zweiJa?.anzeige ?? null,
    festeVerkaeufe,
    canBuy,
    blockingReasons: blockingReasonsMitVerdikt,
    warnings,
    player: player
      ? {
          id: player.id,
          name: player.name,
          className: player.className,
          race: player.race,
        }
      : null,
    team: team
      ? {
          id: team.teamId,
          name: team.name,
          shortCode: team.shortCode,
        }
      : null,
    cashBefore,
    cashAfter: canBuy && cashBefore != null && purchasePrice != null ? cashBefore - purchasePrice - handgeldBetrag : cashBefore,
    salaryBefore,
    salaryAfter: canBuy && salaryBefore != null && contractSalary != null ? salaryBefore + contractSalary : salaryBefore,
    marketValueBefore,
    marketValueAfter: canBuy && marketValueBefore != null && marketValueReference != null ? marketValueBefore + marketValueReference : marketValueBefore,
    rosterBefore,
    rosterAfter: canBuy ? rosterBefore + 1 : rosterBefore,
    purchasePrice,
    salary,
    contractLength,
    contractShape: festForm,
    promisedRole,
    currentValue: marketValueReference ?? purchasePrice,
    joinedSeasonId: gameState.season.id,
    expectedSalary: negotiationPreview.expectedSalary,
    baseExpectedSalary: negotiationPreview.baseExpectedSalary,
    demandMultiplier: negotiationPreview.demandMultiplier,
    offeredSalary: festkonditionen ? festGehalt : negotiationPreview.offeredSalary,
    gehaltMitKlausel: klauselAktiv ? contractSalary : null,
    vertragsPunkte:
      context.vertragsPunkte?.praemie
        ? { ...context.vertragsPunkte, praemie: { ...context.vertragsPunkte.praemie, jeEinsatz: praemieJeEinsatz(contractSalary ?? salary ?? 0, context.vertragsPunkte.praemie.neu), gehalt: contractSalary ?? salary ?? 0 } }
        : context.vertragsPunkte,
    vertragswertAnzeige:
      player && team && isHumanInitiatedTransferSource(params.transferSource) && vertragsPlanAktiv(gameState)
        ? vertragswertAnzeige(gameState, params.teamId, player, null)
        : null,
    // VERHANDLUNGSFENSTER (28.11.): Leistung, Entwicklung und Kaderrang im Scouting-Nebel (auf dem Server vergroebert), nur fuer Menschen.
    verhandlungsInfo:
      player && team && isHumanInitiatedTransferSource(params.transferSource) ? baueVerhandlungsInfo({ gameState, viewerTeamId: params.teamId, player }) : null,
    laufzeitForderung: negotiationPreview.laufzeitForderung ?? null,
    handgeld,
    draftSteckbrief: params.draftVerhandlung === true && player && team ? draftSteckbriefFuer(gameState, params.teamId, player) : null,
    handgeldAufschlagMoeglich: aufschlagMoeglich,
    handgeldBonus: aufschlagMoeglich ? handgeldBonusFuer(handgeldAufschlag, negotiationPreview.offeredSalary, negotiationPreview.handgeldLaufzeit) : 0,
    forderungAufschlaege: negotiationPreview.forderungAufschlaege ?? null,
    gehaltsNachlass: negotiationPreview.gehaltsNachlass ?? null,
    klausel: klauselVorschau,
    offerRatio: negotiationPreview.offerRatio,
    yearlySalarySchedule: festSchedule ?? klauselSchedule ?? negotiationPreview.yearlySalarySchedule,
    totalSalary: festSchedule
      ? festSchedule.reduce((sum, row) => sum + row.salary, 0)
      : klauselSchedule
        ? Math.round(klauselSchedule.reduce((sum, row) => sum + row.salary, 0) * 100) / 100
        : negotiationPreview.totalSalary,
    roundingAdjustment: negotiationPreview.roundingAdjustment,
    buyoutCost: negotiationPreview.buyoutCost,
    bracket: negotiationPreview.bracket,
    teamFit: negotiationPreview.teamFit,
    acceptanceScore: negotiationPreview.acceptanceScore,
    acceptChance: negotiationPreview.acceptChance,
    counterChance: negotiationPreview.counterChance,
    rejectChance: negotiationPreview.rejectChance,
    conditionsAdjustmentPct: negotiationPreview.conditionsAdjustmentPct,
    rejectThresholdSalary: negotiationPreview.rejectThresholdSalary,
    moneyThresholdSalary: negotiationPreview.moneyThresholdSalary,
    acceptThresholdSalary: negotiationPreview.acceptThresholdSalary,
    prideCapSalary: negotiationPreview.prideCapSalary,
    verdict: negotiationPreview.verdict,
    counterSalary: negotiationPreview.counterSalary,
    counterConditions: negotiationPreview.counterConditions,
    baseDemandSalary: negotiationPreview.baseDemandSalary,
    defianceSurchargePct: negotiationPreview.defianceSurchargePct,
    pendingDefianceSurchargePct: negotiationPreview.pendingDefianceSurchargePct,
    concededFromLastCounter: negotiationPreview.concededFromLastCounter,
    contractPreference: negotiationPreview.contractPreference,
    demandBreakdown: negotiationPreview.demandBreakdown,
    negotiationScoreBreakdown: negotiationPreview.scoreBreakdown,
    negotiationReasons: negotiationPreview.reasons,
    negotiationWarnings: negotiationPreview.warnings,
    negotiationBlockingReasons: negotiationPreview.blockingReasons,
    dealPressure: buildDealPressureSignal({
      offerRatio: negotiationPreview.offerRatio,
      teamFit: negotiationPreview.teamFit,
      contractLength,
      promisedRole,
      priorRejectedNegotiation,
      acceptChance: negotiationPreview.acceptChance,
      counterChance: negotiationPreview.counterChance,
      rejectChance: negotiationPreview.rejectChance,
    }),
  };
  return zusage ? mitZusageKonditionen(vorschau, zusage) : vorschau;
}

function resolveTeamMarketBuySpendableCash(input: {
  gameState: GameState;
  teamId: string;
  teamCash: number;
  rosterBefore: number;
  playerMin: number | null;
}) {
  return resolveMarketSpendableCashForPlanner({
    gameState: input.gameState,
    teamId: input.teamId,
    teamCash: input.teamCash,
    rosterBelowMin: input.playerMin != null && input.rosterBefore < input.playerMin,
  });
}

/** Shared buy affordability ceiling for planner preview, live execute, and buy gate. */
export function resolveTransferBuyAffordabilityCash(input: {
  gameState: GameState;
  teamId: string;
  teamCash: number;
  rosterBefore: number;
  playerMin: number | null;
  seasonId: string;
  transferSource: string | null | undefined;
}) {
  if (input.gameState.season.id === "season-1" && isSeasonOneDraftBuySource(input.transferSource)) {
    return input.teamCash;
  }
  return resolveTeamMarketBuySpendableCash({
    gameState: input.gameState,
    teamId: input.teamId,
    teamCash: input.teamCash,
    rosterBefore: input.rosterBefore,
    playerMin: input.playerMin,
  });
}

/**
 * Bug #12: Der Liquiditaetspuffer aus resolveMarketSpendableCashForPlanner ist eine reine
 * AI-Planner-Reserve (haelt Cash fuer kuenftige Auto-Entscheidungen zurueck). Fuer einen
 * menschlichen/interaktiven Kauf darf er die Kaufkraft NICHT beschneiden — sonst blockiert
 * das Gate einen Spieler, den die Markt-UI aus dem Roh-Guthaben laengst als bezahlbar
 * markiert (inkonsistentes Verhalten). Die Steuerungsart wird aus den TeamControlSettings
 * abgeleitet: controlMode "manual" == vom Menschen gesteuert (der AI-Planner ueberspringt
 * manuelle Teams komplett, siehe ai-market-plan-apply-service). Manuelle Kaeufe werden gegen
 * das echte Bar-Guthaben gegated, AI-/Auto-Kaeufe behalten den Puffer unveraendert.
 */
function isHumanControlledBuyTeam(gameState: GameState, teamId: string): boolean {
  return getTeamControlSettings(gameState, teamId)?.controlMode === "manual";
}

/** Buy affordability ceiling that keeps the AI liquidity buffer for AI/auto teams but uses raw on-hand cash for human/manual teams. */
function resolveControlAwareBuyAffordabilityCash(input: {
  gameState: GameState;
  teamId: string;
  teamCash: number;
  rosterBefore: number;
  playerMin: number | null;
  seasonId: string;
  transferSource: string | null | undefined;
  playerId: string;
}) {
  // KAUF_ZUSAGE (22.12.): was für zugesagte Spieler festgehalten ist, ist nicht mehr frei.
  const gebunden =
    zusagenReserviert(input.gameState, input.teamId, input.playerId).kasse + handschlagGebunden(input.gameState, input.teamId, input.playerId).kasse;
  // KADER_SICHERUNG (22.12.): fuer Vertragslose haelt auch die KI keinen Puffer zurueck, die ganze Kasse zaehlt.
  if (isHumanControlledBuyTeam(input.gameState, input.teamId) || vertragsloseOhneRuecklageSperre(input.gameState, vereinslosMarktwertFuer(input.gameState, input.playerId))) {
    return roundValue(Math.max(0, input.teamCash - gebunden), 2);
  }
  return roundValue(Math.max(0, resolveTransferBuyAffordabilityCash(input) - gebunden), 2);
}

/** Was aus frueheren Runden an diesem Tisch in die naechste Forderung eingeht (Entwurf je Saison, Team und Spieler). */
function verhandlungsGedaechtnis(
  gameState: GameState,
  params: Pick<TransfermarktBuyParams, "teamId" | "playerId" | "offeredSalary">,
  contractLength: number,
  contractShape: ContractShape,
  vertragsKennung: string | null,
) {
  const priorRejectedNegotiation = (gameState.seasonState.contractNegotiationDrafts ?? []).some(
    (draft) =>
      draft.teamId === params.teamId &&
      draft.playerId === params.playerId &&
      draft.status === "rejected_bad_experience",
  );

  // Affront-Regel (verhandlung-rework.md Abschnitt 4.3): der gespeicherte Draft dieser
  // Season/Team/Spieler-Kombi steht auf "countered" (der Spieler hat mit einem Gegenangebot
  // vorgelegt) UND das jetzt eingehende Angebot ist niedriger als das, das ihm damals gezeigt
  // wurde — ein Rueckzieher, nachdem er schon entgegengekommen ist. `draft.offeredSalary` ist
  // das Angebot, das zu diesem Gegenangebot fuehrte (nicht das Gegenangebot selbst — das steht
  // per Abschnitt 7 bewusst nirgends persistiert, weil es aus (O, D, W, Traits) jederzeit neu
  // herleitbar ist). Nur Ruecknahmen zaehlen: seitwaerts/aufwaerts bleibt frei (4.3).
  const activeNegotiationDraft = (gameState.seasonState.contractNegotiationDrafts ?? []).find(
    (draft) => draft.teamId === params.teamId && draft.playerId === params.playerId,
  );
  // VERTRAGS_PUNKTE: andere Rolle oder Klausel = neue Sachlage, ein niedrigeres Gehalt ist dann kein Rueckzieher.
  const punkteUnveraendert = (activeNegotiationDraft?.vertragsKennung ?? null) === vertragsKennung;
  const affrontRetreat =
    punkteUnveraendert &&
    activeNegotiationDraft?.status === "countered" &&
    typeof activeNegotiationDraft.offeredSalary === "number" &&
    typeof params.offeredSalary === "number" &&
    params.offeredSalary < activeNegotiationDraft.offeredSalary - 0.005;

  // Trotz-Aufschlag (verhandlung-rework.md Abschnitt 9.1): klebt fuer die Dauer dieses Drafts,
  // also Season/Team/Spieler. Neue Season = neuer Draft = Aufschlag weg — Trotz ist
  // Verhandlungsgedaechtnis, kein Lebensgroll; dafuer gibt es rejected_bad_experience.
  const priorDefianceSurchargePct = activeNegotiationDraft?.defianceSurchargePct ?? 0;

  // Erwiderung (Abschnitt 9.3): sein letztes Geld-Wort zaehlt nur, solange die Verhandlung
  // offen steht UND die Konditionen dieselben sind. Sein Wort galt fuer die damalige
  // Laufzeit/Form — aendert der Nutzer sie, ist es eine neue Sachlage und die naechste Runde
  // beginnt gedaechtnislos. Diese Entscheidung gehoert hierher und nicht in die Vorschau: nur
  // hier liegt der Draft mit den damaligen Konditionen.
  const negotiationConditionsUnchanged =
    punkteUnveraendert &&
    activeNegotiationDraft?.contractLength === contractLength &&
    (activeNegotiationDraft?.contractShape ?? "balanced") === contractShape;
  const lastCounterSalary =
    activeNegotiationDraft?.status === "countered" && negotiationConditionsUnchanged
      ? activeNegotiationDraft.lastCounterSalary ?? null
      : null;
  const lastNegotiatedSalary =
    activeNegotiationDraft?.status === "countered" && negotiationConditionsUnchanged
      ? activeNegotiationDraft.offeredSalary ?? null
      : null;
  // GENANNTE FORDERUNG: gilt fuer genau das genannte Paket, auch nachdem das Gegenangebot eingeschlagen ist.
  const zusage = punkteUnveraendert && activeNegotiationDraft?.status !== "rejected_bad_experience" ? activeNegotiationDraft?.genannteZusage ?? null : null;
  const genannteForderungGehalt = zusage && zusage.contractLength === contractLength && zusage.contractShape === contractShape ? zusage.gehalt : null;

  return { priorRejectedNegotiation, affrontRetreat, priorDefianceSurchargePct, lastCounterSalary, lastNegotiatedSalary, genannteForderungGehalt };
}

function resolveLocalTransfermarktBuyContext(params: TransfermarktBuyParams): LocalTransfermarktBuyContext {
  const runContext = getLocalRunContext(params);
  const save = runContext?.save ?? resolveLocalSave(params.saveId).save;
  // Kaeufe im Laufkontext (Draft Pick fuer Pick UND Blocklauf, KI-Fenster): Schluessel je Objekt statt je Inhalt, s. `getLocalRunContextKey`.
  const marketContext = buildLocalMarketContext(save, { ohneInhaltsSchluessel: runContext != null });
  const { gameState } = marketContext;
  const teamContext = marketContext.teamContextsById.get(params.teamId) ?? null;
  const team = teamContext?.team ?? null;
  const player = marketContext.playersById.get(params.playerId) ?? null;
  const teamIdentity = teamContext?.teamIdentity ?? null;
  const teamStrategyProfile = teamContext?.teamStrategyProfile ?? null;
  const teamRoster = teamContext?.rosterEntries ?? [];
  const rosterPlayers = teamContext?.rosterPlayers ?? [];
  // Der Auslandskauf prueft am ECHTEN Spielstand: der Marktzwischenspeicher bemerkt einen Wechsel innerhalb der Auslandswelt nicht.
  const playerAlreadyOwned = params.auslandKlubId ? !auslandKaufErlaubt(save.gameState, params) : marketContext.rosterPlayerIds.has(params.playerId);
  const recentlySoldBySameTeam = getRecentlySoldBySameTeam({
    gameState,
    seasonId: gameState.season.id,
    teamId: params.teamId,
    playerId: params.playerId,
  });
  const marketValueReference = player ? getPlayerMarketValue(player, gameState) : null;
  const purchasePriceOverride =
    typeof params.purchasePriceOverride === "number" && Number.isFinite(params.purchasePriceOverride)
      ? Math.max(0, roundValue(params.purchasePriceOverride))
      : null;
  // VEREINSLOS_ABLOESE (20.12.): wer keinen Verein hat, kostet ausserhalb des Drafts keine Abloese (nur Handgeld); der Marktwert bleibt Referenz.
  const purchasePrice = params.zusage
    ? params.zusage.abloese
    : kaufpreisMitRueckkehr(gameState, params, purchasePriceOverride ?? vereinslosKaufpreis(gameState, marketValueReference, { draftFestkonditionen: params.draftFestkonditionen, transferSource: params.transferSource }));
  // GEHALTSKURVE (L1): neue Vertraege (Kauf, Draft) tragen den Statusfaktor; 1 solange der Stempel alt ist.
  const gehaltskurveFaktor = player ? gehaltskurveFaktorFuer(gameState, player) : 1;
  const baseSalary = player ? grundGehaltFuer(gameState, player) : null;
  // KAUF_ZUSAGE: ob er zu diesem Klub will, wurde bei der Einigung entschieden.
  const formerTeamDisposition =
    player && team && !playerAlreadyOwned && !params.zusage
      ? assessFreeAgentDispositionTowardTeam({
          gameState,
          playerId: player.id,
          teamId: params.teamId,
        })
      : null;
  const salary = params.zusage
    ? params.zusage.gehalt
    : baseSalary != null && formerTeamDisposition?.applies
      ? roundValue(baseSalary * formerTeamDisposition.salaryMultiplier, 2)
      : baseSalary;
  const cashBefore = teamContext?.cash ?? null;
  const salaryBefore = teamContext?.salaryTotal ?? 0;
  const marketValueBefore = teamContext?.marketValueTotal ?? 0;
  const rosterBefore = teamContext?.rosterCount ?? 0;
  const recommendedTeamFit =
    team && player
      ? calculateTransfermarktFit(player, teamContext?.visiblePlayers ?? [], { teamId: team.teamId }).teamFit
      : null;
  const recommendedDealRole =
    rosterBefore < (teamContext?.playerMin ?? 0)
      ? "fill"
      : (marketValueReference ?? 0) >= 70
        ? "star"
        : (marketValueReference ?? 0) >= 45
          ? "core"
          : (marketValueReference ?? 0) <= 25
            ? "depth"
            : "rotation";
  const recommendedGmArchetype = getTeamGeneralManager(gameState, params.teamId)?.profile?.archetype ?? null;
  const recommendedContract = recommendContractOfferForPlayer({
    player,
    teamStrategyProfile,
    teamIdentity,
    teamCash: cashBefore,
    marketValue: marketValueReference,
    teamFit: recommendedTeamFit,
    gehaltskurveFaktor,
    currentTeamSalary: salaryBefore,
    dealRole: recommendedDealRole,
    rosterCountBefore: rosterBefore,
    teamRosterMin: teamContext?.playerMin ?? null,
    teamRosterOpt: teamContext?.playerOpt ?? null,
    isFirstSeason: gameState.season.id === "season-1",
    gmArchetype: recommendedGmArchetype,
    highValue: (marketValueReference ?? 0) >= 35,
    // Apron-Lage und bisheriger Vertragsmix des Teams. Beide Wege der KI landen hier: der
    // Marktplan gibt die Form ausdruecklich mit, der Fuell-Lauf (`ai_roster_fill`) uebergibt
    // keine und faellt genau auf diese Empfehlung zurueck.
    ...getContractShapeTeamContext(gameState, params.teamId),
    vertragswert: vertragswertKaufKontext(gameState, params.teamId, player),
    laufzeitFenster: laufzeitFensterFuer(gameState, player, { profil: getTeamStrategyProfile(gameState, params.teamId), teamId: params.teamId }),
    laufzeitPlan: player ? kiLaufzeitPlanFuerKauf(gameState, params.teamId, player, vertragswertKaufKontext(gameState, params.teamId, player)?.erwartung.stufe ?? null) : null,
    laufzeitNachlass: laufzeitNachlassFuer(gameState),
  });
  const gewaehlteLaufzeit =
    typeof params.contractLength === "number" && Number.isFinite(params.contractLength)
      ? Math.max(1, Math.round(params.contractLength))
      : recommendedContract.contractLength;
  // KAUF_MIT_VERTRAG: die KI zahlt nur mit laengerem Vertrag. Eine Zusage traegt ihre Laufzeit schon.
  const kaufMitVertrag = player && !params.zusage
    ? kaufMitVertragLaufzeit(gameState, {
        ...params,
        preis: purchasePrice,
        marktwert: marketValueReference,
        kaderVorher: rosterBefore,
        kaderMinimum: teamContext?.playerMin ?? null,
        laufzeit: gewaehlteLaufzeit,
        fenster: laufzeitFensterFuer(gameState, player, { profil: teamStrategyProfile, teamId: params.teamId }),
        plan: kiLaufzeitPlanFuerKauf(gameState, params.teamId, player, vertragswertKaufKontext(gameState, params.teamId, player)?.erwartung.stufe ?? null),
      })
    : { laufzeit: gewaehlteLaufzeit, gesperrt: false };
  const contractLength = kaufMitVertrag.laufzeit;
  const promisedRole = derivePromisedRoleForBuy({
    explicitRole: params.promisedRole ?? null,
    contractLength,
    purchasePrice: marketValueReference ?? purchasePrice,
    rosterBefore,
  });
  const contractShape =
    params.contractShape != null
      ? normalizeContractShape(params.contractShape)
      : recommendedContract.contractShape;
  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (!team) blockingReasons.push("team_not_found");
  if (!player) blockingReasons.push("player_not_found");
  if (playerAlreadyOwned) blockingReasons.push("player_not_free_agent_in_scope");
  if (kaufMitVertrag.gesperrt) blockingReasons.push(KAUF_MIT_VERTRAG_GRUND);
  if (istUnverkaeuflich(gameState, params.playerId)) blockingReasons.push(UNVERKAEUFLICH_GRUND);
  // S7: enforce the buy transfer window here too, not just at the route — see
  // `isHumanInitiatedTransferSource`'s comment above.
  // Regel `vereinslosSofort`: ein Vertragsloser darf auf Wunsch („Sofort verpflichten“) auch bei geschlossenem Fenster unterschreiben.
  if (isHumanInitiatedTransferSource(params.transferSource) && !isTransferBuyPhaseOpen(gameState) && !fensterSperreAufgehoben(gameState, params)) {
    blockingReasons.push(new TransferWindowClosedError("buy_players", gameState).reason);
  }
  if (zugesagtAnderswo(gameState, params.teamId, params.playerId)) blockingReasons.push(ZUGESAGT_ANDERSWO_GRUND);
  // GLOBALE VERKAUFS-SPERRE (Chris 22.11.): fuer alle Teams, Mensch wie KI; Notfall-Nachbesetzung unter dem Kader-Minimum darf sie
  // umgehen, aber NIE fuer den eigenen Abgang (Rueckkauf nach Verkauf oder Aufloesung gibt es nicht; ein ausgelaufener Vertrag sperrt nicht).
  const soldBan = getSoldPlayerSeasonBan({ gameState, playerId: params.playerId, teamId: params.teamId });
  const bypassErlaubt = (Boolean(params.bypassSoldThisSeasonCooldown) || mindestkaderSperreFrei(gameState, params.teamId, rosterBefore, vereinslosMarktwertFuer(gameState, params.playerId))) && soldBan?.fromTeamId !== params.teamId;
  if (soldBan && !bypassErlaubt) {
    blockingReasons.push(baueSoldCooldownBlocker(soldBan));
  }
  if (soldBan && bypassErlaubt) {
    warnings.push(SOLD_PLAYER_SEASON_COOLDOWN_OVERRIDE_WARNING);
  }
  if (purchasePrice == null || (purchasePrice <= 0 && (marketValueReference == null || marketValueReference <= 0))) blockingReasons.push("market_value_missing");
  if (salary == null || salary <= 0) blockingReasons.push("salary_demand_missing");
  // FESTE VERKÄUFE (22.12.): eine Einigung fürs Fenster wird gegen den Stand NACH den sicheren Verkäufen geprüft (Kasse, Kader, Töpfe).
  const fest = params.fuerFenster === true && zusageFensterLage(gameState) != null ? standMitFestenVerkaeufen(gameState, params.teamId) : null;
  const rechenStand = fest?.gameState ?? gameState;
  const rechenKader = Math.max(0, rosterBefore - (fest?.verkaeufe.length ?? 0));
  const rechenKasse = rechenStand.teams.find((entry) => entry.teamId === params.teamId)?.cash ?? team?.cash ?? 0;
  if (team && kaderVollFuerKauf(gameState, params.teamId, params.playerId, kaderMitZusagen(rechenStand, params.teamId, rechenKader, params.playerId, params.fuerFenster === true, { ohneHandschlaege: params.transferSource === "angebot_vorgang" }), getTeamPlayerMax(team, teamIdentity))) blockingReasons.push("roster_limit_reached");
  if (
    team &&
    purchasePrice != null &&
    resolveControlAwareBuyAffordabilityCash({
      gameState: rechenStand,
      teamId: params.teamId,
      teamCash: rechenKasse,
      rosterBefore: rechenKader,
      playerMin: teamContext?.playerMin ?? null,
      seasonId: gameState.season.id,
      transferSource: params.transferSource,
      playerId: params.playerId,
    }) < (params.abloeseRaten ? Math.min(purchasePrice, params.abloeseRaten.sofort) : purchasePrice)
  ) {
    blockingReasons.push("insufficient_cash");
  }
  if (recentlySoldBySameTeam && !params.allowRecentlySoldRebuyOverride) {
    blockingReasons.push(RECENTLY_SOLD_SAME_PRESEASON_BLOCKER);
  }
  if (typeof params.contractLength === "number" && contractLength !== recommendedContract.contractLength) {
    warnings.push("contract_length_override_in_effect");
  }
  if (purchasePriceOverride != null) {
    warnings.push(params.purchasePriceOverrideReason ?? "purchase_price_override_in_effect");
  }
  if (recentlySoldBySameTeam && params.allowRecentlySoldRebuyOverride) {
    warnings.push(RECENTLY_SOLD_SAME_PRESEASON_OVERRIDE_WARNING);
  }
  if (formerTeamDisposition?.blockingReason) {
    blockingReasons.push(formerTeamDisposition.blockingReason);
  }
  if (formerTeamDisposition?.warnings.length) {
    warnings.push(...formerTeamDisposition.warnings);
  }
  const seasonOneMarketBlocker = resolveSeasonOneMarketBuyBlocker(gameState.season.id, params.transferSource);
  if (seasonOneMarketBlocker) {
    blockingReasons.push(seasonOneMarketBlocker);
  }

  // VERTRAGS_PUNKTE (24.12.): Rolle und Klauseln am Tisch eines Menschen — Draft oder Vertragslose (Klubs: Spielergespraech).
  const vertragsPunkte =
    params.vertragsPunkte === undefined || !player || !team
      ? null
      : params.draftVerhandlung === true
        ? draftVertragsPunkte(gameState, params.teamId, player, purchasePrice, params.vertragsPunkte, contractLength)
        : !params.auslandKlubId && !params.klubAbloese && !params.purchasePriceOverrideReason && istVertragslos(gameState, player.id)
          ? vertragslosPunkte(gameState, params.teamId, player, purchasePrice, params.vertragsPunkte, contractLength)
          : null;

  const { priorRejectedNegotiation, affrontRetreat, priorDefianceSurchargePct, lastCounterSalary, lastNegotiatedSalary, genannteForderungGehalt } = verhandlungsGedaechtnis(
    gameState,
    params,
    contractLength,
    contractShape,
    vertragsPunkte?.kennung ?? null,
  );

  return {
    marketContext,
    save,
    gameState,
    team,
    player,
    teamIdentity,
    teamStrategyProfile,
    teamRoster,
    rosterPlayers,
    playerAlreadyOwned,
    recentlySoldBySameTeam,
    affrontRetreat,
    priorDefianceSurchargePct,
    lastCounterSalary,
    lastNegotiatedSalary,
    genannteForderungGehalt,
    purchasePrice,
    marketValueReference,
    salary,
    cashBefore,
    salaryBefore,
    marketValueBefore,
    rosterBefore,
    contractLength,
    contractShape,
    promisedRole,
    vertragsPunkte,
    priorRejectedNegotiation,
    fest,
    blockingReasons,
    warnings,
  };
}

function normalizeContractShape(value: ContractShape | null | undefined): ContractShape {
  return value === "front_loaded" || value === "back_loaded" ? value : "balanced";
}

function buildDealPressureSignal(input: {
  offerRatio: number | null | undefined;
  teamFit: number | null | undefined;
  contractLength: number;
  promisedRole: RosterPromisedRole;
  priorRejectedNegotiation: boolean;
  acceptChance: number | null | undefined;
  counterChance: number | null | undefined;
  rejectChance: number | null | undefined;
}) {
  const offerRatio = input.offerRatio ?? 1;
  const teamFit = input.teamFit ?? 0;
  const lowOfferPressure = Math.max(0, 1 - offerRatio) * 95;
  const highOfferRelief = Math.max(0, offerRatio - 1) * 45;
  const fitPressure = teamFit < 0 ? Math.min(28, Math.abs(teamFit) * 1.2) : teamFit >= 20 ? -8 : 0;
  const rolePressure = input.promisedRole === "prospect" && input.contractLength >= 3 ? 12 : input.promisedRole === "starter" ? -6 : 0;
  const lengthPressure = input.contractLength >= 4 && teamFit < 18 ? 12 + (input.contractLength - 4) * 6 : 0;
  const trustRisk = Math.max(
    0,
    Math.min(
      100,
      (input.priorRejectedNegotiation ? 36 : 0) +
        lowOfferPressure * 0.45 +
        (input.rejectChance ?? 0) * 0.35 +
        (teamFit < 0 ? Math.abs(teamFit) * 0.8 : 0),
    ),
  );
  const happinessPressure = Math.max(
    0,
    Math.min(100, 26 + lowOfferPressure + fitPressure + rolePressure + lengthPressure - highOfferRelief - (input.acceptChance ?? 0) * 0.2),
  );
  const pushPressure = Math.max(
    0,
    Math.min(100, (input.counterChance ?? 0) * 0.55 + lowOfferPressure * 0.8 + lengthPressure + (input.promisedRole === "starter" ? 4 : 10)),
  );
  const signals: string[] = [];
  if (offerRatio < 1) signals.push("Angebot unter Erwartung");
  if (teamFit < 0) signals.push("negativer Teamfit");
  if (input.priorRejectedNegotiation) signals.push("Trust durch fruehere Absage belastet");
  if (input.contractLength >= 4 && teamFit < 18) signals.push("lange Laufzeit braucht Sicherheit");
  if (input.promisedRole === "prospect" && input.contractLength >= 3) signals.push("Rolle wirkt fuer lange Bindung klein");
  if (signals.length === 0) signals.push("kein auffaelliger Zusatzdruck");

  return {
    happinessPressure: roundValue(happinessPressure, 0),
    trustRisk: roundValue(trustRisk, 0),
    pushPressure: roundValue(pushPressure, 0),
    signals,
  };
}

function buildFreeAgentBrowseIndex(input: {
  gameState: GameState;
  rosterPlayerIds: Set<string>;
  soldPlayerBanIds: Set<string>;
}): TransfermarktFreeAgentBrowseIndexEntry[] {
  return input.gameState.players
    .filter((player) => !input.rosterPlayerIds.has(player.id))
    .filter((player) => !input.soldPlayerBanIds.has(player.id))
    .map((player) => {
      const marketValue = getPlayerMarketValue(player, input.gameState);
      const salary = grundGehaltFuer(input.gameState, player);
      const baseTraitView = getScoutedTraitView({
        traitsPositive: player.traitsPositive,
        traitsNegative: player.traitsNegative,
        scoutingLevel: 0,
      });
      return {
        playerId: player.id,
        name: player.name,
        className: player.className,
        race: player.race,
        alignment: player.alignment,
        gender: player.gender,
        subclasses: player.subclasses,
        traitsPositive: baseTraitView.visiblePositiveTraits,
        traitsNegative: baseTraitView.visibleNegativeTraits,
        marketValue,
        salary,
        bracket: getTransfermarktBracket(marketValue),
        mercenary: hasMercenaryTrait({
          traitsPositive: player.traitsPositive,
          traitsNegative: player.traitsNegative,
        }),
        pow: player.coreStats.pow,
        spe: player.coreStats.spe,
        men: player.coreStats.men,
        soc: player.coreStats.soc,
      };
    });
}

function buildCompactFreeAgentItem(input: {
  gameState: GameState;
  player: Player;
  playerPotentialById: Map<string, NonNullable<GameState["playerPotential"]>[number]>;
  browseEntry?: TransfermarktFreeAgentBrowseIndexEntry;
}): TransfermarktFreeAgentItem {
  const { player, playerPotentialById, browseEntry } = input;
  const marketValue = browseEntry?.marketValue ?? getPlayerMarketValue(player, input.gameState);
  const salary = browseEntry?.salary ?? grundGehaltFuer(input.gameState, player);
  /**
   * NEGATIVE TRAITS VERSCHWANDEN SPURLOS AUS DER FREIE-SPIELER-LISTE.
   *
   * Hier stand eine Sonderbehandlung fuer den Browse-Pfad mit der Begruendung „Browse mode shows
   * every trait" — und daraus abgeleitet: volle Aufdeckung (Stufe 5), null verborgene Traits.
   *
   * Die Begruendung widerspricht den Daten, auf denen sie sitzt. `buildFreeAgentBrowseIndex`
   * baut `traitsPositive`/`traitsNegative` seinerseits ueber
   * `getScoutedTraitView({ ..., scoutingLevel: 0 })`, also bereits GEFILTERT. Der Browse-Eintrag
   * enthaelt somit gar nicht „jeden Trait", sondern nur die auf Stufe 0 sichtbaren — bei
   * negativen Traits regelmaessig keinen einzigen.
   *
   * Folge: Die Liste zeigte weder den Trait noch den Hinweis „N verborgen". Ein Spieler mit
   * negativen Eigenschaften sah aus wie einer ohne. Das ist schlimmer als eine Luecke, weil es
   * eine falsche Sicherheit erzeugt — man kauft gegen eine Information, die es nicht gibt.
   *
   * Beide Zweige lieferten ohnehin dieselben sichtbaren Traits. Uebrig bleibt deshalb EIN Pfad,
   * der zusaetzlich die Wahrheit ueber das Verborgene mitfuehrt. `browseEntry` liefert weiterhin
   * Marktwert und Gehalt.
   */
  const baseTraitView = getScoutedTraitView({
    traitsPositive: player.traitsPositive,
    traitsNegative: player.traitsNegative,
    scoutingLevel: 0,
  });
  const potentialRecord = playerPotentialById.get(player.id) ?? null;
  // Eine Quelle: nur der Record-Score; fehlt er, gilt PO = CA (neutral), NICHT das
  // Import-Altfeld player.potential (wich am Live-Spielstand ligaweit vom Modell ab).
  const quickPotentialScore = potentialRecord?.hiddenPotentialScore ?? player.rating;

  return {
    playerId: player.id,
    name: player.name,
    className: player.className,
    race: player.race,
    alignment: player.alignment,
    gender: player.gender,
    subclasses: player.subclasses,
    traitsPositive: baseTraitView.visiblePositiveTraits,
    traitsNegative: baseTraitView.visibleNegativeTraits,
    preferredDisciplineIds: [],
    scoutingLevel: 0,
    scoutingDisclosure: baseTraitView.disclosure,
    hiddenPositiveTraitCount: baseTraitView.hiddenPositiveTraitCount,
    hiddenNegativeTraitCount: baseTraitView.hiddenNegativeTraitCount,
    preferredDisciplineIdsVisible: false,
    subclass1: player.subclasses[0] ?? null,
    subclass2: player.subclasses[1] ?? null,
    subclass3: player.subclasses[2] ?? null,
    traitPos1: baseTraitView.visiblePositiveTraits[0] ?? null,
    traitPos2: baseTraitView.visiblePositiveTraits[1] ?? null,
    traitPos3: baseTraitView.visiblePositiveTraits[2] ?? null,
    traitNeg1: baseTraitView.visibleNegativeTraits[0] ?? null,
    traitNeg2: baseTraitView.visibleNegativeTraits[1] ?? null,
    traitNeg3: baseTraitView.visibleNegativeTraits[2] ?? null,
    marketValue,
    ovr: player.rating ?? null,
    mvs: null,
    salary,
    marketValueSalaryRatio:
      marketValue != null && salary != null && salary > 0 ? roundValue(marketValue / salary, 2) : null,
    bracket: getTransfermarktBracket(marketValue),
    salaryStatus: salary != null ? "known" : "missing",
    pow: browseEntry?.pow ?? player.coreStats.pow,
    spe: browseEntry?.spe ?? player.coreStats.spe,
    men: browseEntry?.men ?? player.coreStats.men,
    soc: browseEntry?.soc ?? player.coreStats.soc,
    powTier: getTransfermarktTierFromPoints(player.coreStats.pow),
    speTier: getTransfermarktTierFromPoints(player.coreStats.spe),
    menTier: getTransfermarktTierFromPoints(player.coreStats.men),
    socTier: getTransfermarktTierFromPoints(player.coreStats.soc),
    above20: player.disciplineTierCounts.above20,
    above40: player.disciplineTierCounts.above40,
    above60: player.disciplineTierCounts.above60,
    above80: player.disciplineTierCounts.above80,
    powerRating: normalizeTransfermarktTier(player.attributeSheetRatings?.powerRating),
    healthRating: normalizeTransfermarktTier(player.attributeSheetRatings?.healthRating),
    staminaRating: normalizeTransfermarktTier(player.attributeSheetRatings?.staminaRating),
    intelligenceRating: normalizeTransfermarktTier(player.attributeSheetRatings?.intelligenceRating),
    determinationRating: normalizeTransfermarktTier(player.attributeSheetRatings?.determinationRating),
    awarenessRating: normalizeTransfermarktTier(player.attributeSheetRatings?.awarenessRating),
    speedRating: normalizeTransfermarktTier(player.attributeSheetRatings?.speedRating),
    dexterityRating: normalizeTransfermarktTier(player.attributeSheetRatings?.dexterityRating),
    charismaRating: normalizeTransfermarktTier(player.attributeSheetRatings?.charismaRating),
    willRating: normalizeTransfermarktTier(player.attributeSheetRatings?.willRating),
    spiritRating: normalizeTransfermarktTier(player.attributeSheetRatings?.spiritRating),
    tormentRating: normalizeTransfermarktTier(player.attributeSheetRatings?.tormentRating),
    attributeStatValues: null,
    topDisciplineScores: [],
    currentAbilityTier: getQuickProgressionTier(player.rating),
    potentialTier: getQuickProgressionTier(quickPotentialScore),
    potentialBand: potentialRecord?.potentialBand ?? getQuickPotentialBand(quickPotentialScore),
    potentialRange: potentialRecord?.revealedPotentialRange ?? null,
    axisStarsDisplay: "Scouting nötig",
    axisStarsOverall: null,
    axisStarsPow: null,
    axisStarsSpe: null,
    axisStarsMen: null,
    axisStarsSoc: null,
    potentialStarsDisplay: "Potenzial unbekannt",
    potentialStarsMin: null,
    potentialStarsMax: null,
    potentialGapStars: null,
    scoutingConfidence: potentialRecord?.confidence ?? null,
    scoutingSource: potentialRecord?.source ?? "generated",
    scoutingWarnings: [],
    marketValuePotentialPremiumPct: null,
    trainingFormTier: null,
    developmentTrend: null,
    developmentRoute: null,
    regressionRisk: null,
    portraitPath: player.portraitPath ?? null,
    portraitUrl: player.portraitUrl ?? null,
    imageUrl: null,
    availabilityReason: "free_agent",
    teamContextAvailable: false,
    teamCash: null,
    teamSalary: null,
    rosterCount: null,
    playerMin: null,
    playerOpt: null,
    readinessStatus: "unknown",
    affordabilityStatus: null,
    rosterPressureStatus: null,
    fitRace: null,
    fitSubclasses: null,
    fitTraits: null,
    fitAlignment: null,
    mercenary: hasMercenaryTrait({
      traitsPositive: player.traitsPositive,
      traitsNegative: player.traitsNegative,
    }),
    fit: null,
    fitDisplay: "Team waehlen",
    fitSource: "select_team_for_fit",
    needMatchScore: null,
    needMatchLabel: null,
    needMatchTone: null,
    needMatchAxes: [],
    needMatchReasons: [],
  };
}

/** Verkaufs-Sperren, die diese Teamsicht treffen: Verkaeufe (alle) und eigene Vertragsaufloesungen (nur alter Klub). */
function freieSpielerSperren(gameState: GameState, teamId: string | null) {
  return [...buildSoldPlayerSeasonBans(gameState, gameState.season.id).values()].filter((ban) => sperreGiltFuer(ban, teamId));
}

/**
 * Nur die Kennungen der freien Spieler, in derselben Reihenfolge wie `listLocalTransfermarktFreeAgents({ mode: "ai_preview", fullPool: true })`.
 * Der KI-Einkaufsplaner braucht nichts weiter; die volle Liste rechnet fuer jeden der ~3000 Freien die Teamsicht (Fit, Scouting, Disziplinen)
 * und war damit der groesste Posten der Kaufrunde (23.12., Messung: 68 von 105 s).
 */
export function freieSpielerKennungen(input: Pick<TransfermarktReadParams, "saveId" | "teamId" | "localRunContext">): string[] {
  const runContext = getLocalRunContext(input);
  const save = runContext?.save ?? resolveLocalSave(input.saveId ?? undefined).save;
  const { gameState, rosterPlayerIds, teamContextsById } = buildLocalMarketContext(save, { ohneInhaltsSchluessel: runContext != null });
  const teamId = input.teamId ? teamContextsById.get(input.teamId)?.team.teamId ?? null : null;
  const gesperrt = new Set(freieSpielerSperren(gameState, input.teamId ?? null).map((ban) => ban.playerId));
  const selbstVerkauft = teamId ? buildRecentlySoldByTeam(gameState, gameState.season.id).get(teamId) ?? null : null;
  const weg = ruhestaendlerIds(gameState);
  return gameState.players
    .filter((player) => !rosterPlayerIds.has(player.id) && !gesperrt.has(player.id) && !weg.has(player.id) && !(selbstVerkauft?.has(player.id) ?? false))
    .map((player) => player.id);
}

export function listLocalTransfermarktFreeAgents(input: TransfermarktReadParams = {}): TransfermarktReadResult {
  const runContext = getLocalRunContext(input);
  const save = runContext?.save ?? resolveLocalSave(input.saveId ?? undefined).save;
  const marketContext = buildLocalMarketContext(save);
  const { gameState, playersById, disciplinesById, rosterPlayerIds, cacheKey } = marketContext;
  const aiPreviewMode = input.mode === "ai_preview";
  const compactListMode = input.compactList !== false && input.mode !== "full";
  const skipHeavyBaseFields = aiPreviewMode || compactListMode;
  const selectedTeamContext = input.teamId ? marketContext.teamContextsById.get(input.teamId) ?? null : null;
  const selectedTeam = selectedTeamContext?.team ?? null;
  const teamSalary = selectedTeamContext?.salaryTotal ?? 0;
  const rosterCount = selectedTeamContext?.rosterCount ?? 0;
  const playerMin = selectedTeamContext?.playerMin ?? null;
  const playerOpt = selectedTeamContext?.playerOpt ?? null;
  const seasonDisciplinePlayerCountById = buildSeasonDisciplinePlayerCountMap(gameState);
  // W4: dieselbe Vorbedingung, nur die Anzeige-Variante (Hinrunde/Rückrunde-Label).
  const seasonDisciplinePlayerCountLabelById = new Map(
    [...buildSeasonDisciplinePlayerCountDisplayMap(gameState)].map(([disciplineId, display]) => [
      disciplineId,
      display.label,
    ]),
  );
  const sperren = freieSpielerSperren(gameState, input.teamId ?? null);
  // Ruhestaendler stehen wie gesperrte Spieler nicht in der Liste.
  const ruhestand = ruhestaendlerIds(gameState);
  const soldPlayerBanIds = new Set([...sperren.map((ban) => ban.playerId), ...ruhestand]);
  // Eigene Aufloesungen machen die Liste team-abhaengig: nur dann ein eigener Zwischenspeicher-Schluessel.
  const eigeneSperren = sperren.filter((ban) => ban.nurFuerTeamId != null).map((ban) => ban.playerId).sort().join(",");
  const standCache = freeAgentCacheFuer(cacheKey);
  const listenKey = `${eigeneSperren ? `ab:${eigeneSperren}` : ""}${ruhestand.size ? `:ruhe:${ruhestand.size}` : ""}`;

  const browseIndexCacheKey = listenKey;
  const baseCacheKey = aiPreviewMode ? `${listenKey}:ai_preview` : compactListMode ? `${listenKey}:compact_list` : listenKey;
  let baseItems: TransfermarktFreeAgentItem[] | null = standCache.base.get(baseCacheKey) ?? null;
  const baseFeedBuildStartedAt = baseItems ? 0 : Date.now();
  if (!baseItems) {
    const playerRatingsById = skipHeavyBaseFields
      ? null
      : getSeasonDerivations({ gameState, saveId: save.saveId }).ratingsById;
    const playerPotentialById = new Map((gameState.playerPotential ?? []).map((entry) => [entry.playerId, entry] as const));
    if (compactListMode && !aiPreviewMode) {
      let browseIndex = standCache.browse.get(browseIndexCacheKey) ?? null;
      if (!browseIndex) {
        browseIndex = buildFreeAgentBrowseIndex({ gameState, rosterPlayerIds, soldPlayerBanIds });
        standCache.browse.set(browseIndexCacheKey, browseIndex);
      }
      baseItems = browseIndex.map((entry) => {
        const player = playersById.get(entry.playerId);
        if (!player) {
          return entry as unknown as TransfermarktFreeAgentItem;
        }
        return buildCompactFreeAgentItem({
          gameState,
          player,
          playerPotentialById,
          browseEntry: entry,
        });
      });
    } else {
    baseItems = gameState.players
      .filter((player) => !rosterPlayerIds.has(player.id))
      .filter((player) => !soldPlayerBanIds.has(player.id))
      .map<TransfermarktFreeAgentItem>((player) => {
        const marketValue = getPlayerMarketValue(player, gameState);
        const salary = grundGehaltFuer(gameState, player);
        const playerRating = playerRatingsById?.get(player.id) ?? null;
        const progressionForecast = skipHeavyBaseFields
          ? null
          : buildPlayerProgressionForecast({
              gameState,
              player,
              playerRating,
              seasonPerformance: null,
              trainingModeByPlayerId: player.trainingMode ? { [player.id]: player.trainingMode } : null,
              currentXP: player.currentXP ?? 0,
              spentXP: player.spentXP ?? 0,
              lifetimeXP: player.lifetimeXP ?? null,
            });
        const scoutPotential = skipHeavyBaseFields
          ? null
          : buildPlayerScoutPotentialFromGameState({
              gameState,
              player,
              saveId: save.saveId,
              scoutingLevel: 0,
            });
        const baseTraitView = getScoutedTraitView({
          traitsPositive: player.traitsPositive,
          traitsNegative: player.traitsNegative,
          scoutingLevel: 0,
        });
        const potentialRecord = playerPotentialById.get(player.id) ?? null;
        // Eine Quelle: nur der Record-Score; fehlt er, gilt PO = CA (neutral), NICHT das
        // Import-Altfeld player.potential (wich am Live-Spielstand ligaweit vom Modell ab).
        const quickPotentialScore = potentialRecord?.hiddenPotentialScore ?? player.rating;

        return {
        playerId: player.id,
        name: player.name,
        className: player.className,
        race: player.race,
        alignment: player.alignment,
        gender: player.gender,
        subclasses: player.subclasses,
        traitsPositive: baseTraitView.visiblePositiveTraits,
        traitsNegative: baseTraitView.visibleNegativeTraits,
        preferredDisciplineIds: [],
        scoutingLevel: 0,
        scoutingDisclosure: baseTraitView.disclosure,
        hiddenPositiveTraitCount: baseTraitView.hiddenPositiveTraitCount,
        hiddenNegativeTraitCount: baseTraitView.hiddenNegativeTraitCount,
        preferredDisciplineIdsVisible: false,
        subclass1: player.subclasses[0] ?? null,
        subclass2: player.subclasses[1] ?? null,
        subclass3: player.subclasses[2] ?? null,
        traitPos1: baseTraitView.visiblePositiveTraits[0] ?? null,
        traitPos2: baseTraitView.visiblePositiveTraits[1] ?? null,
        traitPos3: baseTraitView.visiblePositiveTraits[2] ?? null,
        traitNeg1: baseTraitView.visibleNegativeTraits[0] ?? null,
        traitNeg2: baseTraitView.visibleNegativeTraits[1] ?? null,
        traitNeg3: baseTraitView.visibleNegativeTraits[2] ?? null,
        marketValue,
        ovr: playerRating?.ovrNormalized ?? player.rating ?? null,
        mvs: playerRating?.mvs ?? null,
        mvsBasis: playerRating?.mvsBasis ?? null,
        salary,
        marketValueSalaryRatio:
          marketValue != null && salary != null && salary > 0 ? roundValue(marketValue / salary, 2) : null,
        bracket: getTransfermarktBracket(marketValue),
        salaryStatus: salary != null ? "known" : "missing",
        pow: player.coreStats.pow,
        spe: player.coreStats.spe,
        men: player.coreStats.men,
        soc: player.coreStats.soc,
        powTier: getTransfermarktTierFromPoints(player.coreStats.pow),
        speTier: getTransfermarktTierFromPoints(player.coreStats.spe),
        menTier: getTransfermarktTierFromPoints(player.coreStats.men),
        socTier: getTransfermarktTierFromPoints(player.coreStats.soc),
        above20: player.disciplineTierCounts.above20,
        above40: player.disciplineTierCounts.above40,
        above60: player.disciplineTierCounts.above60,
        above80: player.disciplineTierCounts.above80,
        powerRating: normalizeTransfermarktTier(player.attributeSheetRatings?.powerRating),
        healthRating: normalizeTransfermarktTier(player.attributeSheetRatings?.healthRating),
        staminaRating: normalizeTransfermarktTier(player.attributeSheetRatings?.staminaRating),
        intelligenceRating: normalizeTransfermarktTier(player.attributeSheetRatings?.intelligenceRating),
        determinationRating: normalizeTransfermarktTier(player.attributeSheetRatings?.determinationRating),
        awarenessRating: normalizeTransfermarktTier(player.attributeSheetRatings?.awarenessRating),
        speedRating: normalizeTransfermarktTier(player.attributeSheetRatings?.speedRating),
        dexterityRating: normalizeTransfermarktTier(player.attributeSheetRatings?.dexterityRating),
        charismaRating: normalizeTransfermarktTier(player.attributeSheetRatings?.charismaRating),
        willRating: normalizeTransfermarktTier(player.attributeSheetRatings?.willRating),
        spiritRating: normalizeTransfermarktTier(player.attributeSheetRatings?.spiritRating),
        tormentRating: normalizeTransfermarktTier(player.attributeSheetRatings?.tormentRating),
        attributeStatValues: skipHeavyBaseFields
          ? null
          : {
          power: player.attributeSheetStats?.power ?? null,
          health: player.attributeSheetStats?.health ?? null,
          stamina: player.attributeSheetStats?.stamina ?? null,
          intelligence: player.attributeSheetStats?.intelligence ?? null,
          awareness: player.attributeSheetStats?.awareness ?? null,
          determination: player.attributeSheetStats?.determination ?? null,
          speed: player.attributeSheetStats?.speed ?? null,
          dexterity: player.attributeSheetStats?.dexterity ?? null,
          charisma: player.attributeSheetStats?.charisma ?? null,
          will: player.attributeSheetStats?.will ?? null,
          spirit: player.attributeSheetStats?.spirit ?? null,
          torment: player.attributeSheetStats?.torment ?? null,
        },
        topDisciplineScores: skipHeavyBaseFields
          ? []
          : getTopDisciplineScores({
          saveId: save.saveId,
          disciplinesById,
          disciplinePlayerCountById: seasonDisciplinePlayerCountById,
          disciplinePlayerCountLabelById: seasonDisciplinePlayerCountLabelById,
          player,
          scoutingLevel: 0,
        }),
        currentAbilityTier: progressionForecast?.currentAbilityTier ?? getQuickProgressionTier(player.rating),
        potentialTier:
          scoutPotential?.scoutRating == null
            ? progressionForecast?.potentialTier ?? getQuickProgressionTier(quickPotentialScore)
            : getTransfermarktTierFromPoints(scoutPotential.scoutRating),
        potentialBand: scoutPotential?.band ?? potentialRecord?.potentialBand ?? getQuickPotentialBand(quickPotentialScore),
        potentialRange: scoutPotential?.potentialRange ?? potentialRecord?.revealedPotentialRange ?? null,
        ...(skipHeavyBaseFields
          ? {
              axisStarsDisplay: "Scouting nötig",
              axisStarsOverall: null,
              axisStarsPow: null,
              axisStarsSpe: null,
              axisStarsMen: null,
              axisStarsSoc: null,
              potentialStarsDisplay: "Potenzial unbekannt",
              potentialStarsMin: null,
              potentialStarsMax: null,
              potentialGapStars: null,
            }
          : buildStarFieldsForPlayer({
              gameState,
              player,
              saveId: save.saveId,
              scoutingLevel: 0,
            })),
        scoutingConfidence: scoutPotential?.confidence ?? potentialRecord?.confidence ?? null,
        scoutingSource: scoutPotential?.source ?? potentialRecord?.source ?? "generated",
        scoutingWarnings: scoutPotential?.warnings ?? [],
        marketValuePotentialPremiumPct: scoutPotential?.marketValuePotentialPremiumPct ?? null,
        trainingFormTier: progressionForecast?.trainingFormTier ?? null,
        developmentTrend: progressionForecast?.xpTrend ?? null,
        developmentRoute: progressionForecast?.developmentRoute ?? null,
        regressionRisk: progressionForecast?.regressionRisk ?? null,
        portraitPath: player.portraitPath ?? null,
        portraitUrl: player.portraitUrl ?? null,
        imageUrl: null,
        availabilityReason: "free_agent",
        teamContextAvailable: false,
        teamCash: null,
        teamSalary: null,
        rosterCount: null,
        playerMin: null,
        playerOpt: null,
        readinessStatus: "unknown",
        affordabilityStatus: null,
        rosterPressureStatus: null,
        fitRace: null,
        fitSubclasses: null,
        fitTraits: null,
        fitAlignment: null,
        mercenary: hasMercenaryTrait({
          traitsPositive: player.traitsPositive,
          traitsNegative: player.traitsNegative,
        }),
        fit: null,
        fitDisplay: "Team waehlen",
        fitSource: "select_team_for_fit",
        needMatchScore: null,
        needMatchLabel: null,
        needMatchTone: null,
        needMatchAxes: [],
        needMatchReasons: [],
      };
    });
    }
    standCache.base.set(baseCacheKey, baseItems);
    recordFreeAgentFeed({ hit: false, buildMs: Date.now() - baseFeedBuildStartedAt, itemsBuilt: baseItems.length });
  } else {
    recordFreeAgentFeed({ hit: true });
  }

  const selectedRosterPlayers = selectedTeamContext?.visiblePlayers ?? [];
  const selectedScoutingLevel = selectedTeam
    ? getFacilityLevel(getTeamFacilityState(gameState, selectedTeam.teamId), "scouting_office")
    : 0;
  const selectedNeeds = selectedTeam ? evaluateAiNeeds(gameState, selectedTeam.teamId) : null;
  const disciplinePlayerCountById = seasonDisciplinePlayerCountById;
  const disciplinePlayerCountLabelById = seasonDisciplinePlayerCountLabelById;
  const teamDisciplineRankById = selectedTeam ? buildLocalTeamDisciplineRankMap(gameState, selectedTeam.teamId) : new Map<string, number | null>();
  const selectedAxisAverages = selectedRosterPlayers.length
    ? {
        pow: roundValue(selectedRosterPlayers.reduce((sum, player) => sum + (player.coreStats.pow ?? 0), 0) / selectedRosterPlayers.length, 1),
        spe: roundValue(selectedRosterPlayers.reduce((sum, player) => sum + (player.coreStats.spe ?? 0), 0) / selectedRosterPlayers.length, 1),
        men: roundValue(selectedRosterPlayers.reduce((sum, player) => sum + (player.coreStats.men ?? 0), 0) / selectedRosterPlayers.length, 1),
        soc: roundValue(selectedRosterPlayers.reduce((sum, player) => sum + (player.coreStats.soc ?? 0), 0) / selectedRosterPlayers.length, 1),
      }
    : null;
  const selectedWishlistDisciplines = selectedNeeds
    ? selectedNeeds.topNeedDisciplineIds
        .map((disciplineId) => disciplinesById.get(disciplineId) ?? disciplineId)
        .filter(Boolean)
        .slice(0, 4)
    : [];
  // SCOUTING-SPANNEN (Chris 22.12.): Disziplinen, POW bis SOC, Attribute und Potenzial als Spannen dieses Teams. Alte Sterne und
  // Potenzial-Bandbreiten fallen weg, sie lägen um den wahren Wert herum und hingen am Büro.
  const mitScoutSpannen = (teamId: string, player: Player | null, item: TransfermarktFreeAgentItem): TransfermarktFreeAgentItem => {
    if (!player || isScoutingNebelAus(gameState) || !scoutNurSpannen(gameState, teamId, player.id)) {
      return item;
    }
    // Mit Stärke wie im Profil: das Potenzial liegt nie unter dem, was der Spieler nach derselben Schätzung heute schon kann.
    const scoutSpannen = scoutListenSichtFuer(gameState, teamId, player, {
      staerke: staerkeSkalaFuer(gameState)?.jeSpieler.get(player.id) ?? null,
      potenzial: scoutPotenzialWert(gameState, player),
    });
    return {
      ...item,
      scoutSpannen,
      // Die Büro-Stufe zählt bei den Spannen nicht, die Markierung „ungescoutet“ folgt dem Wissen.
      scoutingLevel: scoutSpannen.stufe,
      potentialRange: scoutSpannen.potenzial ? { min: scoutSpannen.potenzial.von, max: scoutSpannen.potenzial.bis } : null,
      potentialTier: null,
      axisStarsDisplay: null,
      axisStarsOverall: null,
      axisStarsPow: null,
      axisStarsSpe: null,
      axisStarsMen: null,
      axisStarsSoc: null,
    };
  };
  const applyTeamOverlay = (baseItem: TransfermarktFreeAgentItem): TransfermarktFreeAgentItem => {
    if (!selectedTeam) {
      return baseItem;
    }

    if (compactListMode) {
      const player = playersById.get(baseItem.playerId) ?? null;
      // Fog of War abschaltbar (scenarioMeta.scoutingNebelAus): dann gilt jeder Spieler als voll gescoutet.
      const playerScoutingLevel = isScoutingNebelAus(gameState) ? 5 : getEffectiveScoutingLevel(gameState, selectedTeam.teamId, baseItem.playerId);
      const compactFitPlayer = {
        race: baseItem.race,
        alignment: baseItem.alignment,
        subclasses: baseItem.subclasses,
        traitsPositive: baseItem.traitsPositive,
        traitsNegative: baseItem.traitsNegative,
      };
      const fitBreakdown = calculateTransfermarktFit(compactFitPlayer, selectedRosterPlayers, {
        teamId: selectedTeam.teamId,
        superfit: teamKernAktivFuer(gameState),
      });
      const topDisciplineScores = player
        ? getTopDisciplineScores({
            saveId: save.saveId,
            disciplinesById,
            disciplinePlayerCountById,
            disciplinePlayerCountLabelById,
            teamDisciplineRankById,
            player,
            scoutingLevel: playerScoutingLevel,
          })
        : baseItem.topDisciplineScores;
      const disciplineEstimates = player
        ? Object.fromEntries(
            buildScoutedDisciplineTiers({
              saveId: save.saveId,
              playerId: player.id,
              scoutingLevel: playerScoutingLevel,
              disciplines: Object.entries(player.disciplineRatings ?? {}).map(([disciplineId, score]) => ({
                disciplineId,
                disciplineName: disciplinesById.get(disciplineId) ?? disciplineId,
                score,
              })),
              topN: 40,
            }).map((entry) => [entry.disciplineId, entry.displayedScore] as const),
          )
        : undefined;
      // Voll gescoutet (nur Anzeige): Wesenszüge wie im Spielerprofil. Die Kurzliste trägt sonst den Stand „ungescoutet“.
      const wesen =
        input.anzeige && player && playerScoutingLevel >= 5 && !isScoutingNebelAus(gameState) && scoutNurSpannen(gameState, selectedTeam.teamId, player.id)
          ? getScoutedTraitView({ traitsPositive: player.traitsPositive, traitsNegative: player.traitsNegative, scoutingLevel: playerScoutingLevel })
          : null;
      return mitScoutSpannen(selectedTeam.teamId, player, {
        ...baseItem,
        ...(wesen
          ? {
              traitsPositive: wesen.visiblePositiveTraits,
              traitsNegative: wesen.visibleNegativeTraits,
              hiddenPositiveTraitCount: wesen.hiddenPositiveTraitCount,
              hiddenNegativeTraitCount: wesen.hiddenNegativeTraitCount,
              scoutingDisclosure: wesen.disclosure,
            }
          : {}),
        scoutingLevel: playerScoutingLevel,
        // MARKTWERT-NEBEL (Chris 21.12.): Fremde zeigen den Marktwert als Spanne nach der Wissensstufe dieses Teams; `marketValue` bleibt die wahre Zahl (Kauf, Buchung), die Liste liest die Spanne.
        marktwertSpanne: player ? marktwertAnzeigeFuerTeam(gameState, selectedTeam.teamId, player) : null,
        topDisciplineScores,
        disciplineEstimates,
        // MARKETABILITY (22.11.): fuer das gewaehlte Team, nur als Stufe nach dem Scouting-Stand dieses Spielers; ohne gueltige Regel keine Spalte.
        marketability: player && marketingAktiv(gameState) ? baueMarktMarketability(gameState, selectedTeam.teamId, player, playerScoutingLevel) : null,
        teamContextAvailable: true,
        teamCash: selectedTeam.cash,
        teamSalary,
        rosterCount,
        playerMin,
        playerOpt,
        affordabilityStatus:
          baseItem.marketValue == null
            ? null
            : selectedTeam.cash >= (baseItem.transferliste ? (baseItem.transferliste.wunschpreis ?? baseItem.marketValue) : (vereinslosKaufpreis(gameState, baseItem.marketValue) ?? baseItem.marketValue))
              ? "affordable"
              : "too_expensive",
        rosterPressureStatus:
          playerMin == null || playerOpt == null
            ? null
            : rosterCount < playerMin
              ? "under_min"
              : rosterCount < playerOpt
                ? "under_opt"
                : "at_or_above_opt",
        fitRace: fitBreakdown.fitRace,
        fitSubclasses: fitBreakdown.fitSubclasses,
        fitTraits: fitBreakdown.fitTraits,
        fitAlignment: fitBreakdown.fitAlignment,
        fit: fitBreakdown.teamFit,
        fitDisplay: baseItem.mercenary ? `${fitBreakdown.teamFit ?? 0} · Mercenary` : `${fitBreakdown.teamFit ?? 0}`,
        // Team context (selectedTeam) is available here, matching the
        // "local_approximation_not_golden_master" branch used elsewhere in this file.
        fitSource: "local_approximation_not_golden_master",
      });
    }

    const playerScoutingLevel = getEffectiveScoutingLevel(gameState, selectedTeam.teamId, baseItem.playerId);
    const player = playersById.get(baseItem.playerId) ?? null;
    const scoutPotential =
      compactListMode || !player
        ? null
        : buildPlayerScoutPotentialFromGameState({
            gameState,
            player,
            saveId: save.saveId,
            scoutingLevel: playerScoutingLevel,
          });
    const traitView = player
      ? getScoutedTraitView({
          traitsPositive: player.traitsPositive,
          traitsNegative: player.traitsNegative,
          scoutingLevel: playerScoutingLevel,
        })
      : getScoutedTraitView({
          traitsPositive: baseItem.traitsPositive,
          traitsNegative: baseItem.traitsNegative,
          scoutingLevel: playerScoutingLevel,
        });
    const visiblePreferredDisciplineIds =
      player && traitView.disclosure.preferredDisciplinesVisible ? player.preferredDisciplineIds : [];
    const scoutedFitPlayer = player
      ? {
          race: player.race,
          alignment: player.alignment,
          subclasses: player.subclasses,
          traitsPositive: traitView.visiblePositiveTraits,
          traitsNegative: traitView.visibleNegativeTraits,
        }
      : null;
    const fitBreakdown =
      scoutedFitPlayer
        ? calculateTransfermarktFit(scoutedFitPlayer, selectedRosterPlayers, { teamId: selectedTeam.teamId, superfit: teamKernAktivFuer(gameState) })
        : {
            fitRace: 0,
            fitSubclasses: 0,
            fitTraits: 0,
            fitAlignment: 0,
            teamFit: 0,
          };
    const scoutedPow = player
      ? getScoutedNumericEstimate({
          saveId: save.saveId,
          playerId: player.id,
          field: "pow",
          value: player.coreStats.pow,
          scoutingLevel: playerScoutingLevel,
        })
      : baseItem.pow;
    const scoutedSpe = player
      ? getScoutedNumericEstimate({
          saveId: save.saveId,
          playerId: player.id,
          field: "spe",
          value: player.coreStats.spe,
          scoutingLevel: playerScoutingLevel,
        })
      : baseItem.spe;
    const scoutedMen = player
      ? getScoutedNumericEstimate({
          saveId: save.saveId,
          playerId: player.id,
          field: "men",
          value: player.coreStats.men,
          scoutingLevel: playerScoutingLevel,
        })
      : baseItem.men;
    const scoutedSoc = player
      ? getScoutedNumericEstimate({
          saveId: save.saveId,
          playerId: player.id,
          field: "soc",
          value: player.coreStats.soc,
          scoutingLevel: playerScoutingLevel,
        })
      : baseItem.soc;
    const needMatch = buildNeedMatchSignal({
      item: {
        ...baseItem,
        pow: scoutedPow,
        spe: scoutedSpe,
        men: scoutedMen,
        soc: scoutedSoc,
        preferredDisciplineIds: visiblePreferredDisciplineIds,
      },
      needs: selectedNeeds,
      rosterCount,
      playerMin,
      playerOpt,
    });
    const topDisciplineScores =
      compactListMode || !player
        ? baseItem.topDisciplineScores
        : getTopDisciplineScores({
            saveId: save.saveId,
            disciplinesById,
            disciplinePlayerCountById,
            disciplinePlayerCountLabelById,
            teamDisciplineRankById,
            player,
            scoutingLevel: playerScoutingLevel,
          });
    const doubleLoadWarnings =
      compactListMode || !player
        ? []
        : buildTransfermarktDoubleLoadWarnings({
            gameState,
            scoutingLevel: playerScoutingLevel,
            topDisciplines: topDisciplineScores,
            saveId: save.saveId,
          });

    return mitScoutSpannen(selectedTeam.teamId, player, {
      ...baseItem,
      marktwertSpanne: player ? marktwertAnzeigeFuerTeam(gameState, selectedTeam.teamId, player) : null,
      // MARKETABILITY (22.11.): auch im vollen Pfad, gleiche Stufe nach Scouting wie in der Kompaktliste.
      marketability: player && marketingAktiv(gameState) ? baueMarktMarketability(gameState, selectedTeam.teamId, player, playerScoutingLevel) : null,
      traitsPositive: traitView.visiblePositiveTraits,
      traitsNegative: traitView.visibleNegativeTraits,
      preferredDisciplineIds: visiblePreferredDisciplineIds,
      scoutingLevel: selectedScoutingLevel,
      scoutingDisclosure: traitView.disclosure,
      hiddenPositiveTraitCount: traitView.hiddenPositiveTraitCount,
      hiddenNegativeTraitCount: traitView.hiddenNegativeTraitCount,
      preferredDisciplineIdsVisible: traitView.disclosure.preferredDisciplinesVisible,
      traitPos1: traitView.visiblePositiveTraits[0] ?? null,
      traitPos2: traitView.visiblePositiveTraits[1] ?? null,
      traitPos3: traitView.visiblePositiveTraits[2] ?? null,
      traitNeg1: traitView.visibleNegativeTraits[0] ?? null,
      traitNeg2: traitView.visibleNegativeTraits[1] ?? null,
      traitNeg3: traitView.visibleNegativeTraits[2] ?? null,
      pow: scoutedPow,
      spe: scoutedSpe,
      men: scoutedMen,
      soc: scoutedSoc,
      powTier: getTransfermarktTierFromPoints(scoutedPow),
      speTier: getTransfermarktTierFromPoints(scoutedSpe),
      menTier: getTransfermarktTierFromPoints(scoutedMen),
      socTier: getTransfermarktTierFromPoints(scoutedSoc),
      mercenary: hasMercenaryTrait({
        traitsPositive: player?.traitsPositive ?? baseItem.traitsPositive,
        traitsNegative: player?.traitsNegative ?? baseItem.traitsNegative,
      }),
      topDisciplineScores,
      potentialTier:
        scoutPotential?.scoutRating == null
          ? baseItem.potentialTier
          : getTransfermarktTierFromPoints(scoutPotential.scoutRating),
      potentialBand: scoutPotential?.band ?? baseItem.potentialBand,
      potentialRange: scoutPotential?.potentialRange ?? baseItem.potentialRange,
      ...(player && !compactListMode
        ? buildStarFieldsForPlayer({
            gameState,
            player,
            saveId: save.saveId,
            scoutingLevel: playerScoutingLevel,
          })
        : {
            axisStarsDisplay: baseItem.axisStarsDisplay,
            axisStarsOverall: baseItem.axisStarsOverall,
            axisStarsPow: baseItem.axisStarsPow,
            axisStarsSpe: baseItem.axisStarsSpe,
            axisStarsMen: baseItem.axisStarsMen,
            axisStarsSoc: baseItem.axisStarsSoc,
            potentialStarsDisplay: baseItem.potentialStarsDisplay,
            potentialStarsMin: baseItem.potentialStarsMin,
            potentialStarsMax: baseItem.potentialStarsMax,
            potentialGapStars: baseItem.potentialGapStars,
          }),
      scoutingConfidence: scoutPotential?.confidence ?? baseItem.scoutingConfidence,
      scoutingSource: scoutPotential?.source ?? baseItem.scoutingSource,
      scoutingWarnings: [
        ...(scoutPotential?.warnings ?? baseItem.scoutingWarnings),
        ...doubleLoadWarnings.map((warning) => warning.tooltip),
      ],
      doubleLoadWarnings,
      marketValuePotentialPremiumPct:
        scoutPotential?.marketValuePotentialPremiumPct ?? baseItem.marketValuePotentialPremiumPct,
      teamContextAvailable: true,
      teamCash: selectedTeam.cash,
      teamSalary,
      rosterCount,
      playerMin,
      playerOpt,
      affordabilityStatus:
        baseItem.marketValue == null
          ? null
          : selectedTeam.cash >= (baseItem.transferliste ? (baseItem.transferliste.wunschpreis ?? baseItem.marketValue) : (vereinslosKaufpreis(gameState, baseItem.marketValue) ?? baseItem.marketValue))
            ? "affordable"
            : "too_expensive",
      rosterPressureStatus:
        playerMin == null || playerOpt == null
          ? null
          : rosterCount < playerMin
            ? "under_min"
            : rosterCount < playerOpt
              ? "under_opt"
              : "at_or_above_opt",
      fitRace: fitBreakdown.fitRace,
      fitSubclasses: fitBreakdown.fitSubclasses,
      fitTraits: fitBreakdown.fitTraits,
      fitAlignment: fitBreakdown.fitAlignment,
      fit: fitBreakdown.teamFit,
      fitDisplay: baseItem.mercenary ? `${fitBreakdown.teamFit ?? 0} · Mercenary` : `${fitBreakdown.teamFit ?? 0}`,
      fitSource: "local_approximation_not_golden_master",
      ...needMatch,
    });
  };

  const search = input.search?.trim().toLowerCase() ?? "";
  const minMarketValue = input.minMarketValue ?? null;
  const maxMarketValue = input.maxMarketValue ?? null;
  // Solange das Draft-Gehalt eine Spanne ist, filtert die Seite nicht nach Gehalt (ein Filter auf den echten Wert verriete ihn).
  const gehaltVerdeckt = Boolean(input.anzeige) && draftGehaltSpanneAktivFuer(gameState) && startDraftOffen(gameState);
  const minSalary = gehaltVerdeckt ? null : input.minSalary ?? null;
  const maxSalary = gehaltVerdeckt ? null : input.maxSalary ?? null;
  const recentlySoldBySelectedTeam = selectedTeam
    ? buildRecentlySoldByTeam(gameState, gameState.season.id).get(selectedTeam.teamId) ?? null
    : null;

  const matchesFreeAgentFilters = (item: TransfermarktFreeAgentBrowseIndexEntry) => {
    const searchHaystack = [
      item.name,
      item.className,
      item.race,
      item.alignment,
      item.gender,
      ...item.subclasses,
      ...item.traitsPositive,
      ...item.traitsNegative,
    ]
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .join(" ")
      .toLowerCase();
    const matchesSearch = !search || searchHaystack.includes(search);
    const matchesMin = minMarketValue == null || (item.marketValue ?? Number.NEGATIVE_INFINITY) >= minMarketValue;
    const matchesMax = maxMarketValue == null || (item.marketValue ?? Number.POSITIVE_INFINITY) <= maxMarketValue;
    const matchesSalaryMin = minSalary == null || (item.salary ?? Number.NEGATIVE_INFINITY) >= minSalary;
    const matchesSalaryMax = maxSalary == null || (item.salary ?? Number.POSITIVE_INFINITY) <= maxSalary;
    const wasRecentlySoldBySelectedTeam = recentlySoldBySelectedTeam?.has(item.playerId) ?? false;
    return matchesSearch && matchesMin && matchesMax && matchesSalaryMin && matchesSalaryMax && !wasRecentlySoldBySelectedTeam;
  };

  if (!baseItems) {
    throw new Error("Transfermarkt free-agent base cache miss.");
  }

  // TRANSFERLISTE (TL1, 19.12., Stempel `transferlisteRegel`): die gelisteten Spieler FREMDER Teams stehen als zusaetzliche Zeilen in der Marktsuche,
  // mit Schnaeppchen-Zahl. Nur in der kompakten Liste mit Team, nie in den KI-Vorschauen (die Basis-Zeilen im Cache bleiben unberuehrt).
  if (input.mitTransferliste === true && compactListMode && !aiPreviewMode && selectedTeam) {
    const gelistet = gelisteteMarktSpieler(gameState, selectedTeam.teamId);
    if (gelistet.length > 0) {
      const potenzialNachSpieler = new Map((gameState.playerPotential ?? []).map((entry) => [entry.playerId, entry] as const));
      baseItems = [
        ...baseItems,
        ...gelistet.map(({ player, info }) => ({
          ...buildCompactFreeAgentItem({ gameState, player, playerPotentialById: potenzialNachSpieler }),
          marketValue: info.marktwert,
          transferliste: info,
        })),
      ];
    }
  }

  const useFullPool = input.fullPool === true;
  const hasMwBandFilter = input.minMarketValue != null || input.maxMarketValue != null;
  const filtered = baseItems.filter((item) => matchesFreeAgentFilters(item));
  const useUnboundedFilteredPool = useFullPool || (aiPreviewMode && hasMwBandFilter);
  const itemLimit = useUnboundedFilteredPool ? filtered.length : (input.limit ?? 250);
  const offset = input.offset != null ? Math.max(0, Math.floor(input.offset)) : 0;
  const boundedLimit = useUnboundedFilteredPool
    ? Math.max(filtered.length, 1)
    : Math.max(1, Math.min(itemLimit, 5000));

  const teamAvailableTotal = selectedTeam
    ? baseItems.filter((item) => !(recentlySoldBySelectedTeam?.has(item.playerId) ?? false)).length
    : baseItems.length;

  // Identity-fit ranking (opt-in via rankByTeamFit): rank the FULL filtered pool by how well each
  // free agent matches the selected team's identity axes (pow/spe/men/soc) plus cheap trait/subclass
  // synergy, then take the top-K — instead of the team-agnostic diversity slice. This is what makes a
  // POW+MEN team draw its candidates from POW/MEN players rather than a generic cross-section. Only the
  // top-K get the heavy team overlay below, so the full-pool scan stays cheap (axis math + trait fit).
  const identityFitRankEnabled = Boolean(input.rankByTeamFit) && selectedTeam != null;
  const identityAxisWeights = (() => {
    if (!identityFitRankEnabled) return null;
    const identity = gameState.teamIdentities?.find((entry) => entry.teamId === selectedTeam!.teamId) ?? null;
    if (!identity) return null;
    const raw = {
      pow: Math.max(0, identity.pow ?? 0),
      spe: Math.max(0, identity.spe ?? 0),
      men: Math.max(0, identity.men ?? 0),
      soc: Math.max(0, identity.soc ?? 0),
    };
    const sum = raw.pow + raw.spe + raw.men + raw.soc;
    if (sum <= 0) return null;
    return { pow: raw.pow / sum, spe: raw.spe / sum, men: raw.men / sum, soc: raw.soc / sum };
  })();
  const identityFitScore = (item: TransfermarktFreeAgentItem): number => {
    const axisScore = identityAxisWeights
      ? ((item.pow ?? 0) * identityAxisWeights.pow +
          (item.spe ?? 0) * identityAxisWeights.spe +
          (item.men ?? 0) * identityAxisWeights.men +
          (item.soc ?? 0) * identityAxisWeights.soc) /
        100
      : ((item.pow ?? 0) + (item.spe ?? 0) + (item.men ?? 0) + (item.soc ?? 0)) / 400;
    const synergyRaw = calculateTransfermarktFit(
      {
        race: item.race,
        alignment: item.alignment,
        subclasses: item.subclasses,
        traitsPositive: item.traitsPositive,
        traitsNegative: item.traitsNegative,
      },
      selectedRosterPlayers,
      { teamId: selectedTeam!.teamId },
    ).teamFit;
    const synergyScore = Math.max(-1, Math.min(1, (synergyRaw ?? 0) / 20));
    // Affordability: reward cheaper on-axis players so the slice is dominated by AFFORDABLE identity fits.
    // Without this the ranking front-loads the strongest (= most expensive) identity players and teams
    // blow their budget on a few stars before reaching their minimum roster. ~cheap(<=8) -> ~1, ~40+ -> 0.
    const priceScore = item.marketValue == null ? 0.5 : Math.max(0, Math.min(1, 1 - item.marketValue / 40));
    // Axis identity leads (the meaningful signal at draft time when the roster is still empty); affordability
    // is weighted heavily so the slice stays fillable within budget; synergy is a light tiebreak.
    return axisScore * 0.45 + priceScore * 0.4 + synergyScore * 0.15;
  };
  const buildIdentityFitRankedSlice = (items: TransfermarktFreeAgentItem[], limit: number) => {
    const byIdentity = items
      .map((item) => ({ item, score: identityFitScore(item) }))
      .sort((left, right) => right.score - left.score)
      .map((entry) => entry.item);
    if (byIdentity.length <= limit) {
      return byIdentity;
    }
    const selected: TransfermarktFreeAgentItem[] = [];
    const seen = new Set<string>();
    const add = (item: TransfermarktFreeAgentItem | undefined) => {
      if (!item || seen.has(item.playerId) || selected.length >= limit) return;
      selected.push(item);
      seen.add(item.playerId);
    };
    // Affordable coverage FROM the identity-fit top pool: the pure identity ranking front-loads premium
    // stars, which would strand teams below their minimum on budget. Reserve part of the slice for the
    // CHEAPEST identity-relevant players so every team can always fill, then keep the full identity
    // ordering for the premium fits.
    const identityTopPool = byIdentity.slice(0, Math.min(byIdentity.length, Math.max(limit * 3, 120)));
    const affordableTarget = Math.min(limit, Math.max(12, Math.ceil(limit * 0.55)));
    const cheapestIdentity = [...identityTopPool].sort(
      (a, b) => (a.marketValue ?? Number.POSITIVE_INFINITY) - (b.marketValue ?? Number.POSITIVE_INFINITY),
    );
    for (const item of cheapestIdentity) {
      add(item);
      if (selected.length >= affordableTarget) break;
    }
    for (const item of byIdentity) {
      add(item);
      if (selected.length >= limit) break;
    }
    return selected;
  };

  const orderedItems =
    useUnboundedFilteredPool || (aiPreviewMode && boundedLimit + offset >= filtered.length)
      ? filtered
      : identityFitRankEnabled
        ? buildIdentityFitRankedSlice(filtered, Math.min(filtered.length, boundedLimit + offset))
        : aiPreviewMode
          ? buildAiPreviewFreeAgentSlice(filtered, Math.min(filtered.length, boundedLimit + offset))
          : buildDiverseFreeAgentSlice(filtered, Math.min(filtered.length, boundedLimit + offset));
  // Handgeld-Richtwert je sichtbarer Zeile (nur Anzeige der Forderungs-Spalte; Rechenstelle ist `handgeldFuerKauf`, ohne Stempel `null`).
  const spielerNachId = compactListMode && !aiPreviewMode ? new Map(gameState.players.map((p) => [p.id, p] as const)) : null;
  const mitHandgeld = (item: TransfermarktFreeAgentItem): TransfermarktFreeAgentItem => {
    const spieler = spielerNachId?.get(item.playerId);
    if (!spieler || item.salary == null) return item;
    const h = handgeldFuerKauf(gameState, spieler, { jahresgehalt: item.salary, laufzeit: 1, mitAbloese: item.transferliste != null });
    const mitH = h && h.betrag > 0 ? { ...item, handgeldRichtwert: { betrag: h.betrag, hover: handgeldHoverText(h, neuerVertragEndSaison(gameState, h.laufzeit)) } } : item;
    // Vertragslose (Stempel `vertragsloseAngebot`): normale und heutige Forderung. Nur Anzeige, nur wenn er schon gesenkt hat.
    if (item.transferliste) return mitH;
    const verhaeltnis = forderungVerhaeltnisFuer(gameState, spieler);
    if (verhaeltnis == null || verhaeltnis >= 0.995) return mitH;
    const jetzt = Math.round(item.salary * verhaeltnis * 100) / 100;
    return { ...mitH, forderungMarkt: { normal: item.salary, jetzt, hover: forderungMarktHoverText(item.salary, jetzt) } };
  };
  // VEREINSLOS_ABLOESE (20.12.): was der Kaufweg als Abloese bucht (Vereinslose bei Stempel `neu`: 0). Nur Vereinslose; Gelistete bleiben beim Richtpreis.
  const mitKaufpreis = (item: TransfermarktFreeAgentItem): TransfermarktFreeAgentItem =>
    item.transferliste || item.marketValue == null ? item : { ...item, kaufpreis: vereinslosKaufpreis(gameState, item.marketValue) };
  // DRAFT_GEHALT_SPANNE (23.12.): im Startdraft geht an die Seite nie das genaue Gehalt eines freien Spielers, auch nicht in abgeleiteten Feldern.
  const mitDraftGehaltSpanne = (item: TransfermarktFreeAgentItem): TransfermarktFreeAgentItem => {
    const spieler = playersById.get(item.playerId);
    const spanne = spieler ? draftGehaltSpanneVon(gameState, selectedTeam?.teamId, spieler, grundGehaltFuer(gameState, spieler) ?? item.salary ?? 0) : null;
    if (!spanne) return item;
    return { ...item, salary: spanne.von, gehaltSpanne: spanne, marketValueSalaryRatio: null, forderungMarkt: null, handgeldRichtwert: undefined };
  };
  const visibleItems = orderedItems
    .slice(offset, offset + boundedLimit)
    .map((item) => mitKaufpreis(mitHandgeld(applyTeamOverlay(item))))
    .map((item) => (input.anzeige ? mitDraftGehaltSpanne(item) : item));

  return {
    items: visibleItems,
    total: filtered.length,
    teamAvailableTotal,
    offset,
    limit: boundedLimit,
    returned: visibleItems.length,
    hasMore: offset + visibleItems.length < filtered.length,
    scope: {
      saveId: save.saveId,
      seasonId: gameState.season.id,
      teamId: selectedTeam?.teamId ?? null,
    },
    teamContext: selectedTeam
      ? {
          teamId: selectedTeam.teamId,
          teamCash: selectedTeam.cash,
          teamSalary,
          marketValueTotal: selectedTeamContext?.marketValueTotal ?? null,
          rosterCount,
          playerMin: playerMin ?? 0,
          playerOpt: playerOpt ?? 0,
          readinessStatus: "unknown",
          affordabilityStatus: "affordable",
          rosterPressureStatus:
            playerMin != null && rosterCount < playerMin
              ? "under_min"
              : playerOpt != null && rosterCount < playerOpt
                ? "under_opt"
                : "at_or_above_opt",
          axisAverages: selectedAxisAverages,
          wishlistAxes: selectedNeeds?.uncoveredNeedAxes.slice(0, 3) ?? [],
          wishlistDisciplines: selectedWishlistDisciplines,
          rosterGap: selectedNeeds?.rosterGap ?? null,
        }
      : null,
    source: "derived_free_agents",
    notes: ["SQLite/local free agents derived directly from the active singleplayer save."],
    warnings: [],
    poolAudit: buildTransfermarktPoolAudit({
      activeFreeAgents: filtered,
      visibleFeed: visibleItems,
      candidatePool: null,
    }),
  };
}

export function warmLocalTransfermarktFreeAgentBrowseIndex(input: { saveId?: string; seasonId?: string } = {}) {
  listLocalTransfermarktFreeAgents({
    ...input,
    limit: 1,
    offset: 0,
  });
}

export function invalidateLocalTransfermarktCachesForSave(saveId: string) {
  const prefix = `${saveId}:`;
  for (const key of [...freeAgentStandCaches.keys()]) {
    if (key.startsWith(prefix) || key.startsWith(saveId)) {
      freeAgentStandCaches.delete(key);
    }
  }
  for (const [key, entry] of [...localMarketContextCache.entries()]) {
    if (key.startsWith(prefix) || key.startsWith(saveId)) {
      localMarketContextCacheApproxBytes -= entry.approxBytes;
      localMarketContextCache.delete(key);
    }
  }
  if (localMarketContextCache.size === 0) {
    localMarketContextCacheApproxBytes = 0;
  }
  // CI-OOM-FUND 15.11. (s. Kommentar an `localNegotiationPreviewCache` oben): fehlte hier bisher
  // komplett -- derselbe Schluessel-Praefix (`marketContext.cacheKey`, beginnt mit `saveId:`) wie
  // bei den drei Caches oben, trotzdem ein eigener, bis dahin NIE aufgeraeumter Cache.
  for (const [key, entry] of [...localNegotiationPreviewCache.entries()]) {
    if (key.startsWith(prefix) || key.startsWith(saveId)) {
      localNegotiationPreviewCacheApproxBytes -= entry.approxBytes;
      localNegotiationPreviewCache.delete(key);
    }
  }
  if (localNegotiationPreviewCache.size === 0) {
    localNegotiationPreviewCacheApproxBytes = 0;
  }
}

/** Kaufpreis beim Zurueckholen nach Vertragsende: nie unter dem, was der alte Klub dafuer bekam (`rueckkehrMindestAbloese`). */
function kaufpreisMitRueckkehr(gameState: GameState, params: Pick<TransfermarktBuyParams, "teamId" | "playerId" | "draftFestkonditionen">, preis: number | null): number | null {
  if (preis == null || params.draftFestkonditionen) return preis;
  return Math.max(preis, roundValue(rueckkehrMindestAbloese(gameState, params.playerId, params.teamId)));
}

export function previewLocalTransfermarktBuy(params: TransfermarktBuyParams): TransfermarktBuyPreview {
  const context = resolveLocalTransfermarktBuyContext(params);
  return buildLocalTransfermarktBuyPreviewFromContext(params, context);
}

/**
 * Nur Preis und freie Kasse der Kaufvorschau, mit denselben Werten wie `previewLocalTransfermarktBuy` (der Rest der Vorschau:
 * Verhandlung, Spieler-Info, Vorstandspruefung wird nicht gerechnet). Fuer Abnehmer, die nur diese zwei Zahlen lesen.
 */
export function kaufPreisUndKasse(params: TransfermarktBuyParams): Pick<TransfermarktBuyPreview, "purchasePrice" | "cashBefore"> {
  const { purchasePrice, cashBefore } = resolveLocalTransfermarktBuyContext(params);
  return { purchasePrice, cashBefore };
}

/** Nur die Antwort des Spielers (Forderung, Laufzeit, Gehalt, Urteil, Wechselwille), mit denselben Werten wie `previewLocalTransfermarktBuy`. */
export function kaufAntwortDesSpielers(params: TransfermarktBuyParams) {
  const context = resolveLocalTransfermarktBuyContext(params);
  const verhandlung = kaufVerhandlung(params, context);
  return {
    contractLength: context.contractLength,
    salary: context.salary,
    expectedSalary: verhandlung.expectedSalary,
    verdict: verhandlung.verdict,
    acceptanceScore: verhandlung.acceptanceScore,
    laufzeitForderung: verhandlung.laufzeitForderung ?? null,
    contractPreference: verhandlung.contractPreference,
    handgeldLaufzeit: verhandlung.handgeldLaufzeit ?? null,
  };
}

export function buildFastLocalYearlySalarySchedule(input: {
  salary: number;
  contractLength: number;
  contractShape: ContractShape;
  seasonId: string;
}): ContractYearSalary[] {
  const length = Math.max(1, Math.round(input.contractLength));
  const base = roundValue(input.salary, 2);
  const weights =
    input.contractShape === "front_loaded"
      ? Array.from({ length }, (_, index) => length - index)
      : input.contractShape === "back_loaded"
        ? Array.from({ length }, (_, index) => index + 1)
        : Array.from({ length }, () => 1);
  const weightSum = weights.reduce((sum, value) => sum + value, 0) || 1;
  const total = base * length;
  let assigned = 0;
  return weights.map((weight, index) => {
    const salary = index === weights.length - 1 ? roundValue(total - assigned, 2) : roundValue((total * weight) / weightSum, 2);
    assigned = roundValue(assigned + salary, 2);
    return {
      yearIndex: index + 1,
      seasonOffset: index,
      label: getCanonicalSeasonLabelAtOffset({ seasonId: input.seasonId, seasonName: input.seasonId }, index),
      salary,
    };
  });
}

function executeFastLocalTransfermarktBatchBuy(params: TransfermarktBuyParams, runContext: LocalTransfermarktRunContext): TransfermarktBuyExecuteResult | null {
  if (!params.fastLocalBatch || !params.deferPersist) return null;
  const save = runContext.save;
  const gameState = save.gameState;
  const team = gameState.teams.find((entry) => entry.teamId === params.teamId) ?? null;
  const player = gameState.players.find((entry) => entry.id === params.playerId) ?? null;
  const teamIdentity = gameState.teamIdentities.find((entry) => entry.teamId === params.teamId) ?? null;
  const rosterEntries = gameState.rosters.filter((entry) => entry.teamId === params.teamId);
  const playerAlreadyOwned = gameState.rosters.some((entry) => entry.playerId === params.playerId);
  const marketValueReference = player ? getPlayerMarketValue(player, gameState) : null;
  const purchasePriceOverride =
    typeof params.purchasePriceOverride === "number" && Number.isFinite(params.purchasePriceOverride)
      ? Math.max(0, roundValue(params.purchasePriceOverride))
      : null;
  const purchasePrice = kaufpreisMitRueckkehr(gameState, params, purchasePriceOverride ?? vereinslosKaufpreis(gameState, marketValueReference, { draftFestkonditionen: params.draftFestkonditionen, transferSource: params.transferSource }));
  // GEHALTSKURVE (L1): neue Vertraege (Kauf, Draft) tragen den Statusfaktor; 1 solange der Stempel alt ist.
  const gehaltskurveFaktor = player ? gehaltskurveFaktorFuer(gameState, player) : 1;
  const baseSalary = player ? grundGehaltFuer(gameState, player) : null;
  const teamStrategyProfile = team ? getTeamStrategyProfile(gameState, team.teamId) : null;
  const rosterBefore = rosterEntries.length;
  const salaryBeforeFast = roundValue(
    rosterEntries.reduce((sum, entry) => sum + (entry.salary ?? entry.upkeep ?? 0), 0),
    2,
  );
  const rosterPlayers = rosterEntries
    .map((entry) => gameState.players.find((candidate) => candidate.id === entry.playerId) ?? null)
    .filter((candidate): candidate is Player => candidate != null);
  const rosterTargets = team && teamIdentity ? deriveRosterTargets(team, teamIdentity) : null;
  const recommendedTeamFit =
    team && player ? calculateTransfermarktFit(player, rosterPlayers, { teamId: team.teamId }).teamFit : null;
  const recommendedDealRole =
    rosterBefore < (rosterTargets?.playerMin ?? 8)
      ? "fill"
      : (marketValueReference ?? 0) >= 70
        ? "star"
        : (marketValueReference ?? 0) >= 45
          ? "core"
          : (marketValueReference ?? 0) <= 25
            ? "depth"
            : "rotation";
  const hasExplicitContractLength =
    typeof params.contractLength === "number" && Number.isFinite(params.contractLength);
  const recommendedContract =
    !hasExplicitContractLength && player
      ? recommendContractOfferForPlayer({
          player,
          teamStrategyProfile,
          teamIdentity,
          teamCash: team?.cash ?? null,
          marketValue: marketValueReference,
          teamFit: recommendedTeamFit,
          gehaltskurveFaktor,
          currentTeamSalary: salaryBeforeFast,
          dealRole: recommendedDealRole,
          rosterCountBefore: rosterBefore,
          teamRosterMin: rosterTargets?.playerMin ?? null,
          teamRosterOpt: rosterTargets?.playerOpt ?? null,
          isFirstSeason: gameState.season.id === "season-1",
          gmArchetype: getTeamGeneralManager(gameState, params.teamId)?.profile?.archetype ?? null,
          highValue: (marketValueReference ?? 0) >= 35,
          // ZWEITER Aufrufer derselben Empfehlung — der Fast-Batch-Pfad. Er wurde beim ersten Umbau
          // uebersehen. Ueber ihn laeuft der ORGANISCHE Setup-Draft der Saison 1
          // (`runOrganicTeamDraftExecute`, Flag OLY_ORGANIC_SQUAD_BUILDER, Vorgabe an); dass dessen
          // Transfers `ai_roster_fill` heissen, ist nur das Etikett — der gleichnamige Fuell-Dienst
          // ist ab Saison 2 verboten und picken darf nur noch organisch. Ohne diese Zeilen bliebe
          // der gesamte Erst-Draft apron- und mixblind.
          ...getContractShapeTeamContext(gameState, params.teamId),
          vertragswert: vertragswertKaufKontext(gameState, params.teamId, player),
          laufzeitFenster: laufzeitFensterFuer(gameState, player, { profil: getTeamStrategyProfile(gameState, params.teamId), teamId: params.teamId }),
          laufzeitPlan:
            params.draftFestkonditionen === true
              ? null
              : kiLaufzeitPlanFuerKauf(gameState, params.teamId, player, vertragswertKaufKontext(gameState, params.teamId, player)?.erwartung.stufe ?? null),
          laufzeitNachlass: laufzeitNachlassFuer(gameState),
        })
      : null;
  const gewaehlteLaufzeit = hasExplicitContractLength
    ? Math.max(1, Math.round(params.contractLength!))
    : recommendedContract?.contractLength ?? 1;
  // KAUF_MIT_VERTRAG: wie im langsamen Weg.
  const kaufMitVertrag = player && !params.zusage
    ? kaufMitVertragLaufzeit(gameState, {
        ...params,
        preis: purchasePrice,
        marktwert: marketValueReference,
        kaderVorher: rosterBefore,
        kaderMinimum: rosterTargets?.playerMin ?? null,
        laufzeit: gewaehlteLaufzeit,
        fenster: params.draftFestkonditionen === true ? null : laufzeitFensterFuer(gameState, player, { profil: getTeamStrategyProfile(gameState, params.teamId), teamId: params.teamId }),
        plan: params.draftFestkonditionen === true ? null : kiLaufzeitPlanFuerKauf(gameState, params.teamId, player, vertragswertKaufKontext(gameState, params.teamId, player)?.erwartung.stufe ?? null),
      })
    : { laufzeit: gewaehlteLaufzeit, gesperrt: false };
  const contractLength = kaufMitVertrag.laufzeit;
  // "Länger für weniger Gehalt": der AI-Fast-Buy-Pfad schrieb bislang ein pauschales
  // Flat-Gehalt (getPlayerSalary) unabhängig von der Laufzeit — der Vertragslängen-Rabatt
  // lebte nur im langsamen buildContractNegotiationPreview (menschlicher Pfad). Wir ziehen
  // jetzt denselben Längen-Anteil des Verhandlungs-DemandMultipliers auf das Basisgehalt,
  // damit KI-Signings auf 5-Jahres-Deals ein niedrigeres Jahresgehalt zahlen als auf 1-Jahres.
  const contractShape =
    params.contractShape != null
      ? normalizeContractShape(params.contractShape)
      : normalizeContractShape(recommendedContract?.contractShape);
  // Der Formwunsch kostete auf diesem Pfad NICHTS. Im menschlichen Verhandlungspfad schlaegt eine
  // Form gegen den Spielerwunsch laengst durch (gemessen am Abbild: Median 6,5 % Aufschlag ueber
  // 285 abweichende Mehrjahresvertraege) — hier fehlte die Zeile, und die KI durfte die Form frei
  // gegen den Wunsch drehen, ohne dafuer zu zahlen. Nur der FORM-Anteil wandert herein; die
  // Laufzeit bleibt bepreist wie bisher.
  const contractShapeSalarySurcharge = player
    ? resolveContractShapeSalarySurcharge({ player, teamStrategyProfile, contractLength, contractShape })
    : 0;
  // LAUFZEIT-FORDERUNG (28.11.): derselbe Aufschlag wie in der Verhandlung (Draft-Festkonditionen ausgenommen).
  const laufzeitFensterFast = player && params.draftFestkonditionen !== true ? laufzeitFensterFuer(gameState, player, { profil: teamStrategyProfile, teamId: params.teamId }) : null;
  const contractLengthSalaryFactor = player
    ? resolveContractLengthSalaryFactor({
        player,
        contractLength,
        teamFit: recommendedTeamFit,
        salaryPreferenceAdjustmentPct: contractShapeSalarySurcharge,
        laufzeitNachlass: laufzeitNachlassFuer(gameState),
      }) * laufzeitForderungsFaktor(laufzeitFensterFast, contractLength)
    : 1;
  // GEHALTSNACHLASS (24.12.): der Schnellkauf der KI kennt keine Verhandlung, er zahlt den Nachlass direkt.
  const nachlassFaktor = gehaltsNachlassFaktorFuerAbschluss(gameState, params.teamId, player, { teamFit: recommendedTeamFit, rosterPlayers });
  const salaryOhneKlausel = baseSalary != null ? roundValue(baseSalary * contractLengthSalaryFactor * nachlassFaktor, 2) : null;
  // WERBEKLAUSEL (23.11.): auch der KI-Massenkauf folgt der Regel (KI-Wahl nach Finanzwert); Draft-Festkonditionen bleiben Standard.
  const klauselFast = werbeklauselAktiv(gameState) && params.draftFestkonditionen !== true && player != null ? klauselFuerVertrag(gameState, params.teamId, player, params.marketingKlausel) : null;
  const salaryMitKlausel = salaryOhneKlausel != null && klauselFast != null && player ? gehaltMitKlausel(salaryOhneKlausel, klauselFast, alleTraitsVon(player)) : salaryOhneKlausel;
  // Rueckkehr zum frueheren Klub (Chris 22.12.): auch auf diesem Weg entscheidet der Spieler selbst (Moral), wie im Verhandlungsweg.
  const rueckkehrFast = player && team && !playerAlreadyOwned ? assessFreeAgentDispositionTowardTeam({ gameState, playerId: player.id, teamId: params.teamId }) : null;
  const salary = salaryMitKlausel != null && rueckkehrFast?.applies ? roundValue(salaryMitKlausel * rueckkehrFast.salaryMultiplier, 2) : salaryMitKlausel;
  const promisedRole = derivePromisedRoleForBuy({
    explicitRole: params.promisedRole ?? null,
    contractLength,
    purchasePrice: marketValueReference ?? purchasePrice,
    rosterBefore,
  });
  const salaryBefore = salaryBeforeFast;
  const marketValueBefore = roundValue(resolveTeamRosterMarketValue(gameState, params.teamId), 2);
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  if (!team) blockingReasons.push("team_not_found");
  if (!player) blockingReasons.push("player_not_found");
  if (playerAlreadyOwned) blockingReasons.push("player_not_free_agent_in_scope");
  if (kaufMitVertrag.gesperrt) blockingReasons.push(KAUF_MIT_VERTRAG_GRUND);
  if (istUnverkaeuflich(gameState, params.playerId)) blockingReasons.push(UNVERKAEUFLICH_GRUND);
  // S7: enforce the buy transfer window here too (fast/batch buy path) — see
  // `isHumanInitiatedTransferSource`'s comment above. Unreachable for the human buy route (which
  // never sets `fastLocalBatch`/`deferPersist`); kept for symmetry with the slow path above so
  // every buy mutation site enforces the same rule.
  // Regel `vereinslosSofort`: ein Vertragsloser darf auf Wunsch („Sofort verpflichten“) auch bei geschlossenem Fenster unterschreiben.
  if (isHumanInitiatedTransferSource(params.transferSource) && !isTransferBuyPhaseOpen(gameState) && !fensterSperreAufgehoben(gameState, params)) {
    blockingReasons.push(new TransferWindowClosedError("buy_players", gameState).reason);
  }
  if (zugesagtAnderswo(gameState, params.teamId, params.playerId)) blockingReasons.push(ZUGESAGT_ANDERSWO_GRUND);
  // GLOBALE VERKAUFS-SPERRE (Chris 22.11.): fuer alle Teams, Mensch wie KI; Notfall-Nachbesetzung unter dem Kader-Minimum darf sie
  // umgehen, aber NIE fuer den eigenen Abgang (Rueckkauf nach Verkauf oder Aufloesung gibt es nicht; ein ausgelaufener Vertrag sperrt nicht).
  const soldBan = getSoldPlayerSeasonBan({ gameState, playerId: params.playerId, teamId: params.teamId });
  const bypassErlaubt = (Boolean(params.bypassSoldThisSeasonCooldown) || mindestkaderSperreFrei(gameState, params.teamId, rosterEntries.length, vereinslosMarktwertFuer(gameState, params.playerId))) && soldBan?.fromTeamId !== params.teamId;
  if (soldBan && !bypassErlaubt) {
    blockingReasons.push(baueSoldCooldownBlocker(soldBan));
  }
  if (soldBan && bypassErlaubt) {
    warnings.push(SOLD_PLAYER_SEASON_COOLDOWN_OVERRIDE_WARNING);
  }
  if (purchasePrice == null || (purchasePrice <= 0 && (marketValueReference == null || marketValueReference <= 0))) blockingReasons.push("market_value_missing");
  if (salary == null || salary <= 0) blockingReasons.push("salary_demand_missing");
  if (team && kaderVollFuerKauf(gameState, params.teamId, params.playerId, kaderMitZusagen(gameState, params.teamId, rosterEntries.length, params.playerId, false, { ohneHandschlaege: params.transferSource === "angebot_vorgang" }), getTeamPlayerMax(team, teamIdentity))) blockingReasons.push("roster_limit_reached");
  if (rueckkehrFast?.blockingReason) blockingReasons.push(rueckkehrFast.blockingReason);
  if (rueckkehrFast?.warnings.length) warnings.push(...rueckkehrFast.warnings);
  if (
    team &&
    purchasePrice != null &&
    resolveControlAwareBuyAffordabilityCash({
      gameState,
      teamId: params.teamId,
      teamCash: team.cash,
      rosterBefore: rosterEntries.length,
      playerMin: teamIdentity?.playerMin ?? null,
      seasonId: gameState.season.id,
      transferSource: params.transferSource,
      playerId: params.playerId,
    }) < purchasePrice
  ) {
    blockingReasons.push("insufficient_cash");
  }
  // HANDGELD (H1): auch der KI-Schnellkauf zahlt es (Mensch und KI gleich); Draft-Festkonditionen sind ausgenommen.
  const handgeldFast = player && salary != null && params.draftFestkonditionen !== true ? handgeldFuerKauf(gameState, player, { jahresgehalt: salary, laufzeit: contractLength, mitAbloese: params.klubAbloese }) : null;
  const handgeldBetragFast = handgeldFast?.betrag ?? 0;
  const yearlySalarySchedule =
    salary != null
      ? buildFastLocalYearlySalarySchedule({
          salary,
          contractLength,
          contractShape,
          seasonId: planBeschriftungsBasis(gameState).seasonIdBase,
        })
      : [];
  if (team && purchasePrice != null && salary != null) {
    const vorstand = pruefeKaufMitKreditSperre(gameState, params.teamId, {
      fee: purchasePrice + handgeldBetragFast,
      // Geprueft wird genau das Gehalt, das gebucht wird (erste Saison), wie im verhandelten Kauf.
      salary: gehaltAusJahresplan(yearlySalarySchedule, salary),
      rosterBefore: rosterEntries.length,
      playerMin: teamIdentity?.playerMin ?? null,
      laufzeit: contractLength,
      vereinslosMarktwert: vereinslosMarktwertFuer(gameState, params.playerId),
      ...(params.tauschGehalt ? { tauschGehalt: params.tauschGehalt } : {}),
    }, params.playerId);
    if (!vorstand.ok && vorstand.reason) blockingReasons.push(vorstand.reason);
  }
  if (team && purchasePrice != null && handgeldBetragFast > 0 && !handgeldBlockiertNicht(gameState, rosterEntries.length, vereinslosMarktwertFuer(gameState, params.playerId))) {
    const frei = resolveControlAwareBuyAffordabilityCash({
      gameState,
      teamId: params.teamId,
      teamCash: team.cash,
      rosterBefore: rosterEntries.length,
      playerMin: teamIdentity?.playerMin ?? null,
      seasonId: gameState.season.id,
      transferSource: params.transferSource,
      playerId: params.playerId,
    });
    if (frei >= purchasePrice && frei < purchasePrice + handgeldBetragFast) blockingReasons.push("insufficient_cash_handgeld");
  }
  if (purchasePriceOverride != null) {
    warnings.push(params.purchasePriceOverrideReason ?? "purchase_price_override_in_effect");
  }
  const seasonOneMarketBlocker = resolveSeasonOneMarketBuyBlocker(gameState.season.id, params.transferSource);
  if (seasonOneMarketBlocker) {
    blockingReasons.push(seasonOneMarketBlocker);
  }
  // ZWEI JA: auch der KI-Schnellkauf fragt beide (Draft ausgenommen).
  if (player && params.draftFestkonditionen !== true && !params.zusage && params.purchasePriceOverrideReason !== ANGEBOT_TRANSFER_QUELLE) {
    const zweiJa = zweiJaFuerKauf(gameState, { playerId: params.playerId, teamId: params.teamId, gehaltNeu: salary, gehaltMarkt: salary, abloese: purchasePrice, laufzeit: contractLength, mensch: false });
    if (zweiJa) blockingReasons.push(...zweiJa.sperren);
  }

  const canBuy = blockingReasons.length === 0;
  const offeredSalary = salary;
  const preview: TransfermarktBuyPreview = {
    canBuy,
    blockingReasons,
    warnings,
    player: player
      ? {
          id: player.id,
          name: player.name,
          className: player.className,
          race: player.race,
        }
      : null,
    team: team
      ? {
          id: team.teamId,
          name: team.name,
          shortCode: team.shortCode,
        }
      : null,
    cashBefore: team?.cash ?? null,
    cashAfter: canBuy && team && purchasePrice != null ? team.cash - purchasePrice - handgeldBetragFast : team?.cash ?? null,
    salaryBefore,
    salaryAfter: canBuy && salary != null ? salaryBefore + salary : salaryBefore,
    marketValueBefore,
    marketValueAfter: canBuy && marketValueReference != null ? marketValueBefore + marketValueReference : marketValueBefore,
    rosterBefore: rosterEntries.length,
    rosterAfter: canBuy ? rosterEntries.length + 1 : rosterEntries.length,
    purchasePrice,
    salary,
    contractLength,
    contractShape,
    promisedRole,
    currentValue: marketValueReference ?? purchasePrice,
    joinedSeasonId: gameState.season.id,
    expectedSalary: salary,
    baseExpectedSalary: salary,
    demandMultiplier: 1,
    offeredSalary,
    offerRatio: 1,
    handgeld: handgeldFast,
    yearlySalarySchedule,
    totalSalary: yearlySalarySchedule.reduce((sum, row) => sum + row.salary, 0),
    roundingAdjustment: 0,
    buyoutCost: yearlySalarySchedule.reduce((sum, row) => sum + row.salary, 0),
    bracket: marketValueReference != null ? getTransfermarktBracket(marketValueReference) : null,
    teamFit: null,
    acceptanceScore: 100,
    acceptChance: 100,
    counterChance: 0,
    rejectChance: 0,
    contractPreference: null,
    demandBreakdown: [],
    negotiationScoreBreakdown: [],
    negotiationReasons: ["fast_local_batch_buy"],
    negotiationWarnings: warnings,
    negotiationBlockingReasons: blockingReasons,
    dealPressure: {
      happinessPressure: 0,
      trustRisk: 0,
      pushPressure: 0,
      signals: ["AI Batch-Kauf"],
    },
  };

  if (!canBuy || !team || !player || purchasePrice == null || salary == null) {
    return {
      ...preview,
      activePlayerCreated: false,
      transferCreated: false,
      teamSeasonStateUpdated: false,
      activePlayerId: null,
      transferId: null,
    };
  }

  const transferHistoryId = `history-${randomUUID()}`;
  const rosterId = `roster-${randomUUID()}`;
  const nextStateBase: GameState = {
    ...gameState,
    teams: gameState.teams.map((entry) =>
      entry.teamId === params.teamId
        ? {
            ...entry,
            cash: roundValue(entry.cash - purchasePrice - handgeldBetragFast, 2),
          }
        : entry,
    ),
    rosters: [
      ...gameState.rosters,
      {
        id: rosterId,
        teamId: params.teamId,
        playerId: params.playerId,
        contractLength,
        contractShape,
        yearlySalarySchedule,
        // Maßgeblich ist der Jahresplan (30.11.): `salary` = Rate der laufenden Saison, das verhandelte Jahresgehalt steht in `negotiatedAnnualSalary`.
        salary: gehaltAusJahresplan(yearlySalarySchedule, salary),
        upkeep: gehaltAusJahresplan(yearlySalarySchedule, salary),
        // UNTERSCHRIFTSPFAD: KI-Massenkauf (Draft, Kaderauffuellung, Redraft-Topup laufen hier
        // durch). `salary` ist das verhandelte JAHRESGEHALT — die Raten entstehen erst in
        // `yearlySalarySchedule`.
        negotiatedAnnualSalary: salary,
        ...(klauselFast != null ? { marketingKlausel: klauselFast } : {}),
        ...(handgeldBuchung(handgeldFast) ? { handgeld: handgeldBuchung(handgeldFast) } : {}),
        purchasePrice,
        currentValue: marketValueReference,
        promisedRole,
        joinedSeasonId: gameState.season.id,
        ...spielberechtigungFuerNeuzugang(gameState, params.playerId),
      },
    ],
    transferHistory: [
      {
        id: transferHistoryId,
        playerId: params.playerId,
        seasonId: gameState.season.id,
        matchdayId: gameState.matchdayState.matchdayId ?? null,
        phase: LOCAL_TRANSFER_WINDOW_PHASE,
        source: params.transferSource ?? "manual_transfermarkt_buy",
        ...(params.transferGrund ? { grund: params.transferGrund } : {}),
        seasonLabel: getCanonicalSeasonLabel({
          seasonId: gameState.season.id,
          seasonName: gameState.season.name,
        }),
        transferType: "buy",
        fromTeamId: null,
        toTeamId: params.teamId,
        ...heimkehrMarke(gameState, params.playerId, params.teamId),
        fee: purchasePrice,
        salary,
        ...(handgeldBetragFast > 0 ? { handgeld: handgeldBetragFast } : {}),
        marketValue: marketValueReference ?? purchasePrice,
        remainingContractLength: contractLength,
        happenedAt: new Date().toISOString(),
      } satisfies TransferHistoryEntry,
      ...gameState.transferHistory,
    ],
  };
  const nextState = applyDefaultTrainingFieldsToRosteredPlayers(
    applyTransferBudgetSpend(nextStateBase, params.teamId, purchasePrice + handgeldBetragFast),
  );

  runContext.save = {
    ...runContext.save,
    gameState: nextState,
  };
  trackDerivationPlayerId(runContext, params.playerId);
  runContext.deferredWrites += 1;

  return {
    ...preview,
    activePlayerCreated: true,
    transferCreated: true,
    teamSeasonStateUpdated: true,
    activePlayerId: `local-roster:${save.saveId}:${params.playerId}`,
    transferId: transferHistoryId,
  };
}

/** Darf dieser Kauf einen Auslandsspieler holen? Nur ueber den Klub, bei dem er jetzt unter Vertrag steht, und nur mit der Regel. */
function auslandKaufErlaubt(gameState: GameState, params: TransfermarktBuyParams): boolean {
  if (!params.auslandKlubId || !auslandDirektkaufMoeglich(gameState)) return false;
  if (gameState.rosters.some((entry) => entry.playerId === params.playerId)) return false;
  return auslandVertragVon(gameState, params.playerId)?.klub.id === params.auslandKlubId;
}

export function executeLocalTransfermarktBuy(eingabe: TransfermarktBuyParams): TransfermarktBuyExecuteResult {
  // KAUF_ZUSAGE: die Einigung gibt Laufzeit, Zahlungsplan und Gehalt vor; „für das Fenster“ ist nur eine Vorschau und bucht nie.
  const params: TransfermarktBuyParams = {
    ...eingabe,
    fuerFenster: false,
    ...(eingabe.zusage
      ? {
          contractLength: eingabe.zusage.laufzeit,
          contractShape: eingabe.zusage.form,
          offeredSalary: eingabe.zusage.gehalt,
          marketingKlausel: (eingabe.zusage.klausel ?? undefined) as TransfermarktBuyParams["marketingKlausel"],
          ...(eingabe.zusage.punkte ? { vertragsPunkte: eingabe.zusage.punkte } : {}),
        }
      : {}),
  };
  // Ein Auslandskauf bucht Klubkasse, Vertrag und Kader in EINEM Schreibvorgang, das kann nur der direkte Weg.
  // Auch Rolle und Klauseln am Tisch der Vertragslosen bucht nur der direkte Weg (den Draft-Pick bucht `liga-draft-dienst`).
  const runContext = params.auslandKlubId || (params.draftVerhandlung !== true && params.vertragsPunkte !== undefined) ? null : getLocalRunContext(params);
  if (runContext) {
    const fastResult = executeFastLocalTransfermarktBatchBuy(params, runContext);
    if (fastResult) return fastResult;
  }
  const { persistence } = runContext ?? resolveLocalSave(params.saveId);
  const context = resolveLocalTransfermarktBuyContext(params);
  const { save } = context;
  const preview = buildLocalTransfermarktBuyPreviewFromContext(params, context);
  if (!preview.canBuy || !preview.player || !preview.team || preview.purchasePrice == null || preview.salary == null) {
    return {
      ...preview,
      activePlayerCreated: false,
      transferCreated: false,
      teamSeasonStateUpdated: false,
      activePlayerId: null,
      transferId: null,
    };
  }

  // Idempotenz-Guard: Mit `idempotencyKey` bekommt der History-Eintrag eine deterministische
  // ID. Ein zweiter Aufruf mit demselben Schlüssel (Doppelklick, Retry) findet ihn vor und
  // bucht NICHT erneut — sonst würde der Kaufpreis ein zweites Mal vom Cash abgezogen.
  const transferHistoryId = params.idempotencyKey
    ? `history-idem-${params.idempotencyKey}`
    : `history-${randomUUID()}`;
  if (params.idempotencyKey) {
    const alreadyApplied = (save.gameState.transferHistory ?? []).some((entry) => entry.id === transferHistoryId);
    if (alreadyApplied) {
      return {
        ...preview,
        activePlayerCreated: false,
        transferCreated: false,
        teamSeasonStateUpdated: false,
        activePlayerId: null,
        transferId: transferHistoryId,
        warnings: [...preview.warnings, "transfer_already_applied_for_idempotency_key"],
      };
    }
  }
  const marketValueReference = context.marketValueReference ?? preview.currentValue ?? preview.purchasePrice;
  // HANDGELD (H1): sofort aus der Kasse, zusaetzlich zur Ablöse; steht im Kadereintrag (Apron-Basis) und in der Transferhistorie (GuV).
  const handgeldBuchungSlow = handgeldBuchung(preview.handgeld ?? null);
  const handgeldBetragSlow = handgeldBuchungSlow?.betrag ?? 0;
  // ABLOESE-RATEN (21.12.): bei einem Kauf mit Raten fliesst nur die Anzahlung aus der Kasse; `fee` bleibt der volle Preis, die Anzahlung steht als `abloeseSofort` im Verlauf.
  const abloeseBarSlow = params.abloeseRaten ? Math.min(preview.purchasePrice!, Math.max(0, params.abloeseRaten.sofort)) : preview.purchasePrice!;
  const nextStateBase: GameState = {
    ...save.gameState,
    teams: save.gameState.teams.map((team) =>
      team.teamId === params.teamId
        ? {
            ...team,
            cash: team.cash - abloeseBarSlow - handgeldBetragSlow,
          }
        : team,
    ),
    rosters: [
      ...save.gameState.rosters,
      {
        id: `roster-${randomUUID()}`,
        teamId: params.teamId,
        playerId: params.playerId,
        contractLength: preview.contractLength,
        contractShape: preview.contractShape,
        yearlySalarySchedule: preview.yearlySalarySchedule,
        // Maßgeblich ist der Jahresplan (30.11.): `salary` = Rate der laufenden Saison, das verhandelte Jahresgehalt steht in `negotiatedAnnualSalary`.
        salary: gehaltAusJahresplan(preview.yearlySalarySchedule, preview.gehaltMitKlausel ?? preview.offeredSalary ?? preview.salary),
        upkeep: gehaltAusJahresplan(preview.yearlySalarySchedule, preview.gehaltMitKlausel ?? preview.offeredSalary ?? preview.salary),
        ...(preview.klausel && !preview.klausel.teamSatz ? { marketingKlausel: preview.klausel.gewaehlt } : {}),
        // UNTERSCHRIFTSPFAD: Transferkauf und Free-Agent-Signing, Mensch wie KI (alle
        // `executeLocalTransfermarktBuy`-Aufrufer). Das VERHANDELTE Gehalt ist `offeredSalary` —
        // faellt es weg, ist es das Formel-Gehalt, weil dann nicht verhandelt wurde.
        negotiatedAnnualSalary: preview.gehaltMitKlausel ?? preview.offeredSalary ?? preview.salary,
        ...(handgeldBuchungSlow ? { handgeld: handgeldBuchungSlow } : {}),
        purchasePrice: preview.purchasePrice,
        currentValue: marketValueReference,
        promisedRole: preview.promisedRole ?? null,
        joinedSeasonId: save.gameState.season.id,
        ...spielberechtigungFuerNeuzugang(save.gameState, params.playerId),
      },
    ],
    transferHistory: [
      {
        id: transferHistoryId,
        playerId: params.playerId,
        seasonId: save.gameState.season.id,
        matchdayId: save.gameState.matchdayState.matchdayId ?? null,
        phase: LOCAL_TRANSFER_WINDOW_PHASE,
        source: params.transferSource ?? "manual_transfermarkt_buy",
        ...(params.transferGrund ? { grund: params.transferGrund } : {}),
        seasonLabel: getCanonicalSeasonLabel({
          seasonId: save.gameState.season.id,
          seasonName: save.gameState.season.name,
        }),
        transferType: "buy",
        fromTeamId: params.auslandKlubId ?? null,
        toTeamId: params.teamId,
        ...heimkehrMarke(save.gameState, params.playerId, params.teamId),
        fee: preview.purchasePrice,
        salary: preview.gehaltMitKlausel ?? preview.offeredSalary ?? preview.salary,
        ...(handgeldBetragSlow > 0 ? { handgeld: handgeldBetragSlow } : {}),
        ...(params.abloeseRaten ? { abloeseSofort: abloeseBarSlow } : {}),
        marketValue: marketValueReference,
        remainingContractLength: preview.contractLength,
        happenedAt: new Date().toISOString(),
      } satisfies TransferHistoryEntry,
      ...save.gameState.transferHistory,
    ],
  };
  // AUSLANDSKAUF: im selben Schreibvorgang verlaesst er den Klub, die bar gezahlte Abloese landet in dessen Kasse (der alte Vertrag endet, niemand zahlt den Rest).
  const nextStateMitKlub = params.auslandKlubId ? verlasseAuslandsKlub(nextStateBase, params.auslandKlubId, params.playerId, abloeseBarSlow) : nextStateBase;
  // Mit der Unterschrift ist die Verhandlung vorbei — ihr Entwurf auch. Bleibt er liegen, redet
  // er in die naechste hinein: der Trotz-Aufschlag wird aus ihm fortgeschrieben, `affrontRetreat`
  // liest sein altes Angebot, und die Vertraege-Tabelle zeigt ihn als Vorschauzeile.
  /**
   * DER TRAININGS-VORGABEWERT FEHLTE AUF GENAU DIESEM WEG — gemeldet als `hnbng4`:
   * „Der Flow hängt beim ‚Weiter Training Planen' fest obwohl ich bei allen was im Training
   * festgelegt habe, er weiß nie wann man damit fertig ist."
   *
   * Die Quittung zu `j53iox` (PR #560) hatte den Fall als offen benannt: „Spieler, die über Draft
   * oder KI-Picks MITTEN in einer Saison dazukommen, bekommen den Vorgabewert erst beim naechsten
   * Saisonwechsel." Der KAUFWEG galt dabei als abgedeckt — er ist es nur zur Haelfte:
   * `executeFastLocalTransfermarktBatchBuy` ruft den Backfill (Zeile ~2671), dieser direkte Pfad
   * hier, ueber den JEDER manuelle Kauf laeuft, rief ihn nicht.
   *
   * NACHGEMESSEN an Chris' Spielstand `swnjlk`: genau EIN Spieler im Team `V-W` blockierte den
   * Schritt — „Johanna", `trainingMode: null`, `trainingClass: "Warlord"` (die Klasse kommt aus dem
   * Katalog, den Modus setzt nur der Backfill). Ihr Transfer steht als
   * `season-2/season-2-matchday-1 manual_transfermarkt_buy` in der Historie. Ein einziger Spieler
   * ohne Modus haelt den ganzen Flow auf.
   *
   * Der Aufruf steht bewusst hier und nicht im allgemeinen Schreibweg: an dieser Stelle kommt ein
   * Spieler in einen Kader, und nur dann ist etwas zu tun (611 µs je Aufruf ueber 2984 Spieler
   * gemessen — bei jedem Klick waere das eine Datenreparatur, hier ist es einmal je Kauf).
   */
  // VERTRAGS_PUNKTE: Zusagen vom Tisch der Vertragslosen (den Draft-Pick bucht `liga-draft-dienst`).
  const mitPunkten =
    params.draftVerhandlung !== true && preview.vertragsPunkte
      ? wendeVertragsPunkteAn(nextStateMitKlub, {
          playerId: params.playerId,
          teamId: params.teamId,
          ansicht: preview.vertragsPunkte,
          gehalt: preview.gehaltMitKlausel ?? preview.offeredSalary ?? preview.salary,
          bisSaisonNr: ausstiegBisSaisonNr(save.gameState, preview.contractLength, null),
          praemieId: `praemie:${transferHistoryId}`,
        })
      : nextStateMitKlub;
  // TRANSFER-BILANZ (07.12.): die Erwartung des Vorstands wird mit der Unterschrift eingefroren (OVR-Rang im Kader, Marktwert, Moral).
  const nachKauf = friereKaufErwartungEin(
    applyDefaultTrainingFieldsToRosteredPlayers(
      entferneEntwurfNachUnterschrift(
        applyTransferBudgetSpend(mitPunkten, params.teamId, abloeseBarSlow + handgeldBetragSlow),
        { teamId: params.teamId, playerId: params.playerId },
      ),
    ),
    params.teamId,
    params.playerId,
  );
  // ZWEI JA: ein Mensch darf trotz No-Go kaufen, es kostet aber Zusammenhalt (vorher angesagt).
  const nextState =
    preview.zweiJa?.klub.noGo && isHumanInitiatedTransferSource(params.transferSource)
      ? verbucheNoGo(nachKauf, params.playerId, params.teamId)
      : nachKauf;

  // Nur der direkte (nicht-Batch) Pfad liefert `gameStateAfter` zurück: der Fast-Batch-Pfad
  // (AI-Massenkäufe, `runContext` gesetzt) deferriert das Persistieren über mehrere Käufe hinweg,
  // sodass hier noch kein final gespeicherter Zustand existiert — für ihn bleibt das Feld undefined
  // und Aufrufer fallen auf ihren bisherigen Reload-Weg zurück (siehe Kommentar am Typ).
  let gameStateAfter: GameState | undefined;
  if (runContext) {
    runContext.save = {
      ...runContext.save,
      gameState: nextState,
    };
    trackDerivationPlayerId(runContext, params.playerId);
    runContext.deferredWrites += 1;
    if (!params.deferPersist) {
      flushLocalTransfermarktRunContext(runContext);
    }
  } else {
    const persisted = persistTransfermarktGameState(persistence, save.saveId, nextState, [params.playerId]);
    gameStateAfter = persisted.gameState;
  }

  return {
    ...preview,
    activePlayerCreated: true,
    transferCreated: true,
    teamSeasonStateUpdated: true,
    activePlayerId: `local-roster:${save.saveId}:${params.playerId}`,
    transferId: transferHistoryId,
    gameStateAfter,
  };
}

export function listLocalTransferHistory(input: TransferHistoryReadParams = {}): TransferHistoryReadResult {
  const persistence = createPersistenceService();
  const requestedSaveId = input.saveId ?? null;
  const requestedSeasonId = input.seasonId ?? null;
  const requestedSave = requestedSaveId ? persistence.getSaveById(requestedSaveId) : null;
  if (requestedSaveId && !requestedSave) {
    return {
      items: [],
      total: 0,
      offset: 0,
      limit: 0,
      returned: 0,
      hasMore: false,
      scope: {
        saveId: requestedSaveId,
        seasonId: requestedSeasonId ?? "unknown-season",
        teamId: input.teamId ?? null,
        type: input.type ?? null,
      },
      saveContext: {
        source: "sqlite",
        requestedSaveId,
        resolvedSaveId: null,
        requestedSeasonId,
        resolvedSeasonId: null,
        saveName: null,
        saveStatus: null,
        scopeWarning: `Requested save ${requestedSaveId} could not be resolved for local transfer history.`,
      },
    };
  }
  const { save } = resolveLocalSave(input.saveId ?? undefined);
  const gameState = save.gameState;
  const availableSeasonIds = new Set([
    gameState.season.id,
    ...gameState.transferHistory.map((entry) => entry.seasonId),
    ...(gameState.seasonState.seasonSnapshots ?? []).map((snapshot) => snapshot.seasonId),
  ]);
  if (requestedSeasonId && !availableSeasonIds.has(requestedSeasonId)) {
    return {
      items: [],
      total: 0,
      offset: 0,
      limit: 0,
      returned: 0,
      hasMore: false,
      scope: {
        saveId: save.saveId,
        seasonId: requestedSeasonId,
        teamId: input.teamId ?? null,
        type: input.type ?? null,
      },
      saveContext: {
        source: "sqlite",
        requestedSaveId,
        resolvedSaveId: save.saveId,
        requestedSeasonId,
        resolvedSeasonId: null,
        saveName: save.name ?? null,
        saveStatus: save.status ?? null,
        scopeWarning: `Requested season ${requestedSeasonId} is not available in save ${save.saveId}.`,
      },
    };
  }

  /**
   * DER SAISONFILTER MEINT DAS TRANSFERFENSTER, NICHT DEN ZEITSTEMPEL.
   *
   * GEMELDET VON CHRIS, zweimal am selben Vormittag und von beiden Seiten desselben Fehlers:
   *  - `wg919y`: „Alle Teams haben ihre Verkaeufe hier in S2 getrackt, nur die von mir scheinen in
   *    S1 fest zu haengen und noch nicht angezeigt werden […] bitte so regeln dass
   *    spielerverkaeufe am ende von S1 mit in die S2 auswertung kommen."
   *  - `kn3o08`: „die verkaeufe sind alle in S1 noch drin NUR die von mir manuell nicht!!!"
   *
   * Die Regel dafuer gab es laengst (`lib/foundation/transfer-window-zuordnung.ts`, seit `#459`):
   * ein Transfer am LETZTEN Spieltag einer Saison gehoert zum Fenster der FOLGENDEN. Sie lief
   * aber erst im Browser, NACH diesem Filter hier — und der schnitt nach `seasonId`. Damit
   * bekam die Zuordnung nie zu sehen, was sie haette hereinholen sollen:
   *
   *   Filter S2 -> Server liefert nur `seasonId === "season-2"`. Chris' drei Verkaeufe tragen
   *                `season-1` und kommen gar nicht erst an  -> Meldung `wg919y`.
   *   Filter S1 -> Server liefert sie, die Zuordnung im Browser schiebt sie nach S2 hinaus, und
   *                es kommt nichts nach -> Meldung `kn3o08`.
   *
   * Am Abbild `hwz8fk` nachgezaehlt: die 502 Eintraege trennen sich sauber nach Spieltag —
   * 339 Kaeufe auf `matchday-1` (Erst-Draft, Saisonstart) gegen 99 auf `matchday-10`
   * (96 `contract_exit` plus Chris' 3 Verkaeufe). Im S2-Filter standen 64 Kaeufe und
   * 0 Verkaeufe; mit dieser Zuordnung sind es 64 und 3.
   *
   * Die Zuordnung wird ueber die VOLLSTAENDIGE Historie gerechnet, nicht ueber das schon
   * gefilterte Ergebnis: „hoechster Spieltag einer Saison" ist sonst nur so gut wie der
   * Ausschnitt, und genau davor warnt das Modul selbst.
   *
   * `contract_exit` am Saisonende wandert seit 22.12. mit (`transfer-window-zuordnung`): er gehört
   * ins selbe Fenster wie die Saisonende-Verkäufe.
   */
  const letzteSpieltageJeSaison = ermittleLetzteSpieltageJeSaison(gameState.transferHistory);
  // Liga-Split (docs/design/liga-split-plan.md, Abschnitt 5, "Wichtiger Fund"): `schedule.length`
  // ist bei zwei 16er-Ligen die FIXTURE-Zahl (bis zu 160), nicht die Spieltagszahl — die steht
  // unveraendert in `season.matchdayIds`, Legacy wie Split.
  const spieltageProSaison = gameState.season.matchdayIds?.length ?? null;
  const gehoertZurFensterSaison = (entry: { seasonId: string; matchdayId?: string | null; phase?: string | null }) =>
    !input.seasonId ||
    ermittleFensterSaisonId(entry, letzteSpieltageJeSaison, spieltageProSaison) === input.seasonId;

  // Aus der GANZEN Historie, nicht aus der geladenen Seite: sonst fehlt der Kauf und die Spalte bleibt leer.
  const kaufPreis = new Map<string, number>();
  const guvJeVerkauf = new Map<string, number>();
  for (const entry of [...gameState.transferHistory].sort((a, b) => Date.parse(a.happenedAt) - Date.parse(b.happenedAt))) {
    if (entry.transferType === "buy" && entry.toTeamId) kaufPreis.set(`${entry.toTeamId}:${entry.playerId}`, entry.fee);
    if (entry.transferType !== "sell" || !entry.fromTeamId) continue;
    const schluessel = `${entry.fromTeamId}:${entry.playerId}`;
    const bezahlt = kaufPreis.get(schluessel);
    if (bezahlt != null) guvJeVerkauf.set(entry.id, Math.round((entry.fee - bezahlt) * 100) / 100);
    kaufPreis.delete(schluessel);
  }

  const localItems = gameState.transferHistory
    .filter(gehoertZurFensterSaison)
    .filter((entry) => (input.type ? entry.transferType === input.type : true))
    .filter((entry) =>
      input.teamId ? entry.fromTeamId === input.teamId || entry.toTeamId === input.teamId : true,
    )
    .map((entry) => ({
      transferId: entry.id,
      type: entry.transferType,
      playerId: entry.playerId,
      playerName:
        gameState.players.find((player) => player.id === entry.playerId)?.name ?? entry.playerId,
      fromTeamId: entry.fromTeamId,
      // Namen auch dort, wo die Historie nur eine Haelfte oder einen Auslandsklub kennt (`wechsel-wege.ts`).
      vonKlubId: wechselKlubs(gameState, entry).vonId,
      anKlubId: wechselKlubs(gameState, entry).anId,
      guv: guvJeVerkauf.get(entry.id) ?? null,
      fromTeamName: klubName(gameState, wechselKlubs(gameState, entry).vonId),
      toTeamId: entry.toTeamId,
      toTeamName: klubName(gameState, wechselKlubs(gameState, entry).anId),
      fee: entry.fee,
      salary: entry.salary,
      marketValue: entry.marketValue,
      happenedAt: entry.happenedAt,
      saveId: save.saveId,
      seasonId: entry.seasonId,
      seasonLabel: getCanonicalSeasonLabel({
        seasonId: entry.seasonId,
        seasonName: entry.seasonLabel,
      }),
      matchdayId: entry.matchdayId ?? null,
      phase: entry.phase ?? null,
      source: entry.source ?? null,
      remainingContractLength: entry.remainingContractLength ?? null,
    }));

  const localTransferIds = new Set(localItems.map((entry) => entry.transferId));
  const snapshotItems = (gameState.seasonState.seasonSnapshots ?? [])
    .flatMap((snapshot) =>
      (snapshot.transferSnapshots ?? [])
        .filter((entry) => !localTransferIds.has(entry.transferId))
        // Dieselbe Fenster-Zuordnung wie oben — Archiv-Eintraege duerfen nicht nach einer
        // anderen Regel einsortiert werden als die aus der laufenden Historie.
        .filter((entry) => gehoertZurFensterSaison({ seasonId: entry.seasonId, matchdayId: entry.matchdayId, phase: entry.phase }))
        .filter((entry) => (input.type ? entry.type === input.type : true))
        .filter((entry) =>
          input.teamId ? entry.fromTeamId === input.teamId || entry.toTeamId === input.teamId : true,
        )
        .filter((entry) => entry.amount != null && entry.salary != null && entry.marketValue != null)
        .map((entry) => ({
          transferId: entry.transferId,
          type: entry.type,
          playerId: entry.playerId,
          playerName: entry.playerName,
          fromTeamId: entry.fromTeamId,
          fromTeamName: entry.fromTeamName,
          toTeamId: entry.toTeamId,
          toTeamName: entry.toTeamName,
          fee: entry.amount as number,
          salary: entry.salary as number,
          marketValue: entry.marketValue as number,
          happenedAt: snapshot.archivedAt,
          saveId: save.saveId,
          seasonId: entry.seasonId,
          seasonLabel: getCanonicalSeasonLabel({
            seasonId: entry.seasonId,
            seasonName: snapshot.seasonName,
          }),
          matchdayId: entry.matchdayId ?? null,
          phase: entry.phase ?? "season_snapshot",
          source: entry.source ?? "season_snapshot_transfer",
          remainingContractLength: entry.contractLength ?? null,
        })),
    );
  const suche = input.q?.trim().toLowerCase() ?? "";
  const filteredItems = [...localItems, ...snapshotItems].filter((entry) => !suche || entry.playerName.toLowerCase().includes(suche)).sort(
    (left, right) => Date.parse(right.happenedAt) - Date.parse(left.happenedAt),
  );
  const limit = input.limit != null ? Math.max(1, Math.min(input.limit, 5000)) : 100;
  const offset = input.offset != null ? Math.max(0, Math.floor(input.offset)) : 0;
  const items = filteredItems.slice(offset, offset + limit);

  return {
    items,
    total: filteredItems.length,
    offset,
    limit,
    returned: items.length,
    hasMore: offset + items.length < filteredItems.length,
    scope: {
      saveId: save.saveId,
      seasonId: input.allSeasons ? "ALL" : input.seasonId ?? gameState.season.id,
      teamId: input.teamId ?? null,
      type: input.type ?? null,
    },
    saveContext: {
      source: "sqlite",
      requestedSaveId,
      resolvedSaveId: save.saveId,
      requestedSeasonId,
      resolvedSeasonId: input.allSeasons ? null : input.seasonId ?? gameState.season.id,
      saveName: save.name ?? null,
      saveStatus: save.status ?? null,
      scopeWarning: null,
    },
  };
}

// Bug #11: Der Live-Verkaufspfad laeuft ausschliesslich ueber den Local-Service.
// Die echte Lineup-Projektion (buildProjectedReadinessAfterSell) lebt nur im
// Prisma-gestuetzten sell-service, der in Produktion nie aufgerufen wird. Wir
// replizieren die Logik deterministisch gegen den lokalen gameState: erste
// Matchday-Kontext laden, den zu verkaufenden Spieler aus den activePlayers
// entfernen und die Readiness neu berechnen. Gleiche Feld-/Warnform wie im
// sell-service, damit die UI-Readiness-Karte und die Warnung greifen.
function buildLocalProjectedReadinessAfterSell(
  gameState: GameState,
  params: TransfermarktSellParams,
  activePlayerId: string,
): {
  projectedReadinessAfterSell: LegacyMatchdayReadinessStatus | "unknown" | null;
  warnings: string[];
} {
  const matchdayIds = gameState.season.matchdayIds ?? [];
  const matchdayId = matchdayIds[0] ?? gameState.matchdayState.matchdayId ?? null;
  if (!matchdayId) {
    return {
      projectedReadinessAfterSell: null,
      warnings: ["matchday_missing_for_readiness_preview"],
    };
  }

  const loaded = loadLocalLegacyLineupContextFromGameState(gameState, {
    saveId: params.saveId,
    seasonId: gameState.season.id,
    matchdayId,
    teamId: params.teamId,
  });

  if (!loaded.ok) {
    return {
      projectedReadinessAfterSell: "unknown",
      warnings: ["readiness_context_unavailable_for_sell_preview"],
    };
  }

  const projectedContext = {
    ...loaded.context,
    activePlayers: loaded.context.activePlayers.filter((row) => row.id !== activePlayerId),
  };

  return {
    projectedReadinessAfterSell: buildLegacyMatchdayReadiness(projectedContext).readinessStatus,
    warnings: loaded.warnings.map((warning) => `readiness_context:${warning}`),
  };
}

export function previewLocalTransfermarktSell(params: TransfermarktSellParams): TransfermarktSellPreview {
  const runContext = getLocalRunContext(params);
  const save = runContext?.save ?? resolveLocalSave(params.saveId).save;
  const marketContext = buildLocalMarketContext(save);
  const { gameState, playersById } = marketContext;
  const teamContext = marketContext.teamContextsById.get(params.teamId) ?? null;
  const team = teamContext?.team ?? null;
  const activePlayer = gameState.rosters.find((entry) => entry.id === params.activePlayerId) ?? null;
  const player = activePlayer ? playersById.get(activePlayer.playerId) ?? null : null;
  const cashBefore = teamContext?.cash ?? null;
  const salePlayer = activePlayer ? playersById.get(activePlayer.playerId) ?? null : null;
  // Preis-Vertrag: im neuen Marktwert-Modell traegt `marketValue` den Marktwert (Vorschau = Buchung), das Gehalt bleibt am Leistungswert.
  const saleEconomy = preisVertragFuer(gameState, salePlayer, activePlayer);
  const saleFactorBreakdownBase = buildTransfermarktSaleFactorBreakdown(gameState, salePlayer, activePlayer);
  const rosterBefore = teamContext?.rosterCount ?? 0;
  const rosterAfterPreview = Math.max(0, rosterBefore - 1);
  const priced = applySellPricingPolicyToBreakdown({
    gameState,
    teamId: params.teamId,
    player: salePlayer,
    rosterEntry: activePlayer,
    baseBreakdown: saleFactorBreakdownBase,
    rosterAfter: rosterAfterPreview,
  });
  const saleFactorBreakdown = priced.breakdown;
  // SPIELERVERMITTLER (19.12.): der zugesagte Preis gilt statt des normalen Verkaufspreises (nur der Ausfuehrungsweg der Vormerkung setzt ihn).
  const salePriceMarkt =
    params.vermittlerPreis != null && Number.isFinite(params.vermittlerPreis) && params.vermittlerPreis >= 0
      ? params.vermittlerPreis
      : saleFactorBreakdown.salePrice ?? saleEconomy.marketValue;
  const normalizedPurchasePrice = normalizeVisibleRosterMoney(
    activePlayer?.purchasePrice,
    saleEconomy.purchasePrice,
  );
  // ABGABE_AUFLOESUNG (21.12., Stempel `abgabeAufloesung`): eine Abgabe ohne Kaeufer bringt nichts, der Vertrag wird aufgeloest und die Haelfte des Restgehalts kostet Abfindung.
  // Vorschau und Buchung lesen diese eine Stelle (gezeigt = gebucht). Ein Verkauf mit zugesagtem Preis (Klub als Kaeufer) laeuft unveraendert.
  // Stempel `vertragAufloesen`: `params.aufloesen` ist der Knopf "Vertrag aufloesen" (jederzeit, kein Kaeufer, ein zugesagter Preis zaehlt dabei nicht).
  // Teil `verzicht`: beide Wege zahlen denselben Betrag nach seinem Verzicht (ohne die Regel der Standard).
  const mitVerzicht = activePlayer ? aufloesungMitVerzicht(gameState, activePlayer) : null;
  const aufloesung = !activePlayer
    ? null
    : params.aufloesen
      ? mitVerzicht
      : istMarktAbgabe(params) && marktAbgabeFuer(gameState, activePlayer)
        ? mitVerzicht ?? marktAbgabeFuer(gameState, activePlayer)
        : null;
  const aufloesenImmer = vertragAufloesenAktivFuer(gameState);
  const salePrice = aufloesung ? 0 : salePriceMarkt;
  const sellProceeds = aufloesung
    ? {
        grossSalePrice: 0,
        buyoutCost: aufloesung.abfindung,
        netProceeds: roundValue(-aufloesung.abfindung, 2),
        netProfitVsPurchase: normalizedPurchasePrice != null ? roundValue(-aufloesung.abfindung - normalizedPurchasePrice, 2) : null,
      }
    : activePlayer && salePrice != null
      ? resolveTransfermarktSellProceeds({
          rosterEntry: activePlayer,
          grossSalePrice: salePrice,
          purchasePrice: normalizedPurchasePrice,
          gameState,
        })
      : null;
  const buyoutCost = sellProceeds?.buyoutCost ?? null;
  const vermittlerGebuehr = !aufloesung && params.vermittlerGebuehr != null && params.vermittlerGebuehr > 0 ? params.vermittlerGebuehr : 0;
  const erloesOhneGebuehr = sellProceeds?.netProceeds ?? salePrice;
  const netProceeds = vermittlerGebuehr > 0 && erloesOhneGebuehr != null ? roundValue(erloesOhneGebuehr - vermittlerGebuehr, 2) : erloesOhneGebuehr;
  const marketValueReference = saleFactorBreakdown.baseMarketValue ?? saleEconomy.marketValue ?? null;
  const saleFactor = aufloesung ? 0 : saleFactorBreakdown.saleFactor;
  const profit =
    netProceeds != null && normalizedPurchasePrice != null
      ? roundValue(Math.abs(netProceeds - normalizedPurchasePrice) < 0.005 ? 0 : netProceeds - normalizedPurchasePrice, 2)
      : sellProceeds?.netProfitVsPurchase ?? null;
  const salaryReduction = saleEconomy.salary;
  const teamSalaryBefore = teamContext?.salaryTotal ?? 0;
  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (!team) blockingReasons.push("team_not_found");
  if (!activePlayer) blockingReasons.push("active_player_not_found");
  if (activePlayer && activePlayer.teamId !== params.teamId) blockingReasons.push("active_player_not_in_team");
  // VORVERTRAG (22.12.): wer woanders zugesagt hat, geht zum Saisonende abloesefrei und kann nicht mehr verkauft werden.
  if (activePlayer && vorvertragZugesagt(gameState, activePlayer.playerId)) blockingReasons.push("vorvertrag_unterschrieben");
  // TRANSFER_GELD_SOFORT: fuer ihn ist Geld geflossen, er geht nur noch an diesen Kaeufer.
  if (activePlayer && !params.vorabVollzug && spielerSchonBezahlt(gameState, activePlayer.playerId)) blockingReasons.push(SCHON_VERKAUFT_GRUND);
  if (!player) blockingReasons.push("player_not_found");
  if (activePlayer && !params.vorabVollzug && istUnverkaeuflich(gameState, activePlayer.playerId)) blockingReasons.push(UNVERKAEUFLICH_GRUND);
  // WECHSELSPERRE (23.12.): gerade verlaengert. Aufloesen und vorher vereinbarte Wechsel bleiben frei.
  const frisch = activePlayer && !params.vorabVollzug && !params.schonVereinbart && !params.aufloesen && !aufloesung ? frischVerlaengertGrund(gameState, activePlayer.playerId) : null;
  if (frisch) blockingReasons.push(frisch);
  if (params.aufloesen && !aufloesenImmer) blockingReasons.push("aufloesung_nicht_moeglich");
  // Vertrag aufloesen geht jederzeit (Chris 22.12.); gesperrt nur, solange die Saisonwechsel-Buchung selbst laeuft.
  const fensterZu = params.aufloesen
    ? isSeasonTransitionBookingRunning(gameState)
    : !isLocalTransferSellWindowOpen(gameState) && !isSystemTransferSellSource(params.transferSource);
  if (fensterZu) {
    blockingReasons.push(
      isSeasonTransitionBookingRunning(gameState)
        ? "sell_blocked_season_transition_running"
        : istTransferfensterGemeinsam()
          ? "sell_only_in_transfer_window"
          : "sell_only_at_season_end",
    );
  }

  // ABGABE_AUFLOESUNG: die Abfindung zahlt der Verkaeufer aus der Kasse; reicht sie nicht, bleibt der Spieler (kein Verkauf ins Minus).
  // Ab Stempel `vertragAufloesen` sperrt die Kasse nie: was nicht da ist, laeuft in Raten je Spieltag.
  if (!aufloesenImmer && aufloesung && aufloesung.abfindung > 0 && cashBefore != null && cashBefore < aufloesung.abfindung) {
    blockingReasons.push("aufloesung_kasse_reicht_nicht");
  }
  // Zahlweg und Anzeigedaten einer Aufloesung (sofort oder Raten); EINE Stelle fuer den Verkaufsweg und den Knopf "Vertrag aufloesen".
  const mitZahlweg = ({ zahlJahre, ...kosten }: { abfindung: number; jahre?: number[]; anteil?: number; zahlJahre?: number[]; verzicht?: AufloesungVorschau["verzicht"] }) => {
    if (!aufloesenImmer || !kosten.jahre || !activePlayer) return kosten;
    const zahlung = zahlungFuer(gameState, cashBefore ?? 0, zahlJahre ?? kosten.jahre);
    const rate = zahlung.raten ? ersteRateFuer(gameState, params.teamId, zahlung.raten) : null;
    return {
      ...kosten,
      sofort: zahlung.sofort,
      raten: zahlung.raten,
      rateJeSpieltag: rate?.jeSpieltag,
      rateSpieltage: rate?.spieltage,
      ratenSpaeter: rate?.spaeter,
      vertragBisSaison: vertragBisSaison(gameState, activePlayer),
      saisonJetzt: parseSeasonNumber(gameState.season.id),
      kaderMin: pflichtKaderFuer(gameState),
    };
  };
  const aufloesungVorschau: AufloesungVorschau | null = aufloesung ? mitZahlweg(aufloesung) : null;
  // Der Knopf "Vertrag aufloesen" haengt nur an seinem eigenen Stempel, nicht daran, ob der Verkaufsweg daneben Geld braechte.
  const kuendigung = mitVerzicht;

  const canSell = blockingReasons.length === 0;
  const coaching =
    player && team
      ? buildTransfermarktSellCoachingView({
          gameState,
          teamId: params.teamId,
          activePlayerId: params.activePlayerId,
          playerName: player.name,
          profit:
            netProceeds != null && normalizedPurchasePrice != null
              ? roundValue(Math.abs(netProceeds - normalizedPurchasePrice) < 0.005 ? 0 : netProceeds - normalizedPurchasePrice, 2)
              : null,
          pricingPolicy: priced.policy,
        })
      : null;

  if (aufloesung) {
    warnings.push(
      aufloesung.abfindung > 0
        ? `Kein Käufer: der Vertrag wird aufgelöst. Du zahlst ${aufloesung.anteil != null ? `${Math.round(aufloesung.anteil * 100)} % des Restgehalts` : "die Hälfte des Restgehalts"} als Abfindung (${formatTransfermarktCurrency(aufloesung.abfindung)}) und bekommst kein Geld.`
        : "Kein Käufer: der Vertrag wird aufgelöst, ohne Abfindung und ohne Geld.",
    );
  } else if (netProceeds != null && netProceeds <= 0 && activePlayer && activePlayer.contractLength >= 2) {
    warnings.push("Netto-Verkaufserloes deckt den offenen Vertrags-Buyout nicht — Verkauf lohnt sich nicht.");
  }
  if (coaching?.gmSoftBlockStarSell && coaching.keepIntentScore != null && coaching.keepIntentScore >= 55) {
    warnings.push("GM warnt: Core-Verkauf unter Hot-Seat-Bedingungen belastet das Mandat.");
  }
  if (coaching?.boardReaction.requiresStrongAcknowledgment) {
    warnings.push(coaching.boardReaction.description);
  }
  for (const note of priced.policy.notes) {
    warnings.push(note);
  }

  // Bug (deep-hunt): Roster-Mindestbestand-Warnungen wie im Referenz-Sell-Service
  // (transfermarkt-sell-service.ts). Der lokale Pfad hat bisher nur die Readiness-
  // Warnung emittiert, aber nicht gewarnt, wenn ein Verkauf den Kader unter das
  // 7er-Minimum, das Pflicht-Minimum (playerMin) oder den Optimalwert (playerOpt)
  // fallen laesst. Gleiche Warn-Codes/-Form wie die Referenz, damit die UI sie
  // konsistent rendert. rosterAfter wird nur bei tatsaechlichem Verkauf dekrementiert.
  if (activePlayer && teamContext) {
    const rosterAfterForWarnings = Math.max(0, rosterBefore - 1);
    if (rosterAfterForWarnings < 7) {
      warnings.push("team_would_fall_under_7");
    }
    if (teamContext.playerMin != null && rosterAfterForWarnings < teamContext.playerMin) {
      warnings.push("team_would_fall_under_player_min");
    }
    if (teamContext.playerOpt != null && rosterAfterForWarnings < teamContext.playerOpt) {
      warnings.push("team_would_fall_under_player_opt");
    }
  }

  // Bug #11: Echte Readiness-Projektion nach dem Verkauf statt hartcodiertem "unknown".
  const readinessPreview =
    activePlayer && team && activePlayer.teamId === params.teamId && !params.ohneAufstellungsProjektion
      ? buildLocalProjectedReadinessAfterSell(gameState, params, activePlayer.id)
      : { projectedReadinessAfterSell: "unknown" as LegacyMatchdayReadinessStatus | "unknown" | null, warnings: [] as string[] };
  warnings.push(...readinessPreview.warnings);
  if (
    readinessPreview.projectedReadinessAfterSell &&
    readinessPreview.projectedReadinessAfterSell !== "ready" &&
    readinessPreview.projectedReadinessAfterSell !== "unknown"
  ) {
    warnings.push("team_readiness_would_get_worse");
  }

  return {
    canSell,
    blockingReasons,
    warnings,
    player: player
      ? { id: player.id, name: player.name, className: player.className, race: player.race }
      : null,
    team: team
      ? { id: team.teamId, name: team.name, shortCode: team.shortCode }
      : null,
    activePlayer: activePlayer
      ? {
          id: activePlayer.id,
          playerId: activePlayer.playerId,
          status: "active",
          contractLength: activePlayer.contractLength,
          salary: activePlayer.salary,
          purchasePrice: normalizedPurchasePrice,
          currentValue: saleEconomy.marketValue,
          joinedSeasonId: activePlayer.joinedSeasonId,
        }
      : null,
    cashBefore,
    cashAfter: canSell && cashBefore != null && netProceeds != null ? cashBefore + (aufloesungVorschau?.sofort != null ? -aufloesungVorschau.sofort : netProceeds) : cashBefore,
    rosterBefore,
    rosterAfter: canSell ? Math.max(0, rosterBefore - 1) : rosterBefore,
    teamSalaryBefore,
    teamSalaryAfter: canSell && salaryReduction != null ? Math.max(0, teamSalaryBefore - salaryReduction) : teamSalaryBefore,
    marketValueReference,
    saleFactor,
    salePrice,
    buyoutCost,
    netProceeds,
    profit,
    salaryReduction,
    projectedReadinessAfterSell: readinessPreview.projectedReadinessAfterSell,
    aufloesung: aufloesungVorschau,
    vertragAufloesung: kuendigung ? mitZahlweg(kuendigung) : null,
    coaching,
    pricingPolicyMultiplier: priced.policy.combinedMultiplier,
    // Richtpreis der Ablöse (P1a): nur Anzeige, nur beim eigenen Team und nur bei eingeschaltetem Neubau.
    abloese:
      player && activePlayer && activePlayer.teamId === params.teamId
        ? abloeseAnzeige(abloeseFuer(gameState, player, activePlayer), vertragsEndSaison(gameState, activePlayer))
        : null,
  };
}

export function executeLocalTransfermarktSell(params: TransfermarktSellParams): TransfermarktSellExecuteResult {
  const runContext = getLocalRunContext(params);
  const { persistence, save } = runContext ?? resolveLocalSave(params.saveId);
  const preview = previewLocalTransfermarktSell({ ...params, ohneAufstellungsProjektion: true });
  if (!preview.canSell || !preview.activePlayer || !preview.player || !preview.team) {
    return {
      ...preview,
      activePlayerRemoved: false,
      transferCreated: false,
      teamSeasonStateUpdated: false,
      transferId: null,
    };
  }

  // Idempotenz-Guard (siehe Buy-Pfad): derselbe Schlüssel darf den Erlös nicht zweimal gutschreiben.
  const transferHistoryId = params.idempotencyKey
    ? `history-idem-${params.idempotencyKey}`
    : `history-${randomUUID()}`;
  if (params.idempotencyKey) {
    const alreadyApplied = (save.gameState.transferHistory ?? []).some((entry) => entry.id === transferHistoryId);
    if (alreadyApplied) {
      return {
        ...preview,
        activePlayerRemoved: false,
        transferCreated: false,
        teamSeasonStateUpdated: false,
        transferId: transferHistoryId,
        warnings: [...preview.warnings, "transfer_already_applied_for_idempotency_key"],
      };
    }
  }
  const salePrice = preview.salePrice ?? 0;
  // ABLOESE-RATEN (21.12.): bei einem Verkauf mit Raten kommt nur die Anzahlung sofort in die Kasse; die Raten bucht der Ratenplan zur Saisonmitte.
  const sellRatenAbzug = params.abloeseSofort != null ? Math.max(0, salePrice - Math.max(0, params.abloeseSofort)) : 0;
  // Stempel `vertragAufloesen`: aus der Kasse geht nur, was sofort faellig ist; der Rest steht als Ratenplan im Spielstand.
  const aufloesungSofort = preview.aufloesung?.sofort != null ? -preview.aufloesung.sofort : null;
  const netProceeds = aufloesungSofort ?? (preview.netProceeds ?? preview.salePrice ?? 0) - sellRatenAbzug;
  let nextState: GameState = {
    ...save.gameState,
    teams: save.gameState.teams.map((team) =>
      team.teamId === params.teamId
        ? {
            ...team,
            cash: team.cash + netProceeds,
          }
        : team,
    ),
    rosters: save.gameState.rosters.filter((entry) => entry.id !== params.activePlayerId),
    transferHistory: [
      mitAbgangsGrund(save.gameState, {
        id: transferHistoryId,
        playerId: preview.player.id,
        seasonId: save.gameState.season.id,
        matchdayId: save.gameState.matchdayState.matchdayId ?? null,
        phase: LOCAL_TRANSFER_WINDOW_PHASE,
        source: params.transferSource ?? "manual_transfermarkt_sell",
        ...(params.transferGrund ? { grund: params.transferGrund } : {}),
        seasonLabel: getCanonicalSeasonLabel({
          seasonId: save.gameState.season.id,
          seasonName: save.gameState.season.name,
        }),
        transferType: "sell",
        fromTeamId: params.teamId,
        toTeamId: null,
        fee: salePrice,
        buyoutCost: preview.buyoutCost ?? null,
        netCashImpact: netProceeds,
        ...(preview.aufloesung ? { aufloesung: true } : {}),
        ...(params.vermittlerGebuehr != null && params.vermittlerGebuehr > 0 ? { vermittlerGebuehr: params.vermittlerGebuehr } : {}),
        ...(params.abloeseSofort != null ? { abloeseSofort: Math.min(salePrice, Math.max(0, params.abloeseSofort)) } : {}),
        salary: preview.salaryReduction ?? 0,
        marketValue: preview.marketValueReference ?? salePrice,
        remainingContractLength: preview.activePlayer.contractLength,
        happenedAt: new Date().toISOString(),
      }),
      ...save.gameState.transferHistory,
    ],
  };

  // Wer weg ist, hat keinen offenen Verkaufsauftrag mehr: sonst zeigt Finanzen weiter "Vermittler sucht" fuer einen verkauften Spieler.
  if (nextState.seasonState.verkaufVormerkungen?.some((v) => v.activePlayerId === params.activePlayerId)) {
    nextState = {
      ...nextState,
      seasonState: {
        ...nextState.seasonState,
        verkaufVormerkungen: nextState.seasonState.verkaufVormerkungen.filter((v) => v.activePlayerId !== params.activePlayerId),
      },
    };
  }

  if (preview.coaching?.boardReaction) {
    nextState = applySellBoardReactionToGameState({
      gameState: nextState,
      teamId: params.teamId,
      playerId: preview.player.id,
      reaction: preview.coaching.boardReaction,
      saveId: params.saveId,
    });
  }

  if (preview.aufloesung?.raten) {
    nextState = legeAbfindungsPlanAn(nextState, {
      id: `abfindung:${transferHistoryId}`,
      teamId: params.teamId,
      playerId: preview.player.id,
      playerName: preview.player.name,
      seasonId: save.gameState.season.id,
      matchdayId: save.gameState.matchdayState.matchdayId ?? null,
      jahre: preview.aufloesung.raten,
      createdAt: new Date().toISOString(),
    });
  }

  // AUSRUESTUNG (Phase 2, Entscheidung 5): getragene Teile des Verkauften gehen ins Lager des abgebenden Teams, bei vollem Lager werden sie
  // zerlegt. Ohne Ausruestung im Spielstand dieselbe Referenz.
  nextState = raeumeAusruestungAuf(nextState);

  if (runContext) {
    runContext.save = {
      ...runContext.save,
      gameState: nextState,
    };
    trackDerivationPlayerId(runContext, preview.player.id);
    runContext.deferredWrites += 1;
    if (!params.deferPersist) {
      flushLocalTransfermarktRunContext(runContext);
    }
  } else {
    persistTransfermarktGameState(persistence, save.saveId, nextState, [preview.player.id]);
  }

  return {
    ...preview,
    activePlayerRemoved: true,
    transferCreated: true,
    teamSeasonStateUpdated: true,
    transferId: transferHistoryId,
  };
}

export type WunschGehalt = {
  /** Was im ersten Jahr wirklich gebucht wird (Jahresplan, Werbeklausel Standard). */
  erstesJahr: number;
  /** Seine Forderung je Saison (bei vorne oder hinten schwerer Form der Schnitt ueber die Laufzeit). */
  jeSaison: number;
  plan: number[];
  laufzeit: number;
  form: ContractShape;
  /** Handgeld zu genau diesem Vertrag (`null`: keins). */
  handgeld: { betrag: number; hover: string } | null;
};

/**
 * MARKT-GEHALT = FORDERUNG ZUM WUNSCHVERTRAG (22.12.). Der Feed traegt nur das Grundgehalt ohne Kurve, Aufschlaege und Vertragsform. Diese
 * Funktion rechnet je Spieler genau das, was der Verhandlungstisch bei unberuehrtem Regler zeigt und bucht: seine Wunschlaufzeit und -form
 * (dieselbe Wahl wie `VerhandlungsTisch`), ohne eigenes Angebot, ueber dieselbe Rechnung wie der Kaufweg (`kaufVerhandlung`).
 */
export function wunschGehaelterFuer(input: { saveId: string; teamId: string; playerIds: string[]; localRunContext?: unknown }): Record<string, WunschGehalt> {
  const save = getLocalRunContext(input)?.save ?? resolveLocalSave(input.saveId).save;
  const marketContext = buildLocalMarketContext(save);
  const { gameState } = marketContext;
  const teamContext = marketContext.teamContextsById.get(input.teamId) ?? null;
  if (!teamContext) return {};
  const { team, teamIdentity, teamStrategyProfile, rosterPlayers } = teamContext;
  const gehaelter: Record<string, WunschGehalt> = {};
  for (const playerId of input.playerIds) {
    const player = marketContext.playersById.get(playerId);
    const wunsch = player ? buildPlayerContractPreference(player, teamStrategyProfile) : null;
    // DRAFT_GEHALT_SPANNE: solange nur die Spanne gilt, rechnet die Liste auch kein Gehalt zum Wunschvertrag (er nennte die genaue Zahl).
    if (!player || !wunsch || draftGehaltSpanneVon(gameState, input.teamId, player, grundGehaltFuer(gameState, player) ?? 0)) continue;
    const fenster = laufzeitFensterFuer(gameState, player, { profil: teamStrategyProfile, teamId: input.teamId });
    const contractLength = Math.max(1, Math.round(fenster?.wunsch ?? wunsch.idealLength));
    const contractShape = wunsch.shapePreference;
    const params: TransfermarktBuyParams = { saveId: input.saveId, seasonId: gameState.season.id, teamId: input.teamId, playerId, contractLength, contractShape };
    const verhandlung = kaufVerhandlung(params, {
      marketContext,
      gameState,
      team,
      player,
      teamIdentity,
      teamStrategyProfile,
      rosterPlayers,
      contractLength,
      contractShape,
      vertragsPunkte: null,
      ...verhandlungsGedaechtnis(gameState, params, contractLength, contractShape, null),
    });
    const jeSaison = verhandlung.offeredSalary;
    if (jeSaison == null || !verhandlung.yearlySalarySchedule.length) continue;
    const klausel = werbeklauselAktiv(gameState) ? klauselFuerVertrag(gameState, input.teamId, player, null) : null;
    const faktor = klausel != null ? gehaltMitKlausel(jeSaison, klausel, alleTraitsVon(player)) / jeSaison : 1;
    // WECHSEL_GEHALT: steht er bei einem anderen Klub, nennt die Liste nie weniger, als beim Wechsel gebucht wird.
    const mindest = mindestGehaltFuerSpieler(gameState, playerId);
    const beiUns = gameState.rosters.some((r) => r.teamId === input.teamId && r.playerId === playerId);
    const anhebung = !beiUns && jeSaison * faktor < mindest ? mindest / (jeSaison * faktor) : 1;
    const plan = verhandlung.yearlySalarySchedule.map((jahr) => Math.round(jahr.salary * faktor * anhebung * 100) / 100);
    const jeSaisonMitKlausel = Math.round(jeSaison * faktor * anhebung * 100) / 100;
    const h = handgeldFuerKauf(gameState, player, { jahresgehalt: jeSaisonMitKlausel, laufzeit: contractLength, mitAbloese: !istVertragslos(gameState, player.id) });
    gehaelter[playerId] = {
      erstesJahr: plan[0]!,
      jeSaison: jeSaisonMitKlausel,
      plan,
      laufzeit: contractLength,
      form: contractShape,
      handgeld: h && h.betrag > 0 ? { betrag: h.betrag, hover: handgeldHoverText(h, neuerVertragEndSaison(gameState, h.laufzeit)) } : null,
    };
  }
  return gehaelter;
}
