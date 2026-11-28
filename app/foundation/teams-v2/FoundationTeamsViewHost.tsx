"use client";

import { useCallback, useMemo } from "react";

import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import FoundationTeamsDetailPanel, {
  type FoundationTeamsDetailPanelProps,
} from "@/app/foundation/teams-v2/FoundationTeamsDetailPanel";
import FoundationTeamsNewLook, {
  type FoundationTeamsNewLookProps,
} from "@/app/foundation/teams-v2/FoundationTeamsNewLook";
import { buildExpectedSellValueByPlayerId } from "@/lib/market/transfermarkt-expected-sell-value";
import { resolveMwVkAnzeige } from "@/lib/foundation/teams-portrait-sell-value";
import type { GameState, Player, RosterEntry, Team, TeamControlSettings } from "@/lib/data/olyDataTypes";
import {
  leseGemerkteIds,
  normalisiereMerklistenBesitzer,
  schalteMerkliste,
} from "@/lib/merkliste/merkliste-service";
import type { FoundationTableSortState } from "@/lib/foundation/foundation-table-sort";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import type { DisciplineRankRowInput } from "@/lib/foundation/tabs/teams-view-derivations";
import {
  resolveCurrentAreaRanksByTeamId,
  useTeamsHydrationPhase,
  useTeamsViewRowDerivations,
} from "@/lib/foundation/tabs/use-teams-view-derivations";
import {
  useTeamsPanelDerivations,
  type TeamsRosterPlayerPair,
  type UseTeamsPanelDerivationsInput,
} from "@/lib/foundation/tabs/use-teams-panel-derivations";
import { useTeamsContractDerivations } from "@/lib/foundation/tabs/use-teams-contract-derivations";
import { useTeamsExtendedPanelDerivations } from "@/lib/foundation/tabs/use-teams-extended-panel-derivations";
import { buildOrderedFoundationDisciplines, getTeamAxisRankTooltip, getTeamsViewColumnTitle } from "@/lib/foundation/tabs/teams-ui-helpers";
import {
  useTeamsRosterTableDerivations,
  type SelectedRosterTableRow,
  type TeamRosterFocusMode,
  type UseTeamsRosterTableDerivationsInput,
} from "@/lib/foundation/tabs/use-teams-roster-table-derivations";

type FoundationTeamsViewHostProps = Omit<
  FoundationTeamsDetailPanelProps,
  | "active"
  | "teamsHydrationPhase"
  | "sortedTeamsViewRows"
  | "teamHistoryPointRankMaps"
  | "sortedSelectedRosterTableRows"
  | "filteredSelectedRosterTableRows"
  | "teamRosterFocusOptions"
  | "selectedTeamsHistoryData"
  | "teamEconomyTiles"
  | "gameState"
  | "tableSorts"
  | "kaderPortraits"
  | "visibleTeamsViewColumns"
  | "visibleSelectedRosterColumns"
  | "selectedTeamContractTable"
  | "selectedTeamContractShapeMix"
  | "selectedTeamContractPreviewRowCount"
  | "visibleSelectedTeamContractRows"
  | "freeAgents"
  | "aiPreview"
  | "selectedAiTeamId"
  | "aiMarketPreview"
  | "getTeamsViewColumnTitle"
  | "getTeamAxisRankTooltip"
> & {
  activeView: string;
  /**
   * Erwarteter Verkaufserloes je Spieler aus dem Server-Slice — nur durchgereicht. Derselbe Typ
   * wie `FoundationTeamsNewLookProps["sliceSellValueByPlayerId"]` (nicht dupliziert, um nicht
   * wieder auseinanderzulaufen — siehe die Herleitung dort).
   */
  sliceSellValueByPlayerId?: FoundationTeamsNewLookProps["sliceSellValueByPlayerId"];
  selectedTeamId: string | null;
  selectedTeam: Team;
  gameState: GameState;
  tableSorts: Record<string, FoundationTableSortState | undefined> & {
    selectedRoster?: FoundationTableSortState;
  };
  seasonStandRows: TeamManagementSnapshotRow[];
  shouldBuildDisciplineRanks: boolean;
  disciplineRankRows: DisciplineRankRowInput[];
  teamsViewSort: FoundationTableSortState | undefined;
  teamRosterFocusMode: TeamRosterFocusMode;
  rosterPlayers: TeamsRosterPlayerPair[];
  tableColumnPreferences: UseTeamsPanelDerivationsInput["tableColumnPreferences"];
  isTableColumnVisible: UseTeamsPanelDerivationsInput["isTableColumnVisible"];
  getTablePinnedLeftIds: UseTeamsPanelDerivationsInput["getTablePinnedLeftIds"];
  getTablePinnedRightIds: UseTeamsPanelDerivationsInput["getTablePinnedRightIds"];
  buildTeamDetailDrawerData: (
    resolvedTeamId: string | null,
    scope?: "full" | "history-summary",
    areaRanksByTeamId?: ReturnType<typeof resolveCurrentAreaRanksByTeamId>,
  ) => TeamDetailDrawerData | null;
  formatMoney: (value: number) => string;
  getRosterEntrySalarySortValue: (
    entry: Pick<RosterEntry, "salary">,
    player?: Player | null,
  ) => number;
  aiTeams: Team[];
  selectedTeamControl: TeamControlSettings | null | undefined;
  showTeamContractPreviewRows: boolean;
  showSelectedRosterPpsBreakdown: boolean;
  showTeamDisciplines: boolean;
  /** Öffnet die Saisonstand-Seite (seasonV2) — Portal-Ziel der Rang-Kachel im Neuen Look. */
  onOpenSeason?: () => void;
  /** Aktueller Saison-Kapitän des gewählten Teams (playerId) — für die Kader-Kapitänswahl. */
  selectedTeamCaptainPlayerId?: string | null;
  /** Ernennt einen Spieler zum Saison-Kapitän (nur eigenes, steuerbares Team). */
  assignTeamCaptainForSelectedTeam?: (playerId: string) => void | Promise<void>;
  assignTeamCaptainBusy?: boolean;
  /**
   * Wer gerade spielt — Schluessel der Merkliste (Lesezeichen auf Teams und Spielern).
   *
   * MUSS DURCHGEREICHT WERDEN, und das ist keine Formalie: ohne dieses Feld faellt die
   * Normalisierung auf den Standardbesitzer zurueck, und im Koop schriebe Franky in Chris'
   * Liste. Nachgemessen war es beim Einbau tatsaechlich nicht dabei.
   */
  activeOwnerId?: string | null;
};

export type { FoundationTeamsViewHostProps };

export default function FoundationTeamsViewHost({
  activeView,
  selectedTeamId,
  selectedTeam,
  seasonStandRows,
  shouldBuildDisciplineRanks,
  disciplineRankRows,
  teamsViewSort,
  selectedRosterTableRows,
  teamRosterFocusMode,
  buildTeamDetailDrawerData,
  formatMoney,
  shouldBuildTeamContracts,
  showExtendedTeamPanels,
  selectedTeamDetailTab,
  tableSorts,
  gameState,
  getRosterEntryDisplayMarketValue,
  getRosterEntryDisplaySalary,
  getRosterEntryCurrentSeasonSalary,
  getRosterEntrySalarySortValue,
  getRosterEntrySalaryDelta,
  rosterPlayers,
  tableColumnPreferences,
  isTableColumnVisible,
  getTablePinnedLeftIds,
  getTablePinnedRightIds,
  playerRatingsById,
  aiTeams,
  selectedTeamControl,
  showTeamContractPreviewRows,
  showSelectedRosterPpsBreakdown,
  showTeamDisciplines,
  onOpenSeason,
  activeOwnerId,
  ...panelProps
}: FoundationTeamsViewHostProps) {
  const {
    shouldBuildTeamsOverviewTable,
    teamsHydrationPhase,
  } = useTeamsHydrationPhase({
    activeView,
    selectedTeamId,
    selectedTeamDetailTab: selectedTeamDetailTab as "roster" | "contracts" | "portraits",
    shouldBuildTeamContracts: Boolean(shouldBuildTeamContracts),
    shouldBuildExtendedTeamPanels: Boolean(showExtendedTeamPanels),
  });

  const shouldBuildTeamsAreaRanks = teamsHydrationPhase === "full";
  const currentAreaRanksByTeamId = useMemo(
    () =>
      resolveCurrentAreaRanksByTeamId({
        activeView,
        shouldBuildTeamsView: shouldBuildTeamsAreaRanks,
        shouldBuildDisciplineRanks,
        disciplineRankRows,
        seasonStandRows,
      }),
    [activeView, disciplineRankRows, seasonStandRows, shouldBuildDisciplineRanks, shouldBuildTeamsAreaRanks],
  );

  const {
    sortedTeamsViewRows,
    teamHistoryPointRankMaps,
  } = useTeamsViewRowDerivations({
    enabled: true,
    teamsHydrationPhase,
    shouldBuildTeamsOverviewTable,
    selectedTeam,
    seasonStandRows,
    currentAreaRanksByTeamId,
    teamsViewSort,
  });

  // MW-Spalte sortiert nach der gezeigten Zahl: VK bei eigenem Team, sonst Marktwert (`resolveMwVkAnzeige`).
  const sliceSellForSort = (panelProps as { sliceSellValueByPlayerId?: FoundationTeamsNewLookProps["sliceSellValueByPlayerId"] }).sliceSellValueByPlayerId ?? null;
  const sellForSort = useMemo(
    () =>
      sliceSellForSort && Object.keys(sliceSellForSort).length > 0
        ? new Map(Object.entries(sliceSellForSort))
        : selectedTeam.humanControlled
          ? buildExpectedSellValueByPlayerId(gameState)
          : null,
    [sliceSellForSort, gameState, selectedTeam.humanControlled],
  );
  const marktwertFuerSort = getRosterEntryDisplayMarketValue as UseTeamsRosterTableDerivationsInput["getRosterEntryDisplayMarketValue"];
  const getMwSortValue = useCallback(
    (row: SelectedRosterTableRow) =>
      resolveMwVkAnzeige({
        marketValue: marktwertFuerSort(row.entry, row.player),
        vkBrutto: sellForSort?.get((row.player as unknown as { id: string }).id)?.grossSalePrice,
        vkSichtbar: selectedTeam.humanControlled,
      }).zahl,
    [marktwertFuerSort, sellForSort, selectedTeam.humanControlled],
  );

  const rosterDerivations = useTeamsRosterTableDerivations({
    getMwSortValue,
    selectedRosterTableRows: selectedRosterTableRows as SelectedRosterTableRow[],
    selectedRosterSort: tableSorts?.selectedRoster,
    disciplines: gameState.disciplines,
    gameState,
    teamRosterFocusMode,
    getRosterEntryDisplayMarketValue:
      getRosterEntryDisplayMarketValue as UseTeamsRosterTableDerivationsInput["getRosterEntryDisplayMarketValue"],
    getRosterEntryDisplaySalary:
      getRosterEntryDisplaySalary as UseTeamsRosterTableDerivationsInput["getRosterEntryDisplaySalary"],
    // Bridges the strict RosterEntry/Player-based helper onto the looser row-shaped
    // signature this internal hook expects; the row's entry/player always carry the
    // fields the helper reads (salary, id, economy inputs) at runtime.
    getRosterEntrySalarySortValue: getRosterEntrySalarySortValue as unknown as UseTeamsRosterTableDerivationsInput["getRosterEntrySalarySortValue"],
    getRosterEntrySalaryDelta:
      getRosterEntrySalaryDelta as UseTeamsRosterTableDerivationsInput["getRosterEntrySalaryDelta"],
  });

  const selectedTeamsHistoryData = useMemo<TeamDetailDrawerData | null>(() => {
    if (teamsHydrationPhase !== "full") {
      return null;
    }
    if (!shouldBuildTeamsOverviewTable && !showExtendedTeamPanels) {
      return null;
    }
    return buildTeamDetailDrawerData(selectedTeam.teamId, "history-summary", currentAreaRanksByTeamId);
  }, [
    buildTeamDetailDrawerData,
    currentAreaRanksByTeamId,
    selectedTeam.teamId,
    shouldBuildTeamsOverviewTable,
    showExtendedTeamPanels,
    teamsHydrationPhase,
  ]);

  const teamEconomyTiles = useMemo(() => {
    const data = selectedTeamsHistoryData;
    if (!data) {
      return [];
    }
    return [
      {
        label: "Gehalt",
        value: data.salaryTotal != null ? formatMoney(data.salaryTotal) : "—",
        note: `${data.rosterSize} Spieler`,
        detail: "Gesamtgehaltsblock des aktiven Kaders",
        tone: "salary" as const,
      },
      {
        label: "Marktwert",
        value: data.marketValueTotal != null ? formatMoney(data.marketValueTotal) : "—",
        note: data.cash != null ? `Cash ${formatMoney(data.cash)}` : "—",
        detail: "Team-Marktwert und Liquidität",
        tone: "value" as const,
      },
    ];
  }, [formatMoney, selectedTeamsHistoryData]);

  const orderedDisciplines = useMemo(
    () => buildOrderedFoundationDisciplines(gameState.disciplines),
    [gameState.disciplines],
  );

  const contractDerivations = useTeamsContractDerivations({
    enabled: Boolean(shouldBuildTeamContracts),
    gameState,
    selectedTeam,
    showTeamContractPreviewRows,
    playerRatingsById,
  });

  const extendedPanelDerivations = useTeamsExtendedPanelDerivations({
    enabled: Boolean(showExtendedTeamPanels),
    gameState,
    selectedTeam,
    selectedTeamControl,
    aiTeams,
    playerRatingsById,
  });

  const { kaderPortraits, visibleTeamsViewColumns, visibleSelectedRosterColumns } = useTeamsPanelDerivations({
    showExtendedTeamPanels: Boolean(showExtendedTeamPanels),
    rosterPlayers,
    playerRatingsById,
    getRosterEntryDisplayMarketValue:
      getRosterEntryDisplayMarketValue as UseTeamsPanelDerivationsInput["getRosterEntryDisplayMarketValue"],
    tableColumnPreferences,
    isTableColumnVisible,
    getTablePinnedLeftIds,
    getTablePinnedRightIds,
    orderedDisciplines,
    showSelectedRosterPpsBreakdown,
    showTeamDisciplines,
  });

  /**
   * MERKLISTE — die Verdrahtung des Lesezeichens.
   *
   * KEIN NETZAUFRUF, und das ist Absicht: ein Lesezeichen ist keine Spielaktion, niemand sonst
   * muss darauf reagieren. Eine Route je Klick wuerde den gemeinsamen Koop-Spielstand bei jedem
   * Klick fortschreiben und dem Mitspieler eine neue Version unterschieben. Stattdessen aendert
   * die Ansicht den Spielstand lokal, und der vorhandene Autosave
   * (`use-foundation-persistence-actions.ts`) nimmt es beim naechsten Schreiben mit.
   *
   * DER BESITZER kommt aus `activeOwnerId` der Schale. Fehlt er (Solo ohne Anmeldung), fuehrt
   * `normalisiereMerklistenBesitzer` ihn auf den Standardbesitzer — dieselbe Zusammenfuehrung,
   * die verhindert, dass Teamansicht und Arena in zwei getrennte Listen schreiben.
   */
  const merklisteSetGameState = (panelProps as { setGameState?: unknown }).setGameState as
    | ((updater: (current: GameState) => GameState) => void)
    | undefined;
  const merklisteOwnerId = normalisiereMerklistenBesitzer(activeOwnerId);
  const gemerkteTeamIds = useMemo(
    () => leseGemerkteIds(gameState, merklisteOwnerId, "team"),
    [gameState, merklisteOwnerId],
  );
  const gemerkteSpielerIds = useMemo(
    () => leseGemerkteIds(gameState, merklisteOwnerId, "spieler"),
    [gameState, merklisteOwnerId],
  );
  const onToggleTeamMerken = useCallback(
    (teamId: string) => {
      merklisteSetGameState?.((current) =>
        schalteMerkliste({ gameState: current, ownerId: merklisteOwnerId, art: "team", id: teamId }).gameState,
      );
    },
    [merklisteSetGameState, merklisteOwnerId],
  );
  const onToggleSpielerMerken = useCallback(
    (playerId: string) => {
      merklisteSetGameState?.((current) =>
        schalteMerkliste({ gameState: current, ownerId: merklisteOwnerId, art: "spieler", id: playerId }).gameState,
      );
    },
    [merklisteSetGameState, merklisteOwnerId],
  );

  // "Neuer Look" Gate: nur für die Sub-Tabs "roster"/"portraits" — Verträge
  // und Transfer laufen weiterhin über das bestehende Panel. Flag aus =>
  // exakt der bisherige Render-Pfad (Zeilen darunter unverändert).
  if (selectedTeamDetailTab === "roster" || selectedTeamDetailTab === "portraits") {
    return (
      <FoundationTeamsNewLook
        selectedTeam={selectedTeam}
        gameState={gameState}
        sliceSellValueByPlayerId={(panelProps as { sliceSellValueByPlayerId?: FoundationTeamsNewLookProps["sliceSellValueByPlayerId"] }).sliceSellValueByPlayerId ?? null}
        selectedTeamDetailTab={selectedTeamDetailTab === "portraits" ? "portraits" : "roster"}
        onOpenSeason={onOpenSeason}
        gemerkteTeamIds={gemerkteTeamIds}
        onToggleTeamMerken={merklisteSetGameState ? onToggleTeamMerken : undefined}
        gemerkteSpielerIds={gemerkteSpielerIds}
        onToggleSpielerMerken={merklisteSetGameState ? onToggleSpielerMerken : undefined}
        sortedTeamsViewRows={sortedTeamsViewRows}
        selectedTeamsHistoryData={selectedTeamsHistoryData}
        fieldRaceRecentForm={
          panelProps.fieldRaceRecentForm as FoundationTeamsNewLookProps["fieldRaceRecentForm"]
        }
        fieldRacePlayedMatchdayCount={
          panelProps.fieldRacePlayedMatchdayCount as FoundationTeamsNewLookProps["fieldRacePlayedMatchdayCount"]
        }
        filteredSelectedRosterTableRows={
          rosterDerivations.filteredSelectedRosterTableRows as unknown as FoundationTeamsNewLookProps["filteredSelectedRosterTableRows"]
        }
        teamRosterFocusMode={teamRosterFocusMode}
        setTeamRosterFocusMode={panelProps.setTeamRosterFocusMode as FoundationTeamsNewLookProps["setTeamRosterFocusMode"]}
        teamRosterFocusOptions={
          rosterDerivations.teamRosterFocusOptions as FoundationTeamsNewLookProps["teamRosterFocusOptions"]
        }
        playerRatingsById={playerRatingsById}
        leaguePlayerHeatPools={panelProps.leaguePlayerHeatPools as FoundationTeamsNewLookProps["leaguePlayerHeatPools"]}
        openTeamProfileById={panelProps.openTeamProfileById as FoundationTeamsNewLookProps["openTeamProfileById"]}
        openPlayerDrawerById={panelProps.openPlayerDrawerById as FoundationTeamsNewLookProps["openPlayerDrawerById"]}
        scheduleActiveManagerTeam={
          panelProps.scheduleActiveManagerTeam as FoundationTeamsNewLookProps["scheduleActiveManagerTeam"]
        }
        getPlayerPortraitModel={panelProps.getPlayerPortraitModel as FoundationTeamsNewLookProps["getPlayerPortraitModel"]}
        getRosterEntryDisplayMarketValue={
          getRosterEntryDisplayMarketValue as FoundationTeamsNewLookProps["getRosterEntryDisplayMarketValue"]
        }
        getRosterEntryDisplaySalary={
          getRosterEntryDisplaySalary as FoundationTeamsNewLookProps["getRosterEntryDisplaySalary"]
        }
        getRosterEntryCurrentSeasonSalary={
          getRosterEntryCurrentSeasonSalary as FoundationTeamsNewLookProps["getRosterEntryCurrentSeasonSalary"]
        }
        getPlayerDisplayMarketValueDelta={
          panelProps.getPlayerDisplayMarketValueDelta as FoundationTeamsNewLookProps["getPlayerDisplayMarketValueDelta"]
        }
        getRosterEntrySalaryDelta={getRosterEntrySalaryDelta as FoundationTeamsNewLookProps["getRosterEntrySalaryDelta"]}
        formatMoney={formatMoney}
        formatDisplayMoney={panelProps.formatDisplayMoney as FoundationTeamsNewLookProps["formatDisplayMoney"]}
        selectedTeamRosterActionsAvailable={Boolean(panelProps.selectedTeamRosterActionsAvailable)}
        selectedTeamCanManage={Boolean(panelProps.selectedTeamCanManage)}
        selectedTeamRosterActionHint={
          panelProps.selectedTeamRosterActionHint as FoundationTeamsNewLookProps["selectedTeamRosterActionHint"]
        }
        marketSellBusy={panelProps.marketSellBusy ?? false}
        contractRenewalBusy={panelProps.contractRenewalBusy as FoundationTeamsNewLookProps["contractRenewalBusy"]}
        openMarketSellModal={panelProps.openMarketSellModal as FoundationTeamsNewLookProps["openMarketSellModal"]}
        openContractRenewalNegotiation={
          panelProps.openContractRenewalNegotiation as FoundationTeamsNewLookProps["openContractRenewalNegotiation"]
        }
        selectedTeamCaptainPlayerId={
          panelProps.selectedTeamCaptainPlayerId as FoundationTeamsNewLookProps["selectedTeamCaptainPlayerId"]
        }
        assignTeamCaptainForSelectedTeam={
          panelProps.assignTeamCaptainForSelectedTeam as FoundationTeamsNewLookProps["assignTeamCaptainForSelectedTeam"]
        }
        assignTeamCaptainBusy={
          panelProps.assignTeamCaptainBusy as FoundationTeamsNewLookProps["assignTeamCaptainBusy"]
        }
      />
    );
  }

  return (
    <FoundationTeamsDetailPanel
      {...panelProps}
      {...contractDerivations}
      {...extendedPanelDerivations}
      active
      gameState={gameState}
      selectedTeam={selectedTeam}
      shouldBuildTeamContracts={shouldBuildTeamContracts}
      showExtendedTeamPanels={showExtendedTeamPanels}
      selectedTeamDetailTab={selectedTeamDetailTab}
      tableSorts={tableSorts}
      selectedRosterTableRows={selectedRosterTableRows}
      teamRosterFocusMode={teamRosterFocusMode}
      getRosterEntryDisplayMarketValue={getRosterEntryDisplayMarketValue}
      getRosterEntryDisplaySalary={getRosterEntryDisplaySalary}
      getRosterEntryCurrentSeasonSalary={getRosterEntryCurrentSeasonSalary}
      getRosterEntrySalaryDelta={getRosterEntrySalaryDelta}
      formatMoney={formatMoney}
      teamsHydrationPhase={teamsHydrationPhase}
      sortedTeamsViewRows={sortedTeamsViewRows}
      teamHistoryPointRankMaps={teamHistoryPointRankMaps}
      sortedSelectedRosterTableRows={rosterDerivations.sortedSelectedRosterTableRows}
      filteredSelectedRosterTableRows={rosterDerivations.filteredSelectedRosterTableRows}
      teamRosterFocusOptions={rosterDerivations.teamRosterFocusOptions}
      selectedTeamsHistoryData={selectedTeamsHistoryData}
      teamEconomyTiles={teamEconomyTiles}
      kaderPortraits={kaderPortraits}
      visibleTeamsViewColumns={visibleTeamsViewColumns}
      visibleSelectedRosterColumns={visibleSelectedRosterColumns}
      getTeamsViewColumnTitle={getTeamsViewColumnTitle}
      getTeamAxisRankTooltip={getTeamAxisRankTooltip}
      playerRatingsById={playerRatingsById}
      selectedTeamControl={selectedTeamControl}
      showTeamDisciplines={showTeamDisciplines}
      showSelectedRosterPpsBreakdown={showSelectedRosterPpsBreakdown}
      showTeamContractPreviewRows={showTeamContractPreviewRows}
    />
  );
}
