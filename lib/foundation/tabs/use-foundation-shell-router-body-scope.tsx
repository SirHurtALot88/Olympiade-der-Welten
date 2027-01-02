"use client";
import { haeltSpieltagAuf } from "@/lib/foundation/inbox-postfach";
import { istFremderSpieler, istHaltenderBrief, istRoterBrief, markiereRoteBriefe } from "@/lib/foundation/inbox-rot";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { saisonMedaillenPunkte } from "@/lib/foundation/medaillen-punkte-saison";
import { uebernimmServerVersion } from "@/lib/foundation/server-version";
import { merkeKlubAkteWahl } from "@/lib/foundation/klub-akte-ruf";
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { merkeKartenZiel } from "@/lib/welt/karten-sprung";
import { spieltagNummer, spieltagText } from "@/lib/season/spieltag-kennung";
import { istNurErstesEintragenDesTeams, type MarktStand } from "@/lib/foundation/tabs/markt-wechsel";
import { ARENA_ZWEITE_DISZIPLIN_EREIGNIS } from "@/lib/foundation/battle-arena/arena-spielende";
import { findePlayoffRunde } from "@/lib/season/playoff-spielstand";
import { offenePflichtBriefe } from "@/lib/ereignisse/buch";
import { vertragsStandVon } from "@/lib/foundation/vertrags-stand";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { pronomen } from "@/lib/text/pronomen";
import { fordereOfficeReiterAn } from "@/lib/foundation/office-reiter-anfrage";
import { ohneUeberlappung } from "@/lib/foundation/ohne-ueberlappung";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { getBelastungsPauseMatchdayId } from "@/lib/fatigue/fatigue-injury-service";
import { applyTeamCashPatch } from "@/lib/foundation/apply-team-cash-patch";
import { istZustandUnbekannt } from "@/lib/foundation/antwort-als-json";
import { buildInitialLeagueAssignment, type LeagueTier } from "@/lib/season/league-split";
import { buildSpieltagsUebersicht, istSpieltagsModusVerfuegbar } from "@/lib/foundation/season-matchday-fixtures-overview";
import {
  springeZuElement,
  springeZuPosition,
  VERKAUFSFLAECHE_ANKER,
} from "@/lib/foundation/verkauf-sprung";
import { describeInboxTargetDestination, resolveInboxTargetLabel } from "@/lib/foundation/inbox-target-labels";
import { resolveInboxLane } from "@/lib/foundation/inbox-lanes";
import type { FoundationShellRouterBodyProps } from "@/app/foundation/foundation-shell-router-body-props";
// Elf Router-Bausteine aus `FoundationShellRouter` waren bis zu dieser Aufräumung hier
// importiert — und keiner davon wurde in dieser Datei je verwendet. Jeder Name kam genau
// einmal vor: in dieser Import-Zeile. Nachgezählt (`grep -c` je Name in dieser Datei): je 1.
// `FoundationShellRouterBody.tsx` rendert sieben dieser Bausteine über eine eigene, separate
// Import-Zeile direkt (Cockpit, HistoryV2, MarketSell, MatchdayResult, Prize, SeasonPreview,
// Teams) — die sind also nicht tot, nur hier doppelt und ungenutzt importiert. Die restlichen
// vier (HomeV2, InboxV2, SeasonV2 sowie der inzwischen entfernte Lineup-Baustein) haben auch
// dort keinen Aufrufer; die Shell rendert ihre Ansichten für diese Views inline bzw. über
// andere, tatsächlich aktive Panel-Komponenten. Entfernt wurde hier nur der ungenutzte Import
// selbst — die vier weiterhin ungerenderten Router-Bausteine bleiben unangetastet in
// `FoundationShellRouter.tsx` stehen, das ist eine gesonderte Aufräumung.

import Link from "next/link";
import dynamic from "next/dynamic";
import { Fragment, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { CSSProperties, Dispatch, SetStateAction } from "react";

import ClassColorChip, { getClassColorClassName } from "@/app/foundation/ClassColorChip";
import ClassIcon from "@/app/foundation/ClassIcon";
import DisciplineIcon from "@/app/foundation/DisciplineIcon";
import RaceIcon from "@/app/foundation/RaceIcon";
import type { TeamDetailDrawerData, TeamDetailDrawerHistoryRow } from "@/lib/foundation/team-detail-drawer-types";
import { TooltipHeading } from "@/components/ui/TooltipHeading";
import { GameTerm } from "@/components/ui/GameTerm";
import {
  ColumnVisibilityManager,
  SortableHeader,
  sortTableRows as sortRows,
} from "@/components/foundation/FoundationTableUi";
import { GAME_ENCYCLOPEDIA_ENTRIES, getGameEncyclopediaEntry } from "@/lib/ui/game-encyclopedia";
import { AI_MARKET_APPLY_CONFIRM_TOKEN } from "@/lib/ai/ai-market-plan-apply-contract";
import { AI_PICKS_RUN_CONFIRM_TOKEN } from "@/lib/ai/ai-picks-run-contract";
import { buildAiTransferIntents } from "@/lib/ai/aiTransferMarket";
import { runAiTurn } from "@/lib/ai/aiTurnEngine";
import { saisonVorschauWartet } from "@/lib/board/start-schritte";
import { fordereSeitenReiterAn } from "@/lib/foundation/seiten-reiter-anfrage";
import { buildTeamObjectiveOverview, refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { getMetricBarPercent, getPoolHeatClass } from "@/lib/foundation/player-league-heat";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { canAdvanceMatchdayFromStep } from "@/lib/foundation/resolve-game-flow-action-step";
import {
  createUpdateInboxItemStatus,
  deriveGlobalNextUi,
} from "@/lib/foundation/tabs/foundation-global-next-actions";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import {
  FACILITY_CATALOG,
  SPECIALIST_WING_VARIANTS,
  type FacilityId,
  type SpecialistWingVariant,
} from "@/lib/facilities/facility-catalog";
import {
  getFacilityLevel,
  getTeamFacilityState,
} from "@/lib/facilities/facility-effects";
import {
  buildContractNegotiationDraft,
  type NegotiationDemandBreakdownEntry,
  type NegotiationScoreBreakdownEntry,
  type PlayerContractPreference,
} from "@/lib/market/contract-negotiation-preview";
import { getTransfermarktAdvancedColumns, getTransfermarktBaseColumns } from "@/lib/market/transfermarkt-column-contract";
import {
  formatTransfermarktCurrency,
  formatTransfermarktPoints,
  formatTransfermarktRatio,
  type TransfermarktTier,
} from "@/lib/market/transfermarkt-formatting-contract";
import { computeTeamTopSixAxisStats } from "@/lib/market/transfermarkt-roster-impact";
import { buildTransfermarktSaleFactorBreakdown, normalizeVisibleRosterMoney } from "@/lib/market/transfermarkt-sale-factor";
import { LOCAL_TRANSFER_WINDOW_PHASE, getTransferWindowStatus } from "@/lib/market/transfer-window-policy";
import { kiWartetMitKaeufen } from "@/lib/season/preseason-markt";
import { spielerTischAktiv } from "@/lib/contracts/spieler-tisch-stand";
import { transferImmerAktiv, vertragsFensterLiegtVoraus, vormerkGrundText } from "@/lib/market/vormerk-regel";
import {
  getTransfermarktScoutingDisclosure,
  getTransfermarktScoutingVisibilityBuckets,
} from "@/lib/market/transfermarkt-scouting";
import { getTransfermarktPortraitModel } from "@/lib/market/transfermarkt-lab";
import { evaluateTransferListing } from "@/lib/market/transfer-market";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import { SEASON_START_RESET_CONFIRM_TOKEN } from "@/lib/persistence/season-start-reset-contract";
import {
  FOUNDATION_SAVE_MODE_OPTIONS,
  formatFoundationSaveModeLabel,
  isOnlineSaveMode,
  normalizeFoundationSaveMode,
  resolveFoundationSaveMode,
  type FoundationSaveMode,
} from "@/lib/persistence/foundation-save-mode";
import type { SaveSummary } from "@/lib/persistence/types";
import { standGrundlageKennung } from "@/lib/persistence/stand-delta/client";
import type {
  GameState,
  GameInboxItem,
  KartenMerker,
  MappingWarning,
  AdminBalancingConfig,
  NewGameFlowStepId,
  NewGameFlowStepStatus,
  Player,
  PlayerGeneratorDraft,
  ContractNegotiationDraft,
  ContractShape,
  PlayerGeneratorAttributeName,
  RosterEntry,
  Team,
  TeamControlMode,
  TeamControlSettings,
  TeamIdentity,
  TeamStrategyBias,
  TeamStrategyProfile,
  TransferSellMarkerEntry,
  TransferWishlistEntry,
  FormCardPlanRecord,
} from "@/lib/data/olyDataTypes";
import { getDefaultAdminBalancingConfig, resolveAdminBalancingConfig } from "@/lib/admin/balancing-config";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import {
  FOUNDATION_ADMIN_UNLOCK_ALL_TEAMS,
  resolveFoundationManageableTeamIds,
  resolveFoundationTeamCanManage,
} from "@/lib/foundation/foundation-admin-dev-flags";
import {
  getSaisonstandCompactContractColumns,
  getSaisonstandExpertContractColumns,
  saisonstandExpertPresetWidths,
  saisonstandDisciplineColumns,
  saisonstandFinanceColumns,
  saisonstandLeftPinnedColumns,
  saisonstandColumnContract,
  type SaisonstandColumnContractEntry,
} from "@/lib/foundation/saisonstand-column-contract";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { getPlayerDisplayMarketValueDelta as resolvePlayerDisplayMarketValueDelta } from "@/lib/foundation/player-display-market-value";
import { getPlayerBaselineEconomyReference } from "@/lib/players/player-baseline-service";
import { buildPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import {
  buildMatchdayReadinessTeamsFromState,
  canJumpToArenaAfterLineupSave,
  evaluateMatchdayHumanReadiness,
} from "@/lib/foundation/matchday-human-readiness";
import { buildPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import { buildPlayerLeagueCareerStatsMap } from "@/lib/foundation/player-league-career-stats";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { hydriereFieldRaceProjection } from "@/lib/persistence/foundation-field-race-projection";
import {
  buildFieldRaceLedger,
  countPlayedFieldRaceMatchdays,
  getFieldRaceRankMovement,
  getFieldRaceSeasonForm,
  type FieldRaceLedgerEntry,
} from "@/lib/foundation/build-field-race-ledger";
import { buildStandingsMatchdayRankDelta } from "@/lib/foundation/season-standings-matchday-rank-delta";
import { baueTabellenVerlauf, platzNachSpieltag } from "@/lib/standings/tabellen-verlauf";
import {
  deriveTeamIdentityAxisBias,
  buildResolvedTeamIdentities,
  withNormalizedTeamIdentityOverrides,
} from "@/lib/foundation/team-identity-settings";
import {
  getAxisSharePercentages,
  getTeamGeneralManager,
  getTeamGeneralManagerProfile,
  withNormalizedTeamGeneralManagers,
} from "@/lib/foundation/team-general-managers";
import { buildGmStoryView, gmWechselDerSaison } from "@/lib/foundation/gm-story";
import { getFormCardFlowStatus, ligaDraftDieserSaisonFertig } from "@/lib/foundation/form-card-flow";
import {
  getLineupDraftSideCounts,
  getMatchdayLineupSideRequirements,
  getTeamMatchdayLineupDraft,
  getTeamMatchdayLineupOpenSlots,
  isTeamMatchdayLineupComplete,
  isTeamMatchdayLineupOperationallyReady,
  isTeamMatchdayLineupSubmitted,
  mergeTeamLineupDraftIntoGameState,
} from "@/lib/foundation/matchday-lineup-readiness";
import { minuskartenFristFuer } from "@/lib/lineups/minuskarten-frist";
import {
  formatLineupOperationalGapDetail,
  mergeFormCardPlansIntoGameState,
} from "@/lib/foundation/matchday-arena-readiness";
import {
  AI_OWNER_ID,
  DEFAULT_ACTIVE_OWNER_ID,
  applyChrisFrankyOwnershipToTeamControlSettings,
  applyGameModeOwnership,
  buildTeamControlSettingsMap,
  canOwnerManageTeam,
  deriveChrisFrankyTeamIdsFromSettings,
  filterTeamsByControlScope,
  getGameModeOwnershipLimits,
  getTeamControlSettings,
  isFrankyOwnedTeamSettings,
  resolveGameModeFromState,
  type TeamControlFilter,
  withNormalizedTeamControlSettings,
} from "@/lib/foundation/team-control-settings";
import {
  buildTeamStrategyProfileMap,
  getTeamStrategyProfile,
  withNormalizedTeamStrategyProfiles,
} from "@/lib/foundation/team-strategy-profiles";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { getTeamDevelopmentTrainingBonusPct } from "@/lib/foundation/team-development-tendency";
import { buildStandingsTransferBalanceByTeamId } from "@/lib/season/transfer-standings-balance";
import {
  getScoutingWishlistSlotLimit,
  getTeamTransferWishlistEntries,
} from "@/lib/scouting/scouting-wishlist-slots";
import { ersterSchrittNachTransfers, shouldAutoOpenSeasonBriefing, type GameFlowView } from "@/lib/foundation/game-flow-controller";
import { formatGameFlowBlocker, formatGameFlowBlockerList } from "@/lib/foundation/game-flow-blocker-labels";
import { holeTaktRegistrierung } from "@/lib/foundation/takt-klick-store";
import { ligaAufbauAktivitaetStatus } from "@/lib/foundation/takt-auswahl";
import { baueTaktPlan, entscheideLeertaste, ersterKritischerSprung } from "@/lib/foundation/foundation-takt-plan";
import { setTaktAblaufOffen } from "@/lib/foundation/takt-ablauf-store";
import { setzePostfachFokus } from "@/lib/foundation/postfach-fokus-store";
import { istLesePflicht, istOffeneAusfallPflicht } from "@/lib/foundation/inbox-ausfall-pflicht";
import { buildGameInboxItems, filterGameInboxItems, getPrimaryInboxTask, schwereFuerWeiter } from "@/lib/foundation/game-inbox-service";
import { buildMatchdaySummary, getMatchdaySummaryOptions } from "@/lib/foundation/matchday-summary";
import { buildSeasonReadinessChecklist } from "@/lib/foundation/season-readiness-checklist";
import { normalizeLineupDisciplineFieldName } from "@/lib/lineups/team-discipline-ranks";
import { setzeFormwoche } from "@/lib/morale/formwoche";
import { aufloesungFehlerText } from "@/lib/morale/contract-dissolution-texte";
import { buildTeamPlayerDemandMap, selectTeamCaptain } from "@/lib/morale/player-demands-service";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import {
  buildCaptainCandidateProfiles,
  getTeamCaptainEffectsTooltip,
  setTeamCaptain,
} from "@/lib/morale/team-captain-service";
import { buildPlayerMoraleAudit } from "@/lib/morale/player-morale-service";
import type { ContractDissolutionOffer } from "@/lib/morale/contract-dissolution-service";
import { buildTeamRivalryLedger } from "@/lib/rivalries/team-rivalries";
import { buildTeamRelationshipCards } from "@/lib/rivalries/team-relationship-dynamics";
import { syncWishlistToScoutingWatchlist } from "@/lib/scouting/scouting-watchlist-service";
import { istFavorit, leseFavoritenIds, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import { zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { buildSponsorCommercialRating } from "@/lib/sponsor/sponsor-commercial-rating-service";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import { buildFoundationNavAttention } from "@/lib/foundation/foundation-nav-attention";
import { inboxBesitzerFuerTeam, setzeInboxGelesen } from "@/lib/foundation/inbox-gelesen";
import { setzeKartenMerker } from "@/lib/foundation/start-kalender/merker";
import { schliesseAnsage, setzeAnsage, type AnsageWahl } from "@/lib/ansage/ansage";
import { schliesseHerausforderung, setzeHerausforderungAntwort } from "@/lib/herausforderung/herausforderung";
import { feierBesitzerFuerTeam, setzeFeierGesehen } from "@/lib/feier/feier-gesehen";
import { useFeierAutoOeffnen } from "@/lib/feier/use-feier-auto-oeffnen";
import { setzeTutorialStand, tutorialBesitzerFuerTeam, type TutorialAktion } from "@/lib/tutorial/tutorial-stand";
import type {
  GameMode,
  LineupDraft,
  SeasonSnapshotRecord,
  SponsorNegotiationProfile,
  SponsorLeihgabeRecord,
  TeamFacilityRecord,
  TeamSponsorContract,
} from "@/lib/data/olyDataTypes";
import {
  shouldRequestSeasonArchiveLoad,
  archivNachNeuladen,
  shouldLoadSeasonArchiveForView,
  uebernimmGeladenesSaisonarchiv,
} from "@/lib/foundation/tabs/use-season-archive-load";
import { buildScoutPipelineSummary } from "@/lib/scouting/facility-scout-pipeline-service";
import {
  isTeamSetupDraftWishlistPhase,
  reorderTeamTransferWishlist,
} from "@/lib/scouting/scouting-wishlist-slots";
import { buildScoutingWatchTargetStarFields } from "@/lib/scouting/player-star-scouting-bridge";
import { buildScoutingHubTargetSections } from "@/lib/scouting/scouting-hub-targets-service";
import { getTransfermarktBracket } from "@/lib/market/transfermarkt-fit";
import { getTeamPowerOptions } from "@/lib/lineups/team-powers";
import { buildSeasonDisciplinePlayerCountMap, getDisciplineColor, getSeasonDisciplineSchedule, getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { getSeasonEconomyFactorWindow } from "@/lib/season/season-economy-factors";
import { getCanonicalSeasonLabel } from "@/lib/season/season-label";
import { resolveSeasonSnapshotTeamRecords } from "@/lib/season/season-snapshot-service";
import {
  CANONICAL_PROGRESS_TRAITS,
  PROGRESSION_ATTRIBUTE_ORDER,
  PROGRESSION_CLASS_ORDER,
} from "@/lib/training/class-progression-config";
import {
  buildTeamHistoryDisciplineValuesFromRecord,
  buildTeamHistoryDisciplineValuesFromSnapshot,
} from "@/lib/season/season-discipline-area-groups";
import { buildPlayerDevelopmentInsight, getPotentialBand } from "@/lib/progression/player-potential-service";
import { setzeTrainingsZiel } from "@/lib/training/spieltag-training";
import { merkeHandStufe } from "@/lib/training/start-stufe";
import { buildPlayerProgressionForecast } from "@/lib/training/player-progression-forecast";
import {
  appendRoomContextToParams,
  readFoundationRoomContextFromLocation,
  withRoomContextBody,
  type FoundationRoomContext,
} from "@/lib/room/foundation-room-context-client";
import {
  describeRoomWriteError,
  formatMarketPreviewError,
  formatRoomWriteErrorCode,
  isStaleSaveVersionError,
} from "@/lib/room/parse-room-write-context";
import { istRoomSitzungsFehler } from "@/lib/room/room-session-fehler";
import { getClientSocket } from "@/lib/socket/client";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import {
  GLOBAL_TABLE_LAYOUT_VERSION,
  GLOBAL_TABLE_STORAGE_KEYS,
  clampTableColumnWidth,
  getDefaultGlobalTableWidths,
  getGlobalTablePinZone,
  normalizeGlobalTablePreferenceEntry,
  reorderGlobalTableColumns,
  uniqueGlobalColumnIds,
  type GlobalTableColumnConfig,
} from "@/lib/ui/global-table-layout";
import type { OlyRoomState, RoomRealtimeEvent } from "@/types/game";
import { describeRoomFlowButton, getRoomFlowStep } from "@/lib/room/room-flow-controller";
import { TEAM_BOARD_PRESSURE_TOOLTIP, TEAM_BOARD_RATING_TOOLTIP } from "@/lib/foundation/team-board-tooltips";
import { VeloImpactStrip, VeloStatOrbitRow } from "@/components/foundation/velo-ui";
import FoundationPanelSkeleton from "@/components/foundation/FoundationPanelSkeleton";
import FoundationPlayerPortraitPreview from "@/components/foundation/player-portrait-card/FoundationPlayerPortraitPreview";
import { istAlterMerklisteLink, normalizeFoundationViewParam, getDefaultFoundationViewTarget, type FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import {
  prefetchFoundationPanel,
  prefetchFoundationDefaultPanels,
  prefetchPlayerDirectoryData,
  prefetchSeasonStandingsData,
} from "@/lib/foundation/foundation-panel-prefetch";
import { bereiteBuehnenStilVor, vorladeArenaDateien } from "@/lib/foundation/battle-arena/arena-vorladen";
import { pauseFoundationNavigationSideEffects } from "@/lib/foundation/navigation-coalescing";
import {
  canFoundationNavigateBack,
  foundationNavigateBack,
  mergeFoundationHistoryReplaceState,
  parseFoundationFacilityFromUrl,
  parseFoundationPanelFromUrl,
  parseFoundationUrlStateFromLocation,
  readFoundationHistoryState,
  writeFoundationUrlState,
  type FoundationPanelId,
} from "@/lib/foundation/foundation-navigation-history";
import {
  parseFoundationPlayerIdFromUrl,
  parseFoundationSaveIdFromUrl,
  parseFoundationTabFromUrl,
  syncFoundationUrlState,
  type FoundationUrlState,
} from "@/lib/foundation/foundation-url-state";
import { useFoundationKeyboardNavigation } from "@/lib/foundation/use-foundation-keyboard-navigation";
import { buildFoundationActivities } from "@/lib/foundation/foundation-activity-registry";
import type { FoundationStateContextValue } from "@/lib/foundation/foundation-state-context";
import { ligaDerSaisonVon, ligaVonAusSpielstand, ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { resolveDisciplinePointsLedgerView } from "@/lib/foundation/discipline-points-source";
import { buildSeasonStandingsTopPlayersByTeam } from "@/lib/foundation/season-standings-top-players";
import { buildSeasonFormCardBonusByTeamId } from "@/lib/foundation/season-form-card-bonus";
import { formkartenStrafeJeTeam } from "@/lib/season/form-card-penalty-service";
import { summiereSaisonSeitenstand, summiereSaisonVerhaeltnisProBereich } from "@/lib/standings/standings-verhaeltnis";
import { summiereSaisonBilanz } from "@/lib/standings/standings-bilanz";
import { baueMatchwinnerListe } from "@/lib/season/saisonstand-matchwinner";
import { besteJeDisziplinUndLiga, kandidatenLaufendeSaison, type DisziplinBesterEintrag } from "@/lib/season/saisonstand-disziplin-beste";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { buildSaisonstandHoverKader } from "@/lib/foundation/saisonstand-team-hover";
import { computeTeamBuildingUpkeepRows, computeTeamBuildingCost } from "@/lib/foundation/tabs/use-season-v2-panel-model";
import { countTeamSeasonInjuries } from "@/lib/foundation/team-history-health-metrics";
import { usePlayerDirectorySlice } from "@/lib/foundation/use-player-directory-slice";
import { arenaBildKommt, arenaBildSteht, useBisArenaBild } from "@/lib/foundation/arena-bild-vorrang";
import { useSeasonRatingsSlice } from "@/lib/foundation/use-season-ratings-slice";
import {
  leistungsStand,
  merkeLeistungslistenUnveraendert,
  merkeListenUnveraendert,
  nachladeVersion,
} from "@/lib/foundation/nachlade-version";
import { usePlayerDirectorySortWorker } from "@/lib/foundation/use-player-directory-sort-worker";
import { useSeasonDerivations } from "@/lib/foundation/use-season-derivations";
import { useTeamOverviewSlice } from "@/lib/foundation/use-team-overview-slice";
import { compareTeamRosterPlayersByOvrOrMarketValue } from "@/lib/foundation/team-roster-player-sort";
import { hydrateTeamOverviewSliceRows } from "@/lib/foundation/team-overview-slice";
import { useFoundationCrossTabDisciplineRanks } from "@/lib/foundation/tabs/use-foundation-cross-tab-discipline-ranks";
import { useFoundationCrossTabPlayerDirectory } from "@/lib/foundation/tabs/use-foundation-cross-tab-player-directory";
import { useFoundationCrossTabMarketFilters } from "@/lib/foundation/tabs/use-foundation-cross-tab-market-filters";
import { useFoundationCrossTabTeamsRoster } from "@/lib/foundation/tabs/use-foundation-cross-tab-teams-roster";
import {
  resolveFoundationLineupIssueTeamId,
  useFoundationCrossTabMatchdayLineup,
} from "@/lib/foundation/tabs/use-foundation-cross-tab-matchday-lineup";
import { seasonBriefingTeamAchsen, useFoundationCrossTabSeasonBriefing } from "@/lib/foundation/tabs/use-foundation-cross-tab-season-briefing";
import { useFoundationCrossTabHomeV2 } from "@/lib/foundation/tabs/use-foundation-cross-tab-home-v2";
import { useFoundationCrossTabGameFlow } from "@/lib/foundation/tabs/use-foundation-cross-tab-game-flow";
import { useFoundationCrossTabSeasonPrize } from "@/lib/foundation/tabs/use-foundation-cross-tab-season-prize";
import { useFoundationCrossTabTeamControl } from "@/lib/foundation/tabs/use-foundation-cross-tab-team-control";
import { useFoundationCrossTabCommandPalette } from "@/lib/foundation/tabs/use-foundation-cross-tab-command-palette";
import { wuenscheReiter } from "@/lib/foundation/reiter-wunsch";
import type { SucheOeffnen } from "@/lib/foundation/suche-ziele";
import { useFoundationCrossTabFlowCoach } from "@/lib/foundation/tabs/use-foundation-cross-tab-flow-coach";
import { useFoundationCrossTabScreenPrimaryAction } from "@/lib/foundation/tabs/use-foundation-cross-tab-screen-primary-action";
import { useFoundationCrossTabFoundationActivities } from "@/lib/foundation/tabs/use-foundation-cross-tab-foundation-activities";
import {
  getFoundationBusyActionReason,
  getFoundationCockpitBusyReason,
  getFoundationReadOnlyActionReason,
} from "@/lib/foundation/tabs/use-foundation-state-context-value";
import { useFoundationCrossTabTraining } from "@/lib/foundation/tabs/use-foundation-cross-tab-training";
import type { FoundationTrainingCompactShellHostProps } from "@/app/foundation/training-compact/FoundationTrainingCompactShellHost";
import {
  shouldBuildDisciplineRanks as resolveShouldBuildDisciplineRanks,
  shouldBuildFullSeasonStandRows,
  shouldBuildPpAreaRows,
  shouldBuildSeasonHistorySnapshots,
  shouldBuildSeasonOverviewOptions,
  shouldBuildSeasonStandRows,
  shouldBuildSeasonV2PlayerRatings,
  shouldBuildSelectedStandingRow,
  shouldBuildSortedSeasonStandRows,
  shouldBuildLeagueTrainingLeaderRows,
} from "@/lib/foundation/tabs/season-v2-derivations";
import { standingsFeedFuerSaison } from "@/lib/foundation/tabs/saisonstand-zeilen-quelle";
import { useSeasonStandRows } from "@/lib/foundation/tabs/use-season-stand-rows";
import { baueStartseiteNeu } from "@/lib/foundation/startseite-neu";
import { baueStartseiteModern } from "@/lib/foundation/startseite-modern";
import {
  shouldLoadPrizePreviewFeed as resolveShouldLoadPrizePreviewFeed,
} from "@/lib/foundation/tabs/prize-v2-derivations";
import {
  buildLeagueLeaderBoards,
  buildLeagueTrainingLeaderRows,
  type LeagueLeaderCategoryId,
} from "@/lib/foundation/league-leaders-service";
import { buildMostImprovedRows, formatMostImprovedValue } from "@/lib/foundation/most-improved-service";
import { resolveShouldBuildTeamsScopedRatings, shouldBuildTeamsView as resolveShouldBuildTeamsView } from "@/lib/foundation/tabs/teams-view-derivations";
import type { NachDemSpieltagProps } from "@/app/foundation/nach-dem-spieltag/nach-dem-spieltag-props";
import type { FoundationHistoryV2ShellHostProps } from "@/app/foundation/transfer-history-v2/FoundationHistoryV2ShellHost";
import type { FoundationSeasonPreviewShellHostProps } from "@/app/foundation/season-preview-v2/FoundationSeasonPreviewShellHost";
import type { FoundationTeamsViewHostProps } from "@/app/foundation/teams-v2/FoundationTeamsViewHost";
import type { FoundationCockpitHostProps } from "@/app/foundation/cockpit-v2/FoundationCockpitHost";
import type { FoundationPrizeFinanceShellHostProps } from "@/app/foundation/prize-v2/FoundationPrizeFinanceShellHost";
import type { FoundationPrizeV2PanelProps } from "@/app/foundation/prize-v2/FoundationPrizeV2Panel";
import { buildFoundationSeasonTableColumns } from "@/lib/foundation/tabs/season-table-column-defs";
import FoundationShell from "@/app/foundation/shell/FoundationShell";
import FoundationSubNav from "@/app/foundation/shell/FoundationSubNav";
import {
  shouldBuildFoundationGameFlow,
  useFoundationGameInboxItems,
} from "@/lib/foundation/tabs/use-foundation-game-flow";
import { useTrainingForecastLimit } from "@/lib/foundation/tabs/use-training-forecast-limit";
import {
  shouldLoadSeasonManagementFeed as resolveShouldLoadSeasonManagementFeed,
  shouldLoadStandingsPreviewFeed as resolveShouldLoadStandingsPreviewFeed,
  shouldLoadTransferHistoryFeed as resolveShouldLoadTransferHistoryFeed,
  shouldRefreshSeasonOverviewOnReload,
} from "@/lib/foundation/tabs/use-standings-preview-feed";
import type { FoundationRanksHostProps } from "@/app/foundation/ranks-v2/FoundationRanksHost";
import type { FoundationLeagueLeadersHostProps } from "@/app/foundation/league-leaders-v2/FoundationLeagueLeadersHost";
import type { FoundationAllTimeTableHostProps } from "@/app/foundation/all-time-table-v2/FoundationAllTimeTableHost";
import type { FoundationMerklisteHostProps } from "@/app/foundation/merkliste-v2/FoundationMerklisteHost";
import { baueMerklistenAnsicht } from "@/lib/merkliste/merkliste-ansicht";
import { normalisiereMerklistenBesitzer, vergiss } from "@/lib/merkliste/merkliste-service";
import { buildAllTimeTableModel } from "@/lib/foundation/all-time-table";
import type { FoundationMarketV2ShellHostProps } from "@/app/foundation/transfermarkt-v2/FoundationMarketV2ShellHost";
import EinstellungenModern from "@/app/foundation/einstellungen-modern/EinstellungenModern";
import FoundationTeamsViewHost from "@/app/foundation/teams-v2/FoundationTeamsViewHost";
import { PLAYER_PROFILE_TABS, normalisierePlayerProfileTab, type PlayerProfileTabId } from "@/lib/foundation/player-profile-service";
import { oeffneSpielerKurzprofil, spielerDrawerErlaubt } from "@/lib/foundation/spieler-kurzprofil-store";

import { useFoundationPageState } from "@/lib/foundation/tabs/use-foundation-page-state";
import { useFoundationPersistenceActions } from "@/lib/foundation/tabs/use-foundation-persistence-actions";
import {
  useFoundationLiveSync,
  type FoundationMarketFeedReloaders,
  type FoundationSeasonFeedReloaders,
} from "@/lib/foundation/tabs/use-foundation-live-sync";
import { useFoundationMarketFeedActions } from "@/lib/foundation/tabs/use-foundation-market-feed-actions";
import {
  useFoundationSeasonFeedActions,
  useFoundationSeasonOverviewFeedEffect,
} from "@/lib/foundation/tabs/use-foundation-season-feed-actions";
import { buildGameStateContentSignature, buildServerListenKennung } from "@/lib/foundation/season-derivations-signature";
import { applyNewGameFlowStepUpdate, resolveScopedNewGameFlow } from "@/lib/game/new-game-flow-scope";
// --- Phase 5.4: module scope extracted to lib/foundation (import instead of inline duplicate) ---
import {
  ADVANCE_MATCHDAY_CONFIRM_TOKEN,
  ActiveManagerTeamContext,
  ActiveManagerTeamSource,
  AdminSeasonSimulationRunSummary,
  CASH_APPLY_CONFIRM_TOKEN,
  ContractRenewalApiResponse,
  FOUNDATION_ACTIVE_OWNER_STORAGE_KEY,
  FOUNDATION_MANAGER_TEAM_STORAGE_KEY,
  FOUNDATION_SAVE_MODE_STORAGE_KEY,
  FOUNDATION_TABLE_PREFERENCES_STORAGE_KEY,
  FOUNDATION_TEAM_FILTER_STORAGE_KEY,
  FacilityMaintenanceApiResponse,
  FacilityMaintenanceSummary,
  FacilityUpgradeApiResponse,
  FacilityUpgradeSummary,
  FoundationAiLineupBatchApplyResponse,
  FoundationAiLineupBatchApplyTeamResult,
  FoundationAiMarketPlanApplyResponse,
  FoundationAiMarketPlanApplyTeamResult,
  FoundationAiMarketPlanPreviewResponse,
  FoundationAiMarketPlanTeam,
  FoundationAiNeedsPicksCompareResponse,
  FoundationAiNeedsPicksCompareTeam,
  FoundationAiPickAuditResetCandidate,
  FoundationAiPickAuditResetResponse,
  FoundationAiPickAuditResetTeamPickedPlayer,
  FoundationAiPickAuditResetTeamRow,
  FoundationAiPreseasonAutomationResponse,
  FoundationAiPreseasonAutomationRun,
  FoundationAiSellPreviewCandidate,
  FoundationAiSellPreviewResponse,
  FoundationAiSellPreviewTeam,
  FoundationAiTransferPreviewRecommendation,
  FoundationAiTransferPreviewResponse,
  FoundationAiTransferPreviewTeam,
  FoundationApplySummary,
  FoundationAutoRosterFillAcquisition,
  FoundationAutoRosterFillResponse,
  FoundationAutoRosterFillTeamResult,
  FoundationCommandItem,
  FoundationFlowCoachAction,
  FoundationFlowCoachModel,
  FoundationFlowLoopStage,
  FoundationMatchdayAutoRunSummary,
  FoundationMatchdayMvpLineupTeam,
  FoundationMatchdayMvpScoreboardRow,
  FoundationMatchdayMvpScoringResponse,
  FoundationMatchdayMvpTopPlayerRow,
  FoundationPageClientProps,
  FoundationReadMeta,
  FoundationReadSource,
  FoundationResolvePreviewResponse,
  FoundationScreenPrimaryAction,
  FoundationSeasonManagementItem,
  FoundationSeasonManagementResponse,
  FoundationSeasonSnapshotSummary,
  FoundationSeasonStandingsOverviewItem,
  FoundationSeasonStandingsOverviewResponse,
  FoundationSeasonStartResetResponse,
  FoundationSeasonStartResetTeamRow,
  FoundationStandingsPreviewItem,
  FoundationStandingsPreviewResponse,
  FoundationTableColumn,
  FoundationTablePreset,
  FoundationTablePresetId,
  FoundationTransferHistoryItem,
  FoundationTransferHistoryResponse,
  FoundationTransferRecapItem,
  FoundationTransferRecapResponse,
  FoundationTransferRecapTeamSummary,
  FoundationTransfermarktResponse,
  FoundationView,
  FoundationWholeSeasonDryRunSummary,
  MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
  MATCHDAY_MVP_SCORING_CONFIRM_TOKEN,
  MarketNegotiationOutcome,
  PersistedFoundationTablePreferenceEntry,
  PersistedFoundationTablePreferences,
  PlayerTableScope,
  PreSeasonWorkflowApiResponse,
  PreSeasonWorkflowStepSummary,
  PreSeasonWorkflowStepSummaryResponse,
  PreSeasonWorkflowSummaryResponse,
  RESULT_APPLY_CONFIRM_TOKEN,
  SEASON_SETUP_STEP_IDS,
  SEASON_TRANSITION_STATIC_STEPS,
  STANDINGS_APPLY_CONFIRM_TOKEN,
  SaveActionRequest,
  SeasonCompletionApiResponse,
  SeasonCompletionSummaryResponse,
  SeasonObjectiveSettlementResponse,
  SeasonReviewAwardResponse,
  SeasonReviewNamedValueResponse,
  SeasonReviewPromisedRoleSignalResponse,
  SeasonReviewResponse,
  SeasonReviewTransferHighlightResponse,
  SeasonReviewXpDevelopmentRowResponse,
  SeasonSetupStepTone,
  SeasonSetupStepViewTarget,
  SeasonTableMode,
  SeasonTransitionApiResponse,
  SeasonTransitionStepResponse,
  SeasonTransitionSummaryResponse,
  SortState,
  TRANSFER_HISTORY_SEASON_LIMIT,
  TRANSFER_MARKET_INITIAL_RENDER_LIMIT,
  TRANSFER_MARKET_RENDER_STEP,
  TeamControlDraftMap,
  TeamIdentityDraftMap,
  TeamRosterFocusMode,
  TeamStrategyDraftMap,
  TrainingClassDraft,
  TrainingDevelopmentFilter,
  TrainingModeDraft,
  TransfermarktBuyApiResponse,
  TransfermarktBuyPreviewSubject,
  TransfermarktBuyRequestContext,
  TransfermarktBuySummary,
  TransfermarktSellApiResponse,
  TransfermarktSellPreviewSubject,
  TransfermarktSellSummary,
  teamIdentityFieldLabels,
  teamStrategyBiasFieldLabels,
  teamStrategyIdentityListFieldLabels,
  teamStrategyLevelFieldLabels,
  teamStrategyListFieldLabels,
  teamStrategySportsBiasAxisMap,
  teamStrategySportsBiasFieldLabels,
} from "@/lib/foundation/tabs/foundation-page-types";
import {
  PlayerPortrait,
  TEAM_ROSTER_PORTRAIT_LOADING,
  applyStoredColumnOrder,
  buildPlayerProfileHydrationFailureKey,
  buildPlayerProfileHydrationLoadingKey,
  buildPlayerProfileHydrationSuccessKey,
  buildSeasonBriefingDismissKey,
  buildTeamIdentityDraftMap,
  clampBiasValue,
  clampIdentityValue,
  clampValue,
  clearSeasonBriefingDismissedFromStorage,
  compareSortValues,
  foundationAdminViews,
  foundationInternalViews,
  foundationPrimaryViews,
  foundationSecondaryViews,
  foundationViews,
  getDefaultTableWidths,
  getFoundationViewScrollTarget,
  getOwnerTeamHighlightClass,
  getPlayerPortraitInitials,
  getPlayerPortraitModel,
  getRanksMetricToneClass,
  getRawFoundationTeamParam,
  getResponsiveTableImageSize,
  homeTaskLabelContract,
  initialGameState,
  isAbortError,
  isStaleAiPreseasonRun,
  joinClassNames,
  loadFoundationTablePreferences,
  normalizeAiPreseasonRun,
  normalizeFoundationTablePreferenceEntry,
  normalizeInboxTargetView,
  normalizeTeamStrategyLevel,
  parseFoundationTeamIdFromUrl,
  parseFoundationViewFromUrl,
  persistFoundationActiveOwnerId,
  persistFoundationManagerTeamId,
  persistFoundationSaveMode,
  persistFoundationTeamFilter,
  readSeasonBriefingDismissedFromStorage,
  readStoredFoundationActiveOwnerId,
  readStoredFoundationManagerTeamId,
  readStoredFoundationSaveMode,
  readStoredFoundationTeamFilter,
  resolveDefaultManagerTeamId,
  resolveFoundationPanelScrollTarget,
  resolveFoundationTeamId,
  resolveFoundationViewTarget,
  resolvePreferredFoundationTeamContext,
  resolvePreferredFoundationTeamId,
  scrollToFoundationTarget,
  seasonBriefingDismissStorageKey,
  syncFoundationSaveIdInUrl,
  syncFoundationTeamIdInUrl,
  syncFoundationViewInUrl,
  uniqueColumnIds,
  withSynchronizedStrategyAliases,
  writeSeasonBriefingDismissedToStorage,
} from "@/lib/foundation/tabs/foundation-page-module-helpers";
import {
  DisciplineCategoryFilter,
  buildContextStatusChips,
  buildScenarioWarning,
  buildViewContextWarning,
  formatActiveManagerTeamSource,
  formatChancePercent,
  formatContractLengthPreferenceLabel,
  formatContractNumber,
  formatContractPreferenceCurrentStatus,
  formatContractPreferenceMatchLabel,
  formatContractShapeLabel,
  formatCsvList,
  formatDisciplineCategoryLabel,
  formatDisplayMoney,
  formatFeatureAuditStatus,
  formatGamePhaseLabel,
  formatIdentityWeight,
  formatMoney,
  formatMoraleContractIntentLabel,
  formatNegotiationSignalLabel,
  formatNullableMoney,
  formatNullablePps,
  formatPlayerRatingValue,
  formatPpsValue,
  formatScenarioTypeLabel,
  formatShortSaveId,
  formatSignedDisplayMoney,
  formatSignedNumber,
  formatSignedPercent,
  formatSignedTransfermarktCurrency,
  formatTeamControlModeLabel,
  formatWholeNumber,
  getAiLineupEnsureStatusClass,
  getAiMarketPlanStatusLabel,
  getAiMarketPlanStatusPillClass,
  getAiNeedsCompareStatusLabel,
  getAiNeedsCompareStatusPillClass,
  getAiPreseasonModeLabel,
  getAiPreseasonStatusClass,
  getAiPreseasonStatusLabel,
  getInboxCategoryIcon,
  getInboxCategoryLabel,
  getInboxSeverityLabel,
  getInboxSeverityPillClass,
  getInboxStatusLabel,
  getInboxStatusPillClass,
  getNegotiationFactorTone,
  getNegotiationOutcomeToneClass,
  getTransferSourceLabel,
  getTransferTypeLabel,
  getTransferTypePillClass,
  getViewSourceBadgeLabel,
  inferSaveTypeLabel,
  parseCsvList,
  resolveScenarioMetaLabel,
} from "@/lib/foundation/tabs/foundation-format-render-helpers";
import {
  buildMetricRankClassMap,
  buildMetricRankMap,
  buildNullableSharedRankMap,
  buildSharedRankMap,
  formatSeasonContractNumber,
  getEconomyDeltaClass,
  getHeatClass,
  getPlayerBaselineEconomy,
  getPlayerDisplayMarketValue,
  getPlayerDisplayMarketValueDelta,
  getPlayerDisplaySalary,
  getPlayerOvr,
  getRankHeatClass,
  getRosterEntryDisplayMarketValue,
  getRosterEntryDisplaySalary,
  getRosterEntryCurrentSeasonSalary,
  getRosterEntryNormalSalary,
  getRosterEntrySalaryDelta,
  getRosterEntrySalarySortValue,
  getRosterPlayers,
  getSeasonCashHeatClass,
  getSeasonFactorToneClass,
  getSeasonMatrixRankClass,
  getSeasonTopPlayerTeamTagStyle,
  getTeamHistoryRankToneClass,
  getTop10TrafficRankClass,
  getTransferHistoryAxisHeaderClass,
  isPlausibleSalaryDeltaReference,
  renderEconomyDelta,
  renderMetricBar,
  roundViewNumber,
} from "@/lib/foundation/tabs/season-stand-render-helpers";
import {
  formatCockpitReason,
  formatHomeWarningLabel,
  formatObjectiveStatusLabel,
  getAiTransferBudgetLabel,
  getAiTransferRosterLabel,
  getAiTransferStatusLabel,
  getAiTransferStatusPillClass,
  getCockpitStatusPillClass,
  getGameFlowStatusClass,
  getGameFlowStatusLabel,
} from "@/lib/foundation/tabs/cockpit-ui-helpers";
import { createCockpitMatchdayApplyHandlers } from "@/lib/foundation/tabs/cockpit-matchday-handlers";
import {
  createCockpitPreseasonHandlers,
  createCockpitSeasonTransitionHandlers,
} from "@/lib/foundation/tabs/cockpit-handlers";
import {
  formatFitDisplay,
  formatMarketDevelopmentRoute,
  formatMarketDevelopmentTrend,
  formatMarketRisk,
  formatTopDisciplineScores,
  getMarketTierStyle,
  renderMarketTraitList,
  renderPillValue,
  renderTransfermarktPotential,
} from "@/lib/foundation/tabs/transfermarkt-render-helpers";
import {
  PRESEASON_NEXT_SEASON_SETUP_CONFIRM_TOKEN,
  SEASON_COMPLETION_CONFIRM_TOKEN,
  SEASON_SNAPSHOT_CONFIRM_TOKEN,
} from "@/lib/foundation/tabs/cockpit-confirm-tokens";
import {
  PpAreaFormBonusTotals,
  PpAreaKey,
  buildPpAreaFormBonusByTeamId,
  createEmptyPpAreaFormBonusTotals,
  formatPpFormBonus,
} from "@/lib/foundation/pp-area-form-bonus";
import {
  SortDirection,
} from "@/lib/foundation/foundation-table-ui-types";
import {
  FoundationNavigationTransition,
  bindFoundationNavigationStart,
  bindFoundationNavigationTransition,
  setFoundationView,
} from "@/lib/foundation/foundation-navigation";
import {
  EMPTY_FEATURE_AUDIT_MATRIX,
  EMPTY_MULTI_SEASON_BALANCE_DASHBOARD,
} from "@/lib/foundation/tabs/use-cockpit-panel-derivations";
import { vorstandAktionAnfrage } from "@/lib/finance/vorstand-aktion-anfrage";
import { baueFinanzVergleich } from "@/lib/finance/finanz-vergleich";
import type { VorstandAktionEingabe } from "@/lib/finance/vorstand-aktion-typen";
import type { AusruestungAktion } from "@/lib/ausruestung/ausruestung-aktionen";
import { C as gebaeudeC, effektText } from "@/app/foundation/facilities-v2/gebaeude-modell";
import type { ArenaAktionEingabe } from "@/lib/arena/arena-aktion-typen";
import type { SaisonstartEmpfehlung } from "@/lib/foundation/saisonstart-wahlen";
import type { MarketingAktionEingabe } from "@/lib/marketing/marketing-aktion-typen";
import {
  HISTORY_ALL_SEASONS_FILTER,
  TRANSFER_HISTORY_ALL_SEASONS_PAGE_SIZE,
} from "@/lib/foundation/tabs/use-history-v2-derivations";
import {
  getTeamAxisRankTooltip,
  getTeamsViewColumnTitle,
  TEAMS_VIEW_COLUMNS,
} from "@/lib/foundation/tabs/teams-ui-helpers";
import {
  formatLocalePoints,
} from "@/lib/foundation/tabs/home-v2-ui-helpers";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { laufzeitAuswahlText, naechsteSaisonNummer, vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { stelleSeitenScrollWiederHer } from "@/lib/foundation/seiten-stand";
import { bewacheSpielRand, istWachEintrag, useSeitenName } from "@/lib/foundation/zurueck-ziel";


const TeamProfileClient = dynamic(() => import("@/app/foundation/team-profile/TeamProfileClient"), {
  ssr: false,
  loading: () => null,
});
const PlayerGeneratorPanel = dynamic(() => import("@/app/foundation/PlayerGeneratorPanelNewLook"), { ssr: false });
const FoundationTransfermarktV2Panel = dynamic(
  () => import("@/app/foundation/transfermarkt-v2/FoundationTransfermarktV2Panel"),
  {
    ssr: false,
    loading: () => <FoundationPanelSkeleton variant="marketV2" label="Transfermarkt wird geladen…" />,
  },
);
const TransferHistoryV2Client = dynamic(() => import("@/app/foundation/transfer-history-v2/TransferHistoryV2Client"), { ssr: false });
const FoundationSeasonV2Host = dynamic(() => import("@/app/foundation/season-v2/FoundationSeasonV2Host"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="seasonV2" label="Saisonstand wird geladen…" />,
});
const FoundationSeasonV2Panel = dynamic(() => import("@/app/foundation/season-v2/FoundationSeasonV2Panel"), {
  ssr: false,
});
const FoundationLineupPanel = dynamic(() => import("@/app/foundation/legacy-lineup-lab/FoundationLineupPanel"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="lineup" label="Taktik wird geladen…" />,
});
const FoundationTeamsDetailPanel = dynamic(() => import("@/app/foundation/teams-v2/FoundationTeamsDetailPanel"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="teams" label="Teams werden geladen…" />,
});
const FoundationSponsorsPanel = dynamic(() => import("@/app/foundation/sponsors-v2/FoundationSponsorsPanel"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="default" label="Sponsoren werden geladen…" />,
});
const TrainingCompactClient = dynamic(() => import("@/app/foundation/training-compact/TrainingCompactClient"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="trainingCompact" label="Training wird geladen…" />,
});
const FacilitiesV2Client = dynamic(() => import("@/app/foundation/facilities-v2/FacilitiesV2Client"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="default" label="Gebäude werden geladen…" />,
});
const FoundationHomeV2Panel = dynamic(() => import("@/app/foundation/home-v2/FoundationHomeV2Panel"), {
  ssr: false,
  loading: () => <FoundationPanelSkeleton variant="homeV2" label="Home wird geladen…" />,
});
const ScoutingModern = dynamic(() => import("@/app/foundation/scouting-modern/ScoutingModern"), {
  ssr: false,
});
const FoundationDebugGameStatePanel = dynamic(
  () => import("@/app/foundation/debug/FoundationDebugGameStatePanel"),
  { ssr: false },
);

const FOUNDATION_SEASON_SNAPSHOTS_ENDPOINT = "/api/season/snapshots";

const SEASON_V2_TOP_PLAYER_LIMIT = 32;
let runFoundationNavigationTransition: FoundationNavigationTransition = (callback) => {
  callback();
};

function abbreviateDisciplineName(value: string) {
  const normalized = value.trim();
  return (normalized.length > 0 ? normalized : "—").slice(0, 3).toLocaleUpperCase("de");
}

function formatPotentialRange(item: TransfermarktFreeAgentItem) {
  if (!item.potentialRange) {
    return "Range —";
  }
  return `${item.potentialRange.min}-${item.potentialRange.max}`;
}

function normalizeMarketTier(value: string | null | undefined): TransfermarktTier | null {
  const normalized = value === "99" ? "S+" : value;
  return normalized === "S+" ||
    normalized === "S" ||
    normalized === "A" ||
    normalized === "B" ||
    normalized === "C" ||
    normalized === "D" ||
    normalized === "E" ||
    normalized === "F"
    ? normalized
    : null;
}

// Hier stand eine zweite Kopie von `getTeamLogoModel`, die nur `team.logoPath` kannte und den statischen Index
// (`public/team-logos/`) ignorierte: die 8 neuen Teams (logoPath null) hatten deshalb auf Home, Saisonstand und
// Preisgeld nur Kürzel statt Wappen (Chris, 19.12.). Es gibt genau eine Logo-Rechenstelle: `lib/data/mediaAssets.ts`.

const SEASON_TOP_PLAYER_TEAM_TAG_COLORS: Record<string, { bg: string; border: string; text: string; glow: string }> = {
  "A-A": { bg: "rgba(125, 44, 48, 0.74)", border: "rgba(236, 92, 89, 0.82)", text: "#ffe0dc", glow: "rgba(236, 92, 89, 0.28)" },
  "B-B": { bg: "rgba(117, 65, 29, 0.76)", border: "rgba(245, 139, 57, 0.82)", text: "#ffe4ca", glow: "rgba(245, 139, 57, 0.25)" },
  "B-P": { bg: "rgba(44, 42, 62, 0.78)", border: "rgba(143, 130, 201, 0.8)", text: "#ebe7ff", glow: "rgba(143, 130, 201, 0.24)" },
  "C-C": { bg: "rgba(117, 90, 37, 0.76)", border: "rgba(247, 205, 91, 0.84)", text: "#fff1c8", glow: "rgba(247, 205, 91, 0.26)" },
  "C-S": { bg: "rgba(55, 78, 92, 0.76)", border: "rgba(159, 205, 225, 0.76)", text: "#e6f7ff", glow: "rgba(159, 205, 225, 0.22)" },
  "D-L": { bg: "rgba(63, 44, 79, 0.76)", border: "rgba(179, 116, 220, 0.8)", text: "#f1ddff", glow: "rgba(179, 116, 220, 0.24)" },
  "D-P": { bg: "rgba(111, 68, 89, 0.76)", border: "rgba(245, 154, 189, 0.78)", text: "#ffe1ee", glow: "rgba(245, 154, 189, 0.23)" },
  "G-G": { bg: "rgba(116, 86, 31, 0.78)", border: "rgba(250, 194, 70, 0.86)", text: "#fff0bd", glow: "rgba(250, 194, 70, 0.27)" },
  "H-R": { bg: "rgba(105, 34, 34, 0.78)", border: "rgba(241, 76, 68, 0.86)", text: "#ffe0dd", glow: "rgba(241, 76, 68, 0.27)" },
  "L-K": { bg: "rgba(51, 62, 78, 0.78)", border: "rgba(142, 169, 207, 0.76)", text: "#e8f0ff", glow: "rgba(142, 169, 207, 0.22)" },
  "L-R": { bg: "rgba(62, 55, 51, 0.78)", border: "rgba(185, 162, 139, 0.72)", text: "#f4e6d8", glow: "rgba(185, 162, 139, 0.2)" },
  "M-M": { bg: "rgba(101, 60, 35, 0.78)", border: "rgba(238, 145, 75, 0.84)", text: "#ffe5cf", glow: "rgba(238, 145, 75, 0.25)" },
  "M-S": { bg: "rgba(78, 40, 72, 0.78)", border: "rgba(210, 104, 183, 0.78)", text: "#ffdff7", glow: "rgba(210, 104, 183, 0.22)" },
  "N-N": { bg: "rgba(64, 54, 82, 0.78)", border: "rgba(176, 148, 227, 0.8)", text: "#eee5ff", glow: "rgba(176, 148, 227, 0.23)" },
  "N-W": { bg: "rgba(45, 84, 54, 0.78)", border: "rgba(121, 202, 131, 0.78)", text: "#def8df", glow: "rgba(121, 202, 131, 0.24)" },
  "P-C": { bg: "rgba(51, 75, 93, 0.78)", border: "rgba(101, 185, 225, 0.76)", text: "#dff5ff", glow: "rgba(101, 185, 225, 0.22)" },
  "P-S": { bg: "rgba(70, 52, 108, 0.78)", border: "rgba(169, 133, 255, 0.86)", text: "#eee5ff", glow: "rgba(169, 133, 255, 0.27)" },
  "R-C": { bg: "rgba(92, 45, 81, 0.78)", border: "rgba(231, 128, 203, 0.78)", text: "#ffe2f8", glow: "rgba(231, 128, 203, 0.24)" },
  "R-L": { bg: "rgba(40, 85, 61, 0.78)", border: "rgba(109, 215, 143, 0.82)", text: "#d9ffe5", glow: "rgba(109, 215, 143, 0.25)" },
  "R-R": { bg: "rgba(34, 87, 98, 0.78)", border: "rgba(83, 205, 225, 0.78)", text: "#d8fbff", glow: "rgba(83, 205, 225, 0.23)" },
  "S-C": { bg: "rgba(98, 46, 38, 0.78)", border: "rgba(236, 104, 83, 0.82)", text: "#ffe1dc", glow: "rgba(236, 104, 83, 0.25)" },
  "S-S": { bg: "rgba(75, 84, 96, 0.78)", border: "rgba(190, 205, 224, 0.78)", text: "#edf5ff", glow: "rgba(190, 205, 224, 0.22)" },
  "T-C": { bg: "rgba(62, 91, 74, 0.78)", border: "rgba(151, 217, 174, 0.76)", text: "#e2ffea", glow: "rgba(151, 217, 174, 0.22)" },
  "T-G": { bg: "rgba(70, 75, 80, 0.78)", border: "rgba(175, 185, 194, 0.76)", text: "#f0f4f8", glow: "rgba(175, 185, 194, 0.22)" },
  "T-T": { bg: "rgba(94, 61, 39, 0.78)", border: "rgba(226, 163, 90, 0.8)", text: "#ffe7ca", glow: "rgba(226, 163, 90, 0.23)" },
  "U-A": { bg: "rgba(44, 75, 91, 0.78)", border: "rgba(112, 185, 223, 0.76)", text: "#e2f6ff", glow: "rgba(112, 185, 223, 0.22)" },
  "V-D": { bg: "rgba(91, 45, 77, 0.78)", border: "rgba(229, 116, 193, 0.78)", text: "#ffe2f5", glow: "rgba(229, 116, 193, 0.22)" },
  "V-V": { bg: "rgba(76, 68, 100, 0.78)", border: "rgba(180, 160, 238, 0.78)", text: "#eee7ff", glow: "rgba(180, 160, 238, 0.23)" },
  "V-W": { bg: "rgba(75, 53, 90, 0.78)", border: "rgba(190, 137, 225, 0.78)", text: "#f5e1ff", glow: "rgba(190, 137, 225, 0.22)" },
  "W-L": { bg: "rgba(64, 73, 77, 0.78)", border: "rgba(165, 190, 198, 0.76)", text: "#e9f6f9", glow: "rgba(165, 190, 198, 0.2)" },
  "W-W": { bg: "rgba(42, 72, 111, 0.78)", border: "rgba(104, 168, 244, 0.84)", text: "#ddecff", glow: "rgba(104, 168, 244, 0.25)" },
  "Z-H": { bg: "rgba(50, 77, 116, 0.78)", border: "rgba(92, 164, 245, 0.84)", text: "#e0efff", glow: "rgba(92, 164, 245, 0.25)" },
};

function hashTeamColorSeed(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function getPpAreaKeyForDisciplineCategory(category: string | null | undefined): Exclude<PpAreaKey, "total"> | null {
  if (category === "power") return "pow";
  if (category === "speed") return "spe";
  if (category === "mental") return "men";
  if (category === "social") return "soc";
  return null;
}

function pickRatingsForPlayerIds<T>(ratingsById: Map<string, T>, playerIds: string[]): Map<string, T> {
  const picked = new Map<string, T>();
  for (const playerId of playerIds) {
    const rating = ratingsById.get(playerId);
    if (rating !== undefined) {
      picked.set(playerId, rating);
    }
  }
  return picked;
}

// Hier stand bis zum Audit vom 11.08. eine zweite, aeltere Kopie von
// `getPlayerPortraitBrowserUrl` — ohne statischen Portrait-Index und ohne
// Varianten-Suffixe. Sie hatte in dieser Datei keinen einzigen Aufrufer (die
// Datei nutzt ausschliesslich `getPlayerPortraitModel`), waere aber genau in
// dem Moment falsch geworden, in dem jemand Bilder nach `public/portraits/`
// legt und `npm run portraits:index` laeuft: dann liefert das Modell in
// `lib/data/mediaAssets.ts` einen statischen Pfad und diese Kopie weiter null.
// Ersatzlos entfernt — es gibt genau eine Portrait-Rechenstelle.

function WarningList({
  title,
  warnings,
}: {
  title: string;
  warnings: string[];
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{title}</h2>
      </div>
      {warnings.length > 0 ? (
        <ul className="warning-list">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">Aktuell keine offenen Punkte.</p>
      )}
    </section>
  );
}


export function useFoundationShellRouterBodyScope({
  initialReadSource,
  initialSelectedTeamId,
  initialSaveId,
  initialView,
  initialPersistenceState,
  initialActiveOwnerId,
}: FoundationPageClientProps): FoundationShellRouterBodyProps {
  const foundationPageState = useFoundationPageState({
    initialReadSource,
    initialSelectedTeamId,
    initialSaveId,
    initialView,
    initialPersistenceState,
    initialActiveOwnerId,
  });
  const {
    initialPersistedSave, initialClientGameState, initialOwnershipDraft, gameStateRef, commandSearchInputRef, marketValueFilterManualRef, marketCashLimitTeamRef, aiPreseasonRunStartedRef, seasonBriefingAutoOpenedRef, seasonBriefingDismissedRef,
    aiLineupEnsureRunStartedRef, pendingTeamActivationRef, seasonOverviewScopeRef, gameState, setGameState, teamIdentityDraft, setTeamIdentityDraft, teamControlDraft, setTeamControlDraft, gameModeOwnershipChrisIds,
    setGameModeOwnershipChrisIds, gameModeOwnershipFrankyIds, setGameModeOwnershipFrankyIds, teamStrategyDraft, setTeamStrategyDraft, teamIdentityMessage, setTeamIdentityMessage, teamControlMessage, setTeamControlMessage, teamStrategyMessage,
    setTeamStrategyMessage, saveSummaries, setSaveSummaries, activeSaveId, setActiveSaveId, foundationSaveMode, setFoundationSaveMode, roomContext, setRoomContext, roomLiveState,
    setRoomLiveState, roomActivityNotice, setRoomActivityNotice, activeSaveName, setActiveSaveName, isSaveBusy, setIsSaveBusy, readMeta, setReadMeta, selectedTeamId,
    setSelectedTeamId, activeManagerTeamSource, setActiveManagerTeamSource, activeOwnerId, setActiveOwnerId, teamContextFilter, setTeamContextFilter, activeManagerTeamWarning, setActiveManagerTeamWarning, activeView,
    setActiveView, homeV2Tab, setHomeV2Tab, prizeFinanceTab, setPrizeFinanceTab, playerProfileTab, setPlayerProfileTab, playerProfileData, setPlayerProfileData, playerProfileLoading,
    setPlayerProfileLoading, inboxV2SelectedItemId, setInboxV2SelectedItemId, selectedEncyclopediaEntryId, setSelectedEncyclopediaEntryId, lineupFocusRequestKey, setLineupFocusRequestKey, playoffAnsichtOffen, setPlayoffAnsichtOffen, lineupDraftBoardView,
    setLineupDraftBoardView, scoutingCenterTab, setScoutingCenterTab, scoutingReportSelectedPlayerId, setScoutingReportSelectedPlayerId, showCommandPalette, setShowCommandPalette, commandSearch, setCommandSearch, showExtendedTeamPanels, setShowExtendedTeamPanels, showGameFlowPanel,
    setShowGameFlowPanel, inboxCategoryFilter, setInboxCategoryFilter, inboxIncludeDone, setInboxIncludeDone, inboxIncludeDismissed, setInboxIncludeDismissed, selectedMatchdaySummaryId, setSelectedMatchdaySummaryId, teamSettingsSearch,
    setTeamSettingsSearch, showTeamDisciplines, setShowTeamDisciplines, selectedTeamDetailTab, setSelectedTeamDetailTab, showTeamContractPreviewRows, setShowTeamContractPreviewRows, teamRosterFocusMode,
    setTeamRosterFocusMode, showSelectedRosterPpsBreakdown, setShowSelectedRosterPpsBreakdown, trainingModeDraft, setTrainingModeDraft, trainingClassDraft, setTrainingClassDraft, trainingDevelopmentFilter, setTrainingDevelopmentFilter, trainingFacilityPreviewId,
    setTrainingFacilityPreviewId, seasonTableMode, setSeasonTableMode, showSeasonTopPlayerAreas, setShowSeasonTopPlayerAreas, tableSorts, setTableSorts, playerScope,
    setPlayerScope, playerTeamFilter, setPlayerTeamFilter, playerClassFilter, setPlayerClassFilter, playerBracketFilter, setPlayerBracketFilter, marketClassFilter, setMarketClassFilter, marketRaceFilter, setMarketRaceFilter, marketSubclassFilter,
    setMarketSubclassFilter, marketAlignmentFilter, setMarketAlignmentFilter, marketGenderFilter, setMarketGenderFilter, marketPositiveTraitFilter, setMarketPositiveTraitFilter, marketNegativeTraitFilter, setMarketNegativeTraitFilter, marketBracketFilter,
    setMarketBracketFilter, marketTeamId, setMarketTeamId, marketFocusPlayerId, setMarketFocusPlayerId, foundationPanel, setFoundationPanel, foundationFacilityTarget, setFoundationFacilityTarget, marketSearch,
    setMarketSearch, marketMaxValue, setMarketMaxValue, marketMaxSalary, setMarketMaxSalary, marketMinRatio, setMarketMinRatio, marketMinPow, setMarketMinPow, marketMinSpe,
    setMarketMinSpe, marketMinMen, setMarketMinMen, marketMinSoc, setMarketMinSoc, marketShowAdvancedColumns, setMarketShowAdvancedColumns, marketShowAutoAnalysis, setMarketShowAutoAnalysis, marketShowTransferRecap,
    setMarketShowTransferRecap, marketRenderLimit, setMarketRenderLimit, marketLoadingMore, setMarketLoadingMore, historyLoadingMore, setHistoryLoadingMore, bootstrapError, setBootstrapError, persistenceError,
    setPersistenceError, saveSyncError, setSaveSyncError, marketReloadToken, setMarketReloadToken, marketFeed, setMarketFeed, marketBuyBusy, setMarketBuyBusy, marketBuyError,
    setMarketBuyError, marketBuySuccess, setMarketBuySuccess, foundationActionFeedback, setFoundationActionFeedback, seasonBriefingOpen, setSeasonBriefingOpen, freshSeasonStartMessage, setFreshSeasonStartMessage, 
    
    marketBuyPreview, setMarketBuyPreview, marketBuyPreviewContext,
    setMarketBuyPreviewContext, marketNegotiationOutcome, setMarketNegotiationOutcome, marketPreviewPlayerId, setMarketPreviewPlayerId, marketPreviewPlayerSummary, setMarketPreviewPlayerSummary, marketBuySubject, setMarketBuySubject, marketSellBusy, setMarketSellBusy, marketSellError,
    setMarketSellError, marketSellSuccess, setMarketSellSuccess, marketSellPreview, setMarketSellPreview, marketSellPeekSubject, setMarketSellPeekSubject, marketSellPeekPreview, setMarketSellPeekPreview, marketSellPeekBusy, setMarketSellPeekBusy, marketSellPeekError, setMarketSellPeekError, contractRenewalBusy, setContractRenewalBusy, contractRenewalMessage, setContractRenewalMessage, contractRenewalError,
    setContractRenewalError, contractRenewalNegotiation, setContractRenewalNegotiation, sponsorChoiceBusy, setSponsorChoiceBusy, sponsorChoiceMessage, setSponsorChoiceMessage, sponsorUebernahmeBusy, setSponsorUebernahmeBusy, sponsorUebernahmeMessage, setSponsorUebernahmeMessage, marketSellSubject,
    setMarketSellSubject, marketSellRiskAcknowledged, setMarketSellRiskAcknowledged, marketContractLengthDraft, setMarketContractLengthDraft, marketContractShapeDraft, setMarketContractShapeDraft, marketOfferedSalaryDraft, setMarketOfferedSalaryDraft, marketAiTeamScope,
    setMarketAiTeamScope, marketAiPreviewBusy, setMarketAiPreviewBusy, marketAiPreviewError, setMarketAiPreviewError, marketAiPreviewFeed, setMarketAiPreviewFeed, marketAiPreviewSelectedTeamId, setMarketAiPreviewSelectedTeamId, marketAiSellTeamScope,
    setMarketAiSellTeamScope, marketAiSellPreviewBusy, setMarketAiSellPreviewBusy, marketAiSellPreviewError, setMarketAiSellPreviewError, marketAiSellPreviewFeed, setMarketAiSellPreviewFeed, marketAiSellPreviewSelectedTeamId, setMarketAiSellPreviewSelectedTeamId, marketAiPlanTeamScope,
    setMarketAiPlanTeamScope, marketAiPlanPreviewBusy, setMarketAiPlanPreviewBusy, marketAiPlanPreviewError, setMarketAiPlanPreviewError, marketAiPlanPreviewFeed, setMarketAiPlanPreviewFeed, marketAiPlanPreviewSelectedTeamId, setMarketAiPlanPreviewSelectedTeamId, marketAiCompareTeamScope,
    setMarketAiCompareTeamScope, marketAiCompareBusy, setMarketAiCompareBusy, marketAiCompareError, setMarketAiCompareError, marketAiCompareFeed, setMarketAiCompareFeed, marketAiCompareSelectedTeamId, setMarketAiCompareSelectedTeamId, marketAiApplyBusy,
    setMarketAiApplyBusy, marketAiApplyFeed, setMarketAiApplyFeed, marketAiApplyIncludeWarnings, setMarketAiApplyIncludeWarnings, rosterFillBusy, setRosterFillBusy, rosterFillFeed, setRosterFillFeed, aiPreseasonBusy,
    setAiPreseasonBusy, aiPreseasonFeed, setAiPreseasonFeed, aiLineupEnsureBusy, setAiLineupEnsureBusy, aiLineupEnsureFeed, setAiLineupEnsureFeed, cockpitAiBatchApplyFeed, setCockpitAiBatchApplyFeed, cockpitAiIncludeWarningTeams, setCockpitAiIncludeWarningTeams, cockpitAiOverwriteExisting, setCockpitAiOverwriteExisting, cockpitBusyKey, setCockpitBusyKey, aiPickAuditBusy, setAiPickAuditBusy, aiPickAuditFeed,
    setAiPickAuditFeed, seasonStartResetBusy, setSeasonStartResetBusy, seasonStartResetFeed, setSeasonStartResetFeed, teamProfileTeamId, setTeamProfileTeamId, historyFeed, setHistoryFeed, transferRecapFeed,
    setTransferRecapFeed, resolvePreviewFeed, setResolvePreviewFeed, matchdayMvpScoringFeed, setMatchdayMvpScoringFeed, matchdayMvpForceReplaceExisting, setMatchdayMvpForceReplaceExisting, resultApplyFeed, setResultApplyFeed, standingsPreviewFeed,
    setStandingsPreviewFeed, standingsApplyFeed, setStandingsApplyFeed, disciplineCategoryFilter, setDisciplineCategoryFilter, rankLeagueFilter, setRankLeagueFilter, seasonManagementFeed, setSeasonManagementFeed, facilityUpgradeBusy, setFacilityUpgradeBusy, facilityUpgradePreview,
    setFacilityUpgradePreview, facilityUpgradeError, setFacilityUpgradeError, facilityUpgradeSuccess, setFacilityUpgradeSuccess, facilityMaintenanceBusy, setFacilityMaintenanceBusy, facilityMaintenancePreview, setFacilityMaintenancePreview, facilityMaintenanceError,
    setFacilityMaintenanceError, facilityMaintenanceSuccess, setFacilityMaintenanceSuccess, specialistWingVariantDraft, setSpecialistWingVariantDraft, preSeasonWorkflowBusy, setPreSeasonWorkflowBusy, preSeasonWorkflowFeed, setPreSeasonWorkflowFeed, preSeasonWorkflowError,
    setPreSeasonWorkflowError, seasonTransitionBusy, setSeasonTransitionBusy, seasonTransitionFeed, setSeasonTransitionFeed, seasonCompletionFeed, setSeasonCompletionFeed, seasonTransitionError, setSeasonTransitionError, seasonStandingsFeed,
    setSeasonStandingsFeed, seasonStandingsLoading, setSeasonStandingsLoading, seasonStandingsMode, setSeasonStandingsMode, seasonOverviewSeasonId, setSeasonOverviewSeasonId, prizePreviewFeed, setPrizePreviewFeed, cashApplyFeed,
    setCashApplyFeed, matchdayAdvanceFeed, setMatchdayAdvanceFeed, matchdayAutoRunFeed, setMatchdayAutoRunFeed, matchdayAutoRunIncludeWarningLineups, setMatchdayAutoRunIncludeWarningLineups, matchdayAutoRunOverwriteExistingLineups, setMatchdayAutoRunOverwriteExistingLineups, matchdayAutoRunStopOnTie,
    setMatchdayAutoRunStopOnTie, wholeSeasonDryRunFeed, setWholeSeasonDryRunFeed, seasonSnapshotFeed, setSeasonSnapshotFeed, wholeSeasonIncludeWarningLineups, setWholeSeasonIncludeWarningLineups, wholeSeasonOverwriteExistingLineups, setWholeSeasonOverwriteExistingLineups, wholeSeasonStopOnTie,
    setWholeSeasonStopOnTie, wholeSeasonMaxMatchdays, setWholeSeasonMaxMatchdays, adminSimulationSeasonCount, setAdminSimulationSeasonCount, adminSimulationMode, setAdminSimulationMode, adminSimulationFullChurn, setAdminSimulationFullChurn, adminSimulationInjuries,
    setAdminSimulationInjuries, adminSimulationRun, setAdminSimulationRun, adminSimulationBusy, setAdminSimulationBusy, adminSimulationError, setAdminSimulationError, adminBalancingDraft, setAdminBalancingDraft, adminBalancingMessage,
    setAdminBalancingMessage, adminBalancingBusy, setAdminBalancingBusy, historySeasonFilter, setHistorySeasonFilter, historyTeamFilter, setHistoryTeamFilter, historyTypeFilter, setHistoryTypeFilter, historyClassFilter,
    setHistoryClassFilter, historySourceFilter, setHistorySourceFilter, historySearch, setHistorySearch, tableColumnPreferences, setTableColumnPreferences,
  } = foundationPageState;

  // KOOP: der Einstiegs-Flow, der fuer DIESE Sitzung gilt — nie das geteilte Top-Level-Objekt
  // direkt lesen/schreiben, siehe `NewGameFlowState.byParticipant` (olyDataTypes.ts) und
  // `lib/game/new-game-flow-scope.ts`. Ohne aktiven Raum (`roomContext` null, Solo) liefert der
  // Resolver exakt das Top-Level-Objekt zurueck — bit-identisch zum Verhalten vor der Trennung.
  const activeNewGameFlow = resolveScopedNewGameFlow(gameState.seasonState.newGameFlow, roomContext?.participantId ?? null);

  const [historyPage, setHistoryPage] = useState(1);
  const [assignTeamCaptainBusy, setAssignTeamCaptainBusy] = useState(false);
  const [leagueLeadersReturnContext, setLeagueLeadersReturnContext] = useState<{
    playerId: string;
    playerName: string;
  } | null>(null);
  useEffect(() => {
    setHistoryPage(1);
  }, [activeSaveId]);

  // Aktions-Feedback beim View-Wechsel leeren, damit ein "Kapitän ernannt" o.ä.
  // nicht veraltet über anderen Ansichten stehen bleibt.
  useEffect(() => {
    setFoundationActionFeedback((current) => (current?.neuLaden ? current : null));
  }, [activeView, setFoundationActionFeedback]);

  // Erfolg/Info/Warnung nach kurzer Zeit selbst ausblenden; Fehler bleiben
  // stehen, bis sie manuell geschlossen werden oder der User wegnavigiert.
  useEffect(() => {
    if (!foundationActionFeedback) {
      return;
    }
    if (foundationActionFeedback.neuLaden || foundationActionFeedback.tone === "error" || foundationActionFeedback.tone === "blocked") {
      return;
    }
    const timer = setTimeout(() => setFoundationActionFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [foundationActionFeedback, setFoundationActionFeedback]);

  // Manuelle Spieltags-Auswahl (Ergebnis-Dropdown) beim Spieltagswechsel zurücksetzen,
  // damit Arena-/Ergebnis-Ansicht nicht dauerhaft einen alten Spieltag zeigen.
  useEffect(() => {
    setSelectedMatchdaySummaryId(null);
  }, [gameState.matchdayState.matchdayId, setSelectedMatchdaySummaryId]);

  const activeTransferMarketTab = "v2" as const;
  const isTransferMarketViewActive = activeView === "marketV2";
  const activeTransferHistoryTab = "v2" as const;
  const isTransferHistoryViewActive = activeView === "historyV2" || activeView === "history";
  const shouldBuildTeamsHeavyComparison = activeView === "teams" && showExtendedTeamPanels;
  const shouldBuildDisciplineRanks = resolveShouldBuildDisciplineRanks({
    activeView: activeView as FoundationViewId,
    shouldBuildTeamsHeavyComparison,
  });
  const shouldBuildTeamHistory = shouldBuildTeamsHeavyComparison;
  const shouldBuildTrainingCompactView = activeView === "trainingCompact" || activeView === "training";
  const shouldBuildTrainingFacilitiesView = activeView === "trainingV2" || activeView === "facilitiesOverviewV2";
  const shouldBuildTrainingView = shouldBuildTrainingCompactView || shouldBuildTrainingFacilitiesView;
  const shouldBuildPlayerProfileTrainingRow = activeView === "playerProfile" && Boolean(playerProfileData);
  const shouldBuildPlayerDirectory = activeView === "players";
  const shouldBuildMarketView = isTransferMarketViewActive;
  const shouldBuildScoutingHubView = activeView === "scoutingCenterV2";
  const shouldBuildHomeV2Overview = activeView === "homeV2";
  const shouldBuildTransferHistoryView = isTransferHistoryViewActive;
  const shouldBuildDebugView = activeView === "debug";
  const shouldBuildTeamContracts = activeView === "teams" && selectedTeamDetailTab === "contracts";
  const shouldBuildExtendedTeamPanels = activeView === "teams" && showExtendedTeamPanels;
  const shouldBuildTeamsView = resolveShouldBuildTeamsView(activeView);
  const shouldLoadTransferHistoryFeed = resolveShouldLoadTransferHistoryFeed(activeView as FoundationViewId);
  const shouldLoadPrizePreviewFeed = resolveShouldLoadPrizePreviewFeed(
    activeView as FoundationViewId,
    prizeFinanceTab,
  );
  const shouldLoadStandingsPreviewFeed = resolveShouldLoadStandingsPreviewFeed(activeView as FoundationViewId);
  const shouldLoadSeasonManagementFeed = resolveShouldLoadSeasonManagementFeed(activeView as FoundationViewId, homeV2Tab);
  const shouldBuildGameFlow = shouldBuildFoundationGameFlow(activeView, homeV2Tab);
  const shouldBuildGameInbox = shouldBuildGameFlow;
  /**
   * Die HQ-Uebersicht malt zuerst, rechnet danach. Die Liga-Heat-Pools sind der teure Teil der
   * Seite; frueher hingen sie an dieser Sperre und wurden erst gebaut, wenn der Browser Luft
   * hatte. Beim Umbau in `fd984c8` fiel die Sperre heraus — `shouldBuildFoundationLeagueHeatPools`
   * faellt ohne sie auf `?? true` zurueck, seither rechnet die Seite sofort mit.
   *
   * `false` bei jedem Wechsel: wer die HQ-Seite verlaesst und zurueckkommt, soll wieder erst das
   * Geruest sehen. `requestIdleCallback` mit 1500 ms Deckel, damit es auch dann kommt, wenn der
   * Browser nie zur Ruhe kommt; ohne `requestIdleCallback` ein `setTimeout(0)`.
   */
  const [homeV2OverviewHeavyReady, setHomeV2OverviewHeavyReady] = useState(false);
  useEffect(() => {
    setHomeV2OverviewHeavyReady(false);
    if (activeView !== "homeV2") {
      return;
    }
    const schedule =
      typeof requestIdleCallback === "function"
        ? requestIdleCallback(() => setHomeV2OverviewHeavyReady(true), { timeout: 1500 })
        : window.setTimeout(() => setHomeV2OverviewHeavyReady(true), 0);
    return () => {
      if (typeof cancelIdleCallback === "function") {
        cancelIdleCallback(schedule);
      } else {
        window.clearTimeout(schedule);
      }
    };
  }, [activeView]);
  const shouldLoadSeasonOverviewFeed =
    activeView === "seasonV2" ||
    activeView === "prize" ||
    activeView === "ranks" ||
    activeView === "diszis" ||
    activeView === "leagueLeaders" ||
    activeView === "recordsLegends" ||
    activeView === "allTimeTable";
  const shouldLoadTeamsHistoryOverview = activeView === "teams" && showExtendedTeamPanels;
  const shouldLoadSeasonOverviewFeedActive = shouldLoadSeasonOverviewFeed || shouldLoadTeamsHistoryOverview;
  const isFoundationBootstrapState = gameState.season.id === "loading" || selectedTeamId === "loading-team";
  const shouldBuildSeasonStandRowsGate = shouldBuildSeasonStandRows({
    activeView: activeView as FoundationViewId,
    shouldBuildTeamsView,
    shouldBuildHomeV2Overview,
  });
  const shouldBuildFullSeasonStandRowsGate = shouldBuildFullSeasonStandRows({
    activeView: activeView as FoundationViewId,
    shouldBuildTeamsView,
    shouldBuildHomeV2Overview,
  });
  const shouldBuildSeasonHistorySnapshotsGate = shouldBuildSeasonHistorySnapshots({
    activeView: activeView as FoundationViewId,
    shouldLoadSeasonOverviewFeedActive,
  });
  const shouldBuildSeasonOverviewOptionsGate = shouldBuildSeasonOverviewOptions({
    shouldBuildSeasonHistorySnapshots: shouldBuildSeasonHistorySnapshotsGate,
  });
  const shouldBuildPpAreaRowsGate = shouldBuildPpAreaRows(activeView as FoundationViewId);
  const shouldBuildSeasonFormBonusGate = shouldBuildPpAreaRowsGate || activeView === "seasonV2" || shouldBuildTeamsView;
  const shouldBuildSelectedStandingRowGate = shouldBuildSelectedStandingRow({
    activeView: activeView as FoundationViewId,
    shouldBuildSeasonStandRows: shouldBuildSeasonStandRowsGate,
  });
  // Only "teams" (FoundationTeamsDetailPanel) and "prize" (FoundationSponsorsPanel) render
  // the commercial rating; buildSponsorCommercialRating() runs a full league-wide
  // buildTeamSeasonOverviewRows() scan, so keep this narrower than shouldBuildSelectedStandingRowGate
  // (which also fires for ranks/diszis/season/cockpit) to avoid recomputing it on every tab.
  const shouldBuildSponsorCommercialRatingGate = shouldBuildTeamsView || activeView === "prize";


  useEffect(() => {
    setRoomContext(readFoundationRoomContextFromLocation());
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const prefetchHeavyFoundationPanels = () => {
      void import("@/app/foundation/season-v2/FoundationSeasonV2Panel");
      void import("@/app/foundation/teams-v2/FoundationTeamsDetailPanel");
      void import("@/app/foundation/legacy-lineup-lab/FoundationLineupPanel");
      void import("@/app/foundation/transfermarkt-v2/FoundationTransfermarktV2Panel");
    };

    const schedule =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback.bind(window)
        : (callback: () => void) => window.setTimeout(callback, 1200);

    const cancel =
      typeof window.cancelIdleCallback === "function"
        ? window.cancelIdleCallback.bind(window)
        : (handle: number) => window.clearTimeout(handle);

    const handle = schedule(prefetchHeavyFoundationPanels);
    return () => cancel(handle);
  }, []);

  useEffect(() => {
    if (!roomContext) {
      setRoomLiveState(null);
      setRoomActivityNotice(null);
      return undefined;
    }

    const currentRoomContext = roomContext;
    const socket = getClientSocket();

    function handleRoomJoined(payload: { roomCode: string; state: OlyRoomState }) {
      if (payload.roomCode.toUpperCase() !== currentRoomContext.roomCode.toUpperCase()) {
        return;
      }
      setRoomLiveState(payload.state);
    }

    function handleRoomState(state: OlyRoomState) {
      if (state.roomCode.toUpperCase() !== currentRoomContext.roomCode.toUpperCase()) {
        return;
      }
      setRoomLiveState(state);
    }

    socket.on("roomJoined", handleRoomJoined);
    socket.on("roomState", handleRoomState);
    function handleRoomError(payload: { roomCode?: string; message?: string }) {
      if (payload.roomCode && payload.roomCode.toUpperCase() !== currentRoomContext.roomCode.toUpperCase()) {
        return;
      }
      /**
       * BEFUND F6 (Aufgabe #44): hier wurde JEDER `roomError` als abgelaufene Sitzung behandelt —
       * `setRoomLiveState(null)` raeumt die Raum-Bedienleiste weg, dazu die Meldung
       * "Room-Session abgelaufen". Die grosse Mehrheit der `roomError`-Meldungen sind aber
       * normale Fach-Ablehnungen aus `room-store.ts` ("Nur der Host darf …", "Arena wartet noch
       * auf Ready …", "Room-Flow ist noch blockiert …"). Ein Doppelklick des Gasts riss dem
       * Spieler damit die Bedienung weg und behauptete zusaetzlich etwas Falsches.
       *
       * Der Raum ist in diesen Faellen nachweislich noch da — die Ablehnung kam ja aus ihm.
       * Also: Meldung anzeigen, Bedienleiste stehen lassen. Nur die Meldungen aus
       * `istRoomSitzungsFehler` (Raum weg / Sitzplatz ungueltig) raeumen weiterhin auf.
       */
      if (!istRoomSitzungsFehler(payload.message)) {
        setFoundationActionFeedback({
          tone: "warning",
          title: "Aktion abgelehnt",
          detail: payload.message ?? "Die Raum-Aktion wurde abgelehnt.",
        });
        return;
      }
      setRoomLiveState(null);
      setFoundationActionFeedback({
        tone: "warning",
        title: "Room-Session abgelaufen",
        detail: payload.message ?? "Der gespeicherte Sitzplatz ist ungültig. Bitte Room neu öffnen oder Save neu laden.",
      });
    }
    socket.on("roomError", handleRoomError);

    // S10: (Re-)identify this socket with the room/seat. Socket.io re-fires "connect"
    // after every successful reconnection (transport blip, laptop sleep, dev-server
    // restart) with a NEW socket id — without re-emitting rejoinRoom here, the server
    // (see markDisconnected/rejoinRoom in lib/room/room-store.ts) keeps the participant
    // "offline" forever and every gameplay write 403s with participant_offline until a
    // full manual reload. rejoinRoom is idempotent (findSeatByToken rebinds the existing
    // seat/participant by seatToken, it never mints a new participant), so re-emitting it
    // on every connect - including the initial one - is safe.
    function handleConnect() {
      socket.emit("rejoinRoom", {
        roomCode: currentRoomContext.roomCode,
        seatToken: currentRoomContext.seatToken,
      });
    }
    socket.on("connect", handleConnect);
    handleConnect();

    return () => {
      socket.off("roomJoined", handleRoomJoined);
      socket.off("roomState", handleRoomState);
      socket.off("roomError", handleRoomError);
      socket.off("connect", handleConnect);
    };
  }, [roomContext]);

  useEffect(() => {
    if (!roomContext?.saveId || roomContext.saveId === activeSaveId || isSaveBusy) {
      return;
    }
    void runSaveAction({ action: "activate", saveId: roomContext.saveId });
  }, [activeSaveId, isSaveBusy, roomContext?.saveId]);

  useEffect(() => {
    setAdminBalancingDraft(resolveAdminBalancingConfig(gameState.seasonState.adminBalancingConfig));
    setAdminBalancingMessage(null);
  }, [activeSaveId, gameState.seasonState.adminBalancingConfig]);

  function updateAdminClassWeight(className: string, attribute: PlayerGeneratorAttributeName, value: number) {
    setAdminBalancingDraft((current) => ({
      ...current,
      classProgressionWeights: {
        ...current.classProgressionWeights,
        [className]: {
          ...current.classProgressionWeights[className],
          [attribute]: Number.isFinite(value) ? value : 0,
        },
      },
    }));
    setAdminBalancingMessage(null);
  }

  function updateAdminTraitTrainingFactor(trait: string, value: number) {
    setAdminBalancingDraft((current) => ({
      ...current,
      traitTrainingFactorsPct: {
        ...current.traitTrainingFactorsPct,
        [trait]: Number.isFinite(value) ? value : 0,
      },
    }));
    setAdminBalancingMessage(null);
  }

  function updateAdminPrizePercent(index: number, value: number) {
    setAdminBalancingDraft((current) => {
      const prizeMoneyPercents = [...current.prizeMoneyPercents];
      prizeMoneyPercents[index] = Math.max(0, Number.isFinite(value) ? value : 0);
      return {
        ...current,
        prizeMoneyPercents,
      };
    });
    setAdminBalancingMessage(null);
  }

  // Beim allerersten Rendern laufen Effekte (z. B. „team_confirm“ automatisch abschliessen) noch vor dem
  // `setRoomContext`-Mount-Effekt. Ohne diesen Rueckfall auf die URL ging der Schreibvorgang eines
  // Raum-Teilnehmers ohne Sitz-Angaben raus (401, danach „Save-Konflikt“ durch den Ganz-Stand-PUT).
  function raumKontextJetzt() {
    return roomContext ?? readFoundationRoomContextFromLocation();
  }

  function withRoomBody<T extends Record<string, unknown>>(body: T) {
    const targetTeamId = typeof body.teamId === "string" ? body.teamId : selectedTeamId;
    const targetControl = targetTeamId
      ? buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[targetTeamId]
      : null;
    // KEIN `activeOwnerId` mehr hier (Stufe 0.3, Befund B2): dieses Feld trug die Owner-ID des
    // ZIELTEAMS, nicht die eigene — der Server las das bis eben direkt als Besitznachweis
    // (`authorizeLocalSingleplayerTeamWrite`), womit jeder Schreibversuch auf ein `manual`-Team
    // automatisch bestand. Der Server bestimmt die Identitaet jetzt selbst (Sitz-Token im Raum,
    // sonst die angemeldete Sitzung) — ein Feld, das der Server ignoriert, aber weiter mitschickt,
    // waere nur irrefuehrend fuer alle, die diesen Code lesen.
    return withRoomContextBody(
      {
        ...body,
        activeManagerTeamId: targetTeamId || selectedTeamId,
        controlMode: targetControl?.controlMode ?? null,
      },
      raumKontextJetzt(),
    );
  }

  const shouldLoadTransferRecapFeed = false;
  const isMarketSellPanelOpen = foundationPanel === "sell" && marketSellSubject != null;
  const isMarketOfferPanelOpen = foundationPanel === "offer";
  const shouldBuildPlayerRatings =
    shouldBuildMarketView ||
    shouldBuildPlayerDirectory ||
    shouldBuildTrainingView ||
    shouldBuildHomeV2Overview ||
    isMarketSellPanelOpen ||
    isMarketOfferPanelOpen ||
    shouldBuildExtendedTeamPanels ||
    activeView === "teams" ||
    activeView === "teamProfile" ||
    activeView === "seasonV2" ||
    activeView === "ranks" ||
    activeView === "diszis" ||
    activeView === "leagueLeaders" ||
    activeView === "recordsLegends" ||
    activeView === "prize" ||
    // Diszi-Buehne (matchdayArena): OVR-Anzeigen dort (Chips, Hover-Vorschau, Spieler-/
    // Team-Karte) muessen dieselbe ligaweite OVR zeigen wie Kader/Spielerprofil, nicht
    // eine aus dem kompakten Client-Payload lokal nachgerechnete (siehe
    // docs/CLIENT_PAYLOAD_LEERE_ABLEITUNGEN.md — hier keine leere, sondern eine PLAUSIBLE
    // FALSCHE Zahl, weil disciplineResults/matchdayResults dort bis auf den aktiven
    // Spieltag gestrichen sind).
    activeView === "matchdayArena";
  const shouldBuildSeasonTopPlayerRows =
    activeView === "seasonV2" ||
    activeView === "ranks" ||
    activeView === "diszis" ||
    activeView === "leagueLeaders" ||
    activeView === "recordsLegends" ||
    activeView === "prize";
  const shouldBuildLeagueLeaderBoards = activeView === "ranks" || activeView === "leagueLeaders" || activeView === "recordsLegends";
  const shouldBuildAllTimeTable = activeView === "allTimeTable";
  const shouldLoadSeasonLedger = shouldBuildPlayerDirectory;
  const shouldLoadSeasonRatings = shouldBuildPlayerRatings || shouldBuildTrainingView;
  const shouldFetchSeasonRatingsFromApi = shouldLoadSeasonRatings && !shouldLoadSeasonLedger;
  // Kennung der geladenen Listen: bleibt stehen, wenn ein eigener Klick an ihnen nichts ändert (`nachlade-version.ts`).
  const seasonContentSignatureJetzt = useMemo(
    () => buildServerListenKennung({ ...gameState, saveVersion: nachladeVersion(activeSaveId, gameState.saveVersion ?? 0) }),
    [activeSaveId, gameState],
  );
  // Wertungen und Spielerverzeichnis bleiben zusätzlich nach dem Speichern der eigenen Aufstellung stehen.
  const leistungsSignatureJetzt = useMemo(() => {
    const stand = leistungsStand(activeSaveId, gameState.saveVersion ?? 0, gameState.seasonState.lineupDrafts?.length ?? 0);
    return buildServerListenKennung({
      ...gameState,
      saveVersion: stand.version,
      seasonState: { ...gameState.seasonState, lineupDrafts: { length: stand.entwuerfe } as GameState["seasonState"]["lineupDrafts"] },
    });
  }, [activeSaveId, gameState]);
  // Direkt nach der Abgabe holt die Seite erst das Arena-Bild, dann die Listen (`arena-bild-vorrang.ts`).
  const seasonContentSignature = useBisArenaBild(seasonContentSignatureJetzt);
  // Was der Browser selbst aus dem Stand rechnet, braucht die volle Kennung samt Saisonarchiv.
  const ableitungsKennung = useBisArenaBild(
    useMemo(
      () => buildGameStateContentSignature({ ...gameState, saveVersion: nachladeVersion(activeSaveId, gameState.saveVersion ?? 0) }),
      [activeSaveId, gameState],
    ),
  );
  const leistungsSignature = useBisArenaBild(leistungsSignatureJetzt);
  useEffect(() => {
    if (activeView !== "matchdayArena") arenaBildSteht();
  }, [activeView]);
  // Auch der Teams-Tab braucht den Directory-Slice: seine Kader-/Verträge-
  // Rostertabelle zeigt pro Spieler ausklappbare Disziplin-PPs, und die stehen
  // nur im SERVER-gerechneten Slice richtig drin (der Client hält den kompakten
  // Payload, siehe `disciplinePointsByPlayerId` in player-directory-slice.ts).
  // Der Slice ist modulweit nach saveId/seasonId/contentSignature gecacht —
  // wer vorher in der Spielerliste war, holt hier nichts neu.
  const playerDirectorySlice = usePlayerDirectorySlice({
    enabled: shouldBuildPlayerDirectory || shouldBuildTeamsView || activeView === "seasonV2",
    saveId: activeSaveId,
    seasonId: gameState.season.id,
    contentSignature: leistungsSignature,
  });
  const seasonRatingsSlice = useSeasonRatingsSlice({
    enabled: shouldFetchSeasonRatingsFromApi,
    saveId: activeSaveId,
    seasonId: gameState.season.id,
    contentSignature: leistungsSignature,
    source: readMeta.source,
  });
  const teamOverviewSlice = useTeamOverviewSlice({
    enabled:
      shouldBuildSeasonStandRowsGate &&
      Boolean(activeSaveId) &&
      activeSaveId !== "loading-save" &&
      gameState.season.id !== "loading",
    saveId: activeSaveId,
    seasonId: seasonOverviewSeasonId || gameState.season.id,
    contentSignature: seasonContentSignature,
  });
  const { seasonStandRows } = useSeasonStandRows({
    shouldBuildSeasonStandRows: shouldBuildSeasonStandRowsGate,
    shouldBuildFullSeasonStandRows: shouldBuildFullSeasonStandRowsGate,
    gameState,
    activeSaveId,
    seasonOverviewSeasonId: seasonOverviewSeasonId || gameState.season.id,
    seasonStandingsFeed,
    seasonManagementFeed,
    teamOverviewSlice,
  });
  // Teams-Detail (Verträge/Kader) zeigt pro Spieler ausklappbare Disziplin-PPs.
  // Die Pro-Disziplin-Punkte kommen inzwischen aus dem Directory-Slice (oben) —
  // der clientseitige Ledger konnte sie nie liefern, weil der Foundation-Client
  // nur den kompakten Payload hält (`matchdayResults` auf den aktiven Spieltag
  // beschnitten). Das (gecachte) `useSeasonDerivations` bleibt hier trotzdem
  // aktiv: der Ledger liefert die Team-Summaries des Team-Drawers und den
  // Achsen-Fallback (`pointsByArea`) und dient den Disziplin-PPs weiterhin als
  // Fallback, falls der Slice ausfällt. Andere Ledger-Konsumenten bleiben über
  // ihre eigenen `shouldLoad*`-Gates unberührt.
  const shouldLoadTeamsRosterDisciplineLedger = shouldBuildTeamsView;
  const shouldLoadSeasonDerivations =
    shouldLoadTeamsRosterDisciplineLedger ||
    (shouldLoadSeasonLedger && Boolean(playerDirectorySlice.error)) ||
    (shouldLoadSeasonRatings && (Boolean(seasonRatingsSlice.error) || seasonRatingsSlice.ratingsById.size === 0));
  const deferredGameState = useDeferredValue(gameState);
  const inboxGameState = deferredGameState;
  const [isPending, startTransition] = useTransition();
  useEffect(() => {
    bindFoundationNavigationTransition(startTransition);
    bindFoundationNavigationStart(() => {
      pauseFoundationNavigationSideEffects({
        autoPersistPausedRef,
        autoPersistUnpauseTimeoutRef,
        foundationViewTransitionUntilRef,
      });
    });
    return () => {
      bindFoundationNavigationTransition((callback) => {
        callback();
      });
      bindFoundationNavigationStart(() => undefined);
    };
  }, []);
  const [isTeamSwitchPending, startTeamSwitchTransition] = useTransition();
  const deferredMarketSearch = useDeferredValue(marketSearch);
  const deferredHistorySearch = useDeferredValue(historySearch);
  const deferredPlayerTeamFilter = useDeferredValue(playerTeamFilter);
  const deferredPlayerClassFilter = useDeferredValue(playerClassFilter);
  const deferredPlayerBracketFilter = useDeferredValue(playerBracketFilter);
  const seasonTableShellRef = useRef<HTMLDivElement | null>(null);
  const tableResizeState = useRef<{
    tableId: string;
    columnId: string;
    startX: number;
    startWidth: number;
    minWidth: number;
    maxWidth?: number;
  } | null>(null);
  const tableDragState = useRef<{ tableId: string; columnId: string } | null>(null);
  const marketBuyPreviewRequestVersion = useRef(0);
  const marketSellPreviewRequestVersion = useRef(0);
  /** Wo der Bildschirm stand, als „Verkaufen" gedrueckt wurde — der Rueckweg nach dem Verkauf. */
  const marketSellRuecksprungRef = useRef<number | null>(null);
  const marketSellInFlightRef = useRef(false);
  const marketSellIdempotencyRef = useRef<{ activePlayerId: string; key: string } | null>(null);
  /** Eigener Zaehler fuer den Kader-Drawer — er darf den laufenden Verkaufs-Flow nicht abbrechen. */
  const marketSellPeekRequestVersion = useRef(0);
  const marketFeedReloadersRef = useRef<FoundationMarketFeedReloaders>({
    reloadMarketFeed: async () => null,
    reloadHistoryFeed: async () => null,
    reloadTransferRecapFeed: async () => null,
  });
  const seasonFeedReloadersRef = useRef<FoundationSeasonFeedReloaders>({
    reloadSeasonStandingsOverview: async () => null,
    reloadStandingsPreviewFeed: async () => null,
    reloadPrizePreviewFeed: async () => null,
    reloadSeasonManagementOverview: async () => null,
    reloadResolvePreview: async () => null,
  });
  const fullSeasonArchiveLoadKeyRef = useRef<string | null>(null);
  const geladenesSaisonarchivRef = useRef<{ key: string; snapshots: SeasonSnapshotRecord[] } | null>(null);
  const loadedSeasonArchiveSignatureRef = useRef<string | null>(null);
  const pendingPlayerProfileHydrationRef = useRef<{ playerId: string; tab: PlayerProfileTabId } | null>(null);
  const briefingUrlHydratedRef = useRef(false);
  const playerProfileHydrationAttemptRef = useRef<string | null>(null);
  const playerProfileHydrationSequenceRef = useRef(0);
  const previousFoundationViewRef = useRef<FoundationView | null>(null);
  const aiPreseasonCompanionReloadRunIdRef = useRef<string | null>(null);
  const playerProfileDataRef = useRef<PlayerDetailDrawerData | null>(null);
  playerProfileDataRef.current = playerProfileData;

  const [fetchSlowWarning, setFetchSlowWarning] = useState(false);
  const handleFetchSlow = useCallback(() => setFetchSlowWarning(true), []);
  const handleFetchSlowClear = useCallback(() => setFetchSlowWarning(false), []);

  function showReadOnlyNotice() {
    setFoundationActionFeedback({
      tone: "blocked",
      title: "Nur Lesen",
      detail: "Prisma/Supabase-Modus ist schreibgeschützt. Für lokale Saves auf SQLite-Modus wechseln.",
    });
  }

  const {
    loadSave,
    applyGameStateFromGameplayResponse,
    persistLocalGameStateImmediately,
    handleStaleRoomSaveWrite,
    runSaveAction,
    changeFoundationSaveMode,
    clearSaveScopedFeeds,
    skipNextFullPersistCountRef,
    speichereGezielt,
    vermerkeGespeichert,
    hasPersistedInitialState,
    hasLoadedPersistentState,
    foundationViewTransitionUntilRef,
    autoPersistPausedRef,
    autoPersistUnpauseTimeoutRef,
    autoPersistInFlightRef,
    liveSaveRefreshInFlightRef,
    liveSaveVersionSignatureRef,
  } = useFoundationPersistenceActions({
    initialPersistedSave,
    initialSaveId,
    initialReadSource,
    initialSelectedTeamId,
    gameState,
    setGameState,
    gameStateRef,
    activeSaveId,
    setActiveSaveId,
    setActiveSaveName,
    foundationSaveMode,
    setFoundationSaveMode,
    setSaveSummaries,
    readMeta,
    setReadMeta,
    selectedTeamId,
    setSelectedTeamId,
    activeManagerTeamSource,
    setActiveManagerTeamSource,
    setActiveManagerTeamWarning,
    setMarketTeamId,
    setIsSaveBusy,
    setPersistenceError,
    setBootstrapError,
    setTrainingModeDraft,
    setTrainingClassDraft,
    setActiveView,
    setSeasonOverviewSeasonId,
    roomContext,
    feedSetters: {
      setMarketFeed,
      setMarketRenderLimit,
      setMarketLoadingMore,
      setMarketBuyPreview,
      setMarketBuyPreviewContext,
      setMarketBuyError,
      setMarketBuySuccess,
      setMarketBuySubject,
      setFoundationPanel,
      setMarketSellPreview,
      setMarketSellError,
      setMarketSellSuccess,
      setMarketSellSubject,
      setMarketSellRiskAcknowledged,
      setMarketAiPreviewFeed,
      setMarketAiSellPreviewFeed,
      setMarketAiPlanPreviewFeed,
      setMarketAiCompareFeed,
      setMarketAiApplyFeed,
      setRosterFillFeed,
      setAiPreseasonFeed,
      setAiPreseasonBusy,
      setAiPickAuditFeed,
      setSeasonStartResetFeed,
      setHistoryFeed,
      setHistorySeasonFilter,
      setTransferRecapFeed,
      setResolvePreviewFeed,
      setCockpitAiBatchApplyFeed,
      setMatchdayMvpScoringFeed,
      setResultApplyFeed,
      setStandingsPreviewFeed,
      setStandingsApplyFeed,
      setSeasonManagementFeed,
      setFacilityUpgradePreview,
      setFacilityUpgradeError,
      setFacilityUpgradeSuccess,
      setPreSeasonWorkflowFeed,
      setPreSeasonWorkflowError,
      setSeasonTransitionFeed,
      setSeasonCompletionFeed,
      setSeasonTransitionError,
      setSeasonStandingsFeed,
      setSeasonOverviewSeasonId,
      setPrizePreviewFeed,
      setCashApplyFeed,
      setMatchdayAdvanceFeed,
      setMatchdayAutoRunFeed,
      setWholeSeasonDryRunFeed,
      setSeasonSnapshotFeed,
      setPlayerProfileData,
      setTeamProfileTeamId,
      setFoundationActionFeedback,
    },
    onSaveConflictReload: async (reloaded) => {
      const profilePlayerId = playerProfileDataRef.current?.playerId ?? null;
      if (!profilePlayerId) {
        return;
      }
      playerProfileHydrationAttemptRef.current = null;
      try {
        const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
        const refreshedProfile = await buildHydratedPlayerDrawerData({
          gameState: reloaded,
          playerId: profilePlayerId,
          activePlayerId: playerProfileDataRef.current?.activePlayerId,
          source: readMeta.source,
          manageableTeamIds: foundationManageableTeamIds,
          saveId: activeSaveId,
        });
        setPlayerProfileData(refreshedProfile);
        if (refreshedProfile) {
          playerProfileHydrationAttemptRef.current = buildPlayerProfileHydrationSuccessKey(
            reloaded.season.id,
            profilePlayerId,
          );
        }
      } catch {
        setPlayerProfileData(null);
      }
    },
    showReadOnlyNotice,
    syncFoundationViewInUrl,
    setFreshSeasonStartMessage,
    onFetchSlow: handleFetchSlow,
    onFetchSlowClear: handleFetchSlowClear,
  });

  const {
    reloadMarketFeed,
    reloadAiTransferPreview,
    reloadAiSellPreview,
    reloadAiMarketPlanPreview,
    reloadAiNeedsPicksCompare,
    reloadHistoryFeed,
    loadMoreHistoryFeed,
    reloadTransferRecapFeed,
    loadMoreMarketFeed,
  } = useFoundationMarketFeedActions({
    activeSaveId,
    activeView,
    gameStateSeasonId: gameState.season.id,
    readMeta,
    isFoundationBootstrapState,
    marketTeamId,
    marketMaxValue,
    marketFeed,
    setMarketFeed,
    setMarketRenderLimit,
    marketLoadingMore,
    setMarketLoadingMore,
    marketReloadToken,
    marketAiTeamScope,
    marketAiSellTeamScope,
    marketAiPlanTeamScope,
    marketAiCompareTeamScope,
    setMarketAiPreviewBusy,
    setMarketAiPreviewError,
    setMarketAiPreviewFeed,
    setMarketAiPreviewSelectedTeamId,
    setMarketAiSellPreviewBusy,
    setMarketAiSellPreviewError,
    setMarketAiSellPreviewFeed,
    setMarketAiSellPreviewSelectedTeamId,
    setMarketAiPlanPreviewBusy,
    setMarketAiPlanPreviewError,
    setMarketAiPlanPreviewFeed,
    setMarketAiPlanPreviewSelectedTeamId,
    setMarketAiCompareBusy,
    setMarketAiCompareError,
    setMarketAiCompareFeed,
    setMarketAiCompareSelectedTeamId,
    historyFeed,
    setHistoryFeed,
    historySeasonFilter,
    historySearch,
    historyLoadingMore,
    setHistoryLoadingMore,
    setTransferRecapFeed,
    shouldLoadTransferHistoryFeed,
    shouldLoadTransferRecapFeed,
    seasonOverviewSeasonId,
    marketFeedReloadersRef,
  });

  const { reloadLiveSeasonState, liveSyncStatus } = useFoundationLiveSync({
    gameState,
    setGameState,
    activeSaveId,
    foundationSaveMode,
    readMeta,
    activeView,
    seasonOverviewSeasonId,
    setSeasonOverviewSeasonId,
    roomContext,
    roomLiveState,
    // Host hat die Arena dieses Spieltags gestartet (was erst geht, wenn alle Teams bereit
    // sind) → dieser Client wird mitgenommen und sieht ab da, was der Host macht.
    onHostStartedArena: () => {
      setActiveView("matchdayArena");
    },
    // Der Room-Flow-Schritt hat gewechselt (Ready/Weiter irgendeines Mitspielers hat den Raum
    // vorangebracht) → die Shell folgt in die zum neuen Schritt gehoerende View. Direktes
    // `setActiveView` statt `setFoundationView(...)`, bewusst symmetrisch zu
    // `onHostStartedArena` oben: beides sind Server-getriebene Folge-Navigationen, keine
    // Nutzer-Klicks, die einen Browser-Verlaufseintrag verdienen wuerden.
    onRoomFlowStepChanged: (view: FoundationViewId) => {
      setActiveView(view);
    },
    setRoomActivityNotice,
    setSaveSyncError,
    setFoundationActionFeedback,
    setMarketReloadToken,
    shouldLoadStandingsPreviewFeed,
    shouldLoadPrizePreviewFeed,
    shouldLoadSeasonManagementFeed,
    loadSave,
    marketFeedReloadersRef,
    seasonFeedReloadersRef,
    autoPersistPausedRef,
    autoPersistUnpauseTimeoutRef,
    autoPersistInFlightRef,
    liveSaveRefreshInFlightRef,
    liveSaveVersionSignatureRef,
    foundationViewTransitionUntilRef,
    hasLoadedPersistentState,
  });

  const {
    reloadResolvePreview,
    reloadStandingsPreviewFeed,
    reloadPrizePreviewFeed,
    reloadSeasonStandingsOverview,
    reloadSeasonManagementOverview,
    buildCockpitScopeParams,
  } = useFoundationSeasonFeedActions({
    activeSaveId,
    activeView,
    gameStateSeasonId: gameState.season.id,
    gameStateMatchdayId: gameState.matchdayState.matchdayId,
    readMeta,
    isFoundationBootstrapState,
    roomContext,
    seasonOverviewSeasonId,
    seasonContentSignature,
    marketReloadToken,
    prizeFinanceTab,
    shouldLoadPrizePreviewFeed,
    shouldLoadStandingsPreviewFeed,
    shouldLoadSeasonManagementFeed,
    seasonFeedReloadersRef,
    setResolvePreviewFeed,
    setStandingsPreviewFeed,
    setPrizePreviewFeed,
    setSeasonStandingsFeed,
    setSeasonStandingsLoading,
    setSeasonManagementFeed,
    setCockpitAiBatchApplyFeed,
    setResultApplyFeed,
    setStandingsApplyFeed,
    setCashApplyFeed,
    setMatchdayAdvanceFeed,
  });

  async function saveAdminBalancingConfig(nextDraft = adminBalancingDraft) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    const nextConfig = resolveAdminBalancingConfig({
      ...nextDraft,
      updatedAt: new Date().toISOString(),
    });
    const nextGameState: GameState = {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        adminBalancingConfig: nextConfig,
      },
    };

    setAdminBalancingBusy(true);
    setAdminBalancingMessage(null);
    setGameState(nextGameState);
    try {
      await persistLocalGameStateImmediately(nextGameState);
      setAdminBalancingDraft(nextConfig);
      setAdminBalancingMessage("Balancing-Matrix gespeichert. Neue Progression/Preisgeld-Previews nutzen diese Werte.");
    } catch (error) {
      setAdminBalancingMessage(error instanceof Error ? error.message : "Balancing-Matrix konnte nicht gespeichert werden.");
    } finally {
      setAdminBalancingBusy(false);
    }
  }

  async function resetAdminBalancingConfig() {
    const defaults = getDefaultAdminBalancingConfig();
    setAdminBalancingDraft(defaults);
    await saveAdminBalancingConfig(defaults);
  }

  function setActiveManagerTeam(
    teamId: string,
    source: ActiveManagerTeamSource = "manual_select",
    // `saveIdOverride` scopes the persisted team preference to a specific save id.
    // Needed right after creating a new game: at that point the `activeSaveId`
    // captured in this closure is still the PREVIOUS save's id (the new save's
    // setActiveSaveId has not re-rendered this closure yet), so persisting under
    // the closure value would scope the new team to the wrong save — and the
    // previous save's team could then resurface. Callers that already know the
    // freshly created save id pass it here.
    saveIdOverride?: string | null,
  ) {
    const resolvedTeamId = resolveFoundationTeamId(gameState.teams, teamId);
    if (!resolvedTeamId) {
      setActiveManagerTeamWarning(`Team ${teamId} ist in diesem Save nicht vorhanden.`);
      return;
    }

    // Viewing/switching the active team must not change teamControlSettings.
    // Ownership (manual vs ai) is edited explicitly in Team Settings and persisted via saveTeamSettings().
    setSelectedTeamId(resolvedTeamId);
    setActiveManagerTeamSource(source);
    setActiveManagerTeamWarning(null);
    if (isTransferMarketViewActive) {
      setMarketTeamId(resolvedTeamId);
    }
    syncFoundationTeamIdInUrl(resolvedTeamId);
    persistFoundationManagerTeamId(resolvedTeamId, saveIdOverride ?? activeSaveId, source);
  }

  function clearPendingTeamActivation() {
    if (pendingTeamActivationRef.current) {
      clearTimeout(pendingTeamActivationRef.current);
      pendingTeamActivationRef.current = null;
    }
  }

  function scheduleActiveManagerTeam(teamId: string, source: ActiveManagerTeamSource = "manual_select", afterSelect?: () => void) {
    clearPendingTeamActivation();
    pendingTeamActivationRef.current = setTimeout(() => {
      pendingTeamActivationRef.current = null;
      setActiveManagerTeam(teamId, source);
      afterSelect?.();
    }, 180);
  }

  function handleManagerTeamSelect(value: string) {
    if (value === "__all_teams__") {
      setTeamContextFilter("all");
      setActiveManagerTeamWarning("Alle Teams sind im Dropdown sichtbar. Aktives Manager-Team bleibt unverändert.");
      return;
    }

    startTeamSwitchTransition(() => {
      setActiveManagerTeam(value, "manual_select");
    });
  }

  function toggleTableSort(tableId: string, columnKey: string) {
    setTableSorts((current) => {
      const previous = current[tableId];
      if (previous?.key === columnKey) {
        return {
          ...current,
          [tableId]: {
            key: columnKey,
            direction: previous.direction === "asc" ? "desc" : "asc",
          },
        };
      }

      // Achsen (POW/SPE/MEN/SOC) und Einzeldisziplinen in der Spielerliste
      // beantworten "wer ist der Beste?" — dort ist beim ersten Klick
      // absteigend (höchster Wert zuerst) die natürliche Erwartung, sonst
      // muss man immer zweimal klicken. Alle anderen Spalten bleiben beim
      // bisherigen "asc zuerst"-Verhalten.
      const wantsDescendingFirst =
        tableId === "playersTable" &&
        (columnKey.startsWith("discipline:") || ["pow", "spe", "men", "soc"].includes(columnKey));

      return {
        ...current,
        [tableId]: {
          key: columnKey,
          direction: wantsDescendingFirst ? "desc" : "asc",
        },
      };
    });
  }

  function getViewClass(...views: FoundationView[]) {
    return views.includes(activeView) ? "" : " foundation-section-hidden";
  }

  function showTeamManagementLockedNotice(teamName = selectedTeam?.name ?? "dieses Team") {
    setFoundationActionFeedback({
      tone: "warning",
      title: "Team gesperrt",
      detail: `${teamName} gehört nicht zu deinen steuerbaren Teams. Du kannst es ansehen, aber Management-Aktionen sind gesperrt.`,
    });
  }

  async function refreshOpenPlayerProfileAfterTrainingChange(nextGameState: GameState, playerId: string) {
    if (playerProfileDataRef.current?.playerId !== playerId) {
      return;
    }

    try {
      const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
      const refreshedProfile = await buildHydratedPlayerDrawerData({
        gameState: nextGameState,
        playerId,
        activePlayerId: playerProfileDataRef.current.activePlayerId,
        source: readMeta.source,
        manageableTeamIds: foundationManageableTeamIds,
        saveId: activeSaveId,
      });
      if (refreshedProfile) {
        setPlayerProfileData(refreshedProfile);
      }
    } catch (error) {
      console.warn("Player profile training refresh failed.", error);
    }
  }

  async function persistNewGameFlowStepStatus(stepId: NewGameFlowStepId, status: NewGameFlowStepStatus) {
    if (readMeta.source === "prisma" || readMeta.readOnly) {
      return;
    }

    const response = await fetch(
      `/api/singleplayer-state?${new URLSearchParams({
        source: readMeta.source,
        saveMode: foundationSaveMode,
      }).toString()}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          withRoomBody({
            action: "new-game-flow-step",
            saveId: activeSaveId,
            stepId,
            status,
            selectedTeamId: selectedTeamId ?? activeManagerTeamId ?? null,
          }),
        ),
      },
    );

    if (!response.ok) {
      // Gesperrt, weil die KI-Klubs noch rechnen (Saisonstart): kurzer Hinweis, nach dem Lauf kommt der Schritt wieder.
      const sperre = response.status === 409 ? ((await response.json().catch(() => null)) as { code?: string; message?: string } | null) : null;
      if (sperre?.code === "save_locked" && sperre.message) {
        const meldung = sperre.message;
        setPersistenceError(meldung);
        window.setTimeout(() => setPersistenceError((aktuell) => (aktuell === meldung ? null : aktuell)), 8000);
        return;
      }
      throw new Error("Flow-Schritt konnte nicht gespeichert werden.");
    }

    const payload = (await response.json()) as {
      save?: { saveId: string; name?: string; saveVersion?: number };
      saves?: SaveSummary[];
      vorherigeVersion?: number;
    };
    if (payload.save?.name) {
      setActiveSaveName(payload.save.name);
    }
    if (payload.saves) {
      setSaveSummaries(payload.saves);
    }
    if (payload.save?.saveVersion != null) {
      setGameState((current) => {
        const saveVersion = uebernimmServerVersion(current.saveVersion, payload.save?.saveVersion, payload.vorherigeVersion);
        return current.saveVersion === saveVersion ? current : { ...current, saveVersion };
      });
    }
  }

  /**
   * Room-safe path for a single player's training-mode change while an Online-Room is
   * active: the generic whole-state PUT (`/api/singleplayer-state`) is blocked with 409
   * `room_save_generic_write_forbidden` for room saves, and the 409 handler used to treat
   * that as a save conflict and reload — silently reverting the human's training edit every
   * matchday (AI teams keep re-evaluating training and re-persisting over it). This sends
   * only the single player's training-mode diff through the scoped, room-guarded
   * `/api/training` endpoint instead. Mirrors `saveTeamSettingsInRoom` (team-settings) —
   * fresh server state in, ownership-authorized, merged, persisted, broadcast.
   */
  async function persistPlayerTrainingModeInRoom(playerId: string, mode: TrainingModeDraft, teamId: string | null) {
    if (!teamId) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Training nicht gespeichert",
        detail: "Kein Team für diesen Spieler gefunden.",
      });
      return;
    }

    try {
      const response = await fetch("/api/training", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, playerId, trainingMode: mode })),
      });
      const payload = await response.json().catch(() => ({}));
      if (await handleStaleRoomSaveWrite(payload)) {
        return;
      }
      if (!response.ok || !payload.success) {
        setFoundationActionFeedback({
          tone: "warning",
          title: "Training nicht gespeichert",
          // Befund F9: hier stand `payload.error` roh — im Raum liefert die Route Codes des
          // Write-Guards (`participant_offline`, `host_only_action`, `forbidden_team_control`),
          // und genau die las der Spieler woertlich. Uebersetzt wird mit DERSELBEN Tabelle wie im
          // Transfermarkt; alles, was kein bekannter Code ist, geht unveraendert durch.
          detail: formatRoomWriteErrorCode(payload.error) ?? "Training konnte nicht gespeichert werden.",
        });
        return;
      }

      const nextGameState: GameState = {
        ...gameState,
        players: gameState.players.map((player) => (player.id === playerId ? { ...player, trainingMode: mode } : player)),
        seasonState: {
          ...gameState.seasonState,
          trainingIntensityConfirmations: {
            ...(gameState.seasonState.trainingIntensityConfirmations ?? {}),
            [teamId]: {
              teamId,
              seasonId: gameState.season.id,
              confirmedAt: new Date().toISOString(),
              sourcePlanId: "manual_player_training_mode",
            },
          },
        },
        saveVersion: uebernimmServerVersion(gameState.saveVersion, payload.saveVersion, payload.vorherigeVersion),
      };
      setGameState(nextGameState);
      void refreshOpenPlayerProfileAfterTrainingChange(nextGameState, playerId);
    } catch (error) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Training nicht gespeichert",
        detail: error instanceof Error ? error.message : "Training konnte nicht gespeichert werden.",
      });
    }
  }

  /**
   * Postfach (21.11.): Gelesen-Marke je Manager. Läuft immer über die Route `/api/inbox/gelesen` (im Raum die einzige
   * erlaubte Schreibform, außerhalb des Raums dieselbe, damit der Server die Besitz-Prüfung macht). Lokal wird sofort
   * umgesetzt, damit die Zahl springt; der Server liefert danach nur noch die neue `saveVersion`.
   */
  async function markiereInboxGelesen(teamId: string, itemIds: string[], gelesen: boolean) {
    if (readMeta.readOnly || readMeta.source === "prisma" || itemIds.length === 0) {
      return;
    }
    const besitzer = inboxBesitzerFuerTeam(gameState, teamId);
    if (!besitzer) {
      return;
    }
    const aenderung = (stand: GameState) => setzeInboxGelesen(stand, besitzer, itemIds, gelesen);
    setGameState(aenderung);
    await speichereGezielt(aenderung, async () => {
      try {
        const response = await fetch("/api/inbox/gelesen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, itemIds, gelesen })),
        });
        const payload = await response.json().catch(() => ({}));
        if (await handleStaleRoomSaveWrite(payload)) {
          return true;
        }
        if (response.ok && payload.success && payload.saveVersion != null) {
          setGameState((current) => {
            const saveVersion = uebernimmServerVersion(current.saveVersion, payload.saveVersion);
            merkeListenUnveraendert(activeSaveId, current.saveVersion, saveVersion);
            return { ...current, saveVersion };
          });
        }
        return Boolean(response.ok && payload.success);
      } catch (error) {
        console.error(error);
        return false;
      }
    });
  }

  /** Drei Karten der Startseite (P8): was schon Karte war, je Team in den Spielstand (`/api/karten-merker`). */
  async function speichereKartenMerker(teamId: string, merker: KartenMerker) {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      return;
    }
    const aenderung = (stand: GameState) => setzeKartenMerker(stand, teamId, merker);
    setGameState(aenderung);
    await speichereGezielt(aenderung, async () => {
      try {
        const response = await fetch("/api/karten-merker", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, merker })),
        });
        const payload = await response.json().catch(() => ({}));
        if (await handleStaleRoomSaveWrite(payload)) {
          return true;
        }
        if (response.ok && payload.success && payload.saveVersion != null) {
          setGameState((current) => {
            const saveVersion = uebernimmServerVersion(current.saveVersion, payload.saveVersion);
            merkeListenUnveraendert(activeSaveId, current.saveVersion, saveVersion);
            return { ...current, saveVersion };
          });
        }
        return Boolean(response.ok && payload.success);
      } catch (error) {
        console.error(error);
        return false;
      }
    });
  }

  /** Ansage vor dem Spieltag (lib/ansage/ansage.ts): erst lokal, dann der Server. `wahl` null = die Arena ist offen, die Wahl steht. */
  async function speichereAnsage(teamId: string, wahl: AnsageWahl | null): Promise<string | null> {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      return null;
    }
    const matchdayId = gameState.matchdayState.matchdayId;
    const aenderung = (stand: GameState) => {
      if (!wahl) return schliesseHerausforderung(schliesseAnsage(stand, teamId, matchdayId), teamId, matchdayId);
      const ergebnis = setzeAnsage(stand, { teamId, matchdayId, wahl, saveId: activeSaveId });
      return ergebnis.ok ? ergebnis.gameState : stand;
    };
    setGameState(aenderung);
    let meldung: string | null = null;
    await speichereGezielt(aenderung, async () => {
      try {
        const response = await fetch("/api/ansage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, matchdayId, ...(wahl ? { wahl } : { schliessen: true }) })),
        });
        const payload = await response.json().catch(() => ({}));
        if (await handleStaleRoomSaveWrite(payload)) {
          return true;
        }
        if (!response.ok || !payload.ok) {
          meldung = payload.meldung ?? "Das hat nicht geklappt.";
          return false;
        }
        if (payload.saveVersion != null) {
          setGameState((current) => {
            // Nur das Schließen ändert keine Liste; eine gewählte Ansage wirkt im Spiel.
            const saveVersion = uebernimmServerVersion(current.saveVersion, payload.saveVersion);
            if (!wahl) merkeListenUnveraendert(activeSaveId, current.saveVersion, saveVersion);
            return { ...current, saveVersion };
          });
        }
        return true;
      } catch (error) {
        console.error(error);
        meldung = "Das hat nicht geklappt.";
        return false;
      }
    });
    return meldung;
  }

  /** „Rücken stärken“ / „Bremsen“ bei einer Herausforderung (lib/herausforderung): erst lokal, dann der Server. */
  async function speichereHerausforderung(teamId: string, antwort: "staerken" | "bremsen" | null): Promise<string | null> {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      return null;
    }
    const matchdayId = gameState.matchdayState.matchdayId;
    const aenderung = (stand: GameState) => {
      const ergebnis = setzeHerausforderungAntwort(stand, { teamId, matchdayId, antwort });
      return ergebnis.ok ? ergebnis.gameState : stand;
    };
    setGameState(aenderung);
    let meldung: string | null = null;
    await speichereGezielt(aenderung, async () => {
      try {
        const response = await fetch("/api/herausforderung", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, matchdayId, antwort })),
        });
        const payload = await response.json().catch(() => ({}));
        if (await handleStaleRoomSaveWrite(payload)) {
          return true;
        }
        if (!response.ok || !payload.ok) {
          meldung = payload.meldung ?? "Das hat nicht geklappt.";
          return false;
        }
        if (payload.saveVersion != null) {
          setGameState((current) => ({ ...current, saveVersion: uebernimmServerVersion(current.saveVersion, payload.saveVersion) }));
        }
        return true;
      } catch (error) {
        console.error(error);
        meldung = "Das hat nicht geklappt.";
        return false;
      }
    });
    return meldung;
  }

  /**
   * Saisonende-Feier (29.11.): „gesehen“-Marke je Manager. Wie das Postfach: lokal sofort setzen, der Server (`/api/season/feier-gesehen`,
   * hinter `authorizeServerRoomWrite`) bestaetigt und liefert die neue `saveVersion`. Zweimal melden ist einmal melden.
   */
  async function markiereFeierGesehen(teamId: string, seasonId: string) {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      return;
    }
    const besitzer = feierBesitzerFuerTeam(gameState, teamId);
    if (!besitzer) {
      return;
    }
    const aenderung = (stand: GameState) => setzeFeierGesehen(stand, besitzer, seasonId);
    setGameState(aenderung);
    await speichereGezielt(aenderung, async () => {
      try {
        const response = await fetch("/api/season/feier-gesehen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, seasonId })),
        });
        const payload = await response.json().catch(() => ({}));
        if (await handleStaleRoomSaveWrite(payload)) {
          return true;
        }
        if (response.ok && payload.success && payload.saveVersion != null) {
          setGameState((current) => {
            const saveVersion = uebernimmServerVersion(current.saveVersion, payload.saveVersion);
            merkeListenUnveraendert(activeSaveId, current.saveVersion, saveVersion);
            return { ...current, saveVersion };
          });
        }
        return Boolean(response.ok && payload.success);
      } catch (error) {
        console.error(error);
        return false;
      }
    });
  }

  /**
   * Tutorial (13.12.): Stand je Manager. Wie Postfach und Feier: lokal sofort setzen, der Server (`/api/team-settings/tutorial`, hinter
   * `authorizeServerRoomWrite`) bestaetigt und liefert die neue `saveVersion`. Zweimal melden ist einmal melden. Reine Anzeige-Ablage, keine Spielregel.
   */
  async function schreibeTutorialAktion(teamId: string, aktion: TutorialAktion) {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      return;
    }
    const besitzer = tutorialBesitzerFuerTeam(gameState, teamId);
    if (!besitzer) {
      return;
    }
    const aenderung = (stand: GameState) => setzeTutorialStand(stand, besitzer, aktion);
    setGameState(aenderung);
    await speichereGezielt(aenderung, async () => {
      try {
        const response = await fetch("/api/team-settings/tutorial", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, ...aktion })),
        });
        const payload = await response.json().catch(() => ({}));
        if (await handleStaleRoomSaveWrite(payload)) {
          return true;
        }
        if (response.ok && payload.success && payload.saveVersion != null) {
          setGameState((current) => {
            const saveVersion = uebernimmServerVersion(current.saveVersion, payload.saveVersion);
            merkeListenUnveraendert(activeSaveId, current.saveVersion, saveVersion);
            return { ...current, saveVersion };
          });
        }
        return Boolean(response.ok && payload.success);
      } catch (error) {
        console.error(error);
        return false;
      }
    });
  }

  // Sammelt synchrone Trainingsmodus-Aufrufe (z.B. die Team-Rail "alle Spieler
  // auf einen Modus", die pro Spieler einmal aufruft) und persistiert GENAU
  // EINMAL mit ALLEN Änderungen. Vorher baute jeder Aufruf nextGameState aus dem
  // stale Closure-gameState und änderte nur einen Spieler → der letzte Persist
  // gewann und nur der letzte Spieler wurde gespeichert (Datenverlust).
  const pendingTrainingModesRef = useRef<Map<string, TrainingModeDraft>>(new Map());
  const trainingModeFlushRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ziel-Disziplin + Weg (Entwicklung, Plan-Editor) laufen durch DIESELBE Sammel-Schleuse wie die Modi,
  // damit ein „Plan übernehmen" mit Modus- UND Zieländerungen genau einmal aus dem aktuellen Stand baut.
  const pendingTrainingsZieleRef = useRef<Map<string, { disziplinId: string; weg: number } | null>>(new Map());
  // Formwoche (26.12.): wartet auf dieselbe Schleuse, damit sie NACH den Trainingsänderungen rausgeht (sonst überholt eine die andere).
  const pendingFormwocheRef = useRef<{ teamId: string; playerIds: string[] } | null>(null);

  /** Ersetzt die ganze Formwochen-Auswahl eines Teams für den offenen Spieltag (`POST /api/training/formwoche`). */
  async function speichereFormwoche({ teamId, playerIds }: { teamId: string; playerIds: string[] }) {
    const aenderung = (stand: GameState) => {
      const ergebnis = setzeFormwoche(stand, { teamId, playerIds });
      return ergebnis.ok ? ergebnis.gameState : stand;
    };
    const meldeFehler = (detail: string) => setFoundationActionFeedback({ tone: "warning", title: "Formwoche nicht gespeichert", detail });
    setGameState(aenderung);
    await speichereGezielt(aenderung, async () => {
      try {
        const response = await fetch("/api/training/formwoche", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, playerIds, activeManagerTeamId: teamId, source: readMeta.source })),
        });
        const payload = await response.json().catch(() => ({}));
        if (await handleStaleRoomSaveWrite(payload)) {
          return true;
        }
        if (!response.ok || !payload.success) {
          meldeFehler(formatRoomWriteErrorCode(payload.error) ?? "Die Seite lädt den Stand neu.");
          await loadSave(activeSaveId);
          return false;
        }
        if (payload.saveVersion != null) setGameState((current) => ({ ...current, saveVersion: uebernimmServerVersion(current.saveVersion, payload.saveVersion) }));
        return true;
      } catch {
        meldeFehler("Bitte Seite neu laden.");
        return false;
      }
    });
  }

  function setFormwoche(teamId: string, playerIds: string[]) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    pendingFormwocheRef.current = { teamId, playerIds };
    if (trainingModeFlushRef.current) {
      clearTimeout(trainingModeFlushRef.current);
    }
    trainingModeFlushRef.current = setTimeout(() => {
      void flushPendingTrainingModes();
    }, 0);
  }

  // Antwort auf einen Trainingswunsch (23.12.): die Marke geht mit derselben Speicherung raus, sonst überschreibt die eine die andere.
  const pendingInboxMarkenRef = useRef<Array<{ teamId: string; id: string }>>([]);

  async function persistPlayerTrainingsZielInRoom(
    playerId: string,
    ziel: { disziplinId: string; weg: number } | null,
    teamId: string | null,
  ) {
    if (!teamId) {
      setFoundationActionFeedback({ tone: "warning", title: "Trainingsziel nicht gespeichert", detail: "Kein Team für diesen Spieler gefunden." });
      return;
    }
    try {
      const response = await fetch("/api/training", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, playerId, trainingsZiel: ziel })),
      });
      const payload = await response.json().catch(() => ({}));
      if (await handleStaleRoomSaveWrite(payload)) {
        return;
      }
      if (!response.ok || !payload.success) {
        setFoundationActionFeedback({
          tone: "warning",
          title: "Trainingsziel nicht gespeichert",
          detail: formatRoomWriteErrorCode(payload.error) ?? "Trainingsziel konnte nicht gespeichert werden.",
        });
        return;
      }
      const nextGameState: GameState = {
        ...setzeTrainingsZiel(gameState, playerId, ziel),
        saveVersion: uebernimmServerVersion(gameState.saveVersion, payload.saveVersion, payload.vorherigeVersion),
      };
      setGameState(nextGameState);
      void refreshOpenPlayerProfileAfterTrainingChange(nextGameState, playerId);
    } catch (error) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Trainingsziel nicht gespeichert",
        detail: error instanceof Error ? error.message : "Trainingsziel konnte nicht gespeichert werden.",
      });
    }
  }

  function setPlayerTrainingsZiele(aenderungen: Array<{ playerId: string; ziel: { disziplinId: string; weg: number } | null }>) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    for (const { playerId, ziel } of aenderungen) {
      pendingTrainingsZieleRef.current.set(playerId, ziel);
    }
    if (trainingModeFlushRef.current) {
      clearTimeout(trainingModeFlushRef.current);
    }
    trainingModeFlushRef.current = setTimeout(() => {
      void flushPendingTrainingModes();
    }, 0);
  }

  async function flushPendingTrainingModes() {
    trainingModeFlushRef.current = null;
    const changes = pendingTrainingModesRef.current;
    const zielChanges = pendingTrainingsZieleRef.current;
    const formwoche = pendingFormwocheRef.current;
    pendingFormwocheRef.current = null;
    if (changes.size === 0 && zielChanges.size === 0) {
      if (formwoche) await speichereFormwoche(formwoche);
      return;
    }
    pendingTrainingModesRef.current = new Map();
    pendingTrainingsZieleRef.current = new Map();
    const inboxMarken = pendingInboxMarkenRef.current;
    pendingInboxMarkenRef.current = [];

    // In einem Online-Room ist der Ganz-Stand-PUT gesperrt (409
    // room_save_generic_write_forbidden); jede gesammelte Änderung geht stattdessen
    // einzeln über die raum-geprüfte /api/training-Route (server-autoritativ, pro
    // Spieler). persistPlayerTrainingModeInRoom übernimmt lokales Update + Broadcast.
    if (roomContext) {
      for (const [pendingPlayerId, pendingMode] of changes) {
        const pendingTeamId = gameState.rosters.find((entry) => entry.playerId === pendingPlayerId)?.teamId ?? null;
        await persistPlayerTrainingModeInRoom(pendingPlayerId, pendingMode, pendingTeamId);
      }
      for (const [pendingPlayerId, pendingZiel] of zielChanges) {
        const pendingTeamId = gameState.rosters.find((entry) => entry.playerId === pendingPlayerId)?.teamId ?? null;
        await persistPlayerTrainingsZielInRoom(pendingPlayerId, pendingZiel, pendingTeamId);
      }
      for (const marke of inboxMarken) await markiereInboxGelesen(marke.teamId, [marke.id], true);
      if (formwoche) await speichereFormwoche(formwoche);
      return;
    }

    const teamId = gameState.rosters.find((entry) => changes.has(entry.playerId))?.teamId ?? null;
    let gameStateMitZielen: GameState = gameState;
    try {
      for (const [zielPlayerId, zielWert] of zielChanges) {
        gameStateMitZielen = setzeTrainingsZiel(gameStateMitZielen, zielPlayerId, zielWert);
      }
    } catch (error) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Trainingsziel nicht gespeichert",
        detail: error instanceof Error ? error.message : "Trainingsziel konnte nicht gespeichert werden.",
      });
      return;
    }
    const nextGameState: GameState = {
      ...gameStateMitZielen,
      players: gameStateMitZielen.players.map((player) =>
        changes.has(player.id) ? { ...player, trainingMode: changes.get(player.id)! } : player,
      ),
      seasonState: teamId
        ? {
            ...gameState.seasonState,
            trainingIntensityConfirmations: {
              ...(gameState.seasonState.trainingIntensityConfirmations ?? {}),
              [teamId]: {
                teamId,
                seasonId: gameState.season.id,
                confirmedAt: new Date().toISOString(),
                sourcePlanId: "manual_player_training_mode",
              },
            },
          }
        : gameState.seasonState,
    };
    const gemerkt = [...changes].reduce((s, [id, mode]) => merkeHandStufe(s, id, mode), nextGameState);
    const stand = inboxMarken.reduce((s, marke) => mitInboxMarke(s, marke), gemerkt);

    setGameState(stand);
    for (const playerId of new Set([...changes.keys(), ...zielChanges.keys()])) {
      void refreshOpenPlayerProfileAfterTrainingChange(stand, playerId);
    }
    try {
      await persistLocalGameStateImmediately(stand);
    } catch (error) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Training nicht gespeichert",
        detail: error instanceof Error ? error.message : "Training konnte nicht gespeichert werden.",
      });
    }
    if (formwoche) await speichereFormwoche(formwoche);
  }

  function mitInboxMarke(stand: GameState, marke: { teamId: string; id: string }): GameState {
    const besitzer = inboxBesitzerFuerTeam(stand, marke.teamId);
    return besitzer ? setzeInboxGelesen(stand, besitzer, [marke.id], true) : stand;
  }

  function setPlayerTrainingMode(playerId: string, mode: TrainingModeDraft, inboxMarke?: { teamId: string; id: string }) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    if (inboxMarke) pendingInboxMarkenRef.current.push(inboxMarke);

    // T-009: Kein Season-Phasen-Lock mehr für Trainingsintensität — Training
    // bleibt für das eigene (steuerbare) Team immer einstellbar. Siehe
    // lib/foundation/game-phase-action-policy.ts (isTrainingIntensityLockedForSeason
    // liefert dauerhaft `false`); readMeta.readOnly oben deckt weiterhin den
    // "fremdes Team / reine Ansicht"-Fall ab.

    setTrainingModeDraft((current) => ({
      ...current,
      [playerId]: mode,
    }));

    pendingTrainingModesRef.current.set(playerId, mode);
    if (trainingModeFlushRef.current) {
      clearTimeout(trainingModeFlushRef.current);
    }
    trainingModeFlushRef.current = setTimeout(() => {
      void flushPendingTrainingModes();
    }, 0);
  }

  /** Room-safe path for a single player's training-class change. See `persistPlayerTrainingModeInRoom`. */
  async function persistPlayerTrainingClassInRoom(playerId: string, trainingClass: TrainingClassDraft, teamId: string | null) {
    if (!teamId) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Trainingsklasse nicht gespeichert",
        detail: "Kein Team für diesen Spieler gefunden.",
      });
      return;
    }

    try {
      const response = await fetch("/api/training", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, playerId, trainingClass })),
      });
      const payload = await response.json().catch(() => ({}));
      if (await handleStaleRoomSaveWrite(payload)) {
        return;
      }
      if (!response.ok || !payload.success) {
        setFoundationActionFeedback({
          tone: "warning",
          title: "Trainingsklasse nicht gespeichert",
          // Siehe `persistPlayerTrainingModeInRoom` — derselbe Befund F9, dieselbe Tabelle.
          detail: formatRoomWriteErrorCode(payload.error) ?? "Trainingsklasse konnte nicht gespeichert werden.",
        });
        return;
      }

      const nextGameState: GameState = {
        ...gameState,
        players: gameState.players.map((player) => (player.id === playerId ? { ...player, trainingClass } : player)),
        saveVersion: uebernimmServerVersion(gameState.saveVersion, payload.saveVersion, payload.vorherigeVersion),
      };
      setGameState(nextGameState);
      void refreshOpenPlayerProfileAfterTrainingChange(nextGameState, playerId);
    } catch (error) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Trainingsklasse nicht gespeichert",
        detail: error instanceof Error ? error.message : "Trainingsklasse konnte nicht gespeichert werden.",
      });
    }
  }

  async function setPlayerTrainingClass(playerId: string, trainingClass: TrainingClassDraft) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    setTrainingClassDraft((current) => ({
      ...current,
      [playerId]: trainingClass,
    }));

    const teamId = gameState.rosters.find((entry) => entry.playerId === playerId)?.teamId ?? null;

    if (roomContext) {
      await persistPlayerTrainingClassInRoom(playerId, trainingClass, teamId);
      return;
    }

    const nextGameState: GameState = {
      ...gameState,
      players: gameState.players.map((player) => (player.id === playerId ? { ...player, trainingClass } : player)),
    };

    setGameState(nextGameState);
    void refreshOpenPlayerProfileAfterTrainingChange(nextGameState, playerId);
    try {
      await persistLocalGameStateImmediately(nextGameState);
    } catch (error) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Trainingsklasse nicht gespeichert",
        detail: error instanceof Error ? error.message : "Trainingsklasse konnte nicht gespeichert werden.",
      });
    }
  }

  function updateTeamControlDraft(teamId: string, updater: (current: TeamControlSettings) => TeamControlSettings) {
    setTeamControlDraft((current) => {
      const base =
        current[teamId] ??
        buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];

      if (!base) {
        return current;
      }

      return {
        ...current,
        [teamId]: updater(base),
      };
    });
    setTeamControlMessage(null);
  }

  function applyCurrentSaveOwnershipDraft(chrisTeamIds: string[], frankyTeamIds: string[]) {
    setTeamControlDraft(
      applyChrisFrankyOwnershipToTeamControlSettings(gameState.teams, chrisTeamIds, frankyTeamIds, teamControlDraft),
    );
    setTeamControlMessage("Ownership im Draft angepasst. Bitte 'Lokal speichern' klicken.");
  }

  function toggleCurrentSaveTeamOwnership(owner: "chris" | "franky", teamId: string) {
    const { chrisTeamIds, frankyTeamIds } = deriveChrisFrankyTeamIdsFromSettings(gameState.teams, teamControlDraft);
    if (owner === "chris") {
      const nextChrisTeamIds = chrisTeamIds.includes(teamId)
        ? chrisTeamIds.filter((entry) => entry !== teamId)
        : [...chrisTeamIds.filter((entry) => entry !== teamId), teamId].filter((entry) => !frankyTeamIds.includes(entry));
      applyCurrentSaveOwnershipDraft(
        nextChrisTeamIds,
        frankyTeamIds.filter((entry) => entry !== teamId),
      );
      return;
    }

    const nextFrankyTeamIds = frankyTeamIds.includes(teamId)
      ? frankyTeamIds.filter((entry) => entry !== teamId)
      : [...frankyTeamIds.filter((entry) => entry !== teamId), teamId].filter((entry) => !chrisTeamIds.includes(entry));
    applyCurrentSaveOwnershipDraft(
      chrisTeamIds.filter((entry) => entry !== teamId),
      nextFrankyTeamIds,
    );
  }

  function applyGameModeOwnershipDraft(chrisTeamIds: string[], frankyTeamIds: string[]) {
    setGameModeOwnershipChrisIds(chrisTeamIds);
    setGameModeOwnershipFrankyIds(frankyTeamIds);
    setTeamControlDraft(
      applyChrisFrankyOwnershipToTeamControlSettings(gameState.teams, chrisTeamIds, frankyTeamIds, teamControlDraft),
    );
    setTeamControlMessage("Team-Zuordnung im Draft angepasst. Bitte 'Lokal speichern' klicken.");
  }

  function setSoloPlayerTeam(teamId: string) {
    applyGameModeOwnershipDraft([teamId], []);
  }

  function toggleGameModeOwnershipTeam(owner: "chris" | "franky", teamId: string) {
    const limits = getGameModeOwnershipLimits(resolveGameModeFromState(gameState));
    if (owner === "chris") {
      const nextChrisTeamIds = gameModeOwnershipChrisIds.includes(teamId)
        ? gameModeOwnershipChrisIds.filter((entry) => entry !== teamId)
        : gameModeOwnershipChrisIds.length >= limits.chrisMax && limits.chrisMax === 1
          ? [teamId]
          : gameModeOwnershipChrisIds.length >= limits.chrisMax
            ? gameModeOwnershipChrisIds
            : [...gameModeOwnershipChrisIds.filter((entry) => entry !== teamId), teamId].filter(
                (entry) => !gameModeOwnershipFrankyIds.includes(entry),
              );
      applyGameModeOwnershipDraft(nextChrisTeamIds, gameModeOwnershipFrankyIds.filter((entry) => entry !== teamId));
      return;
    }

    const nextFrankyTeamIds = gameModeOwnershipFrankyIds.includes(teamId)
      ? gameModeOwnershipFrankyIds.filter((entry) => entry !== teamId)
      : gameModeOwnershipFrankyIds.length >= limits.frankyMax
        ? gameModeOwnershipFrankyIds
        : [...gameModeOwnershipFrankyIds.filter((entry) => entry !== teamId), teamId].filter(
            (entry) => !gameModeOwnershipChrisIds.includes(entry),
          );
    applyGameModeOwnershipDraft(
      gameModeOwnershipChrisIds.filter((entry) => entry !== teamId),
      nextFrankyTeamIds,
    );
  }

  function updateTeamIdentityDraft(teamId: string, updater: (current: TeamIdentity) => TeamIdentity) {
    setTeamIdentityDraft((current) => {
      const base =
        current[teamId] ??
        buildTeamIdentityDraftMap(gameState.teams, gameState.teamIdentities)[teamId];

      if (!base) {
        return current;
      }

      return {
        ...current,
        [teamId]: updater(base),
      };
    });
    setTeamIdentityMessage(null);
  }

  function selectTeamSettingsTeam(nextTeamId: string) {
    if (!nextTeamId || nextTeamId === selectedTeamId) {
      return;
    }

    if (
      selectedTeamHasUnsavedChanges &&
      typeof window !== "undefined" &&
      !window.confirm("Nicht gespeicherte Team-Settings verwerfen und zu einem anderen Team wechseln?")
    ) {
      return;
    }

    setActiveManagerTeam(nextTeamId, "manual_select");
  }

  /**
   * Room-safe path for "Lokal speichern" while an Online-Room is active: the generic whole-state
   * PUT (`/api/singleplayer-state`) is blocked with 409 `room_save_generic_write_forbidden` for
   * room saves, so this sends only the per-team identity/control-settings diffs through the new
   * scoped, room-guarded endpoints (`/api/team-settings/identity`, `/api/team-settings/control`)
   * instead of one combined whole-save write. Game-mode ownership reassignment (moving a team
   * between Chris/Franky) and team-strategy-profile edits made on this same screen are NOT sent
   * while in a Room — those remain a solo/setup-time action for now (see Phase 2 co-op report).
   */
  async function saveTeamSettingsInRoom() {
    const strategyChangedFor = (teamId: string) =>
      JSON.stringify(teamStrategyDraft[teamId] ?? null) !== JSON.stringify(resolvedTeamStrategyProfiles[teamId] ?? null);
    // Im Raum gibt es dafuer noch keinen Weg; ausserhalb laeuft das Strategy-Profil ueber die Identitaets-Route (siehe unten).
    const strategyChanged = Boolean(roomContext) && gameState.teams.some((team) => strategyChangedFor(team.teamId));
    if (strategyChanged) {
      setTeamControlMessage(
        "Strategy-Profile können in einem laufenden Online-Room aktuell nicht gespeichert werden. Bitte nur Identity-, Admin- und Zuordnungs-Settings speichern oder außerhalb des Rooms anpassen.",
      );
      return;
    }

    /**
     * MENSCH/KI GEHT JETZT AUCH IM RAUM — Chris' Entscheidung zu `17xs83` (20.08.2026): „es muss
     * eine möglichkeit geben das sauber umzustellen … und DAS gilt dann auch überall", Zuständigkeit
     * beim Host wie bei Draft und Simulation.
     *
     * HIER STAND EINE ABLEHNUNG für jeden im Raum. Sie war die letzte Stelle, an der die eine
     * Umschaltung NICHT galt: im Solo eine Einstellung, im Raum eine Fehlermeldung.
     *
     * Der Weg ist bewusst eigen (`/api/team-settings/ownership`) und schreibt saveweit — die
     * Zuordnung ist eine Aufteilung, kein Feld je Team. Die Host-Prüfung macht der Server; ein
     * Teilnehmer bekommt `host_only_action` zurück und liest es als Klartext. Eine Prüfung hier im
     * Browser wäre nur eine Bequemlichkeit und keine Sicherung.
     */
    if (gameModeOwnershipDraftChanged) {
      // Vorab-Pruefung fuer eine verstaendliche Meldung; massgeblich ist die Server-Pruefung der Route (`/api/team-settings/ownership`).
      const ownershipModus = resolveGameModeFromState(gameState);
      const ownershipLimits = getGameModeOwnershipLimits(ownershipModus);
      if (ownershipModus === "online_4v4" && (gameModeOwnershipChrisIds.length !== 4 || gameModeOwnershipFrankyIds.length !== 4)) {
        setTeamControlMessage("Online 4v4 braucht genau 4 Chris-Teams und 4 Franky-Teams.");
        return;
      }
      if (ownershipModus === "solo_1" && gameModeOwnershipChrisIds.length !== 1) {
        setTeamControlMessage("Solo braucht genau 1 menschliches Team.");
        return;
      }
      if (gameModeOwnershipChrisIds.length > ownershipLimits.chrisMax || gameModeOwnershipFrankyIds.length > ownershipLimits.frankyMax) {
        setTeamControlMessage("Zu viele Teams für den aktiven Spielmodus zugeordnet.");
        return;
      }
      const response = await fetch("/api/team-settings/ownership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomBody({
            saveId: activeSaveId,
            chrisTeamIds: gameModeOwnershipChrisIds,
            frankyTeamIds: gameModeOwnershipFrankyIds,
          }),
        ),
      });
      const payload = await response.json().catch(() => ({}));
      if (await handleStaleRoomSaveWrite(payload)) {
        return;
      }
      if (!response.ok || !payload.success) {
        setTeamControlMessage(
          formatRoomWriteErrorCode(payload.error) ?? "Team-Zuordnung konnte nicht gespeichert werden.",
        );
        return;
      }
      // Wie frueher im Einzelspieler-Weg: zeigt das gewaehlte Team nach der Umstellung auf einen anderen Besitzer, wechselt der aktive Besitzer mit.
      if (!roomContext && selectedTeam) {
        const nachUmstellung = applyGameModeOwnership(gameState, {
          saveMode: ownershipModus,
          chrisTeamIds: gameModeOwnershipChrisIds,
          frankyTeamIds: gameModeOwnershipFrankyIds,
        });
        const nextSelectedControl = nachUmstellung.seasonState.teamControlSettings?.[selectedTeam.teamId];
        if (nextSelectedControl?.controlMode === "manual" && nextSelectedControl.ownerId && nextSelectedControl.ownerId !== activeOwnerId) {
          setActiveOwnerId(nextSelectedControl.ownerId);
          persistFoundationActiveOwnerId(nextSelectedControl.ownerId);
        }
      }
    }

    const changedTeamIds = new Set<string>();
    for (const team of gameState.teams) {
      const currentIdentity = gameState.teamIdentities.find((entry) => entry.teamId === team.teamId) ?? null;
      if (JSON.stringify(teamIdentityDraft[team.teamId] ?? null) !== JSON.stringify(currentIdentity)) {
        changedTeamIds.add(team.teamId);
      }
      const currentControl = resolvedTeamControlSettings[team.teamId] ?? null;
      if (JSON.stringify(teamControlDraft[team.teamId] ?? null) !== JSON.stringify(currentControl)) {
        changedTeamIds.add(team.teamId);
      }
      if (!roomContext && strategyChangedFor(team.teamId)) {
        changedTeamIds.add(team.teamId);
      }
    }

    if (changedTeamIds.size === 0) {
      // Die Zuordnung ist ggf. oben schon geschrieben worden — dann waere „keine Aenderungen" eine
      // Falschmeldung ueber einen Schreibvorgang, der gerade stattgefunden hat, und der Spielstand
      // im Browser bliebe auf dem alten Stand stehen.
      if (gameModeOwnershipDraftChanged) {
        setTeamControlMessage("Team-Zuordnung wurde gespeichert.");
        await loadSave(activeSaveId, foundationSaveMode, { compactInitial: false });
        return;
      }
      setTeamIdentityMessage("Keine Änderungen zum Speichern.");
      setTeamControlMessage("Keine Änderungen zum Speichern.");
      return;
    }

    setIsSaveBusy(true);
    try {
      for (const teamId of changedTeamIds) {
        const draftIdentity = teamIdentityDraft[teamId];
        const draftStrategy = !roomContext && strategyChangedFor(teamId) ? teamStrategyDraft[teamId] : undefined;
        if (draftIdentity || draftStrategy) {
          const response = await fetch("/api/team-settings/identity", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              withRoomBody({
                saveId: activeSaveId,
                teamId,
                ...(draftIdentity ? { identity: draftIdentity } : {}),
                ...(draftStrategy ? { strategyProfile: draftStrategy } : {}),
              }),
            ),
          });
          const payload = await response.json().catch(() => ({}));
          if (await handleStaleRoomSaveWrite(payload)) {
            return;
          }
          if (!response.ok || !payload.success) {
            setTeamIdentityMessage(formatRoomWriteErrorCode(payload.error) ?? "Team-Identity konnte nicht gespeichert werden.");
            return;
          }
        }

        const draftControl = teamControlDraft[teamId];
        if (draftControl) {
          const response = await fetch("/api/team-settings/control", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              withRoomBody({
                saveId: activeSaveId,
                teamId,
                control: {
                  notes: draftControl.notes,
                  strategyLock: draftControl.strategyLock,
                  displayLabel: draftControl.displayLabel,
                  aiLineupPreviewEnabled: draftControl.aiLineupPreviewEnabled,
                  aiLineupApplyEnabled: draftControl.aiLineupApplyEnabled,
                  aiLineupAutoApplyEnabled: draftControl.aiLineupAutoApplyEnabled,
                  aiTransferPreviewEnabled: draftControl.aiTransferPreviewEnabled,
                  aiTransferAutoApplyEnabled: draftControl.aiTransferAutoApplyEnabled,
                  aiSellPreviewEnabled: draftControl.aiSellPreviewEnabled,
                  aiSellAutoApplyEnabled: draftControl.aiSellAutoApplyEnabled,
                },
              }),
            ),
          });
          const payload = await response.json().catch(() => ({}));
          if (await handleStaleRoomSaveWrite(payload)) {
            return;
          }
          if (!response.ok || !payload.success) {
            setTeamControlMessage(
              formatRoomWriteErrorCode(payload.error) ?? "Team-Admin-Settings konnten nicht gespeichert werden.",
            );
            return;
          }
        }
      }

      setTeamIdentityMessage("Team-Identitäten wurden gespeichert.");
      setTeamControlMessage("Team-Admin-Settings wurden gespeichert.");
      if (!roomContext) setTeamStrategyMessage("Strategy Profiles wurden gespeichert.");
      await loadSave(activeSaveId, foundationSaveMode, { compactInitial: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Team-Settings konnten nicht gespeichert werden.";
      setTeamControlMessage(message);
    } finally {
      setIsSaveBusy(false);
    }
  }

  /**
   * Einstellungen-Knopf (Spielmodus, Zuordnung, Identitaet, KI-Automatik, Strategy-Profile). Seit dem Kaderschutz am Ganz-Blob-PUT (Backlog O1)
   * laeuft nichts davon mehr ueber den Browser-Blob: der Server verwirft dort alles, was Teams betrifft, die der angemeldete Besitzer nicht
   * verwaltet. Alle Aenderungen gehen deshalb ueber die Team-Settings-Routen, mit derselben Server-Pruefung mit oder ohne Raum.
   */
  async function saveTeamSettings() {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    await saveTeamSettingsInRoom();
  }

  async function enableAiLineupApplyForAiTeams() {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    if (aiTeams.length === 0) {
      setTeamControlMessage("Es gibt aktuell keine AI-Teams zum Aktivieren.");
      return;
    }

    setTeamControlDraft((current) =>
      Object.fromEntries(
        Object.entries(current).map(([teamId, settings]) => [
          teamId,
          settings.controlMode === "ai"
            ? {
                ...settings,
                aiLineupPreviewEnabled: true,
                aiLineupApplyEnabled: true,
              }
            : settings,
        ]),
      ),
    );
    setTeamControlMessage("AI-Lineup Apply im Draft gesetzt. Bitte in Team Settings 'Lokal speichern'.");
  }

  async function enableAiMarketPreviewForAiTeams() {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    if (aiTeams.length === 0) {
      setTeamControlMessage("Es gibt aktuell keine AI-Teams für die Marktfreigabe.");
      return;
    }

    setTeamControlDraft((current) =>
      Object.fromEntries(
        Object.entries(current).map(([teamId, settings]) => [
          teamId,
          settings.controlMode === "ai"
            ? {
                ...settings,
                aiTransferPreviewEnabled: true,
                aiSellPreviewEnabled: true,
              }
            : settings,
        ]),
      ),
    );
    setTeamControlMessage("AI-Marktfreigaben im Draft gesetzt. Bitte in Team Settings 'Lokal speichern'.");
  }

  function savePlayerGeneratorDrafts(nextDrafts: PlayerGeneratorDraft[]) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    setGameState((current) => ({
      ...current,
      seasonState: {
        ...current.seasonState,
        playerGeneratorDrafts: nextDrafts,
      },
    }));
  }

  /**
   * Player-Generator Phase 2 — "Als Free Agent übernehmen". POST the mutation to the guarded
   * route (which loads/writes the save directly via persistence, independent of this client's
   * in-memory `gameState`), then refetch so `gameState.players` picks up the newly inserted free
   * agent. The committed draft is intentionally left in the saved-drafts list (the user can
   * delete it manually) — re-committing it is harmless, it just mints another free agent with a
   * fresh id rather than erroring.
   *
   * Der `loadSave` bleibt hier bewusst stehen (anders als seit Kurzem bei `chooseTeamSponsor`/
   * `handleSponsorUebernahme`): die Antwort traegt nur eine Zusammenfassung
   * (playerId/Name/Werte), nicht den vollen neuen `Player`-Datensatz — ohne Reload wuerde der neue
   * Free Agent in `gameState.players` schlicht fehlen. `/api/player-generator/commit` gibt seit
   * Kurzem trotzdem `saveVersion` zurueck (fuer den generischen Konflikt-Check unabhaengig vom
   * jeweiligen Aufrufer), der nachfolgende `loadSave` uebernimmt sie ohnehin gleich mit.
   */
  async function commitPlayerGeneratorDraft(
    draft: PlayerGeneratorDraft,
  ): Promise<{ success: boolean; error?: string; playerId?: string; playerName?: string }> {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { success: false, error: "read_only" };
    }
    try {
      const response = await fetch("/api/player-generator/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          draft,
          dryRun: false,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
        summary?: { playerId?: string; playerName?: string } | null;
      };
      if (!response.ok || !payload.success) {
        return { success: false, error: payload.error ?? "player_generator_commit_failed" };
      }
      await loadSave(activeSaveId);
      return {
        success: true,
        playerId: payload.summary?.playerId,
        playerName: payload.summary?.playerName ?? draft.generated.name,
      };
    } catch {
      return { success: false, error: "player_generator_commit_failed" };
    }
  }

  function saveContractNegotiationDrafts(nextDrafts: ContractNegotiationDraft[]) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    if (!selectedTeamCanManage) {
      showTeamManagementLockedNotice();
      return;
    }

    setGameState((current) => ({
      ...current,
      seasonState: {
        ...current.seasonState,
        contractNegotiationDrafts: nextDrafts,
      },
    }));
  }

  /**
   * GEMELDET: „,Wishlist & Scouting' fuellt sich immer wieder mit Spielern, die ich schon entfernt
   * habe."
   *
   * Die Ursache steckte in der Kombination aus zwei an sich harmlosen Zeilen: die Aufrufer haben die
   * neue Liste aus `gameState.seasonState.transferWishlist` der RENDER-CLOSURE berechnet, und diese
   * Funktion hat das Ergebnis dann ABSOLUT in den Updater geschrieben — `current` wurde gar nicht
   * gelesen. Solange zwischen zwei Klicks kein Rerender liegt (und dieser Shell ist gross und
   * rendert traege), rechnen beide Klicks auf demselben alten Stand. Der zweite Schreibvorgang
   * enthaelt den vom ersten entfernten Spieler wieder — er "kommt zurueck", ohne dass irgendwo
   * etwas nachfuellt.
   *
   * Deshalb nimmt die Funktion jetzt eine FUNKTION der aktuellen Liste entgegen und wendet sie
   * innerhalb des Updaters auf `current` an. Damit sieht jeder Klick, was der vorherige getan hat.
   *
   * Das gilt auch fuer den Spiegel in die Beobachtungsliste: `syncWishlistToScoutingWatchlist`
   * leitet die Mirror-Eintraege aus der Wishlist ab. Lief er auf dem veralteten Stand, kam der
   * entfernte Spieler dort ebenfalls zurueck.
   */
  function saveTransferWishlist(
    update: TransferWishlistEntry[] | ((currentEntries: TransferWishlistEntry[]) => TransferWishlistEntry[]),
  ) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    const teamId = marketTeamId || selectedTeam?.teamId || null;
    setGameState((current) => {
      const currentEntries = current.seasonState.transferWishlist ?? [];
      const nextEntries = typeof update === "function" ? update(currentEntries) : update;
      let next: GameState = {
        ...current,
        seasonState: {
          ...current.seasonState,
          transferWishlist: nextEntries,
        },
      };
      if (teamId) {
        next = syncWishlistToScoutingWatchlist(next, teamId);
      }
      return next;
    });
  }

  function saveTransferSellMarkers(nextEntries: TransferSellMarkerEntry[]) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    if (!selectedTeamCanManage) {
      showTeamManagementLockedNotice();
      return;
    }

    setGameState((current) => ({
      ...current,
      seasonState: {
        ...current.seasonState,
        transferSellMarkers: nextEntries,
      },
    }));
  }

  /**
   * EIN STERN, EINE LISTE (23.12.): Markt-Stern, „Merken“ und Entfernen schreiben ueber `setzeFavorit`, dieselbe Stelle wie Draft,
   * Scout-Mappe und Profil. Die Aenderung laeuft funktional auf `current` (s. `saveTransferWishlist`): sonst kaeme ein eben entfernter
   * Spieler aus der Render-Closure zurueck.
   */
  function setzeMarktFavorit(playerId: string, an: boolean | "umschalten", item?: TransfermarktFreeAgentItem) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    const teamId = marketTeamId || selectedTeam?.teamId || null;
    const sicht = { teamId, ownerId: effectiveActiveOwnerId };
    setGameState((current) =>
      setzeFavorit({
        ...sicht,
        gameState: current,
        playerId,
        an: an === "umschalten" ? !istFavorit(current, sicht, playerId) : an,
        saveId: activeSaveId,
        eintrag: item
          ? {
              playerName: item.name,
              className: item.className,
              race: item.race,
              marketValue: item.marketValue ?? null,
              salary: item.salary ?? null,
              bracket: item.bracket ?? null,
              pow: item.pow ?? null,
              spe: item.spe ?? null,
              men: item.men ?? null,
              soc: item.soc ?? null,
            }
          : null,
      }),
    );
  }

  function toggleTransferWishlist(item: TransfermarktFreeAgentItem) {
    setzeMarktFavorit(item.playerId, "umschalten", item);
  }

  function removeTransferWishlistEntry(playerId: string) {
    setzeMarktFavorit(playerId, false);
  }

  function reorderTransferWishlist(playerId: string, targetIndex: number) {
    const teamId = marketTeamId || selectedTeam?.teamId || null;
    if (!teamId) {
      return;
    }
    saveTransferWishlist((entries) => reorderTeamTransferWishlist(entries, teamId, playerId, targetIndex));
  }

  /** „Merken“ im Arenabote und der alte Beobachten-Knopf: derselbe Stern wie ueberall (`setzeFavorit`). */
  function toggleScoutingWatch(item: TransfermarktFreeAgentItem) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    if (!selectedTeamCanManage || !activeManagerTeamId) {
      showTeamManagementLockedNotice();
      return;
    }

    const sicht = { teamId: activeManagerTeamId, ownerId: effectiveActiveOwnerId };
    setGameState((current) =>
      setzeFavorit({ ...sicht, gameState: current, playerId: item.playerId, an: !istFavorit(current, sicht, item.playerId), saveId: activeSaveId }),
    );
  }

  /**
   * Schreibweg der Seite „Scouting-Aufträge“: wie `toggleScoutingWatch` ueber den Spielstand der Schale (Besitz und Schreibschutz
   * werden hier geprueft, der Speicherweg der Schale schreibt serverseitig mit der Sitzungs-Identitaet).
   */
  function aendereScoutAuftraege(aenderung: (aktuell: GameState) => GameState) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    if (!selectedTeamCanManage || !activeManagerTeamId) {
      showTeamManagementLockedNotice();
      return;
    }
    setGameState(aenderung);
  }

  function toggleTransferSellMarker(input: {
    teamId: string;
    playerId: string;
    playerName: string;
    contractLength: number;
    buyoutCost: number | null;
    marketValueAtExit: number | null;
    morale: number | null;
  }) {
    const currentEntries = gameState.seasonState.transferSellMarkers ?? [];
    const existing = currentEntries.find((entry) => entry.teamId === input.teamId && entry.playerId === input.playerId);
    if (existing) {
      saveTransferSellMarkers(
        currentEntries.filter((entry) => !(entry.teamId === input.teamId && entry.playerId === input.playerId)),
      );
      return;
    }

    const nextEntry: TransferSellMarkerEntry = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `sell-marker-${input.teamId}-${input.playerId}-${Date.now()}`,
      saveId: activeSaveId,
      seasonId: gameState.season.id,
      teamId: input.teamId,
      playerId: input.playerId,
      playerName: input.playerName,
      contractLength: input.contractLength,
      buyoutCost: input.buyoutCost,
      marketValueAtExit: input.marketValueAtExit,
      morale: input.morale,
      createdAt: new Date().toISOString(),
    };

    saveTransferSellMarkers([nextEntry, ...currentEntries]);
  }

  function updateTeamStrategyDraft(teamId: string, updater: (current: TeamStrategyProfile) => TeamStrategyProfile) {
    setTeamStrategyDraft((current) => {
      const base =
        current[teamId] ??
        buildTeamStrategyProfileMap(gameState.teams, gameState.teamIdentities, gameState.seasonState.teamStrategyProfiles)[teamId];

      if (!base) {
        return current;
      }

      return {
        ...current,
        [teamId]: updater(base),
      };
    });
    setTeamStrategyMessage(null);
  }

  async function openPlayerProfileById(
    playerId: string,
    activePlayerId?: string | null,
    options?: { quickPeek?: boolean; tab?: PlayerProfileTabId; push?: boolean },
  ) {
    setSeasonBriefingOpen(false);
    setFoundationPanel((current) => (current === "briefing" ? null : current));
    const hydrationSuccessKey = buildPlayerProfileHydrationSuccessKey(gameState.season.id, playerId);
    const hydrationRequestId = ++playerProfileHydrationSequenceRef.current;
    playerProfileHydrationAttemptRef.current = buildPlayerProfileHydrationLoadingKey(gameState.season.id, playerId);
    if (playerProfileData?.playerId !== playerId) {
      setPlayerProfileData(null);
    }
    setPlayerProfileLoading(true);
    setPlayerProfileTab(options?.tab ?? "overview");
    setActiveView("playerProfile");
    // Chris 21.12.: Zurück führt immer in das Menü, aus dem das Profil kam. Wer von einer anderen Seite kommt, legt darum einen neuen
    // History-Eintrag an (statt den Herkunfts-Eintrag zu überschreiben); nur das Blättern innerhalb des Profils ersetzt ihn.
    syncFoundationViewInUrl("playerProfile", options?.tab ?? "overview", playerId, {
      push: options?.push ?? (activeView as string) !== "playerProfile",
      team: selectedTeamId,
    });
    try {
      await new Promise<void>((resolve) => {
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => resolve());
          return;
        }
        resolve();
      });
      const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
      const nextData = await buildHydratedPlayerDrawerData({
        gameState: gameStateRef.current,
        playerId,
        activePlayerId,
        source: readMeta.source,
        manageableTeamIds: foundationManageableTeamIds,
        saveId: activeSaveId,
      });

      if (!nextData) {
        if (hydrationRequestId !== playerProfileHydrationSequenceRef.current) {
          return;
        }
        setPlayerProfileData(null);
        playerProfileHydrationAttemptRef.current = buildPlayerProfileHydrationFailureKey(
          gameState.season.id,
          playerId,
          gameState.players.length,
        );
        return;
      }

      if (hydrationRequestId !== playerProfileHydrationSequenceRef.current) {
        return;
      }

      playerProfileHydrationAttemptRef.current = hydrationSuccessKey;
      setPlayerProfileData(nextData);
    } catch (error) {
      if (hydrationRequestId !== playerProfileHydrationSequenceRef.current) {
        return;
      }
      console.warn("Player profile hydration failed.", error);
      setPlayerProfileData(null);
      playerProfileHydrationAttemptRef.current = buildPlayerProfileHydrationFailureKey(
        gameState.season.id,
        playerId,
        gameState.players.length,
      );
    } finally {
      if (hydrationRequestId === playerProfileHydrationSequenceRef.current) {
        setPlayerProfileLoading(false);
      }
    }
  }

  /**
   * Alle Listen öffnen das Kurzprofil (Drawer), nicht mehr die ganze Seite (Chris 18.11., Punkt 2). „Ganzes Profil öffnen“ im
   * Drawer führt über `openPlayerProfileById` auf die Seite. Der Drawer selbst steht in `SpielerKurzprofilHost`.
   */
  async function openPlayerDrawerById(playerId: string, activePlayerId?: string | null) {
    // Chris 21.12.: Ein Klick auf einen Spielernamen öffnet überall das ganze Profil. Den Drawer gibt es nur noch IN der Arena.
    if (!spielerDrawerErlaubt(activeView as string)) {
      await openPlayerProfileById(playerId, activePlayerId, { push: true });
      return;
    }
    oeffneSpielerKurzprofil({ playerId, activePlayerId });
  }

  function navigateHomeTab(tab: "overview" | "office", springen = true) {
    setHomeV2Tab(tab);
    setFoundationView("homeV2", setActiveView);
    syncFoundationViewInUrl("homeV2", tab === "office" ? "office" : null);
    // `springen: false`, wenn gleich das Draft-Tor die Ansicht verdeckt: dann gibt es kein Sprungziel.
    if (springen) scrollToFoundationTarget(tab === "office" ? "foundation-hq" : "foundation-home-v2");
  }

  function navigatePrizeFinanceTab(tab: "sponsors" | "prize") {
    setPrizeFinanceTab(tab);
    setFoundationView("prize", setActiveView);
    syncFoundationViewInUrl("prize", tab === "prize" ? "preisgeld" : "sponsors");
    scrollToFoundationTarget(tab === "prize" ? "prize-money" : "sponsor-choice");
  }

  function navigateToPrizeFinanceViewFromRouting(_panel?: string | null, push = false) {
    openPrizeFinanceView({ push });
  }

  /**
   * Fuehrt IMMER auf die Sponsorenuebersicht — es gibt keine zweite Unteransicht mehr.
   *
   * Vorher nahm diese Funktion ein `tab` entgegen und liess ausserdem ein "preisgeld" aus der URL
   * gewinnen. Beides zusammen war eine Falle: die Zahlen-Ansicht zeigt weder Sponsorennamen noch
   * Seltenheit, und seit der Umschalter zwischen den Unteransichten entfernt wurde, gab es von dort
   * keinen Rueckweg. Der Knopf "Sponsoren" im Saisonstand fuehrte genau dorthin — gemeldet als
   * "ich sehe hier nicht mehr die sponsoren die die anderen teams haben".
   *
   * Der Parameter ist bewusst ganz entfernt und nicht nur ignoriert: sonst baut ihn irgendwann
   * jemand mit `tab: "prize"` wieder ein, und die Falle ist zurueck.
   */
  function openPrizeFinanceView(options?: { push?: boolean }) {
    setPrizeFinanceTab("sponsors");
    setFoundationView("prize", setActiveView, { push: options?.push ?? true });
    syncFoundationViewInUrl("prize", "sponsors");
    scrollToFoundationTarget("sponsor-choice");
  }

  function openTrainingPlayerTarget(playerId: string, target: "training" | "upgrade" = "training") {
    setFoundationView("trainingCompact", setActiveView);
    scrollToFoundationTarget(target === "upgrade" ? `training-upgrade-player-${playerId}` : `training-player-${playerId}`);
  }

  function onOpenLeagueLeaders(
    categoryId: LeagueLeaderCategoryId,
    returnContext?: { playerId: string; playerName: string },
  ) {
    setLeagueLeadersReturnContext(returnContext ?? null);
    // Rangliste wird i. d. R. aus einem Spieler-Profil heraus geöffnet (returnContext
    // gesetzt) — ein History-Eintrag wird gepusht, damit Zurück (Browser-Back oder der
    // "Zurück zu {Spieler}"-Link) verlässlich zum Herkunfts-Profil zurückführt.
    setFoundationView("leagueLeaders", setActiveView, { push: true });
    scrollToFoundationTarget(`league-leaders-${categoryId}`);
  }

  function openTeamProfileById(teamId: string) {
    // Auslandsklubs haben ihre eigene Teamseite (gleiche Ansicht, `AuslandTeamProfil`), sobald der Spielstand eine Auslandswelt hat.
    if (!gameState.teams.some((team) => team.teamId === teamId) && !(istAuslandKlubId(teamId) && gameState.schattenWelt)) {
      return;
    }

    clearPendingTeamActivation();
    setTeamProfileTeamId(teamId);
    // Kein `syncFoundationTeamIdInUrl` davor: das schrieb das fremde Team in den Verlaufseintrag der Ausgangsseite (K8).
    setActiveView("teamProfile");
    syncFoundationUrlState({
      view: "teamProfile",
      tab: null,
      playerId: null,
      team: teamId,
      panel: null,
      facilityId: null,
      facilityAction: null,
      saveId: parseFoundationSaveIdFromUrl(),
    }, { mode: "push" });
  }

  function openTeamDrawerById(teamId: string) {
    openTeamProfileById(teamId);
  }

  function closeTeamProfile() {
    setTeamProfileTeamId(null);
    // Zurück soll auf den Herkunfts-Tab führen (z. B. Saisonstand), von dem das
    // Team-Profil geöffnet wurde — nicht pauschal auf „Teams". Das Öffnen pusht
    // einen History-Eintrag (openTeamProfileById, mode: "push"), also bringt uns
    // der Browser-Back verlässlich dorthin zurück. Nur ohne History fällt es auf
    // die Teams-Übersicht zurück.
    if (canFoundationNavigateBack()) {
      foundationNavigateBack();
      return;
    }
    setFoundationView("teams", setActiveView);
    syncFoundationViewInUrl("teams");
  }

  function resolveSellSubjectFromPlayerId(playerId: string, teamId: string): TransfermarktSellPreviewSubject | null {
    const player = gameState.players.find((entry) => entry.id === playerId);
    if (!player) {
      return null;
    }

    const activeEntry = gameState.rosters.find(
      (entry) => entry.playerId === playerId && entry.teamId === teamId,
    );
    if (!activeEntry) {
      return null;
    }

    return {
      activePlayerId: activeEntry.id,
      playerId: player.id,
      playerName: player.name,
      className: player.className,
      race: player.race,
      portraitUrl: player.portraitUrl ?? null,
    };
  }

  // 24.12. (Chris): vor dem Startdraft geht die Saison-Vorschau erst nach Vorstand und Sponsor von selbst auf.
  const saisonVorschauNochNicht = saisonVorschauWartet(gameState, selectedTeamId);

  function applyFoundationNavigationState(state: FoundationUrlState) {
    const resolvedPanel =
      state.view === "playerProfile" && state.panel === "briefing" ? null : (state.panel ?? null);
    setFoundationPanel(resolvedPanel);
    if (state.playerId) {
      setMarketFocusPlayerId(state.playerId);
    }
    if (state.facilityId) {
      setFoundationFacilityTarget({
        facilityId: state.facilityId,
        action: state.facilityAction ?? "upgrade",
      });
    } else {
      setFoundationFacilityTarget(null);
    }
    if (state.view === "teamProfile" && state.team) {
      setTeamProfileTeamId(state.team);
    }
    if (state.view === "homeV2" || state.view === "hq") {
      setHomeV2Tab(state.tab === "office" || state.view === "hq" ? "office" : "overview");
    }
    if (state.view === "scoutingCenterV2") {
      const tab = state.tab;
      setScoutingCenterTab(tab === "reports" || tab === "recommended" || tab === "merkliste" || tab === "auftraege" ? tab : "overview");
    }
    if (state.panel === "briefing" && state.view !== "playerProfile" && !shouldSuppressSeasonBriefingReopen() && !saisonVorschauNochNicht) {
      // History-Restore: der View aus dem History-Eintrag gewinnt, nicht Home.
      openSeasonBriefingPanel({ push: false, keepView: true, view: state.view as FoundationView });
    } else {
      setSeasonBriefingOpen(false);
      if (state.panel === "briefing") {
        setFoundationPanel(null);
      }
    }
    if (state.panel === "sell" && state.playerId && state.team) {
      const sellSubject = resolveSellSubjectFromPlayerId(state.playerId, state.team);
      if (sellSubject) {
        setMarketSellSubject(sellSubject);
        void requestTransfermarktSellPreview(sellSubject, state.team);
      }
    } else if (state.panel !== "sell") {
      setMarketSellSubject(null);
    setMarketSellRiskAcknowledged(false);
    }
    if (state.view === "playerProfile" && state.playerId) {
      setActiveView("playerProfile");
      if (playerProfileData?.playerId !== state.playerId) {
        setPlayerProfileData(null);
      }
      setPlayerProfileLoading(true);
      void openPlayerProfileById(state.playerId, null, {
        tab: normalisierePlayerProfileTab(state.tab),
        push: false,
      });
    } else if (state.view === "playerProfile") {
      playerProfileHydrationSequenceRef.current += 1;
      setPlayerProfileData(null);
      setActiveView(state.team ? "teams" : "homeV2");
    } else {
      playerProfileHydrationSequenceRef.current += 1;
      setActiveView(state.view as FoundationView);
      setPlayerProfileData(null);
    }
    if (state.view !== "teamProfile") {
      setTeamProfileTeamId(null);
    }
    if (state.panel === "offer" && state.playerId) {
      setMarketFocusPlayerId(state.playerId);
    }
  }

  const applyFoundationNavigationStateRef = useRef(applyFoundationNavigationState);
  applyFoundationNavigationStateRef.current = applyFoundationNavigationState;

  function openMarketOfferPanel(playerId: string) {
    setFoundationPanel("offer");
    setMarketFocusPlayerId(playerId);
    setFoundationView("marketV2", setActiveView);
    syncFoundationViewInUrl("marketV2", null, playerId, {
      panel: "offer",
      push: true,
      team: selectedTeamId,
    });
  }

  function closeFoundationDrilldownPanel() {
    if (seasonBriefingOpen || foundationPanel === "briefing") {
      closeSeasonBriefing(false);
      return;
    }

    if (canFoundationNavigateBack()) {
      foundationNavigateBack();
      return;
    }

    setFoundationPanel(null);
    setSeasonBriefingOpen(false);
    setMarketSellSubject(null);
    setMarketSellRiskAcknowledged(false);
    setFoundationFacilityTarget(null);

    if (activeView === "playerProfile") {
      playerProfileHydrationSequenceRef.current += 1;
      setPlayerProfileData(null);
      setFoundationView("homeV2", setActiveView);
      syncFoundationViewInUrl("homeV2", null, null, { team: selectedTeamId });
      return;
    }

    if (activeView === "teamProfile") {
      closeTeamProfile();
    }
  }

  /**
   * Season-Einstieg öffnen.
   *
   * `keepView` (Deep-Link-Fix): Der Season-Einstieg ist ein Modal
   * (`season-briefing-backdrop`, rein an `seasonBriefingOpen` gebunden) und
   * braucht darunter KEINEN bestimmten View. Die automatischen Öffner
   * (Auto-Open bei offenem `season_intro`-Schritt und die `?panel=briefing`-
   * URL-Hydration) laufen ~1s NACH dem Mount — mit dem früheren harten
   * `setFoundationView("homeV2")` haben sie den gerade angeforderten View
   * wieder abgeräumt. Wer also in einem frisch erstellten Spiel per Deep Link /
   * Lesezeichen / Reload auf `?view=lineup` (o. ä.) landete, wurde stumm auf
   * Home umgeleitet; der Ziel-View blieb im Lade-Skeleton hängen und rendert
   * nie. Mit `keepView` bleibt der angeforderte View unter dem Modal stehen.
   *
   * `playerProfile` ist bewusst ausgenommen: dort wird `panel=briefing`
   * ohnehin verworfen (siehe `applyFoundationNavigationState`).
   */
  function openSeasonBriefingPanel(options?: { push?: boolean; keepView?: boolean; view?: FoundationView }) {
    if (shouldSuppressSeasonBriefingReopen()) {
      setSeasonBriefingOpen(false);
      setFoundationPanel((current) => (current === "briefing" ? null : current));
      clearSeasonBriefingFromUrl();
      return;
    }

    // `options.view` überschreibt `activeView` für Aufrufer, die den Ziel-View
    // erst nach diesem Aufruf setzen (History-Restore in
    // `applyFoundationNavigationState`) — dort wäre `activeView` noch veraltet.
    const targetView = options?.view ?? activeView;
    const keepView = (options?.keepView ?? false) && targetView !== "playerProfile";

    if (!keepView && activeView !== "homeV2" && activeView !== "home") {
      setFoundationView("homeV2", setActiveView);
    }

    const briefingView = keepView ? targetView : "homeV2";
    const briefingTab = briefingView === "homeV2" && homeV2Tab === "office" ? "office" : null;

    setSeasonBriefingOpen(true);
    setFoundationPanel("briefing");
    syncFoundationViewInUrl(briefingView, briefingTab, null, {
      panel: "briefing",
      push: options?.push ?? true,
      team: selectedTeamId,
    });
  }

  function shouldSuppressSeasonBriefingReopen() {
    const briefingKey = buildSeasonBriefingDismissKey(activeSaveId, gameState.season.id);
    // KOOP: die EIGENE Sicht (`activeNewGameFlow`), nicht das geteilte Top-Level-Objekt — sonst
    // unterdrueckt Chris' abgeschlossenes Intro-Briefing das Briefing auch fuer Franky, der es nie
    // gesehen hat (siehe Messbefund, Fund #2).
    const seasonIntroStep = activeNewGameFlow?.steps?.find((step) => step.stepId === "season_intro");
    return (
      seasonBriefingDismissedRef.current.has(briefingKey) ||
      readSeasonBriefingDismissedFromStorage(activeSaveId, gameState.season.id) ||
      seasonIntroStep?.status === "completed" ||
      seasonIntroStep?.status === "skipped" ||
      !shouldAutoOpenSeasonBriefing(gameState, seasonIntroStep?.status ?? seasonBriefingStepStatus)
    );
  }

  function clearSeasonBriefingFromUrl() {
    const tab =
      activeView === "homeV2" && homeV2Tab === "office"
        ? "office"
        : activeView === "playerProfile"
          ? playerProfileTab
          : null;
    syncFoundationViewInUrl(activeView, tab, playerProfileData?.playerId ?? null, {
      panel: null,
      push: false,
      team: selectedTeamId,
    });
  }

  function openFacilityPanel(facilityId: string, action: "upgrade" | "downgrade" | "maintenance") {
    setFoundationFacilityTarget({ facilityId, action });
    setFoundationPanel("facility");
    const facilityView = activeView === "facilitiesOverviewV2" ? "facilitiesOverviewV2" : "trainingV2";
    if (activeView !== facilityView) {
      setFoundationView(facilityView, setActiveView);
    }
    syncFoundationViewInUrl(facilityView, null, null, {
      panel: "facility",
      facilityId,
      facilityAction: action,
      push: true,
      team: selectedTeamId,
    });
  }

  function closeFacilityPanel() {
    closeFoundationDrilldownPanel();
  }

  function exportSelectedTeamSettingsJson() {
    if (!selectedTeam || !selectedIdentityDraft || !selectedTeamStrategyDraft) {
      return;
    }

    const payload = {
      teamId: selectedTeam.teamId,
      teamCode: selectedTeam.shortCode,
      teamName: selectedTeam.name,
      readSource: readMeta.source,
      activeSaveId,
      identity: selectedIdentityDraft,
      identityOverride: gameState.seasonState.teamIdentityOverrides?.[selectedTeam.teamId] ?? null,
      controlSettings: teamControlDraft[selectedTeam.teamId] ?? resolvedTeamControlSettings[selectedTeam.teamId] ?? null,
      strategyProfile: selectedTeamStrategyDraft,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${selectedTeam.teamId.toLowerCase()}-team-settings.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function openPlayerDrawerBuyPreview(player: {
    playerId: string;
    name: string;
    className: string | null;
    race: string | null;
  }) {
    if (activeView !== "marketV2") {
      setFoundationView("marketV2", setActiveView);
    }
    openMarketOfferPanel(player.playerId);
  }

  function persistContractNegotiationDraftFromSummary(summary: TransfermarktBuySummary | null) {
    if (readMeta.readOnly || !summary?.player?.id || !summary.team?.id) {
      return;
    }

    const draft = buildContractNegotiationDraft({
      saveId: activeSaveId,
      seasonId: gameState.season.id,
      teamId: summary.team.id,
      playerId: summary.player.id,
      playerName: summary.player.name,
      preview: {
        expectedSalary: summary.expectedSalary ?? null,
        baseExpectedSalary: summary.baseExpectedSalary ?? null,
        demandMultiplier: summary.demandMultiplier ?? null,
        offeredSalary: summary.offeredSalary ?? null,
        offerRatio: summary.offerRatio ?? null,
        contractLength: summary.contractLength,
        contractShape: summary.contractShape ?? "balanced",
        yearlySalarySchedule: summary.yearlySalarySchedule ?? [],
        totalSalary: summary.totalSalary ?? null,
        roundingAdjustment: summary.roundingAdjustment ?? null,
        buyoutCost: summary.buyoutCost ?? null,
        bracket: summary.bracket ?? null,
        teamFit: summary.teamFit ?? null,
        acceptanceScore: summary.acceptanceScore ?? null,
        acceptChance: summary.acceptChance ?? null,
        counterChance: summary.counterChance ?? null,
        rejectChance: summary.rejectChance ?? null,
        demandBreakdown: summary.demandBreakdown ?? [],
        scoreBreakdown: summary.negotiationScoreBreakdown ?? [],
        reasons: summary.negotiationReasons ?? [],
        warnings: summary.negotiationWarnings ?? [],
        blockingReasons: summary.negotiationBlockingReasons ?? [],
        status:
          summary.negotiationBlockingReasons && summary.negotiationBlockingReasons.length > 0
            ? "blocked_missing_salary_source"
            : "ready_for_review",
      },
    });

    const currentDrafts = gameState.seasonState.contractNegotiationDrafts ?? [];
    const nextDrafts = [
      draft,
      ...currentDrafts.filter((entry) => entry.draftId !== draft.draftId),
    ];
    saveContractNegotiationDrafts(nextDrafts);
  }

  function persistContractNegotiationOutcome(summary: TransfermarktBuySummary | null, status: ContractNegotiationDraft["status"], extraWarnings: string[] = []) {
    if (readMeta.readOnly || !summary?.player?.id || !summary.team?.id) {
      return;
    }

    const draft = buildContractNegotiationDraft({
      saveId: activeSaveId,
      seasonId: gameState.season.id,
      teamId: summary.team.id,
      playerId: summary.player.id,
      playerName: summary.player.name,
      preview: {
        expectedSalary: summary.expectedSalary ?? null,
        baseExpectedSalary: summary.baseExpectedSalary ?? null,
        demandMultiplier: summary.demandMultiplier ?? null,
        offeredSalary: summary.offeredSalary ?? null,
        offerRatio: summary.offerRatio ?? null,
        contractLength: summary.contractLength,
        contractShape: summary.contractShape ?? "balanced",
        yearlySalarySchedule: summary.yearlySalarySchedule ?? [],
        totalSalary: summary.totalSalary ?? null,
        roundingAdjustment: summary.roundingAdjustment ?? null,
        buyoutCost: summary.buyoutCost ?? null,
        bracket: summary.bracket ?? null,
        teamFit: summary.teamFit ?? null,
        acceptanceScore: summary.acceptanceScore ?? null,
        acceptChance: summary.acceptChance ?? null,
        counterChance: summary.counterChance ?? null,
        rejectChance: summary.rejectChance ?? null,
        demandBreakdown: summary.demandBreakdown ?? [],
        scoreBreakdown: summary.negotiationScoreBreakdown ?? [],
        reasons: summary.negotiationReasons ?? [],
        warnings: [...(summary.negotiationWarnings ?? []), ...extraWarnings],
        blockingReasons: summary.negotiationBlockingReasons ?? [],
        status,
      },
    });

    const currentDrafts = gameState.seasonState.contractNegotiationDrafts ?? [];
    const nextDrafts = [
      draft,
      ...currentDrafts.filter((entry) => entry.draftId !== draft.draftId),
    ];
    const nextGameState = {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        contractNegotiationDrafts: nextDrafts,
      },
    };
    setGameState(nextGameState);
    void persistLocalGameStateImmediately(nextGameState).catch((error) => {
      console.warn("Contract negotiation draft persist failed.", error);
    });
  }

  async function negotiateTransfermarktBuy() {
    if (!marketBuyPreview?.player?.id || !marketBuyPreview.team?.id || marketBuyBusy) {
      return;
    }

    const acceptChance = marketBuyPreview.acceptChance ?? 0;
    const counterChance = marketBuyPreview.counterChance ?? 0;
    const rejectChance = marketBuyPreview.rejectChance ?? 0;
    const expectedSalary = marketBuyPreview.expectedSalary ?? marketBuyPreview.salary ?? null;
    const offeredSalary = marketOfferedSalaryDraft ?? marketBuyPreview.offeredSalary ?? expectedSalary;

    if (rejectChance >= acceptChance && rejectChance >= counterChance) {
      persistContractNegotiationOutcome(marketBuyPreview, "rejected_bad_experience", ["negotiation_rejected_bad_experience"]);
      setMarketNegotiationOutcome({
        status: "rejected",
        tone: "error",
        title: "Angebot abgelehnt",
        message: `${marketBuyPreview.player.name} bricht die Verhandlung mit ${marketBuyPreview.team.shortCode} ab. Dieses Team-Spieler-Paar bekommt für künftige Angebote einen Vertrauensmalus.`,
      });
      window.requestAnimationFrame(() => {
      });
      return;
    }

    if (counterChance > acceptChance) {
      const counterSalary =
        expectedSalary != null
          ? Number(Math.max(expectedSalary * 1.04, (offeredSalary ?? expectedSalary) * 1.08).toFixed(2))
          : offeredSalary ?? null;
      persistContractNegotiationOutcome(marketBuyPreview, "countered");
      setMarketOfferedSalaryDraft(counterSalary);
      if (marketBuySubject && counterSalary != null) {
        await requestTransfermarktBuyPreview(marketBuySubject, marketBuyPreview.team.id, {
          contractLength: marketContractLengthDraft,
          contractShape: marketContractShapeDraft,
          offeredSalary: counterSalary,
        });
      }
      setMarketNegotiationOutcome({
        status: "countered",
        tone: "warning",
        title: "Gegenseite verhandelt nach",
        message: `${marketBuyPreview.player.name} will weiterreden, erwartet aber eher ${counterSalary != null ? formatDisplayMoney(counterSalary) : "—"} pro Season. Das Angebot wurde angepasst und kann erneut verhandelt werden.`,
        counterSalary,
      });
      window.requestAnimationFrame(() => {
      });
      return;
    }

    persistContractNegotiationOutcome(marketBuyPreview, "accepted_pending_confirm");
    setMarketNegotiationOutcome({
      status: "accepted",
      tone: "success",
      title: "Angebot angenommen",
      message: `${marketBuyPreview.player.name} akzeptiert: Ablöse ${formatTransfermarktCurrency(marketBuyPreview.purchasePrice)}, Vertrag ${laufzeitAuswahlText(gameState, marketBuyPreview.contractLength)}, Gehalt gesamt ${marketBuyPreview.totalSalary != null ? formatDisplayMoney(marketBuyPreview.totalSalary) : "—"}, Cash danach ${formatTransfermarktCurrency(marketBuyPreview.cashAfter)}.`,
    });
    window.requestAnimationFrame(() => {
    });
  }

  function resolveMarketBuyTeamId(teamIdOverride?: string | null) {
    return teamIdOverride ?? marketTeamId ?? selectedTeamId ?? activeManagerTeamId ?? "";
  }

  async function openMarketBuyModal(item: TransfermarktBuyPreviewSubject, teamIdOverride?: string) {
    const effectiveTeamId = resolveMarketBuyTeamId(teamIdOverride);
    if (!canManageTeamId(effectiveTeamId)) {
      setMarketBuyError(`${getTeamLockedName(effectiveTeamId)} gehört nicht zu deinen steuerbaren Teams. Kaufen ist gesperrt.`);
      showTeamManagementLockedNotice(getTeamLockedName(effectiveTeamId));
      return;
    }

    if (effectiveTeamId) {
      setMarketTeamId(effectiveTeamId);
      if (effectiveTeamId !== selectedTeamId) {
        setSelectedTeamId(effectiveTeamId);
        syncFoundationTeamIdInUrl(effectiveTeamId);
      }
    }

    if (activeView !== "marketV2") {
      setFoundationView("marketV2", setActiveView);
    }

    setMarketFocusPlayerId(item.playerId);
    openMarketOfferPanel(item.playerId);
  }

  function resetMarketBuyDemandFrame() {
    if (!marketBuySubject) {
      return;
    }
    setMarketContractLengthDraft(null);
    setMarketContractShapeDraft(null);
    setMarketOfferedSalaryDraft(null);
    setMarketNegotiationOutcome(null);
    void requestTransfermarktBuyPreview(marketBuySubject, resolveMarketBuyTeamId(marketBuyPreview?.team?.id), {
      contractLength: null,
      contractShape: null,
      offeredSalary: null,
    });
  }

  async function requestTransfermarktSellPreview(subject: TransfermarktSellPreviewSubject, teamIdOverride?: string) {
    const requestVersion = ++marketSellPreviewRequestVersion.current;
    const effectiveTeamId = teamIdOverride ?? selectedTeam?.teamId ?? "";

    if (readMeta.source === "prisma") {
      if (requestVersion !== marketSellPreviewRequestVersion.current) {
        return;
      }
      setMarketSellError("Prisma-Referenz ist read-only. Für Verkäufe bitte lokalen Testspielstand nutzen.");
      setMarketSellPreview(null);
      return;
    }

    if (!canManageTeamId(effectiveTeamId)) {
      if (requestVersion !== marketSellPreviewRequestVersion.current) {
        return;
      }
      setMarketSellError(`${getTeamLockedName(effectiveTeamId)} gehört nicht zu deinen steuerbaren Teams. Verkaufen ist gesperrt.`);
      setMarketSellPreview(null);
      return;
    }

    if (!effectiveTeamId) {
      if (requestVersion !== marketSellPreviewRequestVersion.current) {
        return;
      }
      setMarketSellError("Bitte zuerst ein Team im Kaderbereich wählen.");
      setMarketSellPreview(null);
      return;
    }

    setMarketSellBusy(true);
    setMarketSellError(null);
    setMarketSellSuccess(null);
    setMarketSellPreview(null);

    try {
      const response = await fetch("/api/transfermarkt/sell", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          teamId: effectiveTeamId,
          activePlayerId: subject.activePlayerId,
          dryRun: true,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as TransfermarktSellApiResponse;
      if (requestVersion !== marketSellPreviewRequestVersion.current) {
        return;
      }
      if (payload.summary) {
        setMarketSellPreview(payload.summary);
      } else {
        setMarketSellPreview(null);
      }
      if (payload.error) {
        setMarketSellError(payload.error);
        return;
      }
      if (!payload.summary) {
        setMarketSellError("Verkaufsvorschau konnte nicht geladen werden.");
      }
    } catch {
      if (requestVersion === marketSellPreviewRequestVersion.current) {
        setMarketSellError("Verkaufsvorschau konnte nicht geladen werden.");
        setMarketSellPreview(null);
      }
    } finally {
      if (requestVersion === marketSellPreviewRequestVersion.current) {
        setMarketSellBusy(false);
      }
    }
  }

  async function openMarketSellModal(subject: TransfermarktSellPreviewSubject, teamIdOverride?: string) {
    const effectiveTeamId = teamIdOverride ?? selectedTeam?.teamId ?? "";
    if (!canManageTeamId(effectiveTeamId)) {
      setMarketSellError(`${getTeamLockedName(effectiveTeamId)} gehört nicht zu deinen steuerbaren Teams. Verkaufen ist gesperrt.`);
      showTeamManagementLockedNotice(getTeamLockedName(effectiveTeamId));
      return;
    }
    setMarketSellError(null);
    setMarketSellSuccess(null);
    setMarketSellPreview(null);
    setMarketSellSubject(subject);
    setFoundationPanel("sell");
    /**
     * GEMELDET, in zwei Runden. Zuerst: „wenn ich einen spieler verkaufen will, springt der screen
     * nicht zum verkaufsmodal, das irritiert." Und dann, weil die Haelfte offen blieb: „wenn man
     * sich die wertung anschaut und dort auf verkaufen klickt oder so oder im verträge reiter auf
     * verkaufen, dann sollte der screen auch zum verkaufsmodal springen was unten aufgeht."
     *
     * Hier stand ein Sprung nach GANZ OBEN. Der stimmt nur fuer den Weg aus dem Transfermarkt, wo
     * die Verkaufsflaeche die Seite ersetzt. Aus der Teamansicht heraus bleibt die Teamansicht
     * stehen und die Verkaufsflaeche haengt sich DARUNTER — der Sprung nach oben fuehrte also vom
     * Dialog weg statt hin.
     *
     * Gesprungen wird deshalb zur Flaeche selbst. Das ist in beiden Faellen richtig: ersetzt sie
     * die Seite, steht sie ohnehin oben.
     */
    marketSellRuecksprungRef.current = typeof window === "undefined" ? null : window.scrollY;
    springeZuElement(VERKAUFSFLAECHE_ANKER);
    syncFoundationViewInUrl(activeView, null, subject.playerId, {
      panel: "sell",
      push: true,
      team: effectiveTeamId,
    });
    await requestTransfermarktSellPreview(subject, teamIdOverride);
  }

  /**
   * DER BLICK STATT DES SCHRITTS — Verkaufsvorschau in einen Drawer laden, ohne zu navigieren.
   *
   * GEMELDET: „ich finde auch das verkaufsfenster sollte ggf als drawer oder so rein kommen schon
   * wenn man den spieler in der zeile anklickt, damit man auch bei spielern die man nicht
   * verkaufen will direkt sehen kann was das board dazu sagt!"
   *
   * Es ist DIESELBE Vorschau, die auch die Verkaufsseite liest (`/api/transfermarkt/sell` mit
   * `dryRun`) — der Drawer rechnet nichts nach. Die Board-Bilanz haengt am AI-Sell-Preview-Service,
   * der ueber Prisma/Persistenz geht und deshalb nicht im Browser laufen kann; ein zweiter,
   * clientseitiger Rechenweg waere ohnehin die naechste Stelle mit zwei Antworten auf eine Frage.
   *
   * Ohne Verkaufsrecht am Team bleibt der Drawer zu: eine Board-Bilanz zu einem Team, das man
   * nicht steuert, waere ein Blick in fremde Buecher.
   */
  async function openMarketSellPeek(subject: TransfermarktSellPreviewSubject, teamIdOverride?: string) {
    const effectiveTeamId = teamIdOverride ?? selectedTeam?.teamId ?? "";
    if (!effectiveTeamId || !canManageTeamId(effectiveTeamId)) {
      return;
    }
    const requestVersion = ++marketSellPeekRequestVersion.current;
    setMarketSellPeekSubject(subject);
    setMarketSellPeekPreview(null);
    setMarketSellPeekError(null);
    setMarketSellPeekBusy(true);
    try {
      const response = await fetch("/api/transfermarkt/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          teamId: effectiveTeamId,
          activePlayerId: subject.activePlayerId,
          dryRun: true,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as TransfermarktSellApiResponse;
      if (requestVersion !== marketSellPeekRequestVersion.current) {
        return;
      }
      setMarketSellPeekPreview(payload.summary ?? null);
      if (!payload.summary) {
        // F9: auch die Vorschau laeuft ueber `/api/transfermarkt/sell` und damit durch den
        // Write-Guard — im Raum kamen hier dieselben rohen Codes an wie beim echten Verkauf.
        setMarketSellPeekError(formatMarketPreviewError(payload.error) ?? "Verkaufsvorschau konnte nicht geladen werden.");
      }
    } catch {
      if (requestVersion === marketSellPeekRequestVersion.current) {
        setMarketSellPeekError("Verkaufsvorschau konnte nicht geladen werden.");
        setMarketSellPeekPreview(null);
      }
    } finally {
      if (requestVersion === marketSellPeekRequestVersion.current) {
        setMarketSellPeekBusy(false);
      }
    }
  }

  function closeMarketSellPeek() {
    marketSellPeekRequestVersion.current += 1;
    setMarketSellPeekSubject(null);
    setMarketSellPeekPreview(null);
    setMarketSellPeekError(null);
    setMarketSellPeekBusy(false);
  }

  /** Aus dem Drawer in den echten Verkauf — der Drawer schliesst, die Seite uebernimmt. */
  async function openMarketSellFromPeek(subject: TransfermarktSellPreviewSubject, teamIdOverride?: string) {
    const effectiveTeamId = teamIdOverride ?? marketSellPeekPreview?.team?.id ?? selectedTeam?.teamId;
    closeMarketSellPeek();
    const geoeffnet = openMarketSellModal(subject, effectiveTeamId);
    /**
     * NOCH EINMAL SPRINGEN — eine Frame spaeter.
     *
     * Im Browser gemessen: nach diesem Uebergang stand die Seite wieder bei 966px, obwohl
     * `openMarketSellModal` selbst schon springt. Grund ist die Fokusfalle des Drawers: sie gibt
     * den Fokus beim Schliessen an das zuvor fokussierte Element zurueck — die geklickte
     * Kaderzeile — und der Browser scrollt die dabei ins Bild. Das passiert erst, wenn React das
     * Schliessen committet hat, also NACH dem Sprung oben.
     *
     * Der Sprung muss der letzte sein, sonst landet man wieder genau dort, wo der gemeldete Fehler
     * („springt nicht zum verkaufsmodal") herkam. Ziel ist jetzt die Verkaufsflaeche und nicht mehr
     * der Seitenanfang — aus der Teamansicht heraus haengt sie unter der Liste, und „oben" waere
     * dort die falsche Richtung.
     */
    springeZuElement(VERKAUFSFLAECHE_ANKER);
    await geoeffnet;
  }

  function closeMarketSellModal() {
    marketSellPreviewRequestVersion.current += 1;
    closeFoundationDrilldownPanel();
    // Abbrechen fuehrt an dieselbe Stelle zurueck wie ein Verkauf. Wer sich einen Spieler nur
    // angesehen hat, soll nicht woanders herauskommen als der, der ihn abgegeben hat.
    const ruecksprung = marketSellRuecksprungRef.current;
    marketSellRuecksprungRef.current = null;
    if (ruecksprung != null) springeZuPosition(ruecksprung);
  }

  /** Fehlerzustand im Verkaufs-Modal: Vorschau für das aktuelle Subjekt neu laden. */
  function retryMarketSellPreview() {
    if (!marketSellSubject) {
      return;
    }
    void requestTransfermarktSellPreview(marketSellSubject, marketSellPreview?.team?.id);
  }

  async function confirmTransfermarktSell(aufloesen?: boolean) {
    if (readMeta.source === "prisma") {
      setMarketSellError("Prisma-Referenz ist read-only. Für Verkäufe bitte lokalen Testspielstand nutzen.");
      return;
    }

    if (!marketSellPreview?.activePlayer?.id || !marketSellPreview.team?.id) {
      return;
    }
    if (!canManageTeamId(marketSellPreview.team.id)) {
      setMarketSellError(`${getTeamLockedName(marketSellPreview.team.id)} gehört nicht zu deinen steuerbaren Teams. Verkaufen ist gesperrt.`);
      showTeamManagementLockedNotice(getTeamLockedName(marketSellPreview.team.id));
      return;
    }

    // Doppelklick-Schutz (Auftrag 0c): der State `marketSellBusy` kommt erst im naechsten Render an, ein zweiter Klick im
    // selben Frame liefe sonst doppelt los. Der Schluessel bleibt je Spieler gleich, bis der Verkauf durch ist — auch ein
    // Retry nach Netzwerkfehler bucht den Erloes nicht zweimal (`executeLocalTransfermarktSell`).
    if (marketSellInFlightRef.current) {
      return;
    }
    marketSellInFlightRef.current = true;
    const verkaufsSchluessel = (marketSellIdempotencyRef.current?.activePlayerId === marketSellPreview.activePlayer.id
      ? marketSellIdempotencyRef.current
      : (marketSellIdempotencyRef.current = {
          activePlayerId: marketSellPreview.activePlayer.id,
          key: `verkauf-${marketSellPreview.activePlayer.id}-${Date.now().toString(36)}`,
        })).key;

    setMarketSellBusy(true);
    setMarketSellError(null);
    setMarketSellSuccess(null);

    try {
      const response = await fetch("/api/transfermarkt/sell", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          teamId: marketSellPreview.team.id,
          activePlayerId: marketSellPreview.activePlayer.id,
          idempotencyKey: verkaufsSchluessel,
          dryRun: false,
          ...(aufloesen ? { aufloesen: true } : {}),
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as TransfermarktSellApiResponse;
      if (await handleStaleRoomSaveWrite(payload)) {
        return;
      }
      if (payload.summary) {
        setMarketSellPreview(payload.summary);
      }
      if (!response.ok || payload.error || !payload.summary || !payload.summary.canSell) {
        setMarketSellError(
          // F9: derselbe Ton wie im Kaufmodal — `formatMarketPreviewError` faellt fuer alles,
          // was es nicht ausdruecklich kaufbezogen formuliert, auf die neutrale Tabelle durch.
          formatMarketPreviewError(payload.error) ??
            payload.summary?.blockingReasons?.[0] ??
            "Verkauf konnte nicht bestätigt werden.",
        );
        return;
      }

      const sellFeedback = `${payload.summary.player?.name ?? "Spieler"} ${payload.summary.aufloesung ? "Vertrag aufgelöst" : "verkauft"}: Cash ${formatTransfermarktCurrency(
        payload.summary.cashBefore,
      )} → ${formatTransfermarktCurrency(payload.summary.cashAfter)} · Gehalt ${formatTransfermarktCurrency(
        payload.summary.teamSalaryBefore,
      )} → ${formatTransfermarktCurrency(payload.summary.teamSalaryAfter)} · Kader ${payload.summary.rosterBefore ?? "—"} → ${
        payload.summary.rosterAfter ?? "—"
      }.`;
      setMarketSellSuccess(sellFeedback);
      setFoundationActionFeedback({
        tone: "success",
        title: payload.summary.aufloesung ? "Vertrag aufgelöst" : "Verkauf abgeschlossen",
        detail: sellFeedback,
      });
      setMarketSellSubject(null);
    setMarketSellRiskAcknowledged(false);
      setFoundationPanel(null);
      // „und wenn der spieler verkauft wurde soll es wieder hoch springen zu den verträgen" —
      // zurueck an die Stelle, an der der Knopf gedrueckt wurde. Bewusst die Position und kein
      // fester Anker: geklickt wird auch aus der Wertung und aus dem Auslauf-Center, und fuer die
      // waere der Vertraege-Anker der falsche Ort.
      const ruecksprung = marketSellRuecksprungRef.current;
      marketSellRuecksprungRef.current = null;
      if (ruecksprung != null) springeZuPosition(ruecksprung);

      // Wie beim Kauf: Der neue Kontostand steht bereits in der Antwort und wird oben schon im
      // Erfolgstext angezeigt. Ihn sofort zu übernehmen macht die Zahl richtig, bevor der Nachlauf
      // überhaupt anläuft — siehe `applyTeamCashPatch`.
      // Der Spieler verschwindet ausserdem sofort aus dem Kader, den die Teams-Ansicht und der Drawer lesen — nicht erst,
      // wenn der ganze Spielstand neu geladen ist (Auftrag 0c, „Verkäufe sind recht langsam“).
      const verkaufterEintragId = payload.summary.activePlayer?.id ?? null;
      marketSellIdempotencyRef.current = null;
      setGameState((current) => {
        const teams = applyTeamCashPatch(current.teams, {
          teamId: payload.summary?.team?.id ?? marketTeamId,
          cash: payload.summary?.cashAfter,
        });
        const rosters = verkaufterEintragId ? current.rosters.filter((entry) => entry.id !== verkaufterEintragId) : current.rosters;
        return teams === current.teams && rosters === current.rosters ? current : { ...current, teams, rosters };
      });

      // Der Knopf wird jetzt frei; der Nachlauf (Spielstand, Markt, Historie) laeuft im Hintergrund und ersetzt die
      // lokale Vorab-Anzeige durch den Serverstand.
      marketSellInFlightRef.current = false;
      setMarketSellBusy(false);
      void Promise.all([loadSave(activeSaveId), reloadMarketFeed(marketTeamId)])
        .then(() => setMarketReloadToken((current) => current + 1))
        .catch(() => {});
      void Promise.all([
        reloadHistoryFeed(),
        reloadTransferRecapFeed(),
        reloadSeasonStandingsOverview(),
        reloadSeasonManagementOverview(),
      ]).catch(() => {});
    } catch {
      setMarketSellError("Verkauf konnte nicht bestätigt werden.");
    } finally {
      marketSellInFlightRef.current = false;
      setMarketSellBusy(false);
    }
  }

  const reloadAfterMarketRosterApply = useCallback(async () => {
    await Promise.all([
      loadSave(activeSaveId),
      reloadMarketFeed(),
      reloadHistoryFeed(),
      reloadTransferRecapFeed(),
      reloadAiTransferPreview(),
      reloadAiSellPreview(),
      reloadAiMarketPlanPreview(),
      reloadSeasonStandingsOverview(),
      reloadSeasonManagementOverview(),
    ]);
    setMarketReloadToken((current) => current + 1);
  }, [
    activeSaveId,
    loadSave,
    reloadAiMarketPlanPreview,
    reloadAiSellPreview,
    reloadAiTransferPreview,
    reloadHistoryFeed,
    reloadMarketFeed,
    reloadSeasonManagementOverview,
    reloadSeasonStandingsOverview,
    reloadTransferRecapFeed,
  ]);
  /**
   * HIER STAND „Kader auffüllen" — der KI-Pick-Lauf fuer GENAU DIESES Team.
   *
   * ENTSCHEIDUNG VON CHRIS (19.08.): "keiner von uns soll seinen kader per KI füllen! weg damit."
   * Der Knopf erschien nur auf einem selbst gefuehrten Team im Saisonende-Fenster — also genau im
   * Fall, den es nicht mehr geben soll. Handler, Zustand und Meldungsbanner sind mit raus; stehen
   * zu lassen hiesse, beim naechsten Umbau wieder einen Aufrufer dafuer zu suchen.
   *
   * Die Sperre haengt nicht an dieser Abwesenheit: `/api/ai/picks-run` weist menschlich gefuehrte
   * Teams selbst ab (`ai_picks_not_allowed_for_human_team`).
   */

  const matchdayArenaApplyHandlers = useMemo(
    () =>
      createCockpitMatchdayApplyHandlers({
        readMetaSource: readMeta.source,
        showReadOnlyNotice,
        setCockpitBusyKey,
        withRoomBody,
        activeSaveId,
        seasonId: gameState.season.id,
        matchdayId: gameState.matchdayState.matchdayId,
        firstMatchdayId: gameState.season.matchdayIds[0] ?? gameState.matchdayState.matchdayId,
        matchdayMvpForceReplaceExisting,
        matchdayAutoRunIncludeWarningLineups,
        matchdayAutoRunOverwriteExistingLineups,
        matchdayAutoRunStopOnTie,
        setResultApplyFeed,
        setStandingsApplyFeed,
        setCashApplyFeed,
        setMatchdayAdvanceFeed,
        setMatchdayAutoRunFeed,
        setMatchdayMvpScoringFeed,
        reloadResolvePreview,
        reloadStandingsPreviewFeed,
        reloadPrizePreviewFeed,
        reloadLiveSeasonState,
        loadSave,
        reloadSeasonStandingsOverview,
        reloadSeasonManagementOverview,
        reloadHistoryFeed,
        reloadTransferRecapFeed,
        bumpMarketReloadToken: () => setMarketReloadToken((current) => current + 1),
        setFoundationActionFeedback,
      }),
    [
      activeSaveId,
      gameState.matchdayState.matchdayId,
      gameState.season.id,
      gameState.season.matchdayIds,
      loadSave,
      matchdayAutoRunIncludeWarningLineups,
      matchdayAutoRunOverwriteExistingLineups,
      matchdayAutoRunStopOnTie,
      matchdayMvpForceReplaceExisting,
      readMeta.source,
      reloadHistoryFeed,
      reloadLiveSeasonState,
      reloadPrizePreviewFeed,
      reloadResolvePreview,
      reloadSeasonManagementOverview,
      reloadSeasonStandingsOverview,
      reloadStandingsPreviewFeed,
      reloadTransferRecapFeed,
      setCashApplyFeed,
      setCockpitBusyKey,
      setFoundationActionFeedback,
      setMarketReloadToken,
      setMatchdayAdvanceFeed,
      setMatchdayAutoRunFeed,
      setMatchdayMvpScoringFeed,
      setResultApplyFeed,
      setStandingsApplyFeed,
    ],
  );

  const {
    runCockpitMatchdayAdvance,
    runCockpitMatchdayAutoRun,
  } = matchdayArenaApplyHandlers;

  /**
   * DIESELBEN SAISONENDE-AKTIONEN, ABER AUSSERHALB DES COCKPITS.
   *
   * Preisgeld buchen, Entwicklung anwenden, naechste Saison starten — das gab es bisher
   * nur im Cockpit, einem Werkzeugkasten mit Vokabeln wie "Preview laden" und
   * "Blocker pruefen". Der Flow schickte den Spieler am Saisonende genau dorthin.
   *
   * Die Handler sind Factory-Funktionen, keine Hooks: sie lassen sich ueberall erzeugen,
   * wo die Deps liegen. Der Praezedenzfall steht direkt darueber — die Arena benutzt
   * `createCockpitMatchdayApplyHandlers` seit jeher auf demselben Weg. `runCockpitCashApply`
   * kommt sogar geschenkt, es steckt bereits in `matchdayArenaApplyHandlers`.
   */
  const { runCockpitCashApply } = matchdayArenaApplyHandlers;

  const seasonEndPreseasonHandlers = useMemo(
    () =>
      createCockpitPreseasonHandlers({
        readMetaSource: readMeta.source,
        setCockpitBusyKey,
        preSeasonWorkflowFeed,
        showReadOnlyNotice,
        withRoomBody,
        activeSaveId,
        setPreSeasonWorkflowBusy,
        setPreSeasonWorkflowError,
        setPreSeasonWorkflowFeed,
        loadSave,
        reloadSeasonStandingsOverview,
        reloadSeasonManagementOverview,
        reloadHistoryFeed,
        reloadTransferRecapFeed,
        bumpMarketReloadToken: () => setMarketReloadToken((current) => current + 1),
        setActiveView,
        syncFoundationViewInUrl,
      }),
    [
      activeSaveId,
      loadSave,
      preSeasonWorkflowFeed,
      readMeta.source,
      reloadHistoryFeed,
      reloadSeasonManagementOverview,
      reloadSeasonStandingsOverview,
      reloadTransferRecapFeed,
      setActiveView,
      setCockpitBusyKey,
      setMarketReloadToken,
      setPreSeasonWorkflowBusy,
      setPreSeasonWorkflowError,
      setPreSeasonWorkflowFeed,
      showReadOnlyNotice,
      syncFoundationViewInUrl,
      withRoomBody,
    ],
  );

  const seasonEndTransitionHandlers = useMemo(
    () =>
      createCockpitSeasonTransitionHandlers({
        readMetaSource: readMeta.source,
        setCockpitBusyKey,
        seasonId: gameState.season.id,
        wholeSeasonMaxMatchdays,
        wholeSeasonIncludeWarningLineups,
        wholeSeasonOverwriteExistingLineups,
        wholeSeasonStopOnTie,
        showReadOnlyNotice,
        withRoomBody,
        activeSaveId,
        setSeasonTransitionBusy,
        setSeasonTransitionError,
        setSeasonTransitionFeed,
        setSeasonCompletionFeed,
        setCashApplyFeed,
        setSeasonSnapshotFeed,
        setWholeSeasonDryRunFeed,
        setFoundationActionFeedback,
        loadSave,
        reloadResolvePreview,
        reloadStandingsPreviewFeed,
        reloadPrizePreviewFeed,
        reloadSeasonStandingsOverview,
        reloadSeasonManagementOverview,
        reloadHistoryFeed,
        reloadTransferRecapFeed,
        setActiveView,
        syncFoundationViewInUrl,
      }),
    [
      activeSaveId,
      gameState.season.id,
      loadSave,
      readMeta.source,
      reloadHistoryFeed,
      reloadPrizePreviewFeed,
      reloadResolvePreview,
      reloadSeasonManagementOverview,
      reloadSeasonStandingsOverview,
      reloadStandingsPreviewFeed,
      reloadTransferRecapFeed,
      setActiveView,
      setCashApplyFeed,
      setCockpitBusyKey,
      setFoundationActionFeedback,
      setSeasonCompletionFeed,
      setSeasonSnapshotFeed,
      setSeasonTransitionBusy,
      setSeasonTransitionError,
      setSeasonTransitionFeed,
      setWholeSeasonDryRunFeed,
      showReadOnlyNotice,
      syncFoundationViewInUrl,
      wholeSeasonIncludeWarningLineups,
      wholeSeasonMaxMatchdays,
      wholeSeasonOverwriteExistingLineups,
      wholeSeasonStopOnTie,
    ],
  );

  const { runPreSeasonWorkflowPreview, runPreSeasonNextSeasonSetup } = seasonEndPreseasonHandlers;
  // `runSeasonTransition` zusaetzlich: der Saisonabschluss-Bildschirm braucht den Weg zum
  // offenen Transferfenster, sonst schickt seine Checkliste in einen gesperrten Kader.
  const { runSeasonCompletion, runSeasonTransition } = seasonEndTransitionHandlers;

  // `/api/ai/preseason-background` gibt seit Kurzem `saveVersion` zurueck (siehe die Route), aber
  // der `reloadAfterMarketRosterApply()`-Reload unten BLEIBT bewusst stehen: der Lauf ruehrt an
  // Manager-Aktionen, Draft/Markt fuer ALLE KI-Teams, Kredite und Season-Snapshots — praktisch der
  // "halbe Spielstand" aendert sich, nicht ein einzelnes bekanntes Feld wie bei Training/Team-
  // Identity. Ein per-Feld-Patch waere hier so umfangreich wie der Reload selbst, nur fehleranfaelliger.
  async function runAiPreseasonBackground() {
    if (readMeta.source === "prisma") {
      return null;
    }

    setAiPreseasonBusy(true);
    setAiPreseasonFeed(null);
    try {
      const response = await fetch(`/api/ai/preseason-background?${buildCockpitScopeParams().toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomContextBody({}, roomContext)),
      });
      const payload = (await response.json()) as FoundationAiPreseasonAutomationResponse;
      setAiPreseasonFeed(payload);
      const preseasonRunFinished =
        !payload.skipped && payload.run != null && payload.run.status !== "running";
      if (preseasonRunFinished) {
        if (payload.run) {
          aiPreseasonCompanionReloadRunIdRef.current = payload.run.runId;
        }
        await reloadAfterMarketRosterApply();
      }
      return payload;
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI Preseason konnte nicht gestartet werden.";
      const payload: FoundationAiPreseasonAutomationResponse = {
        ok: false,
        skipped: false,
        error: message,
        run: {
          runId: `client-error-${Date.now()}`,
          seasonId: gameState.season.id,
          status: "failed",
          mode: "none",
          startedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          aiTeamsTotal: aiTeams.length,
          aiTeamsCompleted: 0,
          managerActionsApplied: 0,
          transferBuysApplied: 0,
          transferSellsApplied: 0,
          warnings: [],
          blockingReasons: [message],
        },
      };
      setAiPreseasonFeed(payload);
      return payload;
    } finally {
      setAiPreseasonBusy(false);
    }
  }

  async function runAiPickAuditReset(execute: boolean) {
    if (readMeta.source === "prisma") {
      showReadOnlyNotice();
      return null;
    }

    setAiPickAuditBusy(true);
    try {
      const response = await fetch(
        `/api/ai/picks-audit-reset?${new URLSearchParams({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          source: readMeta.source,
        }).toString()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dryRun: !execute,
            confirmToken: execute ? "RESET_AI_SETUP_TRANSFERS_ONLY" : undefined,
            force: execute ? (aiPickAuditFeed?.summary.blockedResetTransfers ?? 0) > 0 : undefined,
          }),
        },
      );
      const payload = (await response.json()) as FoundationAiPickAuditResetResponse;
      setAiPickAuditFeed(payload);

      if (execute && response.ok && payload.executed) {
        await Promise.all([
          loadSave(activeSaveId),
          reloadMarketFeed(),
          reloadHistoryFeed(),
          reloadTransferRecapFeed(),
          reloadAiTransferPreview(),
          reloadAiSellPreview(),
          reloadAiMarketPlanPreview(),
          reloadAiNeedsPicksCompare(),
          reloadSeasonStandingsOverview(),
          reloadSeasonManagementOverview(),
        ]);
        setMarketReloadToken((current) => current + 1);
      }
      return payload;
    } finally {
      setAiPickAuditBusy(false);
    }
  }

  async function runSeasonStartReset(execute: boolean) {
    if (readMeta.source === "prisma") {
      showReadOnlyNotice();
      return null;
    }

    setSeasonStartResetBusy(true);
    try {
      const response = await fetch(
        `/api/singleplayer-state/season-start-reset?${new URLSearchParams({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          source: readMeta.source,
        }).toString()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dryRun: !execute,
            confirmToken: execute ? SEASON_START_RESET_CONFIRM_TOKEN : undefined,
          }),
        },
      );
      const payload = (await response.json()) as FoundationSeasonStartResetResponse;
      setSeasonStartResetFeed(payload);

      if (execute && response.ok && payload.executed) {
        setFreshSeasonStartMessage("Aktueller Save wurde auf Season-Start-Basis zurückgesetzt.");
        await Promise.all([
          loadSave(activeSaveId),
          reloadMarketFeed(),
          reloadHistoryFeed(),
          reloadTransferRecapFeed(),
          reloadAiTransferPreview(),
          reloadAiSellPreview(),
          reloadAiMarketPlanPreview(),
          reloadAiNeedsPicksCompare(),
          reloadSeasonStandingsOverview(),
          reloadSeasonManagementOverview(),
          reloadResolvePreview(),
        ]);
        setMarketReloadToken((current) => current + 1);
      }

      return payload;
    } finally {
      setSeasonStartResetBusy(false);
    }
  }

  async function runFacilityUpgradePreview(facilityId: FacilityId, action: "upgrade" | "downgrade" = "upgrade") {
    if (readMeta.source === "prisma") {
      setFacilityUpgradeError("Prisma-Referenz ist read-only. Facility-Upgrades laufen nur im lokalen Save.");
      return;
    }
    if (!selectedTeamCanManage) {
      const message = `${selectedTeam?.name ?? "Dieses Team"} gehört nicht zu deinen steuerbaren Teams. Gebäude sind read-only.`;
      setFacilityUpgradeError(message);
      showTeamManagementLockedNotice();
      return;
    }

    setTrainingFacilityPreviewId(facilityId);
    setFacilityUpgradeBusy(true);
    setFacilityUpgradeError(null);
    setFacilityUpgradeSuccess(null);

    try {
      const response = await fetch("/api/facilities/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          source: readMeta.source,
          saveId: activeSaveId,
          teamId: selectedTeam.teamId,
          facilityId,
          variant: facilityId === "specialist_wing" ? (trainingFacilityRows.find((r) => r.id === facilityId)?.variant ?? specialistWingVariantDraft) : null,
          action,
          dryRun: true,
        })),
      });
      const payload = (await response.json()) as FacilityUpgradeApiResponse;
      setFacilityUpgradePreview(payload.summary ?? null);
      if (!response.ok || !payload.success || payload.error) {
        const reasons = payload.blockingReasons ?? payload.summary?.blockingReasons ?? [];
        setFacilityUpgradeError(
          payload.error
            ? formatCockpitReason(payload.error)
            : reasons.length > 0
              ? reasons.map(formatCockpitReason).join(" · ")
              : "Upgrade-Vorschau ist gerade blockiert.",
        );
      }
    } catch {
      setFacilityUpgradeError("Facility-Preview konnte nicht geladen werden.");
      setFacilityUpgradePreview(null);
    } finally {
      setFacilityUpgradeBusy(false);
    }
  }

  async function confirmFacilityUpgrade() {
    if (!facilityUpgradePreview?.facility?.facilityId || !facilityUpgradePreview.confirmToken) {
      setFacilityUpgradeError("facility_upgrade_preview_missing: Bitte Upgrade erneut prüfen.");
      return;
    }
    if (facilityUpgradePreview.saveContext.saveId !== activeSaveId || facilityUpgradePreview.team?.teamId !== selectedTeam.teamId) {
      setFacilityUpgradeError("facility_upgrade_preview_stale: Save oder Team hat sich geändert. Bitte Preview neu laden.");
      return;
    }
    if (!selectedTeamCanManage) {
      setFacilityUpgradeError(`${selectedTeam.name} gehört nicht zu deinen steuerbaren Teams. Gebäude sind read-only.`);
      showTeamManagementLockedNotice();
      return;
    }

    setFacilityUpgradeBusy(true);
    setFacilityUpgradeError(null);
    setFacilityUpgradeSuccess(null);

    try {
      const response = await fetch("/api/facilities/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          source: readMeta.source,
          saveId: activeSaveId,
          teamId: selectedTeam.teamId,
          facilityId: facilityUpgradePreview.facility.facilityId,
          variant: facilityUpgradePreview.facility.variant,
          action: facilityUpgradePreview.action ?? "upgrade",
          dryRun: false,
          confirmToken: facilityUpgradePreview.confirmToken,
        })),
      });
      const payload = (await response.json()) as FacilityUpgradeApiResponse;
      setFacilityUpgradePreview(payload.summary ?? null);
      if (!response.ok || !payload.success || !payload.summary) {
        const reasons = payload.blockingReasons ?? payload.summary?.blockingReasons ?? [];
        setFacilityUpgradeError(
          payload.error
            ? formatCockpitReason(payload.error)
            : reasons.length > 0
              ? reasons.map(formatCockpitReason).join(" · ")
              : "Facility-Upgrade blockiert.",
        );
        return;
      }
      const bauText = payload.summary.bauzeit
        ? `${payload.summary.facility?.label ?? "Gebäude"}: Ausbau auf Stufe ${payload.summary.nextLevel} gestartet, fertig nach ${payload.summary.bauzeit.fertigAnText} (${payload.summary.bauzeit.spieltage} ${payload.summary.bauzeit.spieltage === 1 ? "Spieltag" : "Spieltage"}). Bis dahin wirkt Stufe ${payload.summary.currentLevel} weiter · Kasse ${gebaeudeC(payload.summary.cashBefore)} → ${gebaeudeC(payload.summary.cashAfter)}.`
        : null;
      setFacilityUpgradeSuccess(
        bauText ?? `${payload.summary.facility?.label ?? "Gebäude"} aktualisiert: Stufe ${payload.summary.currentLevel} → ${
          payload.summary.nextLevel ?? payload.summary.currentLevel
        } · Kasse ${gebaeudeC(payload.summary.cashBefore)} → ${gebaeudeC(payload.summary.cashAfter)} · ${effektText(
          payload.summary.nextEffect ?? payload.summary.currentEffect,
        )}.`,
      );
      setFoundationActionFeedback({
        tone: "success",
        title: payload.summary.action === "downgrade" ? "Gebäude gedowngradet" : payload.summary.bauzeit ? "Ausbau gestartet" : "Gebäude aktualisiert",
        detail: bauText ?? `${payload.summary.facility?.label ?? "Gebäude"}: Stufe ${payload.summary.currentLevel} → ${
          payload.summary.nextLevel ?? payload.summary.currentLevel
        } · Kasse ${gebaeudeC(payload.summary.cashBefore)} → ${gebaeudeC(payload.summary.cashAfter)} · ${effektText(
          payload.summary.nextEffect ?? payload.summary.currentEffect,
        )}.`,
      });
      await Promise.all([loadSave(activeSaveId), reloadPrizePreviewFeed(), reloadStandingsPreviewFeed()]);
      setMarketReloadToken((current) => current + 1);
    } catch {
      setFacilityUpgradeError("Facility-Upgrade konnte nicht ausgeführt werden.");
    } finally {
      setFacilityUpgradeBusy(false);
    }
  }

  async function runFacilityMaintenancePreview(facilityId: FacilityId) {
    if (readMeta.source === "prisma") {
      setFacilityMaintenanceError("Prisma-Referenz ist read-only. Facility-Wartung läuft nur im lokalen Save.");
      return;
    }
    if (!selectedTeamCanManage) {
      setFacilityMaintenanceError(`${selectedTeam?.name ?? "Dieses Team"} gehört nicht zu deinen steuerbaren Teams. Wartung ist read-only.`);
      showTeamManagementLockedNotice();
      return;
    }

    setTrainingFacilityPreviewId(facilityId);
    setFacilityMaintenanceBusy(true);
    setFacilityMaintenanceError(null);
    setFacilityMaintenanceSuccess(null);

    try {
      const response = await fetch("/api/facilities/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          source: readMeta.source,
          saveId: activeSaveId,
          teamId: selectedTeam.teamId,
          facilityId,
          dryRun: true,
        })),
      });
      const payload = (await response.json()) as FacilityMaintenanceApiResponse;
      setFacilityMaintenancePreview(payload.summary ?? null);
      if (!response.ok || !payload.success || payload.error) {
        const reasons = payload.blockingReasons ?? payload.summary?.blockingReasons ?? [];
        setFacilityMaintenanceError(
          payload.error
            ? formatCockpitReason(payload.error)
            : reasons.length > 0
              ? reasons.map(formatCockpitReason).join(" · ")
              : "Wartungs-Vorschau ist gerade blockiert.",
        );
      }
    } catch {
      setFacilityMaintenanceError("Facility-Wartung konnte nicht geladen werden.");
      setFacilityMaintenancePreview(null);
    } finally {
      setFacilityMaintenanceBusy(false);
    }
  }

  async function confirmFacilityMaintenance() {
    if (!facilityMaintenancePreview?.facility?.facilityId || !facilityMaintenancePreview.confirmToken) {
      setFacilityMaintenanceError("facility_maintenance_preview_missing: Bitte Wartung erneut prüfen.");
      return;
    }
    if (
      facilityMaintenancePreview.saveContext.saveId !== activeSaveId ||
      facilityMaintenancePreview.team?.teamId !== selectedTeam.teamId
    ) {
      setFacilityMaintenanceError("facility_maintenance_preview_stale: Save oder Team hat sich geändert. Bitte Preview neu laden.");
      return;
    }
    if (!selectedTeamCanManage) {
      setFacilityMaintenanceError(`${selectedTeam.name} gehört nicht zu deinen steuerbaren Teams. Wartung ist read-only.`);
      showTeamManagementLockedNotice();
      return;
    }

    setFacilityMaintenanceBusy(true);
    setFacilityMaintenanceError(null);
    setFacilityMaintenanceSuccess(null);

    try {
      const response = await fetch("/api/facilities/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          source: readMeta.source,
          saveId: activeSaveId,
          teamId: selectedTeam.teamId,
          facilityId: facilityMaintenancePreview.facility.facilityId,
          dryRun: false,
          confirmToken: facilityMaintenancePreview.confirmToken,
        })),
      });
      const payload = (await response.json()) as FacilityMaintenanceApiResponse;
      setFacilityMaintenancePreview(payload.summary ?? null);
      if (!response.ok || !payload.success || !payload.summary) {
        const reasons = payload.blockingReasons ?? payload.summary?.blockingReasons ?? [];
        setFacilityMaintenanceError(
          payload.error
            ? formatCockpitReason(payload.error)
            : reasons.length > 0
              ? reasons.map(formatCockpitReason).join(" · ")
              : "Facility-Wartung blockiert.",
        );
        return;
      }
      setFacilityMaintenanceSuccess(
        `${payload.summary.facility?.label ?? "Facility"} gewartet. Zustand ${formatWholeNumber(payload.summary.conditionPct)}% → ${formatWholeNumber(
          payload.summary.nextConditionPct,
        )}%.`,
      );
      setFoundationActionFeedback({
        tone: "success",
        title: "Wartung abgeschlossen",
        detail: `${payload.summary.facility?.label ?? "Facility"}: Zustand ${formatWholeNumber(payload.summary.conditionPct)}% → ${formatWholeNumber(
          payload.summary.nextConditionPct,
        )}%.`,
      });
      await Promise.all([loadSave(activeSaveId), reloadPrizePreviewFeed(), reloadStandingsPreviewFeed()]);
      setMarketReloadToken((current) => current + 1);
    } catch {
      setFacilityMaintenanceError("Facility-Wartung konnte nicht ausgeführt werden.");
    } finally {
      setFacilityMaintenanceBusy(false);
    }
  }

  /**
   * Buchung einer in der Arena zu Ende gespielten Disziplin. Ersetzt den frueheren
   * „Spieltag abschliessen"-Knopf: Was die Buehne gezeigt hat, wandert direkt danach in
   * den Saisonstand — nach D1 als halber Spieltag, nach D2 vollstaendig samt Preisgeld
   * und Spieltagswechsel. Die KI-Aufstellungen stehen zu diesem Zeitpunkt bereits (die
   * Arena-Basis erzeugt sie beim Laden), der Lauf rechnet also genau das Gezeigte nach.
   */
  /**
   * @param shownPreview Die Resolve-Preview, die die Buehne gerade abgespielt hat. Sie geht mit an
   *   den Server und wird dort gebucht, statt ein zweites Mal aufgeloest zu werden — sonst weicht
   *   das, was im Saisonstand landet, von dem ab, was der Spieler gesehen hat.
   */
  /**
   * Die Buchung einer Disziplin wurde abgelehnt — mit Begruendung. Eigener Typ, damit die Buehne
   * „blockiert (mit Grund)" von einem echten Netz-/Serverfehler unterscheiden kann.
   */
  class DisciplineCommitBlockedError extends Error {
    constructor(public readonly detail: string) {
      super(detail);
      this.name = "DisciplineCommitBlockedError";
    }
  }

  // OPUS-REVIEW B4 (PR 3, K1): wie lange/oft die Buehne auf einen laufenden Arena-Vorlauf wartet,
  // bevor sie es doch als Fehler zeigt. DIESES Budget muss den SERVERSEITIGEN Worst Case decken,
  // nicht nur die geschaetzte Normalzeit (20-70s je Spieltag, Plan Abschnitt 8) -- sonst zeigt die
  // Buehne "Punkte nicht gebucht", WAEHREND der Server (B1: genau eine automatische Wiederholung,
  // B2: Gesamt-Timeout `OLY_ARENA_GESAMT_TIMEOUT_MS`, Standard 180s) noch legitim an einem zweiten
  // Versuch arbeitet -- ein Fehlalarm kurz vor dem eigentlichen Erfolg. Worst Case: 2 Versuche x
  // 180s x bis zu 2 arena-aufgeloeste Disziplinen (WEG B, seriell hinter demselben Chromium-
  // Semaphor) = 720s. 300 x 3s = 900s deckt das mit Reserve -- B1/B2 im Server selbst sorgen
  // dafuer, dass ein echt kaputter Vorlauf nicht endlos "in_progress" bleibt, diese Schranke hier
  // ist nur die Client-seitige Entsprechung, damit die Buehne nicht ebenfalls endlos pollt.
  const ARENA_VORLAUF_POLL_INTERVAL_MS = 3_000;
  const ARENA_VORLAUF_POLL_MAX_VERSUCHE = 300;

  /** Vorrechnen waehrend der Disziplin: exakt dieselben Lauf-Optionen wie `commitArenaDiscipline`. */
  function prepareArenaDiscipline(side: "d1" | "d2", shownPreview: LegacyMatchdayResolvePreview | null) {
    if (readMeta.readOnly) return;
    void matchdayArenaApplyHandlers?.prepareCockpitMatchdayAutoRun?.(side, shownPreview);
  }

  /**
   * @param optionen.quickSim Die Buehne bucht nach "⏩ Quick-Sim" (27.10.): nur beim ERSTEN Versuch
   *   (`pollVersuch === 0`) geht `arenaQuickSim` mit -- der Server rechnet den Arena-Vorlauf dann per
   *   Node statt Chromium und antwortet in Sekunden. Scheitert Node, laeuft der Chromium-Vorlauf, und
   *   die Wiederholungen unten pollen wie bisher OHNE das Flag (kein zweiter Node-Lauf je Poll).
   */
  async function commitArenaDiscipline(
    side: "d1" | "d2",
    shownPreview: LegacyMatchdayResolvePreview | null = null,
    optionen: { quickSim?: boolean } = {},
    pollVersuch = 0,
  ) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return null;
    }
    /**
     * GEMELDET VON CHRIS: „obwohl alles gescored und berechnet ist und oben sogar steht es ist im
     * Saisonstand drin, kann ich den Spieltag 2 nicht abschliessen!" — mit
     * „Standings Apply fehlt noch fuer diesen Spieltag."
     *
     * HIER LAG ES. Die drei Lauf-Optionen wurden ueber React-State gesetzt:
     *
     *     setMatchdayAutoRunStopOnTie(false);
     *     const result = await runCockpitMatchdayAutoRun(true, side, false, shownPreview);
     *
     * Das konnte nie wirken. `runCockpitMatchdayAutoRun` liest die Schalter aus dem Closure des
     * AKTUELLEN Renders; ein Setter direkt davor aendert daran nichts, er plant nur den naechsten
     * Render. Der Lauf sah also weiter `stopOnTie` auf seinem Default `true`.
     *
     * Folge: sobald zwei Teams denselben Score oder dieselben projizierten Punkte hatten — bei zwoelf
     * Teams keine Seltenheit —, meldete die Standings-Preview `tie_groups_require_confirmed_policy`,
     * der Lauf brach VOR `executeStandingsApply` ab, und der Spieltag hatte zwar Ergebnisse und
     * Punkte, aber keinen Standings-Apply-Eintrag. „Spieltag abschliessen" pruefte genau diesen
     * Eintrag und verweigerte — mit einer Begruendung, die den eigentlichen Grund (ein Gleichstand)
     * nicht nennt.
     *
     * Die Optionen gehen deshalb jetzt als Argument mit, nicht ueber den Umweg State.
     */
    const runCockpitMatchdayAutoRun = matchdayArenaApplyHandlers?.runCockpitMatchdayAutoRun;
    if (!runCockpitMatchdayAutoRun) {
      return null;
    }
    // Warum nicht gebucht wurde, steht am Lauf und in seinen Schritten.
    const blockerVon = (lauf: Awaited<ReturnType<typeof runCockpitMatchdayAutoRun>>) => [
      ...(lauf?.blockingReasons ?? []),
      ...(lauf?.steps ?? []).flatMap((step) => step.blockingReasons ?? []),
    ];
    // Rechnet der Server noch (Arena-Vorlauf oder KI-Klubs), wird gleich noch einmal gefragt — und erst dann neu geladen.
    const wartetNoch = (lauf: Awaited<ReturnType<typeof runCockpitMatchdayAutoRun>>) =>
      pollVersuch < ARENA_VORLAUF_POLL_MAX_VERSUCHE &&
      !(lauf?.summary?.standingsApplyAllowed ?? false) &&
      blockerVon(lauf).some((grund) => grund === "ki_mittelrunde_laeuft" || grund === "arena_vorlauf_laeuft" || grund === "arena_eingabe_divergenz");
    // `advanceAfterCashApply: false` — die Arena schaltet NICHT selbst weiter.
    // Vorher sprang die Ansicht direkt nach D2 auf den naechsten Spieltag, und die
    // gerade gespielte Spieltagstabelle war weg, bevor man sie lesen konnte. Der
    // Wechsel passiert jetzt ueber den "Spieltag abschliessen"-Knopf im
    // Spieltagsergebnis — also dann, wenn der Manager fertig geschaut hat.
    const result = await runCockpitMatchdayAutoRun(true, side, false, shownPreview, {
      includeWarningLineups: false,
      // Vorhandene Aufstellungen NIE ueberschreiben — sonst wuerde der Lauf andere
      // Aufstellungen erzeugen als die, gegen die die Arena gerade gespielt hat.
      overwriteExistingLineups: false,
      // Ein Gleichstand darf die Buchung nicht anhalten: die Tie-Policy ist deterministisch, und in
      // der Arena gibt es niemanden, der eine Policy bestaetigen koennte. `stopOnTie` bleibt der
      // Cockpit-Schalter fuer den manuellen Durchlauf.
      stopOnTie: false,
      ...(optionen.quickSim && pollVersuch === 0 ? { arenaQuickSim: true } : {}),
    }, wartetNoch);
    const booked = result?.summary?.standingsApplyAllowed ?? false;
    if (!booked) {
      // Der eigentliche Grund steht in den Schritten des Laufs. Ihn hier zu nennen erspart den
      // Umweg ueber das Cockpit — und vor allem den Zustand, in dem der Spieltag gewertet aussieht,
      // sich aber nicht abschliessen laesst.
      const blockers = blockerVon(result);
      // ARENA-VORLAUF LAEUFT NOCH (PR 3, K1 — Opus-Review B4): kein Fehler, sondern "bitte kurz
      // warten" — der Vorlauf rechnet im Hintergrund (Plan Abschnitt 2.4), es gibt JETZT nichts zu
      // buchen, aber gleich etwas. Statt eines Fehlerbanners samt `DisciplineCommitBlockedError`
      // wartet die Buehne kurz und versucht automatisch erneut, bis der Vorlauf fertig ist (oder
      // die Versuchsgrenze erreicht ist -- ein echt haengender Vorlauf ist serverseitig durch B1
      // (genau eine automatische Wiederholung) und B2 (Gesamt-Timeout) begrenzt, diese Schranke
      // hier ist nur die Client-Entsprechung, damit die Seite nicht ebenfalls endlos pollt).
      const kiHandeltNoch = blockers.includes("ki_mittelrunde_laeuft");
      if (wartetNoch(result)) {
        setFoundationActionFeedback({
          tone: "info",
          title: kiHandeltNoch ? "KI-Klubs handeln noch …" : "Arena-Duelle werden ausgetragen …",
          detail: kiHandeltNoch
            ? "Das Transferfenster zur Saisonmitte wird abgeschlossen, danach werden die Punkte automatisch gebucht."
            : "Die Punkte werden automatisch gebucht, sobald der Vorlauf fertig ist.",
        });
        await new Promise((resolve) => setTimeout(resolve, ARENA_VORLAUF_POLL_INTERVAL_MS));
        return commitArenaDiscipline(side, shownPreview, optionen, pollVersuch + 1);
      }
      // Nur EINE Meldung (24.12.): die Buehne sagt „noch nicht gebucht“ samt „Nochmal“, die Shell meldet nichts daneben.
      const detail = [...new Set(blockers.map((reason) => formatCockpitReason(reason)))].join(" · ");
      setFoundationActionFeedback(null);
      /**
       * WERFEN, NICHT ZURUECKGEBEN.
       *
       * Hier stand `return result`. Die Arena wertet aber nur aus, OB der Aufruf durchging:
       * `.then(() => "booked") / .catch(() => "failed")`. Ein normales Zurueckgeben landete
       * deshalb im `then` — die Buehne meldete „Gewertet — die Platzierungspunkte stehen im
       * Saisonstand", waehrend genau das nicht stimmte. Der Grund stand nur in einem
       * Feedback-Banner an anderer Stelle.
       *
       * Der Grund reist jetzt IM Fehler mit, damit die Buehne ihn anzeigen kann, statt „Die
       * Wertung ist fehlgeschlagen" ohne jede Angabe.
       */
      throw new DisciplineCommitBlockedError(detail);
    }
    // Gelungen heisst still (24.12.): die Buehne zeigt das Ergebnis, eine Meldung verdeckte nur Tabellenplaetze.
    setFoundationActionFeedback(null);
    return result;
  }

  /**
   * „Spieltag abschliessen" aus dem Spieltagsergebnis: schaltet auf den naechsten
   * Spieltag weiter.
   *
   * Seit die Arena nach D2 nicht mehr automatisch weiterschaltet (damit die
   * Spieltagstabelle stehen bleibt) ist DAS der Weg nach vorn — er darf deshalb
   * niemals stumm scheitern. Genau das ist beim ersten Wurf passiert: der Knopf
   * rief `runCockpitMatchdayAdvance` direkt auf, und ein blockierter Wechsel
   * (422 mit `blockingReasons`) fuehrte zu exakt gar nichts auf dem Schirm —
   * gemeldet als „der macht aktuell noch nichts", waehrend der Spieler auf
   * seinem Spieltag festhing.
   *
   * Der Server bleibt die Instanz, die entscheidet, ob gewechselt werden darf
   * (`prepareMatchdayProgress`: Ergebnis gebucht? Tabelle gebucht? schon
   * weitergeschaltet?). Diese Funktion reicht seine Begruendung nur nach vorn.
   *
   * Der Sprung nach dem Abschluss liegt HIER und nicht an den Aufrufstellen. Er stand vorher am
   * Arena-Knopf, mit der Begruendung, welche Ansicht danach dran ist sei Sache des Shell-Bodys —
   * was stimmt, aber genau das ist diese Funktion auch, sie liegt im Shell-Body-Scope und nicht in
   * der Spieltags-Logik (`cockpit-matchday-handlers.ts`, die auch das Cockpit benutzt). Am
   * Aufrufort war es eine Kopie pro Knopf: das globale "Weiter" hatte sie nicht, und derselbe
   * Abschluss liess einen je nach geklicktem Knopf woanders stehen.
   *
   * Gewechselt wird NUR bei `applied`. Eine Ablehnung legt ihre Begruendung als
   * `foundationActionFeedback` in der Ansicht ab, auf der man steht — wer dabei weggeschoben wird,
   * sieht sie nie und haelt den Knopf fuer tot. Genau diese Verwechslung war schon einmal die
   * Meldung ("der macht aktuell noch nichts").
   */
  /**
   * Gruende, die den Spieltag NICHT dauerhaft sperren duerfen.
   *
   * Alle hier gelisteten verschwinden in `prepareStandingsApply` mit `forceReplace`
   * (standings-apply-service.ts:133-165) und beschreiben Lagen, die im normalen Spiel entstehen:
   *
   *  - GLEICHSTAND (`tie_groups_require_confirmed_policy`, `blockedRule:global_score_tie_breaker_missing`,
   *    `tie_warning:<team>`, `missing_preview_value:<team>`): zwei Teams exakt gleichauf. Der Rang
   *    bleibt dabei absichtlich offen — deshalb auch `missing_preview_value`, es fehlt kein Wert.
   *  - UNVOLLSTAENDIGE ERGEBNISZEILE (`incomplete_result:<team>`): meist ein Spieler, der nach der
   *    abgegebenen Aufstellung ausgefallen ist. Genau das ist Chris' Fall (`incomplete_result:B-B`).
   *    Teil-Aufstellungen sind erlaubt (legacy-matchday-partial-lineup-rule), das Ergebnis ist
   *    gerechnet — es waere widersinnig, wenn eine Verletzung die Saison anhaelt.
   *
   * BEWUSST NICHT DABEI: `missing_result:<team>` (die Zeile fehlt ganz, da ist wirklich nichts
   * gerechnet), `duplicate_apply_for_save_season_matchday` und `stale_baseline_replace_not_supported`
   * — die beiden letzten wuerden Punkte doppelt zaehlen. Sie muessen die Ablehnung ausloesen.
   */
  function isRecoverableStandingsBlocker(reason: string) {
    return (
      reason === "tie_groups_require_confirmed_policy" ||
      reason === "blockedRule:global_score_tie_breaker_missing" ||
      reason.startsWith("tie_warning:") ||
      reason.startsWith("missing_preview_value:") ||
      reason.startsWith("incomplete_result:")
    );
  }

  /**
   * GEMELDET VON CHRIS: „bitte gib Bescheid wenn in meinem aktiven Save der Bug gefixt ist, damit ich
   * den Spieltag abschliessen kann!"
   *
   * Der Fix an `commitArenaDiscipline` verhindert den Zustand kuenftig — er REPARIERT aber keinen
   * Spielstand, der schon darin steht: dort fehlt der Standings-Apply-Eintrag, und kein spaeterer
   * Klick schreibt ihn nach.
   *
   * Der manuelle Weg ueber das Cockpit half dabei nicht, obwohl es genau dafuer einen Knopf hat —
   * Chris hat ihn probiert: „9. Standings Apply" stand auf BLOCKIERT mit `incomplete_result:B-B`,
   * und „2. Standings lokal anwenden" war ausgegraut. `runCockpitStandingsApply` schickte nie
   * `forceReplace`, ohne das aber blockiert eine unvollstaendige Ergebniszeile. Beide Wege waren
   * also zu — der Spieltag war endgueltig unabschliessbar.
   *
   * Deshalb heilt „Spieltag abschliessen" den Fall selbst, aber eng gefuehrt: nur wenn der Wechsel
   * GENAU an der fehlenden Tabelle scheitert, und nur wenn ein DryRun vorher zeigt, dass
   * ausschliesslich behebbare Gruende blockieren (`isRecoverableStandingsBlocker`). Ein Doppel-Apply
   * oder eine fehlende Ergebniszeile laeuft weiter auf die normale Ablehnung.
   */
  async function recoverMissingStandingsApply() {
    const dryRun = await matchdayArenaApplyHandlers.runCockpitStandingsApply(false);
    const blockers = [...(dryRun?.blockingReasons ?? []), ...(dryRun?.summary?.blockingReasons ?? [])];
    if (blockers.length > 0 && !blockers.every((reason) => isRecoverableStandingsBlocker(reason))) {
      return { recovered: false as const, blockers };
    }
    // Der Notausgang nur, wenn ueberhaupt etwas blockiert — sonst laeuft der Apply normal durch.
    const applied = await matchdayArenaApplyHandlers.runCockpitStandingsApply(true, blockers.length > 0);
    return { recovered: applied?.applied === true, blockers };
  }

  /** Gemerkt beim Abschluss; der Sprung passiert erst, wenn der neue Spieltag im Stand (auch im verzoegerten) angekommen ist. */
  /** NACH DEM SPIELTAG AUF HOME (Chris 25.12.: „am besten nach dem spieltag in home landen“), auch am Saisonende und in „Fertig“ im Postfach. */
  function landeAufHome() {
    setHomeV2Tab("overview");
    setFoundationView("homeV2", setActiveView, { push: true });
  }

  /** DIE BESTEN (26.12., P10): in Spielen mit Saisonkalender kommt nach dem Spieltag zuerst die Bestenliste, von dort geht es auf Home. */
  function landeNachSpieltag(beendeterSpieltagId: string) {
    if (!zeigtDieBesten(gameState)) return landeAufHome();
    setSelectedMatchdaySummaryId(beendeterSpieltagId);
    setFoundationView("nachDemSpieltag", setActiveView, { push: true });
  }

  async function finishMatchdayAndAdvance(optionen?: { ohneWarten?: boolean }) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return null;
    }
    // EREIGNISSE (22.12.): auch der Abschluss-Knopf der Arena schaltet erst weiter, wenn die eigenen Pflicht-Briefe abgehandelt sind.
    if (oeffneHaltendenBrief()) {
      setFoundationActionFeedback({ tone: "warning", title: "Weiter gesperrt", detail: "Erst den roten Brief im Postfach beantworten." });
      return null;
    }
    const beendeterSpieltagId = gameState.matchdayState.matchdayId;
    // Sofort ein Lebenszeichen: der Wechsel kann je nach Last mehrere Sekunden
    // dauern, und ohne Rueckmeldung wirkt der Knopf in dieser Zeit tot. Genau so
    // ist der Bug wahrgenommen worden ("der macht aktuell noch nichts").
    setFoundationActionFeedback({
      tone: "info",
      title: "Spieltag wird abgeschlossen …",
      detail: "Tabelle, Preisgeld-Vorschau und nächster Spieltag werden aktualisiert.",
    });
    // GEMELDET (`nhpfn3`, „Spieltag · Arena", Saison 1, Spieltag 8): der Server antwortete mit
    // HTTP 502 und leerem Inhalt (`leseAntwortAlsJson` wirft dann `AntwortUnlesbarError`). Ohne
    // dieses try/catch lief der Fehler ungefangen durch — der Knopf blieb fuer immer bei "wird
    // abgeschlossen …" stehen, und nur der globale Fehlerfaenger meldete im Hintergrund etwas.
    // Ein fachlicher Fehler ("Server hat abgelehnt") bleibt unberuehrt, der landet weiter unten
    // in der normalen Ablehnungs-Meldung — hier geht es nur um den Fall, dass die ANTWORT gar
    // nicht erst lesbar ankam.
    try {
      let result = await matchdayArenaApplyHandlers.runCockpitMatchdayAdvance(true, optionen);
      let recoveryNote = "";

      // Fehlt NUR die Tabelle, wird sie hier nachgeholt und der Wechsel genau einmal wiederholt.
      // Mehr als einmal waere ein Kreisel: was der zweite Anlauf ablehnt, lehnt auch der dritte ab.
      const firstReasons = [...(result?.blockingReasons ?? []), ...(result?.summary?.blockingReasons ?? [])];
      if (
        !result?.applied &&
        firstReasons.length > 0 &&
        firstReasons.every((reason) => reason === "standings_apply_missing_for_current_matchday")
      ) {
        setFoundationActionFeedback({
          tone: "info",
          title: "Tabelle wird nachgetragen …",
          detail: "Der Spieltag ist gewertet, aber noch nicht in der Tabelle gebucht.",
        });
        const recovery = await recoverMissingStandingsApply();
        if (recovery.recovered) {
          result = await matchdayArenaApplyHandlers.runCockpitMatchdayAdvance(true, optionen);
          // Was dabei ueberfahren wurde, gehoert benannt — sonst bucht das Spiel still ueber eine
          // unvollstaendige Ergebniszeile hinweg, und niemand erfaehrt es. Der Hinweis geht in die
          // ERFOLGSMELDUNG; als eigene Meldung wuerde sie eine Zeile spaeter ueberschrieben.
          recoveryNote =
            recovery.blockers.length > 0
              ? ` Die Tabelle wurde nachgetragen trotz: ${[...new Set(recovery.blockers.map((reason) => formatCockpitReason(reason)))].join(" · ")}`
              : " Die Tabelle wurde nachgetragen.";
        }
      }

      // IDEMPOTENT: war der Spieltag schon weitergeschaltet (zweiter Klick, globales „Weiter“, anderer
      // Manager), ist nichts mehr zu tun — nur den Screen verlassen, keine Fehlermeldung.
      const alreadyAdvanced =
        !result?.applied &&
        [...(result?.blockingReasons ?? []), ...(result?.summary?.blockingReasons ?? [])].includes(
          "duplicate_matchday_advance_for_current_scope",
        );
      if (alreadyAdvanced) {
        setFoundationActionFeedback({
          tone: "info",
          title: "Spieltag war schon abgeschlossen",
          detail: "Es wird nichts doppelt gebucht.",
        });
        landeNachSpieltag(beendeterSpieltagId);
        return result;
      }

      if (result?.applied) {
        // Der Flow zeigt danach die naechsten offenen Schritte — alte Haken weg.
        setAcknowledgedFlowStepIds(new Set());
        setFoundationActionFeedback({
          tone: "success",
          title: "Spieltag abgeschlossen",
          detail: `Der nächste Spieltag ist bereit.${recoveryNote}`,
        });
        // Von Home aus fuehrt „Weiter“ zum naechsten Schritt; am Saisonende oeffnet sich dort die Feier von selbst.
        landeNachSpieltag(beendeterSpieltagId);
        return result;
      }
      // Die Route legt Ablehnungsgruende an ZWEI Stellen ab (oben und noch einmal in
      // `summary`), und manche Ablehnung kommt nur als Warnung. Wer nur die obere Ablage
      // liest, bekommt in genau diesen Faellen eine leere Begruendung und meldet
      // "abgelehnt, kein Grund" — was von "der Knopf tut nichts" kaum zu unterscheiden ist.
      const reasons = [
        ...(result?.blockingReasons ?? []),
        ...(result?.summary?.blockingReasons ?? []),
        ...(result?.warnings ?? []),
      ];
      setFoundationActionFeedback({
        tone: "warning",
        title: "Spieltag konnte nicht abgeschlossen werden",
        detail:
          reasons.length > 0
            ? [...new Set(reasons.map((reason) => formatCockpitReason(reason)))].join(" · ")
            : "Der Wechsel wurde abgelehnt — Details stehen im Cockpit unter Matchday Advance.",
      });
      return result;
    } catch (error) {
      const unbekannt = istZustandUnbekannt(error);
      setFoundationActionFeedback({
        tone: "warning",
        title: unbekannt ? "Antwort des Servers unlesbar" : "Spieltag konnte nicht abgeschlossen werden",
        detail:
          error instanceof Error && error.message
            ? `${error.message}${unbekannt ? " Ob der Spieltag doch gebucht wurde, ist unbekannt — bitte neu laden und pruefen, bevor erneut geklickt wird." : ""}`
            : "Unbekannter Fehler beim Abschliessen des Spieltags.",
      });
      return null;
    }
  }

  // `/api/admin/season-simulation` gibt seit Kurzem `saveVersion` mit jedem `tick` zurueck, aber
  // der `loadSave` unten beim Abschluss BLEIBT bewusst stehen: der Lauf simuliert 1-5 GANZE
  // Saisons (Markt, Matchdays, XP, Facilities, Vertraege, Snapshots — siehe
  // `lib/admin/season-simulation-runner.ts`), also praktisch den gesamten Spielstand. Ein
  // Admin-Werkzeug, das absichtlich riesige Teile ueberschreibt — dieselbe Kategorie wie der
  // KI-Preseason-Lauf, nicht wie ein einzelnes Feld.
  async function postAdminSeasonSimulation(action: "start" | "tick" | "pause" | "resume" | "cancel" | "status") {
    if (readMeta.source === "prisma") {
      showReadOnlyNotice();
      return null;
    }
    setAdminSimulationBusy(true);
    setAdminSimulationError(null);
    try {
      const response = await fetch("/api/admin/season-simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          runId: adminSimulationRun?.runId,
          saveId: activeSaveId,
          seasonCount: adminSimulationSeasonCount,
          mode: adminSimulationMode,
          fullChurnStress: adminSimulationFullChurn,
          injuriesTestMode: adminSimulationInjuries,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        run?: AdminSeasonSimulationRunSummary | null;
        error?: string;
      };
      if (!response.ok || payload.error) {
        setAdminSimulationError(formatRoomWriteErrorCode(payload.error) ?? "Season Simulation konnte nicht gestartet werden.");
      }
      if (payload.run) {
        setAdminSimulationRun(payload.run);
        if (payload.run.status === "completed" || payload.run.status === "blocked" || payload.run.status === "cancelled") {
          await Promise.all([loadSave(activeSaveId), reloadSeasonStandingsOverview(), reloadPrizePreviewFeed()]);
        }
      }
      return payload.run ?? null;
    } catch {
      setAdminSimulationError("Season Simulation API nicht erreichbar.");
      return null;
    } finally {
      setAdminSimulationBusy(false);
    }
  }

  async function startAdminSeasonSimulationRun() {
    const confirmed =
      adminSimulationMode === "dry_run" ||
      window.confirm("Diese Simulation schreibt in den aktiv gewählten lokalen Save. Fortfahren?");
    if (!confirmed) return;
    await postAdminSeasonSimulation("start");
  }

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    if (adminSimulationRun?.status !== "running" || adminSimulationBusy) {
      return;
    }

    const timer = window.setTimeout(() => {
      void postAdminSeasonSimulation("tick");
    }, 900);

    return () => window.clearTimeout(timer);
  }, [adminSimulationBusy, adminSimulationRun?.runId, adminSimulationRun?.status, adminSimulationRun?.updatedAt]);

  useEffect(() => {
    if (
      readMeta.source === "prisma" ||
      readMeta.readOnly ||
      !activeSaveId ||
      activeSaveId === "loading-save" ||
      !adminSimulationRun?.runId
    ) {
      return;
    }
    void postAdminSeasonSimulation("status");
  }, [activeSaveId, adminSimulationRun?.runId, readMeta.readOnly, readMeta.source]);

  useEffect(() => {
    if (!adminSimulationRun || !["running", "paused"].includes(adminSimulationRun.status)) {
      return;
    }
    const intervalId = window.setInterval(() => {
      void postAdminSeasonSimulation("status");
    }, 4000);
    return () => window.clearInterval(intervalId);
  }, [adminSimulationRun?.runId, adminSimulationRun?.status]);

  useEffect(() => {
    setTeamIdentityDraft(buildTeamIdentityDraftMap(gameState.teams, gameState.teamIdentities));
  }, [gameState.teamIdentities, gameState.teams]);

  useEffect(() => {
    setTeamControlDraft(buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings));
    const savedOwnership = deriveChrisFrankyTeamIdsFromSettings(
      gameState.teams,
      buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings),
    );
    setGameModeOwnershipChrisIds(savedOwnership.chrisTeamIds);
    setGameModeOwnershipFrankyIds(savedOwnership.frankyTeamIds);
  }, [gameState.seasonState.teamControlSettings, gameState.teams]);

  useEffect(() => {
    setTeamStrategyDraft(
      buildTeamStrategyProfileMap(gameState.teams, gameState.teamIdentities, gameState.seasonState.teamStrategyProfiles),
    );
  }, [gameState.seasonState.teamStrategyProfiles, gameState.teamIdentities, gameState.teams]);

  useEffect(() => {
    const requestedView = parseFoundationViewFromUrl();
    const requestedPlayerId = parseFoundationPlayerIdFromUrl();
    const requestedTab = parseFoundationTabFromUrl();
    if (requestedView === "playerProfile" && requestedPlayerId) {
      pendingPlayerProfileHydrationRef.current = {
        playerId: requestedPlayerId,
        tab: normalisierePlayerProfileTab(requestedTab),
      };
      setPlayerProfileTab(normalisierePlayerProfileTab(requestedTab));
      setPlayerProfileLoading(true);
      setActiveView("playerProfile");
    } else if (requestedView) {
      setActiveView(requestedView);
    }

    if (requestedView === "teamProfile") {
      const ausDerUrl = getRawFoundationTeamParam();
      const teamId = istAuslandKlubId(ausDerUrl) ? ausDerUrl : parseFoundationTeamIdFromUrl(initialClientGameState.teams);
      if (teamId) {
        setTeamProfileTeamId(teamId);
      }
    }

    const requestedPanel = parseFoundationPanelFromUrl();
    if (requestedPanel) {
      if (requestedPanel !== "briefing") {
        setFoundationPanel(requestedPanel);
      }
      if (requestedPanel === "offer") {
        const offerPlayerId = parseFoundationPlayerIdFromUrl();
        if (offerPlayerId) {
          setMarketFocusPlayerId(offerPlayerId);
        }
      }
      if (requestedPanel === "sell") {
        const sellPlayerId = parseFoundationPlayerIdFromUrl();
        const sellTeamId = parseFoundationTeamIdFromUrl(initialClientGameState.teams);
        if (sellPlayerId && sellTeamId) {
          const sellSubject = resolveSellSubjectFromPlayerId(sellPlayerId, sellTeamId);
          if (sellSubject) {
            setMarketSellSubject(sellSubject);
            void requestTransfermarktSellPreview(sellSubject, sellTeamId);
          }
        }
      }
    }

    const facilityTarget = parseFoundationFacilityFromUrl();
    if (facilityTarget.facilityId) {
      setFoundationFacilityTarget({
        facilityId: facilityTarget.facilityId,
        action: facilityTarget.facilityAction ?? "upgrade",
      });
    }

    if (requestedTab === "office" || requestedView === "hq") {
      setHomeV2Tab("office");
    }

    if (requestedView === "scoutingCenterV2") {
      if (istAlterMerklisteLink(new URL(window.location.href).searchParams.get("view"))) {
        setScoutingCenterTab("merkliste");
      } else if (requestedTab === "reports" || requestedTab === "recommended" || requestedTab === "overview" || requestedTab === "merkliste" || requestedTab === "auftraege") {
        setScoutingCenterTab(requestedTab);
      }
    }

    // KOOP: `roomContext` (State) ist hier evtl. noch nicht hydriert — dieser Effekt laeuft im
    // selben Flush wie der `setRoomContext`-Mount-Effekt und sieht dessen Update noch nicht. Die
    // URL direkt lesen (dieselbe Quelle, ohne die Render-Verzoegerung) statt auf den State zu
    // warten, sonst faellt der allererste Ladevorgang eines Raum-Teilnehmers auf das geteilte
    // Top-Level-`selectedTeamId` zurueck (siehe Messbefund, Fund #1).
    const bootstrapParticipantId = readFoundationRoomContextFromLocation()?.participantId ?? roomContext?.participantId ?? null;
    const requestedTeamContext = resolvePreferredFoundationTeamContext(initialClientGameState.teams, {
      currentTeamId: selectedTeamId,
      currentSource: activeManagerTeamSource,
      initialTeamId: initialSelectedTeamId,
      savedTeamId: resolveScopedNewGameFlow(initialClientGameState.seasonState.newGameFlow, bootstrapParticipantId)?.selectedTeamId ?? null,
      activeSaveId,
      settingsMap: buildTeamControlSettingsMap(initialClientGameState.teams, initialClientGameState.seasonState.teamControlSettings),
    });
    if (requestedTeamContext.teamId && requestedTeamContext.teamId !== "loading-team") {
      setSelectedTeamId(requestedTeamContext.teamId);
      setActiveManagerTeamSource(requestedTeamContext.source);
      setActiveManagerTeamWarning(requestedTeamContext.warning ?? null);
    }

    writeFoundationUrlState(
      {
        view: (requestedView ?? "homeV2") as FoundationViewId,
        tab: requestedTab,
        playerId: requestedPlayerId,
        team:
          requestedTeamContext.teamId && requestedTeamContext.teamId !== "loading-team"
            ? requestedTeamContext.teamId
            : parseFoundationTeamIdFromUrl(initialClientGameState.teams),
        panel: requestedPanel,
        facilityId: facilityTarget.facilityId,
        facilityAction: facilityTarget.facilityAction,
        saveId: parseFoundationSaveIdFromUrl(),
      },
      "replace",
    );
  }, [initialSelectedTeamId]);

  useEffect(() => {
    if (gameState.season.id === "loading" || playerProfileData) {
      return;
    }
    if (activeView !== "playerProfile") {
      return;
    }

    const pending = pendingPlayerProfileHydrationRef.current;
    const urlState = parseFoundationUrlStateFromLocation();
    const playerId = pending?.playerId ?? urlState.playerId;
    const tab = pending?.tab ?? (urlState.tab ? normalisierePlayerProfileTab(urlState.tab) : playerProfileTab);

    if (!playerId) {
      return;
    }

    const attemptKey = buildPlayerProfileHydrationSuccessKey(gameState.season.id, playerId);
    const failureKey = buildPlayerProfileHydrationFailureKey(gameState.season.id, playerId, gameState.players.length);
    const loadingKey = buildPlayerProfileHydrationLoadingKey(gameState.season.id, playerId);
    if (
      playerProfileHydrationAttemptRef.current === attemptKey ||
      playerProfileHydrationAttemptRef.current === failureKey ||
      playerProfileHydrationAttemptRef.current === loadingKey
    ) {
      return;
    }

    pendingPlayerProfileHydrationRef.current = null;
    void openPlayerProfileById(playerId, null, { tab, push: false });
  }, [activeView, gameState.players.length, gameState.season.id, playerProfileData, playerProfileTab]);

  useEffect(() => {
    const previousView = previousFoundationViewRef.current;
    previousFoundationViewRef.current = activeView;

    if (activeView !== "playerProfile" || !playerProfileData) {
      return;
    }
    if (previousView === "playerProfile") {
      return;
    }

    void refreshOpenPlayerProfileAfterTrainingChange(gameState, playerProfileData.playerId);
  }, [activeView, gameState, playerProfileData?.playerId]);

  useEffect(() => {
    function handlePopState() {
      setRoomContext(readFoundationRoomContextFromLocation());
      // Wache am Rand des Spiels: `bewacheSpielRand` schickt sofort wieder vor.
      if (istWachEintrag()) return;
      stelleSeitenScrollWiederHer();
      const fromHistory = readFoundationHistoryState();
      if (fromHistory) {
        applyFoundationNavigationStateRef.current(fromHistory);
        return;
      }
      applyFoundationNavigationStateRef.current(parseFoundationUrlStateFromLocation());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => bewacheSpielRand(), []);

  useFoundationKeyboardNavigation({
    onBack: () => {
      if (canFoundationNavigateBack()) {
        foundationNavigateBack();
        return;
      }
      closeFoundationDrilldownPanel();
    },
    canBack: () =>
      canFoundationNavigateBack() ||
      Boolean(foundationPanel || activeView === "playerProfile" || activeView === "teamProfile" || playerProfileData),
  });

  useEffect(() => {
    if (!gameState.teams.some((team) => team.teamId === selectedTeamId)) {
      const nextContext = resolvePreferredFoundationTeamContext(gameState.teams, {
        currentTeamId: null,
        currentSource: activeManagerTeamSource,
        initialTeamId: initialSelectedTeamId,
        savedTeamId: activeNewGameFlow?.selectedTeamId ?? null,
        activeSaveId,
        settingsMap: buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings),
      });
      setSelectedTeamId(nextContext.teamId);
      setActiveManagerTeamSource(nextContext.source);
      setActiveManagerTeamWarning(nextContext.warning ?? "Aktives Team war in diesem Save nicht vorhanden und wurde zurückgesetzt.");
      return;
    }

    if (selectedTeamId && selectedTeamId !== "loading-team" && gameState.season.id !== "loading") {
      syncFoundationTeamIdInUrl(selectedTeamId);
      persistFoundationManagerTeamId(selectedTeamId, activeSaveId, activeManagerTeamSource);
    }
  }, [activeManagerTeamSource, activeSaveId, gameState.teams, initialSelectedTeamId, selectedTeamId]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      FOUNDATION_TABLE_PREFERENCES_STORAGE_KEY,
      JSON.stringify(tableColumnPreferences),
    );
  }, [tableColumnPreferences]);

  /**
   * SAISONARCHIV NACHLADEN — der Effekt, der nie feuern konnte.
   *
   * Das Gate stand auf `gameState.seasonState.seasonSnapshots !== undefined`. Hinter dem Sentinel
   * (`withCompactSeasonArchiveSentinel`) steht dort im Browser aber IMMER `[]`, also war die
   * Bedingung immer wahr und der Effekt kehrte jedes Mal an dieser Stelle um. Der Kommentar unter
   * dem Ladepfad („eternal skeleton", „degrade to their honest empty-state") beschrieb einen
   * Zustand, den es nie gab. Am Live-Abbild gemessen (Save `new-game-1785823388048-1hf25q`):
   * volle 1 archivierte Saison, im Browser `seasonSnapshots === []` und Gate → Abbruch.
   *
   * Entschieden wird jetzt ueber `shouldRequestSeasonArchiveLoad`. Die Ansichtsliste stand hier
   * ausserdem ein zweites Mal woertlich ausgeschrieben (`const shouldLoadSeasonArchive = …`) und
   * wich vom Helfer ab — kein `diszis`, dafuer `teams` bedingungslos und `players`. Sie ist
   * ersatzlos weg, es gibt nur noch die eine Rechenstelle im Helfer; die Aufloesung der Abweichung
   * ist dort begruendet. Der Helfer behandelt `[]` ausdruecklich als „noch nicht geholt"; gegen
   * Dauerfeuer schuetzt `seasonArchiveFetchCompleted`, hier der bereits vorhandene
   * `fullSeasonArchiveLoadKeyRef`.
   *
   * GEHOLT WIRD DER SCHNITT, NICHT DER GANZE SPIELSTAND. Vorher stand hier
   * `loadSave(…, { compactInitial: false })` — und das ist genau der Vorgang, den `e37f3513` als
   * Ursache stillen Datenverlusts benennt: `loadSave` ersetzt ueber `commitFreshlyLoadedGameState`
   * den GESAMTEN React-State und setzt die Autosave-Inhaltssignatur auf den geladenen Stand; eine
   * noch nicht geschriebene Aenderung gilt danach als gespeichert und ist weg. Das Gate zu
   * reparieren und den vollen Load stehen zu lassen haette diesen Vorgang erst scharf gemacht.
   *
   * `/api/season/snapshots` liefert genau die Schnappschuesse dieses Saves und nichts sonst. Die
   * Route war fertig und lebendig, nur rief sie niemand: `FOUNDATION_SEASON_SNAPSHOTS_ENDPOINT`
   * stand unbenutzt in dieser Datei. Uebernommen wird ausschliesslich `seasonSnapshots`, alles
   * andere im Zustand bleibt unangetastet.
   */
  useEffect(() => {
    if (isFoundationBootstrapState || !activeSaveId || activeSaveId === "loading-save") {
      return;
    }

    const archiveLoadKey = `${activeSaveId}:${gameState.season.id}:season-archive-full`;
    const erneut = archivNachNeuladen({ key: archiveLoadKey, gemerkt: geladenesSaisonarchivRef.current, seasonSnapshots: gameState.seasonState.seasonSnapshots });
    if (erneut && shouldLoadSeasonArchiveForView(activeView as FoundationViewId, { showExtendedTeamPanels })) {
      setGameState((previous) => ({
        ...previous,
        seasonState: { ...previous.seasonState, seasonSnapshots: uebernimmGeladenesSaisonarchiv(previous.seasonState.seasonSnapshots, erneut) },
      }));
      return;
    }
    if (
      !shouldRequestSeasonArchiveLoad({
        activeView: activeView as FoundationViewId,
        seasonSnapshots: gameState.seasonState.seasonSnapshots,
        showExtendedTeamPanels,
        seasonArchiveFetchCompleted: fullSeasonArchiveLoadKeyRef.current === archiveLoadKey,
      })
    ) {
      return;
    }

    fullSeasonArchiveLoadKeyRef.current = archiveLoadKey;
    void fetch(`${FOUNDATION_SEASON_SNAPSHOTS_ENDPOINT}?saveId=${encodeURIComponent(activeSaveId)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          // Fehlgeschlagen: Schluessel raeumen, damit ein spaeterer Render es erneut versuchen kann,
          // statt archiv-gebundene Ansichten (Ewige Tabelle) auf einem Skelett stehen zu lassen.
          fullSeasonArchiveLoadKeyRef.current = null;
          return;
        }
        const payload = (await response.json()) as { ok?: boolean; seasonSnapshots?: SeasonSnapshotRecord[] };
        if (!payload?.ok || !Array.isArray(payload.seasonSnapshots)) {
          fullSeasonArchiveLoadKeyRef.current = null;
          return;
        }
        const loadedSnapshots = payload.seasonSnapshots;
        geladenesSaisonarchivRef.current = { key: archiveLoadKey, snapshots: loadedSnapshots };
        setGameState((previous) => ({
          ...previous,
          seasonState: {
            ...previous.seasonState,
            seasonSnapshots: uebernimmGeladenesSaisonarchiv(previous.seasonState.seasonSnapshots, loadedSnapshots),
          },
        }));
        void reloadSeasonStandingsOverview(seasonOverviewSeasonId || gameState.season.id);
      })
      .catch(() => {
        fullSeasonArchiveLoadKeyRef.current = null;
      });
  }, [
    activeSaveId,
    activeView,
    gameState.season.id,
    gameState.seasonState.seasonSnapshots,
    isFoundationBootstrapState,
    seasonOverviewSeasonId,
    showExtendedTeamPanels,
  ]);

  useEffect(() => {
    if (isFoundationBootstrapState || !activeSaveId || activeSaveId === "loading-save") {
      return;
    }
    prefetchFoundationDefaultPanels();
    bereiteBuehnenStilVor();
    // Arena-Dateien (Hülle, Skripte, Motor ~2,5 MB) ein paar Sekunden nach dem Start im Leerlauf in den Cache holen, damit der erste
    // Klick auf die Arena sie nicht erst dann laden muss (19.12., Arena-Start). `rel=prefetch` läuft mit niedrigster Priorität.
    const vorladeTimer = window.setTimeout(() => vorladeArenaDateien(), 6000);
    return () => window.clearTimeout(vorladeTimer);
  }, [activeSaveId, isFoundationBootstrapState]);

  useEffect(() => {
    if (isFoundationBootstrapState) {
      return;
    }
    prefetchFoundationPanel(activeView as FoundationViewId);
    if (activeView === "matchdayArena") {
      prefetchFoundationPanel("seasonV2");
      if (activeSaveId && activeSaveId !== "loading-save" && gameState.season.id !== "loading") {
        prefetchSeasonStandingsData({
          saveId: activeSaveId,
          seasonId: seasonOverviewSeasonId || gameState.season.id,
          contentSignature: seasonContentSignature,
          ratingsSignature: leistungsSignature,
          source: readMeta.source,
        });
      }
    }
  }, [
    activeView,
    isFoundationBootstrapState,
    activeSaveId,
    gameState.season.id,
    seasonOverviewSeasonId,
    seasonContentSignature,
    leistungsSignature,
    readMeta.source,
  ]);

  useEffect(() => {
    if (isFoundationBootstrapState || activeView !== "players") {
      return;
    }
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (typeof idleWindow.requestIdleCallback !== "function") {
      return;
    }
    const idleHandle = idleWindow.requestIdleCallback(() => {
      prefetchFoundationPanel("trainingCompact");
    });
    return () => {
      idleWindow.cancelIdleCallback?.(idleHandle);
    };
  }, [activeView, isFoundationBootstrapState]);

  useEffect(() => {
    // Legacy→v2 view normalization: replace (no history entry), otherwise Back
    // would land on the legacy id and immediately redirect again (a trap).
    if (activeView === "home") {
      setFoundationView("homeV2", setActiveView, { push: false });
    }
    if (activeView === "inbox") {
      setFoundationView("inboxV2", setActiveView, { push: false });
    }
    if (activeView === "market") {
      setFoundationView("marketV2", setActiveView, { push: false });
    }
    if (activeView === "history") {
      setFoundationView("historyV2", setActiveView, { push: false });
    }
    if (activeView === "season") {
      setFoundationView("seasonV2", setActiveView, { push: false });
    }
  }, [activeView]);

  async function requestTransfermarktBuyPreview(
    item: TransfermarktBuyPreviewSubject,
    teamIdOverride?: string,
    previewOverrides?: {
      contractLength?: number | null;
      contractShape?: ContractShape | null;
      offeredSalary?: number | null;
      clearNegotiationOutcome?: boolean;
    },
  ) {
    const requestVersion = ++marketBuyPreviewRequestVersion.current;
    const effectiveTeamId = resolveMarketBuyTeamId(teamIdOverride);
    const effectiveContractLength = previewOverrides?.contractLength ?? marketContractLengthDraft;
    const effectiveContractShape = previewOverrides?.contractShape ?? marketContractShapeDraft;
    const effectiveOfferedSalary =
      previewOverrides && "offeredSalary" in previewOverrides
        ? previewOverrides.offeredSalary ?? null
        : marketOfferedSalaryDraft;

    if (readMeta.source === "prisma") {
      if (requestVersion !== marketBuyPreviewRequestVersion.current) {
        return;
      }
      setMarketBuyError("Prisma-Referenz ist read-only. Für Käufe bitte lokalen Testspielstand starten.");
      setMarketBuyPreview(null);
      setMarketBuyPreviewContext(null);
      setMarketPreviewPlayerId(item.playerId);
      return;
    }

    if (!effectiveTeamId) {
      if (requestVersion !== marketBuyPreviewRequestVersion.current) {
        return;
      }
      setMarketBuyError("Bitte zuerst ein Team wählen.");
      setMarketBuyPreview(null);
      setMarketBuyPreviewContext(null);
      setMarketPreviewPlayerId(item.playerId);
      return;
    }

    if (!canManageTeamId(effectiveTeamId)) {
      if (requestVersion !== marketBuyPreviewRequestVersion.current) {
        return;
      }
      setMarketBuyError(`${getTeamLockedName(effectiveTeamId)} gehört nicht zu deinen steuerbaren Teams. Kaufen ist gesperrt.`);
      setMarketBuyPreview(null);
      setMarketBuyPreviewContext(null);
      setMarketPreviewPlayerId(item.playerId);
      return;
    }

    const feedSaveId = marketFeed?.scope?.saveId ?? activeSaveId;
    const feedSeasonId = marketFeed?.scope?.seasonId ?? gameState.season.id;
    if (feedSaveId !== activeSaveId || feedSeasonId !== gameState.season.id) {
      if (requestVersion !== marketBuyPreviewRequestVersion.current) {
        return;
      }
      setMarketBuyError(
        `buy_save_context_mismatch: Transfermarkt-Feed ${feedSaveId}/${feedSeasonId}, aktiver Save ${activeSaveId}/${gameState.season.id}. Bitte Feed neu laden.`,
      );
      setMarketBuyPreview(null);
      setMarketBuyPreviewContext(null);
      setMarketPreviewPlayerId(item.playerId);
      return;
    }

    const requestContext: TransfermarktBuyRequestContext = {
      saveId: activeSaveId,
      seasonId: gameState.season.id,
      teamId: effectiveTeamId,
      playerId: item.playerId,
      source: readMeta.source,
      view: activeView,
    };

    const shouldClearNegotiationOutcome = previewOverrides?.clearNegotiationOutcome !== false;

    setMarketBuyBusy(true);
    setMarketBuyError(null);
    setMarketBuySuccess(null);
    if (shouldClearNegotiationOutcome) {
      setMarketNegotiationOutcome(null);
    }
    setMarketBuyPreviewContext(null);
    setMarketPreviewPlayerId(item.playerId);

    try {
      const response = await fetch("/api/transfermarkt/buy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(withRoomBody({
          saveId: requestContext.saveId,
          seasonId: requestContext.seasonId,
          teamId: requestContext.teamId,
          playerId: requestContext.playerId,
          ...(effectiveContractLength != null ? { contractLength: effectiveContractLength } : {}),
          ...(effectiveContractShape != null ? { contractShape: effectiveContractShape } : {}),
          ...(effectiveOfferedSalary != null ? { offeredSalary: effectiveOfferedSalary } : {}),
          dryRun: true,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as TransfermarktBuyApiResponse;
      if (requestVersion !== marketBuyPreviewRequestVersion.current) {
        return;
      }
      if (payload.summary) {
        setMarketBuyPreview(payload.summary);
        setMarketBuyPreviewContext(requestContext);
        persistContractNegotiationDraftFromSummary(payload.summary);
      } else {
        setMarketBuyPreview(null);
        setMarketBuyPreviewContext(null);
      }
      if (payload.error) {
        setMarketBuyError(payload.error);
        return;
      }
      if (!payload.summary) {
        setMarketBuyError("Kaufvorschau konnte nicht geladen werden.");
        return;
      }
      setMarketBuyError(null);
    } catch {
      if (requestVersion === marketBuyPreviewRequestVersion.current) {
        setMarketBuyError("Kaufvorschau konnte nicht geladen werden.");
        setMarketBuyPreview(null);
        setMarketBuyPreviewContext(null);
      }
    } finally {
      if (requestVersion === marketBuyPreviewRequestVersion.current) {
        setMarketBuyBusy(false);
      }
    }
  }

  async function confirmTransfermarktBuy() {
    if (readMeta.source === "prisma") {
      setMarketBuyError("Prisma-Referenz ist read-only. Für Käufe bitte lokalen Testspielstand starten.");
      return;
    }

    if (!marketBuyPreview?.player?.id || !marketBuyPreview?.team?.id) {
      return;
    }
    if (!canManageTeamId(marketBuyPreview.team.id)) {
      setMarketBuyError(`${getTeamLockedName(marketBuyPreview.team.id)} gehört nicht zu deinen steuerbaren Teams. Kaufen ist gesperrt.`);
      showTeamManagementLockedNotice(getTeamLockedName(marketBuyPreview.team.id));
      return;
    }

    const buyContext = marketBuyPreviewContext;
    if (!buyContext) {
      setMarketBuyError("buy_save_context_missing: Bitte Kaufvorschau erneut laden.");
      return;
    }

    if (
      buyContext.saveId !== activeSaveId ||
      buyContext.seasonId !== gameState.season.id ||
      buyContext.teamId !== marketBuyPreview.team.id ||
      buyContext.playerId !== marketBuyPreview.player.id ||
      buyContext.source !== readMeta.source
    ) {
      setMarketBuyError(
        `buy_save_context_mismatch: Preview ${buyContext.saveId}/${buyContext.seasonId}/${buyContext.teamId}/${buyContext.playerId}, aktiv ${activeSaveId}/${gameState.season.id}/${marketBuyPreview.team.id}/${marketBuyPreview.player.id}. Bitte Kaufvorschau neu laden.`,
      );
      return;
    }

    setMarketBuyBusy(true);
    setMarketBuyError(null);
    setMarketBuySuccess(null);

    try {
      const response = await fetch("/api/transfermarkt/buy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(withRoomBody({
          saveId: buyContext.saveId,
          seasonId: buyContext.seasonId,
          teamId: buyContext.teamId,
          playerId: buyContext.playerId,
          ...(marketContractLengthDraft != null ? { contractLength: marketContractLengthDraft } : {}),
          ...(marketContractShapeDraft != null ? { contractShape: marketContractShapeDraft } : {}),
          ...(marketOfferedSalaryDraft != null ? { offeredSalary: marketOfferedSalaryDraft } : {}),
          dryRun: false,
          source: buyContext.source,
          ...(standGrundlageKennung() ? { standDelta: true } : {}),
        })),
      });
      const payload = (await response.json()) as TransfermarktBuyApiResponse;
      if (payload.summary) {
        setMarketBuyPreview(payload.summary);
      }
      if (!response.ok || payload.error || !payload.summary || !payload.summary.canBuy) {
        setMarketBuyError(
          formatMarketPreviewError(payload.error) ??
            payload.summary?.blockingReasons?.[0] ??
            "Kauf konnte nicht bestätigt werden.",
        );
        return;
      }

      setMarketBuyPreview(payload.summary);
      const buyFeedback = `${payload.summary.player?.name ?? "Spieler"} gekauft: Cash ${formatTransfermarktCurrency(payload.summary.cashBefore)} → ${formatTransfermarktCurrency(
          payload.summary.cashAfter,
        )} · Gehalt ${formatTransfermarktCurrency(payload.summary.salaryBefore)} → ${formatTransfermarktCurrency(payload.summary.salaryAfter)} · Kader ${
          payload.summary.rosterBefore ?? "—"
        } → ${payload.summary.rosterAfter ?? "—"}.`;
      setMarketBuySuccess(buyFeedback);
      setFoundationActionFeedback({
        tone: "success",
        title: "Kauf abgeschlossen",
        detail: buyFeedback,
      });
      setActiveManagerTeam(payload.summary.team?.id ?? marketBuyPreview.team.id, "manual_select");
      setFoundationPanel(null);
      syncFoundationViewInUrl("marketV2", null, null, { team: selectedTeamId });
      setMarketBuySubject(null);
      setMarketBuyPreviewContext(null);

      // Der neue Kontostand steht bereits in der Antwort — `cashAfter` wird oben schon für den
      // Erfolgstext benutzt. Ihn hier sofort in den Spielstand zu schreiben, macht die Anzeige in
      // dem Moment richtig, in dem der Kauf bestätigt ist.
      //
      // Vorher hing die Zahl an `loadSave()` weiter unten, und das holt den GESAMTEN Spielstand neu
      // über das Netz und baut ihn neu auf (Normalisierung, Zielzustände, Sponsor-Vergleich) — für
      // eine einzige geänderte Zahl. Genau das war als „die Seite lädt nach jedem Kauf nochmal"
      // sichtbar.
      //
      // Der Wert ist nicht geraten: Er stammt aus dem ausgeführten Kauf, ist also derselbe, den der
      // Nachlauf gleich darauf bestätigt. Bleibt der Nachlauf aus (Netz weg), steht trotzdem der
      // richtige Betrag da statt des alten — strikt besser als vorher.
      setGameState((current) => {
        const teams = applyTeamCashPatch(current.teams, {
          teamId: payload.summary?.team?.id ?? marketBuyPreview.team?.id,
          cash: payload.summary?.cashAfter,
        });
        return teams === current.teams ? current : { ...current, teams };
      });

      // VORDERGRUND: nur, was der Spieler in diesem Moment vor sich hat. Der Spielstand (Kader,
      // Gehalt) und die Marktliste, aus der der gekaufte Spieler verschwinden muss.
      //
      // Der Kauf-Endpunkt hat den resultierenden Spielstand nach dem Kauf bereits fertig berechnet
      // und schickt ihn kompakt mit (`payload.gameStateAfter`) — den übernehmen wir direkt, statt
      // ihn über `loadSave` ein zweites Mal komplett über das Netz zu holen. Fehlt er (alter Server,
      // Fehler), greift unverändert der bisherige volle Reload.
      await Promise.all([
        payload.gameStateAfter
          ? Promise.resolve(applyGameStateFromGameplayResponse(payload.gameStateAfter))
          : loadSave(buyContext.saveId),
        reloadMarketFeed(payload.summary.team?.id ?? marketBuyPreview.team?.id),
      ]);
      setMarketReloadToken((current) => current + 1);

      // HINTERGRUND: Ansichten, die der Spieler gerade nicht ansieht — Saison-Übersichten,
      // Transferhistorie, KI-Vorschauen. Sie waren bisher mit im `await` und hielten damit das
      // Kauf-Fenster offen, obwohl keine von ihnen im Transfermarkt sichtbar ist. Wer nach dem Kauf
      // in den Saisonstand wechselt, findet ihn dann längst aktualisiert vor.
      //
      // Fehler werden hier bewusst verschluckt: Ein fehlgeschlagener Nachlauf einer nicht
      // sichtbaren Ansicht darf keine Fehlermeldung über einen GELUNGENEN Kauf legen. Beim
      // nächsten Öffnen lädt die Ansicht ohnehin neu.
      void Promise.all([
        marketAiPreviewFeed ? reloadAiTransferPreview(marketAiPreviewSelectedTeamId) : Promise.resolve(null),
        marketAiSellPreviewFeed ? reloadAiSellPreview(marketAiSellPreviewSelectedTeamId) : Promise.resolve(null),
        marketAiPlanPreviewFeed ? reloadAiMarketPlanPreview(marketAiPlanPreviewSelectedTeamId) : Promise.resolve(null),
        marketAiCompareFeed ? reloadAiNeedsPicksCompare(marketAiCompareSelectedTeamId) : Promise.resolve(null),
        reloadHistoryFeed(),
        reloadSeasonStandingsOverview(),
        reloadSeasonManagementOverview(),
      ]).catch(() => {});
    } catch {
      setMarketBuyError("Kauf konnte nicht bestätigt werden.");
    } finally {
      setMarketBuyBusy(false);
    }
  }

  /**
   * EIN VERHANDLUNGSFENSTER UEBERALL (Chris 28.11.): jeder Einstieg, der verlaengert (Kader, Teams-Detail inkl. Auslauf-Center,
   * Spieler-Drawer, Spielerseite, Saisonfinale, Nachhol-Karte), oeffnet hier den Verhandlungstisch des Transfermarkts
   * (`VerlaengerungsTischHost`, auf Body-Ebene gemountet). Das Fenster holt Vorschau und Abschluss selbst ueber
   * `/api/contracts/renewal` (Phasen- und Raum-Sperren kommen als Blocker im Fenster zurueck); hier wird nur geprueft, ob das Team
   * steuerbar ist. Der alte Verlaengerungsdialog ist entfernt (Waechter `tests/verhandlungsfenster-ueberall.test.ts`).
   */
  async function openContractRenewalNegotiation(input: {
    teamId: string;
    playerId: string;
    playerName: string;
    contractLength?: number | null;
  }) {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return;
    }
    if (!canManageTeamId(input.teamId)) {
      setContractRenewalError(`${getTeamLockedName(input.teamId)} gehört nicht zu deinen steuerbaren Teams. Vertragsaktionen sind gesperrt.`);
      showTeamManagementLockedNotice(getTeamLockedName(input.teamId));
      return;
    }
    // TRANSFERS IMMER (19.12., Stempel `transferImmer`): sind die Vertraege noch zu (letzter Spieltag gespielt bis vor den Vertraegen), gibt es kein
    // Verhandlungsfenster, sondern eine Vormerkung zu den Vertraegen des Saisonendes (Laufzeit wie angefragt, sonst 2).
    if (transferImmerAktiv(gameState) && vertragsFensterLiegtVoraus(gameState) && !spielerTischAktiv(gameState)) {
      const eintrag = gameState.rosters.find((roster) => roster.teamId === input.teamId && roster.playerId === input.playerId);
      if (eintrag) {
        await vormerkenTransfer({
          art: "verlaengerung",
          teamId: input.teamId,
          activePlayerId: eintrag.id,
          playerName: input.playerName,
          laufzeit: Math.min(5, Math.max(1, Math.round(input.contractLength ?? 2))),
        });
        return;
      }
    }
    setContractRenewalError(null);
    setContractRenewalNegotiation({ teamId: input.teamId, playerId: input.playerId, playerName: input.playerName });
  }

  /**
   * TRANSFERS IMMER (19.12., Stempel `transferImmer`, Doku `docs/regeln/transfer-immer.md`): ausserhalb eines Fensters wird ein Verkauf oder eine
   * Verlaengerung vorgemerkt statt gesperrt; ausgefuehrt wird im naechsten Fenster. Dieselben Routen wie die Vormerk-Liste (`sell-vormerken`,
   * `vormerkungen`); der Server prueft Besitz und Regel, hier steht nur die Rueckmeldung.
   */
  async function vormerkenTransfer(input: {
    art: "verkauf" | "verlaengerung";
    teamId: string;
    activePlayerId: string;
    playerName: string;
    aktion?: "vormerken" | "zuruecknehmen";
    laufzeit?: number;
  }) {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return;
    }
    if (!canManageTeamId(input.teamId)) {
      showTeamManagementLockedNotice(getTeamLockedName(input.teamId));
      return;
    }
    const zurueck = input.aktion === "zuruecknehmen";
    const verlaengerung = input.art === "verlaengerung";
    try {
      const response = await fetch(verlaengerung ? "/api/transfermarkt/vormerkungen" : "/api/transfermarkt/sell-vormerken", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: input.teamId,
          activePlayerId: input.activePlayerId,
          art: input.art,
          aktion: verlaengerung ? (zurueck ? "zuruecknehmen" : "verlaengerung_vormerken") : zurueck ? "zuruecknehmen" : "vormerken",
          laufzeit: input.laufzeit,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { success?: boolean; error?: string; naechstesFenster?: "mitte" | "wechsel" };
      if (!response.ok || payload.success === false) {
        setFoundationActionFeedback({
          tone: "error",
          title: verlaengerung ? "Verlängerung nicht vorgemerkt" : "Verkauf nicht vorgemerkt",
          detail: `${input.playerName}: ${vormerkGrundText(payload.error)}.`,
        });
        return;
      }
      setFoundationActionFeedback({
        tone: "success",
        title: zurueck ? "Vormerkung zurückgenommen" : verlaengerung ? "Verlängerung vorgemerkt" : "Verkauf vorgemerkt",
        detail: zurueck
          ? `${input.playerName} bleibt, wie er ist.`
          : verlaengerung
            ? `${input.playerName}: wird mit den Verträgen zum Saisonende verlängert (${laufzeitAuswahlText(gameState, input.laufzeit ?? 2, naechsteSaisonNummer(gameState))}), Konditionen von dann. Bis dahin lässt es sich zurücknehmen.`
            : `${input.playerName} bleibt im Kader und spielt weiter. Er geht ${payload.naechstesFenster === "mitte" ? "zur Saisonmitte" : "zum Saisonwechsel"} zum Wert von dann, ohne Abschlag. Bis dahin lässt es sich zurücknehmen.`,
      });
      setMarketSellSubject(null);
      setFoundationPanel(null);
      await loadSave(activeSaveId);
    } catch {
      setFoundationActionFeedback({ tone: "error", title: "Vormerken fehlgeschlagen", detail: "Bitte noch einmal versuchen." });
    }
  }

  async function chooseTeamSponsor(
    offerId: string,
    wahl?: { vertragsart?: "fest" | "leistung" | "praemie"; laufzeit?: 1 | 2 | 3; farben?: Array<"pow" | "spe" | "men" | "soc"> },
  ) {
    if (!selectedTeam || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return;
    }
    if (!canManageTeamId(selectedTeam.teamId)) {
      showTeamManagementLockedNotice(selectedTeam.name);
      return;
    }
    setSponsorChoiceBusy(offerId);
    setSponsorChoiceMessage(null);
    try {
      const response = await fetch("/api/sponsor/choose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: selectedTeam.teamId,
          offerId,
          // Sponsoren-Topf (24.11.): Vertragsart, Laufzeit und Farb-Partner der neuen Seite; fehlende Felder fuellt die KI-Wahl.
          ...(wahl ? { vertragsart: wahl.vertragsart, laufzeit: wahl.laufzeit, farben: wahl.farben } : {}),
          dryRun: false,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
        saveVersion?: number;
        vorherigeVersion?: number;
        summary?: {
          contract?: TeamSponsorContract | null;
          teamCash?: number | null;
          sponsorLeihgabe?: SponsorLeihgabeRecord[] | null;
          sponsorPayoutLogs?: GameState["seasonState"]["sponsorPayoutLogs"];
          sponsorBrandHistory?: string[] | null;
        };
      };
      if (!response.ok || payload.error) {
        setSponsorChoiceMessage(formatRoomWriteErrorCode(payload.error) ?? "Sponsor konnte nicht gewählt werden.");
        return;
      }
      setSponsorChoiceMessage(`${payload.summary?.contract?.name ?? "Sponsor"} für ${selectedTeam.shortCode} unterzeichnet.`);
      updateNewGameFlowStepStatus("choose_sponsor", "completed");

      // KEIN volles `loadSave` mehr: die Route liefert jetzt alles, was `chooseSponsorOffer`
      // ausser dem Vertrag noch schreibt (Vorschuss-Cash, Sponsor-Leihgabe, Payout-Log,
      // Marken-Historie — siehe `app/api/sponsor/choose/route.ts`), und die neue `saveVersion`.
      // Ein Reload hier war der zweite gemeldete Fehler: er ersetzt den GESAMTEN lokalen
      // Spielstand und verwirft damit jede noch ungespeicherte Aenderung auf einer anderen Karte
      // (z. B. ein gerade gesetzter Trainingsmodus) — siehe Commit "Zwei Fehler beim Blaettern".
      // Wuerde hier eines der gepatchten Felder fehlen, kaeme der naechste generische PUT (voller
      // gameState-Ueberschreiber) und wuerfe den serverseitig berechneten Wert wieder zurueck —
      // deshalb muessen ALLE oben genannten Felder mitgepatcht werden, nicht nur der Vertrag.
      setGameState((current) => ({
        ...current,
        teams:
          payload.summary?.teamCash != null
            ? applyTeamCashPatch(current.teams, { teamId: selectedTeam.teamId, cash: payload.summary.teamCash })
            : current.teams,
        seasonState: {
          ...current.seasonState,
          ...(payload.summary?.contract != null
            ? {
                sponsorContractsByTeamId: {
                  ...current.seasonState.sponsorContractsByTeamId,
                  [selectedTeam.teamId]: payload.summary.contract,
                },
              }
            : {}),
          ...(payload.summary?.sponsorLeihgabe != null
            ? {
                sponsorLeihgabenByTeamId: {
                  ...current.seasonState.sponsorLeihgabenByTeamId,
                  [selectedTeam.teamId]: payload.summary.sponsorLeihgabe,
                },
              }
            : {}),
          ...(payload.summary?.sponsorPayoutLogs != null ? { sponsorPayoutLogs: payload.summary.sponsorPayoutLogs } : {}),
          ...(payload.summary?.sponsorBrandHistory != null
            ? {
                sponsorBrandHistoryByTeamId: {
                  ...current.seasonState.sponsorBrandHistoryByTeamId,
                  [selectedTeam.teamId]: payload.summary.sponsorBrandHistory,
                },
              }
            : {}),
        },
        saveVersion: uebernimmServerVersion(current.saveVersion, payload.saveVersion, payload.vorherigeVersion),
      }));
      await reloadSeasonManagementOverview();
    } catch {
      setSponsorChoiceMessage("Sponsor konnte nicht gewählt werden.");
    } finally {
      setSponsorChoiceBusy(null);
    }
  }

  /**
   * Sponsorentermin beantworten (24.11., Sponsoren-Topf): `POST /api/sponsor/event` mit `terminId` und `antwort` (zusagen, absagen, "ki" = an die
   * KI geben). Die Zusage aendert Kasse, Sponsor-Ereignisse und die Form eines Spielers; der Server schreibt sie, danach liest die Seite den
   * Spielstand frisch (ein Patch einzelner Felder wuerde die Form-Aenderung verfehlen).
   */
  async function answerSponsorTermin(terminId: string, antwort: "zusagen" | "absagen" | "truhe" | "ki") {
    if (!selectedTeam || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return;
    }
    if (!canManageTeamId(selectedTeam.teamId)) {
      showTeamManagementLockedNotice(selectedTeam.name);
      return;
    }
    setSponsorChoiceMessage(null);
    try {
      const response = await fetch("/api/sponsor/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: selectedTeam.teamId,
          terminId,
          antwort,
          dryRun: false,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { success?: boolean; error?: string };
      if (!response.ok || payload.error) {
        setSponsorChoiceMessage(formatRoomWriteErrorCode(payload.error) ?? "Sponsorentermin konnte nicht beantwortet werden.");
        return;
      }
      await loadSave(activeSaveId);
    } catch {
      setSponsorChoiceMessage("Sponsorentermin konnte nicht beantwortet werden.");
    }
  }

  /**
   * Gebäude-Übernahme am Ende eines Sponsor-Leihvertrags (POST /api/sponsor/uebernahme →
   * `nimmUebernahmeAn`/`lehneUebernahmeAb`, siehe `lib/sponsor/sponsor-leih-lifecycle.ts`).
   * Busy-Marker ist die `facilityId`, nicht die `offerId` wie bei `chooseTeamSponsor` — ein
   * Übernahmeangebot hat keine eigene Angebots-ID, das Gebäude selbst identifiziert es eindeutig
   * je Team. Patcht wie `chooseTeamSponsor` nur die bekannten geänderten Felder aus der Antwort
   * statt eines vollen `loadSave` — siehe Begründung dort.
   */
  async function handleSponsorUebernahme(facilityId: string, action: "annehmen" | "ablehnen") {
    if (!selectedTeam || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return;
    }
    if (!canManageTeamId(selectedTeam.teamId)) {
      showTeamManagementLockedNotice(selectedTeam.name);
      return;
    }
    setSponsorUebernahmeBusy(facilityId);
    setSponsorUebernahmeMessage(null);
    try {
      const response = await fetch("/api/sponsor/uebernahme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: selectedTeam.teamId,
          facilityId,
          action,
          dryRun: false,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
        saveVersion?: number;
        vorherigeVersion?: number;
        summary?: {
          offeneAngebote?: NonNullable<GameState["seasonState"]["sponsorUebernahmeAngeboteByTeamId"]>[string];
          teamCash?: number | null;
          facility?: { facilityId: string; data: TeamFacilityRecord | null } | null;
        };
      };
      if (!response.ok || payload.error) {
        setSponsorUebernahmeMessage(
          formatRoomWriteErrorCode(payload.error) ??
            (action === "annehmen" ? "Übernahme konnte nicht abgeschlossen werden." : "Angebot konnte nicht abgelehnt werden."),
        );
        return;
      }
      setSponsorUebernahmeMessage(
        action === "annehmen" ? `Gebäude für ${selectedTeam.shortCode} übernommen.` : `Übernahmeangebot für ${selectedTeam.shortCode} abgelehnt.`,
      );

      // KEIN volles `loadSave` mehr — dieselbe Begruendung wie bei `chooseTeamSponsor`: die Route
      // liefert jetzt die neue `saveVersion` und den kompletten Rest dessen, was `nimmUebernahmeAn`
      // bzw. `lehneUebernahmeAb` aendern (offene Angebote, bei "annehmen" zusaetzlich Kasse und das
      // uebernommene Gebaeude). Ein Reload wuerde ungespeicherte Aenderungen auf einer anderen
      // Karte verwerfen (siehe Commit "Zwei Fehler beim Blaettern").
      setGameState((current) => ({
        ...current,
        teams:
          payload.summary?.teamCash != null
            ? applyTeamCashPatch(current.teams, { teamId: selectedTeam.teamId, cash: payload.summary.teamCash })
            : current.teams,
        seasonState: {
          ...current.seasonState,
          sponsorUebernahmeAngeboteByTeamId: {
            ...current.seasonState.sponsorUebernahmeAngeboteByTeamId,
            [selectedTeam.teamId]: payload.summary?.offeneAngebote ?? [],
          },
          ...(payload.summary?.facility?.data
            ? {
                teamFacilities: {
                  ...current.seasonState.teamFacilities,
                  [selectedTeam.teamId]: {
                    ...(current.seasonState.teamFacilities?.[selectedTeam.teamId] ?? { facilities: {} }),
                    facilities: {
                      ...(current.seasonState.teamFacilities?.[selectedTeam.teamId]?.facilities ?? {}),
                      [payload.summary.facility.facilityId]: payload.summary.facility.data,
                    },
                  },
                },
              }
            : {}),
        },
        saveVersion: uebernimmServerVersion(current.saveVersion, payload.saveVersion, payload.vorherigeVersion),
      }));
      await reloadSeasonManagementOverview();
    } catch {
      setSponsorUebernahmeMessage(action === "annehmen" ? "Übernahme konnte nicht abgeschlossen werden." : "Angebot konnte nicht abgelehnt werden.");
    } finally {
      setSponsorUebernahmeBusy(null);
    }
  }

  /**
   * Kreditaufnahme (Bank, Phase 1) — mirrors `chooseTeamSponsor`'s
   * fetch-then-`loadSave` pattern 1:1: POST the mutation, then refetch the
   * save so `gameState` (and everything derived from it, incl. the Credits
   * view model) reflects the new loan/cash immediately. Always the active
   * manager's own team (fog of war), never a `teamId` param.
   */
  async function originateLoanForActiveTeam(
    principal: number,
    termSeasons: number,
    lenderTeamId?: string | null,
    adminOverride?: boolean,
  ): Promise<{ ok: boolean; reason: string | null }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available" };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available" };
    }
    try {
      const response = await fetch("/api/finance/loan/originate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          teamId: activeManagerTeamId,
          principal,
          termSeasons,
          // `null`/omitted selects the bank; a team id selects a team offer
          // (Phase 3 — see docs/design/kredit-system.md).
          lenderTeamId: lenderTeamId ?? null,
          adminOverride: adminOverride === true,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null };
      if (!response.ok || !payload.ok) {
        return { ok: false, reason: payload.reason ?? "loan_originate_failed" };
      }
      await loadSave(activeSaveId);
      return { ok: true, reason: null };
    } catch {
      return { ok: false, reason: "network_error" };
    }
  }

  /**
   * Vorab-Rückzahlung (vorzeitige Ablösung) — mirrors `originateLoanForActiveTeam`'s
   * fetch-then-`loadSave` pattern 1:1: POST the mutation, then refetch the
   * save so `gameState` reflects the freed-up cash/cleared loan immediately.
   * Always the active manager's own team (fog of war), never a `teamId` param.
   */
  async function repayLoanEarlyForActiveTeam(
    loanId: string,
    adminOverride?: boolean,
  ): Promise<{ ok: boolean; reason: string | null; payoff: number | null }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available", payoff: null };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available", payoff: null };
    }
    try {
      const response = await fetch("/api/finance/loan/early-payoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          teamId: activeManagerTeamId,
          loanId,
          adminOverride: adminOverride === true,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null; payoff?: number | null };
      if (!response.ok || !payload.ok) {
        return { ok: false, reason: payload.reason ?? "loan_early_payoff_failed", payoff: payload.payoff ?? null };
      }
      await loadSave(activeSaveId);
      return { ok: true, reason: null, payoff: payload.payoff ?? null };
    } catch {
      return { ok: false, reason: "network_error", payoff: null };
    }
  }

  /** Die Antwort aus dem Postfach kam nicht an oder war unlesbar: sagen, statt still zurückzuspringen. */
  function meldeAntwortNichtBestaetigt() {
    setFoundationActionFeedback({
      tone: "warning",
      title: "Antwort nicht bestätigt",
      detail: "Vom Server kam keine lesbare Antwort. Bitte die Seite neu laden und prüfen, ob deine Wahl schon gilt, bevor du es noch einmal versuchst.",
    });
  }

  /**
   * Antwort auf die Kreditanfrage eines KI-Teams (18.12., Postfach): POST, dann den Spielstand neu laden. Immer das aktive Team
   * des Managers (Fog of War); die Bedingungen liest der Server aus der Anfrage, nie vom Client.
   */
  async function antworteKiKreditAnfrage(anfrageId: string, antwort: "annehmen" | "ablehnen"): Promise<{ ok: boolean; reason: string | null }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available" };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available" };
    }
    try {
      const response = await fetch("/api/finance/ki-kredit-anfrage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: activeManagerTeamId,
          anfrageId,
          antwort,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null };
      await loadSave(activeSaveId);
      if (!response.ok || !payload.ok) {
        setFoundationActionFeedback({
          tone: "warning",
          title: "Kredit nicht mehr möglich",
          detail: "Deine Kasse oder der Kreditrahmen reicht für diese Anfrage nicht mehr. Das Team leiht sich das Geld woanders.",
        });
        return { ok: false, reason: payload.reason ?? "ki_kredit_anfrage_failed" };
      }
      return { ok: true, reason: null };
    } catch {
      meldeAntwortNichtBestaetigt();
      return { ok: false, reason: "network_error" };
    }
  }

  /** Ereignis-Brief beantworten (22.12., Postfach): POST, dann den Spielstand neu laden. Folgen und Geld rechnet der Server. */
  async function antworteEreignisBrief(eintragId: string, optionId: string): Promise<{ ok: boolean; reason: string | null }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available" };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available" };
    }
    try {
      const response = await fetch("/api/ereignisse/antwort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: activeManagerTeamId, eintragId, optionId, source: readMeta.source })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null };
      await loadSave(activeSaveId);
      if (!response.ok || !payload.ok) {
        setFoundationActionFeedback({ tone: "warning", title: "Antwort nicht möglich", detail: payload.reason ?? "Der Brief ist nicht mehr offen." });
        return { ok: false, reason: payload.reason ?? "ereignis_antwort_failed" };
      }
      return { ok: true, reason: null };
    } catch {
      meldeAntwortNichtBestaetigt();
      return { ok: false, reason: "network_error" };
    }
  }

  /**
   * Antwort auf das Angebot eines Auslandsklubs (19.12., Postfach): POST, dann den Spielstand neu laden. Immer das aktive Team des
   * Managers; Betrag und Bedingungen liest der Server aus dem Angebot, nie vom Client.
   */
  async function antworteAuslandsAngebot(angebotId: string, antwort: "annehmen" | "ablehnen" | "fordern", forderung?: number): Promise<{ ok: boolean; reason: string | null }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available" };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available" };
    }
    try {
      const response = await fetch("/api/market/auslands-angebot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: activeManagerTeamId,
          angebotId,
          antwort,
          forderung,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null; ausgang?: string };
      await loadSave(activeSaveId);
      if (!response.ok || !payload.ok) {
        setFoundationActionFeedback({
          tone: "warning",
          title: "Angebot nicht mehr möglich",
          detail: "Das Angebot ist inzwischen verfallen oder der Klub kann es nicht mehr erfüllen. Der Spieler bleibt.",
        });
        return { ok: false, reason: payload.reason ?? "auslands_angebot_failed" };
      }
      if (payload.ausgang === "ausgestiegen") {
        setFoundationActionFeedback({ tone: "warning", title: "Der Klub ist raus", detail: "Die Forderung war ihm zu hoch. Der Spieler bleibt." });
      }
      return { ok: true, reason: null };
    } catch {
      meldeAntwortNichtBestaetigt();
      return { ok: false, reason: "network_error" };
    }
  }

  /**
   * Antwort auf ein Angebot eines anderen Teams (20.12., Postfach, Stempel `angebotVorgang`): POST, dann den Spielstand neu laden. Immer das aktive Team des
   * Managers; Betrag und Bedingungen liest der Server aus dem Vorgang, nur eine Gegenforderung bringt einen Betrag mit (der Server prueft ihn).
   */
  async function antworteAngebot(
    angebotId: string,
    antwort: "annehmen" | "ablehnen" | "gegenfordern" | "gegen_annehmen" | "gegen_ablehnen" | "nachbessern",
    betrag?: number,
    raten?: { raten: number; sofort: number },
    klauseln?: import("@/lib/data/olyDataTypes").AngebotKlauseln | null,
  ): Promise<{ ok: boolean; reason: string | null }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available" };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available" };
    }
    try {
      const response = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: activeManagerTeamId,
          aktion: antwort,
          angebotId,
          ...(betrag != null ? { betrag } : {}),
          ...(raten && raten.raten > 0 ? { raten: raten.raten, sofort: raten.sofort } : {}),
          ...(klauseln !== undefined ? { klauseln } : {}),
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { success?: boolean; error?: string | null };
      await loadSave(activeSaveId);
      if (!response.ok || !payload.success) {
        const grund = payload.error ? angebotGrundText(payload.error as never) : null;
        setFoundationActionFeedback({
          tone: "warning",
          title: "Angebot nicht mehr möglich",
          detail: grund ? `${grund}.` : "Das Angebot ist inzwischen verfallen, zurückgenommen oder das Budget reicht nicht mehr.",
        });
        return { ok: false, reason: payload.error ?? "angebot_failed" };
      }
      return { ok: true, reason: null };
    } catch {
      meldeAntwortNichtBestaetigt();
      return { ok: false, reason: "network_error" };
    }
  }

  /**
   * Wunschvorschlag des Verkaeufers (21.12., Stempel `verhandlungGeduld`, nur lesen): Richtpreis, Kassenlage, Geduld und Sperre des Teams gegenueber dem aktiven Team.
   * Kein Schreibweg, kein Neuladen des Spielstands.
   */
  async function wunschFuerSpieler(playerId: string, probe?: { klauseln: import("@/lib/data/olyDataTypes").AngebotKlauseln | null; betrag?: number | null }): Promise<import("@/lib/market/angebot-verhandlung").VerhandlungsWunsch | null> {
    if (!activeManagerTeamId || readMeta.source === "prisma") return null;
    try {
      const response = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: activeManagerTeamId, aktion: "wunsch", playerId, ...(probe ? { klauseln: probe.klauseln, betrag: probe.betrag ?? undefined } : {}), source: readMeta.source })),
      });
      const payload = (await response.json()) as { success?: boolean; wunsch?: import("@/lib/market/angebot-verhandlung").VerhandlungsWunsch };
      return response.ok && payload.success && payload.wunsch ? payload.wunsch : null;
    } catch {
      return null;
    }
  }

  /**
   * TRANSFERLISTE (22.12.): eigenen Spieler auf die Liste setzen (mit oder ohne Wunschpreis), Preis aendern, herunternehmen.
   * Das Team ist das des Spielers und muss steuerbar sein; danach wird der Spielstand neu geladen.
   */
  async function schreibeTransferliste(playerId: string, aktion: "setzen" | "preis" | "entfernen", wunschpreis: number | null): Promise<{ ok: boolean; reason: string | null }> {
    const kader = gameState.rosters.find((eintrag) => eintrag.playerId === playerId);
    if (!kader) return { ok: false, reason: "spieler_nicht_im_team" };
    if (readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available" };
    }
    if (!canManageTeamId(kader.teamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available" };
    }
    try {
      const response = await fetch("/api/transfermarkt/transferliste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: kader.teamId, activePlayerId: kader.id, aktion, wunschpreis, source: readMeta.source })),
      });
      const payload = (await response.json()) as { success?: boolean; error?: string | null };
      await loadSave(activeSaveId);
      return response.ok && payload.success ? { ok: true, reason: null } : { ok: false, reason: payload.error ?? "transferliste_failed" };
    } catch {
      return { ok: false, reason: "network_error" };
    }
  }

  /** Wie nimmt der eigene Spieler die Transferliste auf? Der Server rechnet (dem Browser fehlen die Marktwerte). `null` ohne Regel oder bei Fehler. */
  async function ladeListenVorschau(playerId: string): Promise<import("@/lib/market/listen-reaktion").ListenVorschau | null> {
    const kader = gameState.rosters.find((eintrag) => eintrag.playerId === playerId);
    if (!kader) return null;
    try {
      const response = await fetch("/api/transfermarkt/transferliste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saveId: activeSaveId, teamId: kader.teamId, activePlayerId: kader.id, aktion: "lesen" }),
      });
      const payload = (await response.json()) as { reaktion?: import("@/lib/market/listen-reaktion").ListenVorschau | null };
      return payload.reaktion ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Angebot fuer einen Spieler eines anderen Teams (20.12., Spielerprofil, Stempel `angebotVorgang`): POST, dann den Spielstand neu laden. Immer das aktive
   * Team des Managers als Kaeufer; der Server reserviert den Betrag und prueft alles (Regel, Fenster, Budget, Grenzen).
   */
  async function bieteFuerSpieler(playerId: string, betrag: number, raten?: { raten: number; sofort: number }, klauseln?: import("@/lib/data/olyDataTypes").AngebotKlauseln | null): Promise<{ ok: boolean; reason: string | null }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available" };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available" };
    }
    try {
      const response = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: activeManagerTeamId,
          aktion: "anbieten",
          playerId,
          betrag,
          ...(raten && raten.raten > 0 ? { raten: raten.raten, sofort: raten.sofort } : {}),
          ...(klauseln ? { klauseln } : {}),
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { success?: boolean; error?: string | null };
      await loadSave(activeSaveId);
      if (!response.ok || !payload.success) return { ok: false, reason: payload.error ?? "angebot_failed" };
      return { ok: true, reason: null };
    } catch {
      return { ok: false, reason: "network_error" };
    }
  }

  /** VORVERTRAG (22.12.): Spieler mit auslaufendem Vertrag direkt ansprechen. Immer das aktive Team des Managers; der Server prueft alles. */
  async function vorvertragAktion(
    playerId: string,
    aktion: "vorvertrag_lesen" | "vorvertrag_bieten" | "vorvertrag_zurueck",
    daten?: { gehalt?: number; laufzeit?: number; angebotId?: string; handgeldAufschlag?: number },
  ): Promise<{ ok: boolean; reason: string | null; erwartet?: number | null; ansicht: import("@/lib/market/vorvertrag-ansicht").VorvertragAnsicht | null }> {
    const nichts = { ok: false, reason: "not_available", ansicht: null };
    if (!activeManagerTeamId || readMeta.source === "prisma") return nichts;
    if (aktion !== "vorvertrag_lesen") {
      if (readMeta.readOnly) {
        showReadOnlyNotice();
        return nichts;
      }
      if (!canManageTeamId(activeManagerTeamId)) {
        showTeamManagementLockedNotice();
        return nichts;
      }
    }
    try {
      const response = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: activeManagerTeamId, aktion, playerId, ...daten, source: readMeta.source })),
      });
      const payload = (await response.json()) as { success?: boolean; error?: string | null; erwartet?: number | null; ansicht?: import("@/lib/market/vorvertrag-ansicht").VorvertragAnsicht };
      if (aktion !== "vorvertrag_lesen") await loadSave(activeSaveId);
      return { ok: Boolean(response.ok && payload.success), reason: payload.error ?? null, erwartet: payload.erwartet ?? null, ansicht: payload.ansicht ?? null };
    } catch {
      return { ok: false, reason: "network_error", ansicht: null };
    }
  }

  /** SPIELER FREIGEBEN (Chris 22.12.): erst die Pruefung fuer das Bestaetigungs-Zeichen, dann der Schreibweg; der Server prueft alles. */
  async function freigabeAktion(teamId: string, playerId: string, action: "freigeben" | "zuruecknehmen"): Promise<{ ok: boolean; reason: string | null }> {
    if (readMeta.source === "prisma") return { ok: false, reason: "not_available" };
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return { ok: false, reason: "read_only" };
    }
    if (!canManageTeamId(teamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "locked" };
    }
    const sende = async (extra: { dryRun: boolean; confirmToken?: string }) => {
      const response = await fetch("/api/contracts/freigabe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId, playerId, action, ...extra })),
      });
      return (await response.json()) as { success?: boolean; error?: string | null; confirmToken?: string };
    };
    try {
      const probe = await sende({ dryRun: true });
      if (!probe.success) return { ok: false, reason: probe.error ?? "freigabe_failed" };
      const fertig = await sende({ dryRun: false, confirmToken: probe.confirmToken });
      await loadSave(activeSaveId);
      return { ok: Boolean(fertig.success), reason: fertig.error ?? null };
    } catch {
      return { ok: false, reason: "network_error" };
    }
  }

  /**
   * SPIELERGESPRAECH (S5, 21.12., Stempel `verhandlungSpieler`): lesen (kein Neuladen) und die Runden Bieten, Gegenforderung annehmen, Standard-Konditionen. Immer das
   * aktive Team des Managers als Kaeufer; Gehalt, Laufzeit und Rolle bringt nur das Gebot mit, alles andere liest der Server aus dem Vorgang.
   */
  async function spielerGespraechAktion(
    angebotId: string,
    aktion: "spieler_lesen" | "spieler_bieten" | "spieler_gegen_annehmen" | "spieler_standard",
    daten?: { gehalt: number; laufzeit: number; rolle: string; form?: string; klausel?: boolean; klauselVielfaches?: number; freiwillig?: { ausstiegVielfaches: number | null; einsatzPraemie: boolean } },
  ): Promise<{ ok: boolean; reason: string | null; gespraech: import("@/lib/market/spieler-gespraech").SpielerGespraechAnsicht | null }> {
    if (!activeManagerTeamId || readMeta.source === "prisma") return { ok: false, reason: "not_available", gespraech: null };
    if (aktion !== "spieler_lesen") {
      if (readMeta.readOnly) {
        showReadOnlyNotice();
        return { ok: false, reason: "not_available", gespraech: null };
      }
      if (!canManageTeamId(activeManagerTeamId)) {
        showTeamManagementLockedNotice();
        return { ok: false, reason: "not_available", gespraech: null };
      }
    }
    try {
      const response = await fetch("/api/transfermarkt/angebote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({ saveId: activeSaveId, teamId: activeManagerTeamId, aktion, angebotId, ...(daten ?? {}), source: readMeta.source })),
      });
      const payload = (await response.json()) as { success?: boolean; error?: string | null; gespraech?: import("@/lib/market/spieler-gespraech").SpielerGespraechAnsicht };
      if (aktion !== "spieler_lesen") await loadSave(activeSaveId);
      return { ok: Boolean(response.ok && payload.success), reason: payload.error ?? null, gespraech: payload.gespraech ?? null };
    } catch {
      return { ok: false, reason: "network_error", gespraech: null };
    }
  }

  /**
   * Finanzseite: Umschichten, Ruecklage anzapfen, „Alles auf eine Karte“ (Finanzkonzept V2). Gleiches Muster wie die
   * Kredit-Aktionen: POST, dann den Spielstand neu laden. Immer das aktive Team des Managers (Fog of War), nie ein
   * `teamId`-Parameter; der Server prueft den Besitz ueber `authorizeServerRoomWrite`.
   */
  async function vorstandBudgetAktion(input: VorstandAktionEingabe): Promise<{ ok: boolean; reason: string | null; meldung: string }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available", meldung: "Nur lesbar." };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available", meldung: "Dieses Team gehoert dir nicht." };
    }
    try {
      const response = await fetch("/api/finance/vorstand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody(vorstandAktionAnfrage(input, { saveId: activeSaveId, seasonId: gameState.season.id, teamId: activeManagerTeamId, source: readMeta.source }))),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null; meldung?: string };
      // Auch ein abgelehnter Antrag aendert den Spielstand (Vermerk fuer die Anzeige): immer neu laden.
      if (payload.reason === "vorstand_lehnt_ab" || (response.ok && payload.ok)) await loadSave(activeSaveId);
      return { ok: Boolean(response.ok && payload.ok), reason: payload.reason ?? null, meldung: payload.meldung ?? "" };
    } catch {
      return { ok: false, reason: "network_error", meldung: "Keine Verbindung zum Server." };
    }
  }

  /**
   * Ausruestung (Phase 1a, 22.11.): Truhe oeffnen, Fund waehlen, Kiste verwerfen, Teil zerlegen. Gleiches Muster wie die
   * Vorstand-Aktion: POST, dann den Spielstand neu laden. Immer das aktive Team des Managers, nie ein fremdes; der Server prueft
   * den Besitz ueber `authorizeServerRoomWrite` und liest den Stand frisch (die Lager fremder Teams kennt der Browser nicht).
   */
  async function ausruestungAktion(input: AusruestungAktion): Promise<{ ok: boolean; reason: string | null; meldung: string }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available", meldung: "Nur lesbar." };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available", meldung: "Dieses Team gehoert dir nicht." };
    }
    try {
      const response = await fetch("/api/ausruestung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          teamId: activeManagerTeamId,
          ...input,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null; meldung?: string };
      if (response.ok && payload.ok) await loadSave(activeSaveId);
      return { ok: Boolean(response.ok && payload.ok), reason: payload.reason ?? null, meldung: payload.meldung ?? "" };
    } catch {
      return { ok: false, reason: "network_error", meldung: "Keine Verbindung zum Server." };
    }
  }

  /**
   * Arena (22.11.): Ausbau von Hand und Dauerkarten-Wahl. Gleiches Muster wie die Vorstand-Aktion: POST, dann den Spielstand neu laden.
   * Immer das aktive Team des Managers, nie ein fremdes; der Server prueft den Besitz ueber `authorizeServerRoomWrite` und liest frisch.
   */
  async function arenaAktion(input: ArenaAktionEingabe): Promise<{ ok: boolean; reason: string | null; meldung: string }> {
    const zielTeamId = input.teamId ?? activeManagerTeamId;
    if (!zielTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available", meldung: "Nur lesbar." };
    }
    if (!canManageTeamId(zielTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available", meldung: "Dieses Team gehoert dir nicht." };
    }
    try {
      const response = await fetch("/api/arena", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          ...input,
          teamId: zielTeamId,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null; meldung?: string };
      if (response.ok && payload.ok) await loadSave(activeSaveId);
      return { ok: Boolean(response.ok && payload.ok), reason: payload.reason ?? null, meldung: payload.meldung ?? "" };
    } catch {
      return { ok: false, reason: "network_error", meldung: "Keine Verbindung zum Server." };
    }
  }

  /**
   * Marketing (23.11.): Aushaengeschild waehlen. Gleiches Muster wie die Arena-Aktion: POST, dann den Spielstand neu laden. Immer das aktive
   * Team des Managers; der Server prueft den Besitz ueber `authorizeServerRoomWrite` (andere Menschen lesen nur).
   */
  async function marketingAktion(input: MarketingAktionEingabe): Promise<{ ok: boolean; reason: string | null; meldung: string }> {
    if (!activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, reason: "not_available", meldung: "Nur lesbar." };
    }
    if (!canManageTeamId(activeManagerTeamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, reason: "not_available", meldung: "Dieses Team gehoert dir nicht." };
    }
    try {
      const response = await fetch("/api/marketing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          teamId: activeManagerTeamId,
          ...input,
          source: readMeta.source,
        })),
      });
      const payload = (await response.json()) as { ok?: boolean; reason?: string | null; meldung?: string };
      if (response.ok && payload.ok) await loadSave(activeSaveId);
      return { ok: Boolean(response.ok && payload.ok), reason: payload.reason ?? null, meldung: payload.meldung ?? "" };
    } catch {
      return { ok: false, reason: "network_error", meldung: "Keine Verbindung zum Server." };
    }
  }

  /**
   * SAISONSTART-WAHLEN (25.12.): einen Vorschlag aus dem Sammelfenster uebernehmen. Jede Wahl geht ueber den Schreibweg, den auch ihre eigene
   * Seite nutzt (der Server prueft den Besitz und liest frisch); danach wird der Stand neu geladen. Nur fuer das aktive Team des Managers.
   */
  async function saisonstartUebernehmen(empfehlung: SaisonstartEmpfehlung, teamId: string): Promise<{ ok: boolean; meldung: string }> {
    if (!teamId || teamId !== activeManagerTeamId || readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return { ok: false, meldung: "Nur lesbar." };
    }
    if (!canManageTeamId(teamId)) {
      showTeamManagementLockedNotice();
      return { ok: false, meldung: "Dieses Team gehoert dir nicht." };
    }
    switch (empfehlung.art) {
      case "dauerkarten":
        return arenaAktion({ aktion: "dauerkarten", stufe: empfehlung.stufe, teamId });
      case "werbesatz":
        return marketingAktion({ aktion: "werbesatz", stufe: empfehlung.stufe });
      case "botschafter": {
        const antwort = await marketingAktion({ aktion: "aushaengeschild", playerId: empfehlung.playerId });
        // Schon gewählt (zweiter Klick, während die Vorschläge noch übernommen werden): kein Fehler, nur neu laden.
        if (antwort.reason !== "gesperrt") return antwort;
        await loadSave(activeSaveId);
        return { ok: true, meldung: "" };
      }
      case "praemien":
        return vorstandBudgetAktion({ aktion: "praemien_setzen", siegStufe: empfehlung.siegStufe, treueStufe: empfehlung.treueStufe });
      case "kapitaen":
      case "training": {
        const anfragen =
          empfehlung.art === "training"
            ? [{ url: "/api/training", body: { saveId: activeSaveId, teamId, bestaetigen: true, source: readMeta.source } }]
            : (
                [
                  [empfehlung.kapitaenId, "kapitaen"],
                  [empfehlung.vizeId, "vize"],
                ] as const
              ).flatMap(([playerId, rolle]) =>
                playerId
                  ? [{
                      url: `/api/singleplayer-state?${new URLSearchParams({ source: readMeta.source, saveMode: foundationSaveMode }).toString()}`,
                      body: { action: "assign-team-captain", saveId: activeSaveId, teamId, playerId, rolle },
                    }]
                  : [],
              );
        try {
          for (const anfrage of anfragen) {
            const response = await fetch(anfrage.url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(withRoomBody(anfrage.body)),
            });
            if (!response.ok) {
              const fehler = (await response.json().catch(() => null)) as { error?: string } | null;
              return { ok: false, meldung: fehler?.error ?? "Speichern hat nicht geklappt." };
            }
          }
          await loadSave(activeSaveId);
          return { ok: true, meldung: "" };
        } catch {
          return { ok: false, meldung: "Keine Verbindung zum Server." };
        }
      }
    }
  }

  /**
   * FREIGEBEN (Saisonfinale, Nachhol-Karte): Verkauf zum Verkaufswert ueber den Vertragsweg. Verlaengert wird seit 28.11. nur noch im
   * Verhandlungstisch (`VerlaengerungsTischHost`), deshalb kennt dieser Weg nur noch `release`.
   */
  async function runContractRenewalAction(input: {
    teamId: string;
    playerId: string;
    playerName: string;
    action: "release";
    contractLength?: number | null;
    offeredSalary?: number | null;
    contractShape?: ContractShape;
    /** Token aus der Vorschau, die der Nutzer gesehen hat — spart die eigene Dry-Run-Runde. */
    confirmToken?: string | null;
    /** Rückfrage mit den Zahlen der Vorschau, vor dem Buchen; `false` bricht ohne Buchung ab (nur ohne eigenen `confirmToken`). */
    bestaetigen?: (vorschau: NonNullable<ContractRenewalApiResponse["summary"]>) => boolean | Promise<boolean>;
  }): Promise<boolean> {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return false;
    }
    if (!canManageTeamId(input.teamId)) {
      setContractRenewalError(`${getTeamLockedName(input.teamId)} gehört nicht zu deinen steuerbaren Teams. Vertragsaktionen sind gesperrt.`);
      showTeamManagementLockedNotice(getTeamLockedName(input.teamId));
      return false;
    }

    const busyKey = `${input.action}:${input.teamId}:${input.playerId}`;
    setContractRenewalBusy(busyKey);
    setContractRenewalError(null);
    setContractRenewalMessage(null);

    try {
      /**
       * EINE VORSCHAU WENIGER — sie kostete zwei Sekunden und sicherte nichts.
       *
       * Hier stand ein eigener Dry-Run, nur um einen `confirmToken` zu holen. Er sicherte gegen
       * einen veralteten Stand — aber der Token kam aus DERSELBEN Sekunde wie die Buchung, und
       * die Route rechnet die Vorschau intern ohnehin noch einmal (`applyContractRenewalAction`
       * ruft `previewContractRenewalAction` und vergleicht). Der Aufruf kostete also eine volle
       * Spielstand-Ladung (am Live-Abbild gemessen: 1965 ms) und brachte keine Aussage.
       *
       * Der Token des AUFRUFERS ist der bessere: das Verhandlungsfenster holt bei jeder Aenderung
       * eine frische Vorschau, sein Token gehoert also genau zu den Zahlen, die der Nutzer
       * gesehen hat. Passt er nicht mehr, antwortet die Route mit `contract_action_preview_stale`
       * — ein sichtbarer Fehlschlag statt zwei stiller Sekunden.
       */
      let confirmToken = input.confirmToken ?? null;
      if (!confirmToken) {
        const previewResponse = await fetch("/api/contracts/renewal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(withRoomBody({
            saveId: activeSaveId,
            teamId: input.teamId,
            playerId: input.playerId,
            action: input.action,
            contractLength: input.contractLength,
            offeredSalary: input.offeredSalary,
            contractShape: input.contractShape,
            dryRun: true,
            source: readMeta.source,
          })),
        });
        const previewPayload = (await previewResponse.json()) as ContractRenewalApiResponse;
        if (!previewResponse.ok || previewPayload.error || !previewPayload.summary?.confirmToken) {
          setContractRenewalError(
            formatRoomWriteErrorCode(previewPayload.error) ??
              previewPayload.summary?.blockingReasons?.[0] ??
              `${input.playerName}: Vertragsvorschau blockiert.`,
          );
          return false;
        }
        confirmToken = previewPayload.summary.confirmToken;
        if (input.bestaetigen && !(await input.bestaetigen(previewPayload.summary))) return false;
      }

      const applyResponse = await fetch("/api/contracts/renewal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomBody({
          saveId: activeSaveId,
          teamId: input.teamId,
          playerId: input.playerId,
          action: input.action,
          contractLength: input.contractLength,
          offeredSalary: input.offeredSalary ?? null,
          contractShape: input.contractShape,
          dryRun: false,
          confirmToken,
          source: readMeta.source,
        })),
      });
      const applyPayload = (await applyResponse.json()) as ContractRenewalApiResponse;
      if (!applyResponse.ok || applyPayload.error || !applyPayload.summary?.applied) {
        setContractRenewalError(
          formatRoomWriteErrorCode(applyPayload.error) ??
            applyPayload.summary?.blockingReasons?.[0] ??
            `${input.playerName}: Vertragsaktion blockiert.`,
        );
        return false;
      }

      setContractRenewalMessage(`${input.playerName} wurde freigegeben.`);
      setFoundationActionFeedback({
        tone: "success",
        title: "Spieler freigegeben",
        detail: `${input.playerName}: Kaderplatz und Gehaltsdruck wurden aktualisiert.`,
      });
      /**
       * NUR DER SPIELSTAND BLOCKIERT — der Rest laeuft nach.
       *
       * GEMELDET VON CHRIS: „verlängern und forderungen aktualisieren dauert ungewöhnlich lange
       * … dann steht da sehr lange wird verlängert… keine ahnung ob es das wirklich wird oder
       * nicht es hängt."
       *
       * Es hing nicht, es lud. Am Live-Abbild gemessen kostet EIN `getSaveById` 1965 ms — die
       * Vertragsrechnung darin 2 bis 64 ms. Die Wartezeit ist also fast vollstaendig das Laden
       * des Spielstands, und hier standen vier Ladungen hintereinander in einem `await`, waehrend
       * die Anzeige auf „Wird verlaengert…" stand.
       *
       * Nur `loadSave` gehoert davor: erst danach traegt der Kader die neue Laufzeit, und genau
       * die will man sehen. Marktfeed, Historie und Saison-Uebersicht aendern am Ergebnis nichts
       * — sie duerfen nachlaufen. Denselben Weg geht der Verkauf schon (`confirmTransfermarktSell`).
       */
      await loadSave(activeSaveId);
      /**
       * DIE DREI NACHLADUNGEN SIND NICHT GRATIS, AUCH NICHT IM HINTERGRUND.
       *
       * Sie stehen zwar nicht mehr im `await` (das war der erste Schritt), materialisieren aber
       * jede fuer sich den KOMPLETTEN Spielstand: Marktfeed ueber `transfermarkt-local-service`,
       * Historie ebenso, Saison-Uebersicht ueber `resolve-local-save`. Und `better-sqlite3` ist
       * synchron — jede dieser Ladungen blockiert den ganzen Node-Prozess. Der Nutzer merkt das
       * nicht an dieser Stelle, sondern an der naechsten, die er anfasst: sie antwortet nicht,
       * weil der Server noch an Daten arbeitet, die im Verhandlungsfenster niemand sieht.
       *
       * Sie laufen deshalb erst, wenn der Nutzer die Ansicht wirklich wechselt. Bis dahin genuegt
       * `loadSave` — der Kader traegt danach die neue Laufzeit, und das ist das Einzige, was die
       * Verlaengerung sichtbar veraendert. Der Marker sorgt dafuer, dass die Feeds beim naechsten
       * Blick auf Markt oder Historie frisch geholt werden.
       */
      setMarketReloadToken((current) => current + 1);
      return true;
    } catch {
      setContractRenewalError(`${input.playerName}: Vertragsaktion konnte nicht ausgeführt werden.`);
      return false;
    } finally {
      setContractRenewalBusy(null);
    }
  }

  const {
    resolvedTeamControlSettings,
    resolvedTeamStrategyProfiles,
    aiTeams,
    aiLineupApplyTeams,
    aiLineupEnsureTeams,
    aiMarketEnabledTeams,
    aiMarketDisabledTeams,
    manualTeams,
    passiveTeams,
    activeSaveGameMode,
    gameModeOwnershipLimits,
    savedGameModeOwnership,
    gameModeOwnershipDraftChanged,
    currentSaveOwnership,
    teamOwners,
    activeOwner,
    effectiveActiveOwnerId,
    managerTeamOptions,
    localUserManualTeams,
    ownerQuickSwitchTeams,
    foundationManageableTeamIds,
  } = useFoundationCrossTabTeamControl({
    gameState,
    activeOwnerId,
    teamContextFilter,
    gameModeOwnershipChrisIds,
    gameModeOwnershipFrankyIds,
  });

  // Bulk-Nachpicken (Ranks-Überblick): alle KI-geführten Teams (controlMode ===
  // "ai" — menschlich geführte Teams sind über `aiTeams` bereits ausgeschlossen),
  // deren aktueller Kader unter dem Kader-Minimum liegt. Kader-Zählung wie im Rest
  // des Shells (`gameState.rosters` je teamId), Minimum via `deriveRosterTargets`.
  const underFilledAiTeamIds = useMemo(() => {
    const rosterCountByTeamId = new Map<string, number>();
    for (const entry of gameState.rosters) {
      rosterCountByTeamId.set(entry.teamId, (rosterCountByTeamId.get(entry.teamId) ?? 0) + 1);
    }
    return aiTeams
      .filter((team) => {
        const identity = gameState.teamIdentities.find((entry) => entry.teamId === team.teamId);
        const { playerMin } = deriveRosterTargets(team, identity);
        return (rosterCountByTeamId.get(team.teamId) ?? 0) < playerMin;
      })
      .map((team) => team.teamId);
  }, [aiTeams, gameState.rosters, gameState.teamIdentities]);

  // Ein Klick → picks-run für alle unterbesetzten KI-Teams auf einmal. Nutzt
  // denselben scoped picks-run-Endpoint + dieselbe Reload-Kette wie das Einzel-
  // Nachpicken (`runTeamPicksRefill`); scope "all" + teamIds + allowSetupAllTeams
  // begrenzt den Lauf auf genau diese Teams.
  const [bulkAiPicksRefillBusy, setBulkAiPicksRefillBusy] = useState(false);
  const [bulkAiPicksRefillMessage, setBulkAiPicksRefillMessage] = useState<
    { tone: "success" | "error"; text: string } | null
  >(null);
  // Live-Draft-Fortschritt: {done, total} während "KI-Teams picken" läuft, sonst null.
  // Getrieben durch die team-granulare Schleife unten (statt einem Batch-Call), damit
  // man den Draft oben in der Rang-Tabelle live mitverfolgen kann.
  const [bulkAiPicksProgress, setBulkAiPicksProgress] = useState<{ done: number; total: number } | null>(null);

  const runBulkAiTeamsRefill = useCallback(async () => {
    if (readMeta.readOnly || readMeta.source === "prisma") {
      showReadOnlyNotice();
      return;
    }
    if (bulkAiPicksRefillBusy) {
      return;
    }
    const teamIds = underFilledAiTeamIds;
    if (teamIds.length === 0) {
      setBulkAiPicksRefillMessage({ tone: "error", text: "Alle KI-Teams sind gefüllt." });
      return;
    }

    setBulkAiPicksRefillBusy(true);
    setBulkAiPicksRefillMessage(null);
    setBulkAiPicksProgress({ done: 0, total: teamIds.length });
    let filledTeams = 0;
    let hadError = false;
    const blockersAll: string[] = [];
    try {
      // Team-granular statt Batch: pro KI-Team ein eigener picks-run, damit der
      // Fortschritt (X/Y Teams) LIVE hochzählt. Server-Semantik bleibt gleich; jeder
      // Lauf persistiert, der nächste sieht den bereits geschrumpften Free-Agent-Pool.
      for (let index = 0; index < teamIds.length; index += 1) {
        const teamId = teamIds[index]!;
        try {
          const response = await fetch(`/api/ai/picks-run?${buildCockpitScopeParams().toString()}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              withRoomContextBody(
                {
                  dryRun: false,
                  confirmToken: AI_PICKS_RUN_CONFIRM_TOKEN,
                  teamScope: "all",
                  teamIds: [teamId],
                  allowSetupAllTeams: true,
          includeManualTeams: true,
                },
                roomContext,
              ),
            ),
          });
          const payload = (await response.json().catch(() => ({}))) as {
            error?: string;
            executed?: boolean;
            blockingReasons?: string[];
            teams?: Array<{ teamId: string; rosterBefore?: number; rosterAfter?: number }>;
          };
          if (!response.ok || payload.error) {
            hadError = true;
            if (payload.error) blockersAll.push(payload.error);
          } else if (payload.executed === true) {
            // Nur zählen, wenn die Picks TATSÄCHLICH angewendet+persistiert wurden. `rosterAfter` ist der
            // GEPLANTE Kader (auch bei geblockten Teams befüllt), executed=false ⇒ nichts persistiert —
            // die alte rosterAfter>rosterBefore-Heuristik zählte geblockte Teams fälschlich als aufgefüllt.
            filledTeams += 1;
          } else if (payload.blockingReasons?.length) {
            blockersAll.push(...payload.blockingReasons);
          }
        } catch {
          hadError = true;
        }
        setBulkAiPicksProgress({ done: index + 1, total: teamIds.length });
      }

      if (filledTeams > 0) {
        setBulkAiPicksRefillMessage({
          tone: "success",
          text: `${filledTeams} KI-${filledTeams === 1 ? "Team" : "Teams"} aufgefüllt.`,
        });
      } else {
        setBulkAiPicksRefillMessage({
          tone: "error",
          text: hadError
            ? "KI-Picks konnten nicht (vollständig) angewendet werden."
            : blockersAll.length > 0
              ? Array.from(new Set(blockersAll)).slice(0, 3).join(" · ")
              : "Keine neuen Picks angewendet (kein passender Spieler oder Budget).",
        });
      }
      // Nur EINMAL am Ende neu laden (nicht pro Team) → kein N-facher Full-Reload.
      await reloadAfterMarketRosterApply();
    } finally {
      setBulkAiPicksRefillBusy(false);
      setBulkAiPicksProgress(null);
    }
  }, [
    buildCockpitScopeParams,
    bulkAiPicksRefillBusy,
    readMeta.readOnly,
    readMeta.source,
    reloadAfterMarketRosterApply,
    roomContext,
    showReadOnlyNotice,
    underFilledAiTeamIds,
  ]);

  useEffect(() => {
    if (activeView !== "playerProfile" || playerProfileTab !== "contract" || !playerProfileData?.playerId) {
      return;
    }

    let cancelled = false;
    void (async () => {
      const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
      const refreshedProfile = await buildHydratedPlayerDrawerData({
        gameState: gameStateRef.current,
        playerId: playerProfileData.playerId,
        source: readMeta.source,
        manageableTeamIds: foundationManageableTeamIds,
        saveId: activeSaveId,
      });
      if (cancelled || !refreshedProfile) {
        return;
      }
      setPlayerProfileData(refreshedProfile);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    activeSaveId,
    activeView,
    foundationManageableTeamIds,
    playerProfileData?.playerId,
    playerProfileTab,
    readMeta.source,
  ]);

  useEffect(() => {
    const snapshots = gameState.seasonState.seasonSnapshots;
    if (snapshots === undefined) {
      return;
    }

    const signature = snapshots.map((snapshot) => snapshot.seasonId).join("|");
    if (loadedSeasonArchiveSignatureRef.current === signature) {
      return;
    }
    loadedSeasonArchiveSignatureRef.current = signature;

    const profilePlayerId = playerProfileDataRef.current?.playerId ?? null;
    if (!profilePlayerId) {
      return;
    }

    void import("@/lib/foundation/build-hydrated-player-drawer-data").then(async ({ buildHydratedPlayerDrawerData }) => {
      const refreshedProfile = await buildHydratedPlayerDrawerData({
        gameState: gameStateRef.current,
        playerId: profilePlayerId,
        source: readMeta.source,
        manageableTeamIds: foundationManageableTeamIds,
        saveId: activeSaveId,
      });
      if (!refreshedProfile) {
        return;
      }
      setPlayerProfileData(refreshedProfile);
      playerProfileHydrationAttemptRef.current = buildPlayerProfileHydrationSuccessKey(
        gameStateRef.current.season.id,
        profilePlayerId,
      );
    });
  }, [
    activeSaveId,
    foundationManageableTeamIds,
    gameState.seasonState.seasonSnapshots,
    readMeta.source,
  ]);

  /**
   * Ansichten, die ein fremdes Team NICHT anzeigen koennen und deshalb aufs eigene umschalten.
   *
   * GEMELDET: „die Trainingsansicht setzt das aktive Team auf M-M zurueck" — reproduzierbar ueber
   * drei Teams. Stimmt, und die Trainingsansicht stand hier zu Unrecht: sie hat laengst einen
   * Nur-Ansicht-Modus (`managementLocked` / „Training ist nur zur Ansicht offen", siehe die
   * Props weiter unten) — nur war der unerreichbar, weil dieser Effekt vorher wegschaltete.
   * Zwei Mechanismen, die sich widersprachen; der aeltere von beiden gewann.
   *
   * Die uebrigen Ansichten bleiben drin: fuer sie ist kein solcher Lesemodus gebaut, und ein
   * stillschweigend schreibbarer fremder Kader waere schlimmer als ein Teamwechsel.
   */
  const managementViews = useMemo(
    () => new Set<FoundationView>(["lineup", "market", "marketV2", "teamSettings"]),
    [],
  );

  useEffect(() => {
    persistFoundationActiveOwnerId(activeOwner?.ownerId ?? DEFAULT_ACTIVE_OWNER_ID);
  }, [activeOwner?.ownerId]);

  useEffect(() => {
    persistFoundationTeamFilter(teamContextFilter);
  }, [teamContextFilter]);

  useEffect(() => {
    if (!gameState.teams.length || teamContextFilter === "all") {
      return;
    }

    if (managerTeamOptions.some((team) => team.teamId === selectedTeamId)) {
      return;
    }

    const nextTeam = managerTeamOptions[0];
    if (!nextTeam) {
      return;
    }

    setActiveManagerTeam(nextTeam.teamId, "saved_preference");
    setActiveManagerTeamWarning("Aktives Team passte nicht mehr zum aktuellen Owner-/Teamfilter und wurde neu gesetzt.");
  }, [gameState.teams.length, managerTeamOptions, selectedTeamId, teamContextFilter]);

  const activeManagerTeamId = selectedTeamId;
  const selectedTeam = useMemo(
    () => gameState.teams.find((team) => team.teamId === activeManagerTeamId) ?? gameState.teams[0] ?? null,
    [activeManagerTeamId, gameState.teams],
  );
  const readSourceLabel = readMeta.source === "prisma" ? "Referenzmodus" : "Lokaler Spielstand";
  const selectedTeamControl = useMemo(
    () => (selectedTeam ? getTeamControlSettings(gameState, selectedTeam.teamId) : null),
    [gameState, selectedTeam],
  );
  // Stufe 2.4 (docs/MULTIPLAYER_VOLLAUSBAU_PLAN.md, offen geblieben): hier stand bis eben zusaetzlich
  // `|| isLocalUserManualTeam(settings)` — ein zweiter Zweig, der JEDES Team mit
  // `ownerSlot === "user"` oder `displayLabel === "Chris"` freigab, UNABHAENGIG von
  // `effectiveActiveOwnerId`. Der Server prueft beim Schreiben ausschliesslich exakte
  // Owner-Gleichheit (`canLocalUserManageTeam`/`canOwnerManageTeam`,
  // server-authoritative-write-guard.ts) — die Oberflaeche erlaubte also mehr als der Server:
  // ein Klick, der lokal durchging, endete server-seitig in einem 403.
  //
  // Der Fix laesst NUR noch `canOwnerManageTeam(settings, effectiveActiveOwnerId)` stehen —
  // exakt dieselbe Funktion, die der Server ueber `canLocalUserManageTeam` aufruft
  // (tests/identitaet-kommt-vom-server.test.ts haelt DAS bereits serverseitig fest). Das ist nur
  // sicher, WEIL `effectiveActiveOwnerId` jetzt korrekt aufgeloest wird (Punkt 1 dieses Auftrags,
  // `resolveInitialFoundationActiveOwnerId`): vorher haette das Entfernen Chris ausgesperrt, sobald
  // sein `activeOwnerId` (durch einen Bug oder eine Race) nicht exakt `DEFAULT_ACTIVE_OWNER_ID`
  // war — genau die Lage, die `isLocalUserManualTeam` grosszuegig abgefedert hat. Mit Punkt 1
  // stimmt `effectiveActiveOwnerId` fuer Chris zuverlaessig, der Auffangzweig ist ueberfluessig
  // geworden statt noetig.
  const selectedTeamCanManage = resolveFoundationTeamCanManage(
    canOwnerManageTeam(selectedTeamControl, effectiveActiveOwnerId),
  );
  const isSelectedTeamManagementLocked = Boolean(selectedTeam) && !selectedTeamCanManage;
  function canManageTeamId(teamId: string | null | undefined) {
    if (!teamId) {
      return false;
    }
    const settings = getTeamControlSettings(gameState, teamId);
    return resolveFoundationTeamCanManage(canOwnerManageTeam(settings, effectiveActiveOwnerId));
  }

  const playerProfileTrainingReadOnly =
    readMeta.readOnly ||
    !playerProfileData?.teamId ||
    !canManageTeamId(playerProfileData.teamId);

  function getTeamLockedName(teamId: string | null | undefined) {
    return gameState.teams.find((team) => team.teamId === teamId)?.name ?? selectedTeam?.name ?? "dieses Team";
  }
  useEffect(() => {
    if (readMeta.readOnly || !selectedTeam || !isSelectedTeamManagementLocked || !managementViews.has(activeView)) {
      return;
    }
    const fallbackTeam = ownerQuickSwitchTeams.find((team) => canManageTeamId(team.teamId)) ?? null;
    if (!fallbackTeam || fallbackTeam.teamId === selectedTeam.teamId) {
      return;
    }
    setActiveManagerTeam(fallbackTeam.teamId, "saved_preference");
    setActiveManagerTeamWarning(
      // Der Training-Zweig ist hier weg: Training/Gebäude schalten nicht mehr um, sie zeigen das
      // fremde Team im Nur-Ansicht-Modus (siehe `managementViews` oben).
      `${selectedTeam.name} war hier nur Ansicht. Für diese Management-Ansicht wurde auf ${fallbackTeam.name} gewechselt.`,
    );
  }, [
    activeView,
    readMeta.readOnly,
    isSelectedTeamManagementLocked,
    managementViews,
    ownerQuickSwitchTeams,
    selectedTeam,
  ]);
  const selectedTeamStrategyProfile = useMemo(
    () => (selectedTeam ? getTeamStrategyProfile(gameState, selectedTeam.teamId) : null),
    [gameState, selectedTeam],
  );
  const activeSaveSummary = useMemo(
    () => saveSummaries.find((save) => save.saveId === activeSaveId) ?? null,
    [activeSaveId, saveSummaries],
  );
  const activeSaveIsInCurrentMode = useMemo(
    () => saveSummaries.some((save) => save.saveId === activeSaveId),
    [activeSaveId, saveSummaries],
  );
  const activeContextMeta = useMemo(
    () => activeSaveSummary?.scenarioMeta ?? gameState.scenarioMeta ?? null,
    [activeSaveSummary, gameState.scenarioMeta],
  );
  const activeSaveTypeLabel = useMemo(
    () =>
      inferSaveTypeLabel({
        saveName: activeSaveSummary?.name ?? activeSaveName,
        saveStatus: activeSaveSummary?.status ?? "active",
      }),
    [activeSaveName, activeSaveSummary],
  );
  const activeScenarioWarning = useMemo(
    () => buildScenarioWarning(activeContextMeta),
    [activeContextMeta],
  );
  const activeContextStatusChips = useMemo(
    () => buildContextStatusChips(activeContextMeta),
    [activeContextMeta],
  );
  const activeViewContextWarning = useMemo(
    () => buildViewContextWarning(activeView, activeContextMeta, gameState.gamePhase ?? "season_active"),
    [activeContextMeta, activeView, gameState.gamePhase],
  );
  const activeViewSourceBadge = useMemo(
    () => getViewSourceBadgeLabel(activeView, activeContextMeta),
    [activeContextMeta, activeView],
  );
  const activeSaveLooksLikeDryRunSmoke = useMemo(() => {
    const normalized = `${activeSaveSummary?.name ?? activeSaveName}`.toLowerCase();
    return normalized.includes("dryrun smoke") || normalized.includes("dry-run smoke") || normalized.includes("whole season dryrun smoke");
  }, [activeSaveName, activeSaveSummary]);
  const currentMatchdayDisplayLabel = useMemo(() => {
    if (typeof gameState.season.currentMatchday === "number" && Number.isFinite(gameState.season.currentMatchday)) {
      return `Spieltag ${gameState.season.currentMatchday}`;
    }
    // Fallback: never surface the raw slug (e.g. "matchday-1") as a user-facing
    // label — extract the trailing number so it still reads "Spieltag N".
    const matchdayId = gameState.matchdayState.matchdayId;
    return spieltagText(matchdayId, "Spieltag");
  }, [gameState.matchdayState.matchdayId, gameState.season.currentMatchday]);
  const {
    gameFlowState,
    gameInboxItems,
    activeTeamInboxItems,
    activeTeamOpenInboxItems,
    activeTeamDecisionInboxItems,
    activeTeamChronicleInboxItems,
    activeTeamDecisionCriticalInboxItems,
    foundationNavAttention,
    focusMatchdayLoop,
    inboxPrimaryTeamItem,
    gameFlowActionStep,
    matchdayAdvanceStep,
    matchdayArenaReadiness,
    matchdayArenaBlockerSummary,
    transferWindowHint,
    flowOverrideInboxItem,
    primaryInboxItem,
    foundationWarningInboxItems,
    acknowledgedFlowStepIds,
    setAcknowledgedFlowStepIds,
    acknowledgeFlowStep,
  } = useFoundationCrossTabGameFlow({
    activeView,
    homeV2Tab,
    inboxGameState,
    gameState,
    activeSaveId,
    activeManagerTeamId,
    effectiveActiveOwnerId,
    teamContextFilter,
    selectedTeamCanManage,
    activeContextMeta,
    activeViewContextWarning,
    activeManagerTeamWarning,
    resolvePreviewFeed,
    shouldBuildGameInbox,
  });
  const activeTeamCriticalInboxItems = activeTeamDecisionCriticalInboxItems;
  const activeManagerMatchdayReady = matchdayArenaBlockerSummary.isArenaReady;
  const activeManagerArenaBlockerReason = matchdayArenaBlockerSummary.primaryReason as typeof matchdayArenaReadiness.blocker;
  const activeManagerArenaGapDetail = matchdayArenaBlockerSummary.detail;
  const resolveLineupIssueTeamId = (preferredTeamId?: string | null) =>
    resolveFoundationLineupIssueTeamId({
      gameState,
      resolvePreviewFeed,
      managerTeamOptions,
      resolvedTeamControlSettings,
      preferredTeamId,
    });
  const navigateToGameFlowStep = (targetView: GameFlowView, teamId?: string | null, targetPanel?: string | null) => {
    // Auf-/Abstiegs-Playoff: Arena und Ergebnis liegen als eigener Spieltag über der Seite.
    if (targetPanel === "playoff") {
      if (teamId && teamId !== activeManagerTeamId) setActiveManagerTeam(teamId, "manual_select");
      setPlayoffAnsichtOffen(true);
      setShowGameFlowPanel(false);
      return;
    }
    if (targetView === "hq") {
      navigateHomeTab("office");
      setShowGameFlowPanel(false);
      return;
    }
    const navigationTeamId = targetView === "lineup" ? resolveLineupIssueTeamId(teamId) : teamId;
    if (navigationTeamId && navigationTeamId !== activeManagerTeamId) {
      setActiveManagerTeam(navigationTeamId, "manual_select");
    }
    if (targetView === "lineup") {
      setLineupFocusRequestKey(`lineup-${navigationTeamId ?? activeManagerTeamId ?? "team"}-${Date.now()}`);
      setLineupDraftBoardView("lineup");
    }
    if (targetPanel === "season-briefing") {
      setFoundationView("homeV2", setActiveView);
      setShowGameFlowPanel(false);
      // Ausdruecklich angewaehlt: auch nach „Spaeter“ wieder oeffnen, sonst tut „Weiter: Saisonbriefing“ nichts.
      seasonBriefingDismissedRef.current.delete(buildSeasonBriefingDismissKey(activeSaveId, gameState.season.id));
      clearSeasonBriefingDismissedFromStorage(activeSaveId, gameState.season.id);
      openSeasonBriefingPanel();
      scrollToFoundationTarget("foundation-home-v2");
      return;
    }
    if (targetPanel === "captain-picker") {
      // Kapitänswahl ist jetzt im Kader-Tab eingebettet (wie die AI-Teams); mit Kapitaens-Profil (07.12.) fuehrt der Weg auf den Reiter „Kapitän“.
      setSelectedTeamDetailTab(kapitaensProfilAktiv(gameState) ? "kapitaen" : "roster");
      setFoundationView(resolveFoundationViewTarget("teams"), setActiveView);
      setShowGameFlowPanel(false);
      scrollToFoundationTarget("foundation-teams-captain-picker");
      return;
    }
    if (targetPanel === "saisonstart-verein" || targetPanel === "saisonstart-mannschaft") {
      const zielTeamId = teamId ?? activeManagerTeamId;
      if (zielTeamId && zielTeamId !== activeManagerTeamId) setActiveManagerTeam(zielTeamId, "manual_select");
      fordereSeitenReiterAn("saisonstart", targetPanel === "saisonstart-verein" ? "verein" : "mannschaft");
      return;
    }
    if (targetPanel === "botschafter") {
      fordereSeitenReiterAn("marketing", "botschafter");
      setFoundationView("marketing", setActiveView, { push: true });
      return;
    }
    if (targetPanel === "sponsor-choice") {
      openPrizeFinanceView({ push: false });
      setShowGameFlowPanel(false);
      return;
    }
    if (targetPanel === "board-objectives") {
      navigateHomeTab("office");
      fordereOfficeReiterAn("vorstand");
      setShowGameFlowPanel(false);
      return;
    }
    if (targetView === "teams") {
      if (targetPanel === "contracts") {
        setSelectedTeamDetailTab("contracts");
      } else {
        setSelectedTeamDetailTab("roster");
      }
    }
    const resolvedView = resolveFoundationViewTarget(targetView as FoundationView);
    if (resolvedView === "marketV2") {
      setMarketFocusPlayerId(null);
    }
    if (resolvedView === "prize") {
      navigateToPrizeFinanceViewFromRouting(targetPanel, false);
      setShowGameFlowPanel(false);
      return;
    }
    setFoundationView(resolvedView, setActiveView);
    setShowGameFlowPanel(false);
    scrollToFoundationTarget(
      resolveFoundationPanelScrollTarget({
        targetView: resolvedView,
        panel: targetPanel,
      }),
    );
  };
  // Friction fix (Generalprobe #2): "Dein Team wählen" lives under Team-Settings
  // → "Spielmodus & KI", not the default tab, and nothing routed a fresh player
  // there. Deep-links straight into that sub-tab via `?view=teamSettings&tab=control`
  // (read on mount by FoundationTeamSettingsNewLook), used by the HQ CTA below.
  const navigateToTeamPicker = () => {
    setFoundationView("teamSettings", setActiveView, { push: true });
    syncFoundationViewInUrl("teamSettings", "control", null, { push: false });
  };
  const updateNewGameFlowStepStatus = (stepId: NewGameFlowStepId, status: NewGameFlowStepStatus) => {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    const now = new Date().toISOString();
    skipNextFullPersistCountRef.current += 1;
    void persistNewGameFlowStepStatus(stepId, status).catch((error) => {
      console.error(error);
      skipNextFullPersistCountRef.current = Math.max(0, skipNextFullPersistCountRef.current - 1);
    });
    // KOOP: dieselbe Kernlogik wie der Server-Route-Zweig fuer Raum-Teilnehmer (siehe
    // `applyNewGameFlowStepUpdate`), damit optimistischer Client-Zustand und Server-Antwort nie
    // auseinanderlaufen. Ohne Raum (`roomContext` null) verhaelt sich das exakt wie vorher: das
    // TOP-LEVEL-Objekt wird geschrieben, `active`/`dismissed` korrekt aus `isHandled` berechnet.
    setGameState((current) => ({
      ...current,
      seasonState: {
        ...current.seasonState,
        newGameFlow: applyNewGameFlowStepUpdate({
          previous: current.seasonState.newGameFlow,
          participantId: raumKontextJetzt()?.participantId ?? null,
          stepId,
          status,
          selectedTeamId,
          stepIds: SEASON_SETUP_STEP_IDS,
          now,
        }),
      },
    }));
  };
  useEffect(() => {
    // KOOP: die EIGENE Sicht (`activeNewGameFlow`), nicht das geteilte Top-Level-Objekt — sonst
    // gilt ein von Chris' Sitzung ausgeloester Auto-Abschluss faelschlich auch fuer Franky.
    const flow = activeNewGameFlow;
    const selectedFlowTeamId = resolveFoundationTeamId(
      gameState.teams,
      flow?.selectedTeamId ?? selectedTeamId ?? activeManagerTeamId,
    );
    const teamConfirmStatus = flow?.steps?.find((step) => step.stepId === "team_confirm")?.status ?? "open";
    if (
      readMeta.source !== "sqlite" ||
      readMeta.readOnly ||
      !flow?.active ||
      !selectedFlowTeamId ||
      teamConfirmStatus !== "open"
    ) {
      return;
    }

    updateNewGameFlowStepStatus("team_confirm", "completed");
  }, [
    activeManagerTeamId,
    activeNewGameFlow,
    gameState.teams,
    readMeta.readOnly,
    readMeta.source,
    selectedTeamId,
  ]);
  useEffect(() => {
    const flow = activeNewGameFlow;
    const trainingStepStatus = flow?.steps?.find((step) => step.stepId === "training_facilities")?.status ?? "open";
    const selectedTeamRosterIds = new Set(
      gameState.rosters.filter((entry) => entry.teamId === activeManagerTeamId).map((entry) => entry.playerId),
    );
    const anyPlayerHasTrainingMode = gameState.players.some(
      (player) => selectedTeamRosterIds.has(player.id) && player.trainingMode != null,
    );
    if (
      readMeta.source !== "sqlite" ||
      readMeta.readOnly ||
      !flow?.active ||
      trainingStepStatus !== "open" ||
      (activeView !== "trainingV2" && activeView !== "trainingCompact" && activeView !== "training") ||
      !anyPlayerHasTrainingMode
    ) {
      return;
    }

    updateNewGameFlowStepStatus("training_facilities", "completed");
  }, [
    activeManagerTeamId,
    activeNewGameFlow,
    activeView,
    gameState.players,
    gameState.rosters,
    readMeta.readOnly,
    readMeta.source,
  ]);
  useEffect(() => {
    const flow = activeNewGameFlow;
    if (readMeta.source !== "sqlite" || readMeta.readOnly || !flow?.active || flow.dismissed || !activeManagerTeamId) {
      return;
    }

    const storedStatusById = new Map((flow.steps ?? []).map((step) => [step.stepId, step.status] as const));
    const rosterCount = gameState.rosters.filter((entry) => entry.teamId === activeManagerTeamId).length;
    const targetRosterCount = Math.max(
      10,
      Math.min(12, gameState.teams.find((team) => team.teamId === activeManagerTeamId)?.rosterLimit ?? 12),
    );
    const hasTransfers = gameState.transferHistory.some(
      (transfer) =>
        transfer.seasonId === gameState.season.id &&
        (transfer.toTeamId === activeManagerTeamId || transfer.fromTeamId === activeManagerTeamId),
    );

    if (storedStatusById.get("roster_review") === "open" && rosterCount > 0) {
      updateNewGameFlowStepStatus("roster_review", "completed");
    }
    if (storedStatusById.get("first_transfers") === "open" && hasTransfers) {
      updateNewGameFlowStepStatus("first_transfers", "completed");
    }
    if (storedStatusById.get("fill_roster") === "open" && rosterCount >= targetRosterCount) {
      updateNewGameFlowStepStatus("fill_roster", "completed");
    }
  }, [
    activeManagerTeamId,
    activeNewGameFlow,
    gameState.rosters,
    gameState.season.id,
    gameState.transferHistory,
    gameState.teams,
    readMeta.readOnly,
    readMeta.source,
  ]);
  const dismissNewGameFlow = () => {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    // KOOP: siehe `updateNewGameFlowStepStatus` — ohne Raum (`roomContext` null) exakt das alte
    // Verhalten (Top-Level-Objekt). `dismissNewGameFlow` selbst ist aktuell an keine sichtbare
    // Aktion angebunden (siehe Bericht), die Trennung wird trotzdem konsistent gehalten.
    const now = new Date().toISOString();
    const participantId = roomContext?.participantId ?? null;
    setGameState((current) => {
      const sharedPrevious = current.seasonState.newGameFlow ?? { active: true, steps: [] };
      const scopedPrevious = resolveScopedNewGameFlow(sharedPrevious, participantId) ?? { active: true, steps: [] };
      const nextScoped = {
        ...scopedPrevious,
        active: false,
        dismissed: true,
        selectedTeamId: selectedTeamId ?? scopedPrevious.selectedTeamId ?? null,
        updatedAt: now,
      };
      return {
        ...current,
        seasonState: {
          ...current.seasonState,
          newGameFlow: participantId
            ? { ...sharedPrevious, byParticipant: { ...sharedPrevious.byParticipant, [participantId]: nextScoped } }
            : nextScoped,
        },
      };
    });
  };
  const navigateSeasonSetupStep = (stepId: NewGameFlowStepId) => {
    const targetTeamId =
      resolveFoundationTeamId(gameState.teams, activeNewGameFlow?.selectedTeamId ?? selectedTeamId ?? activeManagerTeamId) ??
      activeManagerTeamId;
    if (targetTeamId && targetTeamId !== activeManagerTeamId) {
      setActiveManagerTeam(targetTeamId, "manual_select");
    }

    if (stepId === "season_intro") {
      const briefingKey = buildSeasonBriefingDismissKey(activeSaveId, gameState.season.id);
      seasonBriefingDismissedRef.current.delete(briefingKey);
      clearSeasonBriefingDismissedFromStorage(activeSaveId, gameState.season.id);
      seasonBriefingAutoOpenedRef.current = null;
      setFoundationView("homeV2", setActiveView);
      openSeasonBriefingPanel();
      scrollToFoundationTarget("foundation-home-v2");
      return;
    }

    if (stepId === "team_confirm") {
      setFoundationView("homeV2", setActiveView);
      scrollToFoundationTarget("foundation-home-v2");
      return;
    }

    if (stepId === "roster_review") {
      setSelectedTeamDetailTab("roster");
      setFoundationView("teams", setActiveView);
      scrollToFoundationTarget("team-focus-roster");
      return;
    }

    if (stepId === "appoint_captain") {
      setSelectedTeamDetailTab(kapitaensProfilAktiv(gameState) ? "kapitaen" : "roster");
      setFoundationView("teams", setActiveView);
      scrollToFoundationTarget("foundation-teams-captain-picker");
      return;
    }

    if (stepId === "first_transfers" || stepId === "fill_roster") {
      const targetTeam = gameState.teams.find((team) => team.teamId === targetTeamId) ?? selectedTeam;
      const cashBudget = Math.max(12, Math.min(150, Math.floor(((targetTeam?.cash ?? 40) * 0.65))));
      setMarketTeamId(targetTeamId);
      setMarketSearch("");
      setMarketClassFilter("ALL");
      setMarketRaceFilter("ALL");
      setMarketSubclassFilter("ALL");
      setMarketAlignmentFilter("ALL");
      setMarketGenderFilter("ALL");
      setMarketPositiveTraitFilter("ALL");
      setMarketNegativeTraitFilter("ALL");
      setMarketBracketFilter("ALL");
      setMarketMaxValue(cashBudget);
      marketValueFilterManualRef.current = true;
      setMarketMaxSalary(40);
      setMarketMinRatio(stepId === "first_transfers" ? 3 : 2);
      setMarketMinPow(1);
      setMarketMinSpe(1);
      setMarketMinMen(1);
      setMarketMinSoc(1);
      setMarketShowAutoAnalysis(true);
      setFoundationView("marketV2", setActiveView);
      scrollToFoundationTarget("transfer-market");
      return;
    }

    if (stepId === "training_facilities") {
      setFoundationView("scoutingCenterV2", setActiveView);
      scrollToFoundationTarget("foundation-scouting-hub-v2");
      return;
    }

    if (stepId === "choose_sponsor") {
      openPrizeFinanceView();
      return;
    }

    navigateToGameFlowStep("lineup", targetTeamId);
  };
  /**
   * Rote Pflicht-Meldung (Verletzung/Sperre, 16.12.): die Leertaste führt in die Inbox, genau zu dieser Meldung (dort gilt sie mit dem Öffnen als gelesen).
   * Der Knopf in der Meldung („Zur Einsatzliste“) geht weiter den normalen Weg über `navigateToInboxItem`.
   */
  const oeffnePostfachBeiMeldung = (item: GameInboxItem) => {
    const itemTeamId = item.teamId ?? (typeof item.targetParams.team === "string" ? item.targetParams.team : null);
    if (itemTeamId && itemTeamId !== activeManagerTeamId) {
      setActiveManagerTeam(itemTeamId, "manual_select");
    }
    setzePostfachFokus(item.itemId);
    setFoundationView("inboxV2", setActiveView);
    setShowGameFlowPanel(false);
  };
  const navigateToInboxItem = (item: GameInboxItem) => {
    const targetView = normalizeInboxTargetView(item.targetView);
    const itemTeamId = item.teamId ?? (typeof item.targetParams.team === "string" ? item.targetParams.team : null);
    const navigationTeamId =
      targetView === "lineup" && (item.source === "lineup_drafts" || item.title.toLowerCase().includes("lineup"))
        ? resolveLineupIssueTeamId(itemTeamId)
        : itemTeamId;
    if (navigationTeamId && navigationTeamId !== activeManagerTeamId) {
      setActiveManagerTeam(navigationTeamId, "manual_select");
    }
    if (targetView === "klubAkte") merkeKlubAkteWahl(typeof item.targetParams.gegen === "string" ? item.targetParams.gegen : null);
    const panel = typeof item.targetParams.panel === "string" ? item.targetParams.panel : null;
    if (panel === "board-objectives") {
      // Die Vorstandsziele stehen im Office, nicht im Kader (Rundgang 3, W11); die Meldungstexte bleiben unberührt.
      navigateHomeTab("office");
      fordereOfficeReiterAn("vorstand");
      setShowGameFlowPanel(false);
      return;
    }
    if (panel === "sponsor-choice") {
      // Sponsor-Meldungen ("Termin beantworten", "Sponsor wählen", ...) gehören auf die Sponsorenseite, nicht auf die Teamseite (Spieltest 22.12.).
      if (navigationTeamId) setSelectedTeamId(navigationTeamId);
      openPrizeFinanceView({ push: true });
      setShowGameFlowPanel(false);
      return;
    }
    if (targetView === "lineup") {
      setLineupFocusRequestKey(`lineup-${navigationTeamId ?? activeManagerTeamId ?? "team"}-${Date.now()}`);
      setLineupDraftBoardView("lineup");
    }
    const focusPlayerId =
      item.playerId ??
      (typeof item.targetParams.player === "string" ? item.targetParams.player : null);
    if (targetView === "teams") {
      // Die Meldung meint ihr Team, auch wenn zuletzt ein fremdes angesehen wurde.
      if (navigationTeamId) setSelectedTeamId(navigationTeamId);
      if (panel === "contracts") {
        setSelectedTeamDetailTab("contracts");
      } else if (panel === "captain-picker" && kapitaensProfilAktiv(gameState)) {
        setSelectedTeamDetailTab("kapitaen");
      } else {
        setSelectedTeamDetailTab("roster");
      }
    }
    const resolvedView = resolveFoundationViewTarget(targetView);
    if (resolvedView === "marketV2" && focusPlayerId) {
      setMarketFocusPlayerId(focusPlayerId);
    } else if (resolvedView === "marketV2") {
      setMarketFocusPlayerId(null);
    }
    if (resolvedView === "playerProfile" && focusPlayerId) {
      setShowGameFlowPanel(false);
      // Meldungen dürfen einen Reiter der Akte nennen (Leiden: Karriere mit der Gesundheit).
      const reiter = item.targetParams.tab === "career" ? ("career" as const) : undefined;
      void openPlayerProfileById(focusPlayerId, null, { push: true, ...(reiter ? { tab: reiter } : {}) });
      return;
    }
    if (resolvedView === "prize") {
      navigateToPrizeFinanceViewFromRouting(panel, false);
      setShowGameFlowPanel(false);
      return;
    }
    // Transfer-Bilanz (07.12.): Office-Reiter direkt oeffnen.
    if (resolvedView === "homeV2" && panel === "transfer-bilanz") {
      setHomeV2Tab("office");
      fordereOfficeReiterAn("transfer");
    }
    setFoundationView(resolvedView, setActiveView);
    setShowGameFlowPanel(false);
    scrollToFoundationTarget(
      resolveFoundationPanelScrollTarget({
        targetView: resolvedView,
        panel,
      }),
    );
  };
  /** Transfer-Bilanz (07.12.): die Knoepfe der Detailkarte (Spielerprofil, Einsatzliste, Verkaufen) fuer das aktive Team. */
  const oeffneTransferBilanzSpieler = (aktion: "profil" | "einsatzliste" | "verkaufen", playerId: string) => {
    if (aktion === "profil") {
      void openPlayerProfileById(playerId, null, { push: true });
      return;
    }
    if (aktion === "einsatzliste") {
      setFoundationView("lineup", setActiveView, { push: true });
      return;
    }
    const verkaufsTeamId = activeManagerTeamId;
    const subjekt = verkaufsTeamId ? resolveSellSubjectFromPlayerId(playerId, verkaufsTeamId) : null;
    if (subjekt && verkaufsTeamId) void openMarketSellModal(subjekt, verkaufsTeamId);
  };
  /* Ebenfalls eine wortgleiche Kopie aus `foundation-global-next-actions.ts` — siehe unten. */
  const updateInboxItemStatus = createUpdateInboxItemStatus({
    readMeta,
    showReadOnlyNotice,
    gameState,
    setGameState,
    activeSaveId,
    persistLocalGameStateImmediately,
  });
  /**
   * EINE RECHENSTELLE FUER DIE WEITER-LEISTE — vorher zwei.
   *
   * Hier stand eine wortgleiche Kopie von `deriveGlobalNextUi`
   * (`foundation-global-next-actions.ts`): dieselben verschachtelten Bedingungen, dieselben
   * Texte, Zeile fuer Zeile. Nur importierte das Modul niemand — es wurde ausschliesslich als
   * TEXT von `tests/game-inbox-ui-contract.test.ts` gelesen. Wer dort etwas reparierte, aenderte
   * am Spiel nichts, und der Vertragstest blieb gruen.
   *
   * Jetzt zieht die Leiste ihre Beschriftung aus der Funktion, und die Funktion ist damit
   * pruefbar (`tests/weiter-leiste-beschriftung.test.ts`) statt nur lesbar.
   */
  const weiterLeisteOhneBriefe = deriveGlobalNextUi({
    primaryInboxItem,
    gameFlowActionStep,
    cockpitBusyKey,
    seasonTransitionBusy,
    matchdayArenaBlockerSummary,
    transferWindowHint,
  });
  // EREIGNISSE (22.12., Chris): offene Pflicht-Briefe (Welt) eigener Teams sperren „Weiter“. Nur beim Manager selbst: delegierte Bereiche sind
  // schon beantwortet, andere Manager halten niemanden auf; schreibgeschützt sperrt nichts (dort kann niemand antworten).
  const offenePflichtBriefeEigen =
    readMeta.readOnly || readMeta.source === "prisma"
      ? []
      : offenePflichtBriefe(gameState, gameState.teams.filter((team) => canManageTeamId(team.teamId)).map((team) => team.teamId))
          .filter((brief) => !istFremderSpieler(gameState, brief.teamId, brief.spielerId))
          .sort((a, b) => Number(b.teamId === activeManagerTeamId) - Number(a.teamId === activeManagerTeamId));
  const oeffnePflichtBrief = (brief: (typeof offenePflichtBriefeEigen)[number]) => {
    if (brief.teamId !== activeManagerTeamId) {
      setActiveManagerTeam(brief.teamId, "manual_select");
    }
    setzePostfachFokus(`ereignis:${brief.id}`);
    setFoundationView("inboxV2", setActiveView);
    setShowGameFlowPanel(false);
  };
  // ROTE BRIEFE (02.01.): Frist endet mit diesem Spieltag. Sie halten „Weiter“ wie ein Pflicht-Brief auf und öffnen sich im Postfach.
  const haltendeBriefeEigen =
    readMeta.readOnly || readMeta.source === "prisma"
      ? []
      : gameInboxItems.filter((item) => istHaltenderBrief(item) && item.teamId != null && canManageTeamId(item.teamId));
  const oeffneHaltendenBrief = (): boolean => {
    if (offenePflichtBriefeEigen[0]) {
      oeffnePflichtBrief(offenePflichtBriefeEigen[0]);
      return true;
    }
    // Arena und Taktik bauen die Meldungen nicht mit (Tempo): dann erst beim Druecken rechnen.
    const halter =
      haltendeBriefeEigen[0] ??
      (gameInboxItems.length > 0 || readMeta.readOnly || readMeta.source === "prisma"
        ? undefined
        : markiereRoteBriefe(
            buildGameInboxItems({ gameState, saveId: activeSaveId, activeTeamId: activeManagerTeamId, activeOwnerId: effectiveActiveOwnerId, hostMode: false, gameFlowState }),
            gameState,
          ).find((item) => istHaltenderBrief(item) && item.teamId != null && canManageTeamId(item.teamId)));
    if (halter) {
      oeffnePostfachBeiMeldung(halter);
      return true;
    }
    return false;
  };
  const pflichtAnzahl = offenePflichtBriefeEigen.length + haltendeBriefeEigen.length;
  // Dieselbe Zaehlung wie die Kachel „Hält auf“ im Postfach (02.01.): alle haltenden Briefe, die Aufstellung eigens genannt.
  const haelt = gameInboxItems.filter((item) => item.status === "open" && item.teamId === activeManagerTeamId && haeltSpieltagAuf(item));
  const haltendeBriefIds = new Set([
    ...offenePflichtBriefeEigen.map((brief) => `ereignis:${brief.id}`),
    ...haltendeBriefeEigen.map((item) => item.itemId),
    ...haelt.filter((item) => item.source !== "lineup_drafts").map((item) => item.itemId),
  ]);
  const { globalNextDisabled, globalNextLabel, globalNextTitle, globalNextStatusClass } = pflichtAnzahl
    ? {
        globalNextDisabled: false,
        globalNextLabel: `Gesperrt · ${haltendeBriefIds.size} Brief${haltendeBriefIds.size === 1 ? "" : "e"}${haelt.some((item) => item.source === "lineup_drafts") ? " und die Aufstellung" : ""}`,
        globalNextTitle: "Leertaste springt zum Brief",
        globalNextStatusClass: "is-blocked",
      }
    : weiterLeisteOhneBriefe;
  // Eine Stelle für „Weiter“ UND „öffnen ›“ in der Ablauf-Liste (Chris, 24.12.): der Schritt hat keine eigene Seite, also schließt
  // auch „öffnen“ ihn ab. Nach einem Liga-Draft erledigt das schon der Server (`schliesseTransfersNachDraftAb`).
  const schliesseTransfersAb = async (schrittTeamId: string | null | undefined, weiterspringen = true) => {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    const teamId = schrittTeamId ?? activeManagerTeamId;
    if (!activeSaveId || activeSaveId === "loading-save" || !teamId) {
      setShowGameFlowPanel(true);
      return;
    }
    setCockpitBusyKey("finalize-transfers");
    try {
      const params = appendRoomContextToParams(
        new URLSearchParams({
          saveId: activeSaveId,
          seasonId: gameState.season.id,
          matchdayId: gameState.matchdayState.matchdayId,
          teamId,
        }),
        roomContext,
      );
      const response = await fetch(`/api/lineups/legacy/finalize-transfers?${params.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(withRoomContextBody({}, roomContext)),
      });
      if (!response.ok) {
        /**
         * BEFUND F10 (Aufgabe #44): hier wurde die Ablehnung stillschweigend geschluckt — es
         * ging nur das Flow-Panel auf, und das zeigt, DASS etwas offen ist, nicht warum.
         *
         * Nachgemessen, nicht vermutet: `finalize-transfers` autorisierte mit der Aktion
         * `formcards_season_regenerate`, und die steht in `HOST_LEVEL_ACTIONS`
         * (lib/room/server-authoritative-write-guard.ts). Im Raum hiess das fuer JEDEN ausser
         * dem Host: 403 `host_only_action` — der Knopf tat fuer den Gast also zuverlaessig
         * nichts und sagte auch nichts. Der Grund wird seitdem benannt (dieselbe Tabelle wie F9);
         * das Flow-Panel geht weiterhin auf, damit der Kontext sichtbar bleibt.
         *
         * INZWISCHEN IST AUCH DIE SACHE BEHOBEN, nicht nur die Meldung: die Route autorisiert
         * jetzt mit der team-bezogenen Klasse `formcards` (Begruendung dort). Der Gast kommt
         * damit durch seinen eigenen `finalize_transfers`-Schritt. Diese Fehlerbehandlung bleibt
         * trotzdem stehen — sie faengt jede ANDERE Ablehnung ab (kein Besitz am Team, offline,
         * fehlender Raum), und die gibt es weiterhin.
         */
        const payload = (await response.json().catch(() => ({}))) as { error?: string; errors?: string[] };
        const grund =
          formatRoomWriteErrorCode(payload.error ?? payload.errors?.[0]) ??
          `Die Route hat mit Status ${response.status} abgelehnt.`;
        setFoundationActionFeedback({
          tone: "warning",
          title: "Transfers nicht finalisiert",
          detail: grund,
        });
        setShowGameFlowPanel(true);
        return;
      }
      // Re-hydrate gameState.seasonState (incl. formCards) for the already-active
      // save without disrupting the current view -- loadSave() only clears
      // save-scoped feeds / caches when switching to a *different* saveId, so
      // calling it with the current activeSaveId is a light, in-place refresh.
      await loadSave(activeSaveId);
      acknowledgeFlowStep("finalize_transfers");
      if (!weiterspringen) return;
      // Chris, 07.12.: nach den Transfers erst Gebaeude, dann Training, dann Taktik. `gameState` ist hier noch der
      // Stand vor dem Finalisieren; `ersterSchrittNachTransfers` nimmt „finalisiert" an. Der Schritt gilt mit dem
      // Hinspringen als gesehen, das naechste „Weiter" zeigt dann den folgenden. Nichts offen: wie bisher zur Taktik.
      const folgeSchritt = ersterSchrittNachTransfers(gameState, teamId);
      if (folgeSchritt) {
        acknowledgeFlowStep(folgeSchritt.stepId);
        navigateToGameFlowStep(folgeSchritt.targetView, folgeSchritt.teamId, folgeSchritt.targetPanel);
      } else {
        navigateToGameFlowStep("lineup", resolveLineupIssueTeamId(teamId));
      }
    } catch (error) {
      console.error(error);
      setShowGameFlowPanel(true);
    } finally {
      setCockpitBusyKey(null);
    }
  };
  /** Auf der Startseite mit Kalender hält nur Dringendes „Weiter“ auf; alles andere sind Karten, die man liegen lassen kann. */
  const inboxDringend = (item: GameInboxItem | null | undefined) =>
    item && (item.severity === "critical" || item.itemId.startsWith("lineup_missing:")) ? item : null;
  const triggerGlobalNext = async (opt?: { nurDringend?: boolean }) => {
    // `onClick` reicht auch Maus-Ereignisse herein: nur der ausdrückliche Schalter zählt.
    const inboxZuerst = opt?.nurDringend === true ? inboxDringend(primaryInboxItem) : primaryInboxItem;
    // Nach Ergebnis und Podium fuehrt „Weiter“ zuerst auf die Startseite (Chris, 02.01.), auch wenn dort Briefe offen sind.
    if (activeView === "nachDemSpieltag") {
      landeAufHome();
      return;
    }
    if (oeffneHaltendenBrief()) return;
    // Chris, 24.12.: nach dem Draft schließen sich die Transfers von selbst. Spielstände, die schon am offenen Schritt stehen, lösen ihn
    // beim nächsten „Weiter“ mit, auch wenn der Knopf gerade woanders hinführt („Taktik öffnen“). Spätere Saisons bleiben beim Klick.
    const offenNachDraft = gameFlowState.steps.find(
      (schritt) => schritt.stepId === "finalize_transfers" && schritt.status === "ready" && schritt.warnings.includes("transfers_finalize_pending"),
    );
    if (offenNachDraft && !readMeta.readOnly && ligaDraftDieserSaisonFertig(gameState) && (gameFlowActionStep.stepId !== "finalize_transfers" || inboxZuerst)) {
      await schliesseTransfersAb(offenNachDraft.teamId, false);
    }
    // „Disziplin 2 spielen“ in der schon offenen Arena: die Ansicht ist dieselbe, also wechselt die Arena selbst die Disziplin.
    if (activeView === "matchdayArena" && gameFlowActionStep.stepId === "review_matchday_results" && globalNextLabel.includes("Disziplin 2")) {
      window.dispatchEvent(new Event(ARENA_ZWEITE_DISZIPLIN_EREIGNIS));
    }
    if (activeView === "matchdayArena" && !activeManagerMatchdayReady) {
      const lineupInboxItem =
        inboxZuerst?.itemId.startsWith("lineup_missing:") ? inboxZuerst : null;
      if (lineupInboxItem) {
        navigateToInboxItem(lineupInboxItem);
      } else {
        navigateToGameFlowStep("lineup", resolveLineupIssueTeamId(activeManagerTeamId));
      }
      return;
    }
    if (
      activeView === "lineup" &&
      canJumpToArenaAfterLineupSave({
        // Im Online-Spiel steuern beide Spieler mehrere Teams und die Arena zeigt
        // den Spieltag ALLER. Wer als Erster speicherte, landete sonst in einer
        // Arena, deren Aufstellungen noch unvollstaendig sind — und saehe
        // Ergebnisse, bevor der Mitspieler gesetzt hat. Solo bleibt es beim
        // eigenen Team.
        isOnlineGame: isOnlineSaveMode(activeSaveGameMode),
        activeTeamReady: activeManagerMatchdayReady,
        teams: buildMatchdayReadinessTeamsFromState({
          teams: gameState.teams,
          controlModeByTeamId: resolvedTeamControlSettings,
          lineupDrafts: gameState.seasonState.lineupDrafts,
          seasonId: gameState.season.id,
          matchdayId: gameState.matchdayState.matchdayId,
        }),
      }) &&
      !homeNextMatchdayStatus.resultAvailable &&
      inboxZuerst?.itemId.startsWith("lineup_missing:")
    ) {
      setFoundationView("matchdayArena", setActiveView);
      return;
    }
    if (inboxZuerst) {
      navigateToInboxItem(inboxZuerst);
      return;
    }
    if (globalNextDisabled) {
      setShowGameFlowPanel(true);
      return;
    }
    /**
     * Das globale "Weiter" schliesst denselben Spieltag ab wie der Knopf in der Arena — es lief
     * aber an dem Weg vorbei, den die Arena nimmt. Drei Unterschiede, alle drei sichtbar:
     *
     * 1. Es fragte roh `status === "ready"` ab. Der Schritt steht auf "warning", sobald das Board
     *    gerissene Saisonziele meldet — eine Mitteilung, kein Hindernis, der Spieltag ist in beiden
     *    Faellen identisch gewertet. Der Arena-Knopf ist laengst auf `canAdvanceMatchdayFromStep`
     *    umgestellt; hier stand die alte Abfrage noch, und ein Team mit gerissenen Zielen kam ueber
     *    diesen Weg nicht weiter.
     * 2. Es rief `runCockpitMatchdayAdvance` direkt auf, also OHNE das Lebenszeichen beim Klick und
     *    ohne die Ablehnungsgruende, die `finishMatchdayAndAdvance` aus beiden Ablagen der Route
     *    zusammentraegt. Es blieb das Flow-Panel — das zeigt, DASS etwas offen ist, nicht warum der
     *    Wechsel abgelehnt wurde.
     * 3. Es sprang danach nicht weiter, der Arena-Knopf schon. Derselbe Abschluss
     *    liess einen also je nach angeklicktem Knopf woanders stehen.
     *
     * (Ein zweites `canAdvanceMatchdayFromStep` liegt in `foundation-global-next-actions.ts` — das
     * Modul importiert allerdings niemand, es wird nur als Text von einem Contract-Test gelesen.)
     */
    if (canAdvanceMatchdayFromStep(gameFlowActionStep)) {
      // Haken raeumen, Rueckmeldung und Sprung auf Home macht der Wrapper.
      const result = await finishMatchdayAndAdvance();
      if (!result?.applied) {
        setShowGameFlowPanel(true);
      }
      return;
    }
    if (gameFlowActionStep.stepId === "finalize_transfers" && gameFlowActionStep.status === "ready") {
      await schliesseTransfersAb(gameFlowActionStep.teamId);
      return;
    }
    if (gameFlowActionStep.stepId === "scouting_facilities") {
      updateNewGameFlowStepStatus("training_facilities", "completed");
    }
    navigateToGameFlowStep(gameFlowActionStep.targetView, gameFlowActionStep.teamId, gameFlowActionStep.targetPanel);
    acknowledgeFlowStep(gameFlowActionStep.stepId);
  };
  /** Der Weiter-Knopf der Kalender-Startseite: wie der globale, nur ohne die liegengelassenen Meldungen. */
  const weiterImKalender = {
    ...(pflichtAnzahl || inboxDringend(primaryInboxItem) === primaryInboxItem
      ? { globalNextDisabled, globalNextLabel, globalNextTitle, globalNextStatusClass }
      : deriveGlobalNextUi({ primaryInboxItem: inboxDringend(primaryInboxItem), gameFlowActionStep, cockpitBusyKey, seasonTransitionBusy, matchdayArenaBlockerSummary, transferWindowHint })),
    pflicht: pflichtAnzahl > 0 || inboxDringend(primaryInboxItem) != null,
    ausloesen: () => void triggerGlobalNext({ nurDringend: true }),
  };
  const closeCommandPalette = () => {
    setShowCommandPalette(false);
    setCommandSearch("");
  };

  const openFoundationViewCommand = (view: FoundationView) => {
    if (view === "hq") {
      navigateHomeTab("office");
      return;
    }
    const targetView = resolveFoundationViewTarget(view);
    if (targetView === "prize") {
      // "sponsors", nicht "prize": Preisgeld wird nicht mehr ausgezahlt, und der Umschalter
      // zwischen beiden Unteransichten ist entfernt (FoundationShellRouterBody.tsx, activeView
      // === "prize"). Wer hier auf der Zahlen-Ansicht landete, kam nicht mehr zur
      // Sponsorenuebersicht zurueck — genau das wurde gemeldet.
      openPrizeFinanceView();
      return;
    }
    if (targetView === "homeV2") {
      setHomeV2Tab("overview");
      syncFoundationViewInUrl("homeV2");
    }
    setFoundationView(targetView, setActiveView);
    scrollToFoundationTarget(getFoundationViewScrollTarget(targetView));
  };

  const openEncyclopediaEntry = (termOrId: string) => {
    const entry = getGameEncyclopediaEntry(termOrId) ?? GAME_ENCYCLOPEDIA_ENTRIES.find((item) => item.id === termOrId);
    setSelectedEncyclopediaEntryId(entry?.id ?? "ovr");
    setFoundationView("encyclopedia", setActiveView);
    scrollToFoundationTarget("foundation-encyclopedia");
  };

  /** Ein Treffer der Suche: Seite öffnen wie im Menü, dann den Reiter (`suche-ziele.ts`). */
  const oeffneSuchZiel = (ziel: SucheOeffnen) => {
    if (ziel.art === "seite") {
      openFoundationViewCommand(ziel.view);
    } else if (ziel.art === "taktik") {
      openFoundationViewCommand("lineup");
      const reiter = ziel.reiter === "formBilanz" ? "formBilanz" : "lineup";
      setLineupDraftBoardView(reiter);
      syncFoundationViewInUrl("lineup", reiter === "formBilanz" ? "formbilanz" : "lineup");
    } else if (ziel.art === "scouting") {
      openFoundationViewCommand("scoutingCenterV2");
      setScoutingCenterTab(ziel.reiter as typeof scoutingCenterTab);
      syncFoundationViewInUrl("scoutingCenterV2", ziel.reiter);
    } else {
      openFoundationViewCommand("teams");
      setSelectedTeamDetailTab(ziel.reiter as typeof selectedTeamDetailTab);
      syncFoundationViewInUrl("teams", ziel.reiter);
    }
    if (ziel.art === "seite" || ziel.art === "scouting") {
      for (const [schluessel, wert] of ziel.wuensche ?? []) wuenscheReiter(schluessel, wert);
    }
  };

  const { foundationCommandItems, visibleFoundationCommandItems } = useFoundationCrossTabCommandPalette({
    activeView,
    activeManagerTeamId,
    commandSearch,
    gameState,
    globalNextLabel,
    globalNextStatusClass,
    gameFlowActionStepCta: gameFlowActionStep.cta,
    primaryInboxItem,
    selectedEncyclopediaEntryId,
    triggerGlobalNext,
    oeffneSuchZiel,
    openTeamDrawerById,
    openPlayerDrawerById,
    openEncyclopediaEntry,
  });
  const { activeFlowCoach, foundationFlowLoopStages, activeFlowLoopIndex } = useFoundationCrossTabFlowCoach({
    activeView,
    homeV2Tab,
    globalNextLabel,
    globalNextTitle,
    gameFlowPhase: gameFlowState.phase,
    preseasonWizardStepId: gameFlowActionStep.stepId,
  });

  const selectedEncyclopediaEntry =
    GAME_ENCYCLOPEDIA_ENTRIES.find((entry) => entry.id === selectedEncyclopediaEntryId) ?? GAME_ENCYCLOPEDIA_ENTRIES[0];

  const runFoundationCommand = (command: FoundationCommandItem) => {
    command.run();
    closeCommandPalette();
  };

  useEffect(() => {
    const onOpenGameTerm = (event: Event) => {
      const termId = event instanceof CustomEvent ? String(event.detail?.termId ?? "") : "";
      if (!termId) return;
      openEncyclopediaEntry(termId);
    };

    window.addEventListener("foundation:open-game-term", onOpenGameTerm);
    return () => window.removeEventListener("foundation:open-game-term", onOpenGameTerm);
  }, []);

  // Taktgeber (Regieband): Pflichtschritte mit Haken/Rot/Gelb und die kritischen Punkte, bei denen die
  // Leertaste NICHT weitergeht (lib/foundation/foundation-takt-plan.ts).
  const taktPlan = baueTaktPlan({
    steps: gameFlowState.steps,
    currentStepId: gameFlowState.currentStepId,
    hatGespielt: (gameState.seasonState.matchdayResults ?? []).some(
      (result) => result.seasonId === gameState.season.id && result.status === "preview_applied",
    ),
    formatGrund: formatGameFlowBlocker,
    sprungZuSchritt: (schritt) => () => {
      if (schritt.stepId === "finalize_transfers" && schritt.status === "ready") {
        void schliesseTransfersAb(schritt.teamId);
        return;
      }
      navigateToGameFlowStep(schritt.targetView, schritt.teamId, schritt.targetPanel);
    },
    // Pflicht-Briefe zuerst (Welt steht ganz oben): auch die eigener Teams, die gerade nicht gewählt sind.
    inbox: [
      ...offenePflichtBriefeEigen.map((brief) => ({
        id: `ereignis:${brief.id}`,
        title: brief.titel,
        detail: "Pflicht-Brief: erst abhandeln, dann geht es weiter.",
        severity: "critical" as const,
        sprung: () => oeffnePflichtBrief(brief),
        pflicht: true,
      })),
      // Pflicht-Briefe des aktiven Teams stehen schon oben, sie fallen hier heraus.
      ...activeTeamOpenInboxItems.map((item: GameInboxItem) => ({
      id: item.itemId,
      title: item.title,
      detail: item.description,
      // Ein schreibgeschützter Spielstand kann „gelesen“ nicht buchen: dort darf eine Pflicht-Meldung die Leertaste nicht festhalten.
      severity: istOffeneAusfallPflicht(item) && (readMeta.readOnly || readMeta.source === "prisma") ? "info" : schwereFuerWeiter(item),
      sprung: () => (istOffeneAusfallPflicht(item) || istRoterBrief(item) ? oeffnePostfachBeiMeldung(item) : navigateToInboxItem(item)),
      // Ein haltender roter Brief hat Vorrang vor dem Schritt des Ablaufs: „Weiter“ fuehrt direkt zu ihm.
      pflicht: istLesePflicht(item) || istHaltenderBrief(item),
      rot: istRoterBrief(item),
    })).filter((eintrag) => eintrag.rot || !(eintrag.id.startsWith("ereignis:") && eintrag.severity === "critical")),
    ],
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName.toLowerCase();
      const isTextTarget =
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        target?.isContentEditable ||
        target?.closest("[contenteditable='true']");
      const modalOpen = Boolean(document.querySelector(".foundation-drilldown-page, .player-drawer-backdrop, [role='dialog']"));
      // `battleArena` haengt keinen eigenen Leertaste-Handler ein (der Kampf-Entwurf in
      // battle-mode.engine.js kennt keinen globalen Pause-Key) — ohne diesen Eintrag faellt
      // JEDER Leertaste-Druck auf dieser Ansicht ungebremst zu `triggerGlobalNext()` durch, auch
      // waehrend ein Kampf laeuft. GEMELDET VON CHRIS (04.09.): „man muss das spiel mit leertaste
      // pausieren koennen ohne dass der season flow weitergeht" — nachgemessen per Playwright
      // gegen den echten Dev-Server: Leertaste auf `battleArena` navigierte tatsaechlich weg
      // (View wechselte zu `seasonV2`, dem naechsten Season-Flow-Schritt), obwohl auf dem Schirm
      // eine laufende Diszi-artige Ansicht zu sehen war. `matchdayArena` (die ECHTE, gewertete
      // Arena) blockiert das schon lange richtig — dieselbe Ausnahme muss auch fuer den Battle-
      // Arena-Entwurf gelten, sonst bleibt genau diese eine Ansicht die Luecke.
      const activeViewHandlesOwnSpace =
        activeView === "lineup" || activeView === "lineupV2" || activeView === "matchdayArena" || activeView === "battleArena";
      // Die Leertaste ruft die Aktion des SICHTBAREN Taktgebers (Draft, Einsatzliste, global) — nicht blind den globalen Flow.
      const takt = holeTaktRegistrierung();
      const anzahlKritisch = takt ? takt.kritisch : taktPlan.kritisch.length;
      const entscheidung = entscheideLeertaste({
        textZiel: Boolean(isTextTarget),
        dialogOffen: modalOpen,
        eigeneLeertaste: activeViewHandlesOwnSpace,
        deaktiviert: takt ? takt.gesperrt : globalNextDisabled,
        anzahlKritisch,
      });
      if (entscheidung === "ignorieren") return;
      event.preventDefault();
      if (entscheidung === "springen") {
        setTaktAblaufOffen(false);
        const sprung = takt?.springeZumKritischen ?? ersterKritischerSprung(taktPlan);
        if (sprung) {
          sprung();
          return;
        }
        // Kein Sprungziel bekannt: wenigstens den Ablauf zeigen, nie stillschweigend nichts tun.
        setTaktAblaufOffen(true);
        return;
      }
      if (takt) {
        takt.ausloesen();
        return;
      }
      void triggerGlobalNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
	  }, [activeManagerTeamId, activeView, gameFlowActionStep, globalNextDisabled, primaryInboxItem, taktPlan, triggerGlobalNext]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName.toLowerCase();
      const isTextTarget =
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        target?.isContentEditable ||
        target?.closest("[contenteditable='true']");

      if ((event.metaKey || event.ctrlKey) && event.code === "KeyK") {
        event.preventDefault();
        setShowCommandPalette(true);
        return;
      }

      if (!isTextTarget && event.altKey && !event.ctrlKey && !event.metaKey && /^Digit[1-5]$/.test(event.code)) {
        const index = Number(event.code.replace("Digit", "")) - 1;
        const stage = foundationFlowLoopStages[index];
        if (stage) {
          event.preventDefault();
          openFoundationViewCommand(stage.targetView);
          return;
        }
      }

      if (event.code === "Escape" && showCommandPalette) {
        event.preventDefault();
        closeCommandPalette();
        return;
      }

      if (!isTextTarget && event.code === "Slash" && !showCommandPalette) {
        event.preventDefault();
        setShowCommandPalette(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [foundationFlowLoopStages, showCommandPalette]);

  useEffect(() => {
    if (!showCommandPalette) {
      return;
    }
    window.setTimeout(() => commandSearchInputRef.current?.focus(), 30);
  }, [showCommandPalette]);

  const shouldBuildTeamSettingsView = activeView === "teamSettings";

  const selectedIdentity = useMemo(
    () =>
      shouldBuildTeamSettingsView && selectedTeam
        ? gameState.teamIdentities.find((identity) => identity.teamId === selectedTeam.teamId) ?? null
        : null,
    [gameState.teamIdentities, selectedTeam, shouldBuildTeamSettingsView],
  );
  const selectedIdentityDraft = useMemo(
    () =>
      shouldBuildTeamSettingsView && selectedTeam
        ? teamIdentityDraft[selectedTeam.teamId] ?? selectedIdentity ?? null
        : null,
    [selectedIdentity, selectedTeam, shouldBuildTeamSettingsView, teamIdentityDraft],
  );
  const selectedIdentityAxisBias = useMemo(
    () => (shouldBuildTeamSettingsView ? deriveTeamIdentityAxisBias(selectedIdentityDraft) : null),
    [selectedIdentityDraft, shouldBuildTeamSettingsView],
  );
  const selectedTeamStrategyDraft = useMemo(
    () =>
      shouldBuildTeamSettingsView && selectedTeam
        ? teamStrategyDraft[selectedTeam.teamId] ?? resolvedTeamStrategyProfiles[selectedTeam.teamId] ?? null
        : null,
    [resolvedTeamStrategyProfiles, selectedTeam, shouldBuildTeamSettingsView, teamStrategyDraft],
  );
  const selectedTeamHasUnsavedChanges = useMemo(() => {
    if (!shouldBuildTeamSettingsView || !selectedTeam) {
      return false;
    }

    const identityChanged =
      JSON.stringify(teamIdentityDraft[selectedTeam.teamId] ?? null) !== JSON.stringify(selectedIdentity ?? null);
    const controlChanged =
      JSON.stringify(teamControlDraft[selectedTeam.teamId] ?? null) !==
        JSON.stringify(resolvedTeamControlSettings[selectedTeam.teamId] ?? null) || gameModeOwnershipDraftChanged;
    const strategyChanged =
      JSON.stringify(teamStrategyDraft[selectedTeam.teamId] ?? null) !==
      JSON.stringify(resolvedTeamStrategyProfiles[selectedTeam.teamId] ?? null);

    return identityChanged || controlChanged || strategyChanged;
  }, [
    gameModeOwnershipDraftChanged,
    resolvedTeamControlSettings,
    resolvedTeamStrategyProfiles,
    selectedIdentity,
    selectedTeam,
    shouldBuildTeamSettingsView,
    teamControlDraft,
    teamIdentityDraft,
    teamStrategyDraft,
  ]);
  const filteredTeamSettingsTeams = useMemo(() => {
    if (!shouldBuildTeamSettingsView) {
      return gameState.teams;
    }
    const query = teamSettingsSearch.trim().toLowerCase();
    if (!query) {
      return gameState.teams;
    }

    return gameState.teams.filter((team) => {
      const haystack = `${team.name} ${team.shortCode} ${team.teamId}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [gameState.teams, shouldBuildTeamSettingsView, teamSettingsSearch]);
  const selectedTeamSettingsIndex = useMemo(
    () => gameState.teams.findIndex((team) => team.teamId === selectedTeamId),
    [gameState.teams, selectedTeamId],
  );

  const selectedRoster = useMemo(
    () => (selectedTeam ? gameState.rosters.filter((entry) => entry.teamId === selectedTeam.teamId) : []),
    [gameState.rosters, selectedTeam],
  );
  const canonicalSeasonLabel = useMemo(
    () =>
      getCanonicalSeasonLabel({
        seasonId: gameState.season.id,
        seasonName: gameState.season.name,
      }),
    [gameState.season.id, gameState.season.name],
  );

  const rosterPlayers = useMemo(() => getRosterPlayers(gameState, selectedRoster), [gameState, selectedRoster]);
  const playerGeneratorTeamContexts = useMemo(
    () =>
      gameState.teams.map((team) => {
        const rosterEntries = gameState.rosters.filter((entry) => entry.teamId === team.teamId);
        const salaryTotal = rosterEntries.reduce((sum, entry) => sum + (Number.isFinite(entry.salary) ? entry.salary : 0), 0);
        const generalManager = getTeamGeneralManager(gameState, team.teamId);
        return {
          team,
          identity: gameState.teamIdentities.find((identity) => identity.teamId === team.teamId) ?? null,
          generalManager: generalManager?.profile ?? null,
          rosterCount: rosterEntries.length,
          averageSalary: rosterEntries.length > 0 ? roundViewNumber(salaryTotal / rosterEntries.length, 2) : null,
        };
      }),
    [gameState],
  );
  const marketSelectedTeam = useMemo(
    () => gameState.teams.find((team) => team.teamId === marketTeamId) ?? null,
    [gameState.teams, marketTeamId],
  );
  const marketCashMaxValue = useMemo(() => {
    if (!marketSelectedTeam || typeof marketSelectedTeam.cash !== "number" || !Number.isFinite(marketSelectedTeam.cash)) {
      return 150;
    }
    return Number(clampValue(marketSelectedTeam.cash, 0, 150).toFixed(2));
  }, [marketSelectedTeam]);
  const marketAiSelectedTeam = useMemo(
    () => marketAiPreviewFeed?.teams.find((team) => team.teamId === marketAiPreviewSelectedTeamId) ?? null,
    [marketAiPreviewFeed, marketAiPreviewSelectedTeamId],
  );
  const marketAiSellSelectedTeam = useMemo(
    () => marketAiSellPreviewFeed?.teams.find((team) => team.teamId === marketAiSellPreviewSelectedTeamId) ?? null,
    [marketAiSellPreviewFeed, marketAiSellPreviewSelectedTeamId],
  );
  const marketAiPlanSelectedTeam = useMemo(
    () => marketAiPlanPreviewFeed?.teams.find((team) => team.teamId === marketAiPlanPreviewSelectedTeamId) ?? null,
    [marketAiPlanPreviewFeed, marketAiPlanPreviewSelectedTeamId],
  );
  const marketAiCompareSelectedTeam = useMemo(
    () => marketAiCompareFeed?.teams.find((team) => team.teamId === marketAiCompareSelectedTeamId) ?? null,
    [marketAiCompareFeed, marketAiCompareSelectedTeamId],
  );
  /**
   * Der ausgewaehlte Kandidat fuer die Hauptaktion im Kopf ("Vertragsangebot oeffnen").
   *
   * GEMELDET beim Durchspielen: der Knopf blieb dauerhaft gesperrt mit "Waehle links erst einen
   * Kandidaten aus der Liste aus", obwohl links sichtbar einer markiert war.
   *
   * Zwei Ursachen uebereinander:
   * 1. Die Auswahl lebte nur im Transfermarkt-Client; `marketPreviewPlayerId` erfuhr nie davon.
   *    Das meldet der Client jetzt hoch (`onSelectCandidate`).
   * 2. Selbst mit gesetzter Id half das nicht: aufgeloest wurde sie ueber `marketFeed`, und
   *    DIESER Feed wird beim normalen Oeffnen des Marktes gar nicht geladen — der zustaendige
   *    Effekt in `use-foundation-market-feed-actions.ts` steht auf `shouldLoadMarketFeed = false`.
   *    `reloadMarketFeed` laeuft nur ueber Live-Sync und nach einem Kauf. Der Knopf haette also
   *    beim ersten Oeffnen nie funktionieren koennen.
   *
   * Deshalb faellt die Aufloesung auf die Auswahl-Zusammenfassung zurueck, die der Client
   * mitschickt: die Liste, die der Spieler tatsaechlich vor sich hat, ist hier die verlaesslichere
   * Quelle als ein Feed, der oft leer ist.
   */
  // W8 (22.12.): wer schon im eigenen Kader steht, ist kein Kaufkandidat mehr, sonst bietet die Kopfzeile nach dem Kauf weiter „Vertragsangebot öffnen“ an.
  const marketPreviewPlayer = useMemo(
    () =>
      marketPreviewPlayerId != null && gameState.rosters.some((r) => r.teamId === marketTeamId && r.playerId === marketPreviewPlayerId)
        ? null
        : (marketFeed?.items.find((item) => item.playerId === marketPreviewPlayerId) ??
          (marketPreviewPlayerSummary?.playerId === marketPreviewPlayerId ? marketPreviewPlayerSummary : null)),
    [gameState.rosters, marketTeamId, marketFeed?.items, marketPreviewPlayerId, marketPreviewPlayerSummary],
  );

  // W8 (22.12.): das offene Spielerprofil ist eine Momentaufnahme. Ändert sich der Vertrag des gezeigten Spielers (Kauf, Verkauf,
  // Verlängerung), wird es neu gebaut.
  const profilVertragsStand = playerProfileData ? vertragsStandVon(gameState, playerProfileData.playerId) : null;
  const profilVertragsStandRef = useRef<{ playerId: string; stand: string } | null>(null);
  useEffect(() => {
    if (!playerProfileData || profilVertragsStand == null) return;
    const vorher = profilVertragsStandRef.current;
    profilVertragsStandRef.current = { playerId: playerProfileData.playerId, stand: profilVertragsStand };
    if (vorher && vorher.playerId === playerProfileData.playerId && vorher.stand !== profilVertragsStand) {
      void refreshOpenPlayerProfileAfterTrainingChange(gameState, playerProfileData.playerId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profilVertragsStand, playerProfileData?.playerId]);
  const marktStandRef = useRef<MarktStand | null>(null);
  useEffect(() => {
    const vorher = marktStandRef.current;
    const jetzt = { saveId: activeSaveId, teamId: marketTeamId, source: readMeta.source };
    marktStandRef.current = jetzt;
    if (istNurErstesEintragenDesTeams(vorher, jetzt)) return;
    setMarketBuyPreview(null);
    setMarketBuyPreviewContext(null);
    setMarketBuyError(null);
    setMarketBuySuccess(null);
    setMarketPreviewPlayerId(null);
    setMarketBuySubject(null);
    setFoundationPanel(null);
  }, [activeSaveId, marketTeamId, readMeta.source]);

  useEffect(() => {
    if (!isTransferMarketViewActive || marketTeamId || !selectedTeamId) {
      return;
    }
    setMarketTeamId(selectedTeamId);
  }, [isTransferMarketViewActive, marketTeamId, selectedTeamId]);

  useEffect(() => {
    if (activeView !== "market" || !marketSelectedTeam) {
      return;
    }

    const teamChanged = marketCashLimitTeamRef.current !== marketSelectedTeam.teamId;
    marketCashLimitTeamRef.current = marketSelectedTeam.teamId;
    if (!teamChanged && marketValueFilterManualRef.current) {
      return;
    }

    marketValueFilterManualRef.current = false;
    setMarketMaxValue(marketCashMaxValue);
  }, [activeView, marketCashMaxValue, marketSelectedTeam?.teamId]);

  useEffect(() => {
    setMarketAiPreviewFeed(null);
    setMarketAiPreviewError(null);
    setMarketAiPreviewSelectedTeamId(null);
  }, [activeSaveId, readMeta.source, marketAiTeamScope]);

  useEffect(() => {
    setMarketAiSellPreviewFeed(null);
    setMarketAiSellPreviewError(null);
    setMarketAiSellPreviewSelectedTeamId(null);
  }, [activeSaveId, readMeta.source, marketAiSellTeamScope]);

  useEffect(() => {
    if (playerScope === "free_agents" && playerTeamFilter !== "ALL") {
      setPlayerTeamFilter("ALL");
    }
  }, [playerScope, playerTeamFilter]);

  const seasonTableColumns = useMemo<FoundationTableColumn[]>(() => buildFoundationSeasonTableColumns(), []);
  const playersTableColumns = useMemo<FoundationTableColumn[]>(
    () => [
      { id: "image", label: "Bild", dataKey: "image", defaultWidth: 96, minWidth: 80 },
      { id: "name", label: "Name", dataKey: "name", defaultWidth: 220, minWidth: 170 },
      { id: "team", label: "Team", dataKey: "team", defaultWidth: 180, minWidth: 140 },
      { id: "class", label: "Klasse", dataKey: "class", defaultWidth: 140, minWidth: 110 },
      { id: "race", label: "Rasse", dataKey: "race", defaultWidth: 120, minWidth: 96 },
      { id: "pps", label: "PPs", dataKey: "pps", defaultWidth: 96, minWidth: 78 },
      { id: "ovr", label: "OVR", dataKey: "ovr", defaultWidth: 96, minWidth: 78 },
      { id: "mw", label: "MW", dataKey: "mw", defaultWidth: 120, minWidth: 100 },
      { id: "salary", label: "Gehalt", dataKey: "salary", defaultWidth: 120, minWidth: 100 },
      { id: "contract", label: "Vertrag", dataKey: "contract", defaultWidth: 96, minWidth: 80 },
      { id: "appearances", label: "Einsätze", dataKey: "appearances", defaultWidth: 94, minWidth: 78 },
      { id: "bestDiscipline", label: "Beste Diszi", dataKey: "bestDiscipline", defaultWidth: 120, minWidth: 98 },
      {
        id: "careerLeague",
        label: "Alltime",
        dataKey: "careerLeague",
        defaultWidth: 108,
        minWidth: 88,
        tooltip: "Gesamte Liga-Einsätze und PPs über alle Saisons (Archiv + Live).",
      },
      { id: "traits", label: "Wesenszüge", dataKey: "traits", defaultWidth: 230, minWidth: 180 },
    ],
    [],
  );
  const transfermarktColumns = useMemo(
    () => [
      ...getTransfermarktBaseColumns(),
      ...(marketShowAdvancedColumns ? getTransfermarktAdvancedColumns() : []),
    ],
    [marketShowAdvancedColumns],
  );
  const transferHistoryColumns = useMemo<FoundationTableColumn[]>(
    () => [
      { id: "image", label: "Bild", dataKey: "image", defaultWidth: 104, minWidth: 84 },
      { id: "name", label: "Spieler", dataKey: "name", defaultWidth: 220, minWidth: 170 },
      { id: "season", label: "Saison", dataKey: "season", defaultWidth: 110, minWidth: 90 },
      { id: "type", label: "Typ", dataKey: "type", defaultWidth: 90, minWidth: 72 },
      { id: "from", label: "Von", dataKey: "from", defaultWidth: 180, minWidth: 140 },
      { id: "to", label: "Zu", dataKey: "to", defaultWidth: 180, minWidth: 140 },
      { id: "fee", label: "Ablöse", dataKey: "fee", defaultWidth: 110, minWidth: 90 },
      { id: "guv", label: "GuV", dataKey: "guv", defaultWidth: 110, minWidth: 90 },
      { id: "marketValue", label: "Marktwert", dataKey: "marketValue", defaultWidth: 110, minWidth: 90 },
      { id: "pow", label: "Power", dataKey: "pow", defaultWidth: 90, minWidth: 72 },
      { id: "spe", label: "Speed", dataKey: "spe", defaultWidth: 90, minWidth: 72 },
      { id: "men", label: "Mental", dataKey: "men", defaultWidth: 90, minWidth: 72 },
      { id: "soc", label: "Social", dataKey: "soc", defaultWidth: 90, minWidth: 72 },
      { id: "salary", label: "Gehalt", dataKey: "salary", defaultWidth: 110, minWidth: 90 },
      { id: "className", label: "Klasse", dataKey: "className", defaultWidth: 120, minWidth: 96 },
      { id: "race", label: "Rasse", dataKey: "race", defaultWidth: 120, minWidth: 96 },
      { id: "happenedAt", label: "Zeitpunkt", dataKey: "happenedAt", defaultWidth: 180, minWidth: 150 },
      { id: "remainingContractLength", label: "Restlaufzeit", dataKey: "remainingContractLength", defaultWidth: 118, minWidth: 96 },
      { id: "source", label: "Quelle", dataKey: "source", defaultWidth: 132, minWidth: 110, visibleByDefault: false },
    ],
    [],
  );
  const orderedDisciplines = useMemo(() => {
    const saisonstandOrderIndex = new Map<string, number>(
      saisonstandDisciplineColumns.map((disciplineKey, index) => [disciplineKey, index] as const),
    );

    return [...gameState.disciplines].sort((left, right) => {
      const leftKey = normalizeLineupDisciplineFieldName(left.id);
      const rightKey = normalizeLineupDisciplineFieldName(right.id);
      const leftIndex = saisonstandOrderIndex.get(leftKey) ?? Number.MAX_SAFE_INTEGER;
      const rightIndex = saisonstandOrderIndex.get(rightKey) ?? Number.MAX_SAFE_INTEGER;
      if (leftIndex !== rightIndex) {
        return leftIndex - rightIndex;
      }

      const leftOrder = left.displayOrder ?? left.originalOrder ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = right.displayOrder ?? right.originalOrder ?? Number.MAX_SAFE_INTEGER;
      if (leftOrder !== rightOrder) {
        return leftOrder - rightOrder;
      }

      return left.name.localeCompare(right.name, "de");
    });
  }, [gameState.disciplines]);
  /**
   * Die fuer DIESE Saison ausgeloste Spielerzahl je Disziplin — nicht die Katalog-Zahl.
   *
   * GEMELDET VON CHRIS: „die spaltenreihenfolge soll doch pro saison dynamisch sein. sobald der
   * spielplan ausgewuerfelt wurde soll die reihenfolge angepasst werden. zb sind hockey und time
   * trial die 6er diszis. Dann sollten die im rot bzw gruen an erster stelle stehen!"
   *
   * Der Spielplan wuerfelt die Spielerzahl jede Saison neu aus. Am Live-Spielstand nachgemessen
   * weichen ALLE VIER Bereiche vom Katalog ab:
   *
   *   POWER   Katalog GEW(6)·HOC(5)·BRE(4)·TDM(3)·MIN(2)  →  Saison GEW(6)·TDM(5)·BRE(4)·HOC(3)·MIN(2)
   *   SPEED   Katalog CLI(6)·FEC(5)·TIM(4)·STA(3)·SPU(2)  →  Saison STA(6)·CLI(5)·SPU(4)·TIM(3)·FEC(2)
   *   MENTAL  Katalog ISP(6)·WET(5)·TAK(4)·TEN(3)·SCH(2)  →  Saison WET(6)·TEN(5)·SCH(4)·TAK(3)·ISP(2)
   *   SOCIAL  Katalog BAS(6)·SHO(5)·FOO(4)·EIS(3)·BAT(2)  →  Saison SHO(6)·BAS(5)·BAT(4)·EIS(3)·FOO(2)
   *
   * Dieselbe Zahl steuert die Punkteverteilung (`resolveDisciplinePlayerCount`) — sie ist also
   * die fuer die Saison GUELTIGE Groesse, waehrend `discipline.playerCount` der Startzustand des
   * Katalogs ist. Fehlt sie (Alt-Save ohne Spielplan), faellt NUR diese eine Disziplin auf den
   * Katalog zurueck, statt die ganze Sortierung zu verwerfen.
   */
  const seasonPlayerCountByDisciplineId = useMemo(
    () => buildSeasonDisciplinePlayerCountMap(gameState),
    [gameState],
  );

  const disciplineRanksColumns = useMemo<FoundationTableColumn[]>(() => {
    // Innerhalb jedes Achsen-Blocks (POW/SPE/MEN/SOC) die Disziplinen nach der Anzahl
    // eingesetzter Spieler absteigend ordnen. Die Block-Reihenfolge der Achsen bleibt erhalten,
    // damit die farbige Gruppierung im Header intakt bleibt.
    const categoryOrder: string[] = [];
    for (const discipline of orderedDisciplines) {
      if (!categoryOrder.includes(discipline.category)) {
        categoryOrder.push(discipline.category);
      }
    }
    const rankDisciplineOrder = [...orderedDisciplines].sort((left, right) => {
      const categoryDelta = categoryOrder.indexOf(left.category) - categoryOrder.indexOf(right.category);
      if (categoryDelta !== 0) {
        return categoryDelta;
      }
      const seasonCount = (discipline: { id: string; playerCount?: number | null }) =>
        seasonPlayerCountByDisciplineId.get(discipline.id) ?? discipline.playerCount ?? 0;
      const countDelta = seasonCount(right) - seasonCount(left);
      if (countDelta !== 0) {
        return countDelta;
      }
      return (left.displayOrder ?? left.originalOrder ?? 0) - (right.displayOrder ?? right.originalOrder ?? 0);
    });
    return [
      { id: "team", label: "Team", dataKey: "team", defaultWidth: 178, minWidth: 150, maxWidth: 210 },
      // Kadergroesse vor TOT — Chris: „vor TOT noch ne spalte wo wir die anzahl der spieler im
      // team sehen koennten einfach als #". Ein Rang ohne die Kadergroesse daneben laesst offen,
      // ob ein Team stark ist oder nur duenn besetzt.
      { id: "rosterSize", label: "#", dataKey: "rosterSize", defaultWidth: 44, minWidth: 38, maxWidth: 56 },
      { id: "totalRank", label: "TOT", dataKey: "totalRank", defaultWidth: 64, minWidth: 58, maxWidth: 76 },
      { id: "powRank", label: "POW", dataKey: "powRank", defaultWidth: 64, minWidth: 58, maxWidth: 76 },
      { id: "speRank", label: "SPE", dataKey: "speRank", defaultWidth: 64, minWidth: 58, maxWidth: 76 },
      { id: "menRank", label: "MEN", dataKey: "menRank", defaultWidth: 64, minWidth: 58, maxWidth: 76 },
      { id: "socRank", label: "SOC", dataKey: "socRank", defaultWidth: 64, minWidth: 58, maxWidth: 76 },
      ...rankDisciplineOrder.map((discipline) => ({
        id: discipline.id,
        label: discipline.name.replace(/\s+/g, "").slice(0, 3).toUpperCase(),
        dataKey: discipline.id,
        defaultWidth: 44,
        minWidth: 40,
        maxWidth: 52,
      })),
    ];
  }, [orderedDisciplines, seasonPlayerCountByDisciplineId]);
  const disciplineConfigTableColumns = useMemo<FoundationTableColumn[]>(
    () => [
      { id: "originalOrder", label: "Original-Reihenfolge", dataKey: "originalOrder", defaultWidth: 170, minWidth: 130 },
      { id: "displayOrder", label: "Reihenfolge", dataKey: "displayOrder", defaultWidth: 120, minWidth: 96 },
      { id: "name", label: "Disziplin", dataKey: "name", defaultWidth: 220, minWidth: 160 },
      { id: "playerCount", label: "Spieleranzahl", dataKey: "playerCount", defaultWidth: 128, minWidth: 104 },
      { id: "mutator1", label: "Mutator 1", dataKey: "mutator1", defaultWidth: 160, minWidth: 120 },
      { id: "mutator2", label: "Mutator 2", dataKey: "mutator2", defaultWidth: 160, minWidth: 120 },
    ],
    [],
  );
  const seasonCompactPresets = useMemo<FoundationTablePreset[]>(
    () => {
      const compactOrder = [
        ...getSaisonstandCompactContractColumns().map((column) => column.normalizedKey),
        "actions",
      ];
      const compactColumns = compactOrder
        .map((columnId) => seasonTableColumns.find((column) => column.id === columnId))
        .filter((column): column is FoundationTableColumn => Boolean(column));
      const defaultOrder = compactColumns.map((column) => column.id);
      return [
        {
          id: "retool_default",
          label: "Retool Default",
          description: "Harte Reihenfolge der kompakten Saisonansicht.",
          order: defaultOrder,
          visibleColumnIds: compactColumns.filter((column) => column.visibleByDefault ?? true).map((column) => column.id),
          pinnedLeft: ["platz", "mannschaft", "punkte"],
        },
        {
          id: "compact",
          label: "Compact",
          description: "Kernwerte für schnellen Spieltagsblick.",
          order: defaultOrder,
          visibleColumnIds: ["platz", "mannschaft", "punkte", "tdm", "gewichtheben", "hockey", "schach", "takeshi", "vertragslange", "actions"],
          pinnedLeft: ["platz", "mannschaft", "punkte"],
        },
        {
          id: "finance",
          label: "Finance",
          description: "Finanznahe Saisonwerte ohne volle Expertensicht.",
          order: defaultOrder,
          visibleColumnIds: ["platz", "mannschaft", "punkte", "vertragslange", "actions"],
          pinnedLeft: ["platz", "mannschaft", "punkte"],
        },
        {
          id: "performance",
          label: "Performance",
          description: "Disziplinlastige Sicht auf Punkte und Kernleistungen.",
          order: defaultOrder,
          visibleColumnIds: defaultOrder.filter((columnId) => columnId !== "actions").concat("actions"),
          pinnedLeft: ["platz", "mannschaft", "punkte"],
        },
      ];
    },
    [seasonTableColumns],
  );
  const getSeasonTableDefaultColumnWidth = (column: FoundationTableColumn) =>
    seasonTableMode === "expert" ? (saisonstandExpertPresetWidths[column.id] ?? column.defaultWidth) : column.defaultWidth;

  const getSeasonTableColumnWidth = (column: FoundationTableColumn) =>
    clampTableColumnWidth(column, tableColumnPreferences.seasonTable?.widths?.[column.id] ?? getSeasonTableDefaultColumnWidth(column));

  const getTableColumnWidth = (tableId: string, column: FoundationTableColumn) =>
    clampTableColumnWidth(column, tableColumnPreferences[tableId]?.widths?.[column.id] ?? column.defaultWidth);

  const getTableActivePreset = (tableId: string) =>
    tableColumnPreferences[tableId]?.activePreset ?? ("retool_default" as const);

  const isTableColumnVisible = (tableId: string, columnId: string, visibleByDefault = true) => {
    const explicit = tableColumnPreferences[tableId]?.columnVisibility?.[columnId];
    if (typeof explicit === "boolean") {
      return explicit;
    }

    return !tableColumnPreferences[tableId]?.hiddenColumnIds?.includes(columnId) && visibleByDefault;
  };

  const getTablePinnedLeftIds = (tableId: string) =>
    (tableColumnPreferences[tableId]?.pinnedLeft?.length ? tableColumnPreferences[tableId]?.pinnedLeft : GLOBAL_TABLE_STORAGE_KEYS[tableId]?.defaultPinnedLeft) ?? [];

  const getTablePinnedRightIds = (tableId: string) =>
    (tableColumnPreferences[tableId]?.pinnedRight?.length ? tableColumnPreferences[tableId]?.pinnedRight : GLOBAL_TABLE_STORAGE_KEYS[tableId]?.defaultPinnedRight) ?? [];

  const markTableAsCustom = (entry: PersistedFoundationTablePreferenceEntry | undefined) => ({
    version: GLOBAL_TABLE_LAYOUT_VERSION,
    widths: entry?.widths ?? {},
    hiddenColumnIds: entry?.hiddenColumnIds ?? [],
    columnVisibility: entry?.columnVisibility ?? {},
    columnOrder: entry?.columnOrder ?? [],
    pinnedLeft: entry?.pinnedLeft ?? [],
    pinnedRight: entry?.pinnedRight ?? [],
    activePreset: "custom" as const,
  });

  const getVisibleColumnIdsForPreset = (columns: FoundationTableColumn[], visibleColumnIds: string[]) => {
    const visibleSet = new Set(visibleColumnIds);
    return Object.fromEntries(columns.map((column) => [column.id, visibleSet.has(column.id)]));
  };

  const startTableColumnResize = (
    tableId: string,
    column: FoundationTableColumn,
    event: React.MouseEvent<HTMLSpanElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    tableResizeState.current = {
      tableId,
      columnId: column.id,
      startX: event.clientX,
      startWidth: tableId === "seasonTable" ? getSeasonTableColumnWidth(column) : getTableColumnWidth(tableId, column),
      minWidth: column.minWidth,
      maxWidth: column.maxWidth,
    };

    /**
     * Waehrend des Ziehens wird KEIN React-State geschrieben.
     *
     * Vorher setzte jeder `mousemove` die Tabellen-Praeferenzen im Wurzel-Zustand der
     * Shell — bei ~60 Ereignissen pro Sekunde also 60 komplette Shell-Renders pro
     * Sekunde Ziehen, mitsamt allem, was daran haengt. Das war der teuerste
     * Interaktionspfad der ganzen Oberflaeche.
     *
     * Stattdessen wird die Breite live direkt am DOM gesetzt und erst beim Loslassen
     * EINMAL in den Zustand uebernommen. Die Zellen kommen ohne Zutun der
     * Tabellen-Komponenten zusammen: vom Anfasser aus per `closest("th")` zur
     * Kopfzelle, ueber deren `cellIndex` zum passenden `<col>` derselben Tabelle.
     * Findet sich eines von beiden nicht, bleibt die Optik eben bis zum Loslassen
     * stehen — korrekt wird sie in jedem Fall.
     */
    const headerCell = (event.target as HTMLElement | null)?.closest("th") ?? null;
    const columnElement =
      headerCell?.closest("table")?.querySelector("colgroup")?.children[headerCell.cellIndex] ?? null;
    let liveWidth = tableResizeState.current.startWidth;

    const handlePointerMove = (moveEvent: MouseEvent) => {
      const resizeState = tableResizeState.current;
      if (!resizeState) {
        return;
      }

      const nextWidth = Math.round(resizeState.startWidth + (moveEvent.clientX - resizeState.startX));
      liveWidth = clampTableColumnWidth(resizeState, nextWidth);
      const nextCss = `${liveWidth}px`;
      if (headerCell) {
        headerCell.style.width = nextCss;
      }
      if (columnElement instanceof HTMLElement) {
        columnElement.style.width = nextCss;
      }
    };

    const handlePointerUp = () => {
      const resizeState = tableResizeState.current;
      tableResizeState.current = null;
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("mouseup", handlePointerUp);
      if (!resizeState) {
        return;
      }
      // Die eine Zustandsschreibung des ganzen Zieh-Vorgangs. Danach rendert React die
      // Breite aus dem Zustand und ueberschreibt die direkt gesetzten Inline-Stile.
      setTableColumnPreferences((current) => ({
        ...current,
        [resizeState.tableId]: {
          ...markTableAsCustom(current[resizeState.tableId]),
          widths: {
            ...(current[resizeState.tableId]?.widths ?? {}),
            [resizeState.columnId]: liveWidth,
          },
        },
      }));
    };

    window.addEventListener("mousemove", handlePointerMove);
    window.addEventListener("mouseup", handlePointerUp);
  };

  const resetTableColumnWidth = (tableId: string, column: FoundationTableColumn) => {
    setTableColumnPreferences((current) => ({
      ...current,
      [tableId]: {
        ...markTableAsCustom(current[tableId]),
        widths: {
          ...(current[tableId]?.widths ?? {}),
          [column.id]: clampTableColumnWidth(
            column,
            tableId === "seasonTable" ? getSeasonTableDefaultColumnWidth(column) : column.defaultWidth,
          ),
        },
      },
    }));
  };

  const setTableColumnVisible = (tableId: string, columnId: string, nextVisible: boolean) => {
    setTableColumnPreferences((current) => {
      const hidden = new Set(current[tableId]?.hiddenColumnIds ?? []);
      if (nextVisible) {
        hidden.delete(columnId);
      } else {
        hidden.add(columnId);
      }

      return {
        ...current,
        [tableId]: {
          ...markTableAsCustom(current[tableId]),
          widths: current[tableId]?.widths ?? {},
          hiddenColumnIds: Array.from(hidden),
          columnVisibility: {
            ...(current[tableId]?.columnVisibility ?? {}),
            [columnId]: nextVisible,
          },
        },
      };
    });
  };

  const setTransferMarketAdvancedColumnsVisible = (nextVisible: boolean) => {
    setMarketShowAdvancedColumns(nextVisible);
    setTableColumnPreferences((current) => {
      const advancedIds = getTransfermarktAdvancedColumns().map((column) => column.id);
      const hidden = new Set(current.transferMarketTable?.hiddenColumnIds ?? []);
      const columnVisibility = { ...(current.transferMarketTable?.columnVisibility ?? {}) };

      for (const columnId of advancedIds) {
        if (nextVisible) {
          hidden.delete(columnId);
        } else {
          hidden.add(columnId);
        }
        columnVisibility[columnId] = nextVisible;
      }

      return {
        ...current,
        transferMarketTable: {
          ...markTableAsCustom(current.transferMarketTable),
          widths: current.transferMarketTable?.widths ?? {},
          hiddenColumnIds: Array.from(hidden),
          columnVisibility,
        },
      };
    });
  };

  const adjustTableColumnWidth = (tableId: string, column: FoundationTableColumn, delta: number) => {
    setTableColumnPreferences((current) => {
      const currentWidth = tableId === "seasonTable" ? getSeasonTableColumnWidth(column) : getTableColumnWidth(tableId, column);
      return {
        ...current,
        [tableId]: {
          ...markTableAsCustom(current[tableId]),
          widths: {
            ...(current[tableId]?.widths ?? {}),
            [column.id]: clampTableColumnWidth(column, currentWidth + delta),
          },
        },
      };
    });
  };

  const moveTableColumn = (tableId: string, columnId: string, direction: "left" | "right", columns: FoundationTableColumn[]) => {
    setTableColumnPreferences((current) => {
      const baseOrder = applyStoredColumnOrder(
        columns,
        current[tableId]?.columnOrder,
        current[tableId]?.pinnedLeft,
        current[tableId]?.pinnedRight,
      ).map((column) => column.id);
      const currentIndex = baseOrder.indexOf(columnId);
      if (currentIndex === -1) {
        return current;
      }

      const targetIndex = direction === "left" ? currentIndex - 1 : currentIndex + 1;
      if (targetIndex < 0 || targetIndex >= baseOrder.length) {
        return current;
      }

      const nextOrder = [...baseOrder];
      const [movedColumnId] = nextOrder.splice(currentIndex, 1);
      nextOrder.splice(targetIndex, 0, movedColumnId);

      return {
        ...current,
        [tableId]: {
          ...markTableAsCustom(current[tableId]),
          columnOrder: nextOrder,
        },
      };
    });
  };

  const moveTableColumnTo = (tableId: string, sourceColumnId: string, targetColumnId: string, columns: FoundationTableColumn[]) => {
    if (sourceColumnId === targetColumnId) {
      return;
    }

    setTableColumnPreferences((current) => {
      const entry = current[tableId];
      const entryWithPinnedDefaults = {
        ...entry,
        pinnedLeft: getTablePinnedLeftIds(tableId),
        pinnedRight: getTablePinnedRightIds(tableId),
      };
      const sourceZone = getGlobalTablePinZone(entryWithPinnedDefaults, sourceColumnId);
      const targetZone = getGlobalTablePinZone(entryWithPinnedDefaults, targetColumnId);
      if (sourceZone !== targetZone) {
        return current;
      }

      const baseOrder = applyStoredColumnOrder(
        columns,
        entry?.columnOrder,
        getTablePinnedLeftIds(tableId),
        getTablePinnedRightIds(tableId),
      ).map((column) => column.id);
      const nextOrder = reorderGlobalTableColumns(baseOrder, sourceColumnId, targetColumnId);
      if (nextOrder === baseOrder || nextOrder.join("|") === baseOrder.join("|")) {
        return current;
      }

      return {
        ...current,
        [tableId]: {
          ...markTableAsCustom(entry),
          columnOrder: nextOrder,
        },
      };
    });
  };

  const getTableHeaderDragProps = (tableId: string, column: FoundationTableColumn, columns: FoundationTableColumn[]) => {
    const disabled = column.draggable === false;
    return {
      draggable: !disabled,
      onDragStart: (event: React.DragEvent<HTMLTableCellElement>) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        tableDragState.current = { tableId, columnId: column.id };
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", `${tableId}:${column.id}`);
      },
      onDragOver: (event: React.DragEvent<HTMLTableCellElement>) => {
        const dragState = tableDragState.current;
        if (!dragState || dragState.tableId !== tableId || dragState.columnId === column.id) {
          return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      },
      onDrop: (event: React.DragEvent<HTMLTableCellElement>) => {
        const dragState = tableDragState.current;
        tableDragState.current = null;
        if (!dragState || dragState.tableId !== tableId) {
          return;
        }
        event.preventDefault();
        moveTableColumnTo(tableId, dragState.columnId, column.id, columns);
      },
      onDragEnd: () => {
        tableDragState.current = null;
      },
    };
  };

  const applyTablePreset = (tableId: string, preset: FoundationTablePreset, columns: FoundationTableColumn[]) => {
    setTableColumnPreferences((current) => ({
      ...current,
      [tableId]: {
        version: GLOBAL_TABLE_LAYOUT_VERSION,
        widths: getDefaultTableWidths(columns),
        hiddenColumnIds: columns
          .filter((column) => !preset.visibleColumnIds.includes(column.id))
          .map((column) => column.id),
        columnVisibility: getVisibleColumnIdsForPreset(columns, preset.visibleColumnIds),
        columnOrder: [...preset.order],
        pinnedLeft: [...(preset.pinnedLeft ?? [])],
        pinnedRight: [...(preset.pinnedRight ?? [])],
        activePreset: preset.id,
      },
    }));
  };

  const resetTableLayout = (tableId: string, columns: FoundationTableColumn[], preset?: FoundationTablePreset) => {
    if (preset) {
      applyTablePreset(tableId, preset, columns);
      return;
    }

    setTableColumnPreferences((current) => {
      const next = { ...current };
      delete next[tableId];
      return next;
    });
  };

  const seasonDisciplineRankMaps = useMemo(() => {
    if (activeView !== "seasonV2") {
      return Object.fromEntries(
        saisonstandDisciplineColumns.map((disciplineKey) => [disciplineKey, new Map<string, number | null>()]),
      ) as Record<(typeof saisonstandDisciplineColumns)[number], Map<string, number | null>>;
    }
    return Object.fromEntries(
      saisonstandDisciplineColumns.map((disciplineKey) => [
        disciplineKey,
        buildNullableSharedRankMap(
          seasonStandRows.map((row) => ({
            teamId: row.teamId,
            value: row.disciplineValues[disciplineKey] ?? null,
          })),
        ),
      ]),
    ) as Record<(typeof saisonstandDisciplineColumns)[number], Map<string, number | null>>;
  }, [activeView, seasonStandRows]);

  const seasonFormBonusByTeamId = useMemo(
    () =>
      shouldBuildSeasonFormBonusGate
        ? buildPpAreaFormBonusByTeamId(gameState, seasonOverviewSeasonId)
        : ({} as ReturnType<typeof buildPpAreaFormBonusByTeamId>),
    [gameState, seasonOverviewSeasonId, shouldBuildSeasonFormBonusGate],
  );

  const selectedStandingRow = useMemo(
    () =>
      shouldBuildSelectedStandingRowGate
        ? seasonStandRows.find((row) => row.teamId === selectedTeam?.teamId) ?? null
        : null,
    [seasonStandRows, selectedTeam, shouldBuildSelectedStandingRowGate],
  );
  const selectedTeamSponsorOffers = useMemo(
    () => (selectedTeam ? getTeamSponsorOffers(gameState, selectedTeam.teamId) : []),
    [gameState, selectedTeam],
  );
  const selectedTeamSponsorContract = useMemo(
    () => (selectedTeam ? getTeamSponsorContract(gameState, selectedTeam.teamId) : null),
    [gameState, selectedTeam],
  );
  const selectedTeamCommercialRating = useMemo(
    () =>
      selectedTeam && shouldBuildSponsorCommercialRatingGate
        ? buildSponsorCommercialRating({ gameState, teamId: selectedTeam.teamId })
        : null,
    [gameState, selectedTeam, shouldBuildSponsorCommercialRatingGate],
  );
  const selectedTeamScoutPipeline = useMemo(
    () => (selectedTeam ? buildScoutPipelineSummary(gameState, selectedTeam.teamId) : null),
    [gameState, selectedTeam],
  );
  const selectedTeamGeneralManager = useMemo(() => {
    const gm = selectedTeam ? getTeamGeneralManager(gameState, selectedTeam.teamId) : null;
    // A5: „neuer GM“ gilt nur in der Saison des Wechsels.
    return gm ? { ...gm, assignment: { ...gm.assignment, ...gmWechselDerSaison(gm.assignment, gameState.season.id) } } : null;
  }, [gameState, selectedTeam?.teamId]) as ReturnType<typeof getTeamGeneralManager>;
  const {
    teamObjectiveOverview,
    selectedTeamObjectives,
    selectedBoardConfidence,
    selectedOpenObjectives,
    selectedHqGmStory,
    selectedHqInboxItems,
    selectedHqFinanceWarnings,
    selectedHqMoraleSummary,
    selectedTeamGmAxisShares,
    selectedTeamGmBiasHighlights,
    selectedTeamPlayerDemands,
  } = useFoundationCrossTabHomeV2({
    activeView,
    shouldBuildHomeV2Overview,
    shouldBuildTeamsView,
    shouldBuildMarketView,
    teamProfileTeamId,
    inboxGameState,
    gameState,
    gameInboxItems,
    selectedTeam,
    selectedStandingRow,
    selectedTeamGeneralManager,
  });

  const selectedTeamCaptainProfile = useMemo(
    () => (selectedTeam ? selectTeamCaptain(gameState, selectedTeam.teamId) : null),
    [gameState, selectedTeam?.teamId],
  );
  const selectedTeamCaptainPlayerId = useMemo(() => {
    if (!selectedTeam) {
      return null;
    }
    return (
      gameState.teamCaptains?.find(
        (entry) => entry.seasonId === gameState.season.id && entry.teamId === selectedTeam.teamId,
      )?.playerId ?? null
    );
  }, [gameState.season.id, gameState.teamCaptains, selectedTeam?.teamId]);
  const selectedTeamCaptainCandidates = useMemo(
    () => (selectedTeam ? buildCaptainCandidateProfiles(gameState, selectedTeam.teamId).slice(0, 8) : []),
    [gameState, selectedTeam?.teamId],
  );
  const selectedTeamPowers = useMemo(
    () =>
      selectedTeam
        ? getTeamPowerOptions({
            gameState,
            seasonId: gameState.season.id,
            teamId: selectedTeam.teamId,
            lineupId: null,
          })
        : [],
    [gameState, selectedTeam?.teamId],
  );

  const seasonDerivations = useSeasonDerivations({
    enabled: shouldLoadSeasonDerivations,
    gameState,
    saveId: activeSaveId,
    contentSignature: ableitungsKennung,
  });
  const seasonPointsLedger =
    shouldLoadSeasonLedger || shouldLoadTeamsRosterDisciplineLedger ? seasonDerivations.ledger : null;

  // Feld-Rennen-Ledger (Wave D · D1/D2/D4): geteilte, fog-sichere Datenquelle
  // für Feld-Form-Strip (letzte 5 Spieltage), feld-relative Home-KPIs und
  // Rang-Movement. `useSeasonDerivations` ist aus Performance-Gründen nur im
  // Fallback aktiv (`shouldLoadSeasonDerivations`), daher wird der bereits
  // memoisierte `fieldRaceLedger` bevorzugt und nur bei leerem Cache über den
  // sanktionierten Helper `buildFieldRaceLedger` (dieselbe Quelle) nachgezogen
  // — ohne die teure Voll-Derivation zu erzwingen.
  const fieldRaceLedger = useMemo(() => {
    /**
     * Serverseitige Projektion ZUERST: sie ist auf dem VOLLEN Save gerechnet und faehrt
     * mit jedem kompakten Payload mit (foundation-field-race-projection). Der Browser
     * haelt oft nur den beschnittenen Stand (matchdayResults/disciplineResults nur fuer
     * den aktiven Spieltag) — jeder lokale (Nach-)Bau, auch der der Derivationen,
     * zaehlt darauf hoechstens EINEN gespielten Spieltag und meldete auf Home mitten
     * in der Saison „erst 0 Spieltage" / „verbleibend 10".
     */
    const projection = gameState.seasonState.foundationFieldRace;
    if (projection && projection.seasonId === gameState.season.id && projection.matchdays.length > 0) {
      return hydriereFieldRaceProjection(projection);
    }
    const shared = seasonDerivations.fieldRaceLedger;
    if (shared.matchdays.length > 0) {
      return shared;
    }
    /**
     * On-demand aus dem bereits gebauten Punkte-Ledger (kein Doppel-Build) — aber NUR,
     * wenn es wirklich eines ist. Ist `useSeasonDerivations` auf der aktiven Ansicht
     * deaktiviert (z. B. Home), liefert es das EMPTY-Sentinel: ein Ledger-Objekt mit
     * null Punkt-Einträgen. Das wurde hier vorher als „vorberechnet" durchgereicht,
     * und `buildFieldRaceLedger` fand darin für KEINEN Spieltag Punkte — Home meldete
     * mitten in der Saison „erst 0 Spieltage", „verbleibend 10", leere Form, während
     * Teams/Leaders (mit aktiven Derivationen bzw. direkter Zählung) korrekt 4 sagten.
     * Ohne den Parameter rechnet `buildFieldRaceLedger` das Punkte-Ledger selbst aus
     * dem GameState — dieselbe Rechnung, die auch die Derivationen ausführen.
     */
    const precomputedLedger =
      seasonDerivations.ledger.pointEntries.length > 0 ? seasonDerivations.ledger : undefined;
    return buildFieldRaceLedger(gameState, gameState.season.id, precomputedLedger);
  }, [seasonDerivations.fieldRaceLedger, seasonDerivations.ledger, gameState]);

  /** Letzte bis zu 5 Spieltage des aktiven Teams (D1 Feld-Form-Strip). */
  const selectedTeamFieldRaceForm: FieldRaceLedgerEntry[] = useMemo(
    () => (selectedTeam ? getFieldRaceSeasonForm(fieldRaceLedger, selectedTeam.teamId) : []),
    [fieldRaceLedger, selectedTeam?.teamId],
  );

  /** Anzahl bereits GEWERTETER Spieltage (nicht die Länge des Spielplans). */
  const fieldRacePlayedMatchdayCount = countPlayedFieldRaceMatchdays(fieldRaceLedger);
  // Feldgröße der Rang-KPI: mit Liga-Split die eigene Liga, nicht alle Teams (21.11.).
  const fieldRaceTotalTeams = (() => {
    const ligen = ligaZuordnungDerSaison(gameState);
    const ownLeague = selectedTeam ? ligen?.[selectedTeam.teamId] ?? null : null;
    if (!ownLeague) return gameState.teams.length;
    return gameState.teams.filter((team) => ligen?.[team.teamId] === ownLeague).length;
  })();

  /**
   * Rang-Movement (Δ vs. letztem gewerteten Spieltag) je Team (D4).
   *
   * Vorher wurde der LETZTE Ledger-Eintrag gelesen. In einer laufenden Season ist das ein
   * künftiger Spieltag ohne Punkte — der Rang bleibt gleich, das Delta ist 0. Im Cockpit
   * stand deshalb "±0", obwohl das Team Plätze verloren hatte.
   */
  const fieldRaceRankDeltaByTeamId = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const teamId of fieldRaceLedger.rowsByTeamId.keys()) {
      map.set(teamId, getFieldRaceRankMovement(fieldRaceLedger, teamId));
    }
    return map;
  }, [fieldRaceLedger]);

  /**
   * Zweite Quelle derselben Bewegung, direkt aus `seasonState.standings`.
   *
   * Auf dem Saisonstand ist der Feld-Rennen-Ledger leer: `useSeasonDerivations`
   * läuft dort nicht (`shouldLoadSeasonDerivations` deckt die Teams-Ansicht ab,
   * nicht den Saisonstand) und liefert `EMPTY_DERIVATIONS`; der Nachbau unten
   * bekommt damit ein Punkte-Ledger ohne `pointEntries` und kann nichts finden.
   * Neu bauen hilft auch nicht, weil der kompakte Foundation-Payload
   * `matchdayResults` auf den aktiven Spieltag beschneidet.
   *
   * Ergebnis war eine Rang-Spalte ohne jede Bewegung — die ganze Saison lang, weil
   * die Rückfallebene `rankDiff` erst beim Saisonabschluss geschrieben wird.
   * `standings` überlebt den kompakten Payload vollständig und trägt mit
   * `matchdayBaselinePoints` den Stand vor der letzten Wertung.
   */
  const standingsMatchdayRankDeltaByTeamId = useMemo(
    () =>
      buildStandingsMatchdayRankDelta(
        // Bewegung je Liga (21.11.): ein ▲25 in einer 16er-Liga kam aus einem Ranking über 32 Teams.
        (gameState.teams ?? []).map((team) => ({
          teamId: team.teamId,
          teamName: team.name,
          league: ligaDerSaisonVon(gameState, team.teamId),
        })),
        gameState.seasonState?.standings,
        gameState,
      ),
    [gameState],
  );

  /**
   * Ledger zuerst (er kennt den ganzen Saisonverlauf), Standings-Baseline als
   * Rückfallebene. Beide lesen dieselbe Quelle für die Plätze (`tabellen-verlauf.ts`).
   */
  const resolveMatchdayRankDelta = useCallback(
    (teamId: string): number | null =>
      fieldRaceRankDeltaByTeamId.get(teamId) ?? standingsMatchdayRankDeltaByTeamId.get(teamId) ?? null,
    [fieldRaceRankDeltaByTeamId, standingsMatchdayRankDeltaByTeamId],
  );

  const homeFieldRaceRankMovement = selectedTeam ? resolveMatchdayRankDelta(selectedTeam.teamId) : null;

  const fullPlayerRatingsById = useMemo(() => {
    if (shouldBuildPlayerDirectory && playerDirectorySlice.ratingsById.size > 0 && !playerDirectorySlice.error) {
      return playerDirectorySlice.ratingsById;
    }
    if (shouldLoadSeasonLedger || seasonRatingsSlice.error) {
      return seasonDerivations.ratingsById;
    }
    if (seasonRatingsSlice.ratingsById.size > 0) {
      return seasonRatingsSlice.ratingsById;
    }
    return seasonDerivations.ratingsById;
  }, [
    playerDirectorySlice.error,
    playerDirectorySlice.ratingsById,
    seasonDerivations.ratingsById,
    seasonRatingsSlice.error,
    seasonRatingsSlice.ratingsById,
    shouldBuildPlayerDirectory,
    shouldLoadSeasonLedger,
  ]);
  const playerRatingsById = useMemo(() => {
    if (shouldBuildPlayerRatings) {
      return fullPlayerRatingsById;
    }
    if (shouldBuildTrainingView) {
      return pickRatingsForPlayerIds(
        fullPlayerRatingsById,
        rosterPlayers.map(({ player }) => player.id),
      );
    }
    return new Map();
  }, [fullPlayerRatingsById, rosterPlayers, shouldBuildPlayerRatings, shouldBuildTrainingView]);
  // KOPFZEILE (Chris 22.12.): die Kennzahl-Kacheln stehen auf jedem Reiter, also brauchen sie überall dieselben Bewertungen vom Server.
  // Ohne das zeigten Reiter ohne Bewertungen (z. B. die Inbox) in der Kaderstärke die alten Grundwerte. Gecacht wie die Seiten-Slices.
  const kopfRatingsSlice = useSeasonRatingsSlice({
    enabled: activeView !== "matchdayArena" && Boolean(activeSaveId) && activeSaveId !== "loading-save",
    saveId: activeSaveId,
    seasonId: gameState.season.id,
    contentSignature: leistungsSignature,
    source: readMeta.source,
  });
  const kopfRatingsById = kopfRatingsSlice.ratingsById.size > 0 ? kopfRatingsSlice.ratingsById : playerRatingsById;
  const {
    ppAreaRows,
    seasonHistorySnapshots,
    seasonOverviewOptions,
    sortedPpAreaRows,
    ppAreaRankClassMaps,
    ppAreaMetricPools,
    prizePreviewHardBlocked,
    prizePreviewRows,
    selectedPrizePreviewRow,
    seasonEndChampionRow,
    currentSeasonCashPrizeApplyLogs,
    prizeApplyState,
    prizeAuditCompact,
  } = useFoundationCrossTabSeasonPrize({
    activeView: activeView as FoundationViewId,
    shouldBuildPpAreaRows: shouldBuildPpAreaRowsGate,
    shouldBuildSeasonHistorySnapshots: shouldBuildSeasonHistorySnapshotsGate,
    shouldBuildSeasonOverviewOptions: shouldBuildSeasonOverviewOptionsGate,
    shouldLoadPrizePreviewFeed,
    gameState,
    seasonStandRows,
    seasonFormBonusByTeamId,
    tableSorts,
    prizePreviewFeed,
    cashApplyFeed,
    selectedTeam,
  });

  const selectedSeasonSnapshot = useMemo(
    () => seasonHistorySnapshots.find((snapshot) => snapshot.seasonId === seasonOverviewSeasonId) ?? null,
    [seasonHistorySnapshots, seasonOverviewSeasonId],
  );
  const isViewingArchivedSeason = selectedSeasonSnapshot != null && seasonOverviewSeasonId !== gameState.season.id;
  const selectedSeasonOverviewOption =
    seasonOverviewOptions.find((option) => option.seasonId === seasonOverviewSeasonId) ?? seasonOverviewOptions[0] ?? null;
  const selectedSeasonOverviewLabel = selectedSeasonOverviewOption?.seasonName ?? seasonOverviewSeasonId;
  const seasonOverviewSourceLabel = isViewingArchivedSeason
    ? `Archiv-Snapshot · ${selectedSeasonSnapshot?.archivedAt ? new Date(selectedSeasonSnapshot.archivedAt).toLocaleString("de-DE") : "lokal"}`
    : "Aktive Season · lokale Results";

  useFoundationSeasonOverviewFeedEffect({
    activeSaveId,
    gameStateSeasonId: gameState.season.id,
    seasonContentSignature,
    isFoundationBootstrapState,
    seasonOverviewSeasonId,
    setSeasonOverviewSeasonId,
    seasonStandingsFeed,
    seasonOverviewOptions,
    shouldLoadSeasonOverviewFeed,
    shouldLoadSeasonOverviewFeedActive,
    shouldLoadTeamsHistoryOverview,
    seasonOverviewScopeRef,
    reloadSeasonStandingsOverview,
  });

  const archivedSeasonDisciplineLeaderboards = useMemo(() => {
    if (!selectedSeasonSnapshot) {
      return [];
    }

    const disciplineRows = new Map<
      string,
      {
        disciplineId: string;
        disciplineName: string;
        players: Array<{
          playerId: string;
          playerName: string;
          teamCode: string | null;
          teamName: string | null;
          appearances: number;
          totalContribution: number | null;
          averageContribution: number | null;
          averageFinalScore: number | null;
        }>;
      }
    >();

    for (const player of selectedSeasonSnapshot.playerPerformances ?? []) {
      for (const discipline of player.disciplineBreakdown ?? []) {
        const bucket = disciplineRows.get(discipline.disciplineId) ?? {
          disciplineId: discipline.disciplineId,
          disciplineName: discipline.disciplineName,
          players: [],
        };
        bucket.players.push({
          playerId: player.playerId,
          playerName: player.playerName,
          teamCode: player.teamCode ?? null,
          teamName: player.teamName ?? null,
          appearances: discipline.appearances,
          totalContribution: discipline.totalContribution ?? null,
          averageContribution: discipline.averageContribution ?? null,
          averageFinalScore: discipline.averageFinalScore ?? null,
        });
        disciplineRows.set(discipline.disciplineId, bucket);
      }
    }

    return Array.from(disciplineRows.values())
      .map((entry) => ({
        ...entry,
        players: entry.players
          .sort((left, right) => {
            const contributionDelta =
              (right.totalContribution ?? Number.NEGATIVE_INFINITY) -
              (left.totalContribution ?? Number.NEGATIVE_INFINITY);
            if (contributionDelta !== 0) {
              return contributionDelta;
            }
            return (right.averageFinalScore ?? Number.NEGATIVE_INFINITY) - (left.averageFinalScore ?? Number.NEGATIVE_INFINITY);
          })
          .slice(0, 6),
      }))
      .sort((left, right) => left.disciplineName.localeCompare(right.disciplineName, "de"));
  }, [selectedSeasonSnapshot]);

  const {
    disciplineRankRows,
    sortedDisciplineRankRows,
    disciplineLeaderEntries,
    seasonDisciplineScheduleRows,
    seasonBriefingScheduleReady,
    currentMatchdayDisciplineSchedule,
    visibleDisciplineConfigRows,
    isViewingArchivedRanksSeason,
    ranksArchiveMissing,
    isLeagueSplitActiveForRanks,
  } = useFoundationCrossTabDisciplineRanks({
    activeView: activeView as FoundationViewId,
    shouldBuildTeamsHeavyComparison,
    shouldLoadSeasonOverviewFeed,
    isFoundationBootstrapState,
    gameState,
    activeSaveId,
    orderedDisciplines,
    disciplineCategoryFilter,
    ranksSeasonId: seasonOverviewSeasonId || gameState.season.id,
    seasonHistorySnapshots,
    tableSorts,
    activeTeamId: selectedTeamId,
    rankLeagueFilter,
  });
  const rankLeaderCards = disciplineLeaderEntries;

  const currentAreaRanksByTeamId = useMemo(() => {
    if (shouldBuildDisciplineRanks && disciplineRankRows.length > 0) {
      return new Map(
        disciplineRankRows.map((row) => [
          row.team.teamId,
          {
            pow: row.scorePack.pow > 0 ? row.powRank || null : null,
            spe: row.scorePack.spe > 0 ? row.speRank || null : null,
            men: row.scorePack.men > 0 ? row.menRank || null : null,
            soc: row.scorePack.soc > 0 ? row.socRank || null : null,
          },
        ]),
      );
    }

    if (!shouldBuildTeamsView && activeView !== "teamProfile") {
      return new Map<string, { pow: number | null; spe: number | null; men: number | null; soc: number | null }>();
    }

    const powRankMap = buildSharedRankMap(
      seasonStandRows.map((row) => ({ teamId: row.teamId, value: row.ppsPow ?? 0 })),
    );
    const speRankMap = buildSharedRankMap(
      seasonStandRows.map((row) => ({ teamId: row.teamId, value: row.ppsSpe ?? 0 })),
    );
    const menRankMap = buildSharedRankMap(
      seasonStandRows.map((row) => ({ teamId: row.teamId, value: row.ppsMen ?? 0 })),
    );
    const socRankMap = buildSharedRankMap(
      seasonStandRows.map((row) => ({ teamId: row.teamId, value: row.ppsSoc ?? 0 })),
    );

    return new Map(
      seasonStandRows.map((row) => {
        const hasActiveRoster = row.rosterCount > 0;
        return [
          row.teamId,
          {
            pow: hasActiveRoster && (row.ppsPow ?? 0) > 0 ? powRankMap.get(row.teamId) ?? null : null,
            spe: hasActiveRoster && (row.ppsSpe ?? 0) > 0 ? speRankMap.get(row.teamId) ?? null : null,
            men: hasActiveRoster && (row.ppsMen ?? 0) > 0 ? menRankMap.get(row.teamId) ?? null : null,
            soc: hasActiveRoster && (row.ppsSoc ?? 0) > 0 ? socRankMap.get(row.teamId) ?? null : null,
          },
        ] as const;
      }),
    );
  }, [activeView, disciplineRankRows, seasonStandRows, shouldBuildDisciplineRanks, shouldBuildTeamsView]);

  const selectedHqAxisSummary = null;

  // F4 (eine Quelle pro Größe): Office-Kopf und Home-Radar zeigen dieselbe
  // Achsen-Zusammenfassung — Ø Top-6 je Achse über computeTeamTopSixAxisStats,
  // dieselbe Basis wie die Markt-Impact-Vorschau. Vorher: Ganzkader-Schnitt
  // hier gegen Top-6-Portrait-Schnitt im Radar (54/39/39/41 vs. 55/40/42/44).
  const selectedTeamTopSixAxisStats = useMemo(
    () => computeTeamTopSixAxisStats(rosterPlayers.map(({ player }) => player)),
    [rosterPlayers],
  );

  const {
    selectedRosterTableRows,
    buildTeamDetailDrawerData,
    teamProfileData,
  } = useFoundationCrossTabTeamsRoster({
    shouldBuildTeamsView,
    shouldBuildHomeV2Overview,
    shouldBuildMarketView,
    teamProfileTeamId,
    canonicalSeasonLabel,
    gameState,
    rosterPlayers,
    playerRatingsById,
    seasonStandRows,
    seasonStandRowsSeasonId: seasonOverviewSeasonId || gameState.season.id,
    activeSaveId,
    currentAreaRanksByTeamId,
    seasonPointsLedger,
    playerDirectorySlice,
    teamObjectiveOverview,
    currentMatchdayDisciplineSchedule,
    manageableTeamIds: foundationManageableTeamIds,
  });

  const playerSeasonPerformanceMap = useMemo(
    () => {
      const shouldBuild =
        shouldBuildTrainingView ||
        shouldBuildPlayerDirectory ||
        shouldBuildMarketView ||
        shouldBuildHomeV2Overview ||
        isMarketSellPanelOpen;
      if (!shouldBuild || !shouldLoadSeasonDerivations) {
        return new Map();
      }
      return seasonDerivations.performanceByPlayerId;
    },
    [
      isMarketSellPanelOpen,
      seasonDerivations.performanceByPlayerId,
      shouldBuildHomeV2Overview,
      shouldBuildMarketView,
      shouldBuildPlayerDirectory,
      shouldBuildTrainingView,
      shouldLoadSeasonDerivations,
    ],
  );
  const playerLeagueCareerStatsMap = useMemo(
    () => {
      if (shouldBuildPlayerDirectory && playerDirectorySlice.payload && !playerDirectorySlice.error) {
        return new Map(Object.entries(playerDirectorySlice.careerStatsByPlayerId));
      }
      return shouldBuildPlayerDirectory
        ? buildPlayerLeagueCareerStatsMap(gameState, {
            currentSeasonPerformanceByPlayerId: playerSeasonPerformanceMap,
            currentSeasonLedger: seasonPointsLedger,
          })
        : new Map();
    },
    [
      gameState,
      playerDirectorySlice.careerStatsByPlayerId,
      playerDirectorySlice.error,
      playerDirectorySlice.payload,
      playerSeasonPerformanceMap,
      seasonPointsLedger,
      shouldBuildPlayerDirectory,
    ],
  );
  const marketSellPlayerContext = useMemo(() => {
    const playerId =
      marketSellPreview?.player?.id ??
      marketSellPreview?.activePlayer?.playerId ??
      marketSellSubject?.playerId ??
      null;
    if (!playerId) {
      return null;
    }

    const teamId =
      marketSellPreview?.team?.id ??
      gameState.rosters.find((entry) => entry.id === marketSellPreview?.activePlayer?.id || entry.id === marketSellSubject?.activePlayerId)?.teamId ??
      selectedTeam.teamId;
    const player = gameState.players.find((entry) => entry.id === playerId) ?? null;
    const rosterEntry =
      gameState.rosters.find((entry) => entry.id === marketSellPreview?.activePlayer?.id) ??
      gameState.rosters.find((entry) => entry.id === marketSellSubject?.activePlayerId) ??
      gameState.rosters.find((entry) => entry.playerId === playerId && entry.teamId === teamId) ??
      null;
    const rating = playerRatingsById.get(playerId) ?? null;
    const performance = playerSeasonPerformanceMap.get(playerId) ?? null;
    const teamById = new Map(gameState.teams.map((team) => [team.teamId, team]));
    const transferEvents = gameState.transferHistory
      .filter((entry) => entry.playerId === playerId)
      .sort((left, right) => {
        const rightTime = Date.parse(right.happenedAt);
        const leftTime = Date.parse(left.happenedAt);
        if (Number.isFinite(rightTime) && Number.isFinite(leftTime) && rightTime !== leftTime) {
          return rightTime - leftTime;
        }
        return right.seasonId.localeCompare(left.seasonId, "de", { numeric: true });
      })
      .slice(0, 5)
      .map((entry) => ({
        id: entry.id,
        type: entry.transferType,
        label: getTransferTypeLabel(entry.transferType),
        seasonLabel: entry.seasonLabel ?? entry.seasonId,
        phase: entry.phase ?? "—",
        fee: entry.fee,
        salary: entry.salary,
        marketValue: entry.marketValue,
        fromTeam: entry.fromTeamId ? teamById.get(entry.fromTeamId)?.shortCode ?? entry.fromTeamId : "Free",
        toTeam: entry.toTeamId ? teamById.get(entry.toTeamId)?.shortCode ?? entry.toTeamId : "Free",
      }));
    const latestBuyForCurrentTeam =
      [...gameState.transferHistory]
        .filter((entry) => entry.playerId === playerId && entry.transferType === "buy" && entry.toTeamId === teamId)
        .sort((left, right) => Date.parse(right.happenedAt) - Date.parse(left.happenedAt))[0] ?? null;
    const purchasePrice =
      latestBuyForCurrentTeam?.fee ??
      rosterEntry?.purchasePrice ??
      marketSellPreview?.activePlayer?.purchasePrice ??
      null;
    const currentMarketValue = player
      ? getPlayerDisplayMarketValue(player)
      : marketSellPreview?.marketValueReference ?? null;
    const rosterMarketValue = player && rosterEntry ? getRosterEntryDisplayMarketValue(rosterEntry, player) : marketSellPreview?.activePlayer?.currentValue ?? null;
    const marketValueDelta = player && rosterEntry ? getPlayerDisplayMarketValueDelta(player, rosterEntry, gameState) : null;
    const salary = player && rosterEntry ? getRosterEntryDisplaySalary(rosterEntry, player) : marketSellPreview?.activePlayer?.salary ?? null;
    const salaryDelta = player && rosterEntry ? getRosterEntrySalaryDelta(rosterEntry, player, gameState) : null;
    const saleProfit =
      marketSellPreview?.salePrice != null && purchasePrice != null
        ? roundViewNumber(marketSellPreview.salePrice - purchasePrice, 2)
        : marketSellPreview?.profit ?? null;
    const areaRows = [
      { key: "POW", value: rating?.ppPow ?? performance?.pointsByArea.pow ?? null, tone: "power" },
      { key: "SPE", value: rating?.ppSpe ?? performance?.pointsByArea.spe ?? null, tone: "speed" },
      { key: "MEN", value: rating?.ppMen ?? performance?.pointsByArea.men ?? null, tone: "mental" },
      { key: "SOC", value: rating?.ppSoc ?? performance?.pointsByArea.soc ?? null, tone: "social" },
    ];

    return {
      player,
      rosterEntry,
      rating,
      performance,
      transferEvents,
      purchasePrice,
      currentMarketValue,
      rosterMarketValue,
      marketValueDelta,
      salary,
      salaryDelta,
      saleProfit,
      areaRows,
      recentMatchdays: performance?.matchdayBreakdown.slice(0, 4) ?? [],
      topDisciplines: performance?.topDisciplineRows.slice(0, 4) ?? [],
    };
  }, [
    gameState.players,
    gameState.rosters,
    gameState.teams,
    gameState.transferHistory,
    marketSellPreview,
    marketSellSubject,
    playerRatingsById,
    playerSeasonPerformanceMap,
    selectedTeam.teamId,
  ]);
  const selectedTeamFacilityState = useMemo(
    () => getTeamFacilityState(gameState, selectedTeam.teamId),
    [gameState, selectedTeam.teamId],
  );
  const {
    activeManagerLineupSubmitted,
    activeManagerLineupReady,
    aiLineupMissingTeamIds,
    homeNextMatchdayStatus,
    matchdaySummary,
    matchdaySummaryOptions,
    activeMatchdaySummaryId,
    activeTeamMatchdaySummaryRow,
    ensureAiLineupsForCurrentMatchday,
  } = useFoundationCrossTabMatchdayLineup({
    activeView,
    gameState,
    activeManagerTeamId,
    aiLineupEnsureTeams,
    currentMatchdayDisciplineSchedule,
    selectedMatchdaySummaryId,
    activeSaveId,
    readMetaSource: readMeta.source,
    readMetaReadOnly: readMeta.readOnly,
    roomContext,
    foundationSaveMode,
    aiLineupEnsureBusy,
    setAiLineupEnsureBusy,
    setAiLineupEnsureFeed,
    loadSave,
  });
  const {
    localSeasonTransitionGate,
    seasonSetupFlow,
    seasonBriefingData,
    seasonReadinessChecklist,
  } = useFoundationCrossTabSeasonBriefing({
    activeView,
    seasonBriefingOpen,
    activeSaveId,
    activeManagerTeamId,
    gameState,
    // KOOP: die EIGENE Sicht statt des geteilten Top-Level-`newGameFlow` — sonst zeigt der
    // Einstiegs-Checklisten-Block (Home) Chris' Fortschritt auch fuer Franky an.
    newGameFlow: activeNewGameFlow,
    // Paket B: fuer den Host-Vorbehalt am Saisonwechsel-Gate — siehe Kommentar dort. Das
    // Cockpit-Panel selbst bekommt weiterhin KEIN Raum-Wissen, nur das fertige Gate.
    roomContext,
    roomLiveState,
    selectedTeam,
    rosterPlayers,
    selectedTeamFacilityState,
    selectedTeamSponsorContract,
    currentMatchdayDisciplineSchedule,
    homeNextMatchdayStatus,
    seasonDisciplineScheduleRows,
    prizePreviewFeed,
  });
  const {
    trainingPlayerForecastRows,
    trainingForecastSummary,
    trainingDevelopmentSummary,
    filteredTrainingPlayerForecastRows,
    trainingLoadPlanByPlayerId,
    trainingPlayerRowViews,
    playerProfileTrainingRow,
    trainingFacilityRows,
    selectedTrainingFacilityPreview,
    trainingFacilityForecast,
    trainingFacilitySeasonEndFinance,
    trainingFacilityEffectPreview,
    teamBeliebtheit,
    trainingV2ModeOptions,
  } = useFoundationCrossTabTraining({
    // Compact-tab derivations now live in `FoundationTrainingCompactShellHost`
    // (Foundation Perf Phase 3): the parent scope hook no longer pays for the
    // whole-roster `buildOrganicSeasonProgression` pass when only the compact
    // training tab is active. Facilities view and player-profile training row
    // still need the shared forecast rows, so those flags stay unchanged.
    shouldBuildTrainingView: shouldBuildTrainingFacilitiesView,
    shouldBuildTrainingCompactView: false,
    shouldBuildTrainingFacilitiesView,
    shouldBuildPlayerProfileTrainingRow,
    gameState,
    selectedTeam,
    selectedTeamFacilityState,
    rosterPlayers,
    playerRatingsById,
    playerSeasonPerformanceMap,
    trainingModeDraft,
    trainingClassDraft,
    trainingDevelopmentFilter,
    trainingFacilityPreviewId,
    playerProfileData,
    readMeta,
  });

  const { orderedIds: playerDirectoryOrderedIds, sortRows: sortPlayerDirectoryRows } =
    usePlayerDirectorySortWorker();
  const {
    leaguePlayerHeatPools,
    playerScopeRows,
    playerClassOptions,
    playersTableScopeRows,
    playersTableRows,
    sortedPlayersTableRows,
    displayedPlayersTableRows,
    playerBracketCounts,
  } = useFoundationCrossTabPlayerDirectory({
    activeView: activeView as FoundationViewId,
    shouldBuildPlayerDirectory,
    shouldBuildMarketView,
    shouldBuildTeamHistory,
    showExtendedTeamPanels,
    selectedTeamDetailTab,
    // Beide gehoerten schon immer hierher, kamen beim Umbau aber abhanden: ohne `homeV2Tab` gilt
    // jeder HQ-Unterreiter als „Uebersicht" und baut die Heat-Pools mit, ohne `homeV2OverviewHeavyReady`
    // rechnet die Uebersicht sofort statt im Leerlauf.
    homeV2Tab,
    homeV2OverviewHeavyReady,
    gameState,
    playerRatingsById,
    playerDirectorySlice,
    playerScope,
    playerSeasonPerformanceMap,
    seasonPointsLedger,
    deferredPlayerTeamFilter,
    deferredPlayerClassFilter,
    deferredPlayerBracketFilter,
    tableSorts,
    playerDirectoryOrderedIds,
    sortPlayerDirectoryRows,
  });
  const {
    transferSellMarkerKeySet,
    transferWishlistEntries,
    transferWishlistEntriesForMarketV2,
    scoutingHubV2TargetSections,
    scoutingHubV2Visibility,
    scoutingQueueEntries,
    scoutingFocusSummary,
    scoutingReport,
    hqTransferWishlistEntries,
    hqTransferSellMarkers,
    hqContractExpiringCount,
    hqTrainingFocusCount,
  } = useFoundationCrossTabMarketFilters({
    activeView: activeView as FoundationViewId,
    shouldBuildMarketView,
    shouldBuildScoutingHubView,
    shouldBuildTeamsView,
    shouldBuildHomeV2Overview,
    activeSaveId,
    gameState,
    selectedTeam,
    selectedTeamFacilityState,
    scoutingReportSelectedPlayerId,
    selectedRosterTableRows,
  });

  const seasonModeColumns = useMemo(
    () => {
      const contractColumns = getSaisonstandExpertContractColumns();
      const columnById = new Map(seasonTableColumns.map((column) => [column.id, column]));
      return contractColumns
        .map((column) => columnById.get(column.normalizedKey))
        .filter((column): column is FoundationTableColumn => Boolean(column));
    },
    [seasonTableColumns],
  );
  const visibleSeasonTableColumns = useMemo(() => seasonModeColumns, [seasonModeColumns]);
  const seasonTablePinnedOffsets = useMemo(() => {
    const pinnedIds = new Set<string>(["platz", "mannschaft", "punkte"]);
    let currentLeft = 0;
    const offsets = new Map<string, number>();
    for (const column of visibleSeasonTableColumns) {
      if (!pinnedIds.has(column.id)) {
        continue;
      }
      offsets.set(column.id, currentLeft);
      currentLeft += getSeasonTableColumnWidth(column);
    }
    return offsets;
  }, [visibleSeasonTableColumns]);
  const visiblePlayersTableColumns = useMemo(
    () =>
      applyStoredColumnOrder(
        playersTableColumns,
        tableColumnPreferences.playersTable?.columnOrder,
        getTablePinnedLeftIds("playersTable"),
        getTablePinnedRightIds("playersTable"),
      ).filter((column) => isTableColumnVisible("playersTable", column.id, column.visibleByDefault)),
    [playersTableColumns, tableColumnPreferences],
  );

  const visibleTransferHistoryColumns = useMemo(
    () =>
      applyStoredColumnOrder(
        transferHistoryColumns,
        tableColumnPreferences.transferHistoryTable?.columnOrder,
        getTablePinnedLeftIds("transferHistoryTable"),
        getTablePinnedRightIds("transferHistoryTable"),
      ).filter((column) =>
        isTableColumnVisible("transferHistoryTable", column.id, column.visibleByDefault),
      ),
    [transferHistoryColumns, tableColumnPreferences],
  );
  const visibleDisciplineRanksColumns = useMemo(
    () =>
      applyStoredColumnOrder(
        disciplineRanksColumns,
        tableColumnPreferences.disciplineRanksTable?.columnOrder,
        getTablePinnedLeftIds("disciplineRanksTable"),
        getTablePinnedRightIds("disciplineRanksTable"),
      ).filter((column) =>
        isTableColumnVisible("disciplineRanksTable", column.id, column.visibleByDefault),
      ),
    [disciplineRanksColumns, tableColumnPreferences],
  );
  const visibleDisciplineConfigColumns = useMemo(
    () =>
      applyStoredColumnOrder(
        disciplineConfigTableColumns,
        tableColumnPreferences.disciplineConfigTable?.columnOrder,
        getTablePinnedLeftIds("disciplineConfigTable"),
        getTablePinnedRightIds("disciplineConfigTable"),
      ).filter((column) =>
        isTableColumnVisible("disciplineConfigTable", column.id, column.visibleByDefault),
      ),
    [disciplineConfigTableColumns, tableColumnPreferences],
  );
  const scrollSeasonTableToColumn = (columnId: string) => {
    const shell = seasonTableShellRef.current;
    if (!shell) {
      return;
    }

    const targetIndex = visibleSeasonTableColumns.findIndex((column) => column.id === columnId);
    if (targetIndex < 0) {
      return;
    }

    const left = visibleSeasonTableColumns
      .slice(0, targetIndex)
      .reduce((sum, column) => sum + getSeasonTableColumnWidth(column), 0);

    shell.scrollTo({
      left: Math.max(left - 18, 0),
      behavior: "smooth",
    });
  };

  const visibleTransfermarktColumns = useMemo(
    () =>
      applyStoredColumnOrder(
        transfermarktColumns,
        tableColumnPreferences.transferMarketTable?.columnOrder,
        getTablePinnedLeftIds("transferMarketTable"),
        getTablePinnedRightIds("transferMarketTable"),
      ).filter((column) => isTableColumnVisible("transferMarketTable", column.id, true)),
    [tableColumnPreferences, transfermarktColumns],
  );

  const transferMarketRows = useMemo(() => {
    if (!shouldBuildMarketView) {
      return [];
    }

    return (marketFeed?.items ?? [])
      .map((item, index) => ({
        id: `derived-free-agent-${index + 1}`,
        item,
        sortRecommendation: marketSelectedTeam ? item.fitSource : "watch",
      }))
      .filter((entry) => {
        const normalizedMarketSearch = deferredMarketSearch.trim().toLowerCase();
        const matchesSearch =
          normalizedMarketSearch.length === 0 ||
          entry.item.name.toLowerCase().includes(normalizedMarketSearch);
        const matchesClass = marketClassFilter === "ALL" || entry.item.className === marketClassFilter;
        const matchesRace = marketRaceFilter === "ALL" || entry.item.race === marketRaceFilter;
        const matchesSubclass =
          marketSubclassFilter === "ALL" || entry.item.subclasses.includes(marketSubclassFilter);
        const matchesAlignment = marketAlignmentFilter === "ALL" || entry.item.alignment === marketAlignmentFilter;
        const matchesGender = marketGenderFilter === "ALL" || entry.item.gender === marketGenderFilter;
        const matchesPositiveTrait =
          marketPositiveTraitFilter === "ALL" || entry.item.traitsPositive.includes(marketPositiveTraitFilter);
        const matchesNegativeTrait =
          marketNegativeTraitFilter === "ALL" || entry.item.traitsNegative.includes(marketNegativeTraitFilter);
        const matchesBracket = marketBracketFilter === "ALL" || String(entry.item.bracket ?? "") === marketBracketFilter;
        const matchesValue = (entry.item.marketValue ?? Number.POSITIVE_INFINITY) <= marketMaxValue;
        const matchesSalary = (entry.item.salary ?? Number.POSITIVE_INFINITY) <= marketMaxSalary;
        const matchesRatio = (entry.item.marketValueSalaryRatio ?? Number.NEGATIVE_INFINITY) >= marketMinRatio;
        const matchesPow = (entry.item.pow ?? Number.NEGATIVE_INFINITY) >= marketMinPow;
        const matchesSpe = (entry.item.spe ?? Number.NEGATIVE_INFINITY) >= marketMinSpe;
        const matchesMen = (entry.item.men ?? Number.NEGATIVE_INFINITY) >= marketMinMen;
        const matchesSoc = (entry.item.soc ?? Number.NEGATIVE_INFINITY) >= marketMinSoc;

        return (
          matchesSearch &&
          matchesClass &&
          matchesRace &&
          matchesSubclass &&
          matchesAlignment &&
          matchesGender &&
          matchesPositiveTrait &&
          matchesNegativeTrait &&
          matchesBracket &&
          matchesValue &&
          matchesSalary &&
          matchesRatio &&
          matchesPow &&
          matchesSpe &&
          matchesMen &&
          matchesSoc
        );
      });
  }, [
    marketAlignmentFilter,
    marketClassFilter,
    marketBracketFilter,
    marketFeed,
    marketGenderFilter,
    marketMaxSalary,
    marketMaxValue,
    marketMinMen,
    marketMinPow,
    marketMinRatio,
    marketMinSoc,
    marketMinSpe,
    marketNegativeTraitFilter,
    marketPositiveTraitFilter,
    marketRaceFilter,
    deferredMarketSearch,
    marketSelectedTeam,
    shouldBuildMarketView,
    marketSubclassFilter,
  ]);

  const historyPlayerById = useMemo(
    () => (shouldBuildTransferHistoryView ? new Map(gameState.players.map((player) => [player.id, player] as const)) : new Map()),
    [gameState.players, shouldBuildTransferHistoryView],
  );
  const transferHistoryProfitById = useMemo(() => {
    if (!shouldBuildTransferHistoryView) {
      return new Map<string, number | null>();
    }

    const purchaseMap = new Map<string, number>();
    const profitByTransferId = new Map<string, number | null>();
    const sortedEntries = [...(historyFeed?.items ?? [])].sort(
      (left, right) => Date.parse(left.happenedAt) - Date.parse(right.happenedAt),
    );

    for (const entry of sortedEntries) {
      if (entry.type === "buy" && entry.toTeamId) {
        purchaseMap.set(`${entry.toTeamId}:${entry.playerId}`, entry.fee);
        continue;
      }

      if (entry.type === "sell" && entry.fromTeamId) {
        const key = `${entry.fromTeamId}:${entry.playerId}`;
        const previousBuyFee = purchaseMap.get(key);
        profitByTransferId.set(entry.transferId, previousBuyFee != null ? roundViewNumber(entry.fee - previousBuyFee, 2) : null);
        purchaseMap.delete(key);
      }
    }

    return profitByTransferId;
  }, [historyFeed, shouldBuildTransferHistoryView]);
  const transferHistoryClassOptions = useMemo(
    () =>
      shouldBuildTransferHistoryView
        ? Array.from(
            new Set(
              (historyFeed?.items ?? [])
                .map((entry) => historyPlayerById.get(entry.playerId)?.className ?? null)
                .filter(Boolean) as string[],
            ),
          ).sort((left, right) => left.localeCompare(right))
        : [],
    [historyFeed, historyPlayerById, shouldBuildTransferHistoryView],
  );
  const transferHistorySourceOptions = useMemo(
    () =>
      shouldBuildTransferHistoryView
        ? Array.from(new Set((historyFeed?.items ?? []).map((entry) => entry.source ?? "missing_source"))).sort(
            (left, right) => left.localeCompare(right),
          )
        : [],
    [historyFeed, shouldBuildTransferHistoryView],
  );

  const transferHistoryRows = useMemo(() => {
    if (!shouldBuildTransferHistoryView) {
      return [];
    }

    return (historyFeed?.items ?? [])
      .map((entry) => {
        const player = historyPlayerById.get(entry.playerId) ?? null;
        const portrait = getPlayerPortraitModel({
          id: entry.playerId,
          name: entry.playerName,
          portraitUrl: player?.portraitUrl ?? null,
          portraitPath: player?.portraitPath ?? null,
        });
        const playerRating = playerRatingsById.get(entry.playerId) ?? null;
        const normalizedSource = entry.source ?? "missing_source";
        const economyBenchmark = player ? resolvePlayerEconomyContract({ playerId: player.id, player }) : null;
        const salaryBenchmark =
          entry.type === "buy" && economyBenchmark?.expectedSalary != null
            ? economyBenchmark.expectedSalary
            : null;
        const salaryDelta =
          salaryBenchmark != null && Number.isFinite(entry.salary)
            ? roundViewNumber(entry.salary - salaryBenchmark, 2)
            : null;

        return {
          ...entry,
          player,
          portraitUrl: portrait.previewSrc ?? portrait.src,
          portraitInitials: portrait.initials,
          seasonLabel: entry.seasonLabel ?? entry.seasonId,
          className: player?.className ?? null,
          race: player?.race ?? null,
          pow: player?.coreStats.pow ?? null,
          spe: player?.coreStats.spe ?? null,
          men: player?.coreStats.men ?? null,
          soc: player?.coreStats.soc ?? null,
          ovr: playerRating?.ovrNormalized ?? null,
          pps: playerRating?.ppsSeason ?? null,
          mvs: playerRating?.mvs ?? null,
          guv: entry.type === "sell" ? entry.guv ?? transferHistoryProfitById.get(entry.transferId) ?? null : null,
          salaryBenchmark,
          salaryDelta,
          sourceKey: normalizedSource,
          sourceLabel: getTransferSourceLabel(entry.source),
        };
      })
      .filter((entry) => {
        const normalizedHistorySearch = deferredHistorySearch.trim().toLowerCase();
        const matchesSeason =
          historySeasonFilter === HISTORY_ALL_SEASONS_FILTER ||
          entry.seasonId === historySeasonFilter ||
          entry.seasonLabel === historySeasonFilter;
        const matchesType = historyTypeFilter === "ALL" || entry.type === historyTypeFilter;
        const matchesTeam =
          historyTeamFilter === "ALL" || entry.fromTeamId === historyTeamFilter || entry.toTeamId === historyTeamFilter;
        const matchesClass = historyClassFilter === "ALL" || entry.className === historyClassFilter;
        const matchesSource = historySourceFilter === "ALL" || entry.sourceKey === historySourceFilter;
        const matchesSearch =
          normalizedHistorySearch.length === 0 ||
          entry.playerName.toLowerCase().includes(normalizedHistorySearch);

        return matchesSeason && matchesType && matchesTeam && matchesClass && matchesSource && matchesSearch;
      });
  }, [
    historyFeed,
    deferredHistorySearch,
    historySeasonFilter,
    historyTeamFilter,
    historyTypeFilter,
    historyClassFilter,
    historyPlayerById,
    historySourceFilter,
    playerRatingsById,
    shouldBuildTransferHistoryView,
    transferHistoryProfitById,
  ]);

  const transferHistorySummary = useMemo(() => {
    const buyRows = transferHistoryRows.filter((row) => row.type === "buy");
    const sellRows = transferHistoryRows.filter((row) => row.type === "sell");
    const totalFee = transferHistoryRows.reduce((sum, row) => sum + row.fee, 0);
    const buyFee = buyRows.reduce((sum, row) => sum + row.fee, 0);
    const sellFee = sellRows.reduce((sum, row) => sum + row.fee, 0);
    const sellProfitRows = sellRows.filter((row) => row.guv != null);
    const totalProfit = sellProfitRows.reduce((sum, row) => sum + (row.guv ?? 0), 0);

    return {
      count: transferHistoryRows.length,
      buyFee,
      sellFee,
      averageFee: transferHistoryRows.length > 0 ? totalFee / transferHistoryRows.length : null,
      averageProfit: sellProfitRows.length > 0 ? totalProfit / sellProfitRows.length : null,
      netTransferBalance: sellFee - buyFee,
    };
  }, [transferHistoryRows]);
  const transferHistorySeasonBreakdown = useMemo(() => {
    if (!shouldBuildTransferHistoryView) {
      return [];
    }

    const counts = new Map<string, number>();
    for (const entry of historyFeed?.items ?? []) {
      const label = entry.seasonLabel ?? entry.seasonId;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    return Array.from(counts.entries()).sort(([left], [right]) =>
      left.localeCompare(right, "de", { numeric: true }),
    );
  }, [historyFeed, shouldBuildTransferHistoryView]);
  const transferHistoryRequestedSeasonLabel = historyFeed?.saveContext?.requestedSeasonId ?? "Alle Seasons";
  const transferHistoryResolvedSeasonLabel =
    historyFeed?.saveContext?.requestedSeasonId == null
      ? "Alle Seasons"
      : historyFeed?.saveContext?.resolvedSeasonId ?? historyFeed?.scope?.seasonId ?? gameState.season.id;

  const hasSeasonResultsForHome = useMemo(
    () => {
      if (!shouldBuildHomeV2Overview) {
        return false;
      }
      return (
      seasonStandRows.some((row) => (row.points ?? 0) > 0) ||
      (gameState.seasonState.matchdayResults ?? []).some(
        (result) => result.seasonId === gameState.season.id && result.status === "preview_applied",
      )
      );
    },
    [gameState.season.id, gameState.seasonState.matchdayResults, seasonStandRows, shouldBuildHomeV2Overview],
  );
  const homeLeagueRows = useMemo(() => {
    if (!shouldBuildHomeV2Overview) {
      return [];
    }
    const rankedRows = [...seasonStandRows].sort((left, right) => {
      const leftRank = left.rank ?? Number.POSITIVE_INFINITY;
      const rightRank = right.rank ?? Number.POSITIVE_INFINITY;
      if (leftRank !== rightRank) {
        return leftRank - rightRank;
      }
      return (right.points ?? 0) - (left.points ?? 0);
    });
    const activeIndex = rankedRows.findIndex((row) => row.teamId === activeManagerTeamId);
    const selectedIndexes = new Set<number>();
    rankedRows.slice(0, 5).forEach((_, index) => selectedIndexes.add(index));
    if (activeIndex >= 0) {
      selectedIndexes.add(activeIndex);
      selectedIndexes.add(activeIndex - 1);
      selectedIndexes.add(activeIndex + 1);
    }

    return Array.from(selectedIndexes)
      .filter((index) => index >= 0 && index < rankedRows.length)
      .sort((left, right) => left - right)
      .map((index) => rankedRows[index]!);
  }, [activeManagerTeamId, seasonStandRows, shouldBuildHomeV2Overview]);
  const homeOwnerTeamRows = useMemo(() => {
    if (!shouldBuildHomeV2Overview) {
      return [];
    }
    const ownerTeams = filterTeamsByControlScope(gameState.teams, resolvedTeamControlSettings, "my_teams", effectiveActiveOwnerId);
    const ownerTeamIds = new Set(ownerTeams.map((team) => team.teamId));
    return seasonStandRows
      .filter((row) => ownerTeamIds.has(row.teamId))
      .sort((left, right) => (left.rank ?? Number.POSITIVE_INFINITY) - (right.rank ?? Number.POSITIVE_INFINITY));
  }, [effectiveActiveOwnerId, gameState.teams, resolvedTeamControlSettings, seasonStandRows, shouldBuildHomeV2Overview]);
  const homeMultiplayerOwnerGroups = useMemo(() => {
    if (!shouldBuildHomeV2Overview) {
      return [];
    }
    const standingsByTeamId = new Map(seasonStandRows.map((row) => [row.teamId, row]));
    const teamById = new Map(gameState.teams.map((team) => [team.teamId, team]));

    return teamOwners
      .filter((owner) => owner.controlledTeamIds.length > 0 || owner.ownerId === AI_OWNER_ID)
      .map((owner) => {
        const teamIds = owner.ownerId === AI_OWNER_ID
          ? aiTeams.map((team) => team.teamId)
          : owner.controlledTeamIds;
        const rows = teamIds
          .map((teamId) => {
            const standingsRow = standingsByTeamId.get(teamId);
            const team = teamById.get(teamId);
            return {
              teamId,
              teamCode: standingsRow?.teamCode ?? team?.shortCode ?? teamId,
              teamName: standingsRow?.teamName ?? team?.name ?? teamId,
              rank: standingsRow?.rank ?? null,
              points: standingsRow?.points ?? null,
              cash: standingsRow?.cash ?? team?.cash ?? null,
              guv: standingsRow?.guv ?? null,
              salaryTotal: standingsRow?.salaryTotal ?? null,
              controlMode: resolvedTeamControlSettings[teamId]?.controlMode ?? (owner.ownerId === AI_OWNER_ID ? "ai" : "manual"),
            };
          })
          .sort((left, right) => (left.rank ?? Number.POSITIVE_INFINITY) - (right.rank ?? Number.POSITIVE_INFINITY));
        const isActiveOwner = owner.ownerId === effectiveActiveOwnerId;
        const readyState =
          owner.ownerId === AI_OWNER_ID
            ? `${aiTeams.length} Teams werden automatisch geführt`
            : isActiveOwner
              ? gameFlowActionStep.label
              : owner.type === "remote_player"
                ? "Mitspieler wartet auf Freigabe"
                : "Bereit zur Steuerung";

        return {
          owner,
          teamIds,
          rows,
          readyState,
          isActiveOwner,
        };
      });
  }, [aiTeams, effectiveActiveOwnerId, gameFlowActionStep.label, gameState.teams, resolvedTeamControlSettings, seasonStandRows, teamOwners]);
  const homeActiveTeamLogo = selectedTeam ? getTeamLogoModel(selectedTeam) : null;
  const handleFormCardPlanSaved = (payload: {
    saveId: string;
    seasonId: string;
    matchdayId: string;
    teamId: string;
    plans: FormCardPlanRecord[];
    saveVersion?: number | null;
  }) => {
    if (payload.saveId !== activeSaveId) {
      return;
    }

    const uebernehmen = (current: GameState) => {
      const merged = mergeFormCardPlansIntoGameState(current, payload.plans, {
        seasonId: payload.seasonId,
        teamId: payload.teamId,
      });
      // Der Server hat beim Kartenklick selbst geschrieben; ohne seine Version liefe das naechste Speichern in 409.
      const saveVersion = uebernimmServerVersion(merged.saveVersion, payload.saveVersion);
      return saveVersion !== merged.saveVersion ? { ...merged, saveVersion } : merged;
    };
    // Der Server hat die Karten schon: nicht noch einmal den ganzen Spielstand schicken.
    vermerkeGespeichert(uebernehmen);
    setGameState(uebernehmen);
  };
  // ARENA VORLADEN (24.12.): Seite und Motor liegen schon im Cache, wenn die Abgabe in die Arena fuehrt.
  useEffect(() => {
    if (activeView !== "lineup" && activeView !== "lineupV2") return;
    const timer = window.setTimeout(() => {
      prefetchFoundationPanel("matchdayArena");
      vorladeArenaDateien();
    }, 1_500);
    return () => window.clearTimeout(timer);
  }, [activeView]);

  /**
   * Führt diese Abgabe gleich in die Arena? Nur von der Einsatzliste, nur wenn kein eigenes Team mehr offen ist und -- online --
   * alle Menschen abgegeben haben (dieselbe Regel wie beim globalen „Weiter“). Die Einsatzliste fragt das schon VOR dem Speichern,
   * damit der Server die Ansage im selben Schreibvorgang schließt.
   */
  const arenaFolgtNachAbgabe = (abgabe: Pick<LineupDraft, "seasonId" | "matchdayId" | "teamId" | "entries">) => {
    if ((activeView !== "lineup" && activeView !== "lineupV2") || abgabe.matchdayId !== gameState.matchdayState.matchdayId) {
      return false;
    }
    const andereEntwuerfe = (gameState.seasonState.lineupDrafts ?? []).filter(
      (entry) => !(entry.seasonId === abgabe.seasonId && entry.matchdayId === abgabe.matchdayId && entry.teamId === abgabe.teamId),
    );
    const bereitschaft = buildMatchdayReadinessTeamsFromState({
      teams: gameState.teams,
      controlModeByTeamId: resolvedTeamControlSettings,
      lineupDrafts: [...andereEntwuerfe, abgabe],
      seasonId: gameState.season.id,
      matchdayId: abgabe.matchdayId,
    });
    return (
      evaluateMatchdayHumanReadiness(bereitschaft.filter((team) => canManageTeamId(team.id))).pendingTeamIds.length === 0 &&
      canJumpToArenaAfterLineupSave({ isOnlineGame: isOnlineSaveMode(activeSaveGameMode), activeTeamReady: true, teams: bereitschaft })
    );
  };
  const handleHumanLineupSaved = (payload: {
    saveId: string;
    seasonId: string;
    matchdayId: string;
    teamId: string;
    silent: boolean;
    draft?: {
      seasonId: string;
      matchdayId: string;
      teamId: string;
      entries: unknown[];
      status?: string;
    } | null;
    saveVersion?: number | null;
    contentSignature?: string | null;
    versionVorher?: number | null;
  }) => {
    const lineupSyncAllowed =
      payload.saveId === activeSaveId &&
      payload.seasonId === gameState.season.id &&
      (payload.matchdayId === gameState.matchdayState.matchdayId || findePlayoffRunde(gameState, payload.matchdayId) != null) &&
      canManageTeamId(payload.teamId);
    if (!lineupSyncAllowed) {
      return;
    }

    skipNextFullPersistCountRef.current += 1;

    // ABGEGEBEN HEISST: AB IN DIE ARENA (24.12., ein Klick weniger). Nur beim Abgeben von der Einsatzliste.
    if (!payload.silent && isTeamMatchdayLineupSubmitted(payload.draft as LineupDraft | null | undefined) && arenaFolgtNachAbgabe(payload.draft as LineupDraft)) {
      arenaBildKommt();
      setFoundationView("matchdayArena", setActiveView, { push: true });
    }

    if (payload.draft) {
      const uebernehmen = (current: GameState) => {
        const lineupDrafts = [...(current.seasonState.lineupDrafts ?? [])];
        const draftIndex = lineupDrafts.findIndex(
          (entry) =>
            entry.seasonId === payload.draft!.seasonId &&
            entry.matchdayId === payload.draft!.matchdayId &&
            entry.teamId === payload.draft!.teamId,
        );
        if (draftIndex >= 0) {
          lineupDrafts[draftIndex] = payload.draft as (typeof lineupDrafts)[number];
        } else {
          lineupDrafts.push(payload.draft as (typeof lineupDrafts)[number]);
        }
        merkeLeistungslistenUnveraendert(
          activeSaveId,
          current.saveVersion,
          { versionVorher: payload.versionVorher, neu: payload.saveVersion },
          current.seasonState.lineupDrafts?.length ?? 0,
        );
        return {
          ...current,
          saveVersion: uebernimmServerVersion(current.saveVersion, payload.saveVersion, payload.versionVorher),
          seasonState: {
            ...current.seasonState,
            lineupDrafts,
          },
        };
      };
      vermerkeGespeichert(uebernehmen);
      setGameState(uebernehmen);
    } else if (payload.saveVersion != null) {
      setGameState((current) => ({
        ...current,
        saveVersion: uebernimmServerVersion(current.saveVersion, payload.saveVersion, payload.versionVorher),
      }));
    }

    // Abgegeben steht schon in der Fussleiste der Einsatzliste; die Meldung verdeckte dort die Minuskarten (24.12.).
    if (!payload.silent && (findePlayoffRunde(gameState, payload.matchdayId) || !isTeamMatchdayLineupSubmitted(payload.draft as LineupDraft | null | undefined))) {
      setFoundationActionFeedback({
        tone: "success",
        title: "Taktik gespeichert",
        detail: findePlayoffRunde(gameState, payload.matchdayId)
          ? `${getTeamLockedName(payload.teamId)} steht für das Playoff. Weiter führt in die Arena.`
          : `${getTeamLockedName(payload.teamId)} ist für ${currentMatchdayDisplayLabel} aktualisiert. KI-Einsatzlisten werden bei Bedarf nachgezogen.`,
      });
    }
    // KEIN zweiter KI-Batch mehr hinter dem Speichern (21.11.): die Route `PUT /api/lineups/legacy` hat die
    // KI-Aufstellungen beim Speichern schon erzeugt. Der Client-Stand kennt sie in diesem Augenblick nur noch
    // nicht — `aiLineupMissingTeamIds` war deshalb sofort wieder > 0 und stiess einen zweiten, voellig
    // ueberfluessigen Batch plus einen vollen `loadSave` an (zusammen mehrere Sekunden vor stehender
    // Oberflaeche). Nachgeladen wird jetzt nur der Saisonstand; fehlen die KI-Teams danach wirklich noch,
    // holt sie der Arena-Eintritt (`arena_open`) nach.
    void reloadLiveSeasonState("manual_apply", { compactReload: true });
  };
  const seasonBriefingTeamAxes = seasonBriefingTeamAchsen(gameState, selectedTeam?.teamId, formatWholeNumber);
  const seasonBriefingTeamCash =
    selectedTeam && Number.isFinite(selectedTeam.cash)
      ? selectedTeam.cash
      : selectedTeam && Number.isFinite(selectedTeam.budget)
        ? selectedTeam.budget
        : null;
  const seasonBriefingStepStatus =
    activeNewGameFlow?.steps?.find((step) => step.stepId === "season_intro")?.status ??
    seasonSetupFlow?.steps.find((step) => step.stepId === "season_intro")?.status ??
    null;
  const aiPreseasonStoredRun =
    (gameState.seasonState.aiPreseasonAutomationRuns?.[gameState.season.id] as FoundationAiPreseasonAutomationRun | undefined) ?? null;
  const aiPreseasonDisplayRun =
    normalizeAiPreseasonRun(
      aiPreseasonStoredRun?.status === "running"
        ? aiPreseasonStoredRun
        : aiPreseasonFeed?.run?.status === "running"
          ? aiPreseasonFeed.run
          : aiPreseasonStoredRun,
    );
  useEffect(() => {
    seasonBriefingAutoOpenedRef.current = null;
    briefingUrlHydratedRef.current = false;
    const briefingKey = buildSeasonBriefingDismissKey(activeSaveId, gameState.season.id);
    if (readSeasonBriefingDismissedFromStorage(activeSaveId, gameState.season.id)) {
      seasonBriefingDismissedRef.current.add(briefingKey);
      seasonBriefingAutoOpenedRef.current = briefingKey;
    }
  }, [activeSaveId, gameState.season.id]);
  useEffect(() => {
    if (isFoundationBootstrapState || briefingUrlHydratedRef.current) {
      return;
    }

    const requestedPanel = parseFoundationPanelFromUrl();
    if (requestedPanel !== "briefing") {
      briefingUrlHydratedRef.current = true;
      return;
    }

    briefingUrlHydratedRef.current = true;
    if (shouldSuppressSeasonBriefingReopen() || saisonVorschauNochNicht) {
      setSeasonBriefingOpen(false);
      setFoundationPanel(null);
      clearSeasonBriefingFromUrl();
      return;
    }

    // URL-Hydration: `panel=briefing` kam zusammen mit dem `view`-Parameter aus
    // derselben URL — der angeforderte View bleibt also stehen.
    openSeasonBriefingPanel({ push: false, keepView: true });
  }, [activeSaveId, gameState.season.id, isFoundationBootstrapState, seasonBriefingStepStatus]);
  useEffect(() => {
    if (!seasonBriefingOpen) {
      return undefined;
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeSeasonBriefing(false);
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [seasonBriefingOpen]);

  useEffect(() => {
    if (saisonVorschauNochNicht || shouldSuppressSeasonBriefingReopen()) {
      return;
    }

    if (
      !shouldAutoOpenSeasonBriefing(gameState, seasonBriefingStepStatus) ||
      !seasonBriefingScheduleReady
    ) {
      return;
    }

    const autoOpenKey = buildSeasonBriefingDismissKey(activeSaveId, gameState.season.id);
    if (
      seasonBriefingAutoOpenedRef.current === autoOpenKey ||
      seasonBriefingDismissedRef.current.has(autoOpenKey) ||
      readSeasonBriefingDismissedFromStorage(activeSaveId, gameState.season.id)
    ) {
      return;
    }

    seasonBriefingAutoOpenedRef.current = autoOpenKey;
    // Auto-Open: läuft erst, wenn der Saison-Spielplan geladen ist (also ~1s
    // nach dem Mount). Ohne `keepView` reißt er dem Nutzer genau dann den
    // gerade angeforderten View wieder weg — der eigentliche Bug.
    openSeasonBriefingPanel({ push: false, keepView: true });
  }, [
    activeSaveId,
    gameState.gamePhase,
    gameState.season.currentMatchday,
    gameState.season.id,
    gameState.season.isCompleted,
    activeNewGameFlow?.steps,
    seasonBriefingScheduleReady,
    seasonBriefingStepStatus,
    saisonVorschauNochNicht,
  ]);
  useEffect(() => {
    if (!seasonBriefingOpen || !shouldSuppressSeasonBriefingReopen()) {
      return;
    }

    setSeasonBriefingOpen(false);
    setFoundationPanel((current) => (current === "briefing" ? null : current));
    clearSeasonBriefingFromUrl();
  }, [
    activeSaveId,
    gameState,
    gameState.gamePhase,
    gameState.season.currentMatchday,
    gameState.season.id,
    gameState.season.isCompleted,
    seasonBriefingOpen,
    seasonBriefingStepStatus,
  ]);
  useEffect(() => {
    const isFirstSeason = /season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name}`);
    // Verwaister „running"-Lauf (Server-Prozess während der ~131 s-Draft-Laufzeit abgebrochen — Hot-Reload,
    // Navigation, Proxy-Timeout): am ROHEN Datensatz erkennen, BEVOR normalizeAiPreseasonRun ihn zu „failed"
    // umschreibt. Ohne diese Erkennung bliebe der (jetzt „failed" wirkende) Lauf als „bereits behandelt"
    // stehen und der Draft würde NIE erneut angestoßen → „KI pickt gar nicht / hängt für immer".
    const staleOrphanRun = isStaleAiPreseasonRun(aiPreseasonStoredRun);
    const normalizedStoredRun = normalizeAiPreseasonRun(aiPreseasonStoredRun);
    const storedStatus = normalizedStoredRun?.status ?? null;
    const alreadyHandled =
      !staleOrphanRun &&
      (storedStatus === "running" ||
        storedStatus === "completed" ||
        storedStatus === "skipped" ||
        storedStatus === "failed");
    const seasonIntroHandled =
      seasonBriefingStepStatus === "completed" || seasonBriefingStepStatus === "skipped";
    const firstSeasonTrigger =
      isFirstSeason &&
      seasonIntroHandled &&
      (gameFlowState.currentStepId === "scouting_facilities" || gameFlowState.currentStepId === "buy_players");
    /**
     * CHRIS' REGEL: „wir verkaufen als separaten schritt zum ende der saison und gekauft wird
     * erst in der folgesaison."
     *
     * Vorher feuerte der Folgesaison-Ausloeser auf `gameFlowState.phase === "preseason"` —
     * das sind die Stationen der Saisonende-Kette der ALTEN Saison (`derivePreseasonPhase`).
     * Der KI-Marktlauf startete also mitten im Saisonende (wo nur verkauft werden darf) und in
     * der NEUEN Saison nie wieder: dort ist die Flow-Phase nicht mehr „preseason", der einzige
     * S2+-Kaufausloeser des Spiels lief damit ins Leere und die KI-Teams blieben nach ihren
     * Saisonende-Verkaeufen dauerhaft ohne Zugaenge.
     *
     * Massstab ist jetzt DASSELBE Fenster wie beim Menschen: das Saisonstart-Setup der neuen
     * Saison (`isEarlySeasonTransferSetup` via `getTransferWindowStatus`) — Saison aktiv,
     * Spieltag 1 noch offen. Dort ist der Erloes der Saisonende-Verkaeufe das Kaufbudget.
     * Der Run-Record (`aiPreseasonAutomationRuns[seasonId]`) haelt den Lauf wie bisher auf
     * genau einmal pro Saison.
     */
    const followingSeasonTrigger =
      !isFirstSeason && getTransferWindowStatus(gameState).isSeasonStartSetup && !kiWartetMitKaeufen(gameState);
    const runKey = `${activeSaveId}:${gameState.season.id}`;
    /**
     * LIGA-DRAFT IM EINZELSCHRITT (Review #1619, A1): gibt es fuer diese Saison einen Liga-Draft (nur mit Schalter
     * `OLY_LIGA_DRAFT_MODUS=einzelschritt` angelegt), wartet der KI-Preseason-Lauf, bis die Liga bereit UND der Draft
     * fertig ist — vorher lehnt der Server ihn ohnehin ab (`liga_draft_laeuft`), und der Sitzungs-Riegel unten wuerde
     * den Lauf fuer diese Sitzung verbrauchen. Ohne Liga-Draft (Schalter aus, alter Blocklauf) bleibt alles wie bisher.
     */
    const ligaDraftDieserSaison =
      gameState.seasonState.ligaDraft?.saisonId === gameState.season.id ? gameState.seasonState.ligaDraft : null;
    const wartetAufLigaDraft =
      ligaDraftDieserSaison != null &&
      (gameState.seasonState.leagueSetupStatus !== "ready" || ligaDraftDieserSaison.status !== "fertig");

    if (staleOrphanRun) {
      // Verwaisten Lauf: den Session-Guard freigeben, damit der Draft (Bedingungen unten erfüllt) neu startet.
      aiPreseasonRunStartedRef.current.delete(runKey);
    }

    if (
      readMeta.source !== "sqlite" ||
      readMeta.readOnly ||
      isFoundationBootstrapState ||
      !activeSaveId ||
      activeSaveId === "loading-save" ||
      aiTeams.length === 0 ||
      aiPreseasonBusy ||
      alreadyHandled ||
      aiPreseasonRunStartedRef.current.has(runKey) ||
      wartetAufLigaDraft ||
      (!firstSeasonTrigger && !followingSeasonTrigger)
    ) {
      return;
    }

    aiPreseasonRunStartedRef.current.add(runKey);
    void runAiPreseasonBackground();
  }, [
    activeSaveId,
    aiPreseasonBusy,
    aiPreseasonStoredRun?.status,
    aiTeams.length,
    gameFlowState.currentStepId,
    gameFlowState.phase,
    // Das Saisonstart-Fenster (getTransferWindowStatus) haengt an Phase, Spieltag und
    // Spieltagsstatus — der ganze gameState als Dep, damit der Ausloeser den Fensterwechsel
    // nicht verpasst (die Wachen im Effekt verhindern Doppellaeufe).
    gameState,
    gameState.season.id,
    gameState.season.name,
    isFoundationBootstrapState,
    readMeta.readOnly,
    readMeta.source,
    seasonBriefingStepStatus,
  ]);
  useEffect(() => {
    const shouldPollAiPreseason =
      readMeta.source === "sqlite" &&
      !readMeta.readOnly &&
      activeSaveId &&
      activeSaveId !== "loading-save" &&
      (aiPreseasonBusy || aiPreseasonDisplayRun?.status === "running");

    if (!shouldPollAiPreseason) {
      return;
    }

    let cancelled = false;
    let inFlight = false;
    const pollAiPreseasonRun = async () => {
      if (cancelled || inFlight) {
        return;
      }
      inFlight = true;
      try {
        const nextGameState = await loadSave(activeSaveId, foundationSaveMode, { compactInitial: true });
        const nextRun =
          (nextGameState?.seasonState.aiPreseasonAutomationRuns?.[nextGameState.season.id] as FoundationAiPreseasonAutomationRun | undefined) ??
          null;
        if (!cancelled && nextRun) {
          const normalizedRun = normalizeAiPreseasonRun(nextRun);
          if (!normalizedRun) {
            return;
          }
          setAiPreseasonFeed((current) => ({
            ok: normalizedRun.status === "completed",
            skipped: normalizedRun.status === "skipped",
            reason: current?.reason,
            error: current?.error,
            run: normalizedRun,
          }));
          const preseasonRunFinished =
            normalizedRun.status !== "running" && normalizedRun.status !== "skipped";
          if (
            preseasonRunFinished &&
            aiPreseasonCompanionReloadRunIdRef.current !== normalizedRun.runId
          ) {
            aiPreseasonCompanionReloadRunIdRef.current = normalizedRun.runId;
            await reloadAfterMarketRosterApply();
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.warn("AI-Preseason-Status konnte gerade nicht aktualisiert werden.", error);
        }
      } finally {
        inFlight = false;
      }
    };

    void pollAiPreseasonRun();
    const intervalId = window.setInterval(() => {
      void pollAiPreseasonRun();
    }, 8000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [
    activeSaveId,
    aiPreseasonBusy,
    aiPreseasonDisplayRun?.status,
    foundationSaveMode,
    readMeta.readOnly,
    readMeta.source,
    reloadAfterMarketRosterApply,
  ]);
  // Generalprobe #1: a fresh Season 1 auto-fills all 32 AI rosters in the
  // BACKGROUND on the server (~40s), flagged via `seasonState.leagueSetupStatus`
  // ("in_progress" | "ready" | "failed"). Poll every 5s while "in_progress" so
  // the "Liga wird erstellt…" banner (see FoundationShellRouterBody) clears
  // itself without a manual reload.
  const leagueSetupStatus = gameState.seasonState.leagueSetupStatus ?? null;
  const [leagueSetupRetryBusy, setLeagueSetupRetryBusy] = useState(false);
  const [leagueSetupRetryError, setLeagueSetupRetryError] = useState<string | null>(null);
  useEffect(() => {
    if (
      readMeta.source !== "sqlite" ||
      !activeSaveId ||
      activeSaveId === "loading-save" ||
      leagueSetupStatus !== "in_progress"
    ) {
      return undefined;
    }

    let cancelled = false;
    /**
     * DIESER POLLER WILL EIN EINZIGES FELD WISSEN — und hat dafuer bis hierher den KOMPLETTEN
     * Spielstand ueberschrieben, alle 5 Sekunden.
     *
     * GEMELDET: „'wishlist & scouting' fuellt sich immer wieder mit spielern die ich schon entfernt
     * habe". Das Entfernen aendert zunaechst nur den lokalen Zustand und wird erst nach 2500 ms
     * geschrieben (use-foundation-persistence-actions.ts). Faellt ein Poller-Tick in dieses Fenster,
     * ersetzt `setGameState(nextGameState)` den lokalen Stand durch den noch alten Serverstand — der
     * entfernte Spieler ist zurueck. Schlimmer noch: `loadSave` setzt dabei die
     * Autosave-Signatur auf den geladenen Stand, die verlorene Aenderung gilt also als gespeichert
     * und wird nie nachgeholt. Bei 2,5 Stunden Spielzeit sind das ~1800 Gelegenheiten.
     *
     * Zwei Faelle, und nur der erste war das Problem:
     *
     *   - Der Draft laeuft NOCH  → an den Kadern hat sich nichts geaendert, also nur das Statusfeld
     *     uebernehmen und den lokalen Zustand ansonsten in Ruhe lassen.
     *   - Der Draft ist FERTIG   → jetzt sind die Kader der ganzen Liga neu, und genau darauf
     *     wartet der Spieler. Hier ist die vollstaendige Uebernahme richtig, und sie geschieht
     *     genau einmal statt im Sekundentakt.
     */
    const pollLeagueSetupStatus = async () => {
      // 24.12.: erst nur das Feld fragen. Solange der Aufbau laeuft, bleibt es dabei; der volle Stand (15 MB, sperrt den Server
      // sekundenlang) kommt erst, wenn er fertig oder gescheitert ist — oder die kurze Abfrage nicht antwortet.
      const kurz = (await fetch(`/api/draft?saveId=${encodeURIComponent(activeSaveId)}&nur=status`, { cache: "no-store" })
        .then((antwort) => (antwort.ok ? antwort.json() : null))
        .catch(() => null)) as { leagueSetupStatus?: string | null } | null;
      if (cancelled || kurz?.leagueSetupStatus === "in_progress") return;
      const nextGameState = await loadSave(activeSaveId, foundationSaveMode, { compactInitial: true });
      if (cancelled || !nextGameState) return;
      const nextStatus = nextGameState.seasonState.leagueSetupStatus;
      if (nextStatus === "in_progress") {
        setGameState((current) =>
          current.seasonState.leagueSetupStatus === nextStatus
            ? current
            : { ...current, seasonState: { ...current.seasonState, leagueSetupStatus: nextStatus } },
        );
        return;
      }
      setGameState(nextGameState);
    };

    // Nie ein zweites Laden, solange das erste noch läuft: sonst verwirft `loadSave` jede Antwort als überholt (siehe `ohneUeberlappung`).
    const intervalId = window.setInterval(ohneUeberlappung(pollLeagueSetupStatus), 5000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [activeSaveId, foundationSaveMode, leagueSetupStatus, loadSave, readMeta.source, setGameState]);

  // Battle Mode PR7 (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 3.4): derselbe
  // Hintergrundlauf-/Polling-Vertrag wie der Liga-Draft direkt oberhalb, nur fuer
  // `seasonState.arenaMatchdayResolveStatus` (Basketball-Arena-Duelle eines Battle-Mode-
  // Spieltags, ~6-16+ Sekunden Playwright-Chromium-Laufzeit). Absichtlich EIN eigener Poller statt
  // den obigen umzubauen — beide Felder koennen unabhaengig voneinander "in_progress" sein, und der
  // Liga-Draft-Poller uebernimmt bei "fertig" den KOMPLETTEN Spielstand (s. Kommentar oben), was
  // fuer den Arena-Fall zu frueh waere, solange der Arena-Lauf noch laeuft.
  const arenaMatchdayResolveStatus = gameState.seasonState.arenaMatchdayResolveStatus ?? null;
  useEffect(() => {
    if (
      readMeta.source !== "sqlite" ||
      !activeSaveId ||
      activeSaveId === "loading-save" ||
      arenaMatchdayResolveStatus !== "in_progress"
    ) {
      return undefined;
    }

    let cancelled = false;
    const pollArenaMatchdayResolveStatus = async () => {
      const nextGameState = await loadSave(activeSaveId, foundationSaveMode, { compactInitial: true });
      if (cancelled || !nextGameState) return;
      const nextStatus = nextGameState.seasonState.arenaMatchdayResolveStatus;
      if (nextStatus === "in_progress") {
        setGameState((current) =>
          current.seasonState.arenaMatchdayResolveStatus === nextStatus
            ? current
            : { ...current, seasonState: { ...current.seasonState, arenaMatchdayResolveStatus: nextStatus } },
        );
        return;
      }
      // Fertig ("ready"/"failed"): jetzt wirklich den kompletten, gerade gebuchten Spieltag
      // uebernehmen (Standings, Player-Progression, ...), nicht nur das Statusfeld.
      setGameState(nextGameState);
    };

    const intervalId = window.setInterval(ohneUeberlappung(pollArenaMatchdayResolveStatus), 5000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [activeSaveId, arenaMatchdayResolveStatus, foundationSaveMode, loadSave, readMeta.source, setGameState]);

  // CHUNKED league-setup completion. The server's fresh-S1 whole-league draft is a single long (~40s)
  // detached task; a server-side time limit on long background tasks can cut it short, so the league is
  // flagged "ready" while many teams are still empty (the "Draft nach ~11 Teams abgebrochen" symptom).
  // Fix: once "ready", if several teams are still below their roster minimum in a fresh S1 preseason,
  // FINISH the draft CLIENT-side in SMALL chunks — each a separate scoped picks-run request (the same
  // endpoint the "KI-Teams nachpicken" button uses), ~4 teams/request so every call stays well under the
  // server task limit. Idempotent + resumable (only under-min teams are drafted; a reload mid-fill just
  // continues) and ref-guarded to run once per save. A normal mid-season load is excluded by the
  // preseason + "several teams under min" gate, so this never auto-drafts an established league.
  const leagueSetupAutoFinishRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      readMeta.source !== "sqlite" ||
      readMeta.readOnly ||
      !activeSaveId ||
      activeSaveId === "loading-save" ||
      leagueSetupStatus !== "ready" ||
      gameState.gamePhase !== "preseason_management" ||
      // GEMELDET: „die sind ja sogar mit 4.8. und 5.8. datiert die käufe! da sind sehr viele
      // falsche käufe bei" — der Liga-Draft lief einen Tag nach dem Anlegen des Spielstands
      // erneut und kaufte Kader voll, die laengst spielten (Quelle `ai_roster_fill`, 5.8.).
      //
      // Ursache war die Bedingung darueber: `preseason_management` galt hier als „frischer
      // S1-Aufbau". Seit der Saisonende-Kette ist das aber die ERSTE STATION JEDES SAISONENDES —
      // und genau dort stehen nach den KI-Verkaeufen reihenweise Teams unter Kadermindestgroesse.
      // Beide Gates zusammen waren am Saisonende also praktisch immer erfuellt, und der
      // Ref-Guard haelt nur pro Browser-Sitzung; jedes Neuladen scharfte ihn neu.
      //
      // Der belastbare Unterschied ist nicht die Phase, sondern ob ueberhaupt schon gespielt
      // wurde: dieser Effekt existiert einzig, um einen ABGEBROCHENEN ERST-DRAFT zu Ende zu
      // bringen. In dem Moment liegt noch kein einziges Spieltagsergebnis vor. An jedem
      // Saisonende liegen welche vor — dort hat er nichts verloren, das Auffuellen uebernimmt
      // die KI-Preseason.
      (gameState.seasonState.matchdayResults ?? []).length > 0 ||
      // Liga-Draft im Einzelschritt (Review #1619, A1): der ist kein „abgebrochener Erst-Draft“ — Teams im Nachzug oder
      // unter 8 fuellt er selbst bzw. sie bleiben bewusst so (Ausstieg, Abbruch). Ohne diese Zeile kaufte der Effekt
      // mit `includeManualTeams` auch Menschen im Nachzug den Kader voll. Schalter aus: kein Liga-Draft, unveraendert.
      gameState.seasonState.ligaDraft?.saisonId === gameState.season.id
    ) {
      return undefined;
    }
    const rosterCountByTeamId = new Map<string, number>();
    for (const entry of gameState.rosters) {
      rosterCountByTeamId.set(entry.teamId, (rosterCountByTeamId.get(entry.teamId) ?? 0) + 1);
    }
    const teamsToDraft = gameState.teams
      .filter((team) => {
        const identity = gameState.teamIdentities.find((entry) => entry.teamId === team.teamId);
        const { playerMin } = deriveRosterTargets(team, identity);
        return (rosterCountByTeamId.get(team.teamId) ?? 0) < playerMin;
      })
      .map((team) => team.teamId);
    // >= 4 under-min teams ⇒ an incomplete fresh-setup draft, not a normal single-team roster gap.
    if (teamsToDraft.length < 4 || leagueSetupAutoFinishRef.current === activeSaveId) {
      return undefined;
    }
    leagueSetupAutoFinishRef.current = activeSaveId;

    let cancelled = false;
    void (async () => {
      const CHUNK_SIZE = 4;
      for (let index = 0; index < teamsToDraft.length; index += CHUNK_SIZE) {
        if (cancelled) return;
        const chunk = teamsToDraft.slice(index, index + CHUNK_SIZE);
        try {
          await fetch(`/api/ai/picks-run?${buildCockpitScopeParams().toString()}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              withRoomContextBody(
                {
                  dryRun: false,
                  confirmToken: AI_PICKS_RUN_CONFIRM_TOKEN,
                  teamScope: "all",
                  teamIds: chunk,
                  allowSetupAllTeams: true,
          includeManualTeams: true,
                },
                roomContext,
              ),
            ),
          });
        } catch {
          // A failed chunk must not abort the rest — later chunks (and a reload) still make progress.
        }
      }
      if (cancelled) return;
      const nextGameState = await loadSave(activeSaveId, foundationSaveMode, { compactInitial: true });
      if (!cancelled && nextGameState) {
        setGameState(nextGameState);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Intentionally keyed only on save + status: the draft runs once per save (ref-guarded); rosters/teams
    // are read at fire time (freshly loaded) and must not re-trigger the effect as they fill in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSaveId, leagueSetupStatus, gameState.gamePhase]);

  const retryLeagueSetup = async () => {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }

    setLeagueSetupRetryBusy(true);
    setLeagueSetupRetryError(null);
    try {
      const params = new URLSearchParams({
        saveId: activeSaveId,
        seasonId: gameState.season.id,
        source: readMeta.source,
      });
      // Route the retry through the same ORGANIC draft engine (/api/ai/picks-run) as the fresh-season-1
      // setup and the manual re-pick buttons, instead of the legacy /api/ai/roster-fill planner — so a
      // "failed setup" retry doesn't reproduce the bipolar auto-roster-fill bug it's meant to fix.
      const response = await fetch(`/api/ai/picks-run?${params.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withRoomContextBody(
            {
              dryRun: false,
              confirmToken: AI_PICKS_RUN_CONFIRM_TOKEN,
              teamScope: "all",
              allowSetupAllTeams: true,
          includeManualTeams: true,
            },
            roomContext,
          ),
        ),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string; executed?: boolean } | null;
      if (!response.ok || !payload || payload.error) {
        setLeagueSetupRetryError(payload?.error ?? "Liga-Setup konnte nicht erneut gestartet werden.");
        setGameState((current) => ({
          ...current,
          seasonState: { ...current.seasonState, leagueSetupStatus: "failed" },
        }));
        return;
      }
      const nextGameState = await loadSave(activeSaveId, foundationSaveMode, { compactInitial: true });
      setGameState((current) => {
        const base = nextGameState ?? current;
        return { ...base, seasonState: { ...base.seasonState, leagueSetupStatus: "ready" } };
      });
    } catch (error) {
      setLeagueSetupRetryError(error instanceof Error ? error.message : "Netzwerkfehler beim erneuten Liga-Setup.");
      setGameState((current) => ({
        ...current,
        seasonState: { ...current.seasonState, leagueSetupStatus: "failed" },
      }));
    } finally {
      setLeagueSetupRetryBusy(false);
    }
  };
  const closeSeasonBriefing = (markCompleted = true) => {
    const briefingKey = buildSeasonBriefingDismissKey(activeSaveId, gameState.season.id);
    const shouldPersistIntroStep = markCompleted && seasonBriefingStepStatus === "open";

    setSeasonBriefingOpen(false);
    setFoundationPanel((current) => (current === "briefing" ? null : current));
    seasonBriefingDismissedRef.current.add(briefingKey);
    seasonBriefingAutoOpenedRef.current = briefingKey;
    writeSeasonBriefingDismissedToStorage(activeSaveId, gameState.season.id);

    // Kein Zwangs-Sprung mehr auf Home: Der Season-Einstieg ist ein Modal über
    // dem laufenden View. Wurde er über einem anderen View geöffnet (Deep Link,
    // Auto-Open mit `keepView`), muss das Schließen genau dorthin zurückfallen
    // — sonst landet man nach dem Wegklicken doch wieder auf Home und der
    // angeforderte View war umsonst geladen. `clearSeasonBriefingFromUrl`
    // entfernt nur `panel=briefing` und behält `activeView` bei.
    clearSeasonBriefingFromUrl();

    if (shouldPersistIntroStep) {
      queueMicrotask(() => {
        updateNewGameFlowStepStatus("season_intro", "completed");
      });
    }
  };
  const completeSeasonBriefingAndContinue = () => {
    closeSeasonBriefing(true);
    const nextRequiredFlowStep = gameFlowState.steps.find(
      (step) => step.stepId !== "season_intro" && (step.status === "ready" || step.status === "warning" || step.status === "blocked"),
    );
    const nextFlowStep = nextRequiredFlowStep ?? gameFlowState.nextStep;

    if (
      nextFlowStep &&
      nextFlowStep.stepId !== "season_intro" &&
      nextFlowStep.targetPanel !== "season-briefing"
    ) {
      navigateToGameFlowStep(nextFlowStep.targetView, nextFlowStep.teamId ?? activeManagerTeamId, nextFlowStep.targetPanel);
      return;
    }

    setFoundationView("homeV2", setActiveView);
  };
  const assignTeamCaptainForSelectedTeam = async (playerId: string, rolle: "kapitaen" | "vize" = "kapitaen") => {
    if (!selectedTeam || readMeta.readOnly || assignTeamCaptainBusy) {
      if (readMeta.readOnly) {
        showReadOnlyNotice();
      }
      return;
    }
    if (!canManageTeamId(selectedTeam.teamId)) {
      showTeamManagementLockedNotice(getTeamLockedName(selectedTeam.teamId));
      return;
    }

    setAssignTeamCaptainBusy(true);
    try {
      const optimisticGameState = setTeamCaptain(gameState, selectedTeam.teamId, playerId, { rolle });
      setGameState(optimisticGameState);
      const response = await fetch(
        `/api/singleplayer-state?${new URLSearchParams({
          source: readMeta.source,
          saveMode: foundationSaveMode,
        }).toString()}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            withRoomBody({
              action: "assign-team-captain",
              saveId: activeSaveId,
              teamId: selectedTeam.teamId,
              playerId,
              rolle,
            }),
          ),
        },
      );
      if (!response.ok) {
        const fehler = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(fehler?.error ?? "Kapitän konnte nicht gespeichert werden.");
      }
      const gespeichert = (await response.json().catch(() => null)) as { save?: { saveVersion?: number }; vorherigeVersion?: number } | null;
      setGameState((current) => {
        const saveVersion = uebernimmServerVersion(current.saveVersion, gespeichert?.save?.saveVersion, gespeichert?.vorherigeVersion);
        return current.saveVersion === saveVersion ? current : { ...current, saveVersion };
      });
      updateNewGameFlowStepStatus("appoint_captain", "completed");
      const captain = optimisticGameState.teamCaptains?.find(
        (entry) => entry.seasonId === gameState.season.id && entry.teamId === selectedTeam.teamId,
      );
      setFoundationActionFeedback({
        tone: "success",
        title: "Kapitän ernannt",
        detail: captain ? `${captain.playerName} führt das Team in ${gameState.season.name}.` : "Saison-Kapitän gespeichert.",
      });
    } catch (error) {
      console.error(error);
      setFoundationActionFeedback({
        tone: "error",
        title: "Kapitän nicht gespeichert",
        detail: error instanceof Error ? error.message : "Bitte erneut versuchen.",
      });
      void reloadLiveSeasonState("manual_apply", { compactReload: true });
    } finally {
      setAssignTeamCaptainBusy(false);
    }
  };
  const homeWarnings = useMemo(() => {
    if (!shouldBuildHomeV2Overview) {
      return [] as Array<"missing_lineups" | "lineup_ready_not_submitted" | "missing_form_cards" | "form_cards_ready_not_submitted">;
    }
    if (!shouldBuildHomeV2Overview) {
      return [] as string[];
    }
    const warnings: string[] = [];
    if (!selectedTeam) warnings.push("no_active_team");
    if (!hasSeasonResultsForHome) warnings.push("season_started_no_results");
    if (activeViewContextWarning?.includes("keine abgeschlossenen")) warnings.push("no_final_standings");
    if (homeNextMatchdayStatus.openSlots > 0) warnings.push("missing_lineups");
    if (
      homeNextMatchdayStatus.openSlots === 0 &&
      !homeNextMatchdayStatus.resultAvailable &&
      !activeManagerLineupSubmitted
    ) {
      warnings.push("lineup_not_submitted");
    }
    if (homeNextMatchdayStatus.openSlots > 0 && !homeNextMatchdayStatus.hasFormCardPool) {
      warnings.push("formcard_pool_missing");
    } else if (
      homeNextMatchdayStatus.openSlots === 0 &&
      homeNextMatchdayStatus.hasFormCardPool &&
      !homeNextMatchdayStatus.hasFormCards &&
      !homeNextMatchdayStatus.resultAvailable
    ) {
      warnings.push("formcards_assignment_optional");
    }
    if (activeManagerTeamId && (minuskartenFristFuer(gameState, activeManagerTeamId)?.heutePflicht ?? 0) > 0) {
      warnings.push("unused_negative_formcards");
    }
    if ((gameState.scenarioMeta?.scenarioType ?? activeContextMeta?.scenarioType ?? "").includes("manager_multiplayer") && !activeContextMeta?.roomId) {
      warnings.push("room_not_connected");
    }
    return Array.from(new Set(warnings));
  }, [
    activeContextMeta?.roomId,
    activeContextMeta?.scenarioType,
    activeManagerTeamId,
    activeViewContextWarning,
    gameState,
    gameState.scenarioMeta?.scenarioType,
    gameState.season.id,
    hasSeasonResultsForHome,
    homeNextMatchdayStatus.hasFormCardPool,
    homeNextMatchdayStatus.hasFormCards,
    homeNextMatchdayStatus.openSlots,
    activeManagerLineupSubmitted,
    selectedTeam,
    shouldBuildHomeV2Overview,
  ]);
  const homePlayerCards = useMemo(
    () => {
      if (!shouldBuildHomeV2Overview) {
        return [];
      }
      return selectedRosterTableRows
        .map((row) => {
          const portrait = getPlayerPortraitModel(row.player);
          const salary = getRosterEntryDisplaySalary(row.entry, row.player);
          const marketValue = getRosterEntryDisplayMarketValue(row.entry, row.player);
          const rating = playerRatingsById.get(row.player.id) ?? null;
          const seasonPerformance = playerSeasonPerformanceMap.get(row.player.id) ?? null;
          return {
            ...row,
            portrait,
            salary,
            marketValue,
            marketValueDelta: getPlayerDisplayMarketValueDelta(row.player, row.entry, gameState),
            salaryDelta: getRosterEntrySalaryDelta(row.entry, row.player, gameState),
            // XP-System abgeschafft: XP-Badge/Kachel entfällt (currentXP ist immer 0).
            xp: 0,
            fatigue: row.player.fatigue ?? 0,
            ppPow: rating?.ppPow ?? seasonPerformance?.pointsByArea.pow ?? null,
            ppSpe: rating?.ppSpe ?? seasonPerformance?.pointsByArea.spe ?? null,
            ppMen: rating?.ppMen ?? seasonPerformance?.pointsByArea.men ?? null,
            ppSoc: rating?.ppSoc ?? seasonPerformance?.pointsByArea.soc ?? null,
          };
        })
        .sort((left, right) => {
          const ppsDelta = (right.playerPps ?? Number.NEGATIVE_INFINITY) - (left.playerPps ?? Number.NEGATIVE_INFINITY);
          if (ppsDelta !== 0) {
            return ppsDelta;
          }

          const mvsDelta = (right.playerMvs ?? Number.NEGATIVE_INFINITY) - (left.playerMvs ?? Number.NEGATIVE_INFINITY);
          if (mvsDelta !== 0) {
            return mvsDelta;
          }

          return (right.playerOvr ?? Number.NEGATIVE_INFINITY) - (left.playerOvr ?? Number.NEGATIVE_INFINITY);
        })
        .slice(0, 6);
    },
    [gameState, playerRatingsById, playerSeasonPerformanceMap, selectedRosterTableRows, shouldBuildHomeV2Overview],
  );
	  // F4 (eine Quelle pro Größe): Home zählt und listet dieselben Entscheidungen
	  // wie die Inbox — `activeTeamDecisionInboxItems`, exakt die Liste hinter dem
	  // Inbox-Zähler (FoundationInboxV2Host `openCount`). Vorher filterte Home hier
	  // eigenständig (task/warning/critical über alle Team-Items) und zeigte dann
	  // die Länge der auf 5 gekappten Liste als Gesamtzahl — „5 offen" auf Home
	  // gegen „11 offen" in der Inbox.
	  const homeOpenTaskCount = shouldBuildHomeV2Overview ? activeTeamDecisionInboxItems.length : 0;
	  const homeTasks = useMemo(
	    () => {
        if (!shouldBuildHomeV2Overview) {
          return [];
        }
        const severityOrder: Record<GameInboxItem["severity"], number> = {
          critical: 0,
          warning: 1,
          info: 2,
        };
        // Anzeige-Auswahl (Top 5) — der Zähler oben nutzt die VOLLE Liste.
        return [...activeTeamDecisionInboxItems]
          .sort((left, right) => severityOrder[left.severity] - severityOrder[right.severity])
	        .slice(0, 5);
      },
	    [activeTeamDecisionInboxItems, shouldBuildHomeV2Overview],
	  );
  const homeTodayCards = useMemo<Array<{
    key: string;
    kicker: string;
    title: string;
    detail: string;
    tone: "ready" | "warning" | "info";
    view: FoundationView;
  }>>(
    () => {
      if (!shouldBuildHomeV2Overview) {
        return [];
      }
      const cards: Array<{
        key: string;
        kicker: string;
        title: string;
        detail: string;
        tone: "ready" | "warning" | "info";
        view: FoundationView;
        urgency: number;
      }> = [
      {
        key: "lineup",
        kicker: "Heute wichtig",
        // S1: die Karte ist jetzt die Handlungszeile der Home-Ansicht — Titel
        // benennt die Handlung, das Detail erklärt die Konsequenz (der alte
        // kryptische Zwei-Wort-Text ist raus).
        title:
          homeNextMatchdayStatus.openSlots > 0
            ? `Taktik füllen — ${homeNextMatchdayStatus.openSlots} ${homeNextMatchdayStatus.openSlots === 1 ? "Platz" : "Plätze"} offen`
            : "Taktik steht",
        detail:
          homeNextMatchdayStatus.openSlots > 0
            ? homeNextMatchdayStatus.requiredSlots > 0
              ? `${homeNextMatchdayStatus.filledSlots} von ${homeNextMatchdayStatus.requiredSlots} Plätzen besetzt — ohne Taktik startet der Spieltag nicht.`
              : "Ohne Taktik startet der Spieltag nicht."
            : "Alles gesetzt — weiter in die Arena.",
        tone: homeNextMatchdayStatus.openSlots > 0 ? "warning" : "ready",
        view: homeNextMatchdayStatus.openSlots > 0 ? "lineup" : "matchdayArena",
        urgency: homeNextMatchdayStatus.openSlots > 0 ? 0 : 2,
      },
      {
        key: "team",
        kicker: "Teamzustand",
        title: selectedStandingRow?.rank != null ? `Rang #${selectedStandingRow.rank}` : "Team prüfen",
        detail: selectedStandingRow?.points != null ? `${formatLocalePoints(selectedStandingRow.points, 1)} Punkte` : "Roster & Finanzen",
        tone: "info",
        view: "teams",
        urgency: 3,
      },
      {
        key: "tasks",
        kicker: "Aufgaben",
        // F4: Zähler = volle Entscheidungsliste (wie Inbox), nicht die Top-5.
        title: homeOpenTaskCount > 0 ? `${homeOpenTaskCount} Quest${homeOpenTaskCount === 1 ? "" : "s"}` : "Keine offenen Quests",
        detail: homeTasks[0]?.title ?? "bereit für den nächsten Zug",
        tone: homeTasks.some((task) => task.severity === "critical")
          ? "warning"
          : homeOpenTaskCount > 0
            ? "info"
            : "ready",
        view: homeOpenTaskCount > 0 ? "inboxV2" : "home",
        urgency: homeTasks.some((task) => task.severity === "critical") ? 1 : homeOpenTaskCount > 0 ? 4 : 5,
      },
    ];
    return cards.sort((left, right) => left.urgency - right.urgency);
    },
    [homeNextMatchdayStatus.openSlots, homeOpenTaskCount, homeTasks, selectedStandingRow?.points, selectedStandingRow?.rank, shouldBuildHomeV2Overview],
  );
	  const homeNewsItems = useMemo(() => {
	    const sourceItems = activeTeamInboxItems.length > 0 ? activeTeamInboxItems : gameInboxItems;
	    return sourceItems
	      .filter((item) => item.status === "open" && ["news", "result", "finance", "transfer", "facility"].includes(item.category))
	      .slice(0, 5);
	  }, [activeTeamInboxItems, gameInboxItems]);
	  const homeStoryItems = useMemo(() => {
	    const sourceItems = activeTeamInboxItems.length > 0 ? activeTeamInboxItems : gameInboxItems;
	    return sourceItems
	      .filter((item) => item.status === "open" && item.source.startsWith("story:"))
	      .slice(0, 3);
	  }, [activeTeamInboxItems, gameInboxItems]);

  const homeV2FacilityIds: FacilityId[] = [
    "scouting_office",
    "training_center",
    "analytics_room",
    "fan_shop",
    "recovery_center",
  ];
  const homeV2Facilities = useMemo(
    () => {
      if (!shouldBuildHomeV2Overview) {
        return [];
      }
      return homeV2FacilityIds.map((facilityId) => {
        const catalogEntry = FACILITY_CATALOG.find((entry) => entry.facilityId === facilityId);
        const level = getFacilityLevel(selectedTeamFacilityState, facilityId);
        return {
          facilityId,
          label: catalogEntry?.label ?? facilityId,
          level,
          maxLevel: catalogEntry?.maxLevel ?? 5,
        };
      });
    },
    [selectedTeamFacilityState, shouldBuildHomeV2Overview],
  );
  const homeV2TopPlayers = useMemo(
    () => {
      if (!shouldBuildHomeV2Overview) {
        return [];
      }
      return homePlayerCards.slice(0, 6).map((row, index) => {
        const rating = playerRatingsById.get(row.player.id) ?? null;
        const seasonPerformance = playerSeasonPerformanceMap.get(row.player.id) ?? null;
        const forecast = buildPlayerProgressionForecast({
          gameState,
          player: row.player,
          playerRating: rating,
          seasonPerformance,
          // XP-System abgeschafft: XP-Inputs neutralisiert (0/organisch).
          currentXP: 0,
          spentXP: 0,
          lifetimeXP: null,
        });
        const developmentInsight = buildPlayerDevelopmentInsight({
          gameState,
          player: row.player,
          currentRating: forecast.currentAbilityRating,
          performanceRating: rating?.ratingPps ?? rating?.ppsSeason ?? null,
          scoutingLevel: 5,
          scoutPotential: forecast.scoutPotential,
        });
        return {
          playerId: row.player.id,
          name: row.player.name,
          portraitUrl: row.portrait.src,
          portraitInitials: row.portrait.initials,
          rosterRank: index + 1,
          playerOvr: row.playerOvr,
          playerPps: row.playerPps,
          playerMvs: row.playerMvs,
          pow: row.player.coreStats.pow,
          spe: row.player.coreStats.spe,
          men: row.player.coreStats.men,
          soc: row.player.coreStats.soc,
          contractLength: row.entry.contractLength ?? null,
          vertragBisSaison: vertragsEndSaisonFuerSpieler(gameState, row.player.id, row.entry.teamId),
          className: row.player.className ?? null,
          race: row.player.race ?? null,
          marketValue: row.marketValue,
          highlight: index === 0 ? ("top" as const) : null,
          caRating: developmentInsight.currentRating,
          poRangeMin: developmentInsight.potentialRangeDisplay?.min ?? null,
          poRangeMax: developmentInsight.potentialRangeDisplay?.max ?? null,
          // Saison-PPs je Achse samt Ligarang — direkt aus der Rating-Zeile
          // (`ppPow`/`ppPowRank`/…), derselben Quelle wie die Ranks-Spalten.
          axisPps: {
            pow: rating?.ppPow ?? null,
            powRank: rating?.ppPowRank ?? null,
            spe: rating?.ppSpe ?? null,
            speRank: rating?.ppSpeRank ?? null,
            men: rating?.ppMen ?? null,
            menRank: rating?.ppMenRank ?? null,
            soc: rating?.ppSoc ?? null,
            socRank: rating?.ppSocRank ?? null,
          },
        };
      });
    },
    [gameState, homePlayerCards, playerRatingsById, playerSeasonPerformanceMap, shouldBuildHomeV2Overview],
  );
  const homeV2ScheduleItems = useMemo(() => {
    if (!shouldBuildHomeV2Overview) {
      return [];
    }
    const allMatchdayIds = gameState.season.matchdayIds;
    const currentIndex = allMatchdayIds.indexOf(gameState.matchdayState.matchdayId);
    return allMatchdayIds.slice(Math.max(0, currentIndex), currentIndex + 4).map((matchdayId, offset) => {
      // F5: nie den rohen Slug ("season-2-matchday-1") anzeigen — die Position
      // in der kanonischen Spieltagsliste ist die Nummer; Rückfall auf die
      // Slug-Endziffer, falls die ID nicht in der Liste steht.
      const absoluteIndex = allMatchdayIds.indexOf(matchdayId);
      const slugNumber = spieltagNummer(matchdayId);
      return {
        matchdayId,
        label: absoluteIndex >= 0 ? `Spieltag ${absoluteIndex + 1}` : slugNumber ? `Spieltag ${slugNumber}` : "Spieltag",
        isCurrent: offset === 0,
        isPast: currentIndex >= 0 && absoluteIndex < currentIndex,
      };
    });
  }, [gameState.matchdayState.matchdayId, gameState.season.matchdayIds, shouldBuildHomeV2Overview]);
  const homeV2BoardObjectives = useMemo(
    () => {
      if (!shouldBuildHomeV2Overview || !activeManagerTeamId) {
        return [];
      }
      return teamObjectiveOverview.objectives
        .filter((objective) => objective.teamId === activeManagerTeamId && objective.status !== "completed")
        .slice(0, 4)
        .map((objective) => ({
          objectiveId: objective.objectiveId,
          label: objective.label,
          status: objective.status,
          currentValue: objective.currentValue ?? null,
          targetValue: objective.targetValue ?? null,
        }));
    },
    [activeManagerTeamId, shouldBuildHomeV2Overview, teamObjectiveOverview.objectives],
  );
  const homeV2InboxItems = useMemo(
    () =>
      homeTasks.map((item) => ({
        id: item.itemId,
        title: item.title,
        detail: item.description,
        severity: item.severity,
        targetView: item.targetView,
      })),
    [homeTasks],
  );
  // EIN Filtersystem (Audit I1): die Kategorie filtert nur noch in der Ansicht selbst
  // (`PostfachModern`, Absender-Filter mit echten Zählern). Hier wird deshalb NICHT mehr nach Kategorie
  // vorgefiltert — sonst könnte die Ansicht die Zähler der übrigen Kategorien nicht kennen und
  // ein leerer Filter würde wieder als „Alles erledigt" neben „11 offen" stehen (Audit I2).
  const visibleInboxItems = useMemo(
    () =>
      filterGameInboxItems(activeTeamInboxItems, {
        includeDone: inboxIncludeDone,
        includeDismissed: inboxIncludeDismissed,
      }),
    [activeTeamInboxItems, inboxIncludeDismissed, inboxIncludeDone],
  );
  const sortedSeasonStandRows = useMemo(
    () => {
      if (!shouldBuildSortedSeasonStandRows(activeView as FoundationViewId)) {
        return [];
      }
      return sortRows(seasonStandRows, tableSorts.teamTable, {
        platzierung: () => Number.POSITIVE_INFINITY,
        platz: (row) => row.rank ?? Number.POSITIVE_INFINITY,
        mannschaft: (row) => row.teamName,
        kurzel: (row) => row.teamCode,
        punkte: (row) => row.points ?? Number.NEGATIVE_INFINITY,
        cash: (row) => row.cash ?? Number.NEGATIVE_INFINITY,
        cash_fc: (row) => row.cashFc ?? Number.NEGATIVE_INFINITY,
        startplatz: (row) => row.startplatz ?? Number.POSITIVE_INFINITY,
        rank_diff: (row) => row.rankDiff ?? Number.NEGATIVE_INFINITY,
        basis: (row) => row.sponsorBasis ?? Number.NEGATIVE_INFINITY,
        sponsor_total: (row) => row.sponsorTotal ?? Number.NEGATIVE_INFINITY,
        guv: (row) => row.guv ?? Number.NEGATIVE_INFINITY,
        cash_total: (row) => row.cashTotal ?? Number.NEGATIVE_INFINITY,
        form: (row) => seasonFormBonusByTeamId[row.teamId]?.total ?? row.financeForm ?? Number.NEGATIVE_INFINITY,
        gehalt: (row) => row.salaryTotal,
        vertragslange: (row) => row.avgContractLength ?? Number.NEGATIVE_INFINITY,
        transfers: (row) => row.transfersSeasonValue ?? Number.NEGATIVE_INFINITY,
      });
    },
    [activeView, seasonFormBonusByTeamId, seasonStandRows, tableSorts.teamTable],
  );
  const seasonTopPlayerRows = useMemo(() => {
    if (!shouldBuildSeasonTopPlayerRows) {
      return [];
    }
    if (
      shouldFetchSeasonRatingsFromApi &&
      seasonRatingsSlice.loading &&
      playerRatingsById.size === 0 &&
      !selectedSeasonSnapshot
    ) {
      return [];
    }
    const teamById = new Map(gameState.teams.map((team) => [team.teamId, team] as const));
    const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));

    if (selectedSeasonSnapshot) {
      return [...(selectedSeasonSnapshot.playerPerformances ?? [])]
        .map((player) => {
          const activePlayer = playerById.get(player.playerId) ?? null;
          const team = player.teamId ? teamById.get(player.teamId) ?? null : null;
          const snapshotClassName = (player as { className?: string | null }).className ?? null;
          const totalPoints = player.pps ?? player.totalPoints ?? player.totalContribution ?? null;
          const breakdownAreaPoints = (player.disciplineBreakdown ?? []).reduce(
            (totals, entry) => {
              const discipline = gameState.disciplines.find((candidate) => candidate.id === entry.disciplineId) ?? null;
              const value = entry.totalContribution ?? 0;
              if (discipline?.category === "power") totals.pow += value;
              if (discipline?.category === "speed") totals.spe += value;
              if (discipline?.category === "mental") totals.men += value;
              if (discipline?.category === "social") totals.soc += value;
              return totals;
            },
            { pow: 0, spe: 0, men: 0, soc: 0 },
          );

          return {
            playerId: player.playerId,
            name: player.playerName,
            teamId: player.teamId ?? null,
            teamCode: player.teamCode ?? team?.shortCode ?? null,
            teamName: player.teamName ?? team?.name ?? "—",
            className: snapshotClassName ?? activePlayer?.className ?? null,
            pps: totalPoints,
            ppsRank: player.ppsRank ?? null,
            ovr: player.ovr ?? null,
            ovrRank: player.ovrRank ?? null,
            mvs: player.mvs ?? null,
            marketValue: player.marketValue ?? null,
            bracket: getTransfermarktBracket(player.marketValue ?? null),
            ppPow: player.powPoints ?? (breakdownAreaPoints.pow > 0 ? roundViewNumber(breakdownAreaPoints.pow, 1) : null),
            ppSpe: player.spePoints ?? (breakdownAreaPoints.spe > 0 ? roundViewNumber(breakdownAreaPoints.spe, 1) : null),
            ppMen: player.menPoints ?? (breakdownAreaPoints.men > 0 ? roundViewNumber(breakdownAreaPoints.men, 1) : null),
            ppSoc: player.socPoints ?? (breakdownAreaPoints.soc > 0 ? roundViewNumber(breakdownAreaPoints.soc, 1) : null),
          };
        })
        .sort((left, right) => {
          const ppsDelta = (right.pps ?? Number.NEGATIVE_INFINITY) - (left.pps ?? Number.NEGATIVE_INFINITY);
          if (ppsDelta !== 0) {
            return ppsDelta;
          }
          return left.name.localeCompare(right.name, "de");
        })
        .map((row, index) => ({ ...row, rank: index + 1 }));
    }

    const medaillenPunkte = saisonMedaillenPunkte(gameState);
    const rosterByPlayerId = new Map(gameState.rosters.map((roster) => [roster.playerId, roster] as const));

    return gameState.players
      .map((player) => {
        const roster = rosterByPlayerId.get(player.id) ?? null;
        if (!roster) {
          return null;
        }

        const team = teamById.get(roster.teamId) ?? null;
        const rating = playerRatingsById.get(player.id) ?? null;
        const seasonPerformance = playerSeasonPerformanceMap.get(player.id) ?? null;
        const ledgerPlayer = seasonPointsLedger?.playerSummariesByPlayerId.get(player.id) ?? null;
        const marketValue = getPlayerDisplayMarketValue(player);
        const resolvedPps =
          rating?.ppsSeason ??
          seasonPerformance?.totalPoints ??
          ledgerPlayer?.totalPoints ??
          null;

        return {
          playerId: player.id,
          name: player.name,
          teamId: team?.teamId ?? null,
          teamCode: team?.shortCode ?? null,
          teamName: team?.name ?? "—",
          className: player.className ?? null,
          pps: resolvedPps != null ? roundViewNumber(resolvedPps, 1) : null,
          ppsRank: rating?.ppsSeasonRank ?? null,
          ovr: rating?.ovrNormalized ?? null,
          ovrRank: rating?.ovrRank ?? null,
          mvs: rating?.mvs ?? null,
          medaillenPunkte: medaillenPunkte.get(player.id) ?? null,
          marketValue,
          bracket: getTransfermarktBracket(marketValue),
          ppPow:
            rating?.ppPow ??
            seasonPerformance?.pointsByArea.pow ??
            (ledgerPlayer != null ? roundViewNumber(ledgerPlayer.pointsByArea.power ?? 0, 1) : null),
          ppSpe:
            rating?.ppSpe ??
            seasonPerformance?.pointsByArea.spe ??
            (ledgerPlayer != null ? roundViewNumber(ledgerPlayer.pointsByArea.speed ?? 0, 1) : null),
          ppMen:
            rating?.ppMen ??
            seasonPerformance?.pointsByArea.men ??
            (ledgerPlayer != null ? roundViewNumber(ledgerPlayer.pointsByArea.mental ?? 0, 1) : null),
          ppSoc:
            rating?.ppSoc ??
            seasonPerformance?.pointsByArea.soc ??
            (ledgerPlayer != null ? roundViewNumber(ledgerPlayer.pointsByArea.social ?? 0, 1) : null),
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .sort((left, right) => {
        const ppsDelta = (right.pps ?? Number.NEGATIVE_INFINITY) - (left.pps ?? Number.NEGATIVE_INFINITY);
        if (ppsDelta !== 0) {
          return ppsDelta;
        }

        const ovrDelta = (right.ovr ?? Number.NEGATIVE_INFINITY) - (left.ovr ?? Number.NEGATIVE_INFINITY);
        if (ovrDelta !== 0) {
          return ovrDelta;
        }

        return left.name.localeCompare(right.name, "de");
      })
      .map((row, index) => ({ ...row, rank: index + 1 }));
  }, [
    gameState.disciplines,
    gameState.players,
    gameState.rosters,
    gameState.teams,
    playerRatingsById,
    playerSeasonPerformanceMap,
    seasonPointsLedger,
    selectedSeasonSnapshot,
    shouldBuildSeasonTopPlayerRows,
  ]);

  const sortedSeasonTopPlayerRows = useMemo(
    () =>
      sortRows(seasonTopPlayerRows, tableSorts.seasonTopPlayers, {
        rank: (row) => row.rank,
        name: (row) => row.name,
        team: (row) => row.teamCode ?? row.teamName ?? "",
        pps: (row) => row.pps ?? Number.NEGATIVE_INFINITY,
        pow: (row) => row.ppPow ?? Number.NEGATIVE_INFINITY,
        spe: (row) => row.ppSpe ?? Number.NEGATIVE_INFINITY,
        men: (row) => row.ppMen ?? Number.NEGATIVE_INFINITY,
        soc: (row) => row.ppSoc ?? Number.NEGATIVE_INFINITY,
        ovr: (row) => row.ovr ?? Number.NEGATIVE_INFINITY,
        mvs: (row) => row.mvs ?? Number.NEGATIVE_INFINITY,
        marketValue: (row) => row.marketValue ?? Number.NEGATIVE_INFINITY,
        bracket: (row) => row.bracket ?? Number.NEGATIVE_INFINITY,
      }),
    [seasonTopPlayerRows, tableSorts.seasonTopPlayers],
  );

  const leagueTrainingLeaderRows = useMemo(() => {
    if (!shouldBuildLeagueTrainingLeaderRows(activeView)) {
      return [];
    }

    return buildLeagueTrainingLeaderRows(gameState, playerRatingsById);
  }, [activeView, gameState, playerRatingsById]);

  const leagueLeaderBoards = useMemo(() => {
    if (!shouldBuildLeagueLeaderBoards || seasonTopPlayerRows.length === 0) {
      return [];
    }

    // Reihenfolge kommt fertig aus dem Most-Improved-Service — `buildLeagueLeaderBoards`
    // uebernimmt sie unveraendert, damit Platz 1 der Liste derselbe Spieler ist wie der
    // Saisonende-Award (siehe `most-improved-service.ts`).
    const mostImprovedRows = buildMostImprovedRows(gameState, playerRatingsById).map((row) => ({
      playerId: row.playerId,
      name: row.name,
      teamId: row.teamId,
      teamCode: row.teamCode,
      teamName: row.teamName,
      delta: row.delta,
      displayValue: formatMostImprovedValue(row.delta),
      ovrRank: row.ovrRank,
      // Die Herleitung mitgeben statt sie hier wegzuwerfen — Chris (`pxoa72`): „Wir brauchen noch
      // eine erklärung wie Most Improved Player sich zusammensetzt!"
      earlyFieldPosition: row.earlyFieldPosition,
      lateFieldPosition: row.lateFieldPosition,
      earlyAppearances: row.earlyAppearances,
      lateAppearances: row.lateAppearances,
    }));

    return buildLeagueLeaderBoards({
      seasonRows: seasonTopPlayerRows,
      trainingRows: leagueTrainingLeaderRows,
      mostImprovedRows,
    });
  }, [gameState, leagueTrainingLeaderRows, playerRatingsById, seasonTopPlayerRows, shouldBuildLeagueLeaderBoards]);

  // Ewige Tabelle — Live-Stand der laufenden Saison je Team, direkt aus dem
  // Season-Standings-Feed (siehe `shouldLoadSeasonOverviewFeed`, das den
  // Feed für "allTimeTable" mit-lädt). Ohne geladenen Feed bleibt die Ewige
  // Tabelle ehrlich auf Archiv-Saisons beschränkt (kein erfundener Live-Wert).
  const allTimeTableLiveStandingsByTeamId = useMemo(() => {
    // Nur ein Feed DER LAUFENDEN Saison ist ein Live-Stand: ein Archiv-Feed der Vorsaison (nach dem
    // Saisonwechsel) truege deren Endpunkte als „live" in die Ewige Tabelle (Chris, 28.11.).
    const liveFeed = standingsFeedFuerSaison(seasonStandingsFeed, gameState.season.id, gameState.season.id);
    if (!shouldBuildAllTimeTable || !liveFeed) {
      return undefined;
    }
    // Der Standings-Feed liefert den Team-Marktwert nicht immer (z. B. an MD1) —
    // dann zeigte die Ewige-Tabelle-Live-Sicht bei allen Teams "—". Fallback auf
    // den live aus dem Kader summierten Marktwert (identisch zur Teams-Tabelle).
    // Client-sicher inline berechnet (kein Import aus AI-/Persistenz-Services,
    // die better-sqlite3/fs ins Client-Bundle ziehen wuerden).
    const playerMwById = new Map(
      gameState.players.map((player) => [
        player.id,
        player.displayMarketValue ?? player.marketValue ?? 0,
      ]),
    );
    const rosterMwByTeamId = new Map<string, number>();
    for (const entry of gameState.rosters ?? []) {
      rosterMwByTeamId.set(
        entry.teamId,
        (rosterMwByTeamId.get(entry.teamId) ?? 0) + (playerMwById.get(entry.playerId) ?? 0),
      );
    }
    return Object.fromEntries(
      liveFeed.items.map((item) => [
        item.teamId,
        {
          rank: item.rank ?? null,
          points: item.points ?? null,
          marketValue: item.marketValueTotal ?? rosterMwByTeamId.get(item.teamId) ?? null,
          // LIVE-Zeile: der echte Kontostand zuerst. `cashTotal` ist der `projectedCash`-Prognosewert
          // aus dem letzten Cash-Apply — er stand hier vorne und war der Grund, warum in der Ewigen
          // Tabelle waehrend der laufenden Saison der Stand der VORSAISON zu lesen war.
          cash: item.cash ?? item.cashTotal ?? null,
        },
      ]),
    );
  }, [gameState, seasonStandingsFeed, shouldBuildAllTimeTable]);

  const allTimeTableModel = useMemo(() => {
    if (!shouldBuildAllTimeTable) {
      return null;
    }
    return buildAllTimeTableModel({
      gameState,
      selectedTeamId: activeManagerTeamId,
      liveStandingsByTeamId: allTimeTableLiveStandingsByTeamId,
    });
  }, [activeManagerTeamId, allTimeTableLiveStandingsByTeamId, gameState, shouldBuildAllTimeTable]);

  // Fremde Kassen der Saisonstand-Tabelle nur ueber den Slice (Nebel-Kasse Schritt 1): Betrachter aus `effectiveActiveOwnerId`.
  const seasonV2FinanzVergleich = useMemo(
    () =>
      baueFinanzVergleich(gameState, effectiveActiveOwnerId, {
        kasse: (teamId) => sortedSeasonStandRows.find((r) => r.teamId === teamId)?.cash,
        // Abgeschlossene Saisons bleiben exakt (Chris, 07.12.): die Archiv-Ansicht liest Zahlen der Vergangenheit.
        vergangenheit: isViewingArchivedSeason,
      }),
    [gameState, effectiveActiveOwnerId, isViewingArchivedSeason, sortedSeasonStandRows],
  );

  // Die Summe der Disziplin-Ergebnisse je Team („11:10“), aus denselben gebuchten Zeilen wie die Diff (Fehlerklasse 7).
  const seasonV2Seitenstand = useMemo(
    () => (isViewingArchivedSeason ? null : summiereSaisonSeitenstand(gameState, seasonOverviewSeasonId)),
    [gameState, isViewingArchivedSeason, seasonOverviewSeasonId],
  );
  const seasonV2StandingsRows = useMemo(
    () =>
      sortedSeasonStandRows.map((row) => {
        const logo = getTeamLogoModel(row.team);
        const seitenstand = seasonV2Seitenstand?.get(row.teamId) ?? null;
        const generalManager = getTeamGeneralManager(gameState, row.teamId);
        return {
          teamId: row.teamId,
          teamName: row.teamName,
          teamCode: row.teamCode,
          gmName: generalManager?.profile.name ?? null,
          gmTitle: generalManager?.profile.title ?? null,
          gmArchetype: generalManager?.profile.archetype ?? null,
          logoUrl: logo.src,
          logoInitials: logo.initials,
          rank: row.rank ?? null,
          rankDiff: row.rankDiff ?? null,
          points: row.points ?? null,
          // Task #159: Punkteverhältnis-Spalte — `null` außerhalb von Battle-Saves (dann ist die
          // Spalte in der Daten-Tabelle gar nicht erst zu sehen, s. SeasonStandingsNewLook.tsx).
          verhaeltnis: row.verhaeltnis ?? null,
          erzielt: seitenstand?.vollstaendig ? seitenstand.fuer : null,
          kassiert: seitenstand?.vollstaendig ? seitenstand.gegen : null,
          pps: row.ppsTotal ?? null,
          pow: row.ppsPow ?? null,
          spe: row.ppsSpe ?? null,
          men: row.ppsMen ?? null,
          soc: row.ppsSoc ?? null,
          cash: row.cash ?? null,
          kasse: seasonV2FinanzVergleich.byTeamId.get(row.teamId)?.kasse ?? null,
          salaryTotal: row.salaryTotal ?? null,
          guv: row.guv ?? null,
          sponsorTotal: row.sponsorTotal ?? null,
          /**
           * DREI SPALTEN, DIE NUR DAS TOTE MODELL BEFUELLT HAT.
           *
           * `useSeasonV2PanelModel` setzt `buildingCost`, `transferNet` und `guvPosten` — es
           * haengt aber am `FoundationSeasonV2Host`, der nirgends gerendert wird. Gerendert wird
           * diese Zeile hier, und ihr fehlten die drei Felder. Weil sie am Client optional sind,
           * gab es keinen Typfehler; `formatNlMoney(undefined)` schreibt „—", und das las sich wie
           * eine Aussage statt wie ein Ausfall.
           *
           * Gemessen am Abnahme-Spielstand (Saison 2): 24 von 32 Teams haben einen
           * Gebaeude-Unterhalt > 0 (1,4 bis 4,8), die Spalte zeigte trotzdem in allen 32 Zeilen
           * „—". `guvPosten` fehlte ebenso, weshalb das GuV-Hover in den dokumentierten
           * Rueckfallzweig lief und „Gebaeude" als REST (`guv − sponsor + gehaelter`) auswies —
           * genau der Zweig, der laut `lib/finance/guv-breakdown.ts` „keinen Fehler in `guv`
           * sichtbar machen" kann. Mit den Posten zeigt das Hover wieder die EINE GuV, die Chris
           * verlangt hat („ich will endlich dass ueberall die GuV das gleiche ausweist").
           */
          buildingCost: computeTeamBuildingCost(gameState, row.teamId),
          transferNet: row.transferNet ?? row.transfersSeasonValue ?? null,
          guvPosten: row.guvPosten ?? null,
          tvGeldCash: row.tvGeldCash ?? null,
          // Ticket #34 (Chris): „im Saisonstand eine Spalte einfügen mit der Anzahl an
          // Verletzungen!" — dieselbe Zaehlstelle wie die Teamhistorie, damit nicht zwei
          // Verletzungszahlen im Spiel stehen.
          injuries: countTeamSeasonInjuries(gameState, row.teamId, gameState.season.id),
          marketValueTotal: row.marketValueTotal ?? null,
          /**
           * DER KADER FUER DIE DREI HOVERS (Chris, 23.08.: „dass ich dann die Spieler dahinter
           * sehe … immer absteigend sortiert").
           *
           * ER MUSS HIER STEHEN, NICHT NUR IM MODELL NEBENAN. `use-season-v2-panel-model.ts` haengt
           * am nirgends gerenderten `FoundationSeasonV2Host`; die WIRKLICH gezeigte Tabelle baut
           * ihre Zeilen an dieser Stelle. Eine erste Fassung setzte das Feld nur drueben — die
           * Hovers waeren im Spiel leer geblieben, ohne dass ein Test das gemerkt haette. Genau
           * davor warnt der Kommentar an `computeTeamBuildingCost`.
           */
          hoverKader: buildSaisonstandHoverKader(gameState, row.teamId),
          // Die TEILE der Zahlenspalten fuer die Hovers (Chris, 23.08.). Sie stehen im Datensatz
          // getrennt; gezeigt wurde bisher nur die Summe.
          sponsorBasis: row.sponsorBasis ?? null,
          sponsorRank: row.sponsorRank ?? null,
          sponsorSeason: row.sponsorSeason ?? null,
          transferBuyCount: row.transferBuyCount ?? null,
          transferSellCount: row.transferSellCount ?? null,
          transferBuyTotal: row.transferBuyTotal ?? null,
          transferSellTotal: row.transferSellTotal ?? null,
          buildingUpkeep: computeTeamBuildingUpkeepRows(gameState, row.teamId),
          disciplineValues: {
            bonuspunkte: row.disciplineValues.bonuspunkte ?? null,
            tdm: row.disciplineValues.tdm ?? null,
            mini_dm: row.disciplineValues.mini_dm ?? null,
            gewichtheben: row.disciplineValues.gewichtheben ?? null,
            hockey: row.disciplineValues.hockey ?? null,
            breaking: row.disciplineValues.breaking ?? null,
            staffel: row.disciplineValues.staffel ?? null,
            time_trial: row.disciplineValues.time_trial ?? null,
            spurt: row.disciplineValues.spurt ?? null,
            climbing: row.disciplineValues.climbing ?? null,
            fechten: row.disciplineValues.fechten ?? null,
            schach: row.disciplineValues.schach ?? null,
            takeshi: row.disciplineValues.takeshi ?? null,
            tennis: row.disciplineValues.tennis ?? null,
            i_spy: row.disciplineValues.i_spy ?? null,
            wettessen: row.disciplineValues.wettessen ?? null,
            basketball: row.disciplineValues.basketball ?? null,
            football: row.disciplineValues.football ?? null,
            battlefield: row.disciplineValues.battlefield ?? null,
            eiskunst: row.disciplineValues.eiskunst ?? null,
            showcase: row.disciplineValues.showcase ?? null,
          },
          rosterCount: row.rosterCount ?? 0,
          avgContractLength: row.avgContractLength ?? null,
          isSelected: selectedTeam?.teamId === row.teamId,
          // D4 Rang-Movement: Δ Gesamtrang vs. letztem Spieltag (nicht saison-
          // übergreifend wie `rankDiff`, sondern feldrennen-spezifisch pro
          // Spieltag) — letzter Ledger-Eintrag; null am ersten Spieltag. Der
          // Ledger gilt für die LIVE-Season; auf Archiv-Snapshots daher bewusst
          // kein Live-Delta (sonst irreführend) → null.
          fieldRaceRankDelta: isViewingArchivedSeason ? null : resolveMatchdayRankDelta(row.teamId),
          // Task #159: `null` im Legacy-32er-Modus (jeder heutige/laufende Save vor dem
          // Liga-Split) — die Tabelle rendert dann unveraendert eine einzige 32-Zeilen-Liste.
          leagueTier: ligaDerSaisonVon(gameState, row.teamId),
          // Chris, Spieltage-Screenshot: „das eigene team hervorheben und das von franky bzw alle
          // menschlich gesteuerten" — `isSelected` oben deckt nur das eigene (Scope-)Team ab, hier
          // kommt Frankys Team dazu, damit die Spieltage-Paarungszeilen beide Faelle unterscheiden
          // koennen (eigener Ton je Hervorhebung statt einer gemeinsamen Klasse).
          isFrankyTeam: isFrankyOwnedTeamSettings(getTeamControlSettings(gameState, row.teamId)),
        };
      }),
    [resolveMatchdayRankDelta, gameState, isViewingArchivedSeason, selectedTeam?.teamId, sortedSeasonStandRows, seasonV2FinanzVergleich, seasonV2Seitenstand],
  );
  /**
   * Task #159 Punkt 2 ("Spieltage"-Modus) — NUR bei Battle-Saves mit echtem Fixture-Plan
   * (`istSpieltagsModusVerfuegbar`), sonst `verfuegbar: false` und die UI zeigt den Modus gar
   * nicht an (Manager-Saves mit Dummy-Paarungen bleiben unberuehrt).
   *
   * PERFORMANCE-AUFLAGE (Opus-Review zu PR #1276, 17.10.) — vorher baute dieses Memo die VOLLE
   * Paarungs-Uebersicht (`buildSpieltagsUebersicht`, inkl. Rueckspiel-Suche über den gesamten
   * Spielplan) für ALLE 20 Spieltage, bei JEDER `gameState`-Aenderung — auch wenn der
   * Saisonstand gar nicht offen war (Speichern, Polling-Reload, Koop-Benachrichtigung), macht
   * also gegen Saisonende bis zu 1280 Ergebniszeilen pro Aufruf umsonst nach. Jetzt zweigeteilt:
   *  1) `matchdayIdByResultId` einmal indexiert (billig, ein Durchlauf).
   *  2) `matchdayOptions`/`defaultMatchdayId` (die "gespielt ja/nein"-Liste für die Navigation)
   *     kommen aus einem zweiten billigen Durchlauf über `disciplineResults`
   *     (`gespieltByMatchdayId`), NICHT aus der vollen Uebersicht.
   *  3) Die teure volle Uebersicht wird NIE hier gebaut — `getUebersicht` ist eine LAZY Funktion,
   *     die sie erst auf Abruf für GENAU EINEN Spieltag liefert. Der Konsument
   *     (SeasonStandingsNewLook.tsx) ruft sie in einem eigenen Memo auf `[spieltage,
   *     spieltagMatchdayId]` auf — effektiv `[gameState, selectedMatchdayId]`, weil `spieltage`
   *     selbst nur bei echter `gameState`-Aenderung eine neue Referenz bekommt — UND nur,
   *     während die Komponente überhaupt gemountet ist (`FoundationSeasonV2Panel`s `active`-Gate).
   *
   * Scope bewusst nur die LAUFENDE Saison (Opus/Coordinator 17.10.) — ein Archiv-Rueckblick ist
   * ein separater Folgeschritt.
   */
  const seasonV2Spieltage = useMemo(() => {
    if (!istSpieltagsModusVerfuegbar(gameState)) {
      return { verfuegbar: false as const, matchdayOptions: [], defaultMatchdayId: null, pause: null, getUebersicht: () => null };
    }
    const matchdayIdByResultId = new Map<string, string>();
    for (const result of gameState.seasonState.matchdayResults ?? []) {
      matchdayIdByResultId.set(result.id, result.matchdayId);
    }
    const gespieltByMatchdayId = new Set<string>();
    for (const row of gameState.seasonState.disciplineResults ?? []) {
      if (row.teamPoints == null) {
        continue;
      }
      const matchdayId = matchdayIdByResultId.get(row.matchdayResultId);
      if (matchdayId) {
        gespieltByMatchdayId.add(matchdayId);
      }
    }
    const matchdayOptions = gameState.season.matchdayIds.map((matchdayId, index) => ({
      id: matchdayId,
      index,
      label: `Spieltag ${index + 1}`,
      gespielt: gespieltByMatchdayId.has(matchdayId),
    }));
    // Default = letzter GESPIELTER Spieltag; ohne jede Wertung (Saisonstart) der erste.
    let defaultMatchdayId: string | null = matchdayOptions[0]?.id ?? null;
    for (let i = matchdayOptions.length - 1; i >= 0; i -= 1) {
      if (matchdayOptions[i].gespielt) {
        defaultMatchdayId = matchdayOptions[i].id;
        break;
      }
    }
    return {
      verfuegbar: true as const,
      matchdayOptions,
      defaultMatchdayId,
      // Saisonpause nach Spieltag 10 (Belastungsregel v2): Marke zwischen Spieltag 10 und 11 im Saisonstand.
      pause: (() => {
        const pauseMatchdayId = getBelastungsPauseMatchdayId(gameState);
        if (!pauseMatchdayId) return null;
        const gebucht = gameState.seasonState.belastungsPause?.seasonId === gameState.season.id
          && gameState.seasonState.belastungsPause?.nachMatchdayId === pauseMatchdayId;
        return { nachSpieltag: gameState.season.matchdayIds.indexOf(pauseMatchdayId) + 1, gebucht };
      })(),
      // OPUS-REVIEW PR #1297: `saveId` fuer die Mini-DM-Vierergruppen VOR dem Resolve -- derselbe
      // Pod-Seed wie Resolve-Engine und Spielplan-Tab (s. `buildMiniDmPodsForSlot`).
      getUebersicht: (matchdayId: string) => buildSpieltagsUebersicht(gameState, matchdayId, { saveId: activeSaveId }),
    };
  }, [gameState, activeSaveId]);
  const seasonV2PpRows = useMemo(
    () =>
      sortedPpAreaRows.map((row) => ({
        teamId: row.team.teamId,
        teamName: row.team.name,
        teamCode: row.team.shortCode,
        rank: row.rank,
        total: row.pps.total,
        pow: row.pps.pow,
        spe: row.pps.spe,
        men: row.pps.men,
        soc: row.pps.soc,
      })),
    [sortedPpAreaRows],
  );
  // T-073 (Performance): `seasonV2TopPlayers` und `seasonV2PlayerRows` bauten
  // beide `new Map(gameState.players.map(...))` mit identischem Deps-Array —
  // hier einmal extrahiert und in beiden Nachbar-Memos wiederverwendet.
  // `seasonV2PlayerById` referenziert nur `gameState.players`, genau wie
  // zuvor beide Inline-Maps, daher identische Invalidierung/Ergebnis.
  const seasonV2PlayerById = useMemo(
    () => new Map(gameState.players.map((player) => [player.id, player] as const)),
    [gameState.players],
  );
  /**
   * Teilnehmer je Team und Spalte für die Aufklappung im Saisonstand: die Zahl
   * in Klammern hinter jedem Disziplin-Kürzel und das Hover-Panel dahinter.
   *
   * Das wurde bislang nur im (nirgends gerenderten) `FoundationSeasonV2Host`
   * gebaut — auf dem tatsächlich gerenderten Pfad kam der Prop nie an, weshalb
   * jede Disziplin "(0)" trug und das Hover-Panel leer blieb. Der Prop ist am
   * `SeasonStandingsV2Client` optional, deshalb fiel das nie als Typfehler auf.
   *
   * Quelle ist der SERVER-Slice, nicht der clientseitige Ledger: der Client hält
   * den kompakten Payload und kennt nur den aktiven Spieltag — am echten
   * Spielstand (Spieltag 10) lieferte er statt 19 nur 2 besetzte Disziplinen.
   * Die Entscheidung selbst trifft `resolveDisciplinePointsLedgerView`.
   *
   * Für archivierte Saisons bewusst `null`: Ratings und Slice tragen immer die
   * LIVE-Saison — eine Teilnehmerliste aus aktuellen Werten wäre im Archiv
   * schlicht gelogen; dort zeigt der Saisonstand deshalb gar kein Panel.
   */
  const seasonV2TeamTopPlayersByColumn = useMemo(
    () =>
      isViewingArchivedSeason
        ? null
        : buildSeasonStandingsTopPlayersByTeam({
            gameState,
            playerRatingsById,
            seasonPointsLedger: resolveDisciplinePointsLedgerView({
              playerDirectorySlice,
              seasonPointsLedger,
            }),
            // Wer ANGETRETEN ist, steht in den Einsatz-Zeilen — nicht in den Punkten. Ohne sie
            // fehlten die Teilnehmer ohne PPs in der Klammer am Disziplin-Kuerzel.
            appearances: gameState.seasonState?.playerDisciplinePerformances ?? null,
          }),
    [gameState, isViewingArchivedSeason, playerDirectorySlice, playerRatingsById, seasonPointsLedger],
  );
  /**
   * DIESELBE FEHLERKLASSE, ZWEITER FALL: die Formkarten-Bilanz je Team.
   *
   * Gebaut wurde sie ausschliesslich im `FoundationSeasonV2Host` — und der wird nirgends
   * gerendert (importiert schon, gerendert nie; gemessen: `<FoundationShellRouterSeasonV2` kommt
   * in keiner Datei vor). Der gerenderte Pfad laeuft ueber `FoundationShellRouterBody` →
   * `FoundationSeasonV2Panel` → `SeasonStandingsV2Client`, und dort kam der Prop nie an. Weil er
   * am Client optional ist, gab es dafuer keinen Typfehler — und weil beide Spalten bei fehlender
   * Karte bewusst „—" zeigen, sah der Ausfall aus wie eine Aussage („dieses Team hat keine
   * Karten") statt wie ein Fehler.
   *
   * Gemessen am Abnahme-Spielstand (Saison 2, Spieltag 4): serverseitig 680 Karten und alle 32
   * Teams mit positivem Tank, im Browser dagegen in jeder Zeile „—" mit dem Titel „Keine
   * Formkarten in dieser Saison". Die Daten fuhren vollstaendig mit (680 `cardValue` im Payload
   * nachgezaehlt) — es fehlte nur die Verdrahtung.
   *
   * Kein Archiv-Sonderfall noetig, anders als oben: die Rechnung filtert `formCards` und
   * `lineupDrafts` selbst nach `seasonId`. Eine Archiv-Saison ohne erhaltene Aufstellungen
   * liefert deshalb eine leere Karte — und genau dann ist „—" die richtige Anzeige.
   */
  const seasonV2FormCardBonusByTeamId = useMemo(
    () => buildSeasonFormCardBonusByTeamId(gameState, seasonOverviewSeasonId),
    [gameState, seasonOverviewSeasonId],
  );
  const seasonV2FormCardStrafeByTeamId = useMemo(
    () => formkartenStrafeJeTeam(gameState, seasonOverviewSeasonId),
    [gameState, seasonOverviewSeasonId],
  );
  /**
   * DIESELBE FEHLERKLASSE, DRITTER UND VIERTER FALL (Saisonstand-Auftrag Chris, 19.10., Punkte 5+6):
   * Achsen-Punkteverhaeltnis (Klammerwert POW/SPE/MEN/SOC) und Staerke-Rang im Spieltage-Modus
   * wurden zuerst nur im (nirgends gerenderten) `FoundationSeasonV2Host` gebaut — exakt derselbe
   * Fehler wie bei `seasonV2TeamTopPlayersByColumn`/`seasonV2FormCardBonusByTeamId` oben, erst beim
   * Chromium-Verifikationslauf an der leeren Klammer bzw. am fehlenden "Stärke #"-Chip bemerkt statt
   * an einem Typfehler, weil beide Props an `SeasonStandingsV2Client` optional sind. Archiv-Sonderfall
   * wie bei `areaVerhaeltnisByTeamId` oben in `FoundationSeasonV2Host`: nur die LIVE-Saison traegt
   * sinnvolle Werte.
   */
  const seasonV2AreaVerhaeltnisByTeamId = useMemo(
    () => (isViewingArchivedSeason ? null : summiereSaisonVerhaeltnisProBereich(gameState, seasonOverviewSeasonId)),
    [gameState, isViewingArchivedSeason, seasonOverviewSeasonId],
  );
  /**
   * Chris (02.11.): Sieg/Unentschieden/Niederlage je Team (`summiereSaisonBilanz`) — dieselbe
   * Quelle wie oben (gebuchte `disciplineResults`, die vollstaendig im Payload mitfahren) und derselbe
   * Archiv-Sonderfall: nur die LIVE-Saison traegt ihre Zeilen.
   */
  const seasonV2TeamBilanzByTeamId = useMemo(
    () => (isViewingArchivedSeason ? null : summiereSaisonBilanz(gameState, seasonOverviewSeasonId)),
    [gameState, isViewingArchivedSeason, seasonOverviewSeasonId],
  );
  /**
   * PRO DISZIPLIN, NICHT EIN GESAMTRANG (Review-Fund 19.10. Abend, s. ausfuehrlicher Kommentar in
   * `FoundationSeasonV2Host.tsx`): `row.disciplineRanks` statt `row.totalRank` — Chris wollte je
   * Disziplin des Spieltags einen eigenen Staerke-Rang-Chip ("Staffel UND Wettessen"), nicht einen
   * ueber alle 20 Disziplinen gemittelten Gesamtwert.
   */
  const seasonV2TeamStrengthRankByTeamId = useMemo(() => {
    const rows = buildTeamDisciplineRankRowsFromGameState(gameState, gameState.disciplines);
    return new Map(rows.map((row) => [row.teamId, row.disciplineRanks] as const));
  }, [gameState]);
  /** Die Werte hinter diesen Rängen (Top-6-Summe je Disziplin) für den Kaderstärke-Balken der modernen Saisonstand-Ansicht. */
  const seasonV2TeamStrengthValueByTeamId = useMemo(() => {
    const rows = buildTeamDisciplineRankRowsFromGameState(gameState, gameState.disciplines);
    return new Map(rows.map((row) => [row.teamId, row.scorePack.disciplines] as const));
  }, [gameState]);
  /**
   * NUR die moderne Saisonstand-Ansicht (18.11.): Zeitreihe je Team aus dem Feld-Rennen-Ledger (Form,
   * Saisonverlauf) und die Matchwinner-Bestenliste. Beides gilt nur fuer die LIVE-Saison — ein Archiv
   * traegt weder Ledger noch Einsatz-Zeilen dieser Saison, dort fehlen Form, Verlauf und Liste ehrlich.
   */
  const seasonV2Verlauf = useMemo(() => {
    if (isViewingArchivedSeason || fieldRaceLedger.matchdays.length === 0) return null;
    const byTeamId: Record<string, Array<{ played: boolean; tagespunkte: number | null; cumulativePoints: number; platz: number | null }>> = {};
    // Plätze aus dem Stand im Browser (nicht aus der mitgelieferten Projektion): so passen sie zur gezeigten Tabelle.
    const tabellen = baueTabellenVerlauf(gameState);
    for (const [teamId, eintraege] of fieldRaceLedger.rowsByTeamId) {
      byTeamId[teamId] = eintraege.map((e) => ({
        played: e.played,
        tagespunkte: e.tagespunkte,
        cumulativePoints: e.cumulativePoints,
        platz: platzNachSpieltag(tabellen, e.matchdayId, teamId),
      }));
    }
    return {
      spieltage: fieldRaceLedger.matchdays.map((m) => ({ nummer: m.matchdayNumber, played: m.played })),
      byTeamId,
      startPlatz: Object.fromEntries(tabellen.start),
    };
  }, [fieldRaceLedger, gameState, isViewingArchivedSeason]);
  /**
   * STARTSEITE MODERN (18.11.): alle Daten der neuen Home-Ansicht in einem Memo, nur solange Home offen ist.
   * Reine Funktion in `lib/foundation/startseite-modern.ts`; hier kommen nur die Quellen des Scopes hinein.
   */
  const homeStartseiteModern = useMemo(() => {
    if (!shouldBuildHomeV2Overview || !selectedTeam) return null;
    const startseite = baueStartseiteModern({
      gameState,
      teamId: selectedTeam.teamId,
      saveId: activeSaveId,
      rows: seasonStandRows.map((row) => {
        const logo = getTeamLogoModel(row.team);
        return {
          teamId: row.teamId,
          teamName: row.teamName,
          teamCode: row.teamCode,
          rank: row.rank ?? null,
          points: row.points ?? null,
          verhaeltnis: row.verhaeltnis ?? null,
          logoUrl: logo.src,
          logoInitials: logo.initials,
          leagueTier: ligaDerSaisonVon(gameState, row.teamId),
        };
      }),
      verlauf: seasonV2Verlauf,
      bewegungByTeamId: resolveMatchdayRankDelta,
    });
    return { ...startseite, neu: baueStartseiteNeu({ gameState, teamId: selectedTeam.teamId, saveId: activeSaveId, sd: startseite }) };
  }, [activeSaveId, gameState, resolveMatchdayRankDelta, seasonStandRows, seasonV2Verlauf, selectedTeam, shouldBuildHomeV2Overview]);
  const seasonV2Matchwinner = useMemo(() => {
    if (isViewingArchivedSeason) return null;
    // Ligafilter der Bestenliste: genug Einträge für beide Ligen holen, die Ansicht kürzt je Liga auf 12.
    return baueMatchwinnerListe(gameState, seasonOverviewSeasonId, 80).map((eintrag) => {
      const player = gameState.players.find((p) => p.id === eintrag.playerId);
      return { ...eintrag, portraitUrl: player ? getPlayerPortraitModel(player).src : null };
    });
  }, [gameState, isViewingArchivedSeason, seasonOverviewSeasonId]);
  const seasonV2TopPlayers = useMemo(() => {
    return sortedSeasonTopPlayerRows.slice(0, SEASON_V2_TOP_PLAYER_LIMIT).map((row) => {
      const player = seasonV2PlayerById.get(row.playerId) ?? null;
      const portrait = player ? getPlayerPortraitModel(player) : { src: null, initials: getPlayerPortraitInitials(row.name) };
      return {
        playerId: row.playerId,
        name: row.name,
        teamId: row.teamId ?? null,
        teamCode: row.teamCode ?? null,
        teamName: row.teamName ?? null,
        className: row.className ?? null,
        portraitUrl: portrait.src,
        portraitInitials: portrait.initials,
        rank: row.rank,
        pps: row.pps ?? null,
        ovr: row.ovr ?? null,
        ovrRank: row.ovrRank ?? null,
        mvs: row.mvs ?? null,
        ppPow: row.ppPow ?? null,
        ppSpe: row.ppSpe ?? null,
        ppMen: row.ppMen ?? null,
        ppSoc: row.ppSoc ?? null,
      };
    });
  }, [seasonV2PlayerById, sortedSeasonTopPlayerRows]);
  const seasonV2PlayerRows = useMemo(() => {
    return sortedSeasonTopPlayerRows.map((row) => {
      const player = seasonV2PlayerById.get(row.playerId) ?? null;
      const portrait = player ? getPlayerPortraitModel(player) : { src: null, initials: getPlayerPortraitInitials(row.name) };
      return {
        playerId: row.playerId,
        name: row.name,
        teamId: row.teamId ?? null,
        teamCode: row.teamCode ?? null,
        teamName: row.teamName ?? null,
        className: row.className ?? null,
        portraitUrl: portrait.src,
        portraitInitials: portrait.initials,
        rank: row.rank,
        pps: row.pps ?? null,
        ovr: row.ovr ?? null,
        ovrRank: row.ovrRank ?? null,
        mvs: row.mvs ?? null,
        ppPow: row.ppPow ?? null,
        ppSpe: row.ppSpe ?? null,
        ppMen: row.ppMen ?? null,
        ppSoc: row.ppSoc ?? null,
      };
    });
  }, [seasonV2PlayerById, sortedSeasonTopPlayerRows]);
  const seasonV2SelectedTeamSummary = useMemo(
    () =>
      selectedStandingRow
        ? {
            teamId: selectedStandingRow.teamId,
            teamName: selectedStandingRow.teamName,
            teamCode: selectedStandingRow.teamCode,
            rank: selectedStandingRow.rank ?? null,
            points: selectedStandingRow.points ?? null,
            pps: selectedStandingRow.ppsTotal ?? null,
            cash: selectedStandingRow.cash ?? null,
            salaryTotal: selectedStandingRow.salaryTotal ?? null,
            guv: selectedStandingRow.guv ?? null,
            sponsorTotal: selectedStandingRow.sponsorTotal ?? null,
            marketValueTotal: selectedStandingRow.marketValueTotal ?? null,
          }
        : null,
    [selectedStandingRow],
  );
  const seasonV2LeaderTeam = seasonV2StandingsRows[0] ?? null;
  const seasonV2MomentumTeam = useMemo(
    () =>
      [...seasonV2StandingsRows]
        .filter((row) => (row.rankDiff ?? 0) > 0)
        .sort(
          (left, right) =>
            (right.rankDiff ?? 0) - (left.rankDiff ?? 0) ||
            (left.rank ?? Number.POSITIVE_INFINITY) - (right.rank ?? Number.POSITIVE_INFINITY),
        )[0] ??
      seasonV2StandingsRows[1] ??
      null,
    [seasonV2StandingsRows],
  );
  const seasonV2PressureTeam = useMemo(
    () =>
      [...seasonV2StandingsRows].sort((left, right) => {
        const leftPressure =
          (left.salaryTotal ?? 0) / Math.max(1, Math.abs(left.cash ?? 0) + Math.abs(left.salaryTotal ?? 0)) +
          ((left.guv ?? 0) < 0 ? Math.abs(left.guv ?? 0) / 1000 : 0);
        const rightPressure =
          (right.salaryTotal ?? 0) / Math.max(1, Math.abs(right.cash ?? 0) + Math.abs(right.salaryTotal ?? 0)) +
          ((right.guv ?? 0) < 0 ? Math.abs(right.guv ?? 0) / 1000 : 0);
        return rightPressure - leftPressure;
      })[0] ?? null,
    [seasonV2StandingsRows],
  );
  const seasonV2ArchiveRows = useMemo(
    () =>
      seasonHistorySnapshots.map((snapshot) => ({
        seasonId: snapshot.seasonId,
        seasonName: snapshot.seasonName,
        archivedAt: snapshot.archivedAt ?? null,
        teamCount: snapshot.finalStandings.length,
        playerCount: snapshot.playerPerformances.length,
      })),
    [seasonHistorySnapshots],
  );
  const seasonV2GmRows = useMemo(
    () =>
      gameState.teams
        .map((team) => {
          const logo = getTeamLogoModel(team);
          const generalManager = getTeamGeneralManager(gameState, team.teamId);
          const boardConfidence = teamObjectiveOverview.boardConfidence[team.teamId] ?? null;
          const snapshotHistory = seasonHistorySnapshots
            .map((snapshot) => {
              const snapshotGm = snapshot.gmAssignments?.find((entry) => entry.teamId === team.teamId) ?? null;
              if (!snapshotGm) return null;
              return {
                seasonId: snapshot.seasonId,
                seasonName: snapshot.seasonName,
                gmId: snapshotGm.gmId,
                gmName: snapshotGm.gmName,
                gmTitle: snapshotGm.gmTitle,
                source: snapshotGm.source,
                boardConfidenceValue: snapshotGm.boardConfidenceValue ?? null,
                boardPressure: snapshotGm.boardPressure ?? null,
                previousGmId: snapshotGm.previousGmId ?? null,
                dismissalReason: snapshotGm.dismissalReason ?? null,
              };
            })
            .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
          const currentHistory = generalManager
            ? [
                {
                  seasonId: gameState.season.id,
                  seasonName: gameState.season.name,
                  gmId: generalManager.profile.gmId,
                  gmName: generalManager.profile.name,
                  gmTitle: generalManager.profile.title,
                  boardConfidenceValue: boardConfidence?.value ?? null,
                  boardPressure: boardConfidence?.pressure ?? null,
                  ...gmWechselDerSaison(generalManager.assignment, gameState.season.id),
                },
              ]
            : [];
          return {
            teamId: team.teamId,
            teamName: team.name,
            teamCode: team.shortCode,
            logoUrl: logo.src,
            logoInitials: logo.initials,
            gmId: generalManager?.profile.gmId ?? null,
            gmName: generalManager?.profile.name ?? null,
            gmTitle: generalManager?.profile.title ?? null,
            gmArchetype: generalManager?.profile.archetype ?? null,
            description: generalManager?.profile.description ?? null,
            marketDoctrine: generalManager?.profile.marketDoctrine ?? null,
            lineupDoctrine: generalManager?.profile.lineupDoctrine ?? null,
            facilityPriorities: generalManager?.profile.facilityPriorities ?? [],
            preferredTraits: generalManager?.profile.preferredTraits ?? [],
            influencePct: generalManager?.assignment.influencePct ?? null,
            source: generalManager?.assignment.source ?? null,
            assignedSeasonId: generalManager?.assignment.assignedSeasonId ?? null,
            boardConfidenceValue: boardConfidence?.value ?? null,
            boardPressure: boardConfidence?.pressure ?? null,
            previousGmId: gmWechselDerSaison(generalManager?.assignment, gameState.season.id).previousGmId,
            dismissalReason: gmWechselDerSaison(generalManager?.assignment, gameState.season.id).dismissalReason,
            history: [...currentHistory, ...snapshotHistory].map((entry) => {
              const profile = getTeamGeneralManagerProfile(entry.gmId);
              return {
                ...entry,
                gmTitle: entry.gmTitle || profile?.title || entry.gmId,
                gmName: entry.gmName || profile?.name || entry.gmId,
              };
            }),
          };
        })
        .sort((left, right) => (right.boardPressure ?? 0) - (left.boardPressure ?? 0) || left.teamName.localeCompare(right.teamName, "de")),
    [gameState, seasonHistorySnapshots, teamObjectiveOverview.boardConfidence],
  );
  // DISZIPLIN-BESTE mit Liga-Filter: je Disziplin der Beste insgesamt UND der Beste jeder Liga (die Ansicht wählt je Liga aus).
  // Archivierte Saison: aus den Bestenlisten des Saison-Abbilds; laufende Saison: aus den PP je Disziplin und den gewerteten Einsätzen.
  const seasonV2DisciplineLeaders = useMemo(() => {
    const ligaVon = ligaVonAusSpielstand(gameState);
    const teamIdVonCode = new Map(gameState.teams.map((team) => [team.shortCode, team.teamId] as const));
    const kandidaten: DisziplinBesterEintrag[] = isViewingArchivedSeason
      ? archivedSeasonDisciplineLeaderboards.flatMap((discipline) =>
          discipline.players.map((player) => ({
            disciplineId: discipline.disciplineId,
            disciplineName: discipline.disciplineName,
            playerId: player.playerId,
            playerName: player.playerName,
            teamId: player.teamCode ? teamIdVonCode.get(player.teamCode) ?? null : null,
            teamCode: player.teamCode ?? null,
            appearances: player.appearances,
            totalContribution: player.totalContribution ?? null,
          })),
        )
      : kandidatenLaufendeSaison(
          gameState,
          seasonOverviewSeasonId,
          new Map(
            [...(resolveDisciplinePointsLedgerView({ playerDirectorySlice, seasonPointsLedger })?.playerSummariesByPlayerId ?? [])].map(
              ([playerId, summary]) => [playerId, summary.pointsByDiscipline ?? {}] as const,
            ),
          ),
        );
    return besteJeDisziplinUndLiga(kandidaten, ligaVon);
  }, [archivedSeasonDisciplineLeaderboards, gameState, isViewingArchivedSeason, playerDirectorySlice, seasonOverviewSeasonId, seasonPointsLedger]);

  const seasonTopPlayerRankClassMaps = useMemo(
    () => ({
      pps: buildMetricRankClassMap(seasonTopPlayerRows.map((row) => ({ id: row.playerId, value: row.pps }))),
      pow: buildMetricRankClassMap(seasonTopPlayerRows.map((row) => ({ id: row.playerId, value: row.ppPow }))),
      spe: buildMetricRankClassMap(seasonTopPlayerRows.map((row) => ({ id: row.playerId, value: row.ppSpe }))),
      men: buildMetricRankClassMap(seasonTopPlayerRows.map((row) => ({ id: row.playerId, value: row.ppMen }))),
      soc: buildMetricRankClassMap(seasonTopPlayerRows.map((row) => ({ id: row.playerId, value: row.ppSoc }))),
      ovr: buildMetricRankClassMap(seasonTopPlayerRows.map((row) => ({ id: row.playerId, value: row.ovr }))),
      mvs: buildMetricRankClassMap(seasonTopPlayerRows.map((row) => ({ id: row.playerId, value: row.mvs }))),
    }),
    [seasonTopPlayerRows],
  );
  const seasonTopPlayerMetricPools = useMemo(
    () => ({
      pps: seasonTopPlayerRows.map((row) => row.pps),
      pow: seasonTopPlayerRows.map((row) => row.ppPow),
      spe: seasonTopPlayerRows.map((row) => row.ppSpe),
      men: seasonTopPlayerRows.map((row) => row.ppMen),
      soc: seasonTopPlayerRows.map((row) => row.ppSoc),
      ovr: seasonTopPlayerRows.map((row) => row.ovr),
      mvs: seasonTopPlayerRows.map((row) => row.mvs),
    }),
    [seasonTopPlayerRows],
  );
  const sortedTransferMarketRows = useMemo(
    () =>
      sortRows(transferMarketRows, tableSorts.transferMarket, {
        name: (row) => row.item.name,
        imageUrl: (row) => row.item.imageUrl ?? "",
        className: (row) => row.item.className,
        subclasses: (row) => row.item.subclasses.join(", "),
        traits: (row) => [...row.item.traitsPositive, ...row.item.traitsNegative].map(traitAnzeige).join(", "),
        race: (row) => row.item.race,
        alignment: (row) => row.item.alignment,
        gender: (row) => row.item.gender,
        marketValue: (row) => row.item.marketValue ?? Number.NEGATIVE_INFINITY,
        salary: (row) => row.item.salary ?? Number.NEGATIVE_INFINITY,
        ovr: (row) => row.item.ovr ?? Number.NEGATIVE_INFINITY,
        mvs: (row) => row.item.mvs ?? Number.NEGATIVE_INFINITY,
        currentAbilityTier: (row) => row.item.currentAbilityTier ?? "",
        potentialTier: (row) => row.item.potentialTier ?? "",
        trainingFormTier: (row) => row.item.trainingFormTier ?? "",
        developmentTrend: (row) => row.item.developmentTrend ?? "",
        developmentRoute: (row) => row.item.developmentRoute ?? "",
        regressionRisk: (row) => row.item.regressionRisk ?? "",
        marketValueSalaryRatio: (row) => row.item.marketValueSalaryRatio ?? Number.NEGATIVE_INFINITY,
        bracket: (row) => row.item.bracket ?? Number.NEGATIVE_INFINITY,
        pow: (row) => row.item.pow ?? Number.NEGATIVE_INFINITY,
        spe: (row) => row.item.spe ?? Number.NEGATIVE_INFINITY,
        men: (row) => row.item.men ?? Number.NEGATIVE_INFINITY,
        soc: (row) => row.item.soc ?? Number.NEGATIVE_INFINITY,
        topDisciplineScores: (row) => row.item.topDisciplineScores.map((entry) => entry.scoreTier ?? "").join(","),
        above20: (row) => row.item.above20 ?? Number.NEGATIVE_INFINITY,
        above40: (row) => row.item.above40 ?? Number.NEGATIVE_INFINITY,
        above60: (row) => row.item.above60 ?? Number.NEGATIVE_INFINITY,
        above80: (row) => row.item.above80 ?? Number.NEGATIVE_INFINITY,
        powerRating: (row) => row.item.powerRating ?? "",
        healthRating: (row) => row.item.healthRating ?? "",
        staminaRating: (row) => row.item.staminaRating ?? "",
        intelligenceRating: (row) => row.item.intelligenceRating ?? "",
        determinationRating: (row) => row.item.determinationRating ?? "",
        awarenessRating: (row) => row.item.awarenessRating ?? "",
        speedRating: (row) => row.item.speedRating ?? "",
        dexterityRating: (row) => row.item.dexterityRating ?? "",
        charismaRating: (row) => row.item.charismaRating ?? "",
        willRating: (row) => row.item.willRating ?? "",
        spiritRating: (row) => row.item.spiritRating ?? "",
        tormentRating: (row) => row.item.tormentRating ?? "",
        subclass1: (row) => row.item.subclasses[0] ?? "",
        subclass2: (row) => row.item.subclasses[1] ?? "",
        subclass3: (row) => row.item.subclasses[2] ?? "",
        traitPos1: (row) => row.item.traitsPositive[0] ?? "",
        traitPos2: (row) => row.item.traitsPositive[1] ?? "",
        traitPos3: (row) => row.item.traitsPositive[2] ?? "",
        traitNeg1: (row) => row.item.traitsNegative[0] ?? "",
        traitNeg2: (row) => row.item.traitsNegative[1] ?? "",
        traitNeg3: (row) => row.item.traitsNegative[2] ?? "",
        fitRace: (row) => row.item.fitRace ?? Number.NEGATIVE_INFINITY,
        fitSubclasses: (row) => row.item.fitSubclasses ?? Number.NEGATIVE_INFINITY,
        fitTraits: (row) => row.item.fitTraits ?? Number.NEGATIVE_INFINITY,
        fitAlignment: (row) => row.item.fitAlignment ?? Number.NEGATIVE_INFINITY,
        fitDisplay: (row) => row.item.fitDisplay,
      }),
    [tableSorts.transferMarket, transferMarketRows],
  );
  useEffect(() => {
    setMarketRenderLimit(TRANSFER_MARKET_INITIAL_RENDER_LIMIT);
  }, [
    activeView,
    marketAlignmentFilter,
    marketBracketFilter,
    marketClassFilter,
    marketGenderFilter,
    marketMaxSalary,
    marketMaxValue,
    marketMinMen,
    marketMinPow,
    marketMinRatio,
    marketMinSoc,
    marketMinSpe,
    marketNegativeTraitFilter,
    marketPositiveTraitFilter,
    marketRaceFilter,
    marketSearch,
    marketSubclassFilter,
    marketTeamId,
    tableSorts.transferMarket.direction,
    tableSorts.transferMarket.key,
  ]);
  const visibleTransferMarketRows = useMemo(
    () => sortedTransferMarketRows.slice(0, marketRenderLimit),
    [marketRenderLimit, sortedTransferMarketRows],
  );
  const marketLoadedCount = marketFeed?.items.length ?? 0;

  const transferWishlistByPlayerId = useMemo(
    () => new Map(transferWishlistEntries.map((entry) => [entry.playerId, entry] as const)),
    [transferWishlistEntries],
  );

  const transferDecisionBoard = useMemo(() => {
    const buyPick =
      sortedTransferMarketRows.find((row) => marketSelectedTeam && (row.item.fit ?? 0) > 0 && row.item.teamContextAvailable) ??
      sortedTransferMarketRows[0] ??
      null;
    const watchPick =
      sortedTransferMarketRows.find((row) => transferWishlistByPlayerId.has(row.item.playerId)) ??
      sortedTransferMarketRows.find((row) => (row.item.mvsBasis ?? row.item.mvs ?? 0) >= 4 || (row.item.ovr ?? 0) >= 65) ??
      sortedTransferMarketRows[1] ??
      null;
    const sellPick =
      selectedRosterTableRows
        .map((row) => {
          const salary = getRosterEntryDisplaySalary(row.entry, row.player) ?? 0;
          const pps = row.playerPps ?? 0;
          return {
            row,
            salary,
            score: salary / Math.max(pps, 1),
          };
        })
        .sort((left, right) => right.score - left.score)[0] ?? null;

    const buyReasons = buyPick
      ? [
          formatFitDisplay(buyPick.item),
          buyPick.item.affordabilityStatus ? `Budget ${buyPick.item.affordabilityStatus}` : null,
          buyPick.item.bracket ? `Rolle ${buyPick.item.bracket}` : null,
        ].filter((entry): entry is string => Boolean(entry)).slice(0, 3)
      : ["Filter lockern"];
    const buyWarnings = buyPick
      ? [
          buyPick.item.teamContextAvailable ? null : "Team wählen",
          buyPick.item.affordabilityStatus && buyPick.item.affordabilityStatus !== "affordable" ? "Budget prüfen" : null,
          buyPick.item.rosterPressureStatus === "at_or_above_opt" ? "Kader voll" : null,
        ].filter((entry): entry is string => Boolean(entry)).slice(0, 3)
      : [];
    const watchReasons = watchPick
      ? [
          watchPick.item.ovr != null ? `OVR ${formatWholeNumber(watchPick.item.ovr)}` : null,
          watchPick.item.marketValue != null ? formatTransfermarktCurrency(watchPick.item.marketValue) : null,
        ].filter((entry): entry is string => Boolean(entry)).slice(0, 3)
      : ["Kandidaten merken"];
    const sellReasons = sellPick
      ? [
          `Gehalt ${formatMoney(sellPick.salary)}`,
          sellPick.row.playerPps != null ? `PPs ${formatPpsValue(sellPick.row.playerPps)}` : null,
          sellPick.score > 1 ? "teuer pro PPs" : "Verkaufskandidat",
        ].filter((entry): entry is string => Boolean(entry)).slice(0, 3)
      : ["Kader halten"];

    return {
      buyPick,
      buyReasons,
      buyWarnings,
      watchPick,
      watchReasons,
      sellPick,
      sellReasons,
    };
  }, [marketSelectedTeam, selectedRosterTableRows, sortedTransferMarketRows, transferWishlistByPlayerId]);

  const activeMarketFilterChips = useMemo(() => {
    const chips: string[] = [];
    if (marketSearch.trim()) chips.push(`Suche: ${marketSearch.trim()}`);
    if (marketClassFilter !== "ALL") chips.push(`Klasse: ${marketClassFilter}`);
    if (marketRaceFilter !== "ALL") chips.push(`Volk: ${marketRaceFilter}`);
    if (marketSubclassFilter !== "ALL") chips.push(`Subklasse: ${marketSubclassFilter}`);
    if (marketAlignmentFilter !== "ALL") chips.push(`Alignment: ${marketAlignmentFilter}`);
    if (marketGenderFilter !== "ALL") chips.push(`Gender: ${marketGenderFilter}`);
    if (marketPositiveTraitFilter !== "ALL") chips.push(`Trait+: ${marketPositiveTraitFilter}`);
    if (marketNegativeTraitFilter !== "ALL") chips.push(`Trait-: ${marketNegativeTraitFilter}`);
    if (marketBracketFilter !== "ALL") chips.push(`Rolle: ${marketBracketFilter}`);
    if (marketMaxValue !== marketCashMaxValue) chips.push(`MW bis ${formatLocalePoints(marketMaxValue, marketMaxValue % 1 === 0 ? 0 : 1)}`);
    if (marketMaxSalary < 40) chips.push(`Gehalt bis ${marketMaxSalary}`);
    if (marketMinRatio > 0) chips.push(`Ratio ab ${marketMinRatio}`);
    if (marketMinPow > 1) chips.push(`POW ab ${marketMinPow}`);
    if (marketMinSpe > 1) chips.push(`SPE ab ${marketMinSpe}`);
    if (marketMinMen > 1) chips.push(`MEN ab ${marketMinMen}`);
    if (marketMinSoc > 1) chips.push(`SOC ab ${marketMinSoc}`);
    return chips.slice(0, 10);
  }, [
    marketAlignmentFilter,
    marketBracketFilter,
    marketCashMaxValue,
    marketClassFilter,
    marketGenderFilter,
    marketMaxSalary,
    marketMaxValue,
    marketMinMen,
    marketMinPow,
    marketMinRatio,
    marketMinSoc,
    marketMinSpe,
    marketNegativeTraitFilter,
    marketPositiveTraitFilter,
    marketRaceFilter,
    marketSearch,
    marketSubclassFilter,
  ]);

  const sortedTransferHistoryRows = useMemo(
    () =>
      sortRows(transferHistoryRows, tableSorts.transferHistory, {
        name: (row) => row.playerName,
        season: (row) => row.seasonLabel,
        from: (row) => row.fromTeamName ?? row.fromTeamId ?? "FA",
        to: (row) => row.toTeamName ?? row.toTeamId ?? "FA",
        type: (row) => row.type,
        fee: (row) => row.fee,
        guv: (row) => row.guv ?? Number.NEGATIVE_INFINITY,
        marketValue: (row) => row.marketValue,
        pow: (row) => row.pow ?? Number.NEGATIVE_INFINITY,
        spe: (row) => row.spe ?? Number.NEGATIVE_INFINITY,
        men: (row) => row.men ?? Number.NEGATIVE_INFINITY,
        soc: (row) => row.soc ?? Number.NEGATIVE_INFINITY,
        salary: (row) => row.salary,
        className: (row) => row.className ?? "",
        source: (row) => row.sourceLabel,
        remainingContractLength: (row) => row.remainingContractLength ?? Number.NEGATIVE_INFINITY,
        happenedAt: (row) => Date.parse(row.happenedAt),
      }),
    [tableSorts.transferHistory, transferHistoryRows],
  );
  const historyAllSeasonsSelected = historySeasonFilter === HISTORY_ALL_SEASONS_FILTER;
  const historyPageCount = useMemo(
    () =>
      historyAllSeasonsSelected
        ? Math.max(1, Math.ceil(sortedTransferHistoryRows.length / TRANSFER_HISTORY_ALL_SEASONS_PAGE_SIZE))
        : 1,
    [historyAllSeasonsSelected, sortedTransferHistoryRows.length],
  );
  const visibleTransferHistoryRows = useMemo(
    () =>
      historyAllSeasonsSelected
        ? sortedTransferHistoryRows.slice(
            (historyPage - 1) * TRANSFER_HISTORY_ALL_SEASONS_PAGE_SIZE,
            historyPage * TRANSFER_HISTORY_ALL_SEASONS_PAGE_SIZE,
          )
        : sortedTransferHistoryRows,
    [historyAllSeasonsSelected, historyPage, sortedTransferHistoryRows],
  );
  const historyVisibleRangeLabel = useMemo(() => {
    if (sortedTransferHistoryRows.length === 0) {
      return "0–0";
    }
    if (!historyAllSeasonsSelected) {
      return `1–${visibleTransferHistoryRows.length}`;
    }
    const start = (historyPage - 1) * TRANSFER_HISTORY_ALL_SEASONS_PAGE_SIZE + 1;
    const end = start + visibleTransferHistoryRows.length - 1;
    return `${start}–${end}`;
  }, [historyAllSeasonsSelected, historyPage, sortedTransferHistoryRows.length, visibleTransferHistoryRows.length]);
  useEffect(() => {
    const maxLoadedPage = Math.max(1, historyPageCount);
    if (historyPage > maxLoadedPage) {
      setHistoryPage(maxLoadedPage);
    }
  }, [historyPage, historyPageCount]);

  const {
    shouldShowArenaBackToLineup,
    seasonEndRosterActionsActive,
    selectedTeamRosterActionsAvailable,
    selectedTeamRosterActionHint,
    screenPrimaryAction,
    readOnlyBannerMessage,
  } = useFoundationCrossTabScreenPrimaryAction({
    activeView,
    activeManagerMatchdayReady,
    activeManagerArenaBlockerReason,
    gameState,
    readMeta,
    localSeasonTransitionGate,
    marketTeamId,
    marketBuyBusy,
    marketPreviewPlayer,
    marketSelectedTeam,
    selectedTeam,
    selectedTeamCanManage,
    selectedTeamHasUnsavedChanges,
    isSelectedTeamManagementLocked,
    inboxPrimaryTeamItem,
    canManageTeamId,
    setFoundationView,
    setActiveView,
    navigateHomeTab,
    navigateToInboxItem,
    openMarketOfferPanel,
  });

  const showCompactHeader = activeView !== "home";
  const foundationActivities = useFoundationCrossTabFoundationActivities({
    isSaveBusy,
    aiPreseasonBusy,
    aiPreseasonDisplayRun,
    aiLineupEnsureBusy,
    aiLineupEnsureTeamsCount: aiLineupEnsureTeams.length,
    aiLineupMissingTeamIdsCount: aiLineupMissingTeamIds.length,
    aiLineupEnsureFeed,
    adminSimulationBusy,
    adminSimulationRun,
    seasonTransitionBusy,
    preSeasonWorkflowBusy,
    seasonStartResetBusy,
    rosterFillBusy,
    aiTeamsRefillBusy: bulkAiPicksRefillBusy,
    adminBalancingBusy,
    cockpitBusyKey,
    aiTeamsCount: aiTeams.length,
    marketBuyBusy,
    marketSellBusy,
    contractRenewalBusy,
    sponsorChoiceBusy,
    facilityUpgradeBusy,
    facilityMaintenanceBusy,
    assignTeamCaptainBusy,
    marketAiPreviewBusy,
    liveSyncStatus,
    showIdleReady: gameState.season.id !== "loading",
    fetchSlowWarning,
    // Der laufende Liga-Draft — dieselbe Quelle, aus der auch das Banner
    // „Liga wird erstellt …" in FoundationShellRouterBody liest. Mit Draft-Zustand dieser Saison traegt der Draft den Aufbau
    // selbst (Seite/Hinweis) — dann kein „Aktion laeuft“ am Taktgeber (takt-auswahl.ts).
    leagueSetupStatus: ligaAufbauAktivitaetStatus(
      leagueSetupStatus,
      gameState.seasonState.ligaDraft?.saisonId === gameState.season.id,
    ),
    /**
     * Saison läuft bereits: exakt das Gegenstück zum Preseason-Kauffenster
     * (`isEarlySeasonTransferSetup` in transfer-window-policy.ts — offen nur bei
     * currentMatchday ≤ 1 UND ohne gebuchtes Ergebnis). Ab dann ist ein liegen
     * gebliebener „Preseason-Markt blockiert"-Lauf nicht mehr handelbar und sein
     * Banner wird von der Aktivitätsleiste unterdrückt — der Markt selbst meldet
     * längst „Transferfenster geschlossen · Saison läuft".
     */
    preseasonWindowOver:
      (gameState.gamePhase ?? "season_active") === "season_active" &&
      ((gameState.season.currentMatchday ?? 1) > 1 ||
        (gameState.seasonState.matchdayResults ?? []).some(
          (result) => result.seasonId === gameState.season.id,
        )),
  });

  const isAdminView = activeView === "admin";
  const isGeneratorView = activeView === "generator";
  const isDebugView = activeView === "debug";
  const isTrainingCompactOrLegacyView = activeView === "training" || activeView === "trainingCompact";
  const seasonV2HydrationPhase: "shell" | "full" = "full";
  const seasonRatingsPlayerIds: string[] = [];
  void isAdminView;
  void isGeneratorView;
  void isDebugView;
  void isTrainingCompactOrLegacyView;
  void isMarketOfferPanelOpen;
  void seasonV2HydrationPhase;
  void seasonRatingsPlayerIds;

  const foundationNachDemSpieltagProps: NachDemSpieltagProps = {
    matchdaySummary,
    activeMatchdaySummaryId,
    matchdaySummaryOptions,
    activeTeamMatchdaySummaryRow,
    activeManagerTeamId,
    selectedTeam,
    setSelectedMatchdaySummaryId,
    setActiveView,
    gameState,
    // Transfer-Bilanz (07.12.): die Karte auf „Nach dem Spieltag" oeffnet den Office-Reiter.
    onOeffneTransferBilanz: () => {
      setHomeV2Tab("office");
      fordereOfficeReiterAn("transfer");
      setFoundationView("homeV2", setActiveView, { push: true });
    },
    // DIE BESTEN (26.12.): Weiter auf Home, Profile, und derselbe Stern wie ueberall (`setzeFavorit`), je Manager.
    onZurStartseite: () => landeAufHome(),
    onSpieler: (playerId) => void openPlayerDrawerById(playerId),
    onTeam: (teamId) => openTeamDrawerById(teamId),
    istBeobachtet: (playerId) => istFavorit(gameState, { teamId: activeManagerTeamId, ownerId: effectiveActiveOwnerId }, playerId),
    onBeobachten:
      !readMeta.readOnly && activeManagerTeamId && canManageTeamId(activeManagerTeamId)
        ? (playerId) => {
            const sicht = { teamId: activeManagerTeamId, ownerId: effectiveActiveOwnerId };
            setGameState((current) => setzeFavorit({ ...sicht, gameState: current, playerId, an: !istFavorit(current, sicht, playerId), saveId: activeSaveId }));
          }
        : undefined,
  };

  const foundationSeasonPreviewHostProps: FoundationSeasonPreviewShellHostProps = {
    activeSaveId,
    gameState,
    standingsPreviewFeed,
    tableColumnPreferences,
    tableSorts,
    isTableColumnVisible,
    setTableColumnVisible,
    getTableColumnWidth,
    getTableHeaderDragProps,
    startTableColumnResize,
    resetTableColumnWidth,
    toggleTableSort,
    getTablePinnedLeftIds,
    getTablePinnedRightIds,
    ColumnVisibilityManager,
    SortableHeader,
    openTeamProfileById,
  };

  const historySourceBadgeLabel = useMemo(
    () => getViewSourceBadgeLabel("historyV2", activeContextMeta),
    [activeContextMeta],
  );

  /**
   * HISTORIE (Mockup 18.11.): ein Schienenpunkt, drei Reiter. Archiv, Transfers und Ewige Tabelle bleiben eigene
   * Ansichten (`seasonArchive`, `historyV2`, `allTimeTable`); dieser Wechsler setzt zwischen ihnen um und waehlt
   * dabei optional das Transferfenster.
   */
  const historieWechsel = (reiter: "archiv" | "transfers" | "ewig" | "rekorde", seasonId?: string, teamId?: string) => {
    if (reiter === "transfers") {
      if (seasonId) setHistorySeasonFilter(seasonId);
      // „Alle Transfers" eines Teams: alle Fenster, nur dieses Team.
      if (teamId) {
        setHistoryTeamFilter(teamId);
        setHistorySeasonFilter(HISTORY_ALL_SEASONS_FILTER);
      }
      setFoundationView("historyV2", setActiveView, { push: true });
      return;
    }
    setFoundationView(reiter === "ewig" ? "allTimeTable" : reiter === "rekorde" ? "recordsLegends" : "seasonArchive", setActiveView, { push: true });
  };
  const historieOpenSaisonstand = () => setFoundationView("seasonV2", setActiveView, { push: true });

  const foundationHistoryV2HostProps: FoundationHistoryV2ShellHostProps = {
    onWechsel: historieWechsel,
    onOpenSaisonstand: historieOpenSaisonstand,
    sourceBadgeLabel: historySourceBadgeLabel,
    activeSaveId,
    saveName: activeSaveName,
    gameState,
    ownTeamId: selectedTeamId ?? null,
    historyFeed,
    playerRatingsById,
    transferHistorySort: tableSorts.transferHistory,
    seasonFilter: historySeasonFilter,
    onSeasonFilterChange: setHistorySeasonFilter,
    teamFilter: historyTeamFilter,
    onTeamFilterChange: setHistoryTeamFilter,
    typeFilter: historyTypeFilter,
    onTypeFilterChange: setHistoryTypeFilter,
    classFilter: historyClassFilter,
    onClassFilterChange: setHistoryClassFilter,
    sourceFilter: historySourceFilter,
    onSourceFilterChange: setHistorySourceFilter,
    search: historySearch,
    onSearchChange: setHistorySearch,
    teamOptions: gameState.teams.map((team) => ({
      teamId: team.teamId,
      name: team.name,
      shortCode: team.shortCode,
    })),
    onOpenPlayer: openPlayerProfileById,
    onOpenTeam: openTeamProfileById,
    hasMore: (historyFeed?.total ?? 0) > (historyFeed?.items.length ?? 0),
    loadingMore: historyLoadingMore,
    onLoadMore: loadMoreHistoryFeed,
  };

  const transferSeasonOptions = useMemo(() => {
    const labelBySeasonId = new Map<string, string>();
    labelBySeasonId.set(
      gameState.season.id,
      getCanonicalSeasonLabel({
        seasonId: gameState.season.id,
        seasonName: gameState.season.name,
      }),
    );

    for (const entry of gameState.transferHistory) {
      labelBySeasonId.set(
        entry.seasonId,
        getCanonicalSeasonLabel({
          seasonId: entry.seasonId,
          seasonName: entry.seasonLabel ?? null,
        }),
      );
    }

    for (const snapshot of gameState.seasonState.seasonSnapshots ?? []) {
      labelBySeasonId.set(
        snapshot.seasonId,
        getCanonicalSeasonLabel({
          seasonId: snapshot.seasonId,
          seasonName: snapshot.seasonName,
        }),
      );
    }

    return Array.from(labelBySeasonId.entries())
      .sort(([leftId], [rightId]) => rightId.localeCompare(leftId, "de", { numeric: true }))
      .map(([seasonId, label]) => ({ seasonId, label }));
  }, [
    gameState.season.id,
    gameState.season.name,
    gameState.seasonState.seasonSnapshots,
    gameState.transferHistory,
  ]);


  // --- Vertragsauflösung auf Spielerwunsch ---------------------------------
  // Unzufriedene Spieler bieten am Season-End an, ihren Vertrag aufzulösen. Die Angebote
  // rechnet der SERVER (Preis + wer überhaupt fragen darf), damit die Ansicht keinen
  // veralteten Preis buchen kann.
  const [contractDissolutionOffers, setContractDissolutionOffers] = useState<ContractDissolutionOffer[]>([]);
  const [contractDissolutionBusyPlayerId, setContractDissolutionBusyPlayerId] = useState<string | null>(null);

  const reloadContractDissolutionOffers = useCallback(async () => {
    // Nur im Season-End-Fenster und nur fürs eigene Team — sonst gibt es nichts zu entscheiden.
    if (!selectedTeamRosterActionsAvailable || !selectedTeam?.teamId || !activeSaveId) {
      setContractDissolutionOffers([]);
      return;
    }
    try {
      const query = new URLSearchParams({
        saveId: activeSaveId,
        seasonId: gameState.season.id,
        teamId: selectedTeam.teamId,
      });
      const response = await fetch(`/api/contracts/dissolution?${query.toString()}`);
      const payload = (await response.json()) as { offers?: ContractDissolutionOffer[] };
      setContractDissolutionOffers(payload.offers ?? []);
    } catch {
      // Keine Angebote statt einer halben Liste — lieber nichts anbieten als etwas Falsches.
      setContractDissolutionOffers([]);
    }
  }, [activeSaveId, gameState.season.id, selectedTeam?.teamId, selectedTeamRosterActionsAvailable]);

  useEffect(() => {
    void reloadContractDissolutionOffers();
  }, [reloadContractDissolutionOffers]);

  async function decideContractDissolution(playerId: string, decision: "accepted" | "declined") {
    if (!selectedTeam?.teamId || !activeSaveId || contractDissolutionBusyPlayerId) {
      return;
    }
    setContractDissolutionBusyPlayerId(playerId);
    try {
      const response = await fetch("/api/contracts/dissolution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Der Raum-Kontext MUSS mit: ohne ihn haelt `authorizeServerRoomWrite` den Aufruf fuer
        // Solo und laesst ihn durch — die Besitzpruefung auf der Route waere dann nur Zierde.
        // Genau so war es hier bis zur Coop-Absicherung: die Route schrieb ungeprueft.
        body: JSON.stringify(
          withRoomContextBody(
            {
              saveId: activeSaveId,
              seasonId: gameState.season.id,
              teamId: selectedTeam.teamId,
              playerId,
              decision,
              source: readMeta.source,
            },
            roomContext,
          ),
        ),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
        offers?: ContractDissolutionOffer[];
        applied?: {
          playerName: string;
          decision: string;
          salePrice: number;
          waivedBuyout: number;
          payableBuyout?: number;
          ohneMarktwert?: boolean;
        } | null;
      };

      setContractDissolutionOffers(payload.offers ?? []);

      if (!response.ok || !payload.success || !payload.applied) {
        setFoundationActionFeedback({
          tone: "warning",
          title: "Vertragsauflösung nicht möglich",
          detail: aufloesungFehlerText(payload.error) ?? formatRoomWriteErrorCode(payload.error) ?? "Die Entscheidung konnte nicht gespeichert werden.",
        });
        return;
      }

      const applied = payload.applied;
      setFoundationActionFeedback({
        tone: "success",
        title: applied.decision === "accepted" ? "Vertrag aufgelöst" : "Auflösung abgelehnt",
        detail:
          applied.decision === "accepted"
            ? `${applied.playerName} geht. ${applied.ohneMarktwert ? "Kein Erlös" : `Erlös ${formatTransfermarktCurrency(applied.salePrice)}`}${
                (applied.payableBuyout ?? 0) > 0
                  ? ` · Buyout: ${formatTransfermarktCurrency(applied.waivedBuyout)} erlassen, ${formatTransfermarktCurrency(applied.payableBuyout ?? 0)} gezahlt`
                  : applied.waivedBuyout > 0
                    ? ` · Buyout von ${formatTransfermarktCurrency(applied.waivedBuyout)} entfällt`
                  : ""
              }.`
            : (() => {
                const pr = pronomen(gameState.players.find((p) => p.id === playerId));
                return `${applied.playerName} erfüllt ${pr.sein("en")} Vertrag weiter — das kostet ${pr.ihn} Moral. Nächste Saison darf ${pr.er} erneut fragen.`;
              })(),
      });

      await loadSave(activeSaveId);
    } catch {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Vertragsauflösung nicht möglich",
        detail: "Die Entscheidung konnte nicht gespeichert werden.",
      });
    } finally {
      setContractDissolutionBusyPlayerId(null);
    }
  }

  // SPIELER-SEITE (29.11.): Betrachter-Team (`activeManagerTeamId`, nie „das erste menschliche Team“), Besitzer der Merkliste und der
  // Schreibweg der Merkliste (lokal, der Autosave nimmt ihn mit - wie in der Team-Ansicht).
  const foundationSpielerModernProps = {
    viewerTeamId: activeManagerTeamId ?? null,
    activeOwnerId,
    setGameState,
  };

  // SAISONENDE-FEIER (29.11.): Betrachter-Team (`activeManagerTeamId`, nie „das erste menschliche Team“), Spruenge zwischen Feier und Album
  // (Historie, Reiter Erinnerungsfotos) und die gesehen-Marke je Manager. Die Feier oeffnet sich einmal von selbst (`useFeierAutoOeffnen`).
  const [albumFotoWunsch, setAlbumFotoWunsch] = useState<string | null>(null);
  useFeierAutoOeffnen({
    gameState,
    activeView,
    activeManagerTeamId,
    readOnly: Boolean(readMeta.readOnly) || readMeta.source === "prisma",
    oeffne: () => setFoundationView("saisonFeier", setActiveView, { push: true }),
  });
  const saisonendeFeierProps = {
    gameState,
    viewerTeamId: activeManagerTeamId ?? null,
    fotoWunsch: albumFotoWunsch,
    onOpenAlbum: (fotoId?: string) => {
      setAlbumFotoWunsch(fotoId ?? null);
      setFoundationView("erinnerungsfotos", setActiveView, { push: true });
    },
    onOpenFeier: () => setFoundationView("saisonFeier", setActiveView, { push: true }),
    onOpenTeam: openTeamProfileById,
    onFeierGesehen: markiereFeierGesehen,
  };

  /** Trainingswunsch ablehnen (O21): dieselbe Wirkung wie „Bei X bleiben“ im Postfach, die Meldung wird erledigt, der Wunsch bleibt bestehen. */
  function forderungTrainingswunschAblehnen(playerId: string) {
    if (readMeta.readOnly) {
      showReadOnlyNotice();
      return;
    }
    const meldung = (gameInboxItems as GameInboxItem[]).find(
      (item) => item.source === "player_training_wish" && item.playerId === playerId && item.teamId === selectedTeamId && item.status !== "done",
    );
    if (!meldung) {
      setFoundationActionFeedback({
        tone: "warning",
        title: "Keine offene Meldung",
        detail: "Zu diesem Trainingswunsch liegt im Postfach keine offene Meldung vor.",
      });
      return;
    }
    updateInboxItemStatus(meldung, "done");
  }

  const foundationTeamsViewHostProps: Omit<FoundationTeamsViewHostProps, "selectedTeam"> = {
    // Schluessel der Merkliste (Lesezeichen auf Teams und Spielern). Ohne dieses Feld faellt
    // die Ansicht auf den Standardbesitzer zurueck — im Koop schriebe Franky dann in Chris'
    // Liste. Siehe lib/merkliste/merkliste-service.ts.
    activeOwnerId,
    freigabeAktion,
    // Team-Seite (28.11.): Betrachter-Team fuer den Scouting-Nebel (`activeManagerTeamId`, nie „das erste menschliche Team“),
    // Reiterwechsel im Kopf der Seite und der Sprung in die Ranks (alle 32 Teams).
    viewerTeamId: activeManagerTeamId ?? null,
    setSelectedTeamDetailTab,
    onOpenRanks: () => setFoundationView("ranks", setActiveView),
    // Alle Teams (29.11.): ein Team aus der Liga-Uebersicht oeffnen = es als gewaehltes Team setzen und den Reiter Kader zeigen.
    onSelectTeam: (teamId: string) => {
      setActiveManagerTeam(teamId, "manual_select");
      setSelectedTeamDetailTab("roster");
    },
    onOpenBereich: (bereich: "finanzen" | "sponsor" | "marketing") => {
      if (bereich === "sponsor") openPrizeFinanceView();
      else setFoundationView(bereich === "finanzen" ? "finances" : "marketing", setActiveView, { push: true });
    },
    onOpenMarkt: () => setFoundationView("marketV2", setActiveView),
    onOpenWeltkarte: (ortId: string) => {
      merkeKartenZiel(ortId);
      setFoundationView("weltkarte", setActiveView, { push: true });
    },
    // Forderungen sichtbar (O21): die Knoepfe der Team-Seite rufen die vorhandenen Wege auf (Trainingsmodus setzen, Wunsch im Postfach erledigen).
    onTrainingModus: (playerId: string, modus: "leicht" | "mittel" | "hart") => setPlayerTrainingMode(playerId, modus),
    onForderungAblehnen: (playerId: string) => forderungTrainingswunschAblehnen(playerId),
    // VK je Spieler aus dem SERVER-Slice — der Slice wird oben ohnehin fuer die Teams-Ansicht
    // geladen (`enabled: … || shouldBuildTeamsView`). Die Kaderkarte hatte bis hierhin nur die
    // lokale Rueckfallebene, und die faellt im kompakten Client-Payload auf VK == MW zusammen.
    sliceSellValueByPlayerId: playerDirectorySlice.sellValueByPlayerId ?? null,
    activeView,
    selectedTeamId,
    gameState,
    contractDissolutionOffers,
    contractDissolutionBusyPlayerId,
    onDecideContractDissolution: decideContractDissolution,
    tableSorts,
    seasonStandRows,
    shouldBuildDisciplineRanks,
    disciplineRankRows,
    teamsViewSort: tableSorts.teamsView,
    teamRosterFocusMode,
    rosterPlayers,
    tableColumnPreferences,
    isTableColumnVisible,
    getTablePinnedLeftIds,
    getTablePinnedRightIds,
    buildTeamDetailDrawerData,
    formatMoney,
    getRosterEntrySalarySortValue,
    selectedRosterTableRows,
    shouldBuildTeamContracts,
    showExtendedTeamPanels,
    selectedTeamDetailTab,
    getRosterEntryDisplayMarketValue,
    getRosterEntryDisplaySalary,
    getRosterEntryCurrentSeasonSalary,
    getRosterEntrySalaryDelta,
    playerRatingsById,
    getRankHeatClass,
    SortableHeader,
    getTableColumnWidth,
    getTableHeaderDragProps,
    toggleTableSort,
    startTableColumnResize,
    resetTableColumnWidth,
    joinClassNames,
    getOwnerTeamHighlightClass,
    resolvedTeamControlSettings,
    scheduleActiveManagerTeam,
    openTeamProfileById,
    onOpenSeason: () => setFoundationView("seasonV2", setActiveView),
    formatLocalePoints,
    getSeasonCashHeatClass,
    formatWholeNumber,
    formatNullableMoney,
    formatSignedDisplayMoney,
    getTeamHistoryRankToneClass,
    selectedTeamObjectives,
    teamObjectiveOverview,
    selectedTeamSponsorContract,
    selectedTeamSponsorOffers,
    selectedTeamCommercialRating,
    sponsorChoiceMessage,
    sponsorChoiceBusy,
    chooseTeamSponsor,
    renderMetricBar,
    leaguePlayerHeatPools,
    setTeamRosterFocusMode,
    selectedStandingRow,
    selectedRoster,
    showTeamContractPreviewRows,
    setShowTeamContractPreviewRows,
    contractRenewalBusy,
    openContractRenewalNegotiation,
    openMarketSellModal,
    openMarketSellPeek,
    closeMarketSellPeek,
    openMarketSellFromPeek,
    marketSellPeekSubject,
    marketSellPeekPreview,
    marketSellPeekBusy,
    marketSellPeekError,
    openPlayerDrawerById,
    getPlayerPortraitModel,
    getClassColorClassName,
    renderEconomyDelta,
    getPlayerDisplayMarketValueDelta,
    formatPpsValue,
    formatDisplayMoney,
    formatContractShapeLabel,
    formatMoraleContractIntentLabel,
    getPlayerDisplaySalary,
    selectedIdentity,
    aiTeams,
    isPending,
    isReadOnlyMode: readMeta.readOnly,
    showReadOnlyNotice,
    setGameState,
    runAiTurn,
    setShowExtendedTeamPanels,
    formatTransfermarktCurrency,
    roundViewNumber,
    getLineupDraftSideCounts,
    isSelectedTeamManagementLocked,
    selectedTeamControl,
    formatTeamControlModeLabel,
    openTeamDrawerById,
    playerSeasonPerformanceMap,
    formatObjectiveStatusLabel,
    formatCockpitReason,
    getPoolHeatClass,
    getResponsiveTableImageSize,
    getTeamLogoModel,
    setContractRenewalNegotiation,
    setShowSelectedRosterPpsBreakdown,
    setShowTeamDisciplines,
    toggleTransferSellMarker,
    transferSellMarkerKeySet,
    selectedBoardConfidence,
    showTeamDisciplines,
    contractRenewalNegotiation,
    showSelectedRosterPpsBreakdown,
    selectedTeamCanManage,
    selectedTeamRosterActionsAvailable,
    selectedTeamRosterActionHint,
    contractRenewalMessage,
    contractRenewalError,
    marketSellBusy,
    // Saison-Kapitän wählen direkt aus dem Kader-Tab (wie AI-Teams). Kandidaten
    // + Führungs-Breakdown baut die Kaderansicht selbst aus `gameState`; hier
    // reicht der aktuelle Kapitän, der Assign-Handler und der Busy-State.
    selectedTeamCaptainPlayerId,
    assignTeamCaptainForSelectedTeam,
    assignTeamCaptainBusy,
    // D1 Feld-Form-Strip auf dem Team-Profil (Neuer Look).
    fieldRaceRecentForm: selectedTeamFieldRaceForm,
    fieldRacePlayedMatchdayCount,
  };

  const foundationCockpitHostProps: FoundationCockpitHostProps = {
    activeSaveId,
    activeSaveName,
    activeSaveSummary,
    activeView,
    adjustTableColumnWidth,
    aiLineupApplyTeams,
    aiTeams,
    canonicalSeasonLabel,
    cashApplyFeed,
    // Root-State-Quelle (`use-foundation-page-state.ts`) statt des entfernten
    // geteilten Shell-Kontexts — siehe Kommentar bei `cockpitAiBatchApplyFeed`
    // in `FoundationCockpitPanelProps`.
    cockpitAiBatchApplyFeed,
    cockpitAiIncludeWarningTeams,
    cockpitAiOverwriteExisting,
    cockpitBusyKey,
    setCockpitAiBatchApplyFeed,
    setCockpitAiIncludeWarningTeams,
    setCockpitAiOverwriteExisting,
    setCockpitBusyKey,
    currentMatchdayDisciplineSchedule,
    currentMatchdayDisplayLabel,
    currentSeasonCashPrizeApplyLogs,
    enableAiLineupApplyForAiTeams,
    formatFeatureAuditStatus,
    formatLocalePoints,
    formatMoney,
    formatNullableMoney,
    formatSignedNumber,
    gameState,
    getBusyActionReason: getFoundationBusyActionReason,
    getCockpitBusyReason: getFoundationCockpitBusyReason,
    getPlayerPortraitModel,
    getReadOnlyActionReason: getFoundationReadOnlyActionReason,
    getTableColumnWidth,
    getTableHeaderDragProps,
    historyFeed,
    inferSaveTypeLabel,
    isSaveBusy,
    isTableColumnVisible,
    localSeasonTransitionGate,
    manualTeams,
    marketBuyPreview,
    marketFeed,
    marketSelectedTeam,
    matchdayAdvanceFeed,
    matchdayAutoRunFeed,
    matchdayAutoRunIncludeWarningLineups,
    matchdayAutoRunOverwriteExistingLineups,
    matchdayAutoRunStopOnTie,
    matchdayMvpForceReplaceExisting,
    matchdayMvpScoringFeed,
    moveTableColumn,
    openPlayerDrawerById,
    openTeamProfileById,
    passiveTeams,
    preSeasonWorkflowBusy,
    preSeasonWorkflowError,
    preSeasonWorkflowFeed,
    prizeApplyState,
    prizeAuditCompact,
    prizePreviewFeed,
    readMeta,
    readSourceLabel,
    reloadPrizePreviewFeed,
    reloadResolvePreview,
    reloadStandingsPreviewFeed,
    resetTableColumnWidth,
    resetTableLayout,
    resolvePreviewFeed,
    resultApplyFeed,
    rosterFillBusy,
    rosterFillFeed,
    runSaveAction,
    seasonCompletionFeed,
    seasonEndChampionRow,
    seasonHistorySnapshots,
    seasonSnapshotFeed,
    seasonStandRows,
    seasonTransitionBusy,
    seasonTransitionError,
    seasonTransitionFeed,
    selectedPrizePreviewRow,
    selectedStandingRow,
    setActiveView,
    setFreshSeasonStartMessage,
    setMatchdayAutoRunIncludeWarningLineups,
    setMatchdayAutoRunOverwriteExistingLineups,
    setMatchdayAutoRunStopOnTie,
    setMatchdayMvpForceReplaceExisting,
    setTableColumnVisible,
    setWholeSeasonIncludeWarningLineups,
    setWholeSeasonOverwriteExistingLineups,
    setWholeSeasonStopOnTie,
    standingsApplyFeed,
    standingsPreviewFeed,
    startTableColumnResize,
    syncFoundationViewInUrl,
    tableSorts,
    toggleTableSort,
    wholeSeasonDryRunFeed,
    wholeSeasonIncludeWarningLineups,
    wholeSeasonOverwriteExistingLineups,
    wholeSeasonStopOnTie,
    ColumnVisibilityManager,
    PlayerPortrait,
    SEASON_TRANSITION_STATIC_STEPS,
    SortableHeader,
    freshSeasonStartMessage,
    marketTeamId,
    prizePreviewHardBlocked,
    tableColumnPreferences,
    getTablePinnedLeftIds,
    getTablePinnedRightIds,
    wholeSeasonMaxMatchdays,
    aiBatchDeps: {
      buildCockpitScopeParams,
      roomContext,
      marketAiApplyIncludeWarnings,
      reloadAfterMarketRosterApply,
      reloadResolvePreview,
      setMarketAiApplyBusy,
      setMarketAiApplyFeed,
      setRosterFillBusy,
      setRosterFillFeed,
      showReadOnlyNotice,
    },
    matchdayDeps: {
      showReadOnlyNotice,
      withRoomBody,
      activeSaveId,
      matchdayMvpForceReplaceExisting,
      matchdayAutoRunIncludeWarningLineups,
      matchdayAutoRunOverwriteExistingLineups,
      matchdayAutoRunStopOnTie,
      setResultApplyFeed,
      setStandingsApplyFeed,
      setCashApplyFeed,
      setMatchdayAdvanceFeed,
      setMatchdayAutoRunFeed,
      setMatchdayMvpScoringFeed,
      reloadResolvePreview,
      reloadStandingsPreviewFeed,
      reloadPrizePreviewFeed,
      reloadLiveSeasonState,
      loadSave,
      reloadSeasonStandingsOverview,
      reloadSeasonManagementOverview,
      reloadHistoryFeed,
      reloadTransferRecapFeed,
      bumpMarketReloadToken: () => setMarketReloadToken((current) => current + 1),
      setFoundationActionFeedback,
    },
    preseasonDeps: {
      showReadOnlyNotice,
      withRoomBody,
      activeSaveId,
      setPreSeasonWorkflowBusy,
      setPreSeasonWorkflowError,
      setPreSeasonWorkflowFeed,
      loadSave,
      reloadSeasonStandingsOverview,
      reloadSeasonManagementOverview,
      reloadHistoryFeed,
      reloadTransferRecapFeed,
      bumpMarketReloadToken: () => setMarketReloadToken((current) => current + 1),
      setActiveView,
      syncFoundationViewInUrl,
    },
    seasonTransitionDeps: {
      showReadOnlyNotice,
      withRoomBody,
      activeSaveId,
      setSeasonTransitionBusy,
      setSeasonTransitionError,
      setSeasonTransitionFeed,
      setSeasonCompletionFeed,
      setCashApplyFeed,
      setSeasonSnapshotFeed,
      setWholeSeasonDryRunFeed,
      setFoundationActionFeedback,
      loadSave,
      reloadResolvePreview,
      reloadStandingsPreviewFeed,
      reloadPrizePreviewFeed,
      reloadSeasonStandingsOverview,
      reloadSeasonManagementOverview,
      reloadHistoryFeed,
      reloadTransferRecapFeed,
      setActiveView,
      syncFoundationViewInUrl,
    },
  };

  const foundationPrizeFinanceShellHostProps: FoundationPrizeFinanceShellHostProps = {
    activeView: activeView as FoundationViewId,
    seasonStandRows,
    prizeFinanceTab,
    sponsorsPanelProps: {
      gameState,
      selectedTeamId: selectedTeam?.teamId ?? null,
      selectedTeamName: selectedTeam?.name ?? "Team",
      selectedTeamCommercialRating,
      selectedTeamSponsorContract,
      selectedTeamSponsorOffers,
      sponsorChoiceMessage,
      sponsorChoiceBusy,
      selectedTeamCanManage,
      formatMoney,
      chooseTeamSponsor,
      answerSponsorTermin,
      sponsorUebernahmeMessage,
      sponsorUebernahmeBusy,
      handleSponsorUebernahme,
      prizeFinanceTab,
      // Seed des Season-Ökonomie-Fensters (Gehaltsfaktor auf der Sponsorseite) — dieselbe saveId,
      // die auch der Finanzen-Reiter bekommt, damit beide Seiten denselben Faktor zeigen.
      saveId: activeSaveId,
    },
    prizePanelBaseProps: {
      gameState,
      activeContextMeta,
      prizePreviewFeed,
      prizeApplyState,
      selectedTeam,
      tableSorts: { prizePreview: tableSorts.prizePreview },
      formatLocalePoints,
      formatNullableMoney,
      formatSignedDisplayMoney,
      getViewSourceBadgeLabel: getViewSourceBadgeLabel as unknown as (view: string, meta: unknown) => string,
      setFoundationView: setFoundationView as unknown as (view: string, setActiveViewFn: (view: string) => void) => void,
      setActiveView: setActiveView as unknown as (view: string) => void,
      openTeamProfileById,
      getTableActivePreset,
      isTableColumnVisible,
      setTableColumnVisible,
      moveTableColumn,
      getTableColumnWidth,
      adjustTableColumnWidth,
      resetTableColumnWidth,
      resetTableLayout,
      getTableHeaderDragProps,
      startTableColumnResize,
      toggleTableSort,
      ColumnVisibilityManager: ColumnVisibilityManager as unknown as FoundationPrizeV2PanelProps["ColumnVisibilityManager"],
      SortableHeader,
      selectedRoster,
      selectedStandingRow,
      prizePreviewSort: tableSorts.prizePreview,
      tableColumnPreferences,
      getTablePinnedLeftIds,
      getTablePinnedRightIds,
    },
  };

  const foundationLeagueLeadersHostProps: FoundationLeagueLeadersHostProps = {
    categories: leagueLeaderBoards,
    ownTeamId: activeManagerTeamId ?? selectedTeamId ?? null,
    selectedTeamId: activeManagerTeamId,
    seasonLabel: canonicalSeasonLabel,
    gameState,
    returnContext: leagueLeadersReturnContext,
    onReturnToPlayer: leagueLeadersReturnContext
      ? () => {
          const returnPlayerId = leagueLeadersReturnContext.playerId;
          setLeagueLeadersReturnContext(null);
          // "Zurück zu {Spieler}" soll zum Herkunfts-Profil zurückführen. Da das Öffnen
          // der Rangliste (onOpenLeagueLeaders) einen History-Eintrag pusht, bringt uns
          // der Browser-Back verlässlich dorthin zurück. Nur ohne History (z. B. direkter
          // Deep-Link) fällt es auf ein erneutes Öffnen des Profils zurück.
          if (canFoundationNavigateBack()) {
            foundationNavigateBack();
            return;
          }
          openPlayerProfileById(returnPlayerId);
        }
      : undefined,
    onOpenPlayer: openPlayerProfileById,
  };

  /**
   * MERKLISTE — die Ansicht zum Nachschauen („sich die dann noch mal angucken kann", Chris).
   *
   * Das Modell ist eine reine Ableitung; hier haengt nur der Besitzer dran und die zwei
   * Rueckrufe zum Entfernen. Wie ueberall bei der Merkliste ohne Netzaufruf: der Autosave nimmt
   * die Aenderung beim naechsten Schreiben mit.
   */
  const merklisteAnsichtOwnerId = normalisiereMerklistenBesitzer(activeOwnerId);
  const merklistenAnsicht = useMemo(
    () => baueMerklistenAnsicht({ gameState, ownerId: merklisteAnsichtOwnerId, teamId: activeManagerTeamId }),
    [gameState, merklisteAnsichtOwnerId, activeManagerTeamId],
  );
  const foundationMerklisteHostProps: FoundationMerklisteHostProps = {
    ansicht: merklistenAnsicht,
    onOpenTeam: openTeamProfileById,
    onOpenPlayer: (playerId: string) => void openPlayerDrawerById(playerId),
    onEntfernenTeam: (teamId: string) =>
      setGameState((current) =>
        vergiss({ gameState: current, ownerId: merklisteAnsichtOwnerId, art: "team", id: teamId }),
      ),
    onEntfernenSpieler: (playerId: string) =>
      setGameState((current) =>
        setzeFavorit({ gameState: current, teamId: activeManagerTeamId, ownerId: merklisteAnsichtOwnerId, playerId, an: false }),
      ),
  };

  const foundationAllTimeTableHostProps: FoundationAllTimeTableHostProps = {
    gameState,
    ownTeamId: activeManagerTeamId ?? null,
    onWechsel: historieWechsel,
    onOpenSaisonstand: historieOpenSaisonstand,
    model: allTimeTableModel,
    selectedTeamId: activeManagerTeamId,
    seasonLabel: canonicalSeasonLabel,
    onOpenTeam: openTeamProfileById,
  };

  const foundationSeasonArchiveHostProps = {
    gameState,
    ownTeamId: activeManagerTeamId ?? null,
    onOpenTeam: openTeamProfileById,
    onWechsel: historieWechsel,
    onOpenSaisonstand: historieOpenSaisonstand,
  };

  /**
   * RANKS MODERN (22.11.): reine Leseseite. Stärke aus der kanonischen Rangfunktion des GameState, Punkte aus den
   * Duell-Übersichten (`seasonV2Spieltage`, dieselbe Quelle wie der Saisonstand), eigenes Team aus dem aktiven Manager.
   * Das Vorsaison-Podium der alten Seite zieht in die Historie (Ewige Tabelle / Saison-Archiv).
   */
  const foundationRanksHostProps: FoundationRanksHostProps = {
    gameState,
    ownTeamId: activeManagerTeamId ?? selectedTeamId ?? null,
    spieltage: seasonV2Spieltage,
    onOpenTeam: openTeamProfileById,
    onOpenPlayer: openPlayerProfileById,
  };

  /**
   * SPIELPLAN MODERN (29.11.): reine Leseseite (View `diszis`). Alles aus dem GameState: Slots und Plaetze aus dem Saison-Seed, Paarungen,
   * Ergebnisse und Vierergruppen aus den Duell-Uebersichten (`seasonV2Spieltage`, dieselbe Quelle wie der Saisonstand), das Betrachter-Team aus
   * dem aktiven Manager. Loest `FoundationDiszisHost`/`FoundationDiszisNewLook` ab.
   */
  const spielplanModernProps = {
    gameState,
    ownTeamId: activeManagerTeamId ?? selectedTeamId ?? null,
    saveId: activeSaveId || null,
    getUebersicht: seasonV2Spieltage?.verfuegbar ? seasonV2Spieltage.getUebersicht : null,
    onOpenTeam: openTeamProfileById,
    onOpenPlayer: (playerId: string) => void openPlayerDrawerById(playerId),
  };

  /** DER ARENABOTE (22.12.): View `zeitung`, die Ausgabe baut der Server (/api/zeitung); „merken“ geht den Weg des Marktes. */
  const arenaboteProps = {
    gameState,
    ownTeamId: activeManagerTeamId ?? selectedTeamId ?? null,
    saveId: activeSaveId || null,
    onOpenTeam: openTeamProfileById,
    onOpenPlayer: (playerId: string) => void openPlayerDrawerById(playerId),
    onMerken: (playerId: string) => toggleScoutingWatch({ playerId } as TransfermarktFreeAgentItem),
  };

  const foundationTrainingCompactHostProps: Omit<FoundationTrainingCompactShellHostProps, "selectedTeam"> = {
    gameState,
    selectedTeamFacilityState,
    rosterPlayers,
    playerRatingsById,
    playerSeasonPerformanceMap,
    trainingModeDraft,
    trainingClassDraft,
    trainingDevelopmentFilter,
    onSetTrainingDevelopmentFilter: setTrainingDevelopmentFilter,
    selectedTeamControlMode: formatTeamControlModeLabel(selectedTeamControl?.controlMode),
    seasonLabel: canonicalSeasonLabel,
    // T-009: kein Season-Phasen-Lock mehr — `managementLocked` deckt nur noch
    // den "fremdes Team / reine Ansicht"-Fall ab, Training bleibt fürs eigene
    // Team immer einstellbar.
    managementLocked: isSelectedTeamManagementLocked,
    managementLockedReason: isSelectedTeamManagementLocked
      ? selectedTeam
        ? `${selectedTeam.name} gehört nicht zu deinen steuerbaren Teams. Training ist nur zur Ansicht offen.`
        : null
      : null,
    trainingClassOptions: PROGRESSION_CLASS_ORDER.map((className) => ({ value: className, label: className })),
    onSetTrainingMode: (playerId, mode) => {
      void setPlayerTrainingMode(playerId, mode);
    },
    onSetTrainingClass: (playerId, trainingClass) => {
      void setPlayerTrainingClass(playerId, trainingClass);
    },
    onSetTrainingsZiele: (aenderungen) => setPlayerTrainingsZiele(aenderungen),
    onSetFormwoche: (teamId, playerIds) => setFormwoche(teamId, playerIds),
    onOpenPlayerDetails: (payload) => openPlayerDrawerById(payload.playerId, payload.activePlayerId),
    onOpenFacilities: () => setFoundationView("trainingV2", setActiveView),
    onOpenTeams: () => setFoundationView("teams", setActiveView),
  };

  const foundationMarketV2ShellHostProps: FoundationMarketV2ShellHostProps = {
    gameState,
    activeSaveId,
    activeSaveName,
    activeManagerTeamId,
    effectiveActiveOwnerId,
    foundationManageableTeamIds,
    selectedTeam,
    selectedTeamObjectives,
    transferWishlistEntriesForMarketV2: transferWishlistEntriesForMarketV2 as unknown as FoundationMarketV2ShellHostProps["transferWishlistEntriesForMarketV2"],
    // Sterne im Markt = Favoriten ueberall (Draft, Scout-Mappe, Profil), je Team und Manager.
    marktFavoritenPlayerIds: [...leseFavoritenIds(gameState, { teamId: marketTeamId || selectedTeam?.teamId || null, ownerId: effectiveActiveOwnerId })],
    marketVisibleFeedCount: marketFeed?.poolAudit.visibleFeedCount ?? 0,
    marketActiveFreeAgentCount: marketFeed?.poolAudit.activeFreeAgentCount ?? 0,
    sourceBadgeLabel: getViewSourceBadgeLabel("marketV2", activeContextMeta),
    marketFocusPlayerId,
    foundationPanel,
    activeView: activeView as FoundationViewId,
    isFoundationBootstrapState,
    readMetaSource: readMeta.source,
    resolvedTeamControlSettings,
    playerRatingsById,
    seasonPointsLedger:
      isTransferMarketViewActive && shouldLoadSeasonDerivations ? seasonDerivations.ledger : undefined,
    roomContext,
    formatGamePhaseLabel,
    getRosterEntryDisplayMarketValue,
    getRosterEntryDisplaySalary,
    getTeamLockedName,
    setActiveView,
    setActiveManagerTeam,
    setMarketFocusPlayerId,
    setFoundationActionFeedback: setFoundationActionFeedback as unknown as FoundationMarketV2ShellHostProps["setFoundationActionFeedback"],
    openPlayerDrawerById,
    toggleTransferWishlist,
    removeTransferWishlistEntry,
    toggleScoutingWatch,
    openMarketOfferPanel,
    onSelectMarketCandidate: (playerId: string, name: string) => {
      setMarketPreviewPlayerId(playerId);
      setMarketPreviewPlayerSummary({ playerId, name });
    },
    closeFoundationDrilldownPanel,
    openMarketSellModal,
    loadSave: loadSave as unknown as FoundationMarketV2ShellHostProps["loadSave"],
    applyGameStateFromGameplayResponse,
    // Der Markt-Feed haengt an diesem Zaehler, nicht am Spielstand — siehe Begruendung
    // beim Kauf-Abschluss im Host.
    bumpMarketReloadToken: () => setMarketReloadToken((current) => current + 1),
    // Geld & Freigabe im Transfermarkt (28.11.): derselbe Schreibweg wie auf der Finanzseite (POST /api/finance/vorstand).
    onVorstandAktion: vorstandBudgetAktion,
  };

  // Eigenstaendiges Team-Profil (Sprung aus Saisonstand, Spielerliste, Ranks): Rechte und Steuerung des GEZEIGTEN Teams, nicht des gewaehlten.
  const teamProfileCanManage = Boolean(teamProfileData?.teamId && canManageTeamId(teamProfileData.teamId));
  const teamProfileControl = teamProfileData?.teamId ? getTeamControlSettings(gameState, teamProfileData.teamId) : null;

  const foundationShellRouterBodyProps = {
    activeContextMeta,
    activeContextStatusChips,
    activeFlowCoach,
    activeFlowLoopIndex,
    activeManagerArenaGapDetail,
    activeManagerTeamId,
    activeManagerTeamSource,
    activeMatchdaySummaryId,
    activeOwner,
    activeOwnerId,
    activeSaveGameMode,
    activeSaveId,
    activeSaveIsInCurrentMode,
    activeSaveName,
    activeSaveSummary,
    activeScenarioWarning,
    activeTeamCriticalInboxItems,
    activeTeamDecisionInboxItems,
    activeTeamMatchdaySummaryRow,
    activeTeamOpenInboxItems,
    activeView,
    activeViewSourceBadge,
    adjustTableColumnWidth,
    adminSimulationBusy,
    adminSimulationError,
    adminSimulationFullChurn,
    adminSimulationInjuries,
    adminSimulationMode,
    adminSimulationRun,
    adminSimulationSeasonCount,
    aiLineupApplyTeams,
    aiTeams,
    bootstrapError,
    bulkAiPicksRefillBusy,
    bulkAiPicksRefillMessage,
    bulkAiPicksProgress,
    runBulkAiTeamsRefill,
    underFilledAiTeamIds,
    buildTeamDetailDrawerData,
    canonicalSeasonLabel,
    cashApplyFeed,
    changeFoundationSaveMode,
    closeCommandPalette,
    closeFacilityPanel,
    closeFoundationDrilldownPanel,
    closeMarketSellModal,
    closeSeasonBriefing,
    closeTeamProfile,
    cockpitAiBatchApplyFeed,
    cockpitAiIncludeWarningTeams,
    cockpitAiOverwriteExisting,
    cockpitBusyKey,
    commandSearch,
    commandSearchInputRef,
    completeSeasonBriefingAndContinue,
    confirmFacilityMaintenance,
    confirmFacilityUpgrade,
    confirmTransfermarktSell,
    vormerkenTransfer,
    contractRenewalBusy,
    contractRenewalError,
    contractRenewalMessage,
    contractRenewalNegotiation,
    currentMatchdayDisciplineSchedule,
    currentMatchdayDisplayLabel,
    currentSaveOwnership,
    disciplineCategoryFilter,
    disciplineConfigTableColumns,
    disciplineRanksColumns,
    effectiveActiveOwnerId,
    enableAiLineupApplyForAiTeams,
    exportSelectedTeamSettingsJson,
    facilityMaintenanceBusy,
    facilityMaintenanceError,
    facilityMaintenancePreview,
    facilityMaintenanceSuccess,
    facilityUpgradeBusy,
    facilityUpgradeError,
    facilityUpgradePreview,
    facilityUpgradeSuccess,
    filteredTeamSettingsTeams,
    foundationActionFeedback,
    foundationActivities,
    foundationFacilityTarget,
    foundationFlowLoopStages,
    foundationManageableTeamIds,
    foundationNavAttention,
    foundationPanel,
    foundationSaveMode,
    foundationWarningInboxItems,
    freshSeasonStartMessage,
    gameFlowActionStep,
    taktPlan,
    matchdayAdvanceStep,
    gameModeOwnershipChrisIds,
    gameModeOwnershipLimits,
    gameState,
    getBusyActionReason: getFoundationBusyActionReason,
    getCockpitBusyReason: getFoundationCockpitBusyReason,
    getReadOnlyActionReason: getFoundationReadOnlyActionReason,
    getTableActivePreset,
    getTableColumnWidth,
    getTableHeaderDragProps,
    getTeamLockedName,
    getViewClass,
    globalNextLabel,
    globalNextStatusClass,
    globalNextDisabled,
    globalNextTitle,
    handleFormCardPlanSaved,
    handleHumanLineupSaved,
    arenaFolgtNachAbgabe,
    handleManagerTeamSelect,
    historyAllSeasonsSelected,
    historyClassFilter,
    historyFeed,
    historyLoadingMore,
    historyPage,
    historyPageCount,
    historySearch,
    historySeasonFilter,
    historySourceFilter,
    historyTeamFilter,
    historyTypeFilter,
    historyVisibleRangeLabel,
    homeActiveTeamLogo,
    homeNextMatchdayStatus,
    homeOpenTaskCount,
    homeTodayCards,
    homeV2BoardObjectives,
    homeV2Facilities,
    homeV2InboxItems,
    homeV2ScheduleItems,
    homeV2Tab,
    homeV2TopPlayers,
    homeWarnings,
    hqContractExpiringCount,
    hqTrainingFocusCount,
    hqTransferSellMarkers,
    hqTransferWishlistEntries,
    inboxCategoryFilter,
    inboxIncludeDismissed,
    inboxIncludeDone,
    inboxV2SelectedItemId,
    isFoundationBootstrapState,
    isMarketSellPanelOpen,
    isPending,
    isSaveBusy,
    isSelectedTeamManagementLocked,
    isTableColumnVisible,
    isTeamSwitchPending,
    isTransferHistoryViewActive,
    isTransferMarketViewActive,
    isViewingArchivedSeason,
    leaguePlayerHeatPools,
    leagueSetupStatus,
    arenaMatchdayResolveStatus,
    leagueSetupRetryBusy,
    leagueSetupRetryError,
    retryLeagueSetup,
    retryMarketSellPreview,
    lineupDraftBoardView,
    lineupFocusRequestKey,
    playoffAnsichtOffen,
    setPlayoffAnsichtOffen,
    loadMoreHistoryFeed,
    loadSave,
    localSeasonTransitionGate,
    managerTeamOptions,
    manualTeams,
    marketBuyPreview,
    marketFeed,
    marketFocusPlayerId,
    marketSelectedTeam,
    marketSellBusy,
    marketSellError,
    marketSellPlayerContext,
    marketSellPreview,
    marketSellRiskAcknowledged,
    marketSellSubject,
    marketSellSuccess,
    matchdayAdvanceFeed,
    matchdayArenaBlockerSummary,
    matchdayAutoRunFeed,
    matchdayAutoRunIncludeWarningLineups,
    matchdayAutoRunOverwriteExistingLineups,
    matchdayAutoRunStopOnTie,
    matchdayMvpForceReplaceExisting,
    matchdayMvpScoringFeed,
    matchdaySummary,
    matchdaySummaryOptions,
    moveTableColumn,
    navigateHomeTab,
    navigatePrizeFinanceTab,
    navigateToGameFlowStep,
    navigateToInboxItem,
    navigateToPrizeFinanceViewFromRouting,
    navigateToTeamPicker,
    openContractRenewalNegotiation,
    runContractRenewalAction,
    openFacilityPanel,
    openFoundationViewCommand,
    openMarketOfferPanel,
    openMarketSellModal,
    openMarketSellPeek,
    closeMarketSellPeek,
    openMarketSellFromPeek,
    // Zustand der Verkaufs-Einschätzung (29.11.): fehlte hier, darum blieb „Verkaufen“ in Kurzprofil und Spielerprofil stumm —
    // die Vorschau wurde geladen, der Drawer in der Shell bekam aber nie ein `marketSellPeekSubject`.
    marketSellPeekSubject,
    marketSellPeekPreview,
    marketSellPeekBusy,
    marketSellPeekError,
    openPlayerDrawerById,
    openPlayerProfileById,
    openPrizeFinanceView,
    openTeamDrawerById,
    openTeamProfileById,
    openTrainingPlayerTarget,
    onOpenLeagueLeaders,
    orderedDisciplines,
    originateLoanForActiveTeam,
    vorstandBudgetAktion,
    ausruestungAktion,
    arenaAktion,
    marketingAktion,
    saisonstartUebernehmen,
    kannVerwaltenAktivesTeam: Boolean(activeManagerTeamId && canManageTeamId(activeManagerTeamId)),
    repayLoanEarlyForActiveTeam,
    antworteKiKreditAnfrage,
    speichereKartenMerker,
    speichereAnsage,
    speichereHerausforderung,
    weiterImKalender,
    antworteEreignisBrief,
    antworteAuslandsAngebot,
    antworteAngebot,
    bieteFuerSpieler,
    schreibeTransferliste,
    ladeListenVorschau,
    spielerGespraechAktion,
    vorvertragAktion,
    freigabeAktion,
    wunschFuerSpieler,
    ownerQuickSwitchTeams,
    passiveTeams,
    persistenceError,
    playerBracketCounts,
    playerClassFilter,
    playerClassOptions,
    playerGeneratorTeamContexts,
    playerProfileData,
    playerProfileHydrationSequenceRef,
    playerProfileLoading,
    playerProfileTab,
    playerProfileTrainingReadOnly,
    playerProfileTrainingRow,
    kopfRatingsById,
    playerRatingsById,
    playerScope,
    playerSeasonPerformanceMap,
    playerTeamFilter,
    playersTableRows,
    postAdminSeasonSimulation,
    ppAreaMetricPools,
    ppAreaRankClassMaps,
    preSeasonWorkflowBusy,
    preSeasonWorkflowError,
    preSeasonWorkflowFeed,
    prizeFinanceTab,
    rankLeaderCards,
    rankLeagueFilter,
    setRankLeagueFilter,
    isLeagueSplitActiveForRanks,
    ranksArchiveMissing,
    isViewingArchivedRanksSeason,
    readMeta,
    readOnlyBannerMessage,
    readSourceLabel,
    // Fuer den `FoundationStateProvider`-Value, den `FoundationPageClient.tsx`
    // um `FoundationShellRouterBody` herum rendert — siehe `use-foundation-state-context-value.ts`.
    reloadLiveSeasonState,
    reloadPrizePreviewFeed,
    reloadResolvePreview,
    reloadSeasonStandingsOverview,
    reloadStandingsPreviewFeed,
    removeTransferWishlistEntry,
    resetTableColumnWidth,
    resetTableLayout,
    resolvePreviewFeed,
    resolvedTeamControlSettings,
    resultApplyFeed,
    roomActivityNotice,
    setRoomActivityNotice,
    roomContext,
    roomLiveState,
    rosterFillBusy,
    rosterFillFeed,
    rosterPlayers,
    runCockpitMatchdayAdvance,
    runCockpitMatchdayAutoRun,
    runFacilityMaintenancePreview,
    runFacilityUpgradePreview,
    commitArenaDiscipline,
    prepareArenaDiscipline,
    finishMatchdayAndAdvance,
    // Saisonabschluss-Ansicht (season-finale): dieselben Aktionen wie im Cockpit,
    // nur an einer Stelle, an die man einen Spieler schicken kann.
    runCockpitCashApply,
    runPreSeasonWorkflowPreview,
    runPreSeasonNextSeasonSetup,
    reloadAfterMarketRosterApply,
    runAiPreseasonBackground,
    aiPreseasonBusy,
    runSeasonCompletion,
    runSeasonTransition,
    runFoundationCommand,
    runSaveAction,
    runSeasonStartReset,
    savePlayerGeneratorDrafts,
    commitPlayerGeneratorDraft,
    saveSummaries,
    saveSyncError,
    saveTeamSettings,
    scheduleActiveManagerTeam,
    scoutingCenterTab,
    scoutingHubV2TargetSections,
    scoutingHubV2Visibility,
    scoutingQueueEntries,
    scoutingFocusSummary,
    scoutingReport,
    scoutingReportSelectedPlayerId,
    setScoutingReportSelectedPlayerId,
    reorderTransferWishlist,
    screenPrimaryAction,
    seasonBriefingData,
    seasonBriefingOpen,
    seasonBriefingScheduleReady,
    seasonBriefingTeamAxes,
    seasonBriefingTeamCash,
    seasonCompletionFeed,
    seasonDisciplineScheduleRows,
    seasonHistorySnapshots,
    seasonOverviewOptions,
    seasonOverviewSeasonId,
    seasonOverviewSourceLabel,
    seasonSnapshotFeed,
    seasonStandRows,
    seasonStandingsLoading,
    seasonStandingsMode,
    seasonStartResetBusy,
    seasonStartResetFeed,
    seasonTransitionBusy,
    seasonTransitionError,
    seasonTransitionFeed,
    seasonV2ArchiveRows,
    seasonV2DisciplineLeaders,
    seasonV2GmRows,
    seasonV2LeaderTeam,
    seasonV2MomentumTeam,
    seasonV2PlayerRows,
    seasonV2PressureTeam,
    seasonV2SelectedTeamSummary,
    seasonV2Spieltage,
    seasonV2StandingsRows,
    seasonV2TeamTopPlayersByColumn,
    seasonV2FormCardBonusByTeamId,
    seasonV2FormCardStrafeByTeamId,
    seasonV2AreaVerhaeltnisByTeamId,
    seasonV2TeamBilanzByTeamId,
    seasonV2TeamStrengthRankByTeamId,
    seasonV2TeamStrengthValueByTeamId,
    seasonV2Verlauf,
    homeStartseiteModern,
    seasonV2Matchwinner,
    seasonV2TopPlayers,
    selectTeamSettingsTeam,
    selectedBoardConfidence,
    selectedEncyclopediaEntry,
    selectedHqAxisSummary,
    selectedHqFinanceWarnings,
    selectedHqGmStory,
    selectedHqInboxItems,
    selectedHqMoraleSummary,
    selectedIdentity,
    selectedIdentityAxisBias,
    selectedIdentityDraft,
    selectedOpenObjectives,
    selectedRoster,
    selectedRosterTableRows,
    selectedSeasonOverviewLabel,
    selectedStandingRow,
    // Wave D · Feld-Rennen-Ableitungen für die Home-Übersicht (D1/D2/D4).
    selectedTeamFieldRaceForm,
    fieldRacePlayedMatchdayCount,
    fieldRaceTotalTeams,
    homeFieldRaceRankMovement,
    selectedTeam,
    selectedTeamTopSixAxisStats,
    selectedTeamCanManage,
    selectedTeamCaptainProfile,
    selectedTeamCaptainCandidates,
    selectedTeamCaptainPlayerId,
    assignTeamCaptainBusy,
    assignTeamCaptainForSelectedTeam,
    captainEffectsTooltip: getTeamCaptainEffectsTooltip(),
    selectedTeamControl,
    selectedTeamDetailTab,
    selectedTeamGeneralManager,
    selectedTeamGmAxisShares,
    selectedTeamGmBiasHighlights,
    selectedTeamHasUnsavedChanges,
    selectedTeamId,
    selectedTeamObjectives,
    selectedTeamPlayerDemands,
    selectedTeamPowers,
    selectedTeamRosterActionHint,
    selectedTeamRosterActionsAvailable,
    selectedTeamScoutPipeline,
    selectedTeamSettingsIndex,
    selectedTeamStrategyDraft,
    selectedTeamStrategyProfile,
    setActiveManagerTeam,
    setActiveOwnerId,
    setActiveView,
    setAdminSimulationFullChurn,
    setAdminSimulationInjuries,
    setAdminSimulationMode,
    setAdminSimulationSeasonCount,
    setCockpitAiIncludeWarningTeams,
    setCockpitAiOverwriteExisting,
    setCockpitBusyKey,
    setCommandSearch,
    setContractRenewalNegotiation,
    setDisciplineCategoryFilter,
    setFoundationActionFeedback,
    setFreshSeasonStartMessage,
    setGameModeOwnershipChrisIds,
    setGameModeOwnershipFrankyIds,
    setGameState,
    setHistoryClassFilter,
    setHistoryPage,
    setHistorySearch,
    setHistorySeasonFilter,
    setHistorySourceFilter,
    setHistoryTeamFilter,
    setHistoryTypeFilter,
    setInboxCategoryFilter,
    setInboxIncludeDismissed,
    setInboxIncludeDone,
    setInboxV2SelectedItemId,
    setLineupDraftBoardView,
    setMarketFocusPlayerId,
    setMarketSellRiskAcknowledged,
    setMatchdayAutoRunIncludeWarningLineups,
    setMatchdayAutoRunOverwriteExistingLineups,
    setMatchdayAutoRunStopOnTie,
    setMatchdayMvpForceReplaceExisting,
    setPlayerClassFilter,
    setPlayerProfileData,
    setPlayerProfileTab,
    setPlayerScope,
    setPlayerTeamFilter,
    setPlayerTrainingClass,
    setPlayerTrainingMode,
    setPlayerTrainingsZiele,
    setScoutingCenterTab,
    setSeasonOverviewSeasonId,
    setSeasonStandingsMode,
    setSelectedEncyclopediaEntryId,
    setSelectedMatchdaySummaryId,
    setSelectedTeamDetailTab,
    setShowCommandPalette,
    setShowExtendedTeamPanels,
    setShowSelectedRosterPpsBreakdown,
    setShowTeamContractPreviewRows,
    setShowTeamDisciplines,
    setSoloPlayerTeam,
    setSpecialistWingVariantDraft,
    setTableColumnVisible,
    setTeamContextFilter,
    setTeamControlDraft,
    setTeamControlMessage,
    setTeamIdentityDraft,
    setTeamIdentityMessage,
    setTeamRosterFocusMode,
    setTeamSettingsSearch,
    setTeamStrategyDraft,
    setTeamStrategyMessage,
    setTrainingDevelopmentFilter,
    setWholeSeasonIncludeWarningLineups,
    setWholeSeasonOverwriteExistingLineups,
    setWholeSeasonStopOnTie,
    shouldBuildTeamContracts,
    shouldShowArenaBackToLineup,
    showCommandPalette,
    showCompactFlowCoach: false,
    showCompactHeader,
    showExtendedTeamPanels,
    showFlowCoach: false,
    showReadOnlyNotice,
    showSelectedRosterPpsBreakdown,
    showTeamContractPreviewRows,
    showTeamDisciplines,
    sortedDisciplineRankRows,
    sortedPlayersTableRows,
    sortedPpAreaRows,
    sortedTransferHistoryRows,
    specialistWingVariantDraft,
    standingsApplyFeed,
    standingsPreviewFeed,
    foundationNachDemSpieltagProps,
    oeffneTransferBilanzSpieler,
    foundationHistoryV2HostProps,
    foundationSeasonPreviewHostProps,
    foundationTeamsViewHostProps,
    foundationSpielerModernProps,
    saisonendeFeierProps,
    withRoomBody,
    schreibeTutorialAktion,
    foundationCockpitHostProps,
    foundationPrizeFinanceShellHostProps,
    foundationRanksHostProps,
    foundationLeagueLeadersHostProps,
    foundationAllTimeTableHostProps,
    foundationSeasonArchiveHostProps,
    foundationMerklisteHostProps,
    spielplanModernProps,
    arenaboteProps,
    foundationMarketV2ShellHostProps,
    foundationTrainingCompactHostProps,
    startAdminSeasonSimulationRun,
    startTableColumnResize,
    tableSorts,
    teamContextFilter,
    teamControlDraft,
    teamControlMessage,
    teamIdentityMessage,
    teamObjectiveOverview,
    teamOwners,
    teamProfileData,
    teamProfileTeamId,
    teamProfileCanManage,
    teamProfileControl,
    teamRosterFocusMode,
    teamSettingsSearch,
    teamStrategyMessage,
    toggleGameModeOwnershipTeam,
    toggleScoutingWatch,
    aendereScoutAuftraege,
    mitRaum: withRoomBody,
    toggleTableSort,
    toggleTransferSellMarker,
    toggleTransferWishlist,
    trainingDevelopmentFilter,
    trainingDevelopmentSummary,
    teamBeliebtheit,
    trainingFacilityEffectPreview,
    trainingFacilityRows,
    trainingFacilitySeasonEndFinance,
    trainingForecastSummary,
    trainingPlayerForecastRows,
    trainingPlayerRowViews,
    trainingV2ModeOptions,
    transferHistoryClassOptions,
    transferHistoryRequestedSeasonLabel,
    transferHistoryResolvedSeasonLabel,
    transferHistorySeasonBreakdown,
    transferHistorySourceOptions,
    transferHistorySummary,
    transferSeasonOptions,
    transferWishlistEntriesForMarketV2,
    triggerGlobalNext,
    updateInboxItemStatus,
    markiereInboxGelesen,
    gameInboxItems,
    updateTeamControlDraft,
    updateTeamIdentityDraft,
    updateTeamStrategyDraft,
    visibleDisciplineConfigColumns,
    visibleDisciplineConfigRows,
    visibleDisciplineRanksColumns,
    visibleFoundationCommandItems,
    visibleInboxItems,
    visiblePlayersTableColumns,
    visibleTransferHistoryRows,
    wholeSeasonDryRunFeed,
    wholeSeasonIncludeWarningLineups,
    wholeSeasonOverwriteExistingLineups,
    wholeSeasonStopOnTie,
  };
  return foundationShellRouterBodyProps as FoundationShellRouterBodyProps;
}


export {
  ClassColorChip,
  ClassIcon,
  ColumnVisibilityManager,
  DEFAULT_ACTIVE_OWNER_ID,
  DisciplineIcon,
  FACILITY_CATALOG,
  FOUNDATION_ADMIN_UNLOCK_ALL_TEAMS,
  FOUNDATION_SAVE_MODE_OPTIONS,
  FacilitiesV2Client,
  FoundationHomeV2Panel,
  FoundationLineupPanel,
  FoundationPlayerPortraitPreview,
  FoundationSeasonV2Panel,
  FoundationShell,
  FoundationSponsorsPanel,
  FoundationSubNav,
  FoundationTeamsDetailPanel,
  FoundationTransfermarktV2Panel,
  GAME_ENCYCLOPEDIA_ENTRIES,
  GameTerm,
  HISTORY_ALL_SEASONS_FILTER,
  PLAYER_PROFILE_TABS,
  PROGRESSION_CLASS_ORDER,
  PlayerGeneratorPanel,
  PlayerPortrait,
  RaceIcon,
  SEASON_TRANSITION_STATIC_STEPS,
  SPECIALIST_WING_VARIANTS,
  ScoutingModern,
  SortableHeader,
  TeamProfileClient,
  TooltipHeading,
  TrainingCompactClient,
  TransferHistoryV2Client,
  WarningList,
  buildResolvedTeamIdentities,
  buildScenarioWarning,
  buildTeamControlSettingsMap,
  buildTeamIdentityDraftMap,
  buildTeamStrategyProfileMap,
  clampBiasValue,
  clampIdentityValue,
  clampValue,
  deriveChrisFrankyTeamIdsFromSettings,
  describeRoomFlowButton,
  filterTeamsByControlScope,
  formatActiveManagerTeamSource,
  formatCockpitReason,
  formatContractShapeLabel,
  formatCsvList,
  formatDisciplineCategoryLabel,
  formatDisplayMoney,
  formatFeatureAuditStatus,
  formatFoundationSaveModeLabel,
  formatGamePhaseLabel,
  formatHomeWarningLabel,
  formatIdentityWeight,
  formatLocalePoints,
  formatMoney,
  formatMoraleContractIntentLabel,
  formatNullableMoney,
  formatObjectiveStatusLabel,
  formatPpFormBonus,
  formatPpsValue,
  formatScenarioTypeLabel,
  formatShortSaveId,
  formatSignedDisplayMoney,
  formatSignedNumber,
  formatSignedTransfermarktCurrency,
  formatTeamControlModeLabel,
  formatTransfermarktCurrency,
  formatWholeNumber,
  foundationSecondaryViews,
  getClassColorClassName,
  getCockpitStatusPillClass,
  getFoundationViewScrollTarget,
  getGameFlowStatusLabel,
  getLineupDraftSideCounts,
  getOwnerTeamHighlightClass,
  getPlayerDisplayMarketValue,
  getPlayerDisplayMarketValueDelta,
  getPlayerDisplaySalary,
  getPlayerPortraitModel,
  getPoolHeatClass,
  getRankHeatClass,
  getRanksMetricToneClass,
  getResponsiveTableImageSize,
  getRoomFlowStep,
  getRosterEntryDisplayMarketValue,
  getRosterEntryDisplaySalary,
  getRosterEntryCurrentSeasonSalary,
  getRosterEntrySalaryDelta,
  getScoutingWishlistSlotLimit,
  getSeasonCashHeatClass,
  getTeamAxisRankTooltip,
  getTeamHistoryRankToneClass,
  getTeamLogoModel,
  getTeamTransferWishlistEntries,
  getTeamsViewColumnTitle,
  getTransferSourceLabel,
  getTransferTypePillClass,
  getTransfermarktScoutingDisclosure,
  getViewSourceBadgeLabel,
  inferSaveTypeLabel,
  isTeamSetupDraftWishlistPhase,
  joinClassNames,
  normalizeFoundationSaveMode,
  normalizeTeamStrategyLevel,
  parseCsvList,
  prefetchFoundationPanel,
  renderEconomyDelta,
  renderMetricBar,
  resolveFoundationSaveMode,
  resolveScenarioMetaLabel,
  roundViewNumber,
  runAiTurn,
  scrollToFoundationTarget,
  setFoundationView,
  syncFoundationViewInUrl,
  teamIdentityFieldLabels,
  teamStrategyBiasFieldLabels,
  teamStrategyIdentityListFieldLabels,
  teamStrategyLevelFieldLabels,
  teamStrategyListFieldLabels,
  teamStrategySportsBiasAxisMap,
  teamStrategySportsBiasFieldLabels,
  withSynchronizedStrategyAliases,
};

export type {
  DisciplineCategoryFilter,
  FacilityId,
  FoundationView,
  FoundationViewId,
  GameFlowView,
  PlayerProfileTabId,
  PlayerTableScope,
  SpecialistWingVariant,
  TeamControlFilter,
  TeamStrategyProfile,
};
