/**
 * Zwei Blockaden aus Rundgang 4 (22.12.):
 *  1. Ein Stand ohne Menschen-Team schrieb „ai" als aktiven Besitzer in den Browser; danach war jedes Spiel „Nur Ansicht".
 *  2. Ein unerreichbares Vorstandsziel hielt „Weiter" und die Leertaste fest.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildTeamObjectiveOverview, refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import type { GameInboxItem, GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { baueTaktPlan, entscheideLeertaste } from "@/lib/foundation/foundation-takt-plan";
import { buildGameInboxItems, getPrimaryInboxTask, schwereFuerWeiter } from "@/lib/foundation/game-inbox-service";
import { haeltSpieltagAuf } from "@/lib/foundation/inbox-postfach";
import {
  persistFoundationActiveOwnerId,
  resolveInitialFoundationActiveOwnerId,
} from "@/lib/foundation/tabs/foundation-page-module-helpers";
import { FOUNDATION_ACTIVE_OWNER_STORAGE_KEY } from "@/lib/foundation/tabs/foundation-page-types";
import { AI_OWNER_ID, DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID } from "@/lib/foundation/team-control-settings";

function browser(ownerId?: string) {
  const store = new Map<string, string>();
  if (ownerId) store.set(FOUNDATION_ACTIVE_OWNER_STORAGE_KEY, JSON.stringify({ version: 1, ownerId }));
  vi.stubGlobal("window", {
    location: { search: "" },
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  });
  return () => {
    const raw = store.get(FOUNDATION_ACTIVE_OWNER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as { ownerId: string }).ownerId : null;
  };
}

describe("Aktiver Besitzer: „ai“ ist kein Mensch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ein schon gespeichertes „ai“ wird beim Laden verworfen (Browser heilt sich)", () => {
    browser(AI_OWNER_ID);
    expect(resolveInitialFoundationActiveOwnerId(null)).toBe(DEFAULT_ACTIVE_OWNER_ID);
  });

  it("„ai“ wird nie gespeichert, der vorherige Besitzer bleibt stehen", () => {
    const gespeichert = browser(FRANKY_OWNER_ID);
    persistFoundationActiveOwnerId(AI_OWNER_ID);
    expect(gespeichert()).toBe(FRANKY_OWNER_ID);
  });

  it("Mehrspieler: ein gespeicherter Mensch bleibt, wer er ist", () => {
    browser(FRANKY_OWNER_ID);
    expect(resolveInitialFoundationActiveOwnerId(null)).toBe(FRANKY_OWNER_ID);
  });
});

/** Saison 3, ein Menschen-Team mit Vorstandsvertrauen 3,4: daraus entsteht „Vorstandsvertrauen wiederherstellen". */
function stand(): GameState {
  const teams = ["H-1", "K-1"].map(
    (teamId) =>
      ({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 120, cash: 90, identityId: teamId, humanControlled: teamId === "H-1", rosterLimit: 12, logoPath: null }) as Team,
  );
  const players: Player[] = [];
  const rosters: RosterEntry[] = [];
  for (const t of teams) {
    for (let i = 0; i < 10; i += 1) {
      const id = `${t.teamId}-p${i}`;
      players.push({
        id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", alignment: "N", gender: "f",
        subclasses: [], traitsPositive: [], traitsNegative: [], coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
        preferredDisciplineIds: [], disciplineRatings: {}, disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
        fatigue: 0, form: 0, potential: 0, portraitPath: null, portraitUrl: null,
      } as unknown as Player);
      rosters.push({ id: `r:${id}`, teamId: t.teamId, playerId: id, contractLength: 2, salary: 3, upkeep: 4, purchasePrice: 20, currentValue: 20, joinedSeasonId: "season-1" } as RosterEntry);
    }
  }
  return {
    season: { id: "season-3", name: "Season 3", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-3", schedule: [], standings: { "K-1": { points: 100, rank: 1 }, "H-1": { points: 80, rank: 2 } },
      boardConfidence: {
        "H-1": { teamId: "H-1", value: 3.4, pressure: 7.6, warnings: [] },
        "K-1": { teamId: "K-1", value: 6, pressure: 5, warnings: [] },
      },
      // Ein gewerteter Spieltag: davor meldet das Postfach kein Ziel als „gefährdet“.
      matchdayResults: [{ id: "r-md-1", seasonId: "season-3", matchdayId: "md-1", status: "preview_applied" }], disciplineResults: [], playerDisciplinePerformances: [], contractEvents: [], seasonSnapshots: [],
    },
    gamePhase: "transfer_buy_phase",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: teams.map((t) => ({ teamId: t.teamId, playerType: null, pow: 8, spe: 7, men: 5, soc: 3, ambition: 6, finances: 6, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 7, playerOpt: 10 }) as TeamIdentity),
    players, disciplines: [], rosters, contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

function vorstandsMeldung(): GameInboxItem {
  const items = buildGameInboxItems({ gameState: stand(), saveId: "s", activeTeamId: "H-1" });
  const item = items.find((entry) => entry.itemId.includes("board-confidence-budget-cut"));
  expect(item, "die Meldung entsteht wirklich").toBeTruthy();
  return item!;
}

/** Dieselbe Meldung als endgültig verfehltes Ziel (kritisch). */
function verfehlteMeldung(): GameInboxItem {
  return { ...vorstandsMeldung(), severity: "critical", title: "Vorstandsziel verfehlt: Heimsiege" };
}

function planFuer(item: GameInboxItem) {
  return baueTaktPlan({
    steps: [],
    currentStepId: "advance_to_next_matchday",
    formatGrund: (grund) => grund,
    sprungZuSchritt: () => () => {},
    inbox: [{ id: item.itemId, title: item.title, detail: item.description, severity: schwereFuerWeiter(item), sprung: () => {} }],
  });
}

describe("Vorstandsziel: Meldung, keine Pflicht", () => {
  it("bleibt als Meldung im Postfach", () => {
    const item = vorstandsMeldung();
    // Das Vertrauen kann wieder steigen: unter der Marke heißt „gefährdet“, nicht „verfehlt“. Zahlen mit Komma.
    expect(item.title).toBe("Vorstandsziel gefährdet: Vorstandsvertrauen wiederherstellen");
    expect(item.description).toContain("Aktuell 3,4 · Ziel 5");
    expect(item.status).toBe("open");
  });

  it("kommt nicht, bevor der erste Spieltag gewertet ist", () => {
    const vorStart = stand();
    vorStart.seasonState.matchdayResults = [];
    const items = buildGameInboxItems({ gameState: vorStart, saveId: "s", activeTeamId: "H-1" });
    expect(items.filter((entry) => entry.title.startsWith("Vorstandsziel gefährdet"))).toEqual([]);
  });

  it("Leertaste geht weiter statt zur Teamseite zu springen", () => {
    const plan = planFuer(verfehlteMeldung());
    expect(plan.kritisch).toHaveLength(0);
    expect(entscheideLeertaste({ textZiel: false, dialogOffen: false, eigeneLeertaste: false, deaktiviert: false, anzahlKritisch: plan.kritisch.length })).toBe("weiter");
  });

  it("der Weiter-Knopf nimmt sie nicht als nächste Aufgabe (auch Sponsor-Ziele und „gefährdet“ nicht)", () => {
    const item = verfehlteMeldung();
    expect(getPrimaryInboxTask([item])).toBeNull();
    expect(getPrimaryInboxTask([{ ...item, severity: "warning", title: "Sponsor-Ziel gefährdet: Heimsiege" }])).toBeNull();
  });

  it("steht im Postfach nicht unter „Hält den Spieltag auf“", () => {
    expect(haeltSpieltagAuf(verfehlteMeldung())).toBe(false);
  });

  it("was Handeln verlangt, sperrt weiter (Verletzter in der Aufstellung)", () => {
    const verletzt = { ...vorstandsMeldung(), itemId: "player_health:x", source: "player_health_injury", severity: "critical" } as GameInboxItem;
    expect(planFuer(verletzt).kritisch).toHaveLength(1);
    expect(haeltSpieltagAuf(verletzt)).toBe(true);
    expect(getPrimaryInboxTask([verletzt])?.itemId).toBe("player_health:x");
  });
});

describe("„Vorstandsvertrauen wiederherstellen“ liest den Wert live", () => {
  /** Das Ziel wurde bei 3,4 vergeben und gespeichert; danach steht das Vertrauen bei 5,8. */
  function erholt(): GameState {
    const vergeben = refreshTeamObjectiveState(stand());
    return {
      ...vergeben,
      seasonState: {
        ...vergeben.seasonState,
        boardConfidence: { ...vergeben.seasonState.boardConfidence, "H-1": { teamId: "H-1", value: 5.8, pressure: 5.2, warnings: [] } },
      },
    };
  }
  const ziel = (gameState: GameState) =>
    buildTeamObjectiveOverview(gameState).objectives.find((o) => o.teamId === "H-1" && o.objectiveId === "board-confidence-budget-cut");

  it("ab 5 erfüllt, mit dem aktuellen Wert, ohne Meldung", () => {
    const gameState = erholt();
    expect(ziel(gameState)).toMatchObject({ status: "completed", currentValue: 5.8 });
    const items = buildGameInboxItems({ gameState, saveId: "s", activeTeamId: "H-1" });
    expect(items.some((entry) => entry.itemId.includes("board-confidence-budget-cut"))).toBe(false);
  });

  it("ohne früheres Ziel entsteht bei 5,8 keines", () => {
    const neu = stand();
    neu.seasonState.boardConfidence!["H-1"]!.value = 5.8;
    expect(ziel(neu)).toBeUndefined();
  });
});
