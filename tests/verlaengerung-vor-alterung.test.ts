import { describe, expect, it, vi } from "vitest";

/**
 * VERLAENGERUNG VOR DER ALTERUNG (22.12., Testlauf C): wer nach dem letzten Spieltag und VOR dem Vertrags-Tick verlaengert, verlor ein Jahr —
 * eine Verlaengerung um 1 Saison war ganz weg. Regel: sie gilt so viele Saisons, wie gewaehlt wurden; die Alterung fasst sie nicht an.
 */
import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import {
  applyContractRenewalAction,
  computeSeasonEndContractTick,
  previewContractRenewalAction,
  previewSeasonEndContracts,
} from "@/lib/contracts/contract-renewal-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

function createTeam(partial?: Partial<Team>): Team {
  return {
    teamId: partial?.teamId ?? "A-A",
    shortCode: partial?.shortCode ?? "A-A",
    name: partial?.name ?? "Armageddon Aftermath",
    budget: partial?.budget ?? 100,
    cash: partial?.cash ?? 100,
    identityId: partial?.identityId ?? "A-A",
    humanControlled: partial?.humanControlled ?? false,
    rosterLimit: partial?.rosterLimit ?? 12,
    logoPath: partial?.logoPath ?? null,
  };
}

function createPlayer(id: string, partial?: Partial<Player>): Player {
  return {
    id,
    name: partial?.name ?? id,
    rating: partial?.rating ?? 70,
    marketValue: partial?.marketValue ?? 45,
    salaryDemand: partial?.salaryDemand ?? 7,
    displayMarketValue: partial?.displayMarketValue ?? partial?.marketValue ?? 45,
    displaySalary: partial?.displaySalary ?? partial?.salaryDemand ?? 7,
    cost: partial?.cost,
    upkeepBase: partial?.upkeepBase,
    className: partial?.className ?? "Hero",
    race: partial?.race ?? "Human",
    alignment: partial?.alignment ?? "N",
    gender: partial?.gender ?? "f",
    referenceClass: partial?.referenceClass ?? null,
    imageSource: partial?.imageSource ?? null,
    bracketLabel: partial?.bracketLabel ?? null,
    subclasses: partial?.subclasses ?? [],
    traitsPositive: partial?.traitsPositive ?? [],
    traitsNegative: partial?.traitsNegative ?? [],
    coreStats: partial?.coreStats ?? { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: partial?.preferredDisciplineIds ?? [],
    disciplineRatings: partial?.disciplineRatings ?? { climb: 70, chess: 65 },
    disciplineTierCounts:
      partial?.disciplineTierCounts ?? {
        above20: 2,
        above40: 2,
        above60: 2,
        above80: 0,
      },
    flavorEn: partial?.flavorEn ?? "",
    flavorDe: partial?.flavorDe ?? "",
    fatigue: partial?.fatigue ?? 0,
    form: partial?.form ?? 0,
    potential: partial?.potential ?? 0,
    portraitPath: partial?.portraitPath ?? null,
    portraitUrl: partial?.portraitUrl ?? null,
    attributeSheetStats: partial?.attributeSheetStats,
    attributeSheetRatings: partial?.attributeSheetRatings,
    currentXP: partial?.currentXP,
    spentXP: partial?.spentXP,
    lifetimeXP: partial?.lifetimeXP,
  };
}

function createRosterEntry(playerId: string, partial?: Partial<RosterEntry>): RosterEntry {
  return {
    id: partial?.id ?? `roster:${partial?.teamId ?? "A-A"}:${playerId}`,
    teamId: partial?.teamId ?? "A-A",
    playerId,
    contractLength: partial?.contractLength ?? 2,
    contractStatus: partial?.contractStatus,
    salary: partial?.salary ?? 7,
    upkeep: partial?.upkeep ?? partial?.salary ?? 7,
    purchasePrice: partial?.purchasePrice ?? 45,
    currentValue: partial?.currentValue ?? 45,
    joinedSeasonId: partial?.joinedSeasonId ?? "season-1",
    contractEndSeasonNumber: partial?.contractEndSeasonNumber,
  };
}

function createGameState(input?: {
  teams?: Team[];
  players?: Player[];
  rosters?: RosterEntry[];
}): GameState {
  const teams = input?.teams ?? [createTeam()];
  return {
    gamePhase: "season_end_management",
    season: {
      id: "season-2",
      name: "Season 2",
      year: 2026,
      currentMatchday: 10,
      matchdayIds: ["matchday-1"],
    },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: Object.fromEntries(teams.map((team) => [team.teamId, { points: 0 }])),
      teamControlSettings: Object.fromEntries(
        teams.map((team) => [
          team.teamId,
          {
            teamId: team.teamId,
            controlMode: team.humanControlled ? "manual" : "ai",
            ownerId: team.humanControlled ? "user_local" : "ai",
            ownerSlot: team.humanControlled ? "user" : "ai",
            displayLabel: team.shortCode,
            aiLineupPreviewEnabled: !team.humanControlled,
            aiLineupApplyEnabled: false,
            aiLineupAutoApplyEnabled: false,
            aiTransferPreviewEnabled: !team.humanControlled,
            aiTransferAutoApplyEnabled: false,
            aiSellPreviewEnabled: !team.humanControlled,
            aiSellAutoApplyEnabled: false,
          },
        ]),
      ),
    },
    matchdayState: {
      matchdayId: "matchday-1",
      status: "resolved",
      pendingTeamIds: [],
      resolvedFixtureIds: [],
    },
    teams,
    teamIdentities: [],
    players: input?.players ?? [],
    disciplines: [],
    rosters: input?.rosters ?? [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerProgressionEvents: [],
    logs: [],
    mappingReport: {
      mappingSource: "",
      teamSource: "",
      generatedAt: "",
      processedMappingRows: 0,
      importedPlayerCount: input?.players?.length ?? 0,
      matchedRosterCount: input?.rosters?.length ?? 0,
      teamCount: teams.length,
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

function createSave(gameState: GameState): PersistedSaveGame {
  return { saveId: "vor-alterung", name: "t", status: "active", createdAt: "", updatedAt: "", gameState };
}

/** Saison 2 ist durchgespielt. `season_completed` = vor der Alterung. */
function stand(manuell: boolean, eintrag: Partial<RosterEntry>, phase: GameState["gamePhase"] = "season_completed") {
  const gameState = createGameState({
    teams: [createTeam({ humanControlled: manuell, cash: 200, budget: 200 })],
    players: [createPlayer("p1")],
    rosters: [createRosterEntry("p1", { salary: 6, ...eintrag })],
  });
  return createSave({ ...gameState, gamePhase: phase });
}

function verlaengere(save: PersistedSaveGame, laufzeit: number, source: "manual_contract_renewal" | "ai_contract_renewal") {
  const persistence = { saveSingleplayerState: vi.fn() } as unknown as PersistenceService;
  const eingabe = { save, teamId: "A-A", playerId: "p1", action: "renew" as const, contractLength: laufzeit, offeredSalary: 8 };
  const vorschau = previewContractRenewalAction(eingabe);
  const ergebnis = applyContractRenewalAction({ ...eingabe, confirmToken: vorschau.confirmToken, persistence, source });
  expect(ergebnis.blockingReasons).toEqual([]);
  return createSave(vi.mocked(persistence.saveSingleplayerState).mock.calls[0]![1]);
}

const eintragVon = (gameState: GameState) => gameState.rosters.find((entry) => entry.playerId === "p1")!;

describe("Verlaengerung im Saisonende-Fenster gilt so viele Saisons wie gewaehlt", () => {
  for (const laufzeit of [1, 2, 3, 4]) {
    for (const [wer, manuell, source] of [
      ["Mensch", true, "manual_contract_renewal"],
      ["KI", false, "ai_contract_renewal"],
    ] as const) {
      it(`${wer}, ${laufzeit} Saison(en), VOR der Alterung: nichts wird abgezogen`, () => {
        const unterschrieben = verlaengere(stand(manuell, { contractLength: 1, contractEndSeasonNumber: 2 }), laufzeit, source);
        const vorher = eintragVon(unterschrieben.gameState);
        expect(vorher.contractLength).toBe(laufzeit);

        // Die Vorschau der Alterung nennt dieselbe Zahl, die danach im Spielstand steht.
        const zeile = previewSeasonEndContracts(unterschrieben).rows[0]!;
        expect(zeile.lengthAfterTick).toBe(laufzeit);

        const nachher = eintragVon(computeSeasonEndContractTick(unterschrieben).gameState);
        expect(nachher.contractLength).toBe(laufzeit);
        expect(nachher.contractEndSeasonNumber).toBe(2 + laufzeit);
        expect(nachher.contractStatus).toBe("active");
        expect(nachher.salary).toBe(vorher.salary);
        expect(nachher.yearlySalarySchedule).toHaveLength(laufzeit);
      });
    }

    it(`Mensch, ${laufzeit} Saison(en), NACH der Alterung: dasselbe Ergebnis`, () => {
      const gealtert = computeSeasonEndContractTick(stand(true, { contractLength: 1, contractEndSeasonNumber: 2 })).gameState;
      expect(eintragVon(gealtert).contractStatus).toBe("renewal_pending");
      const danach = verlaengere(createSave({ ...gealtert, gamePhase: "season_end_management" }), laufzeit, "manual_contract_renewal");
      expect(eintragVon(danach.gameState).contractLength).toBe(laufzeit);
      expect(eintragVon(danach.gameState).contractEndSeasonNumber).toBe(2 + laufzeit);
      // Ein zweiter Tick in derselben Saison bleibt ein Nichtstun.
      expect(eintragVon(computeSeasonEndContractTick(danach).gameState).contractLength).toBe(laufzeit);
    });
  }

  it("die KI-Verlaengerung der Alterung selbst gibt die volle Laufzeit", () => {
    const tick = computeSeasonEndContractTick(stand(false, { contractLength: 1, contractEndSeasonNumber: 2 }));
    const eintrag = eintragVon(tick.gameState);
    expect(tick.renewedPlayers).toBe(1);
    expect(eintrag.contractEndSeasonNumber).toBe(2 + eintrag.contractLength);
  });

  it("normal weiterlaufende Vertraege altern wie bisher um eine Saison", () => {
    const tick = computeSeasonEndContractTick(stand(true, { contractLength: 3, contractEndSeasonNumber: 4 }));
    expect(eintragVon(tick.gameState).contractLength).toBe(2);
    expect(eintragVon(tick.gameState).contractEndSeasonNumber).toBe(4);
  });

  it("ein frueher schon verkuerzter Vertrag (Ereignis einer alten Saison) wird nicht umgeschrieben, er altert normal", () => {
    const save = stand(true, { contractLength: 2, contractEndSeasonNumber: 4 });
    save.gameState.seasonState.contractEvents = [
      { eventId: "alt", seasonId: "season-1", teamId: "A-A", playerId: "p1", eventType: "contract_renewed", oldSalary: 6, newSalary: 8, oldLength: 1, newLength: 2, source: "manual_contract_renewal", timestamp: "" },
    ];
    expect(eintragVon(computeSeasonEndContractTick(save).gameState).contractLength).toBe(1);
  });

  it("eine Verlaengerung mitten in der Saison zaehlt die laufende mit und altert normal", () => {
    const save = stand(true, { contractLength: 3, contractEndSeasonNumber: 4 });
    save.gameState.seasonState.contractEvents = [
      { eventId: "mitte", seasonId: "season-2", teamId: "A-A", playerId: "p1", eventType: "contract_renewed", oldSalary: 6, newSalary: 8, oldLength: 1, newLength: 3, source: "manual_contract_renewal", timestamp: "" },
    ];
    expect(eintragVon(computeSeasonEndContractTick(save).gameState).contractLength).toBe(2);
  });
});
