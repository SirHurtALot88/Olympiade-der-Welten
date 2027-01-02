import { ehemaligerVon, mitEhemaligen, nachfolgeVerweise } from "@/lib/alter/ehemalige";
import { ausfallDauerFuer, verpasstBisher } from "@/lib/verletzung/verletzungs-anzeige";
import { istAuslandKlubId, sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { draftGehaltSpanneVon } from "@/lib/draft/draft-gehalt-anzeige";
import { weltSpielerStand } from "@/lib/schatten/schatten-anzeige";
import { verletzungsQuoteWirksam } from "@/lib/resolve/verletzungs-quote";
import { baueSaisonStartAttribute } from "@/lib/training/saison-start-attribute";
import { saisonBildFuerSpieler } from "@/lib/training/zuwachs-quellen-spieler";
import type { ZuwachsQuellen } from "@/lib/training/zuwachs-quellen";
import { jahresplanMitSaisonLabels } from "@/lib/contracts/vertragslaufzeit";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { ContractYearSalary, DisciplineCategory, GameState, Player, PlayerGeneratorAttributeName, RosterEntry, SeasonSnapshotTransferRecord, Team, TeamStrategyProfile } from "@/lib/data/olyDataTypes";
import {
  assessPlayerBoardTrust,
  type PlayerBoardTrustMood,
  type PlayerBoardTrustRenewalPolicy,
} from "@/lib/ai/player-board-trust-service";
import { buildPlayerSeasonAwards, type PlayerSeasonAward } from "@/lib/foundation/player-season-awards";
import { type PlayerDisciplineLaufbahn } from "@/lib/season/player-discipline-laufbahn";
import { buildPlayerSupport, type PlayerSupportSicht } from "@/lib/season/player-support";
import { kartenSichtVon, type KartenSicht } from "@/lib/resolve/schiri-karten";
import { klubName, wechselKlubs } from "@/lib/foundation/wechsel-wege";
import type { PlayerEconomyCompareRow } from "@/lib/foundation/player-economy-compare-service";
import { buildPlayerEconomyCompareReport } from "@/lib/foundation/player-economy-compare-service";
import { resolvePlayerEconomyContract, type PlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { isFiniteNumber, roundValue } from "@/lib/foundation/foundation-number-utils";
import { baueBelastungsVerlauf, type BelastungsPunkt } from "@/lib/foundation/belastungs-verlauf";
import { getFatiguePerformancePenaltyPercent } from "@/lib/fatigue/fatigue-calibration";
import { calculateTeamRecovery, getInjuryRiskBand, getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import {
  buildPlayerRatingContractRows,
  type PlayerRatingContractRow,
} from "@/lib/foundation/player-rating-contract";
import { buildProjectedClassPreview } from "@/lib/foundation/projected-class-preview";
import { buildPlayerAverageMatchdayFatigueBySeason } from "@/lib/foundation/player-season-fatigue-stats";
import {
  getSnapshotPlayerPerformances,
  resolveSnapshotPlayerPerformanceRow,
  snapshotHasPlayerPerformance,
} from "@/lib/foundation/snapshot-player-performance";
import {
  buildPlayerSeasonPerformance,
  buildPlayerSeasonPerformanceMap,
  isCurrentSeasonLivePerformanceSummary,
} from "@/lib/foundation/player-season-performance";
import { getPlayerSeasonZeroMarketValueDelta, getPlayerSeasonZeroMarketValueReference, resolveArchivedSeasonPlayerMarketValue } from "@/lib/foundation/player-display-market-value";
import { saisonMarktwertFuer } from "@/lib/foundation/saison-marktwert";
import { getSeasonDerivations } from "@/lib/foundation/get-season-derivations";
import {
  buildSeasonDisciplinePlayerCountDisplayMap,
  buildSeasonDisciplinePlayerCountMap,
} from "@/lib/season/season-discipline-schedule";
import { getPlayerBaselineEconomyReference } from "@/lib/players/player-baseline-service";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { normalizeTransfermarktToken } from "@/lib/market/transfermarkt-fit";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { buildExpectedSellValueForRosterEntry } from "@/lib/market/transfermarkt-expected-sell-value";
import { abloeseAnzeige, abloeseFuer, abloeseImNebel, type AbloeseAnzeige } from "@/lib/market/abloese-modell";
import { getCanonicalSeasonLabel } from "@/lib/season/season-label";
import {
  clampTransferHistoryToCurrentSeason,
  extractSeasonNumber,
  getCurrentSeasonNumber,
} from "@/lib/foundation/season-history-clamp";
import { buildHistoricalLeagueTierLookup } from "@/lib/season/league-history";
/**
 * LEAN KERN AUSGELAGERT (OOM-Fix `next dev`, dmesg bestaetigt echte >13-GB-RSS-Kills in diesem
 * Container): `buildDisciplineGlobalRankMaps`, `buildDisciplineValuesFromPlayer`,
 * `resolveRosterEntry`/`resolveTeam`, `resolveAttributeVisibility` und ihre Helfer leben jetzt in
 * `player-discipline-rank-core.ts` — derselbe Code, nur ohne die ~20 schweren Teilbaeume
 * (Scouting/Training/Wirtschaft/Erschoepfung/Einrichtungen/Moral), die NUR diese Datei fuer ihr
 * UI-Dashboard braucht. `player-discipline-rank-service.ts` importiert direkt von dort, damit die
 * Route `/api/singleplayer-state/player-discipline-ranks` (und `server-player-visibility.ts`, das
 * `resolveRosterEntry`/`resolveTeam` ebenfalls von hier bezog) nicht mehr den vollen
 * Drawer-Abhaengigkeitsgraphen (385 Module / 16,45 MB) mitziehen muss. Re-Export hier haelt das
 * oeffentliche Interface fuer alle bestehenden Nutzer (Spielerprofil-Panel) unveraendert.
 */
export {
  resolveAttributeVisibility,
  schnappschuesseFuerSpielerhistorie,
  buildDisciplineGlobalRankMaps,
  resolveRosterEntry,
  resolveTeam,
} from "@/lib/foundation/player-discipline-rank-core";
export type {
  AttributeVisibility,
  DisciplineGlobalRankMaps,
  PlayerDisciplineRankOverride,
} from "@/lib/foundation/player-discipline-rank-core";
import {
  resolveAttributeVisibility,
  schnappschuesseFuerSpielerhistorie,
  buildDisciplineGlobalRankMaps,
  buildDisciplineValuesFromPlayer,
  buildSharedRankMap,
  resolveRosterEntry,
  resolveTeam,
  resolveDisciplinePlayerCountLabel,
  findLatestArchivedPlayerPerformance,
  type AttributeVisibility,
  type PlayerDisciplineRankOverride,
} from "@/lib/foundation/player-discipline-rank-core";
import { leseOvrLiga } from "@/lib/season/ovr-liga-festschreiben";
import { buildPlayerAttributeHistoryRows, type PlayerAttributeHistoryRow } from "@/lib/foundation/player-attribute-history";
import {
  aggregatePlayerInjuryHistoryBySeason,
  buildPlayerInjuryHistoryFromEvents,
  buildPlayerInjurySummary,
  resolveInjuryMatchdayDisciplines,
  type PlayerInjuryDiscipline,
  type PlayerInjurySummary,
} from "@/lib/foundation/player-injury-history";
import type { PlayerInjuryHistoryRecord } from "@/lib/data/olyDataTypes";

/**
 * Verletzungs-Zeile der Anzeige: der persistierte Datensatz plus die Disziplinen, in denen
 * der Spieler am Spieltag der Verletzung aufgestellt war. Bewusst NICHT in
 * `PlayerInjuryHistoryRecord` (persistierte Form) ergaenzt — der Einsatz wird beim Lesen aus
 * der Einsatzliste aufgeloest, nicht mitgespeichert.
 */
export type PlayerDrawerInjuryHistoryRow = PlayerInjuryHistoryRecord & {
  disciplines: PlayerInjuryDiscipline[];
};
import { buildPlayerTrainingHistoryRows, type PlayerTrainingHistoryRow } from "@/lib/foundation/player-training-history";
import {
  buildPlayerDisciplineTrainingForecast,
  type PlayerDisciplineTrainingForecast,
} from "@/lib/foundation/player-discipline-training-forecast";
import {
  buildPlayerSeasonTrainingForecast,
  type PlayerSeasonTrainingForecast,
} from "@/lib/foundation/player-matchday-training-history";
import {
  buildPlayerHistoryDisciplineValues,
  resolveSeasonDisciplineAreaTotal,
  type PlayerHistoryDisciplineValues,
} from "@/lib/season/season-discipline-area-groups";
import {
  buildScoutedDisciplineTiers,
  getScoutedTraitView,
  type TransfermarktScoutingDisclosure,
} from "@/lib/market/transfermarkt-scouting";
import type { TransfermarktRatingTier } from "@/lib/market/transfermarkt-sheet-stats";
import { buildPlayerDemands } from "@/lib/morale/player-demands-service";
import { assessPlayerMorale, type PlayerMoraleAssessment } from "@/lib/morale/player-morale-service";
import {
  buildPlayerDevelopmentInsight,
  buildPlayerScoutPotentialFromGameState,
  type PlayerDevelopmentInsight,
  type PlayerScoutPotential,
} from "@/lib/progression/player-potential-service";
import { getEffectiveScoutingLevel, getEffectiveRevealConfidence } from "@/lib/scouting/facility-scout-pipeline-service";
import { buildPlayerStarScoutingSnapshot } from "@/lib/scouting/player-star-scouting-bridge";
import { buildPlayerAxisStarProfile } from "@/lib/scouting/player-axis-star-rating";
// Hinweis: Der Flavor-Text kommt direkt vom Player-Objekt (Feld flavorDe).
// Der frühere Katalog-Fallback (player-flavor-catalog) zog den kompletten
// 6,6-MB-Seed-Datensatz in den Client-Chunk des Drawers — dafür nicht nötig,
// da Kader-/Katalog-Spieler flavorDe bereits mitführen.
import { clampPotentialOverallToCurrent } from "@/lib/scouting/player-potential-ceiling-service";
import {
  buildPlayerPotentialDisplaySnapshot,
  type PlayerAttributeCeilingPreview,
  type PlayerPotentialAxisStatus,
  type PlayerTrainingRouteImpact,
} from "@/lib/foundation/player-potential-display-service";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { scoutPotenzialWert } from "@/lib/scouting/scout-potenzial-wert";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { attributSpanne, spanneMitte } from "@/lib/scouting/scout-spanne";
import { SCOUT_ACHSEN_MIT_SPANNE, scoutSichtFuer, type ScoutSicht } from "@/lib/scouting/scout-sicht";
import {
  buildOrganicSeasonProgression,
  buildProjectedSeasonTrainingAccumulatorOverrides,
  normalizePlayerAttributes,
  type OrganicSeasonProgressionResult,
} from "@/lib/training/organic-season-progression";
import { DEBUG_FORCE_PLAYER_VISIBILITY } from "@/lib/foundation/debug-player-visibility";
import {
  resolvePlayerPotentialRecordFromGameState,
  resolvePlayerPotentialScoreFromGameState,
} from "@/lib/scouting/player-attribute-ceiling-service";
import { buildPlayerProgressionForecast } from "@/lib/training/player-progression-forecast";
import {
  buildPlayerDevelopmentLevelupModel,
  type PlayerDevelopmentLevelupModel,
} from "@/lib/training/training-levelup-service";
import type { PlayerProgressionForecast } from "@/lib/training/training-plan-types";
import { achsenWert } from "@/lib/foundation/achsen-schnitt";
import { vertragsEndSaison } from "@/lib/contracts/vertragsende";

type PlayerDrawerAxisCard = {
  id: "pow" | "spe" | "men" | "soc";
  label: "POW" | "SPE" | "MEN" | "SOC";
  tone: "power" | "speed" | "mental" | "social";
  value: number | null;
  valueRank: number | null;
  seasonPoints: number | null;
  seasonPointsRank: number | null;
  previousSeasonPointsRank: number | null;
  // Achsen-KPI-Karte konsolidiert jetzt auch PPs All-Time (Summe der
  // All-Time-PPs aller Diszis dieser Achse) — ersetzt die separate
  // Detail-Tabelle je Achse (Space-Saving, siehe PlayerDetailDrawer.tsx).
  allTimePoints: number | null;
};

export type PlayerDrawerHistoryRow = {
  seasonId: string | null;
  seasonName: string;
  isActiveSeason: boolean;
  sourceLabel: string;
  teamName: string | null;
  teamCode: string | null;
  /**
   * Liga, in der das Team des Spielers IN DIESER Saison spielte (`"liga1"`, `"liga2"`, kuenftig
   * `"liga<N>"`) — Chris, 02.11.: „in Season 1, in welcher Liga haben sie denn gespielt zu dem
   * Zeitpunkt". `null` ohne Liga-Trennung (Manager Mode / Legacy) oder ohne Team. Optional, damit
   * Fremd-Konstruktoren gueltig bleiben. Quelle: `buildHistoricalLeagueTierLookup`.
   */
  leagueTier?: string | null;
  /** Wechsel in der Saison: Einsaetze und PP je Verein (nur abgeschlossene Saisons, aus dem Schnappschuss). */
  teamTeile?: Array<{ teamName: string; einsaetze: number; pp: number }> | null;
  appearances: number | null;
  averageFatigue: number | null;
  totalPoints: number | null;
  pow: number | null;
  spe: number | null;
  men: number | null;
  soc: number | null;
  disciplineValues: PlayerHistoryDisciplineValues;
  ovr: number | null;
  ovrRank: number | null;
  pps: number | null;
  ppsRank: number | null;
  powRank: number | null;
  speRank: number | null;
  menRank: number | null;
  socRank: number | null;
  mvs: number | null;
  mvsRank: number | null;
  marketValue: number | null;
  marketValueBaselineDelta: number | null;
  transferType: "buy" | "sell" | "contract_exit" | null;
  transferFee: number | null;
  transferMarketValue: number | null;
  transferDeltaToMarketValue: number | null;
  transferMarketValueFactor: number | null;
  projectedSellValue: number | null;
  projectedSellFactor: number | null;
  projectedSellSourceLabel: string | null;
  saleFactorRankInBracket: number | null;
  saleFactorBracketSize: number | null;
  salary: number | null;
  contractLength: number | null;
  averageContribution: number | null;
  averageFinalScore: number | null;
  bestDisciplineLabel: string | null;
  injuriesCount: number | null;
  matchdaysMissed: number | null;
  warnings: string[];
};

export type PlayerDetailDrawerData = {
  /** AUSLANDS-DIREKTKAUF: nur bei Spielern eines Auslandsklubs gesetzt. Unsere Ledger kennen sie nicht; `saison` kommt aus der Auslandswertung. */
  ausland?: { saison: { einsaetze: number; pp: number } | null } | null;
  /** Nur im Startdraft (`mitDraftGehalt`): das Gehalt als Spanne; `salary` ist dann leer. */
  gehaltSpanne?: { von: number; bis: number; exakt: boolean } | null;
  playerId: string;
  /** NACHFOLGER (Teil `nachfolger`): Vorgaenger, Nachfolger und, bei einem Ehemaligen, sein Karriereende. */
  nachfolge?: import("@/lib/alter/ehemalige").NachfolgeVerweise | null;
  activePlayerId: string | null;
  source: "sqlite" | "prisma";
  sourceLabel: string;
  name: string;
  portraitUrl: string | null;
  flavorDe: string | null;
  teamId: string | null;
  teamName: string | null;
  teamCode: string | null;
  teamHumanControlled: boolean | null;
  transferStatus: string;
  className: string | null;
  trainingClass: string | null;
  trainingMode: Player["trainingMode"] | null;
  race: string | null;
  /** `player.gender` (m/f/n) für sein/ihr, er/sie in den Texten. */
  gender?: string | null;
  subclasses: string[];
  traitsPositive: string[];
  traitsNegative: string[];
  scoutingLevel: number | null;
  effectiveScoutingLevel: number | null;
  /** Glatt steigender Reveal-Fortschritt 0..100 (Scouting + Auto-Reveal, max). */
  revealConfidencePct: number;
  axisStarsDisplay: string | null;
  potentialStarsDisplay: string | null;
  potentialGapStars: number | null;
  potentialOverallStars: number | null;
  currentOverallStars: number | null;
  potentialOverallDelta: number | null;
  potentialOverallDeltaSourceLabel: string | null;
  potentialAxisStatus: PlayerPotentialAxisStatus[];
  attributeCeilingPreview: PlayerAttributeCeilingPreview[];
  trainingRouteImpact: PlayerTrainingRouteImpact | null;
  scoutingDisclosure: TransfermarktScoutingDisclosure | null;
  hiddenPositiveTraitCount: number;
  hiddenNegativeTraitCount: number;
  preferredDisciplineIdsVisible: boolean;
  pow: number | null;
  spe: number | null;
  men: number | null;
  soc: number | null;
  ovr: number | null;
  ovrRank: number | null;
  ovrDelta: number | null;
  ovrDeltaSourceLabel: string | null;
  ovrSourceLabel: string;
  pps: number | null;
  ppsRank: number | null;
  ppsDelta: number | null;
  ppsDeltaSourceLabel: string | null;
  ppsRating: number | null;
  ppsSourceLabel: string;
  mvs: number | null;
  mvsRank: number | null;
  mvsDelta: number | null;
  mvsDeltaSourceLabel: string | null;
  mvsSourceLabel: string;
  marketValue: number | null;
  /** Neues Marktwert-Modell (M3): die Spanne, die dieser Betrachter sieht (genau mit von = bis, mit Stempel `marktwertNebel` bei Fremden eine Spanne); sonst `null`. `marketValue` ist dann dieser Wert. */
  marktwertSpanne?: { von: number; bis: number; exakt: boolean } | null;
  /** Marktwert je Spieltag der laufenden Saison (nur wenn der Wert exakt bekannt ist). */
  marktwertVerlauf?: { tage: number[]; werte: number[] } | null;
  marketValueSource: string;
  salary: number | null;
  salarySource: string;
  normalSalary: number | null;
  normalSalarySource: string;
  purchasePrice: number | null;
  purchasePriceSource: string;
  contractLength: number | null;
  contractLengthSource: string;
  contractShape: "balanced" | "front_loaded" | "back_loaded" | null;
  /**
   * Gehalt je verbleibender Vertragssaison (Index 0 = laufende Saison). Der
   * Saisonende-Tick kuerzt die Staffel mit (`advanceRosterContractSchedule`),
   * sie deckt sich also immer mit `contractLength`. Hier mitgeliefert, weil die
   * Profil-Route den Kader-Eintrag nicht zuverlaessig selbst aufloesen kann.
   */
  yearlySalarySchedule: ContractYearSalary[];
  isImportedEconomy: boolean;
  economyStatus: string;
  economyCompare: PlayerEconomyCompareRow | null;
  boardTrust: {
    trustScore: number;
    mood: PlayerBoardTrustMood;
    smiley: string;
    renewalPolicy: PlayerBoardTrustRenewalPolicy;
    salaryCapMultiplier: number | null;
    reasons: string[];
    warnings: string[];
    sourceLabel: string;
  } | null;
  morale: {
    morale: number;
    visibleMood: PlayerMoraleAssessment["visibleMood"];
    smiley: string;
    moodLabel: string;
    contractIntent: PlayerMoraleAssessment["contractIntent"];
    salaryModifier: number;
    contractLengthLimit: number | null;
    renewalRisk: number;
    reasons: Array<{
      reasonId: string;
      label: string;
      valueDelta: number;
      source: string;
    }>;
    suggestedActions: string[];
    warnings: string[];
    source: PlayerMoraleAssessment["source"];
  } | null;
  demands: Array<{
    demandId: string;
    label: string;
    detail: string;
    type: string;
    targetDisciplineName?: string | null;
    /** Zielwert der Forderung (z. B. Trainingsmodus „leicht“), nur Anzeige. */
    targetValue?: number | string | null;
    status: "open" | "fulfilled" | "at_risk" | "failed";
    priority: "low" | "medium" | "high";
    moraleReward: number;
    moralePenalty: number;
  }>;
  fatigue: number | null;
  /** Belastung vor jedem Einsatz der laufenden Saison (aus den gespeicherten Verletzungswürfen). */
  fatigueVerlauf: BelastungsPunkt[];
  availability: {
    injuryStatus: "healthy" | "injured" | "recovering";
    injuryUntilMatchday: string | null;
    injuryRiskPercent: number;
    injuryRiskBand: string;
    injuryRiskLabel: string;
    performancePenaltyPercent: number;
    isUnavailable: boolean;
    blocker: "player_injured_unavailable" | null;
    /** Karten-Sperre (16.12., lib/resolve/schiri-karten.ts): gesetzt, wenn der Spieler wegen Rot oder fuenf Gelber gesperrt ist (nicht verletzt). */
    gesperrt?: { grund: "rot" | "gelb5" | "bestechung" | "neuzugang" | "leiden" | "torwache" } | null;
    lastRoll: {
      fatigueBefore: number;
      riskPercent: number;
      roll: number;
      result: "healthy" | "injured";
      source: string;
    } | null;
    normalRecovery: number | null;
    injuryRecovery: number | null;
    injuryHistory: PlayerInjuryHistoryRecord[];
  };
  injurySummary: PlayerInjurySummary;
  injuryHistoryRows: PlayerDrawerInjuryHistoryRow[];
  form: number | null;
  potential: number | null;
  scoutPotential: PlayerScoutPotential | null;
  developmentInsight: PlayerDevelopmentInsight | null;
  organicProgression: Player["lastOrganicProgression"] | null;
  seasonOrganicForecast: OrganicSeasonProgressionResult | null;
  classHistory: NonNullable<Player["classHistory"]>;
  attributeVisibility: AttributeVisibility;
  attributeStats: Array<{
    key: string;
    label: string;
    revealed: boolean;
    revealLevel: number;
    value: number | null;
    ratingLabel: string | null;
    rangeLabel: string | null;
    /** Scouting-Spanne: Mitte für die Farbe (die Noten F bis S+ gibt es bei Fremden nicht mehr). */
    spannenMitte?: number | null;
  }>;
  baselineAttributeDeltas: Array<{
    key: string;
    label: string;
    baselineValue: number | null;
    currentValue: number | null;
    delta: number | null;
    source: string | null;
  }>;
  /** Scouting-Spannen (Stempel `scoutSpannen`) eines fremden Spielers; `null` beim eigenen und in Spielen ohne die Regel. */
  scoutSpannen?: PlayerDrawerScoutSpannen | null;
  /** Saisonstart je Attribut (Stand vor dem ersten gebuchten Spieltag der Saison), `null` solange keiner gebucht ist. */
  saisonStartAttribute?: Partial<Record<PlayerGeneratorAttributeName, number>> | null;
  axisCards: PlayerDrawerAxisCard[];
  disciplineValues: Array<{
    id: string;
    label: string;
    category: DisciplineCategory;
    value: number | null;
    seasonPoints: number | null;
    seasonPointsRank: number | null;
    seasonAppearances: number | null;
    allTimePoints: number | null;
    allTimePointsRank: number | null;
    allTimeAppearances: number | null;
    currentSeasonMutatorPps: number | null;
    slotLabels: string[];
    lastSeasonPoints: number | null;
    lastSeasonAppearances: number | null;
    lastSeasonId: string | null;
    upgradeDelta: number | null;
    lastSeasonDisciplineValues: number | null;
    currentDisciplineValues: number | null;
    disciplineDelta: number | null;
    rank: number | null;
    playerCount: number | null;
    /**
     * Anzeige-Text zu `playerCount` (W4): bei einem Saison-Vorkommen identisch zur Zahl, bei zwei
     * unterschiedlichen Vorkommen (Battle Mode, repeat=2) „4 · 6" (Hinrunde · Rückrunde) —
     * s. `buildSeasonDisciplinePlayerCountDisplayMap`.
     */
    playerCountLabel: string | null;
    scoutedTier?: TransfermarktRatingTier | null;
    /**
     * DISZIPLIN-LAUFBAHN (Q2, docs/design/disziplin-laufbahn-q2-15-10.md): `null` heißt „keine
     * Laufbahn-Daten für diese Disziplin" (kein einziger gebuchter Einsatz) — nie mit einem
     * leeren `{}` verwechseln, das wäre „Einsätze, aber (noch) keine Zähler". Nur im nicht
     * gescouteten Pfad gesetzt (`buildDisciplineValuesFromPlayer`); der gescoutete Pfad
     * (`buildScoutedDisciplineValuesFromPlayer`, Fog of War) liefert sie nie.
     */
    laufbahn?: PlayerDisciplineLaufbahn | null;
  }>;
  progressionForecast: PlayerProgressionForecast | null;
  projectedClassPreview: {
    currentClassName: string | null;
    projectedTop3: Array<{ className: string; score: number }>;
    projectedPrimaryClass: string;
    reclassRecommended: boolean;
  } | null;
  developmentLevelup: PlayerDevelopmentLevelupModel | null;
  progressionEvents: Array<{
    eventId: string;
    seasonId: string;
    timestamp: string;
    source: "manual_season_end_xp_spend" | "organic_season_progression";
    upgrades: Array<{
      attribute: string;
      fromValue: number;
      toValue: number;
      cost: number;
    }>;
  }>;
  trainingHistoryRows: PlayerTrainingHistoryRow[];
  attributeHistoryRows: PlayerAttributeHistoryRow[];
  /** Kumulierte Trainings-Prognose der laufenden Saison (null wenn keine Spieltage gespielt). */
  seasonTrainingForecast: PlayerSeasonTrainingForecast | null;
  /** Woher die Attributpunkte bis Saisonende kommen (Einsaetze, Training, Einrichtung, Anlage, Alter ...); nur eigene Spieler, sonst `null`. */
  zuwachsQuellen?: ZuwachsQuellen | null;
  /** Dasselbe für die schon gebuchten Spieltage der Saison (gebucht plus Prognose auf derselben Basis, 21.12.). */
  zuwachsQuellenGebucht?: ZuwachsQuellen | null;
  /** Attributwerte am Saisonende laut Prognose (nur eigene Spieler), für den Prognose-Teil der Balken im Profil. */
  attributeEnde?: Partial<Record<PlayerGeneratorAttributeName, number>> | null;
  /** Uebersetzung des Attribut-Forecasts in Diszi-Werte (siehe player-discipline-training-forecast). */
  disciplineTrainingForecast: PlayerDisciplineTrainingForecast | null;
  progressionEconomyPreview: {
    marketValuePreview: number | null;
    currentContractSalary: number | null;
    renewalSalaryPreview: number | null;
    salaryExpectation: number | null;
    ovrPreview: number | null;
    mvsUnchanged: number | null;
    warningLevel: "none" | "gt_25_pct" | "gt_50_pct" | "gt_90_pct" | null;
    marketValueWarnings: string[];
    salaryWarnings: string[];
    updatedAt: string | null;
  } | null;
  seasonPerformance: {
    seasonId: string | null;
    seasonName: string | null;
    sourceLabel: string;
    appearances: number;
    totalPoints: number | null;
    pointsByArea: {
      pow: number | null;
      spe: number | null;
      men: number | null;
      soc: number | null;
    };
    averageContribution: number | null;
    averageFinalScore: number | null;
    top10Count: number;
    mvpCount: number;
    bestDisciplineLabel: string | null;
    bestDisciplineScore: number | null;
    weakestDisciplineLabel: string | null;
    weakestDisciplineScore: number | null;
    latestDisciplineLabel: string | null;
    latestFinalScore: number | null;
    latestContribution: number | null;
    latestRankInDiscipline: number | null;
    latestMatchdayId: string | null;
    topDisciplineRows: Array<{
      disciplineId: string;
      disciplineName: string;
      totalContribution: number | null;
      averageContribution: number | null;
      averageFinalScore: number | null;
    }>;
    matchdayBreakdown: Array<{
      matchdayId: string;
      appearances: number;
      totalContribution: number | null;
      averageFinalScore: number | null;
      bestDisciplineLabel: string | null;
      bestContribution: number | null;
    }>;
    disciplineBreakdown: Array<{
      disciplineId: string;
      disciplineName: string;
      appearances: number;
      totalContribution: number | null;
      averageContribution: number | null;
      averageFinalScore: number | null;
    }>;
    warnings: string[];
  } | null;
  transferContext: {
    promisedRole: RosterEntry["promisedRole"] | null;
    joinedSeasonId: string | null;
    purchasePrice: number | null;
    currentValue: number | null;
    expectedSellValue: number | null;
    /** Richtpreis der Ablöse (Scheibe P1a, nur Anzeige, nur eigener Spieler, nur bei eingeschaltetem Neubau); sonst `null`. */
    abloese: AbloeseAnzeige | null;
    lastTransfer: {
      transferType: "buy" | "sell" | "contract_exit";
      seasonLabel: string;
      matchdayId: string | null;
      phase: string | null;
      fee: number | null;
      salary: number | null;
      happenedAt: string;
      fromTeamId: string | null;
      toTeamId: string | null;
    } | null;
  };
  transferHistory: Array<{
    id: string;
    playerId: string;
    transferType: "buy" | "sell" | "contract_exit";
    seasonLabel: string;
    matchdayId: string | null;
    phase: string | null;
    happenedAt: string;
    fromTeamId: string | null;
    toTeamId: string | null;
    fromTeamName: string | null;
    toTeamName: string | null;
    fee: number | null;
    salary: number | null;
    marketValue: number | null;
    remainingContractLength: number | null;
  }>;
  seasonHistory: Array<{
    seasonId: string;
    seasonName: string;
    teamName: string | null;
    teamCode: string | null;
    /** Siehe `PlayerDrawerHistoryRow.leagueTier`. */
    leagueTier?: string | null;
    /** Siehe `PlayerDrawerHistoryRow.teamTeile`. */
    teamTeile?: PlayerDrawerHistoryRow["teamTeile"];
    appearances: number | null;
    totalPoints: number | null;
    averageContribution: number | null;
    averageFinalScore: number | null;
    pow: number | null;
    spe: number | null;
    men: number | null;
    soc: number | null;
    disciplineValues: PlayerHistoryDisciplineValues;
    ovr: number | null;
    ovrRank: number | null;
    pps: number | null;
    ppsRank: number | null;
    powRank: number | null;
    speRank: number | null;
    menRank: number | null;
    socRank: number | null;
    mvs: number | null;
    mvsRank: number | null;
    marketValue: number | null;
    marketValueBaselineDelta: number | null;
    transferType: "buy" | "sell" | "contract_exit" | null;
    transferFee: number | null;
    transferMarketValue: number | null;
    transferDeltaToMarketValue: number | null;
    transferMarketValueFactor: number | null;
    projectedSellValue: number | null;
    projectedSellFactor: number | null;
    projectedSellSourceLabel: string | null;
    saleFactorRankInBracket: number | null;
    saleFactorBracketSize: number | null;
    salary: number | null;
    contractLength: number | null;
    top10Count: number;
    mvpCount: number;
    bestDisciplineLabel: string | null;
    bestDisciplineScore: number | null;
    warnings: string[];
  }>;
  historyRows: PlayerDrawerHistoryRow[];
  /**
   * Saison-Auszeichnungen dieses Spielers — Ticket #41. Leer, solange keine Saison abgeschlossen
   * ist oder der Spielstand das Feld noch nicht traegt (Bestandsstaende).
   */
  seasonAwards: PlayerSeasonAward[];
  /**
   * OVR AUF DER SKALA UNSERER LIGA je abgeschlossener Saison (20.12., am Saisonende festgeschrieben, ungekappt: über 100 und unter 0 möglich).
   * Nur Saisons mit gespeichertem Wert; ältere Saisons fehlen (nichts wird erfunden).
   */
  ovrLigaVerlauf?: Array<{ seasonId: string; wert: number }>;
  /** SUPPORT (Teamhilfe, 13.12.): Hilfen dieser Saison und der Karriere (Climbing); `null`, wenn nie geholfen oder Hilfe bekommen. */
  support?: PlayerSupportSicht | null;
  /** KARTEN (16.12., lib/resolve/schiri-karten.ts): Gelb, Zeitstrafe, Rot und Sperren der Schiedsrichter, Saison und Karriere; `null`, solange der Spieler nie eine Karte hatte. */
  karten?: KartenSicht | null;
  ratingWarnings: string[];
};

function calculateMoneyDelta(value: number | null | undefined, reference: number | null | undefined, digits = 2) {
  if (!isFiniteNumber(value) || !isFiniteNumber(reference)) {
    return null;
  }
  return roundValue(value - reference, digits);
}

function calculateMoneyFactor(value: number | null | undefined, reference: number | null | undefined) {
  if (!isFiniteNumber(value) || !isFiniteNumber(reference) || reference <= 0) {
    return null;
  }
  return roundValue(value / reference, 3);
}

function resolveSeasonHistoryMarketValueBaseline(input: {
  seasonTransfer?: Pick<SeasonSnapshotTransferRecord, "type" | "amount"> | null;
  snapshotPurchasePrice?: number | null;
  signingReference?: number | null;
  previousSeasonEndMarketValue?: number | null;
}) {
  if (input.seasonTransfer?.type === "buy" && isFiniteNumber(input.seasonTransfer.amount)) {
    return input.seasonTransfer.amount;
  }
  if (isFiniteNumber(input.previousSeasonEndMarketValue)) {
    return input.previousSeasonEndMarketValue;
  }
  if (isFiniteNumber(input.snapshotPurchasePrice) && input.snapshotPurchasePrice > 0) {
    return input.snapshotPurchasePrice;
  }
  return input.signingReference ?? null;
}

function deriveAttributeRatingLabel(value: number | null | undefined): TransfermarktRatingTier | null {
  if (value == null || !Number.isFinite(value)) return null;
  if (value >= 90) return "S+";
  if (value >= 80) return "S";
  if (value >= 70) return "A";
  if (value >= 60) return "B";
  if (value >= 50) return "C";
  if (value >= 40) return "D";
  if (value >= 25) return "E";
  return "F";
}

function maskAttributeStatsForVisibility(
  rows: ReturnType<typeof buildRawAttributeStats>,
  visibility: AttributeVisibility,
) {
  return rows.map((row) => ({
    ...row,
    revealed: true,
    revealLevel: 1,
    value: visibility === "exact" ? row.value : null,
    ratingLabel: row.ratingLabel ?? deriveAttributeRatingLabel(row.value),
    rangeLabel: null,
  }));
}

function maskForeignAttributeStats(rows: ReturnType<typeof buildRawAttributeStats>) {
  return rows.map((row) => ({
    ...row,
    revealed: false,
    revealLevel: 99,
    value: null,
    ratingLabel: null,
    rangeLabel: null,
  }));
}

function buildRawAttributeStats(
  player: Pick<Player, "attributeSheetStats" | "attributeSheetRatings"> | null,
) {
  const stats = player?.attributeSheetStats;
  const ratings = player?.attributeSheetRatings;
  return [
    { key: "power", label: "Power", value: stats?.power ?? null, ratingLabel: ratings?.powerRating ?? null },
    { key: "health", label: "Health", value: stats?.health ?? null, ratingLabel: ratings?.healthRating ?? null },
    { key: "stamina", label: "Stamina", value: stats?.stamina ?? null, ratingLabel: ratings?.staminaRating ?? null },
    { key: "intelligence", label: "Intelligence", value: stats?.intelligence ?? null, ratingLabel: ratings?.intelligenceRating ?? null },
    { key: "awareness", label: "Awareness", value: stats?.awareness ?? null, ratingLabel: ratings?.awarenessRating ?? null },
    { key: "determination", label: "Determination", value: stats?.determination ?? null, ratingLabel: ratings?.determinationRating ?? null },
    { key: "speed", label: "Speed", value: stats?.speed ?? null, ratingLabel: ratings?.speedRating ?? null },
    { key: "dexterity", label: "Dexterity", value: stats?.dexterity ?? null, ratingLabel: ratings?.dexterityRating ?? null },
    { key: "charisma", label: "Charisma", value: stats?.charisma ?? null, ratingLabel: ratings?.charismaRating ?? null },
    { key: "will", label: "Will", value: stats?.will ?? null, ratingLabel: ratings?.willRating ?? null },
    { key: "spirit", label: "Spirit", value: stats?.spirit ?? null, ratingLabel: ratings?.spiritRating ?? null },
    { key: "torment", label: "Torment", value: stats?.torment ?? null, ratingLabel: ratings?.tormentRating ?? null },
  ];
}

export type PlayerDrawerScoutSpannen = ScoutSicht;

/**
 * Die Spannen des Profils. Die wahren Werte für Stärke und Potenzial stehen in der Skala, in der das Profil sie zeigt (Stärke der Welt,
 * Potenzial aus denselben gestauchten Decken wie beim eigenen Spieler).
 */
function baueDrawerScoutSpannen(gameState: GameState, teamId: string, player: Player): PlayerDrawerScoutSpannen {
  const skala = staerkeSkalaFuer(gameState);
  return scoutSichtFuer(gameState, teamId, player, { staerke: skala?.jeSpieler.get(player.id) ?? null, potenzial: scoutPotenzialWert(gameState, player) });
}

/** Wert = Mitte der Spanne (nur zum Sortieren und Färben, gezeigt wird die Spanne); alles, was den wahren Wert verriete, fällt weg. */
function maskiereDisziplinenFuerSpannen(
  zeilen: PlayerDetailDrawerData["disciplineValues"],
  spannen: PlayerDrawerScoutSpannen,
): PlayerDetailDrawerData["disciplineValues"] {
  return zeilen.map((zeile) => {
    const spanne = spannen.disziplinen[zeile.id];
    return {
      ...zeile,
      value: spanne ? Math.round((spanne.von + spanne.bis) / 2) : null,
      rank: null,
      currentDisciplineValues: null,
      lastSeasonDisciplineValues: null,
      disciplineDelta: null,
      upgradeDelta: null,
    };
  });
}

function buildSpannenAttributeStats(gameState: GameState, player: Player, spannen: PlayerDrawerScoutSpannen, teamId: string) {
  return buildRawAttributeStats(player).map((row) => {
    const attribut = row.key as PlayerGeneratorAttributeName;
    const spanne =
      row.value != null ? attributSpanne({ playerId: player.id, saat: mitSpannenSaat(gameState, teamId), attribut, wert: row.value, stand: spannen.wissen[attribut] ?? "unbekannt" }) : null;
    return {
      ...row,
      revealed: spanne != null,
      revealLevel: spanne ? 1 : 99,
      value: spanne?.exakt ? row.value : null,
      ratingLabel: null,
      rangeLabel: spanne && !spanne.exakt ? `${spanne.von}–${spanne.bis}` : null,
      spannenMitte: spanne && !spanne.exakt ? spanneMitte(spanne) : null,
    };
  });
}

function buildAttributeStats(
  player: Pick<Player, "attributeSheetStats" | "attributeSheetRatings"> | null,
  visibility: AttributeVisibility = "exact",
  scoutingLevel?: number | null,
  scoutingSeed?: { saveId: string; playerId: string } | null,
) {
  if (visibility === "scouted") {
    return maskForeignAttributeStats(buildRawAttributeStats(player));
  }
  return maskAttributeStatsForVisibility(buildRawAttributeStats(player), visibility);
}

function applyOrganicAttributeFallback(
  rows: ReturnType<typeof buildAttributeStats>,
  attributesBefore: OrganicSeasonProgressionResult["attributesBefore"] | null | undefined,
) {
  if (!attributesBefore) {
    return rows;
  }
  return rows.map((row) => {
    if (row.value != null || row.revealed === false) {
      return row;
    }
    const key = row.key as keyof typeof attributesBefore;
    const fallbackValue = attributesBefore[key];
    if (typeof fallbackValue !== "number" || !Number.isFinite(fallbackValue)) {
      return row;
    }
    return {
      ...row,
      value: fallbackValue,
      ratingLabel: row.ratingLabel ?? deriveAttributeRatingLabel(fallbackValue),
    };
  });
}

function maskAxisCardsForVisibility(
  cards: PlayerDrawerAxisCard[],
  visibility: AttributeVisibility,
  options?: { preserveCoreStats?: boolean },
): PlayerDrawerAxisCard[] {
  if (visibility === "exact") {
    return cards;
  }
  if (options?.preserveCoreStats) {
    return cards.map((card) => ({
      ...card,
      seasonPoints: null,
      seasonPointsRank: null,
      previousSeasonPointsRank: null,
      allTimePoints: null,
    }));
  }
  return cards.map((card) => ({
    ...card,
    value: null,
    valueRank: null,
    seasonPoints: null,
    seasonPointsRank: null,
    previousSeasonPointsRank: null,
    allTimePoints: null,
  }));
}

// T-023 (Fog-of-War-Leak): resolvePlayerEconomyContract() (lib/foundation/player-economy-contract.ts)
// reicht salary/marketValue/purchasePrice unconditional durch. Da diese Funktion geteilt ist
// (>60 Call-Sites), wird sie NICHT angefasst — stattdessen wird ihr Ergebnis hier, direkt im
// Drawer-Layer, nachträglich anhand derselben resolveAttributeVisibility()-Auflösung maskiert.
// annualSalary wird mitmaskiert, weil `salary ?? annualSalary` sonst als Fallback den exakten
// Wert durchreichen würde (siehe Verwendung weiter unten).
function maskEconomyForVisibility(
  economy: PlayerEconomyContract,
  visibility: AttributeVisibility,
): PlayerEconomyContract {
  if (visibility === "exact") {
    return economy;
  }
  // Marktwert: Standard exakt für alle (Chris 18.11.); mit neuem Marktwertmodell liefert der Server den genauen Wert (`marktwertAnzeige`, Chris 21.12.), mit Stempel `marktwertNebel` bei Fremden eine Spanne; Gehalt und Kaufpreis bleiben verdeckt.
  return {
    ...economy,
    salary: null,
    annualSalary: null,
    salarySource: "missing_source",
    purchasePrice: null,
    purchasePriceSource: "missing_source",
  };
}

// Progressive-Reveal-Schwelle für den EXAKTEN Potential-Score (PO) eigener
// Spieler: Erst ab scouting_office-Level 5 wird der exakte, interne
// Hidden-PO-Score freigegeben; darunter greift eine gestufte Bandbreite.
const OWNED_EXACT_POTENTIAL_SCOUTING_LEVEL = 5;

// Normalisiert ein (Facility-)Scouting-Level auf den gültigen 0..5-Bereich.
function normalizeScoutingLevelValue(level: number | null | undefined) {
  if (typeof level !== "number" || !Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(5, Math.round(level)));
}

// Entscheidet, ob der exakte Hidden-PO eines EIGENEN Spielers angezeigt werden
// darf. Bewusst am reinen scouting_office-FACILITY-Level festgemacht (NICHT am
// effectiveScoutingLevel): getEffectiveScoutingLevel() addiert für Kaderspieler
// pauschal +4 (Roster-Certainty 100 → floor(100/25) = 4), wodurch PO sonst schon
// ab Facility-Level 1 exakt wäre. Der Progressive-Reveal soll aber allein durch
// den Scouting-Office-Ausbau verdient werden (User: "nicht jeder hat potential 99
// und das weiss man auch schon ohne lvl 5 scouting"): L0 = grobes Band … L5 = exakt.
function ownedPotentialRevealsExact(facilityScoutingLevel: number | null | undefined) {
  if (DEBUG_FORCE_PLAYER_VISIBILITY) return true;
  return normalizeScoutingLevelValue(facilityScoutingLevel) >= OWNED_EXACT_POTENTIAL_SCOUTING_LEVEL;
}

// T-024 (Fog-of-War-Leak) + Progressive-PO-Reveal: der exakte, interne Hidden-Score.
//  - Fremdspieler (visibility "scouted") bekommen ihn NIE roh, sondern über die
//    effectiveScoutingLevel-Bandbreite (buildPlayerScoutPotentialFromGameState) —
//    unverändertes Bestandsverhalten.
//  - EIGENE Spieler ("exact") bekommen den exakten Score erst ab scouting_office L5;
//    darunter greift DIESELBE getScoutingUncertainty()-Bandbreite (reuse), nur aus
//    dem reinen Facility-Level abgeleitet (L0 ±16 grob, L1 ±10, L2 ±8, L3 ±6, L4 ±4).
//    Das Band verengt sich damit monoton mit dem Scouting-Ausbau.
// Quelle ist der Potenzial-Record (hiddenPotentialScore), NICHT das Import-Altfeld
// player.potential: das wich am Live-Spielstand bei allen Spielern vom Modell ab
// (Lyraeth Vael 65,74 vs. 77) — der Spieler sah damit bei Scouting L5 eine andere
// Zahl, als das Training tatsächlich verrechnete.
function maskPotentialForVisibility(
  input: {
    gameState: GameState;
    player: Player;
    visibility: AttributeVisibility;
    scoutingLevel: number | null | undefined;
    scoutPotential: PlayerScoutPotential | null;
    ownedFacilityScoutingLevel?: number | null;
  },
): { potential: number | null; scoutPotential: PlayerScoutPotential | null } {
  const { gameState, player, visibility, scoutingLevel, scoutPotential, ownedFacilityScoutingLevel } = input;
  if (visibility === "exact") {
    // Chris 21.12.: auch der eigene Kader behält die Restspanne (±3 bei Scouting-Büro 5); exakt nur in der Debug-Sicht.
    if (DEBUG_FORCE_PLAYER_VISIBILITY) {
      return {
        potential: resolvePlayerPotentialScoreFromGameState({ gameState, playerId: player.id }),
        scoutPotential,
      };
    }
    return {
      potential: null,
      scoutPotential: buildPlayerScoutPotentialFromGameState({
        gameState,
        player,
        scoutingLevel: normalizeScoutingLevelValue(ownedFacilityScoutingLevel),
      }),
    };
  }
  return {
    potential: null,
    scoutPotential: buildPlayerScoutPotentialFromGameState({ gameState, player, scoutingLevel }),
  };
}

function getGameStateScoutingSeed(gameState: GameState) {
  return [
    gameState.scenarioMeta?.sourceSaveId,
    gameState.scenarioMeta?.createdAt,
    gameState.mappingReport?.generatedAt,
    gameState.season.id,
  ].find((value) => typeof value === "string" && value.trim().length > 0) ?? "player-drawer-scouting";
}

/**
 * Anzeige-Label zur Kadergroesse einer Disziplin (W4,
 * docs/design/battle-mode-20-spieltage-recherche-06-09.md Abschnitt 1.8/5): zuerst das Label aus
 * `buildSeasonDisciplinePlayerCountDisplayMap` (bei zwei unterschiedlichen Saison-Vorkommen
 * "4 · 6"), sonst der reine Zahlenwert als Text, sonst nichts.
 */
function buildScoutedDisciplineValuesFromPlayer(input: {
  gameState: GameState;
  player: Player;
  scoutingLevel: number | null;
  topN?: number;
}): PlayerDetailDrawerData["disciplineValues"] {
  const disciplineById = new Map(input.gameState.disciplines.map((discipline) => [discipline.id, discipline] as const));
  const seasonPlayerCountByDisciplineId = buildSeasonDisciplinePlayerCountMap(input.gameState);
  const seasonPlayerCountDisplayById = buildSeasonDisciplinePlayerCountDisplayMap(input.gameState);
  return buildScoutedDisciplineTiers({
    saveId: getGameStateScoutingSeed(input.gameState),
    playerId: input.player.id,
    scoutingLevel: input.scoutingLevel,
    topN: input.topN ?? 5,
    disciplines: Object.entries(input.player.disciplineRatings ?? {})
      .filter(([, score]) => typeof score === "number" && Number.isFinite(score))
      .map(([disciplineId, score]) => {
        const discipline = disciplineById.get(disciplineId) ?? null;
        return {
          disciplineId,
          disciplineName: discipline?.name ?? disciplineId,
          score,
        };
      }),
  }).map((entry, index) => {
    const discipline = disciplineById.get(entry.disciplineId) ?? null;
    return {
      id: entry.disciplineId,
      label: discipline?.name ?? entry.disciplineName,
      category: discipline?.category ?? "power",
      value: entry.displayedScore,
      seasonPoints: null,
      seasonPointsRank: null,
      seasonAppearances: null,
      allTimePoints: null,
      allTimePointsRank: null,
      allTimeAppearances: null,
      currentSeasonMutatorPps: null,
      slotLabels: [],
      lastSeasonPoints: null,
      lastSeasonAppearances: null,
      lastSeasonId: null,
      upgradeDelta: null,
      lastSeasonDisciplineValues: null,
      currentDisciplineValues: null,
      disciplineDelta: null,
      rank: index + 1,
      playerCount: seasonPlayerCountByDisciplineId.get(entry.disciplineId) ?? discipline?.playerCount ?? null,
      playerCountLabel: resolveDisciplinePlayerCountLabel(
        seasonPlayerCountDisplayById.get(entry.disciplineId),
        discipline?.playerCount ?? null,
      ),
      scoutedTier: entry.scoreTier,
    };
  });
}

export { baueSaisonStartAttribute } from "@/lib/training/saison-start-attribute";
function buildBaselineAttributeDeltas(
  player: Pick<Player, "id" | "attributeSheetStats"> | null,
  gameState: GameState,
  progressionEvents: PlayerDetailDrawerData["progressionEvents"],
): PlayerDetailDrawerData["baselineAttributeDeltas"] {
  if (!player) return [];
  const baseline = gameState.playerBaselines?.find((entry) => entry.playerId === player.id) ?? null;
  /**
   * `baseline.attributes` MUSS mitgeprueft werden, nicht nur die Zeile selbst.
   *
   * Der kompakte Foundation-Payload traegt die Basislinien seit dem Audit vom 11.08. SCHLANK:
   * Wirtschaftsbezug ja (die Marktwert-Anzeige rechnet darauf), Attribute nein (die holt der
   * Drawer ohnehin ueber `hydrate-player-attribute-sheet` nach). Ohne diese Wache warf
   * `Object.prototype.hasOwnProperty.call(undefined, key)` — und zwar mitten im Aufbau des
   * Spieler-Drawers.
   *
   * Ein leeres Ergebnis ist hier genau richtig und auch nicht neu: als die Basislinien noch
   * ganz gestrichen waren, lief diese Funktion aus demselben Grund in `return []`.
   */
  const baselineAttributes = baseline?.attributes ?? null;
  if (!baseline || !baselineAttributes) return [];
  const latestEvent = progressionEvents[0] ?? null;
  return buildAttributeStats(player).map((entry) => {
    // heightIsEstimate ist ein echt/geschaetzt-Flag (boolean, s. olyDataTypes.ts), kein
    // anzeigbarer numerischer Wert wie die anderen Attribute — ausgeschlossen, sonst
    // wird currentValue faelschlich number|boolean.
    const key = entry.key as Exclude<keyof NonNullable<Player["attributeSheetStats"]>, "heightIsEstimate">;
    const baselineValue = Object.prototype.hasOwnProperty.call(baselineAttributes, key)
      ? baselineAttributes[key as keyof typeof baselineAttributes] ?? null
      : null;
    const currentValue = player.attributeSheetStats?.[key] ?? null;
    const delta =
      typeof baselineValue === "number" && typeof currentValue === "number"
        ? currentValue - baselineValue
        : null;
    return {
      key: entry.key,
      label: entry.label,
      baselineValue,
      currentValue,
      delta,
      source: delta && delta !== 0 ? latestEvent?.eventId ?? "progression_event_source_missing" : null,
    };
  });
}

function buildCoreAxisRankMaps(players: Player[], rankPoolPlayerIds?: string[] | null) {
  const rankPoolSet = rankPoolPlayerIds != null ? new Set(rankPoolPlayerIds.filter(Boolean)) : null;
  const rankedPlayers = rankPoolSet ? players.filter((player) => rankPoolSet.has(player.id)) : players;
  return {
    pow: buildSharedRankMap(rankedPlayers.map((player) => ({ playerId: player.id, value: achsenWert(player, "pow") }))),
    spe: buildSharedRankMap(rankedPlayers.map((player) => ({ playerId: player.id, value: achsenWert(player, "spe") }))),
    men: buildSharedRankMap(rankedPlayers.map((player) => ({ playerId: player.id, value: achsenWert(player, "men") }))),
    soc: buildSharedRankMap(rankedPlayers.map((player) => ({ playerId: player.id, value: achsenWert(player, "soc") }))),
  };
}

type AxisId = PlayerDrawerAxisCard["id"];
type AxisRankMap = Partial<Record<AxisId, number | null>>;
type SeasonSnapshotRecord = NonNullable<GameState["seasonState"]["seasonSnapshots"]>[number];

const AXIS_POINT_FIELDS: Record<AxisId, "powPoints" | "spePoints" | "menPoints" | "socPoints"> = {
  pow: "powPoints",
  spe: "spePoints",
  men: "menPoints",
  soc: "socPoints",
};

const AXIS_DISCIPLINE_CATEGORIES: Record<AxisId, DisciplineCategory> = {
  pow: "power",
  spe: "speed",
  men: "mental",
  soc: "social",
};

function getSeasonSortValue(seasonId: string) {
  const numericMatch = seasonId.match(/(\d+)$/);
  return numericMatch ? Number(numericMatch[1]) : Number.NEGATIVE_INFINITY;
}

function compareSeasonSnapshotsDesc(left: SeasonSnapshotRecord, right: SeasonSnapshotRecord) {
  const leftValue = getSeasonSortValue(left.seasonId);
  const rightValue = getSeasonSortValue(right.seasonId);
  if (Number.isFinite(leftValue) && Number.isFinite(rightValue) && leftValue !== rightValue) {
    return rightValue - leftValue;
  }
  return right.seasonId.localeCompare(left.seasonId, "de", { numeric: true });
}

function mergePlayerRatingsById(
  liveRatingsById: Map<string, PlayerRatingContractRow> | null | undefined,
  fallbackRatingsById: Map<string, PlayerRatingContractRow>,
) {
  if (!liveRatingsById || liveRatingsById.size === 0) {
    return fallbackRatingsById;
  }

  const merged = new Map(fallbackRatingsById);
  for (const [playerId, rating] of liveRatingsById.entries()) {
    merged.set(playerId, rating);
  }
  return merged;
}

function hasCurrentSeasonPlayerPerformance(gameState: GameState, playerId: string) {
  const appliedResultIds = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((result) => result.seasonId === gameState.season.id && result.status === "preview_applied")
      .map((result) => result.id),
  );
  if (appliedResultIds.size === 0) {
    return false;
  }

  return (gameState.seasonState.playerDisciplinePerformances ?? []).some(
    (entry) => entry.playerId === playerId && appliedResultIds.has(entry.matchdayResultId),
  );
}

function resolveSnapshotAxisPoints(
  gameState: GameState,
  row: SeasonSnapshotRecord["playerPerformances"][number],
  axisId: AxisId,
) {
  const directValue = row[AXIS_POINT_FIELDS[axisId]];
  if (isFiniteNumber(directValue)) {
    return directValue;
  }

  const category = AXIS_DISCIPLINE_CATEGORIES[axisId];
  const disciplineCategoryById = new Map(gameState.disciplines.map((discipline) => [discipline.id, discipline.category] as const));
  const values = (row.disciplineBreakdown ?? [])
    .filter((entry) => disciplineCategoryById.get(entry.disciplineId) === category && isFiniteNumber(entry.totalContribution))
    .map((entry) => entry.totalContribution ?? 0);
  if (values.length === 0) {
    return null;
  }

  return roundValue(values.reduce((total, value) => total + value, 0), 1);
}

function buildSnapshotAxisRanks(gameState: GameState, snapshot: SeasonSnapshotRecord, playerId: string): AxisRankMap {
  const snapshotPerformances = getSnapshotPlayerPerformances(snapshot);
  return {
    pow: buildSharedRankMap(
      snapshotPerformances.map((row) => ({ playerId: row.playerId, value: resolveSnapshotAxisPoints(gameState, row, "pow") })),
    ).get(playerId) ?? null,
    spe: buildSharedRankMap(
      snapshotPerformances.map((row) => ({ playerId: row.playerId, value: resolveSnapshotAxisPoints(gameState, row, "spe") })),
    ).get(playerId) ?? null,
    men: buildSharedRankMap(
      snapshotPerformances.map((row) => ({ playerId: row.playerId, value: resolveSnapshotAxisPoints(gameState, row, "men") })),
    ).get(playerId) ?? null,
    soc: buildSharedRankMap(
      snapshotPerformances.map((row) => ({ playerId: row.playerId, value: resolveSnapshotAxisPoints(gameState, row, "soc") })),
    ).get(playerId) ?? null,
  };
}

function buildAxisRankContext(input: {
  gameState: GameState;
  playerId: string;
  referenceSeasonId: string | null | undefined;
}) {
  const snapshots = schnappschuesseFuerSpielerhistorie(input.gameState)
    .filter((snapshot) => snapshotHasPlayerPerformance(input.gameState, snapshot, input.playerId))
    .sort(compareSeasonSnapshotsDesc);
  const currentSnapshot = input.referenceSeasonId
    ? snapshots.find((snapshot) => snapshot.seasonId === input.referenceSeasonId) ?? null
    : null;
  const previousSnapshot =
    snapshots.find((snapshot) => snapshot.seasonId !== input.referenceSeasonId) ?? null;

  return {
    current: currentSnapshot ? buildSnapshotAxisRanks(input.gameState, currentSnapshot, input.playerId) : {},
    previous: previousSnapshot ? buildSnapshotAxisRanks(input.gameState, previousSnapshot, input.playerId) : {},
  };
}

// Summiert die All-Time-PPs aller Diszis einer Achse aus den bereits
// berechneten `disciplineValues` (keine neue Datenquelle) — Grundlage für
// die "PPs All-Time"-Zeile in der Achsen-KPI-Karte. Liefert null, wenn keine
// Diszi dieser Achse eine All-Time-PPs-Zahl hat (Fog-of-War bleibt "—").
function sumAxisAllTimePoints(
  disciplineValues: PlayerDetailDrawerData["disciplineValues"] | null | undefined,
  category: DisciplineCategory,
): number | null {
  if (!disciplineValues || disciplineValues.length === 0) {
    return null;
  }
  const relevant = disciplineValues.filter((entry) => entry.category === category && entry.allTimePoints != null);
  if (relevant.length === 0) {
    return null;
  }
  return roundValue(
    relevant.reduce((total, entry) => total + (entry.allTimePoints ?? 0), 0),
    1,
  );
}

function buildAxisCards(input: {
  player: Pick<Player, "id" | "coreStats" | "attributeSheetStats">;
  playerRating: PlayerRatingContractRow | null;
  seasonPerformance?: ReturnType<typeof buildPlayerSeasonPerformance> | null;
  coreAxisRankMaps: ReturnType<typeof buildCoreAxisRankMaps>;
  axisRankContext?: {
    current?: AxisRankMap;
    previous?: AxisRankMap;
  } | null;
  disciplineValues?: PlayerDetailDrawerData["disciplineValues"] | null;
}): PlayerDrawerAxisCard[] {
  return [
    {
      id: "pow",
      label: "POW",
      tone: "power",
      value: achsenWert(input.player, "pow"),
      valueRank: input.coreAxisRankMaps.pow.get(input.player.id) ?? null,
      seasonPoints: input.playerRating?.ppPow ?? input.seasonPerformance?.pointsByArea.pow ?? null,
      seasonPointsRank: input.playerRating?.ppPowRank ?? input.axisRankContext?.current?.pow ?? null,
      previousSeasonPointsRank: input.axisRankContext?.previous?.pow ?? null,
      allTimePoints: sumAxisAllTimePoints(input.disciplineValues, AXIS_DISCIPLINE_CATEGORIES.pow),
    },
    {
      id: "spe",
      label: "SPE",
      tone: "speed",
      value: achsenWert(input.player, "spe"),
      valueRank: input.coreAxisRankMaps.spe.get(input.player.id) ?? null,
      seasonPoints: input.playerRating?.ppSpe ?? input.seasonPerformance?.pointsByArea.spe ?? null,
      seasonPointsRank: input.playerRating?.ppSpeRank ?? input.axisRankContext?.current?.spe ?? null,
      previousSeasonPointsRank: input.axisRankContext?.previous?.spe ?? null,
      allTimePoints: sumAxisAllTimePoints(input.disciplineValues, AXIS_DISCIPLINE_CATEGORIES.spe),
    },
    {
      id: "men",
      label: "MEN",
      tone: "mental",
      value: achsenWert(input.player, "men"),
      valueRank: input.coreAxisRankMaps.men.get(input.player.id) ?? null,
      seasonPoints: input.playerRating?.ppMen ?? input.seasonPerformance?.pointsByArea.men ?? null,
      seasonPointsRank: input.playerRating?.ppMenRank ?? input.axisRankContext?.current?.men ?? null,
      previousSeasonPointsRank: input.axisRankContext?.previous?.men ?? null,
      allTimePoints: sumAxisAllTimePoints(input.disciplineValues, AXIS_DISCIPLINE_CATEGORIES.men),
    },
    {
      id: "soc",
      label: "SOC",
      tone: "social",
      value: achsenWert(input.player, "soc"),
      valueRank: input.coreAxisRankMaps.soc.get(input.player.id) ?? null,
      seasonPoints: input.playerRating?.ppSoc ?? input.seasonPerformance?.pointsByArea.soc ?? null,
      seasonPointsRank: input.playerRating?.ppSocRank ?? input.axisRankContext?.current?.soc ?? null,
      previousSeasonPointsRank: input.axisRankContext?.previous?.soc ?? null,
      allTimePoints: sumAxisAllTimePoints(input.disciplineValues, AXIS_DISCIPLINE_CATEGORIES.soc),
    },
  ];
}

function buildPlayerRatingWithSeasonFallback(
  gameState: GameState,
  playerRating: PlayerRatingContractRow | null,
  playerId: string,
): PlayerRatingContractRow | null {
  if (!playerRating) return null;

  const performanceMap = buildPlayerSeasonPerformanceMap(gameState);
  const activePlayerIds = Array.from(new Set((gameState.rosters ?? []).map((entry) => entry.playerId).filter(Boolean)));
  const activePlayerIdSet = new Set(activePlayerIds);
  const activeSummaries = activePlayerIds
    .map((candidateId) => ({ playerId: candidateId, summary: performanceMap.get(candidateId) ?? null }))
    .filter(
      (entry) =>
        entry.summary?.totalPoints != null &&
        isCurrentSeasonLivePerformanceSummary(gameState, entry.summary),
    );
  const summary = performanceMap.get(playerId) ?? null;
  if (!summary || summary.totalPoints == null || !isCurrentSeasonLivePerformanceSummary(gameState, summary)) {
    return playerRating;
  }

  const mergeAxisValue = (ratingValue: number | null | undefined, performanceValue: number | null) => {
    if (ratingValue != null && Number.isFinite(ratingValue) && ratingValue > 0) {
      return ratingValue;
    }
    return performanceValue != null && performanceValue > 0 ? roundValue(performanceValue, 1) : ratingValue ?? null;
  };

  const ppsRankMap = buildSharedRankMap(activeSummaries.map((entry) => ({ playerId: entry.playerId, value: entry.summary?.totalPoints ?? null })));
  const powRankMap = buildSharedRankMap(activeSummaries.map((entry) => ({ playerId: entry.playerId, value: entry.summary?.pointsByArea.pow ?? null })));
  const speRankMap = buildSharedRankMap(activeSummaries.map((entry) => ({ playerId: entry.playerId, value: entry.summary?.pointsByArea.spe ?? null })));
  const menRankMap = buildSharedRankMap(activeSummaries.map((entry) => ({ playerId: entry.playerId, value: entry.summary?.pointsByArea.men ?? null })));
  const socRankMap = buildSharedRankMap(activeSummaries.map((entry) => ({ playerId: entry.playerId, value: entry.summary?.pointsByArea.soc ?? null })));

  return {
    ...playerRating,
    ppsSeason: roundValue(summary.totalPoints, 1),
    ppsSeasonRank:
      playerRating.ppsSeasonRank ??
      (activePlayerIdSet.has(playerId) ? ppsRankMap.get(playerId) ?? null : null),
    ppPow: mergeAxisValue(playerRating.ppPow, summary.pointsByArea.pow),
    ppPowRank:
      playerRating.ppPowRank ??
      (activePlayerIdSet.has(playerId) ? powRankMap.get(playerId) ?? null : null),
    ppSpe: mergeAxisValue(playerRating.ppSpe, summary.pointsByArea.spe),
    ppSpeRank:
      playerRating.ppSpeRank ??
      (activePlayerIdSet.has(playerId) ? speRankMap.get(playerId) ?? null : null),
    ppMen: mergeAxisValue(playerRating.ppMen, summary.pointsByArea.men),
    ppMenRank:
      playerRating.ppMenRank ??
      (activePlayerIdSet.has(playerId) ? menRankMap.get(playerId) ?? null : null),
    ppSoc: mergeAxisValue(playerRating.ppSoc, summary.pointsByArea.soc),
    ppSocRank:
      playerRating.ppSocRank ??
      (activePlayerIdSet.has(playerId) ? socRankMap.get(playerId) ?? null : null),
    sourceStatus: {
      ...playerRating.sourceStatus,
      ppsSeason: playerRating.sourceStatus?.ppsSeason ?? "ready",
    },
  };
}

function getSourceLabel(source: "sqlite" | "prisma") {
  return source === "prisma" ? "Prisma / Referenz read-only" : "SQLite / lokal";
}

function getSeasonZeroEconomyForPlayer(gameState: GameState, playerId: string) {
  const baseline = gameState.playerBaselines?.find((entry) => entry.playerId === playerId) ?? null;
  return getPlayerBaselineEconomyReference(baseline);
}

function resolvePlayerMarketValueReference(input: {
  player: Player;
  gameState: GameState;
  rosterPurchasePrice?: number | null;
  currentMarketValue?: number | null;
}) {
  if (input.rosterPurchasePrice != null && input.rosterPurchasePrice > 0) {
    return input.rosterPurchasePrice;
  }
  return getPlayerSeasonZeroMarketValueReference({
    player: input.player,
    gameState: input.gameState,
    currentMarketValue: input.currentMarketValue,
  });
}

function buildSnapshotSaleProjection(
  gameState: GameState,
  player: Player,
  row: SeasonSnapshotRecord["playerPerformances"][number],
  seasonTransfer: SeasonSnapshotTransferRecord | null,
) {
  if (seasonTransfer?.type === "sell" && seasonTransfer.amount != null) {
    const transferMarketValue = row.marketValue ?? seasonTransfer.marketValue ?? null;
    return {
      projectedSellValue: seasonTransfer.amount,
      projectedSellFactor:
        seasonTransfer.amountMarketValueFactor ??
        calculateMoneyFactor(seasonTransfer.amount, transferMarketValue),
      projectedSellSourceLabel: "Archivierter Verkauf",
      saleFactorRankInBracket: row.saleFactorRankInBracket ?? null,
      saleFactorBracketSize: row.saleFactorBracketSize ?? null,
    };
  }

  if (row.projectedSellFactor != null) {
    return {
      projectedSellValue: row.projectedSellValue ?? null,
      projectedSellFactor: row.projectedSellFactor,
      projectedSellSourceLabel: "snapshot_sale_factor",
      saleFactorRankInBracket: row.saleFactorRankInBracket ?? null,
      saleFactorBracketSize: row.saleFactorBracketSize ?? null,
    };
  }

  const marketValue = row.marketValue ?? seasonTransfer?.marketValue ?? null;
  if (marketValue == null) {
    return {
      projectedSellValue: null,
      projectedSellFactor: null,
      projectedSellSourceLabel: null,
      saleFactorRankInBracket: null,
      saleFactorBracketSize: null,
    };
  }

  const syntheticRoster: RosterEntry = {
    id: `snapshot-sale-${row.playerId}-${row.seasonId ?? "unknown"}`,
    playerId: row.playerId,
    teamId: row.teamId ?? "",
    contractLength: row.contractLength ?? 0,
    salary: row.salary ?? 0,
    upkeep: 0,
    currentValue: marketValue,
    purchasePrice: marketValue,
    promisedRole: row.promisedRole ?? null,
    joinedSeasonId: row.seasonId ?? gameState.season.id,
  };
  const breakdown = buildTransfermarktSaleFactorBreakdown(gameState, player, syntheticRoster);
  return {
    projectedSellValue: breakdown.salePrice,
    projectedSellFactor: breakdown.saleFactor,
    projectedSellSourceLabel: breakdown.factorSource,
    saleFactorRankInBracket: breakdown.rankInBracket,
    saleFactorBracketSize: breakdown.bracketGroupSize,
  };
}

/** Der festgeschriebene OVR-Liga-Wert je Saison (alte Saison zuerst); Saisons ohne Wert fehlen. */
export function buildOvrLigaVerlauf(gameState: GameState, playerId: string): Array<{ seasonId: string; wert: number }> {
  const verlauf: Array<{ seasonId: string; wert: number }> = [];
  for (const snapshot of schnappschuesseFuerSpielerhistorie(gameState)) {
    const wert = leseOvrLiga(snapshot, playerId);
    if (wert != null) verlauf.push({ seasonId: snapshot.seasonId, wert });
  }
  return verlauf.sort((a, b) => a.seasonId.localeCompare(b.seasonId, "de", { numeric: true }));
}

function buildSeasonHistory(gameState: GameState, playerId: string, player: Player) {
  const rosterPurchasePrice =
    gameState.rosters.find((entry) => entry.playerId === playerId)?.purchasePrice ??
    clampTransferHistoryToCurrentSeason(gameState).find((entry) => entry.playerId === playerId && entry.transferType === "buy")?.fee ??
    null;
  const signingReference = resolvePlayerMarketValueReference({
    player,
    gameState,
    rosterPurchasePrice,
  });
  const sortedSnapshots = schnappschuesseFuerSpielerhistorie(gameState).sort((left, right) =>
    left.seasonId.localeCompare(right.seasonId, "de", { numeric: true }),
  );
  let previousSeasonEndMarketValue: number | null = null;
  const leagueTierOf = buildHistoricalLeagueTierLookup(gameState);
  const rows = sortedSnapshots
    .map((snapshot) => {
      const row = resolveSnapshotPlayerPerformanceRow(gameState, snapshot, playerId);
      if (!row) {
        return null;
      }
      const seasonTransfer = [...(snapshot.transferSnapshots ?? [])]
        .filter((entry) => entry.playerId === playerId)
        .sort((left, right) => {
          const leftTime = Date.parse(left.happenedAt ?? "");
          const rightTime = Date.parse(right.happenedAt ?? "");
          if (Number.isFinite(rightTime) && Number.isFinite(leftTime) && rightTime !== leftTime) {
            return rightTime - leftTime;
          }
          return right.transferId.localeCompare(left.transferId, "de", { numeric: true });
        })[0] ?? null;
      const transferFee = seasonTransfer?.amount ?? null;
      const transferMarketValue = row.marketValue ?? seasonTransfer?.marketValue ?? null;
      const saleProjection = buildSnapshotSaleProjection(gameState, player, row, seasonTransfer);
      const snapshotPerformances = getSnapshotPlayerPerformances(snapshot);
      const resolvePerformanceAxisValue = (
        entry: (typeof snapshotPerformances)[number],
        area: "pow" | "spe" | "men" | "soc",
      ) => {
        const values = buildPlayerHistoryDisciplineValues(entry.disciplineBreakdown);
        return resolveSeasonDisciplineAreaTotal(values, area, resolveSnapshotAxisPoints(gameState, entry, area));
      };
      const ppsRankMap = buildSharedRankMap(
        snapshotPerformances.map((entry) => ({
          playerId: entry.playerId,
          value: entry.pps ?? entry.totalPoints ?? entry.totalContribution ?? null,
        })),
      );
      const powRankMap = buildSharedRankMap(
        snapshotPerformances.map((entry) => ({ playerId: entry.playerId, value: resolvePerformanceAxisValue(entry, "pow") })),
      );
      const speRankMap = buildSharedRankMap(
        snapshotPerformances.map((entry) => ({ playerId: entry.playerId, value: resolvePerformanceAxisValue(entry, "spe") })),
      );
      const menRankMap = buildSharedRankMap(
        snapshotPerformances.map((entry) => ({ playerId: entry.playerId, value: resolvePerformanceAxisValue(entry, "men") })),
      );
      const socRankMap = buildSharedRankMap(
        snapshotPerformances.map((entry) => ({ playerId: entry.playerId, value: resolvePerformanceAxisValue(entry, "soc") })),
      );
      const disciplineValues = buildPlayerHistoryDisciplineValues(row.disciplineBreakdown);
      // Anzeige „Marktwert“: im Marktwert-Modell nur der mitgeschriebene echte Marktwert, nie der Leistungswert.
      const seasonEndMarketValue = saisonMarktwertFuer(
        gameState,
        snapshot,
        playerId,
        resolveArchivedSeasonPlayerMarketValue({ gameState, seasonId: snapshot.seasonId, playerId, snapshotMarketValue: row.marketValue ?? null }),
      );
      const marketValueBaseline = resolveSeasonHistoryMarketValueBaseline({
        seasonTransfer,
        snapshotPurchasePrice: row.purchasePrice ?? null,
        signingReference,
        previousSeasonEndMarketValue,
      });
      previousSeasonEndMarketValue = seasonEndMarketValue;
      return {
        seasonId: snapshot.seasonId,
        seasonName: snapshot.seasonName,
        teamName: row.teamName ?? null,
        teamCode: row.teamCode ?? null,
        leagueTier: leagueTierOf(snapshot.seasonId, row.teamId),
        teamTeile:
          (row.teamBreakdown?.length ?? 0) > 1
            ? row.teamBreakdown!.map((t) => ({ teamName: t.teamName ?? klubName(gameState, t.teamId) ?? "–", einsaetze: t.appearances, pp: t.totalPoints ?? 0 }))
            : null,
        appearances: row.appearances,
        totalPoints: row.totalPoints ?? row.totalContribution ?? null,
        averageContribution: row.averageContribution,
        averageFinalScore: row.averageFinalScore,
        top10Count: row.top10Count,
        mvpCount: row.mvpCount,
        pow: resolveSeasonDisciplineAreaTotal(disciplineValues, "pow", resolveSnapshotAxisPoints(gameState, row, "pow")),
        spe: resolveSeasonDisciplineAreaTotal(disciplineValues, "spe", resolveSnapshotAxisPoints(gameState, row, "spe")),
        men: resolveSeasonDisciplineAreaTotal(disciplineValues, "men", resolveSnapshotAxisPoints(gameState, row, "men")),
        soc: resolveSeasonDisciplineAreaTotal(disciplineValues, "soc", resolveSnapshotAxisPoints(gameState, row, "soc")),
        disciplineValues,
        ovr: row.ovr ?? null,
        ovrRank: row.ovrRank ?? null,
        pps: row.pps ?? row.totalPoints ?? row.totalContribution ?? null,
        ppsRank: row.ppsRank ?? ppsRankMap.get(row.playerId) ?? null,
        powRank: powRankMap.get(row.playerId) ?? null,
        speRank: speRankMap.get(row.playerId) ?? null,
        menRank: menRankMap.get(row.playerId) ?? null,
        socRank: socRankMap.get(row.playerId) ?? null,
        mvs: row.mvs ?? null,
        mvsRank: row.mvsRank ?? null,
        marketValue: seasonEndMarketValue,
        marketValueBaselineDelta: calculateMoneyDelta(seasonEndMarketValue, marketValueBaseline),
        transferType: seasonTransfer?.type ?? null,
        transferFee,
        transferMarketValue,
        transferDeltaToMarketValue: seasonTransfer?.amountDeltaToMarketValue ?? calculateMoneyDelta(transferFee, transferMarketValue),
        transferMarketValueFactor: seasonTransfer?.amountMarketValueFactor ?? calculateMoneyFactor(transferFee, transferMarketValue),
        projectedSellValue: saleProjection.projectedSellValue,
        projectedSellFactor: saleProjection.projectedSellFactor,
        projectedSellSourceLabel: saleProjection.projectedSellSourceLabel,
        saleFactorRankInBracket: saleProjection.saleFactorRankInBracket ?? null,
        saleFactorBracketSize: saleProjection.saleFactorBracketSize ?? null,
        salary: row.salary ?? null,
        contractLength: row.contractLength ?? null,
        bestDisciplineLabel: row.bestDisciplineLabel ?? null,
        bestDisciplineScore: row.bestDisciplineScore ?? null,
        warnings: row.warnings ?? [],
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  return rows.sort((left, right) => right.seasonId.localeCompare(left.seasonId, "de", { numeric: true }));
}

function mergeSeasonHistoryWithTransferFallback(
  gameState: GameState,
  player: Player,
  snapshotHistory: PlayerDetailDrawerData["seasonHistory"],
): PlayerDetailDrawerData["seasonHistory"] {
  const bySeasonId = new Map(snapshotHistory.map((entry) => [entry.seasonId, entry] as const));
  const leagueTierOf = buildHistoricalLeagueTierLookup(gameState);

  for (const transfer of clampTransferHistoryToCurrentSeason(gameState)) {
    if (transfer.playerId !== player.id) {
      continue;
    }
    if (transfer.seasonId === gameState.season.id || bySeasonId.has(transfer.seasonId)) {
      continue;
    }

    const teamId = transfer.toTeamId ?? transfer.fromTeamId;
    const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
    const marketValue = transfer.marketValue ?? null;
    const baselineMarketValue =
      transfer.transferType === "buy" && transfer.fee != null
        ? transfer.fee
        : getPlayerSeasonZeroMarketValueReference({ player, gameState });
    const saleProjection = buildSnapshotSaleProjection(
      gameState,
      player,
      {
        playerId: player.id,
        playerName: player.name,
        teamId,
        teamCode: team?.shortCode ?? null,
        teamName: team?.name ?? null,
        seasonId: transfer.seasonId,
        appearances: 0,
        totalContribution: null,
        averageContribution: null,
        averageFinalScore: null,
        top10Count: 0,
        mvpCount: 0,
        bestDisciplineId: null,
        bestDisciplineScore: null,
        marketValue,
        salary: transfer.salary,
        contractLength: transfer.remainingContractLength,
        promisedRole: null,
      },
      {
        transferId: transfer.id,
        seasonId: transfer.seasonId,
        playerId: player.id,
        playerName: player.name,
        fromTeamId: transfer.fromTeamId,
        fromTeamName: null,
        toTeamId: transfer.toTeamId,
        toTeamName: null,
        type: transfer.transferType,
        amount: transfer.fee,
        salary: transfer.salary,
        marketValue,
        amountMarketValueFactor: calculateMoneyFactor(transfer.fee, marketValue),
        contractLength: transfer.remainingContractLength,
        source: transfer.source ?? "transfer_history_fallback",
        happenedAt: transfer.happenedAt,
      },
    );

    bySeasonId.set(transfer.seasonId, {
      seasonId: transfer.seasonId,
      seasonName: getCanonicalSeasonLabel({ seasonId: transfer.seasonId, seasonName: transfer.seasonLabel }),
      teamName: team?.name ?? null,
      teamCode: team?.shortCode ?? null,
      leagueTier: leagueTierOf(transfer.seasonId, teamId),
      // Transfer-Fallback ohne Performance-Snapshot: alle Leistungswerte sind unbekannt
      // (→ Striche, nicht Nullen), auch die Einsätze. Siehe warnings unten.
      appearances: null,
      totalPoints: null,
      averageContribution: null,
      averageFinalScore: null,
      pow: null,
      spe: null,
      men: null,
      soc: null,
      disciplineValues: {},
      ovr: null,
      ovrRank: null,
      pps: null,
      ppsRank: null,
      powRank: null,
      speRank: null,
      menRank: null,
      socRank: null,
      mvs: null,
      mvsRank: null,
      marketValue,
      marketValueBaselineDelta: calculateMoneyDelta(marketValue, baselineMarketValue),
      transferType: transfer.transferType,
      transferFee: transfer.fee,
      transferMarketValue: marketValue,
      transferDeltaToMarketValue: calculateMoneyDelta(transfer.fee, marketValue),
      transferMarketValueFactor: calculateMoneyFactor(transfer.fee, marketValue),
      projectedSellValue: saleProjection.projectedSellValue,
      projectedSellFactor: saleProjection.projectedSellFactor,
      projectedSellSourceLabel: saleProjection.projectedSellSourceLabel,
      saleFactorRankInBracket: saleProjection.saleFactorRankInBracket ?? null,
      saleFactorBracketSize: saleProjection.saleFactorBracketSize ?? null,
      salary: transfer.salary,
      contractLength: transfer.remainingContractLength,
      top10Count: 0,
      mvpCount: 0,
      bestDisciplineLabel: null,
      bestDisciplineScore: null,
      warnings: ["transfer_fallback_without_snapshot_performance"],
    });
  }

  return [...bySeasonId.values()].sort((left, right) =>
    right.seasonId.localeCompare(left.seasonId, "de", { numeric: true }),
  );
}

function buildMetricDelta(currentValue: number | null, previousValue: number | null) {
  if (!isFiniteNumber(currentValue) || !isFiniteNumber(previousValue)) {
    return null;
  }
  return roundValue(currentValue - previousValue, 1);
}

function buildEmptyHistoryRow(input: {
  seasonId: string;
  seasonName: string;
  isActiveSeason: boolean;
}): PlayerDrawerHistoryRow {
  return {
    seasonId: input.seasonId,
    seasonName: input.seasonName,
    isActiveSeason: input.isActiveSeason,
    sourceLabel: "Keine Saison-Results",
    teamName: null,
    teamCode: null,
    leagueTier: null,
    appearances: null,
    averageFatigue: null,
    totalPoints: null,
    pow: null,
    spe: null,
    men: null,
    soc: null,
    disciplineValues: {},
    ovr: null,
    ovrRank: null,
    pps: null,
    ppsRank: null,
    powRank: null,
    speRank: null,
    menRank: null,
    socRank: null,
    mvs: null,
    mvsRank: null,
    marketValue: null,
    marketValueBaselineDelta: null,
    transferType: null,
    transferFee: null,
    transferMarketValue: null,
    transferDeltaToMarketValue: null,
    transferMarketValueFactor: null,
    projectedSellValue: null,
    projectedSellFactor: null,
    projectedSellSourceLabel: null,
    saleFactorRankInBracket: null,
    saleFactorBracketSize: null,
    salary: null,
    contractLength: null,
    averageContribution: null,
    averageFinalScore: null,
    bestDisciplineLabel: null,
    injuriesCount: null,
    matchdaysMissed: null,
    warnings: [],
  };
}

export function mergePlayerHistoryRowsWithSeasonTimeline(input: {
  rows: PlayerDrawerHistoryRow[];
  gameState: GameState;
  playerId?: string | null;
  joinedSeasonId?: string | null;
}): PlayerDrawerHistoryRow[] {
  const rowBySeasonId = new Map(
    input.rows
      .filter((row) => row.seasonId)
      .map((row) => [row.seasonId as string, row] as const),
  );

  const snapshotSeasons = schnappschuesseFuerSpielerhistorie(input.gameState).sort((left, right) =>
    left.seasonId.localeCompare(right.seasonId, "de", { numeric: true }),
  );

  // Liefert für eine Season-ID die echte Row oder eine Platzhalter-Zeile.
  const resolveTimelineRow = (seasonId: string): PlayerDrawerHistoryRow => {
    const existing = rowBySeasonId.get(seasonId);
    if (existing) {
      return existing;
    }
    const snapshot = snapshotSeasons.find((entry) => entry.seasonId === seasonId) ?? null;
    return buildEmptyHistoryRow({
      seasonId,
      seasonName:
        snapshot?.seasonName ??
        getCanonicalSeasonLabel({ seasonId, seasonName: null }) ??
        seasonId,
      isActiveSeason: seasonId === input.gameState.season.id,
    });
  };

  const timelineSeasonIds = [
    ...snapshotSeasons.map((snapshot) => snapshot.seasonId),
    input.gameState.season.id,
    ...input.rows.map((row) => row.seasonId).filter((seasonId): seasonId is string => Boolean(seasonId)),
  ].filter((seasonId, index, seasonIds) => seasonIds.indexOf(seasonId) === index);

  timelineSeasonIds.sort((left, right) => left.localeCompare(right, "de", { numeric: true }));

  const visibleTimelineSeasonIds = input.joinedSeasonId
    ? timelineSeasonIds.filter(
        (seasonId) => seasonId.localeCompare(input.joinedSeasonId as string, "de", { numeric: true }) >= 0,
      )
    : timelineSeasonIds;

  if (visibleTimelineSeasonIds.length === 0) {
    return [...input.rows].sort((left, right) =>
      (left.seasonId ?? left.seasonName).localeCompare(right.seasonId ?? right.seasonName, "de", { numeric: true }),
    );
  }

  // Lückenlose Season-Enumeration: statt nur die bekannten (Snapshot-/Row-)
  // Seasons zu zeigen, wird der Bereich von der frühest sichtbaren Season bis zur
  // aktuellen Season durchgezählt. Fehlt für eine Season ein echter Datensatz,
  // entsteht eine Platzhalter-Zeile — so erscheint z. B. Season 4 auch dann, wenn
  // dafür (Snapshot-Persistenz-Lücke) kein Snapshot existiert. `joinedSeasonId`
  // bleibt die Untergrenze (Spät-Einsteiger sehen keine Seasons vor ihrem
  // Beitritt), die Zukunfts-Clamp (via `visibleTimelineSeasonIds`) die Obergrenze.
  const currentSeasonNumber = getCurrentSeasonNumber(input.gameState);
  const seasonNumberById = new Map(
    visibleTimelineSeasonIds
      .map((seasonId) => [seasonId, extractSeasonNumber({ seasonId, seasonName: null })] as const)
      .filter((entry): entry is readonly [string, number] => entry[1] != null),
  );
  const firstKnownSeasonNumber = seasonNumberById.size > 0 ? Math.min(...seasonNumberById.values()) : null;

  // Fail-open: sobald die kanonische Season-Nummerierung nicht auflösbar ist (oder
  // die Untergrenze hinter der aktuellen Season läge), bleibt die alte,
  // mengenbasierte Enumeration erhalten.
  if (currentSeasonNumber == null || firstKnownSeasonNumber == null || firstKnownSeasonNumber > currentSeasonNumber) {
    return visibleTimelineSeasonIds.map((seasonId) => resolveTimelineRow(seasonId));
  }

  // Echte Season-IDs (samt korrektem Label) je Season-Nummer wiederverwenden,
  // fehlende Jahre als kanonische `season-<n>`-ID synthetisieren.
  const seasonIdByNumber = new Map<number, string>();
  for (const [seasonId, number] of seasonNumberById) {
    if (!seasonIdByNumber.has(number)) {
      seasonIdByNumber.set(number, seasonId);
    }
  }

  const contiguousSeasonIds: string[] = [];
  for (let number = firstKnownSeasonNumber; number <= currentSeasonNumber; number += 1) {
    contiguousSeasonIds.push(seasonIdByNumber.get(number) ?? `season-${number}`);
  }

  return contiguousSeasonIds.map((seasonId) => resolveTimelineRow(seasonId));
}

function buildHistoryRows(input: {
  gameState: GameState;
  player: Player;
  rosterEntry: RosterEntry | null;
  teamName: string | null;
  teamCode: string | null;
  seasonPerformance: PlayerDetailDrawerData["seasonPerformance"];
  playerRating: PlayerRatingContractRow | null;
  playerRatingsById?: Map<string, PlayerRatingContractRow> | null;
  saveId?: string | null;
  marketValue: number | null;
  salary: number | null;
  contractLength: number | null;
  seasonHistory: PlayerDetailDrawerData["seasonHistory"];
  injuryBySeasonId?: Map<string, { injuriesCount: number; matchdaysMissed: number }>;
  averageFatigueBySeasonId?: Map<string, number>;
}) {
  const hasActiveSeasonPerformance =
    (input.seasonPerformance?.seasonId === input.gameState.season.id &&
      input.seasonPerformance.sourceLabel !== "Season Snapshot") ||
    hasCurrentSeasonPlayerPerformance(input.gameState, input.player.id);
  const activeSeasonTransfer = [...input.gameState.transferHistory]
    .filter((entry) => entry.playerId === input.player.id && entry.seasonId === input.gameState.season.id)
    .sort((left, right) => right.happenedAt.localeCompare(left.happenedAt, "de"))[0] ?? null;
  const activeTransferFee = activeSeasonTransfer?.fee ?? null;
  const activeTransferMarketValue = input.marketValue ?? activeSeasonTransfer?.marketValue ?? null;
  const activeSaleBreakdown = input.rosterEntry
    ? buildTransfermarktSaleFactorBreakdown(input.gameState, input.player, input.rosterEntry, {
        saveId: input.saveId ?? null,
        playerRatingsById: input.playerRatingsById ?? null,
      })
    : null;
  const activeInjuryStats = input.injuryBySeasonId?.get(input.gameState.season.id) ?? { injuriesCount: 0, matchdaysMissed: 0 };
  const activeDisciplineValues: PlayerHistoryDisciplineValues = hasActiveSeasonPerformance
    ? buildPlayerHistoryDisciplineValues(input.seasonPerformance?.disciplineBreakdown)
    : {};
  const latestArchivedSeason =
    [...input.seasonHistory]
      .filter((entry) => entry.seasonId !== input.gameState.season.id)
      .sort((left, right) => right.seasonId.localeCompare(left.seasonId ?? "", "de", { numeric: true }))[0] ?? null;
  const activeSeasonMarketValueBaseline = resolveSeasonHistoryMarketValueBaseline({
    seasonTransfer:
      activeSeasonTransfer?.transferType === "buy"
        ? { type: "buy", amount: activeSeasonTransfer.fee }
        : activeSeasonTransfer
          ? { type: activeSeasonTransfer.transferType, amount: activeSeasonTransfer.fee }
          : null,
    snapshotPurchasePrice: input.rosterEntry?.purchasePrice ?? null,
    signingReference: resolvePlayerMarketValueReference({
      player: input.player,
      gameState: input.gameState,
      rosterPurchasePrice: input.rosterEntry?.purchasePrice ?? activeTransferFee,
      currentMarketValue: input.marketValue,
    }),
    previousSeasonEndMarketValue: latestArchivedSeason?.marketValue ?? null,
  });
  const activeSeasonRow: PlayerDrawerHistoryRow = {
    seasonId: input.gameState.season.id,
    seasonName: input.gameState.season.name,
    isActiveSeason: true,
    sourceLabel: hasActiveSeasonPerformance ? input.seasonPerformance?.sourceLabel ?? "Aktive Season / Live-State" : "Aktive Season / noch keine Results",
    teamName: input.teamName,
    teamCode: input.teamCode,
    leagueTier: input.rosterEntry?.teamId
      ? buildHistoricalLeagueTierLookup(input.gameState)(input.gameState.season.id, input.rosterEntry.teamId)
      : null,
    appearances: hasActiveSeasonPerformance ? input.seasonPerformance?.appearances ?? null : null,
    averageFatigue:
      hasActiveSeasonPerformance && (input.seasonPerformance?.appearances ?? 0) > 0
        ? input.averageFatigueBySeasonId?.get(input.gameState.season.id) ?? null
        : null,
    totalPoints: hasActiveSeasonPerformance ? input.seasonPerformance?.totalPoints ?? null : null,
    pow: hasActiveSeasonPerformance
      ? resolveSeasonDisciplineAreaTotal(activeDisciplineValues, "pow", input.playerRating?.ppPow ?? null)
      : null,
    spe: hasActiveSeasonPerformance
      ? resolveSeasonDisciplineAreaTotal(activeDisciplineValues, "spe", input.playerRating?.ppSpe ?? null)
      : null,
    men: hasActiveSeasonPerformance
      ? resolveSeasonDisciplineAreaTotal(activeDisciplineValues, "men", input.playerRating?.ppMen ?? null)
      : null,
    soc: hasActiveSeasonPerformance
      ? resolveSeasonDisciplineAreaTotal(activeDisciplineValues, "soc", input.playerRating?.ppSoc ?? null)
      : null,
    disciplineValues: activeDisciplineValues,
    ovr: input.playerRating?.ovrNormalized ?? null,
    ovrRank: input.playerRating?.ovrRank ?? null,
    pps: hasActiveSeasonPerformance
      ? input.playerRating?.ppsSeason ?? input.seasonPerformance?.totalPoints ?? null
      : null,
    ppsRank: hasActiveSeasonPerformance ? input.playerRating?.ppsSeasonRank ?? null : null,
    powRank: hasActiveSeasonPerformance ? input.playerRating?.ppPowRank ?? null : null,
    speRank: hasActiveSeasonPerformance ? input.playerRating?.ppSpeRank ?? null : null,
    menRank: hasActiveSeasonPerformance ? input.playerRating?.ppMenRank ?? null : null,
    socRank: hasActiveSeasonPerformance ? input.playerRating?.ppSocRank ?? null : null,
    mvs: input.playerRating?.mvs ?? null,
    mvsRank: input.playerRating?.mvsRank ?? null,
    marketValue: input.marketValue,
    marketValueBaselineDelta: calculateMoneyDelta(input.marketValue, activeSeasonMarketValueBaseline),
    transferType: activeSeasonTransfer?.transferType ?? null,
    transferFee: activeTransferFee,
    transferMarketValue: activeTransferMarketValue,
    transferDeltaToMarketValue: calculateMoneyDelta(activeTransferFee, activeTransferMarketValue),
    transferMarketValueFactor: calculateMoneyFactor(activeTransferFee, activeTransferMarketValue),
    projectedSellValue: activeSaleBreakdown?.salePrice ?? null,
    projectedSellFactor: activeSaleBreakdown?.saleFactor ?? null,
    projectedSellSourceLabel: activeSaleBreakdown ? activeSaleBreakdown.factorSource : null,
    saleFactorRankInBracket: activeSaleBreakdown?.rankInBracket ?? null,
    saleFactorBracketSize: activeSaleBreakdown?.bracketGroupSize ?? null,
    salary: input.salary,
    contractLength: input.contractLength,
    averageContribution: hasActiveSeasonPerformance ? input.seasonPerformance?.averageContribution ?? null : null,
    averageFinalScore: hasActiveSeasonPerformance ? input.seasonPerformance?.averageFinalScore ?? null : null,
    bestDisciplineLabel: hasActiveSeasonPerformance ? input.seasonPerformance?.bestDisciplineLabel ?? null : null,
    injuriesCount: activeInjuryStats.injuriesCount > 0 ? activeInjuryStats.injuriesCount : null,
    matchdaysMissed: activeInjuryStats.matchdaysMissed > 0 ? activeInjuryStats.matchdaysMissed : null,
    warnings: hasActiveSeasonPerformance ? input.seasonPerformance?.warnings ?? [] : [],
  };

  const archivedRows: PlayerDrawerHistoryRow[] = input.seasonHistory
    .filter((entry) => entry.seasonId !== input.gameState.season.id)
    .map((entry) => {
      const injuryStats = input.injuryBySeasonId?.get(entry.seasonId ?? "") ?? { injuriesCount: 0, matchdaysMissed: 0 };
      const disciplineValues = entry.disciplineValues ?? {};
      return {
      seasonId: entry.seasonId,
      seasonName: entry.seasonName,
      isActiveSeason: false,
      sourceLabel: "Season Snapshot",
      teamName: entry.teamName,
      teamCode: entry.teamCode,
      leagueTier: entry.leagueTier ?? null,
      teamTeile: entry.teamTeile ?? null,
      appearances: entry.appearances,
      averageFatigue:
        (entry.appearances ?? 0) > 0
          ? input.averageFatigueBySeasonId?.get(entry.seasonId ?? "") ?? null
          : null,
      totalPoints: entry.totalPoints,
      pow: resolveSeasonDisciplineAreaTotal(disciplineValues, "pow", entry.pow),
      spe: resolveSeasonDisciplineAreaTotal(disciplineValues, "spe", entry.spe),
      men: resolveSeasonDisciplineAreaTotal(disciplineValues, "men", entry.men),
      soc: resolveSeasonDisciplineAreaTotal(disciplineValues, "soc", entry.soc),
      disciplineValues,
      ovr: entry.ovr,
      ovrRank: entry.ovrRank,
      pps: entry.pps,
      ppsRank: entry.ppsRank,
      powRank: entry.powRank,
      speRank: entry.speRank,
      menRank: entry.menRank,
      socRank: entry.socRank,
      mvs: entry.mvs,
      mvsRank: entry.mvsRank,
      marketValue: entry.marketValue,
      marketValueBaselineDelta: entry.marketValueBaselineDelta,
      transferType: entry.transferType,
      transferFee: entry.transferFee,
      transferMarketValue: entry.transferMarketValue,
      transferDeltaToMarketValue: entry.transferDeltaToMarketValue,
      transferMarketValueFactor: entry.transferMarketValueFactor,
      projectedSellValue: entry.projectedSellValue,
      projectedSellFactor: entry.projectedSellFactor,
      projectedSellSourceLabel: entry.projectedSellSourceLabel,
      saleFactorRankInBracket: entry.saleFactorRankInBracket ?? null,
      saleFactorBracketSize: entry.saleFactorBracketSize ?? null,
      salary: entry.salary,
      contractLength: entry.contractLength,
      averageContribution: entry.averageContribution,
      averageFinalScore: entry.averageFinalScore,
      bestDisciplineLabel: entry.bestDisciplineLabel,
      injuriesCount: injuryStats.injuriesCount > 0 ? injuryStats.injuriesCount : null,
      matchdaysMissed: injuryStats.matchdaysMissed > 0 ? injuryStats.matchdaysMissed : null,
      warnings: entry.warnings,
    };
    });

  return mergePlayerHistoryRowsWithSeasonTimeline({
    rows: [activeSeasonRow, ...archivedRows],
    gameState: input.gameState,
    playerId: input.player.id,
    joinedSeasonId: input.rosterEntry?.joinedSeasonId ?? null,
  });
}

function buildTransferContext(gameState: GameState, playerId: string, rosterEntry: RosterEntry | null) {
  const lastTransfer = clampTransferHistoryToCurrentSeason(gameState)
    .filter((entry) => entry.playerId === playerId)
    .sort((left, right) => right.happenedAt.localeCompare(left.happenedAt, "de"))[0] ?? null;

  return {
    promisedRole: rosterEntry?.promisedRole ?? null,
    joinedSeasonId: rosterEntry?.joinedSeasonId ?? null,
    purchasePrice: rosterEntry?.purchasePrice ?? null,
    currentValue: rosterEntry?.currentValue ?? null,
    expectedSellValue: rosterEntry?.currentValue ?? rosterEntry?.purchasePrice ?? null,
    abloese: null as AbloeseAnzeige | null,
    lastTransfer: lastTransfer
      ? {
          transferType: lastTransfer.transferType,
          seasonLabel: lastTransfer.seasonLabel,
          matchdayId: lastTransfer.matchdayId ?? null,
          phase: lastTransfer.phase ?? null,
          fee: lastTransfer.fee ?? null,
          salary: lastTransfer.salary ?? null,
          happenedAt: lastTransfer.happenedAt,
          fromTeamId: lastTransfer.fromTeamId ?? null,
          toTeamId: lastTransfer.toTeamId ?? null,
        }
      : null,
  };
}

function buildTransferHistory(gameState: GameState, playerId: string) {
  return clampTransferHistoryToCurrentSeason(gameState)
    .filter((entry) => entry.playerId === playerId)
    .sort((left, right) => right.happenedAt.localeCompare(left.happenedAt, "de"))
    .map((entry) => ({ entry, klubs: wechselKlubs(gameState, entry) }))
    .map(({ entry, klubs }) => ({
      id: entry.id,
      playerId: entry.playerId,
      transferType: entry.transferType,
      seasonLabel: entry.seasonLabel,
      matchdayId: entry.matchdayId ?? null,
      phase: entry.phase ?? null,
      happenedAt: entry.happenedAt,
      fromTeamId: klubs.vonId,
      toTeamId: klubs.anId,
      fromTeamName: klubName(gameState, klubs.vonId),
      toTeamName: klubName(gameState, klubs.anId),
      fee: entry.fee ?? null,
      salary: entry.salary ?? null,
      marketValue: entry.marketValue ?? null,
      remainingContractLength: entry.remainingContractLength ?? null,
    }));
}

function getPlayerStrategyTokens(player: Player) {
  return [
    player.className,
    player.race,
    ...(player.subclasses ?? []),
    ...(player.traitsPositive ?? []),
    ...(player.traitsNegative ?? []),
  ]
    .map(normalizeTransfermarktToken)
    .filter(Boolean);
}

function countStrategyMatches(values: string[] | undefined, candidateTokens: string[]) {
  const normalizedValues = (values ?? []).map(normalizeTransfermarktToken).filter(Boolean);
  return normalizedValues.filter((token) =>
    candidateTokens.some((candidate) => candidate === token || candidate.includes(token) || token.includes(candidate)),
  ).length;
}

function matchesTrustHardNoGo(profile: TeamStrategyProfile | null, player: Player) {
  if (!profile || profile.hardNoGos.length === 0) {
    return false;
  }

  const tokens = getPlayerStrategyTokens(player);
  const normalizedRace = normalizeTransfermarktToken(player.race);
  return profile.hardNoGos.some((entry) => {
    const normalized = normalizeTransfermarktToken(entry);
    if (!normalized) {
      return false;
    }
    if (normalized.includes("nonhuman") && normalizedRace !== "human") {
      return true;
    }
    if (normalized.includes("human") && normalized.includes("anti") && normalizedRace === "human") {
      return true;
    }
    return tokens.some((token) => token === normalized || token.includes(normalized) || normalized.includes(token));
  });
}

function buildBoardTrust(input: {
  gameState: GameState;
  team: Team | null;
  player: Player;
  rosterEntry: RosterEntry | null;
  playerRating: PlayerRatingContractRow | null;
  economy: {
    marketValue: number | null;
    salary: number | null;
  };
  coreAxisRankMaps: ReturnType<typeof buildCoreAxisRankMaps>;
  rankPoolSize: number;
  seasonPerformance: ReturnType<typeof buildPlayerSeasonPerformance> | null;
}): PlayerDetailDrawerData["boardTrust"] {
  if (!input.team || !input.rosterEntry) {
    return null;
  }

  const identity = input.gameState.teamIdentities.find((entry) => entry.teamId === input.team?.teamId) ?? null;
  const profile = getTeamStrategyProfile(input.gameState, input.team.teamId);
  const tokens = getPlayerStrategyTokens(input.player);
  const preferredHits =
    countStrategyMatches(profile?.preferredRaces, [normalizeTransfermarktToken(input.player.race)]) +
    countStrategyMatches(profile?.preferredClasses, [normalizeTransfermarktToken(input.player.className)]) +
    countStrategyMatches(profile?.preferredTraits, tokens) +
    countStrategyMatches(profile?.preferredArchetypes, tokens);
  const avoidedHits =
    countStrategyMatches(profile?.avoidedRaces, [normalizeTransfermarktToken(input.player.race)]) +
    countStrategyMatches(profile?.avoidedClasses, [normalizeTransfermarktToken(input.player.className)]) +
    countStrategyMatches(profile?.dislikedTraits, tokens) +
    countStrategyMatches(profile?.avoidedArchetypes, tokens);
  const hardNoGoHit = matchesTrustHardNoGo(profile, input.player);
  const weakTeamFit = avoidedHits > preferredHits || hardNoGoHit;
  const axisCandidates = [
    {
      axis: "pow",
      value: achsenWert(input.player, "pow"),
      expectedAxisRank: input.coreAxisRankMaps.pow.get(input.player.id) ?? null,
      actualAxisPpsRank: input.playerRating?.ppPowRank ?? null,
    },
    {
      axis: "spe",
      value: achsenWert(input.player, "spe"),
      expectedAxisRank: input.coreAxisRankMaps.spe.get(input.player.id) ?? null,
      actualAxisPpsRank: input.playerRating?.ppSpeRank ?? null,
    },
    {
      axis: "men",
      value: achsenWert(input.player, "men"),
      expectedAxisRank: input.coreAxisRankMaps.men.get(input.player.id) ?? null,
      actualAxisPpsRank: input.playerRating?.ppMenRank ?? null,
    },
    {
      axis: "soc",
      value: achsenWert(input.player, "soc"),
      expectedAxisRank: input.coreAxisRankMaps.soc.get(input.player.id) ?? null,
      actualAxisPpsRank: input.playerRating?.ppSocRank ?? null,
    },
  ].sort((left, right) => (right.value ?? Number.NEGATIVE_INFINITY) - (left.value ?? Number.NEGATIVE_INFINITY))[0] ?? null;
  const assessment = assessPlayerBoardTrust({
    boardConfidence: identity?.boardConfidence ?? null,
    appearances: input.seasonPerformance?.appearances ?? 0,
    averageContribution: input.seasonPerformance?.averageContribution ?? null,
    averageFinalScore: input.seasonPerformance?.averageFinalScore ?? null,
    expectedPerformanceValue: input.playerRating?.ovrNormalized ?? input.player.rating ?? null,
    contractLength: input.rosterEntry.contractLength ?? null,
    salary: input.economy.salary,
    marketValue: input.economy.marketValue,
    purchasePrice: input.rosterEntry.purchasePrice ?? null,
    currentValue: input.rosterEntry.currentValue ?? null,
    ovrRank: input.playerRating?.ovrRank ?? null,
    actualPpsRank: input.playerRating?.ppsSeasonRank ?? null,
    actualMvsRank: input.playerRating?.mvsRank ?? null,
    expectedAxisRank: axisCandidates?.expectedAxisRank ?? null,
    actualAxisPpsRank: axisCandidates?.actualAxisPpsRank ?? null,
    rankPoolSize: input.rankPoolSize,
    weakTeamFit,
    hardNoGoHit,
  });

  return {
    ...assessment,
    sourceLabel:
      identity?.boardConfidence != null
        ? `Board Rating ${Math.round(identity.boardConfidence)}`
        : "Board Rating neutral",
  };
}

/** Deutsches Komma in Anzeigetexten mit Zahlen („Pot 4–5★ (P3.5★)“ -> „P3,5★“). */
function mitKomma(text: string | null | undefined): string | null {
  return text == null ? null : text.replace(/(\d)\.(\d)/g, "$1,$2");
}

export function buildPlayerDrawerDataFromGameState(input: {
  gameState: GameState;
  playerId: string;
  source: "sqlite" | "prisma";
  activePlayerId?: string | null;
  manageableTeamIds?: string[] | null;
  saveId?: string | null;
  liveRatingsById?: Map<string, PlayerRatingContractRow> | null;
  /** Siehe Feldkommentar an `PlayerDisciplineRankOverride`. */
  disciplineRankOverride?: PlayerDisciplineRankOverride | null;
  /**
   * Scouting-Nebel erzwingen (Liga-Draft-Overlay, 19.11.): ignoriert den globalen Entwickler-Schalter
   * `DEBUG_FORCE_PLAYER_VISIBILITY`, der sonst jeden Spieler exakt zeigt. Alle anderen Aufrufer lassen es weg.
   */
  fogErzwingen?: boolean;
}): PlayerDetailDrawerData | null {
  // AUSLANDS-DIREKTKAUF: ein Spieler im Ausland erscheint mit seinem Klub und Vertrag (Sicht nur zur Anzeige).
  // NACHFOLGER: ein Ehemaliger steht nicht mehr in `players`, seine Akte oeffnet sich trotzdem (nur zur Anzeige).
  input = { ...input, gameState: sichtFuerSpieler(mitEhemaligen(input.gameState), input.playerId) };
  const player = input.gameState.players.find((entry) => entry.id === input.playerId) ?? null;
  if (!player) {
    return null;
  }

  const rosterEntry = resolveRosterEntry(input.gameState.rosters, input.playerId, input.activePlayerId);
  const team = resolveTeam(input.gameState.teams, rosterEntry);
  const scoutingTeamId = input.manageableTeamIds?.[0] ?? null;
  // Scouting-Spannen (Stempel `scoutSpannen`, nur neue Spiele): fremde Spieler zeigen Spannen aus dem Attribut-Wissen, auch ohne Nebel-Schalter.
  // KARRIERE BEENDET: wer bis zuletzt bei uns war, den kennen wir genau (letzte Werte, keine Spannen und Fragezeichen).
  const ehemals = rosterEntry ? null : ehemaligerVon(input.gameState, input.playerId)?.teamId ?? null;
  const warUnserer = ehemals != null && (input.manageableTeamIds ?? []).includes(ehemals);
  const nurSpannen =
    !warUnserer && scoutSpannenAktivFuer(input.gameState) && scoutingTeamId != null && !(rosterEntry && (input.manageableTeamIds ?? []).includes(rosterEntry.teamId));
  const nebelErzwungen = (Boolean(input.fogErzwingen) && !warUnserer) || nurSpannen;
  const debugExakt = DEBUG_FORCE_PLAYER_VISIBILITY && !nebelErzwungen;
  const facilityScoutingLevel = scoutingTeamId
    ? getFacilityLevel(getTeamFacilityState(input.gameState, scoutingTeamId), "scouting_office")
    : 0;
  const effectiveScoutingLevel =
    scoutingTeamId != null
      ? getEffectiveScoutingLevel(input.gameState, scoutingTeamId, player.id)
      : facilityScoutingLevel;
  const scoutingLevel = effectiveScoutingLevel;
  // Glatt steigender Reveal-Fortschritt (0..100): max aus aktivem Scouting und dem
  // zeitbasierten Auto-Reveal (record.confidence). Damit man den Fortschritt pro
  // Spieltag sieht, statt nur in groben Level-Sprüngen.
  const revealConfidencePct =
    scoutingTeamId != null ? Math.round(getEffectiveRevealConfidence(input.gameState, scoutingTeamId, player.id)) : 0;
  const starSnapshot =
    scoutingLevel > 0
      ? buildPlayerStarScoutingSnapshot({
          gameState: input.gameState,
          player,
          saveId: input.gameState.season.id,
          scoutingLevel,
        })
      : null;
  const currentAxisStars =
    starSnapshot?.currentStars ??
    buildPlayerAxisStarProfile({
      gameState: input.gameState,
      player,
      disciplines: input.gameState.disciplines,
    });
  const attributeVisibility = warUnserer ? ("exact" as const) : resolveAttributeVisibility({
    teamId: rosterEntry?.teamId ?? team?.teamId ?? null,
    teamHumanControlled: team ? team.humanControlled !== false : null,
    manageableTeamIds: input.manageableTeamIds ?? null,
    scoutingLevel,
    isOnViewingTeamRoster: Boolean(rosterEntry && team?.teamId && rosterEntry.teamId === team.teamId),
    ignoreDebug: nebelErzwungen,
  });
  const scoutSpannen = nurSpannen ? baueDrawerScoutSpannen(input.gameState, scoutingTeamId!, player) : null;
  const traitView =
    attributeVisibility === "exact"
      ? {
          disclosure: null,
          visiblePositiveTraits: player.traitsPositive ?? [],
          visibleNegativeTraits: player.traitsNegative ?? [],
          hiddenPositiveTraitCount: 0,
          hiddenNegativeTraitCount: 0,
        }
      : getScoutedTraitView({
          traitsPositive: player.traitsPositive ?? [],
          traitsNegative: player.traitsNegative ?? [],
          scoutingLevel,
        });
  const seasonDerivations = getSeasonDerivations({
    gameState: input.gameState,
    saveId: input.saveId ?? `local:${input.gameState.season.id}`,
  });
  const seasonPerformance = seasonDerivations.performanceByPlayerId.get(player.id) ?? null;
  const playerRatingsById = mergePlayerRatingsById(input.liveRatingsById, seasonDerivations.ratingsById);
  const playerRating = buildPlayerRatingWithSeasonFallback(input.gameState, playerRatingsById.get(player.id) ?? null, player.id);
  const activePlayerIds = Array.from(new Set((input.gameState.rosters ?? []).map((entry) => entry.playerId).filter(Boolean)));
  const coreAxisRankMaps = buildCoreAxisRankMaps(
    input.gameState.players,
    rosterEntry ? activePlayerIds : null,
  );
  const disciplineGlobalRankMaps = buildDisciplineGlobalRankMaps(
    input.gameState,
    input.gameState.disciplines,
    seasonDerivations.ledger,
    rosterEntry ? activePlayerIds : null,
  );
  const axisRankContext = buildAxisRankContext({
    gameState: input.gameState,
    playerId: player.id,
    referenceSeasonId: seasonPerformance?.seasonId ?? input.gameState.season.id,
  });
  // Nur diesen einen Spieler rechnen: die ganze Liga fuer ein Profil kostete zwei Drittel der Ladezeit (24.12.).
  const economyCompare =
    buildPlayerEconomyCompareReport({ gameState: input.gameState, playerIds: [player.id], includeSummary: false })
      .players[0] ?? null;
  // T-023: economy wird direkt nach der Auflösung maskiert, sodass jede nachgelagerte
  // Verwendung (Output-Felder, historyRows, boardTrust-Input, transferContext) automatisch
  // die maskierte Fassung sieht.
  const economyVertrag = maskEconomyForVisibility(
    resolvePlayerEconomyContract({
      playerId: player.id,
      player,
      rosterEntry,
    }),
    attributeVisibility,
  );
  // MARKTWERT-MODELL (M3): im neuen Modell zeigt das Profil den Marktwert des Betrachters (fuer alle genau, auch fremde); sonst der Vertrag wie bisher.
  const economyMitMw = player.marktwertAnzeige ? { ...economyVertrag, marketValue: player.marktwertAnzeige.von } : economyVertrag;
  // AUSLANDS-DIREKTKAUF: was der Klub einst gezahlt hat, weiss niemand (sonst stuende dort der genaue Marktwert als Ersatz).
  const economy = rosterEntry && istAuslandKlubId(rosterEntry.teamId) ? { ...economyMitMw, purchasePrice: null, purchasePriceSource: "missing_source" as const } : economyMitMw;
  // Startdraft (Stempel `draftGehaltSpanne`): freie Spieler zeigen auch im Profil nur die Gehaltsspanne wie im Draft-Brett und in der Scout-Mappe.
  const draftGehalt =
    !rosterEntry && scoutingTeamId != null ? draftGehaltSpanneVon(input.gameState, scoutingTeamId, player, grundGehaltFuer(input.gameState, player) ?? 0) : null;
  // T-025: boardTrust ist eine interne AI-Bewertung (nutzt u. a. exakte marketValue/salary als
  // Input) und wird bei nicht-exakter Visibility komplett unterdrückt statt maskierter Werte
  // durchzureichen.
  const boardTrust =
    attributeVisibility === "exact"
      ? buildBoardTrust({
          gameState: input.gameState,
          team,
          player,
          rosterEntry,
          playerRating,
          economy: {
            marketValue: economy.marketValue,
            salary: economy.salary,
          },
          coreAxisRankMaps,
          rankPoolSize: playerRatingsById.size,
          seasonPerformance,
        })
      : null;
  const moraleAssessment = team && rosterEntry
    ? assessPlayerMorale({
        gameState: input.gameState,
        playerId: player.id,
        teamId: team.teamId,
        renewalSalaryPreview: player.economyAfterUpgradePreview?.renewalSalaryPreview ?? null,
      })
    : null;
  const playerDemands = team && rosterEntry ? buildPlayerDemands(input.gameState, player.id, team.teamId) : [];
  const seasonHistory = mergeSeasonHistoryWithTransferFallback(
    input.gameState,
    player,
    buildSeasonHistory(input.gameState, player.id, player),
  );
  const latestArchivedPerformance = findLatestArchivedPlayerPerformance(input.gameState, player.id);
  const injuryHistoryRows: PlayerDrawerInjuryHistoryRow[] = buildPlayerInjuryHistoryFromEvents({
    playerId: player.id,
    gameState: input.gameState,
    persistedHistory: player.injuryHistory,
  }).map((row) => ({
    ...row,
    // Der Verletzungswurf haengt am Spieltag, nicht an einer Disziplin. Den tatsaechlichen
    // Einsatz liefert die Einsatzliste desselben Spieltags — beim Lesen aufgeloest, damit
    // alte Spielstaende ohne Migration mitkommen.
    disciplines: resolveInjuryMatchdayDisciplines({
      gameState: input.gameState,
      teamId: row.teamId,
      playerId: player.id,
      matchdayId: row.matchdayId,
      seasonId: row.seasonId,
    }),
  })).map((row) => {
    const spanne = ausfallDauerFuer(input.gameState, { seasonId: row.seasonId, playerId: player.id, matchdayId: row.matchdayId, dauer: row.matchdaysMissed });
    return spanne.min === spanne.max ? row : { ...row, ausfallSpanne: spanne };
  });
  // Summen zählen eine laufende Verletzung nur bis heute, sonst verrät die Summe ihr Ende.
  const bisHeute = injuryHistoryRows.map((row) => ({
    ...row,
    matchdaysMissed: verpasstBisher(input.gameState, { seasonId: row.seasonId, playerId: player.id, matchdayId: row.matchdayId, dauer: row.matchdaysMissed }),
  }));
  const injurySummary = buildPlayerInjurySummary(bisHeute);
  const injuryBySeasonId = new Map(
    aggregatePlayerInjuryHistoryBySeason(bisHeute).map((entry) => [entry.seasonId, entry] as const),
  );
  const averageFatigueBySeasonId = buildPlayerAverageMatchdayFatigueBySeason(input.gameState, player.id);
  const historyRows = buildHistoryRows({
    gameState: input.gameState,
    player,
    rosterEntry,
    teamName: team?.name ?? null,
    teamCode: team?.shortCode ?? null,
    seasonPerformance,
    playerRating,
    playerRatingsById,
    saveId: input.saveId ?? null,
    marketValue: economy.marketValue,
    salary: economy.salary,
    contractLength: economy.contractLength,
    seasonHistory,
    injuryBySeasonId,
    averageFatigueBySeasonId,
  });
  const previousHistoryRow = historyRows.find((entry) => !entry.isActiveSeason) ?? null;
  const progressionForecast = buildPlayerProgressionForecast({
    gameState: input.gameState,
    player,
    playerRating,
    seasonPerformance,
    trainingModeByPlayerId: player.trainingMode ? { [player.id]: player.trainingMode } : null,
    currentXP: player.currentXP ?? 0,
    spentXP: player.spentXP ?? 0,
    lifetimeXP: player.lifetimeXP ?? null,
  });
  // T-024: der exakte Hidden-Score (Potenzial-Record) und der davon abgeleitete scoutPotential
  // werden bei nicht-exakter Visibility durch eine scoutingLevel-Bandbreite ersetzt.
  const maskedPotential = maskPotentialForVisibility({
    gameState: input.gameState,
    player,
    visibility: attributeVisibility,
    scoutingLevel,
    scoutPotential: progressionForecast.scoutPotential,
    ownedFacilityScoutingLevel: facilityScoutingLevel,
  });
  // Progressive-PO-Reveal auch für die "eigenen" Potential-Anzeigen (Achsen-PO-
  // Sterne, Achsen-Decke, Attribut-Ceilings, PO-Sterne im Header): Diese Felder
  // zeigen den exakten Hidden-PO als Sterne und werden – wie der exakte PO-Score –
  // erst ab scouting_office L5 freigegeben. Darunter bleibt nur das gebänderte
  // data.scoutPotential sichtbar. Für Fremdspieler ("scouted") greift die bestehende
  // Scouting-Reveal-Logik unverändert (potentialDisplay ist dort ohnehin null, die
  // PO-Sterne stammen aus dem scoutingLevel-gebänderten starSnapshot). CURRENT-Werte
  // (OVR, aktuelle Sterne, Attribute) bleiben in JEDEM Fall unberührt.
  // Debug-Sicht (DEBUG_FORCE_PLAYER_VISIBILITY) überbrückt auch die Attribut-Decken-
  // Freigabe, damit die per-Attribut-Max-Potenziale zum Prüfen sichtbar sind — sonst
  // hängt exaktes Potenzial am Scouting-Büro-Level ≥ 5 (frischer Save hat das nicht).
  // Sobald echter Fog-of-War zurückkommt, greift wieder das Facility-Gate.
  const revealExactOwnedPotential = !nurSpannen && (
    debugExakt ||
    (attributeVisibility === "exact" ? ownedPotentialRevealsExact(facilityScoutingLevel) : true));
  /**
   * DER NETTO-FORECAST DES PROFILS IST DERSELBE WIE IN DER TRAININGSLISTE.
   *
   * GEMELDET VON CHRIS: „Das was als Netto/Saison hier steht muss gleich sein mit dem forecast der
   * im spielerprofil drin steht - bitte prüfen was korrekt ist und nur eine Zahl ausweisen!"
   *
   * BEIDE SEITEN RIEFEN DIESELBE ENGINE — mit verschiedenen Eingaben. Die Trainingsliste
   * (`use-foundation-cross-tab-training.ts`) reicht zwei Dinge mit, die hier fehlten:
   *
   *  1. `route` — die saisonale Entwicklungsroute, damit der Signature-Shift real wirkt.
   *  2. `buildProjectedSeasonTrainingAccumulatorOverrides` — der Anti-Cheese-Blend aus Audit #6:
   *     die BEREITS GELAUFENEN Spieltage zaehlen mit ihrem tatsaechlich gelockten Modus, nur die
   *     Rest-Spieltage mit dem aktuell gewaehlten. Ohne ihn rechnet die Engine „ganze Saison in
   *     diesem Modus" — eine Zahl, die ab Spieltag 2 niemand mehr erreichen kann.
   *
   * Am Live-Abbild gemessen, und die Verteilung beweist die Ursache: an Spieltag 1
   * (`n90y4m`) weicht KEIN EINZIGER von 335 Spielern ab — da gibt es noch keine gelaufenen
   * Spieltage, also nichts zu mischen. An Spieltag 4 (`h0z7cl`) sind es 336 von 337 (im Mittel
   * 2,44 SP, bis 8,2), an Spieltag 10 im gemeldeten Save 278 von 336 (0,67 SP, bis 3,8). Die
   * Abweichung waechst also genau mit der Zahl der gelaufenen Spieltage.
   *
   * DIE LISTE IST DIE RICHTIGE, nicht das Profil: sie zeigt den real erreichbaren Saisonende-Wert.
   * Deshalb zieht das Profil hier nach — eine Groesse, eine Zahl, eine Quelle.
   */
  const seasonOrganicForecast =
    !nurSpannen && team && rosterEntry && (team.humanControlled !== false || DEBUG_FORCE_PLAYER_VISIBILITY)
      ? buildOrganicSeasonProgression({
          gameState: input.gameState,
          player,
          facilities: team ? getTeamFacilityState(input.gameState, team.teamId) : undefined,
          /**
           * DIESE ZWEI ARGUMENTE FEHLTEN — und daran hingen zwei verschiedene Zahlen fuer
           * dieselbe Sache.
           *
           * GEMELDET VON CHRIS (Ticket #40 / `dcut58`): „Das was als Netto/Saison hier steht muss
           * gleich sein mit dem forecast der im spielerprofil drin steht — bitte prüfen was
           * korrekt ist und nur eine Zahl ausweisen."
           *
           * Ohne den Accumulator-Override faellt die Rechnung auf
           * `TRAINING_SETPOINTS_BY_MODE[trainingMode]` zurueck und unterstellt „ganze Saison im
           * HEUTIGEN Modus" — statt der real gespielten Modus-Historie. Genau das Loch, gegen das
           * der Override gebaut wurde (Anti-Cheese, Audit #6).
           *
           * MASSSTAB IST DER SAISONENDE-APPLY, denn der bucht wirklich:
           * `season-end-xp-apply-service.ts` ruft dieselbe Funktion mit genau diesen beiden
           * Argumenten. Die Trainingsseite tat es schon, das Profil nicht — deshalb zieht das
           * Profil nach und nicht umgekehrt.
           *
           * ZWEI UNABHAENGIGE MESSUNGEN, beide hier festgehalten, weil sie sich stuetzen: einzeln
           * bis 2,2 SP fuer denselben Spieler (Kaela Stormshield: Profil 3,1, Trainingsseite 5,3);
           * ueber fuenf Live-Spielstaende verteilt sich die Abweichung genau nach der Zahl der
           * GELAUFENEN Spieltage — an Spieltag 1 keiner von 335, an Spieltag 4 dagegen 336 von
           * 337 (bis 8,2 SP). Das schliesst jede andere Erklaerung aus.
           */
          route: progressionForecast?.developmentRoute ?? null,
          ...buildProjectedSeasonTrainingAccumulatorOverrides({
            gameState: input.gameState,
            player,
            // Derselbe Rueckfall wie in der Trainingsliste (`player.trainingMode ?? "mittel"`) —
            // ein anderer Standard hier waere genau die naechste Abweichung. Den Entwurfsmodus
            // aus der Liste kennt das Profil nicht; es zeigt den gespeicherten Stand.
            draftMode: player.trainingMode ?? "mittel",
          }),
        })
      : null;
  const developmentLevelup = buildPlayerDevelopmentLevelupModel({
    gameState: input.gameState,
    player,
    forecast: progressionForecast,
    teamId: team?.teamId ?? null,
    profile: team?.teamId ? getTeamStrategyProfile(input.gameState, team.teamId) : null,
    potentialRecord: input.gameState.playerPotential?.find((entry) => entry.playerId === player.id) ?? null,
  });
  const normalizedAttributes = normalizePlayerAttributes(player);
  const projectedClassPreview = normalizedAttributes
    ? buildProjectedClassPreview(normalizedAttributes, player.className, input.gameState.seasonState.adminBalancingConfig)
    : null;
  const potentialDisplay =
    !nurSpannen && team && team.humanControlled !== false
      ? buildPlayerPotentialDisplaySnapshot({
          gameState: input.gameState,
          player,
          saveId: input.gameState.season.id,
        })
      : null;
  const progressionEvents = [...(input.gameState.playerProgressionEvents ?? [])]
    .filter((event) => event.playerId === player.id)
    .sort((left, right) => right.timestamp.localeCompare(left.timestamp, "de"))
    .map((event) => ({
      eventId: event.eventId,
      seasonId: event.seasonId,
      timestamp: event.timestamp,
      source: event.source,
      upgrades: event.upgrades.map((upgrade) => ({
        attribute: upgrade.attribute,
        fromValue: upgrade.fromValue,
        toValue: upgrade.toValue,
        cost: upgrade.cost,
      })),
    }));
  const rawProgressionEvents = (input.gameState.playerProgressionEvents ?? []).filter((event) => event.playerId === player.id);
  const baseline = input.gameState.playerBaselines?.find((entry) => entry.playerId === player.id) as
    | (NonNullable<GameState["playerBaselines"]>[number] & { attributSumme?: number })
    | undefined;
  const baselineAttributes = baseline?.attributes ?? null;
  const attributeHistoryRows = buildPlayerAttributeHistoryRows({
    seasonAnchors: historyRows.map((row) => ({
      seasonId: row.seasonId,
      seasonName: row.seasonName,
      isActiveSeason: row.isActiveSeason,
    })),
    progressionEvents: rawProgressionEvents.filter((event) => event.source === "organic_season_progression"),
    baselineAttributes,
    currentAttributes: player.attributeSheetStats ?? null,
  });
  const trainingHistoryRows = buildPlayerTrainingHistoryRows({
    progressionEvents: rawProgressionEvents,
    // Im Browser fehlen die Startattribute, dort fährt nur ihre Summe mit.
    baselineAttributes: baselineAttributes ?? (baseline?.attributSumme != null ? { summe: baseline.attributSumme } : null),
    // Potenzial-Drift je Saison sichtbar machen — derselbe Record, aus dem auch PO-Sterne und
    // Attribut-Decken kommen (eine Quelle, siehe `resolvePlayerPotentialScoreFromGameState`).
    potentialRecord: resolvePlayerPotentialRecordFromGameState({ gameState: input.gameState, playerId: player.id }),
    classHistory: player.classHistory ?? [],
    organicSnapshot: player.lastOrganicProgression ?? null,
    currentTrainingClass: player.trainingClass ?? player.className ?? null,
    currentTrainingMode: player.trainingMode ?? null,
  });
  // Kumulierte Saison-Forecast — nur für eigene Spieler (dieselbe Sichtbarkeitsregel wie
  // seasonOrganicForecast), da sie die volle organische Progression projiziert.
  const seasonTrainingForecast =
    !nurSpannen && team && rosterEntry && (team.humanControlled !== false || DEBUG_FORCE_PLAYER_VISIBILITY)
      ? buildPlayerSeasonTrainingForecast({
          gameState: input.gameState,
          player,
          facilities: team ? getTeamFacilityState(input.gameState, team.teamId) : undefined,
        })
      : null;
  // Herkunft des Zuwachses (21.12.): gleiche Sichtbarkeit wie die Saison-Prognose, eigene Rechnung mit dem Ziel der Buchung.
  const saisonBild = !nurSpannen && team && rosterEntry && (team.humanControlled !== false || DEBUG_FORCE_PLAYER_VISIBILITY) ? saisonBildFuerSpieler(input.gameState, player.id) : null;
  const zuwachsQuellen = saisonBild?.prognose ?? null;
  // Was der Attribut-Forecast in den DISZIPLINEN bedeutet. Haengt am selben Sichtbarkeitsgatter
  // wie `seasonTrainingForecast` — ohne Forecast gibt es hier nichts zu uebersetzen.
  const disciplineTrainingForecast = buildPlayerDisciplineTrainingForecast({
    gameState: input.gameState,
    player,
    forecast: seasonTrainingForecast,
  });
  const playerTeamId = rosterEntry?.teamId ?? team?.teamId ?? "";
  const availability = getPlayerAvailabilityView(
    input.gameState,
    player.id,
    playerTeamId,
    input.gameState.matchdayState.matchdayId,
  );
  const recovery = playerTeamId ? calculateTeamRecovery(input.gameState, playerTeamId) : null;
  const injuryRiskBand = getInjuryRiskBand(availability.fatigue ?? player.fatigue ?? 0, verletzungsQuoteWirksam(input.gameState, input.gameState.matchdayState.matchdayId));
  const performancePenaltyPercent = getFatiguePerformancePenaltyPercent(availability.fatigue ?? player.fatigue ?? 0);
  // Vorgezogen (statt inline im Return-Objekt), damit `buildAxisCards` die
  // All-Time-PPs je Achse aus denselben Diszi-Werten summieren kann, die
  // auch die Achsen-KPI-Karten/Disziplinen-Mini-Bars im Player-Profil
  // speisen — keine zweite Datenquelle.
  const disciplineValues = scoutSpannen
    ? maskiereDisziplinenFuerSpannen(
        buildDisciplineValuesFromPlayer(
          player,
          input.gameState.disciplines,
          seasonPerformance,
          latestArchivedPerformance,
          input.gameState,
          disciplineGlobalRankMaps,
          input.disciplineRankOverride,
        ),
        scoutSpannen,
      )
    : attributeVisibility === "scouted" && !debugExakt
      ? buildScoutedDisciplineValuesFromPlayer({
          gameState: input.gameState,
          player,
          scoutingLevel,
          topN: 5,
        })
      : buildDisciplineValuesFromPlayer(
          player,
          input.gameState.disciplines,
          seasonPerformance,
          latestArchivedPerformance,
          input.gameState,
          disciplineGlobalRankMaps,
          input.disciplineRankOverride,
        );

  const nachfolge = nachfolgeVerweise(input.gameState, player.id);
  return {
    playerId: player.id,
    nachfolge,
    activePlayerId: rosterEntry?.id ?? null,
    source: input.source,
    sourceLabel: getSourceLabel(input.source),
    name: player.name,
    portraitUrl: getPlayerPortraitBrowserUrl(player.id, player.portraitUrl ?? null, player.portraitPath ?? null),
    flavorDe: player.flavorDe?.trim() || null,
    teamId: team?.teamId ?? null,
    teamName: team?.name ?? (nachfolge?.karriereEnde ? "Karriere beendet" : null),
    teamCode: team?.shortCode ?? null,
    teamHumanControlled: team ? team.humanControlled !== false : null,
    transferStatus: rosterEntry ? "Active Player" : "Free Agent",
    className: player.className ?? null,
    trainingClass: player.trainingClass ?? player.className ?? null,
    trainingMode: player.trainingMode ?? null,
    race: player.race ?? null,
    gender: player.gender ?? null,
    subclasses: player.subclasses ?? [],
    traitsPositive: traitView.visiblePositiveTraits,
    traitsNegative: traitView.visibleNegativeTraits,
    scoutingLevel,
    effectiveScoutingLevel,
    revealConfidencePct,
    axisStarsDisplay: nurSpannen ? null : starSnapshot?.revealedCurrentStars.displayLabel ?? null,
    potentialStarsDisplay: revealExactOwnedPotential
      ? mitKomma(starSnapshot?.revealedPotentialStars.displayLabel)
      : null,
    potentialGapStars: revealExactOwnedPotential ? starSnapshot?.potentialGap ?? null : null,
    potentialOverallStars:
      revealExactOwnedPotential && potentialDisplay?.potentialOverallStars != null
        ? clampPotentialOverallToCurrent(
            currentAxisStars.overall,
            potentialDisplay.potentialOverallStars,
          )
        : null,
    currentOverallStars: nurSpannen
      ? null
      : starSnapshot?.revealedCurrentStars.overall ?? currentAxisStars.overall ?? null,
    potentialOverallDelta: revealExactOwnedPotential ? potentialDisplay?.potentialOverallDelta ?? null : null,
    potentialOverallDeltaSourceLabel: revealExactOwnedPotential
      ? potentialDisplay?.potentialOverallDeltaSourceLabel ?? null
      : null,
    potentialAxisStatus: revealExactOwnedPotential ? potentialDisplay?.potentialAxisStatus ?? [] : [],
    attributeCeilingPreview: revealExactOwnedPotential ? potentialDisplay?.attributeCeilingPreview ?? [] : [],
    trainingRouteImpact: revealExactOwnedPotential ? potentialDisplay?.trainingRouteImpact ?? null : null,
    scoutingDisclosure: traitView.disclosure,
    hiddenPositiveTraitCount: traitView.hiddenPositiveTraitCount,
    hiddenNegativeTraitCount: traitView.hiddenNegativeTraitCount,
    preferredDisciplineIdsVisible: attributeVisibility === "exact" || Boolean(traitView.disclosure?.preferredDisciplinesVisible),
    pow: nurSpannen && SCOUT_ACHSEN_MIT_SPANNE ? null : achsenWert(player, "pow"),
    spe: nurSpannen && SCOUT_ACHSEN_MIT_SPANNE ? null : achsenWert(player, "spe"),
    men: nurSpannen && SCOUT_ACHSEN_MIT_SPANNE ? null : achsenWert(player, "men"),
    soc: nurSpannen && SCOUT_ACHSEN_MIT_SPANNE ? null : achsenWert(player, "soc"),
    scoutSpannen,
    ovr: nurSpannen ? null : playerRating?.ovrNormalized ?? null,
    ovrRank: nurSpannen ? null : playerRating?.ovrRank ?? null,
    ovrDelta: nurSpannen ? null : buildMetricDelta(playerRating?.ovrNormalized ?? null, previousHistoryRow?.ovr ?? null),
    ovrDeltaSourceLabel: previousHistoryRow?.ovr != null ? `Vergleich zu ${previousHistoryRow.seasonName}` : null,
    ovrSourceLabel:
      playerRating?.sourceStatus.normalizedOvr === "ready"
        ? "Pool-normalisiert aus rating"
        : playerRating?.sourceStatus.normalizedOvr === "pool_no_spread"
          ? "OVR blockiert: ovr_pool_no_spread"
          : "OVR blockiert: ovr_raw_source_missing",
    pps: playerRating?.ppsSeason ?? seasonPerformance?.totalPoints ?? null,
    ppsRank: playerRating?.ppsSeasonRank ?? null,
    ppsDelta: buildMetricDelta(playerRating?.ppsSeason ?? null, previousHistoryRow?.pps ?? null),
    ppsDeltaSourceLabel: previousHistoryRow?.pps != null ? `Vergleich zu ${previousHistoryRow.seasonName}` : null,
    ppsRating: playerRating?.ratingPps ?? null,
    ppsSourceLabel:
      playerRating?.sourceStatus.ppsSeason === "ready"
        ? "Season PPs aus gespeicherten Results"
        : "Keine gespeicherten Season-PPs",
    mvs: playerRating?.mvs ?? null,
    mvsRank: playerRating?.mvsRank ?? null,
    mvsDelta: buildMetricDelta(playerRating?.mvs ?? null, previousHistoryRow?.mvs ?? null),
    mvsDeltaSourceLabel: previousHistoryRow?.mvs != null ? `Vergleich zu ${previousHistoryRow.seasonName}` : null,
    mvsSourceLabel:
      playerRating?.sourceStatus.mvs === "ready"
        ? "MVS aus Retool-Season-Rankpunkten, Clutch, Vielseitigkeit und Einsaetzen"
        : "Keine belegte MVS-Quelle",
    marketValue: economy.marketValue,
    marktwertSpanne: player.marktwertAnzeige ?? null,
    marktwertVerlauf: player.marktwertVerlauf ?? null,
    marketValueSource: economy.marketValueSource,
    // AKTUELLES Saison-Gehalt zuerst (`economy.salary`, aus dem Kader-Eintrag
    // aufgelöst), Jahres-/Nominalwert (`annualSalary`) nur als Fallback —
    // exakt dieselbe Priorität wie `getRosterEntryDisplaySalary` in der
    // Spieler-Tabelle/History. Vorher stand `annualSalary` (z. B. konstante
    // 60 bei geformten Verträgen) vorne, was Drawer UND den neuen Hero-Chip
    // falsch (bzw. per Kontext-Fallback "—") anzeigen ließ.
    salary: draftGehalt ? null : economy.salary ?? economy.annualSalary,
    gehaltSpanne: draftGehalt,
    salarySource: economy.salarySource,
    normalSalary: draftGehalt ? null : economy.expectedSalary ?? getSeasonZeroEconomyForPlayer(input.gameState, player.id)?.salary ?? null,
    normalSalarySource:
      economy.expectedSalary != null
        ? "calculated_expected"
        : getSeasonZeroEconomyForPlayer(input.gameState, player.id)?.salary != null
          ? "season_0_baseline"
          : "calculated_expected",
    ausland: rosterEntry && istAuslandKlubId(rosterEntry.teamId) ? { saison: weltSpielerStand(input.gameState, player.id) } : null,
    purchasePrice: economy.purchasePrice,
    purchasePriceSource: economy.purchasePriceSource,
    contractLength: economy.contractLength,
    contractLengthSource: economy.contractLengthSource,
    contractShape: rosterEntry?.contractShape ?? "balanced",
    yearlySalarySchedule: rosterEntry ? jahresplanMitSaisonLabels(rosterEntry.yearlySalarySchedule, rosterEntry, input.gameState) : [],
    isImportedEconomy: economy.isImportedEconomy,
    economyStatus: economy.economyStatus,
    economyCompare,
    boardTrust,
    morale: moraleAssessment
      ? {
          morale: moraleAssessment.morale,
          visibleMood: moraleAssessment.visibleMood,
          smiley: moraleAssessment.smiley,
          moodLabel: moraleAssessment.moodLabel,
          contractIntent: moraleAssessment.contractIntent,
          salaryModifier: moraleAssessment.moraleSalaryModifier,
          contractLengthLimit: moraleAssessment.moraleContractLengthLimit,
          renewalRisk: moraleAssessment.moraleRenewalRisk,
          reasons: moraleAssessment.reasons,
          suggestedActions: moraleAssessment.suggestedActions,
          warnings: moraleAssessment.warnings,
          source: moraleAssessment.source,
        }
      : null,
    demands: playerDemands.map((demand) => ({
      demandId: demand.demandId,
      label: demand.label,
      detail: demand.detail,
      type: demand.type,
      targetDisciplineName: demand.targetDisciplineName ?? null,
      targetValue: demand.targetValue ?? null,
      status: demand.status,
      priority: demand.priority,
      moraleReward: demand.moraleReward,
      moralePenalty: demand.moralePenalty,
    })),
    progressionEconomyPreview: player.economyAfterUpgradePreview
      ? {
          marketValuePreview: player.economyAfterUpgradePreview.marketValuePreview,
          currentContractSalary: player.economyAfterUpgradePreview.currentContractSalary,
          renewalSalaryPreview: player.economyAfterUpgradePreview.renewalSalaryPreview,
          salaryExpectation: player.economyAfterUpgradePreview.salaryExpectation,
          ovrPreview: player.economyAfterUpgradePreview.ovrPreview,
          mvsUnchanged: player.economyAfterUpgradePreview.mvsUnchanged,
          warningLevel: player.economyAfterUpgradePreview.warningLevel ?? null,
          marketValueWarnings: player.economyAfterUpgradePreview.marketValueWarnings ?? [],
          salaryWarnings: player.economyAfterUpgradePreview.salaryWarnings ?? [],
          updatedAt: player.economyAfterUpgradePreview.updatedAt,
        }
      : null,
    fatigue: availability.fatigue ?? player.fatigue ?? null,
    fatigueVerlauf: baueBelastungsVerlauf(input.gameState, player.id),
    availability: {
      injuryStatus: availability.injuryStatus,
      injuryUntilMatchday: availability.injuryUntilMatchday ?? null,
      injuryRiskPercent: injuryRiskBand.riskPercent,
      injuryRiskBand: injuryRiskBand.label,
      injuryRiskLabel: injuryRiskBand.uiLabel,
      performancePenaltyPercent,
      isUnavailable: availability.isUnavailable,
      blocker: availability.blocker,
      ...(availability.gesperrt ? { gesperrt: availability.gesperrt } : {}),
      lastRoll: availability.injuryRiskLastRoll
        ? {
            fatigueBefore: availability.injuryRiskLastRoll.fatigueBefore,
            riskPercent: availability.injuryRiskLastRoll.riskPercent,
            roll: availability.injuryRiskLastRoll.roll,
            result: availability.injuryRiskLastRoll.result,
            source: availability.injuryRiskLastRoll.source,
          }
        : null,
      normalRecovery: recovery?.normalRecovery ?? null,
      injuryRecovery: recovery?.injuryRecovery ?? null,
      injuryHistory: injuryHistoryRows,
    },
    injurySummary,
    injuryHistoryRows,
    form: player.form ?? null,
    potential: maskedPotential.potential,
    // Anzeige auf Deutsch: „4,2 Sterne“ statt „4.2 Sterne“ (nur der Text, gerechnet wird mit `scoutRating`).
    // Unter den Scouting-Spannen steht das Potenzial nur als Spanne (`scoutSpannen.potenzial`), die alte Bandbreite verriete die Mitte.
    scoutPotential: !nurSpannen && maskedPotential.scoutPotential
      ? { ...maskedPotential.scoutPotential, starRating: mitKomma(maskedPotential.scoutPotential.starRating) ?? "-" }
      : null,
    developmentInsight: nurSpannen ? null : buildPlayerDevelopmentInsight({
      gameState: input.gameState,
      player,
      currentRating: progressionForecast.currentAbilityRating,
      performanceRating: playerRating?.ratingPps ?? playerRating?.ppsSeason ?? null,
    scoutPotential: progressionForecast.scoutPotential,
    }),
    organicProgression: player.lastOrganicProgression ?? null,
    classHistory: player.classHistory ?? [],
    attributeVisibility,
    attributeStats: scoutSpannen
      ? buildSpannenAttributeStats(input.gameState, player, scoutSpannen, scoutingTeamId!)
      : applyOrganicAttributeFallback(
          buildAttributeStats(player, attributeVisibility, scoutingLevel, {
            saveId: getGameStateScoutingSeed(input.gameState),
            playerId: player.id,
          }),
          seasonOrganicForecast?.attributesBefore,
        ),
    baselineAttributeDeltas: buildBaselineAttributeDeltas(player, input.gameState, progressionEvents),
    saisonStartAttribute: baueSaisonStartAttribute(player, input.gameState),
    axisCards: maskAxisCardsForVisibility(
      buildAxisCards({
        player,
        playerRating,
        seasonPerformance,
        coreAxisRankMaps,
        axisRankContext,
        disciplineValues,
      }),
      attributeVisibility,
      { preserveCoreStats: !rosterEntry && attributeVisibility === "scouted" && !(nurSpannen && SCOUT_ACHSEN_MIT_SPANNE) },
    ),
    disciplineValues,
    progressionForecast,
    projectedClassPreview,
    seasonOrganicForecast,
    developmentLevelup,
    progressionEvents,
    trainingHistoryRows,
    attributeHistoryRows,
    seasonTrainingForecast,
    zuwachsQuellen,
    zuwachsQuellenGebucht: saisonBild?.gebucht ?? null,
    attributeEnde: saisonBild?.attributeEnde ?? null,
    disciplineTrainingForecast,
    seasonPerformance,
    transferContext: {
      ...buildTransferContext(input.gameState, player.id, rosterEntry),
      purchasePrice: economy.purchasePrice,
      currentValue: economy.marketValue,
      // Eigener Spieler: derselbe Verkaufspreis (VK) wie auf Karte, Liste und Vertragsseite, aus EINER Rechenstelle. Fremde zeigen nur den Marktwert.
      expectedSellValue:
        rosterEntry && team?.teamId && rosterEntry.teamId === team.teamId
          ? (buildExpectedSellValueForRosterEntry(input.gameState, player, rosterEntry)?.grossSalePrice ?? economy.marketValue)
          : economy.marketValue,
      // Richtpreis der Ablöse (P1a). `team` ist der Verein des Spielers, die Zeile steht also auch bei Fremden; im Marktwert-Nebel darum als Spanne.
      abloese:
        rosterEntry && team?.teamId && rosterEntry.teamId === team.teamId
          ? abloeseImNebel(abloeseAnzeige(abloeseFuer(input.gameState, player, rosterEntry), vertragsEndSaison(input.gameState, rosterEntry)), player.marktwertAnzeige)
          : null,
    },
    transferHistory: buildTransferHistory(input.gameState, player.id),
    seasonHistory,
    historyRows,
    seasonAwards: buildPlayerSeasonAwards(input.gameState, player.id),
    ovrLigaVerlauf: buildOvrLigaVerlauf(input.gameState, player.id),
    support: buildPlayerSupport(input.gameState, player.id),
    karten: kartenSichtVon(input.gameState, player.id, input.gameState.matchdayState?.matchdayId ?? null),
    ratingWarnings: playerRating?.warnings ?? [],
  };
}

export function buildPlayerDrawerDataFromLegacyContext(input: {
  context: LegacyLineupLoadedContext;
  playerId: string;
  source: "sqlite" | "prisma";
  activePlayerId?: string | null;
  playerCatalogById?: Map<string, Player>;
  // T-026: optional, damit Aufrufer außerhalb des eigenen Team-Kontexts (Scouting fremder
  // Teams) dieselbe manageableTeamIds-gestützte Visibility-Auflösung nutzen können wie der
  // gameState-Hauptpfad. Ohne Angabe verhält es sich wie bisher (context.team gilt als
  // verwaltbar), da diese Funktion historisch nur für die eigene Lineup-Ansicht genutzt wird.
  manageableTeamIds?: string[] | null;
}): PlayerDetailDrawerData | null {
  const catalogPlayer = input.playerCatalogById?.get(input.playerId) ?? null;
  const rosterPlayer = input.context.rosterPlayers.find((entry) => entry.id === input.playerId) ?? null;
  if (!catalogPlayer && !rosterPlayer) {
    return null;
  }

  const activePlayer = input.context.activePlayers.find((entry) =>
    input.activePlayerId ? entry.id === input.activePlayerId : entry.playerId === input.playerId,
  ) ?? null;
  // T-026: dieselbe resolveAttributeVisibility()-Logik wie buildPlayerDrawerDataFromGameState
  // statt einer eigenen, nur ans Debug-Flag gekoppelten Ad-hoc-Bedingung. Der Debug-Kurzschluss
  // (DEBUG_FORCE_PLAYER_VISIBILITY -> "exact") lebt zentral in resolveAttributeVisibility.
  const attributeVisibility: AttributeVisibility = resolveAttributeVisibility({
    teamId: input.context.team.id,
    teamHumanControlled: (input.context.team as { humanControlled?: boolean }).humanControlled !== false,
    manageableTeamIds: input.manageableTeamIds ?? [input.context.team.id],
    scoutingLevel: null,
    isOnViewingTeamRoster: Boolean(activePlayer),
  });
  const playerCatalog = input.playerCatalogById ? [...input.playerCatalogById.values()] : catalogPlayer ? [catalogPlayer] : [];
  const activePlayerIds = Array.from(new Set(input.context.activePlayers.map((entry) => entry.playerId).filter(Boolean)));
  const coreAxisRankMaps = buildCoreAxisRankMaps(playerCatalog, activePlayerIds);
  const playerRating = buildPlayerRatingContractRows({
    players: playerCatalog,
    normalizationPoolPlayerIds: activePlayerIds,
    rankPoolPlayerIds: activePlayerIds,
  }).find((entry) => entry.playerId === input.playerId) ?? null;
  // T-023: dieselbe zentrale Maskierung wie im gameState-Hauptpfad.
  const economyVertrag = maskEconomyForVisibility(
    resolvePlayerEconomyContract({
      playerId: input.playerId,
      player: catalogPlayer,
      rosterEntry: activePlayer
        ? {
            salary: activePlayer.salary ?? null,
            purchasePrice: null,
            currentValue: activePlayer.marketValue ?? null,
            contractLength: activePlayer.contractLength ?? null,
          }
        : null,
    }),
    attributeVisibility,
  );
  const economy = catalogPlayer?.marktwertAnzeige ? { ...economyVertrag, marketValue: catalogPlayer.marktwertAnzeige.von } : economyVertrag;

  const disciplineValues = catalogPlayer
    ? buildDisciplineValuesFromPlayer(catalogPlayer, input.context.disciplines)
    : input.context.disciplineScores
        .filter((entry) => entry.playerId === input.playerId)
        .map((entry) => {
          const discipline = input.context.disciplines.find((candidate) => candidate.id === entry.disciplineId) ?? null;
          return {
            id: entry.disciplineId,
            label: discipline?.name ?? entry.disciplineId,
            category: discipline?.category ?? "power",
            value: entry.score,
            seasonPoints: null,
            seasonPointsRank: null,
            seasonAppearances: null,
            allTimePoints: null,
            allTimePointsRank: null,
            allTimeAppearances: null,
            currentSeasonMutatorPps: null,
            slotLabels: [],
            lastSeasonPoints: null,
            lastSeasonAppearances: null,
            lastSeasonId: null,
            upgradeDelta: null,
            lastSeasonDisciplineValues: null,
            currentDisciplineValues: entry.score,
            disciplineDelta: null,
            playerCount: (discipline as { playerCount?: number | null } | null)?.playerCount ?? null,
            // Kein GameState in diesem Zweig (reiner Katalog-Fallback ohne Saisonbezug) -- hier
            // gibt es kein Saison-Vorkommen zum Anzeigen, nur den Katalogwert als Text.
            playerCountLabel:
              (discipline as { playerCount?: number | null } | null)?.playerCount != null
                ? String((discipline as { playerCount?: number | null } | null)?.playerCount)
                : null,
          };
        })
        .sort((left, right) => (right.value ?? Number.NEGATIVE_INFINITY) - (left.value ?? Number.NEGATIVE_INFINITY))
        .map((entry, index) => ({
          ...entry,
          rank: entry.value == null ? null : index + 1,
        }));
  const axisCards =
    catalogPlayer && playerCatalog.length > 0
      ? buildAxisCards({
          player: catalogPlayer,
          playerRating,
          coreAxisRankMaps,
          disciplineValues,
        })
      : [
          {
            id: "pow",
            label: "POW",
            tone: "power",
            value: achsenWert(rosterPlayer, "pow"),
            valueRank: null,
            seasonPoints: null,
            seasonPointsRank: null,
            previousSeasonPointsRank: null,
            allTimePoints: null,
          },
          {
            id: "spe",
            label: "SPE",
            tone: "speed",
            value: achsenWert(rosterPlayer, "spe"),
            valueRank: null,
            seasonPoints: null,
            seasonPointsRank: null,
            previousSeasonPointsRank: null,
            allTimePoints: null,
          },
          {
            id: "men",
            label: "MEN",
            tone: "mental",
            value: achsenWert(rosterPlayer, "men"),
            valueRank: null,
            seasonPoints: null,
            seasonPointsRank: null,
            previousSeasonPointsRank: null,
            allTimePoints: null,
          },
          {
            id: "soc",
            label: "SOC",
            tone: "social",
            value: achsenWert(rosterPlayer, "soc"),
            valueRank: null,
            seasonPoints: null,
            seasonPointsRank: null,
            previousSeasonPointsRank: null,
            allTimePoints: null,
          },
        ] satisfies PlayerDrawerAxisCard[];
  const historyRows: PlayerDrawerHistoryRow[] = [
    {
      seasonId: input.context.matchday.id ?? null,
      seasonName: input.context.matchday.id ?? "Kontext",
      isActiveSeason: true,
      sourceLabel: "Lineup-Kontext",
      teamName: input.context.team.name,
      teamCode: input.context.team.shortCode,
      appearances: null,
      averageFatigue: null,
      totalPoints: null,
      pow: null,
      spe: null,
      men: null,
      soc: null,
      disciplineValues: {},
      ovr: playerRating?.ovrNormalized ?? null,
      ovrRank: playerRating?.ovrRank ?? null,
      pps: null,
      ppsRank: null,
      powRank: null,
      speRank: null,
      menRank: null,
      socRank: null,
      mvs: playerRating?.mvs ?? null,
      mvsRank: playerRating?.mvsRank ?? null,
      marketValue: economy.marketValue,
      marketValueBaselineDelta: getPlayerSeasonZeroMarketValueDelta({
        player: catalogPlayer,
        gameState: input.context.gameState,
        currentMarketValue: economy.marketValue,
      }),
      transferType: null,
      transferFee: null,
      transferMarketValue: null,
      transferDeltaToMarketValue: null,
      transferMarketValueFactor: null,
      projectedSellValue: null,
      projectedSellFactor: null,
      projectedSellSourceLabel: null,
      saleFactorRankInBracket: null,
      saleFactorBracketSize: null,
      salary: economy.salary,
      contractLength: economy.contractLength,
      averageContribution: null,
      averageFinalScore: null,
      bestDisciplineLabel: disciplineValues[0]?.label ?? null,
      injuriesCount: null,
      matchdaysMissed: null,
      warnings: [],
    },
  ];

  const detailPlayer = catalogPlayer;
  const legacyTraitView =
    attributeVisibility === "exact"
      ? {
          disclosure: null,
          visiblePositiveTraits: catalogPlayer?.traitsPositive ?? rosterPlayer?.traitsPositive ?? [],
          visibleNegativeTraits: catalogPlayer?.traitsNegative ?? rosterPlayer?.traitsNegative ?? [],
          hiddenPositiveTraitCount: 0,
          hiddenNegativeTraitCount: 0,
        }
      : getScoutedTraitView({
          traitsPositive: catalogPlayer?.traitsPositive ?? rosterPlayer?.traitsPositive ?? [],
          traitsNegative: catalogPlayer?.traitsNegative ?? rosterPlayer?.traitsNegative ?? [],
          scoutingLevel: 0,
        });

  return {
    /**
     * AUCH IM ARENA-DRAWER — Chris: „auch in den drawern der arena sollen die awards dann
     * auftauchen".
     *
     * Dieser Pfad baut die Spielerkarte aus dem Aufstellungs-Kontext (Einsatzliste, Arena), nicht
     * aus dem `gameState`-Hauptpfad. Der Kontext traegt den Spielstand mit
     * (`context.gameState`) — fehlt er, gibt es schlicht keine Auszeichnungen statt einer
     * erfundenen leeren Liste.
     */
    seasonAwards: input.context.gameState
      ? buildPlayerSeasonAwards(input.context.gameState, input.playerId)
      : [],
    playerId: input.playerId,
    activePlayerId: activePlayer?.id ?? null,
    source: input.source,
    sourceLabel: getSourceLabel(input.source),
    name: catalogPlayer?.name ?? rosterPlayer?.name ?? input.playerId,
    portraitUrl: catalogPlayer
      ? getPlayerPortraitBrowserUrl(
          catalogPlayer.id,
          catalogPlayer.portraitUrl ?? null,
          catalogPlayer.portraitPath ?? null,
        )
      : getPlayerPortraitBrowserUrl(input.playerId, rosterPlayer?.portraitUrl ?? null, null),
    flavorDe: catalogPlayer?.flavorDe?.trim() || null,
    teamId: input.context.team.id,
    teamName: input.context.team.name,
    teamCode: input.context.team.shortCode,
    teamHumanControlled: (input.context.team as { humanControlled?: boolean }).humanControlled === false ? false : true,
    transferStatus: activePlayer ? "Active Player" : "Preview / Kontextspieler",
    className: catalogPlayer?.className ?? rosterPlayer?.className ?? null,
    trainingClass: catalogPlayer?.trainingClass ?? catalogPlayer?.className ?? rosterPlayer?.className ?? null,
    trainingMode: catalogPlayer?.trainingMode ?? null,
    race: catalogPlayer?.race ?? null,
    gender: catalogPlayer?.gender ?? null,
    subclasses: catalogPlayer?.subclasses ?? [],
    traitsPositive: legacyTraitView.visiblePositiveTraits,
    traitsNegative: legacyTraitView.visibleNegativeTraits,
    scoutingLevel: 0,
    revealConfidencePct: 0,
    scoutingDisclosure: legacyTraitView.disclosure,
    hiddenPositiveTraitCount: legacyTraitView.hiddenPositiveTraitCount,
    hiddenNegativeTraitCount: legacyTraitView.hiddenNegativeTraitCount,
    preferredDisciplineIdsVisible: attributeVisibility === "exact",
    pow: achsenWert(catalogPlayer ?? rosterPlayer, "pow"),
    spe: achsenWert(catalogPlayer ?? rosterPlayer, "spe"),
    men: achsenWert(catalogPlayer ?? rosterPlayer, "men"),
    soc: achsenWert(catalogPlayer ?? rosterPlayer, "soc"),
    ovr: playerRating?.ovrNormalized ?? null,
    ovrRank: playerRating?.ovrRank ?? null,
    ovrDelta: null,
    ovrDeltaSourceLabel: null,
    ovrSourceLabel:
      playerRating?.sourceStatus.normalizedOvr === "ready"
        ? "Pool-normalisiert aus rating"
        : playerRating?.sourceStatus.normalizedOvr === "pool_no_spread"
          ? "OVR blockiert: ovr_pool_no_spread"
          : "OVR blockiert: ovr_raw_source_missing",
    pps: null,
    ppsRank: null,
    ppsDelta: null,
    ppsDeltaSourceLabel: null,
    ppsRating: playerRating?.ratingPps ?? catalogPlayer?.pps ?? rosterPlayer?.pps ?? null,
    ppsSourceLabel: "Kontextansicht ohne gespeicherte Season-PPs",
    mvs: playerRating?.mvs ?? null,
    mvsRank: playerRating?.mvsRank ?? null,
    mvsDelta: null,
    mvsDeltaSourceLabel: null,
    mvsSourceLabel:
      playerRating?.sourceStatus.mvs === "ready"
        ? "MVS aus Retool-Season-Rankpunkten, Clutch, Vielseitigkeit und Einsaetzen"
        : "Keine belegte MVS-Quelle",
    marketValue: economy.marketValue,
    marktwertSpanne: catalogPlayer?.marktwertAnzeige ?? null,
    marketValueSource: economy.marketValueSource,
    // Aktuelles Saison-Gehalt zuerst, Jahres-/Nominalwert nur Fallback
    // (gleiche Priorität wie `getRosterEntryDisplaySalary`, s. o.).
    salary: economy.salary ?? economy.annualSalary,
    salarySource: economy.salarySource,
    normalSalary: economy.expectedSalary,
    normalSalarySource: "calculated_expected",
    purchasePrice: economy.purchasePrice,
    purchasePriceSource: economy.purchasePriceSource,
    contractLength: economy.contractLength,
    contractLengthSource: economy.contractLengthSource,
    contractShape: "balanced",
    yearlySalarySchedule: [],
    isImportedEconomy: economy.isImportedEconomy,
    economyStatus: economy.economyStatus,
    economyCompare: null,
    boardTrust: null,
    morale: null,
    demands: [],
    fatigue: rosterPlayer ? rosterPlayer.fatigue ?? catalogPlayer?.fatigue ?? 0 : 0,
    fatigueVerlauf: [],
    availability: {
      injuryStatus: rosterPlayer?.injuryStatus ?? "healthy",
      injuryUntilMatchday: rosterPlayer ? rosterPlayer.injuryUntilMatchday ?? null : null,
      injuryRiskPercent: rosterPlayer?.injuryRiskPercent ?? 0,
      injuryRiskBand: rosterPlayer ? getInjuryRiskBand(rosterPlayer.fatigue ?? catalogPlayer?.fatigue ?? 0, verletzungsQuoteWirksam(input.context.gameState)).label : "none",
      injuryRiskLabel: rosterPlayer ? getInjuryRiskBand(rosterPlayer.fatigue ?? catalogPlayer?.fatigue ?? 0, verletzungsQuoteWirksam(input.context.gameState)).uiLabel : "kein Risiko",
      performancePenaltyPercent: getFatiguePerformancePenaltyPercent(
        rosterPlayer?.fatigue ?? catalogPlayer?.fatigue ?? 0,
      ),
      isUnavailable: rosterPlayer?.availabilityBlocker === "player_injured_unavailable",
      blocker: rosterPlayer?.availabilityBlocker ?? null,
      lastRoll: null,
      normalRecovery: null,
      injuryRecovery: null,
      injuryHistory: [],
    },
    injurySummary: {
      totalInjuries: 0,
      totalMatchdaysMissed: 0,
      seasonsAffected: 0,
    },
    injuryHistoryRows: [],
    form: catalogPlayer?.form ?? rosterPlayer?.form ?? null,
    // T-024: gleiche Kopplung an attributeVisibility wie im Hauptpfad — der exakte Hidden-Score
    // wird bei nicht-exakter Visibility unterdrückt statt roh durchgereicht. Quelle ist auch
    // hier der Potenzial-Record, nicht das Import-Altfeld player.potential des Katalogs;
    // ohne GameState (reiner Legacy-Kontext) lieber null als eine abweichende Ersatzzahl.
    potential:
      attributeVisibility === "exact"
        ? resolvePlayerPotentialScoreFromGameState({
            gameState: input.context.gameState ?? null,
            playerId: input.playerId,
          })
        : null,
    scoutPotential: null,
    developmentInsight: null,
    organicProgression: detailPlayer?.lastOrganicProgression ?? null,
    classHistory: detailPlayer?.classHistory ?? [],
    attributeVisibility,
    attributeStats: detailPlayer ? buildAttributeStats(detailPlayer, attributeVisibility, 0, { saveId: "legacy-context", playerId: input.playerId }) : [],
    baselineAttributeDeltas: [],
    axisCards: maskAxisCardsForVisibility(axisCards, attributeVisibility),
    disciplineValues,
    progressionForecast: null,
    projectedClassPreview: detailPlayer && normalizePlayerAttributes(detailPlayer)
      ? buildProjectedClassPreview(
          normalizePlayerAttributes(detailPlayer)!,
          detailPlayer.className,
          input.context.gameState?.seasonState?.adminBalancingConfig,
        )
      : null,
    seasonOrganicForecast: null,
    developmentLevelup: detailPlayer
      ? buildPlayerDevelopmentLevelupModel({
          player: detailPlayer,
          forecast: null,
          teamId: null,
          profile: null,
        })
      : null,
    progressionEvents: [],
    trainingHistoryRows: [],
    attributeHistoryRows: [],
    seasonTrainingForecast: null,
    disciplineTrainingForecast: null,
    progressionEconomyPreview: null,
    seasonPerformance: null,
    transferContext: {
      promisedRole: null,
      joinedSeasonId: null,
      purchasePrice: economy.purchasePrice,
      currentValue: economy.marketValue,
      expectedSellValue: economy.marketValue,
      abloese: null,
      lastTransfer: null,
    },
    transferHistory: [],
    seasonHistory: [],
    historyRows,
    ratingWarnings: playerRating?.warnings ?? [],
    effectiveScoutingLevel: 0,
    axisStarsDisplay: null,
    potentialStarsDisplay: null,
    potentialGapStars: null,
    potentialOverallStars: null,
    currentOverallStars: null,
    potentialOverallDelta: null,
    potentialOverallDeltaSourceLabel: null,
    potentialAxisStatus: [],
    attributeCeilingPreview: [],
    trainingRouteImpact: null,
  };
}
