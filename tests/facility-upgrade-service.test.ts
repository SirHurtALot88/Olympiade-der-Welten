import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { GameState, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import {
  applyFacilityUpgrade,
  previewFacilityUpgrade,
} from "@/lib/facilities/facility-upgrade-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

function baseGameState(input?: {
  cash?: number;
  teamFacilities?: GameState["seasonState"]["teamFacilities"];
}): GameState {
  return {
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: 1, matchdayIds: ["matchday-1"] },
    seasonState: { seasonId: "season-1", schedule: [], standings: {}, teamFacilities: input?.teamFacilities },
    matchdayState: { matchdayId: "matchday-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [
      {
        teamId: "team-1",
        shortCode: "T-O",
        name: "Team One",
        budget: input?.cash ?? 100,
        cash: input?.cash ?? 100,
        identityId: "identity-1",
        humanControlled: true,
        rosterLimit: 12,
      },
    ],
    teamIdentities: [],
    players: [],
    disciplines: [],
    rosters: [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: {
      mappingSource: "test",
      teamSource: "test",
      generatedAt: "2026-06-11T00:00:00.000Z",
      processedMappingRows: 0,
      importedPlayerCount: 0,
      matchedRosterCount: 0,
      teamCount: 1,
      unmappedPlayers: [],
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      warnings: [],
    },
  };
}

function save(input?: {
  cash?: number;
  status?: PersistedSaveGame["status"];
  teamFacilities?: GameState["seasonState"]["teamFacilities"];
}): PersistedSaveGame {
  return {
    saveId: "save-1",
    name: "Test Save",
    status: input?.status ?? "active",
    createdAt: "2026-06-11T00:00:00.000Z",
    updatedAt: "2026-06-11T00:00:00.000Z",
    gameState: baseGameState({ cash: input?.cash, teamFacilities: input?.teamFacilities }),
  };
}

function facilities(entries: TeamFacilityCollection["facilities"]): TeamFacilityCollection {
  return { facilities: entries };
}

function persistenceMock(sourceSave: PersistedSaveGame) {
  const saveSingleplayerState = vi.fn((saveId: string, gameState: GameState) => ({
    ...sourceSave,
    saveId,
    gameState,
  }));

  return {
    persistence: {
      saveSingleplayerState,
    } as unknown as PersistenceService,
    saveSingleplayerState,
  };
}

// Diese Tests pruefen den Ausbau OHNE Bauzeit (Rueckweg OLY_BAUZEIT=alt, sofort fertig). Die Bauzeit steht in tests/gebaeude-bauzeit.test.ts.
let bauzeitMerker: string | undefined;
beforeAll(() => {
  bauzeitMerker = process.env.OLY_BAUZEIT;
  process.env.OLY_BAUZEIT = "alt";
});
afterAll(() => {
  if (bauzeitMerker === undefined) delete process.env.OLY_BAUZEIT;
  else process.env.OLY_BAUZEIT = bauzeitMerker;
});

describe("facility upgrade service", () => {
  it("previews level 0 to 1 with costs, upkeep, cash and confirm token", () => {
    const preview = previewFacilityUpgrade(save(), "team-1", "training_center");

    expect(preview.ok).toBe(true);
    expect(preview.currentLevel).toBe(0);
    expect(preview.nextLevel).toBe(1);
    expect(preview.upgradeCost).toBe(8);
    expect(preview.currentUpkeep).toBe(0);
    expect(preview.newUpkeep).toBe(0.8);
    expect(preview.warnings).not.toContain("income_source_missing");
    expect(preview.cashBefore).toBe(100);
    expect(preview.cashAfter).toBe(92);
    expect(preview.confirmToken).toEqual(expect.any(String));
  });

  it("does not warn income_source_missing for non-income facilities like recovery_center", () => {
    const preview = previewFacilityUpgrade(save(), "team-1", "recovery_center");

    expect(preview.ok).toBe(true);
    expect(preview.warnings).not.toContain("income_source_missing");
  });

  it("blocks preview when cash is insufficient", () => {
    const preview = previewFacilityUpgrade(save({ cash: 3 }), "team-1", "arena_upgrade");

    expect(preview.ok).toBe(false);
    expect(preview.blockingReasons).toContain("insufficient_cash");
    expect(preview.confirmToken).toBeNull();
  });

  it("blocks apply without confirm token", () => {
    const sourceSave = save();
    const { persistence, saveSingleplayerState } = persistenceMock(sourceSave);

    const result = applyFacilityUpgrade(sourceSave, "team-1", "training_center", null, null, persistence);

    expect(result.applied).toBe(false);
    expect(result.blockingReasons).toContain("confirm_token_required");
    expect(saveSingleplayerState).not.toHaveBeenCalled();
  });

  it("blocks stale previews when the confirm token no longer matches", () => {
    const sourceSave = save();
    const preview = previewFacilityUpgrade(sourceSave, "team-1", "training_center");
    const changedSave = save({ cash: 99 });
    const { persistence, saveSingleplayerState } = persistenceMock(changedSave);

    const result = applyFacilityUpgrade(changedSave, "team-1", "training_center", preview.confirmToken, null, persistence);

    expect(result.applied).toBe(false);
    expect(result.blockingReasons).toContain("facility_upgrade_preview_stale");
    expect(saveSingleplayerState).not.toHaveBeenCalled();
  });

  it("deducts cash, increases level, increases upkeep forecast and writes a facility event", () => {
    const sourceSave = save();
    const preview = previewFacilityUpgrade(sourceSave, "team-1", "training_center");
    const { persistence, saveSingleplayerState } = persistenceMock(sourceSave);

    const result = applyFacilityUpgrade(
      sourceSave,
      "team-1",
      "training_center",
      preview.confirmToken,
      null,
      persistence,
    );
    const savedState = saveSingleplayerState.mock.calls[0]?.[1];

    expect(result.applied).toBe(true);
    expect(result.facilityEventId).toEqual(expect.stringMatching(/^facility-event-/));
    expect(preview.newUpkeep).toBeGreaterThan(preview.currentUpkeep);
    if (!savedState) throw new Error("Expected facility apply to persist the next game state.");
    expect(savedState.teams.find((team) => team.teamId === "team-1")?.cash).toBe(92);
    expect(savedState.seasonState.teamFacilities?.["team-1"].facilities.training_center).toMatchObject({
      level: 1,
      enabled: true,
      disabledReason: undefined,
      conditionPct: 100,
    });
    expect(savedState.seasonState.facilityEvents?.[0]).toMatchObject({
      eventId: result.facilityEventId,
      seasonId: "season-1",
      teamId: "team-1",
      facilityId: "training_center",
      previousLevel: 0,
      nextLevel: 1,
      cost: 8,
      source: "manual_facility_upgrade",
      previousConditionPct: 100,
      nextConditionPct: 100,
    });
  });

  it("restores worn facilities to full condition when upgrading", () => {
    const sourceSave = save({
      teamFacilities: {
        "team-1": facilities({
          training_center: { level: 1, enabled: true, conditionPct: 42 },
        }),
      },
    });
    const preview = previewFacilityUpgrade(sourceSave, "team-1", "training_center");
    const { persistence, saveSingleplayerState } = persistenceMock(sourceSave);

    const result = applyFacilityUpgrade(sourceSave, "team-1", "training_center", preview.confirmToken, null, persistence);
    const savedState = saveSingleplayerState.mock.calls[0]?.[1];

    expect(result.applied).toBe(true);
    if (!savedState) throw new Error("Expected facility apply to persist the next game state.");
    expect(savedState.seasonState.teamFacilities?.["team-1"].facilities.training_center).toMatchObject({
      level: 2,
      conditionPct: 100,
    });
    expect(savedState.seasonState.facilityEvents?.[0]).toMatchObject({
      previousConditionPct: 42,
      nextConditionPct: 100,
    });
  });

  it("downgrades a facility, repairs it and refunds 25 percent of the removed level cost", () => {
    const sourceSave = save({
      teamFacilities: {
        "team-1": facilities({
          training_center: { level: 2, enabled: true, conditionPct: 35 },
        }),
      },
    });
    const preview = previewFacilityUpgrade(sourceSave, "team-1", "training_center", null, "downgrade");
    const { persistence, saveSingleplayerState } = persistenceMock(sourceSave);

    expect(preview.ok).toBe(true);
    expect(preview.action).toBe("downgrade");
    expect(preview.currentLevel).toBe(2);
    expect(preview.nextLevel).toBe(1);
    expect(preview.refundAmount).toBe(3.75);
    expect(preview.cashAfter).toBe(103.75);
    expect(preview.newUpkeep).toBeLessThan(preview.currentUpkeep);

    const result = applyFacilityUpgrade(
      sourceSave,
      "team-1",
      "training_center",
      preview.confirmToken,
      null,
      "downgrade",
      persistence,
    );
    const savedState = saveSingleplayerState.mock.calls[0]?.[1];

    expect(result.applied).toBe(true);
    if (!savedState) throw new Error("Expected facility downgrade to persist the next game state.");
    expect(savedState.teams.find((team) => team.teamId === "team-1")?.cash).toBe(103.75);
    expect(savedState.seasonState.teamFacilities?.["team-1"].facilities.training_center).toMatchObject({
      level: 1,
      enabled: true,
      conditionPct: 100,
    });
    expect(savedState.seasonState.facilityEvents?.[0]).toMatchObject({
      facilityId: "training_center",
      previousLevel: 2,
      nextLevel: 1,
      cost: -3.75,
      source: "manual_facility_downgrade",
      previousConditionPct: 35,
      nextConditionPct: 100,
    });
  });

  it("BEHAVIOR FIX: blocks upgrading a disabled/broken facility instead of resetting its level (no data loss)", () => {
    // previewFacilityUpgrade must derive currentLevel from the STORED level, not getFacilityLevel()
    // (which returns 0 for a disabled/broken facility) — otherwise an upgrade attempt on a broken
    // L5 facility would silently reset it down to L1. Instead, the facility_disabled blocker fires
    // and the caller is pointed at repair instead.
    const sourceSave = save({
      teamFacilities: {
        "team-1": facilities({
          training_center: { level: 5, enabled: false, disabledReason: "facility_condition_broken", conditionPct: 0 },
        }),
      },
    });

    const preview = previewFacilityUpgrade(sourceSave, "team-1", "training_center", null, "upgrade");

    expect(preview.ok).toBe(false);
    expect(preview.blockingReasons).toContain("facility_disabled");
    expect(preview.currentLevel).toBe(5);
    expect(preview.nextLevel).not.toBe(1);
  });

  it("requires a Specialist Wing variant for the first upgrade", () => {
    const preview = previewFacilityUpgrade(save(), "team-1", "specialist_wing");

    expect(preview.ok).toBe(false);
    expect(preview.blockingReasons).toContain("specialist_wing_variant_required");
  });

  it("keeps the active Specialist Wing variant and blocks switching it later", () => {
    const sourceSave = save({
      teamFacilities: {
        "team-1": facilities({
          specialist_wing: { level: 1, enabled: true, activeVariant: "power_gym" },
        }),
      },
    });

    const preview = previewFacilityUpgrade(sourceSave, "team-1", "specialist_wing", "agility_track");

    expect(preview.ok).toBe(false);
    expect(preview.facility?.variant).toBe("power_gym");
    expect(preview.blockingReasons).toContain("specialist_wing_variant_switch_not_supported");
  });

  it("keeps service source free from Prisma write paths", async () => {
    const source = await import("node:fs/promises").then((fs) =>
      fs.readFile(
        path.join(process.cwd(), "lib/facilities/facility-upgrade-service.ts"),
        "utf8",
      ),
    );

    expect(source).not.toMatch(/PrismaClient|@prisma\/client|prisma\./);
    expect(source).toContain("saveSingleplayerState");
  });
});
