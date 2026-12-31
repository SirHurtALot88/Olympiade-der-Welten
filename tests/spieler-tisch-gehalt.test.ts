import { describe, expect, it } from "vitest";

process.env.OLY_GELD_KREISLAUF = "alt";

import { GEHALTS_NACHGEBEN, gehaltsGespraechAnsicht, gehaltsGespraechBieten, gehaltsSchwelleFuer, nachEinigung } from "@/lib/contracts/spieler-tisch-gehalt";
import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { beantworteEreignis } from "@/lib/ereignisse/anwenden";
import { ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import { stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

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

const brief = {
  id: "brief-1",
  katalogNr: "S91",
  seasonId: "season-2",
  teamId: "A-A",
  spielerId: "p1",
  spieltag: 1,
  ebene: "spieler",
  art: "brief",
  absender: "kabine",
  titel: "p1 will reden",
  beschwerde: { grund: "gehalt", vergleichId: "p2", stark: false },
  standardOptionId: "lassen",
  optionen: [
    {
      id: "gehalt",
      label: "Gehalt verhandeln",
      detail: "",
      reaktion: { id: "r-einig", text: "Abgemacht." },
      folgen: [{ art: "gehalt", spielerId: "p1", wer: "p1", alt: 4, neu: 8, satz: "" }],
    },
    { id: "nein", label: "Nein sagen", detail: "", folgen: [], reaktionGeplatzt: { id: "r-platzt", text: "So nicht." } },
  ],
} as unknown as EreignisEintrag;

function save(): PersistedSaveGame {
  const stand = createGameState({
    teams: [createTeam({ humanControlled: true })],
    players: [createPlayer("p1"), createPlayer("p2")],
    rosters: [createRosterEntry("p1", { salary: 4 }), createRosterEntry("p2", { salary: 8 })],
  });
  const gameState = mitEreignisBuch(stempleMenschenRegelNeuesSpiel({ ...stand, gamePhase: "season_active" }), [brief]);
  return { saveId: "s", name: "s", status: "active", gameState } as unknown as PersistedSaveGame;
}

const eingabe = (s: PersistedSaveGame) => ({ save: s, teamId: "A-A", eintragId: "brief-1" });
const gehaltVon = (g: GameState) => g.rosters.find((r) => r.playerId === "p1")!.salary;
const eintragVon = (g: GameState) => ereignisEintraege(g).find((e) => e.id === "brief-1")!;

describe("Gehalt aus dem Gespräch am Tisch", () => {
  it("verlangt am Anfang seinen Wunsch und lässt Laufzeit und Klauseln weg", () => {
    const a = gehaltsGespraechAnsicht(eingabe(save()));
    expect(a.ok && a.daten).toMatchObject({ offen: true, verlangt: 8, heute: 4, laufzeiten: [], vertragsPunkte: null });
  });

  it("zahlt beim vollen Wunsch genau den Wunsch, Vertragslänge bleibt", () => {
    const e = gehaltsGespraechBieten(eingabe(save()));
    if (!e.ok) throw new Error(e.grund);
    expect(e.antwort).toBe("zusage");
    expect(gehaltVon(e.gameState)).toBe(8);
    expect(e.gameState.rosters.find((r) => r.playerId === "p1")!.contractLength).toBe(2);
    expect(eintragVon(e.gameState).antwort?.optionId).toBe("gehalt");
  });

  it("zeigt nach der Einigung den erledigten Anlass nicht mehr", () => {
    const s = save();
    const vorher = gehaltsGespraechAnsicht(eingabe(s));
    if (!vorher.ok) throw new Error(vorher.grund);
    expect(vorher.daten.gruende.some((g) => g.satz.includes("p2"))).toBe(true);
    const nachher = nachEinigung(vorher.daten, s.gameState, "brief-1");
    expect(nachher.gruende.some((g) => g.satz.includes("p2"))).toBe(false);
    expect(nachher.gruende[0]).toEqual({ satz: "Ihr Gehalt ist geklärt.", dafuer: true });
  });

  it("handelt nach: unter dem Wunsch kommt eine Antwort, die Einigung bucht den gebotenen Betrag", () => {
    let s = save();
    const erst = gehaltsGespraechBieten({ ...eingabe(s), gehalt: 7 });
    if (!erst.ok) throw new Error(erst.grund);
    let gehalt = 7;
    let stand = erst;
    if (erst.antwort !== "zusage") {
      expect(erst.gebucht).toBe(false);
      expect(erst.verlangt).toBeLessThanOrEqual(8);
      expect(gehaltVon(erst.gameState)).toBe(4);
      expect(eintragVon(erst.gameState).antwort).toBeFalsy();
      s = { ...s, gameState: erst.gameState };
      gehalt = erst.verlangt;
      const zweit = gehaltsGespraechBieten({ ...eingabe(s), gehalt });
      if (!zweit.ok) throw new Error(zweit.grund);
      stand = zweit;
    }
    expect(stand.antwort).toBe("zusage");
    expect(gehaltVon(stand.gameState)).toBe(gehalt);
    expect(eintragVon(stand.gameState).optionen?.[0].detail).toContain("geeinigt");
  });

  it("steht nach zu vielen kleinen Geboten auf: wie ein Nein, ohne neues Gehalt", () => {
    let s = save();
    let letzte: ReturnType<typeof gehaltsGespraechBieten> | null = null;
    for (let i = 0; i < 6; i += 1) {
      letzte = gehaltsGespraechBieten({ ...eingabe(s), gehalt: 4.02 });
      if (!letzte.ok) break;
      s = { ...s, gameState: letzte.gameState };
      if (letzte.gebucht) break;
    }
    expect(letzte?.ok && letzte.antwort).toBe("nein");
    const e = eintragVon(s.gameState);
    expect(e.antwort?.optionId).toBe("nein");
    expect(e.optionen?.[1]).toMatchObject({ label: "Keine Einigung", reaktion: { id: "r-platzt" } });
    expect(gehaltVon(s.gameState)).toBe(4);
  });

  it("nimmt keinen Betrag außerhalb von heute bis Wunsch an", () => {
    const s = save();
    for (const verhandelt of [4, 8.5]) {
      expect(beantworteEreignis(s.gameState, { eintragId: "brief-1", optionId: "gehalt", von: "mensch", saveId: "s", verhandelt }).ok).toBe(false);
    }
  });
});

describe("Wie weit er nachgibt", () => {
  const g = { alt: 4, wunsch: 16 };
  const spieler = createPlayer("p3");
  it("geht bis zur normalen Verlängerung mit, wenn die tiefer liegt", () => {
    const schwelle = gehaltsSchwelleFuer(spieler, g, 8);
    expect(schwelle).toBeGreaterThanOrEqual(8);
    expect(schwelle).toBeLessThanOrEqual(8 + (16 - 8) * GEHALTS_NACHGEBEN.normal.soeldner);
  });
  it("lässt immer eine echte Erhöhung stehen", () => {
    expect(gehaltsSchwelleFuer(spieler, g, 3)).toBeGreaterThanOrEqual(4 + 12 * GEHALTS_NACHGEBEN.mindestens);
  });
  it("wird durch eine hohe normale Forderung nicht strenger", () => {
    expect(gehaltsSchwelleFuer(spieler, g, 20)).toBe(gehaltsSchwelleFuer(spieler, g, null));
  });
});
