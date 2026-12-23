/**
 * GEZEIGT = GEBUCHT, AUCH WENN EIN GEGNER VERLETZT IST (23.12., Fund: Football Goal-Line, Endschirm 0:5 "Niederlage",
 * gebucht 2:2 Remis).
 *
 * Der Browser hat die Attribut-Bögen fremder Teams nicht im Spielstand. Der Verletzungswurf haengt an der Belastung, die
 * mit dem Bogen rechnet, also wuerfelte der Browser fuer Gegner anders als die Buchung. Seit dem Fix kommt der Stand vom
 * Server (`baueArenaVerletzungsstandAntwort`). Der Test baut die Eingaben so wie der Arena-Host (kompakter Spielstand,
 * Bögen nachgeladen, Stand vom Server) und vergleicht das Motor-Ergebnis mit dem der Buchung.
 */
import { describe, expect, it } from "vitest";

import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { runArenaFixturesNode } from "@/lib/battle/arena-node-runner";
import { buildArenaMatchSeed } from "@/lib/battle/arena-seed";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildMatchdayInjuryRollMap, ermittleArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import {
  baueArenaVerletzungsstandAntwort,
  leseArenaVerletzungsstand,
} from "@/lib/foundation/battle-arena/arena-verletzungsstand-antwort";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { loadLocalLegacyLineupContext } from "@/lib/lineups/legacy-lineup-local-service";
import { compactFoundationInitialGameState } from "@/lib/persistence/foundation-initial-compact-state";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";

const SAVE_ID = "test-save";

function createInMemoryPersistence(gameState: GameState): PersistenceService {
  let save: PersistedSaveGame = {
    saveId: SAVE_ID,
    name: "Test Save",
    status: "active",
    createdAt: "2026-12-23T00:00:00.000Z",
    updatedAt: "2026-12-23T00:00:00.000Z",
    gameState: structuredClone(gameState),
  };
  const service: Partial<PersistenceService> = {
    bootstrapSingleplayerSave: () => ({ save: structuredClone(save), createdFromSeed: false }),
    getActiveSave: () => structuredClone(save),
    getSaveById: (saveId) => (save.saveId === saveId ? structuredClone(save) : null),
    saveSingleplayerState(saveId, nextGameState) {
      if (save.saveId !== saveId) throw new Error(`Unknown save ${saveId}`);
      save = { ...save, gameState: structuredClone(nextGameState) };
      return save;
    },
    activateSave: (saveId) => (save.saveId === saveId ? structuredClone(save) : null),
    listSaves: () => [{ saveId: save.saveId, name: save.name, status: save.status, createdAt: save.createdAt, updatedAt: save.updatedAt }],
  };
  return service as PersistenceService;
}

/** Frischer Battle-Stand mit vollen Kadern und KI-Aufstellungen fuer den ersten Spieltag. */
function standMitAufstellungen(): GameState {
  const basis = createFreshSeasonOneGameState();
  const kontext = loadLocalLegacyLineupContext(
    { saveId: SAVE_ID, seasonId: basis.season.id, matchdayId: basis.matchdayState.matchdayId, teamId: basis.teams[0]!.teamId },
    createInMemoryPersistence(basis),
  );
  if (!kontext.ok) throw new Error(kontext.errors.join(" | "));
  const benoetigt =
    (kontext.context.matchdayContract?.discipline1?.requiredPlayers ?? 0) +
    (kontext.context.matchdayContract?.discipline2?.requiredPlayers ?? 0) +
    2;
  const vergeben = new Set(basis.rosters.map((entry) => entry.playerId));
  const frei = basis.players.filter((player) => !vergeben.has(player.id));
  let index = 0;
  for (const team of basis.teams) {
    const fehlend = Math.max(0, benoetigt - basis.rosters.filter((entry) => entry.teamId === team.teamId).length);
    for (let i = 0; i < fehlend; i += 1) {
      const player = frei[index++]!;
      basis.rosters.push({
        id: `test-roster-${basis.rosters.length}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: Math.round(player.salaryDemand),
        upkeep: Math.round(player.salaryDemand),
        purchasePrice: Math.round(player.marketValue),
        currentValue: Math.round(player.marketValue),
        joinedSeasonId: basis.season.id,
      });
    }
  }
  basis.seasonState.teamControlSettings = Object.fromEntries(
    basis.teams.map((team) => [
      team.teamId,
      {
        ...(basis.seasonState.teamControlSettings ?? {})[team.teamId],
        teamId: team.teamId,
        controlMode: "ai" as const,
        aiLineupPreviewEnabled: true,
        aiLineupApplyEnabled: true,
        aiLineupAutoApplyEnabled: false,
        aiTransferPreviewEnabled: false,
        aiTransferAutoApplyEnabled: false,
        aiSellPreviewEnabled: false,
        aiSellAutoApplyEnabled: false,
        notes: null,
        strategyLock: null,
      },
    ]),
  );
  const persistence = createInMemoryPersistence(basis);
  applyAiLegacyLineupBatchLocally(
    {
      saveId: SAVE_ID,
      seasonId: basis.season.id,
      matchdayId: basis.matchdayState.matchdayId,
      dryRun: false,
      includeWarningTeams: true,
      overwriteExisting: false,
    },
    persistence,
  );
  return mitBelastungsRegel(persistence.getSaveById(SAVE_ID)!.gameState);
}

/** Wie ein laufendes Spiel: Battle-Doppelsaison mit Belastungsregel v2 (die Resistenz aus dem Bogen geht in die Last ein). */
function mitBelastungsRegel(gameState: GameState): GameState {
  const matchdayIds = [...gameState.season.matchdayIds];
  for (let n = matchdayIds.length + 1; n <= 20; n += 1) matchdayIds.push(`matchday-${n}`);
  return {
    ...gameState,
    scenarioMeta: { ...(gameState.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"],
    season: { ...gameState.season, matchdayIds },
    seasonState: { ...gameState.seasonState, belastungsRegel: { seasonId: gameState.season.id, version: "v2" } },
  };
}

/**
 * Die Lage aus dem Fund: der Gegner ist muede, und im Browser liegt er ohne Attribut-Boegen (inkl. JSON-Umlauf).
 */
function baueLage(gameState: GameState) {
  const matchdayId = gameState.matchdayState.matchdayId;
  const { homeTeamId, awayTeamId } = findeSpieltagsFixtures(gameState, matchdayId)[0]!;
  const gegner = new Set(gameState.rosters.filter((r) => r.teamId === awayTeamId).map((r) => r.playerId));
  const muede: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      playerAvailabilityState: [...gegner].map((playerId) => ({
        playerId,
        teamId: awayTeamId,
        fatigue: 70,
        injuryStatus: "healthy" as const,
      })) as unknown as GameState["seasonState"]["playerAvailabilityState"],
    },
    players: gameState.players.map((player) => (gegner.has(player.id) ? { ...player, fatigue: 70 } : player)),
  };
  const kompakt = JSON.parse(JSON.stringify(compactFoundationInitialGameState(muede))) as GameState;
  for (const player of kompakt.players) if (gegner.has(player.id)) delete player.attributeSheetStats;
  const beide = new Set(gameState.rosters.filter((r) => r.teamId === homeTeamId || r.teamId === awayTeamId).map((r) => r.playerId));
  const boegen = new Map(muede.players.filter((p) => beide.has(p.id)).map((p) => [p.id, p.attributeSheetStats]));
  return { muede, kompakt, boegen, matchdayId, homeTeamId, awayTeamId };
}

/**
 * Sucht einen Spielstand-Namen (der Wurf haengt daran), unter dem ein AUFGESTELLTER Gegner auf dem vollen Stand verletzt
 * ist und ohne seinen Bogen (Browser) gesund waere.
 */
function sucheSaveId(lage: ReturnType<typeof baueLage>, aufDemFeld: (playerId: string) => boolean) {
  for (let n = 0; n < 2000; n += 1) {
    const saveId = `fall-${n}`;
    const arg = { saveId, seasonId: lage.muede.season.id, matchdayId: lage.matchdayId };
    const voll = buildMatchdayInjuryRollMap({ gameState: lage.muede, ...arg });
    const browser = buildMatchdayInjuryRollMap({ gameState: lage.kompakt, ...arg });
    const abweichend = [...voll].filter(([key, roll]) => {
      const [teamId, playerId] = key.split("::");
      return teamId === lage.awayTeamId && aufDemFeld(playerId!) && roll.result === "injured" && browser.get(key)?.result !== "injured";
    });
    if (abweichend.length > 0) return { saveId, abweichend: abweichend.map(([key]) => key) };
  }
  throw new Error("Kein Spielstand gefunden, in dem der Browser anders wuerfelt als die Buchung.");
}

function mitGoalline(gameState: GameState): GameState {
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      formatVarianten: {
        seasonId: gameState.season.id,
        quelle: "spiel",
        disziplinen: ["football"],
        ziehung: { [gameState.matchdayState.matchdayId]: { football: "goalline" } },
        wertung: {},
        standardAb: null,
      },
    } as GameState["seasonState"],
  };
}

const lage = baueLage(standMitAufstellungen());

function antwortFuer(saveId: string, teamIds: string[]) {
  return JSON.parse(
    JSON.stringify(baueArenaVerletzungsstandAntwort({ gameState: lage.muede, saveId, matchdayIds: [lage.matchdayId], teamIds })),
  ) as ReturnType<typeof baueArenaVerletzungsstandAntwort>;
}

describe("Verletzungsstand der Wiedergabe kommt vom Server", () => {
  it("schickt nur Schluessel der gezeigten Teams, keine Werte", () => {
    const { saveId, abweichend } = sucheSaveId(lage, () => true);
    const eintrag = antwortFuer(saveId, [lage.awayTeamId])[lage.matchdayId]!;
    expect(Object.keys(eintrag).sort()).toEqual(["gesperrt", "heuteVerletzt"]);
    for (const key of [...eintrag.heuteVerletzt, ...eintrag.gesperrt]) expect(key.startsWith(`${lage.awayTeamId}::`)).toBe(true);
    expect(eintrag.heuteVerletzt).toEqual(expect.arrayContaining(abweichend));
  });

  const faelle: Array<[string, string, (g: GameState) => GameState]> = [
    ["Football (Mannschaftsspiel)", "football", (g) => g],
    ["Football (Goal-Line-Stand)", "football", mitGoalline],
    ["Hockey", "hockey", (g) => g],
    ["Showcase", "showcase", (g) => g],
    ["Spurt", "spurt", (g) => g],
  ];

  it.each(faelle)(
    "%s: Wiedergabe gleich Buchung",
    async (_name, disziplin, format) => {
      const { homeTeamId, awayTeamId, matchdayId } = lage;
      const voll = format(lage.muede);
      const browser = format(lage.kompakt);
      const spiele = async (saveId: string, gameState: GameState, options: Parameters<typeof runArenaFixturesNode>[3]) => {
        const seed = buildArenaMatchSeed({ saveId, seasonId: voll.season.id, matchdayId, disciplineId: disziplin, homeTeamId, awayTeamId });
        const [ergebnis] = await runArenaFixturesNode(gameState, [{ homeTeamId, awayTeamId, matchdayId, seed }], disziplin, options);
        return { seiten: ergebnis!.seiten, boxscore: ergebnis!.boxscore.map((b) => [b.name, b.wert] as const) };
      };
      const probe = await spiele("probe", voll, {});
      const namen = new Set(probe.boxscore.map(([name]) => name));
      const { saveId } = sucheSaveId(lage, (playerId) => namen.has(voll.players.find((p) => p.id === playerId)?.name ?? ""));

      const buchungsStand = ermittleArenaVerletzungsstand({ gameState: voll, saveId, seasonId: voll.season.id, matchdayId });
      const serverStand = leseArenaVerletzungsstand(antwortFuer(saveId, [homeTeamId, awayTeamId]), matchdayId)!;
      const gebucht = await spiele(saveId, voll, { verletzungsstand: buchungsStand });
      const gezeigt = await spiele(saveId, browser, { verletzungsstand: serverStand, attributeSheetOverrides: lage.boegen });
      expect(gezeigt).toEqual(gebucht);
      // Gegenprobe: der alte Weg (Browser wuerfelt selbst, ohne Gegnerboegen) zeigt ein anderes Spiel.
      const selbst = ermittleArenaVerletzungsstand({ gameState: browser, saveId, seasonId: browser.season.id, matchdayId });
      const alt = await spiele(saveId, browser, { verletzungsstand: selbst, attributeSheetOverrides: lage.boegen });
      expect(alt).not.toEqual(gebucht);
    },
    120_000,
  );
});
