"use client";

import { useCallback, useMemo } from "react";

import { syncFoundationViewInUrl } from "@/lib/foundation/tabs/foundation-page-module-helpers";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import type { FoundationTeamsDetailPanelProps } from "@/app/foundation/teams-v2/FoundationTeamsDetailPanel";
import TeamModern, { type TeamModernProps, type TeamModernRow } from "@/app/foundation/team-modern/TeamModern";
import type { FoundationTeamsNewLookProps } from "@/app/foundation/teams-v2/FoundationTeamsNewLook";
import { buildExpectedSellValueByPlayerId } from "@/lib/market/transfermarkt-expected-sell-value";
import { resolveMwVkAnzeige } from "@/lib/foundation/teams-portrait-sell-value";
import type { GameState, Player, RosterEntry, Team, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { canOwnerManageTeam, getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import {
  leseGemerkteIds,
  normalisiereMerklistenBesitzer,
  schalteMerkliste,
} from "@/lib/merkliste/merkliste-service";
import { istFavorit, leseFavoritenIds, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import type { FoundationTableSortState } from "@/lib/foundation/foundation-table-sort";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import type { DisciplineRankRowInput } from "@/lib/foundation/tabs/teams-view-derivations";
import {
  resolveCurrentAreaRanksByTeamId,
  useTeamsHydrationPhase,
} from "@/lib/foundation/tabs/use-teams-view-derivations";
import type { TeamsRosterPlayerPair, UseTeamsPanelDerivationsInput } from "@/lib/foundation/tabs/use-teams-panel-derivations";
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
  | "selectedTeamDetailTab"
> & {
  activeView: string;
  /** Reiter der Team-Seite: Kader, Depth Chart (neu 28.11.), Verträge, Transfers; „portraits“ ist der alte Name von Kader. */
  selectedTeamDetailTab: "roster" | "depth" | "einsaetze" | "contracts" | "portraits" | "transfer" | "profile" | "kapitaen" | "liga";
  /** Team des Betrachters (`activeManagerTeamId`) — bestimmt den Scouting-Nebel der Team-Seite. */
  viewerTeamId?: string | null;
  setSelectedTeamDetailTab?: (tab: "roster" | "depth" | "einsaetze" | "contracts" | "portraits" | "transfer" | "profile" | "kapitaen" | "liga") => void;
  /** Ein Team aus der Liga-Uebersicht oeffnen: setzt das gewaehlte Team und den Reiter Kader. */
  onSelectTeam?: (teamId: string) => void;
  /** Sprung in Finanzen, Sponsor oder Marketing (Profil und Vertraege). */
  onOpenBereich?: (bereich: "finanzen" | "sponsor" | "marketing") => void;
  onOpenWeltkarte?: (ortId: string) => void;
  /** Sprung in den Transfermarkt. */
  onOpenMarkt?: () => void;
  /** Forderungen (O21): Trainingsmodus setzen / Trainingswunsch ablehnen, vorhandene Wege der Shell. */
  onTrainingModus?: TeamModernProps["onTrainingModus"];
  onForderungAblehnen?: TeamModernProps["onForderungAblehnen"];
  /** Sprung in die Ranks (Übersicht aller 32 Teams, Brotkrume der Team-Seite). */
  onOpenRanks?: () => void;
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
  assignTeamCaptainForSelectedTeam?: (playerId: string, rolle?: "kapitaen" | "vize") => void | Promise<void>;
  assignTeamCaptainBusy?: boolean;
  /**
   * Wer gerade spielt — Schluessel der Merkliste (Lesezeichen auf Teams und Spielern).
   *
   * MUSS DURCHGEREICHT WERDEN, und das ist keine Formalie: ohne dieses Feld faellt die
   * Normalisierung auf den Standardbesitzer zurueck, und im Koop schriebe Franky in Chris'
   * Liste. Nachgemessen war es beim Einbau tatsaechlich nicht dabei.
   */
  activeOwnerId?: string | null;
  freigabeAktion?: TeamModernProps["onFreigabe"];
  /** Fenster „Transferliste“ (22.12.). */
  openTransferliste?: (playerId: string) => void;
};

export type { FoundationTeamsViewHostProps };

export default function FoundationTeamsViewHost({
  activeView,
  selectedTeamId,
  selectedTeam,
  seasonStandRows,
  shouldBuildDisciplineRanks,
  disciplineRankRows,
  selectedRosterTableRows,
  teamRosterFocusMode,
  buildTeamDetailDrawerData,
  shouldBuildTeamContracts,
  showExtendedTeamPanels,
  selectedTeamDetailTab,
  tableSorts,
  gameState,
  getRosterEntryDisplayMarketValue,
  getRosterEntryDisplaySalary,
  getRosterEntrySalarySortValue,
  getRosterEntrySalaryDelta,
  playerRatingsById,
  selectedTeamControl,
  activeOwnerId,
  viewerTeamId,
  setSelectedTeamDetailTab,
  onOpenRanks,
  onSelectTeam,
  onOpenBereich,
  onOpenWeltkarte,
  onOpenMarkt,
  onTrainingModus,
  onForderungAblehnen,
  freigabeAktion,
  openTransferliste,
  ...panelProps
}: FoundationTeamsViewHostProps) {
  const { teamsHydrationPhase } = useTeamsHydrationPhase({
    activeView,
    selectedTeamId,
    // Der Depth Chart braucht dieselben Ableitungen wie der Kader.
    selectedTeamDetailTab: (selectedTeamDetailTab === "contracts" || selectedTeamDetailTab === "portraits" ? selectedTeamDetailTab : "roster") as "roster" | "contracts" | "portraits",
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
        vkSichtbar: false,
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

  /*
   * MEIN TEAM (29.11.): das Team, das der angemeldete Manager steuert. Der Scouting-Nebel und das „du“ der Liga-Uebersicht
   * haengen daran, NICHT am gewaehlten Team: `viewerTeamId` ist das gewaehlte Team (Picker „Aktives Team“) und waere beim Blick auf
   * ein fremdes Team dieses selbst, dessen Spieler dann als „eigener Kader“ voll offen stuenden.
   */
  const meinTeamId = useMemo(() => {
    if (selectedTeam.teamId === viewerTeamId && (panelProps as { selectedTeamCanManage?: boolean }).selectedTeamCanManage) return selectedTeam.teamId;
    const eigenes = gameState.teams.find((t) => canOwnerManageTeam(getTeamControlSettings(gameState, t.teamId), activeOwnerId ?? undefined));
    return eigenes?.teamId ?? null;
  }, [gameState, selectedTeam.teamId, viewerTeamId, activeOwnerId, panelProps]);

  /* Reiter Profil: die Teamdaten (Historie, Beziehungen, Kapitaen, GM) werden nur gebaut, solange der Reiter offen ist. */
  const profilData = useMemo<TeamDetailDrawerData | null>(() => {
    if (selectedTeamDetailTab !== "profile" || teamsHydrationPhase !== "full") return null;
    return buildTeamDetailDrawerData(selectedTeam.teamId, "full", currentAreaRanksByTeamId);
  }, [buildTeamDetailDrawerData, currentAreaRanksByTeamId, selectedTeam.teamId, selectedTeamDetailTab, teamsHydrationPhase]);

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
    () => leseFavoritenIds(gameState, { teamId: meinTeamId, ownerId: merklisteOwnerId }),
    [gameState, meinTeamId, merklisteOwnerId],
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
      const sicht = { teamId: meinTeamId, ownerId: merklisteOwnerId };
      merklisteSetGameState?.((current) =>
        setzeFavorit({ ...sicht, gameState: current, playerId, an: !istFavorit(current, sicht, playerId) }),
      );
    },
    [merklisteSetGameState, meinTeamId, merklisteOwnerId],
  );

  // TEAM-SEITE (28.11./29.11.): Kader, Depth Chart, Verträge, Transfers, Profil und die Liga-Uebersicht sind NEU gebaut (`TeamModern`);
  // die alten Ansichten (`FoundationTeamsDetailPanel`, `TeamProfileNewLook`) haengen nicht mehr im Pfad.
  const teamTab = selectedTeamDetailTab;

  return (
    <TeamModern
      selectedTeam={selectedTeam}
      gameState={gameState}
      viewerTeamId={viewerTeamId ?? null}
      tab={teamTab}
      onTab={(next) => {
        setSelectedTeamDetailTab?.(next);
        // Reiter in die URL (Fehlerklasse 9): Link und Neuladen landen auf demselben Reiter.
        syncFoundationViewInUrl("teams", next);
      }}
      rows={rosterDerivations.sortedSelectedRosterTableRows as unknown as TeamModernRow[]}
      sliceSellValueByPlayerId={
        (panelProps as { sliceSellValueByPlayerId?: FoundationTeamsNewLookProps["sliceSellValueByPlayerId"] }).sliceSellValueByPlayerId ?? null
      }
      playerRatingsById={playerRatingsById}
      leaguePlayerHeatPools={panelProps.leaguePlayerHeatPools as TeamModernProps["leaguePlayerHeatPools"]}
      getPlayerPortraitModel={panelProps.getPlayerPortraitModel as TeamModernProps["getPlayerPortraitModel"]}
      getRosterEntryDisplayMarketValue={getRosterEntryDisplayMarketValue as TeamModernProps["getRosterEntryDisplayMarketValue"]}
      getRosterEntryDisplaySalary={getRosterEntryDisplaySalary as TeamModernProps["getRosterEntryDisplaySalary"]}
      selectedTeamRosterActionsAvailable={Boolean(panelProps.selectedTeamRosterActionsAvailable)}
      selectedTeamReadOnly={Boolean(panelProps.isReadOnlyMode)}
      selectedTeamCanManage={Boolean(panelProps.selectedTeamCanManage)}
      selectedTeamRosterActionHint={(panelProps.selectedTeamRosterActionHint as string | null | undefined) ?? null}
      marketSellBusy={panelProps.marketSellBusy ?? false}
      contractRenewalBusy={(panelProps.contractRenewalBusy as string | null | undefined) ?? null}
      openMarketSellModal={panelProps.openMarketSellModal as TeamModernProps["openMarketSellModal"]}
      openTransferliste={openTransferliste}
      openContractRenewalNegotiation={panelProps.openContractRenewalNegotiation as TeamModernProps["openContractRenewalNegotiation"]}
      onFreigabe={freigabeAktion}
      openPlayerDrawerById={panelProps.openPlayerDrawerById as TeamModernProps["openPlayerDrawerById"]}
      openTeamProfileById={panelProps.openTeamProfileById as TeamModernProps["openTeamProfileById"]}
      onOpenRanks={onOpenRanks}
      selectedTeamCaptainPlayerId={panelProps.selectedTeamCaptainPlayerId as TeamModernProps["selectedTeamCaptainPlayerId"]}
      assignTeamCaptainForSelectedTeam={panelProps.assignTeamCaptainForSelectedTeam as TeamModernProps["assignTeamCaptainForSelectedTeam"]}
      assignTeamCaptainBusy={panelProps.assignTeamCaptainBusy as TeamModernProps["assignTeamCaptainBusy"]}
      gemerkteSpielerIds={gemerkteSpielerIds}
      onToggleSpielerMerken={merklisteSetGameState ? onToggleSpielerMerken : undefined}
      teamGemerkt={gemerkteTeamIds.has(selectedTeam.teamId)}
      onToggleTeamMerken={merklisteSetGameState ? () => onToggleTeamMerken(selectedTeam.teamId) : undefined}
      profilData={profilData}
      seasonStandRows={seasonStandRows}
      selectedTeamControl={selectedTeamControl ?? null}
      onSelectTeam={onSelectTeam}
      onOpenBereich={onOpenBereich}
      onOpenWeltkarte={onOpenWeltkarte}
      onOpenMarkt={onOpenMarkt}
      onTrainingModus={onTrainingModus}
      onForderungAblehnen={onForderungAblehnen}
      aufloesungen={panelProps.contractDissolutionOffers as TeamModernProps["aufloesungen"]}
      aufloesungBeschaeftigt={(panelProps.contractDissolutionBusyPlayerId as string | null | undefined) ?? null}
      onAufloesungEntscheiden={panelProps.onDecideContractDissolution as TeamModernProps["onAufloesungEntscheiden"]}
      meinTeamId={meinTeamId}
      viewerOwnerId={activeOwnerId ?? null}
    />
  );
}
