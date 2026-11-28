import { useMemo } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import type { TeamOverviewSliceRow } from "@/lib/foundation/team-overview-slice";
import { buildStandingsTransferBalanceByTeamId } from "@/lib/season/transfer-standings-balance";
import {
  baueSaisonstandZeilen,
  type SeasonManagementFeed,
  type SeasonStandingsFeed,
} from "@/lib/foundation/tabs/saisonstand-zeilen-quelle";

export interface UseSeasonStandRowsInput {
  shouldBuildSeasonStandRows: boolean;
  /** Full rows (teams, home, season tabs). When false but stand rows are needed, cockpit gets lightweight rows. */
  shouldBuildFullSeasonStandRows: boolean;
  gameState: GameState;
  activeSaveId: string;
  seasonOverviewSeasonId: string;
  seasonStandingsFeed: SeasonStandingsFeed;
  seasonManagementFeed: SeasonManagementFeed;
  teamOverviewSlice: {
    enabled: boolean;
    rows: TeamOverviewSliceRow[];
    error: string | null;
    /** Saison, fuer die die Slice gebaut wurde (`scope.seasonId`); `null` solange keine geladen ist. */
    seasonId?: string | null;
  };
}

/**
 * Cross-tab season stand rows build chain (Strangler Phase 4.5).
 *
 * Consumer map:
 * | Output | Primary consumers |
 * |---|---|
 * | seasonStandRows | teams, homeV2, cockpit (lightweight), seasonV2, prize, matchdayArena, teamProfile, teamSettings, scoutingCenterV2, ppArea/ranks/diszis |
 *
 * Die Rechnung selbst steht in `lib/foundation/tabs/saisonstand-zeilen-quelle.ts` (`baueSaisonstandZeilen`):
 * Feed und Slice zaehlen nur fuer die Saison, fuer die sie gebaut wurden — sonst standen nach dem
 * Saisonwechsel die Archivpunkte der Vorsaison in der Tabelle der neuen (Chris, 28.11.).
 */

const KEINE_SLICE_ZEILEN: TeamOverviewSliceRow[] = [];

export function useSeasonStandRows(input: UseSeasonStandRowsInput): { seasonStandRows: TeamManagementSnapshotRow[] } {
  const {
    shouldBuildSeasonStandRows,
    shouldBuildFullSeasonStandRows,
    gameState,
    activeSaveId,
    seasonOverviewSeasonId,
    seasonStandingsFeed,
    seasonManagementFeed,
    teamOverviewSlice,
  } = input;

  const transferSummaryByTeamId = useMemo(() => {
    if (!shouldBuildSeasonStandRows || !shouldBuildFullSeasonStandRows) {
      return {};
    }

    const seasonId = seasonOverviewSeasonId ?? gameState.season.id;
    return buildStandingsTransferBalanceByTeamId(gameState, seasonId);
  }, [gameState, seasonOverviewSeasonId, shouldBuildFullSeasonStandRows, shouldBuildSeasonStandRows]);

  const gezeigteSaisonId = seasonOverviewSeasonId || gameState.season.id;
  // Eine Slice, die fuer eine andere Saison gebaut wurde (z. B. noch die der Vorsaison, waehrend die neue
  // laedt), traegt deren Punkte: dann lieber die leichten Zeilen aus dem gespeicherten Saisonstand.
  const sliceRows =
    teamOverviewSlice.seasonId == null || teamOverviewSlice.seasonId === gezeigteSaisonId ? teamOverviewSlice.rows : KEINE_SLICE_ZEILEN;

  const seasonStandRows = useMemo(() => {
    if (!shouldBuildSeasonStandRows) {
      return [];
    }
    return baueSaisonstandZeilen({
      gameState,
      activeSaveId,
      gezeigteSaisonId,
      seasonStandingsFeed,
      seasonManagementFeed,
      teamOverviewSlice: { enabled: teamOverviewSlice.enabled, rows: sliceRows, error: teamOverviewSlice.error },
      vollstaendig: shouldBuildFullSeasonStandRows,
      transferSummaryByTeamId,
    });
  }, [
    activeSaveId,
    gameState,
    gezeigteSaisonId,
    seasonManagementFeed,
    seasonStandingsFeed,
    shouldBuildFullSeasonStandRows,
    shouldBuildSeasonStandRows,
    sliceRows,
    teamOverviewSlice.enabled,
    teamOverviewSlice.error,
    transferSummaryByTeamId,
  ]);

  return { seasonStandRows };
}
