/**
 * VERLETZUNG IN DER SIMULATION SICHTBAR, BONI UND MALI TRANSPARENT (29.11., docs/design/verletzung-transparenz-28-11.md).
 *
 * Chris: „verletzungen müssen sich ingame in der sim auch auswirken weil der spieler ja in der eignung 50% verliert und sichtbar sein mit
 * hinweis etc.“ – und: was wirkt wie stark auf einen Spieler in dieser Disziplin (Form, Moral, Formkarte, Captain, Verletzung, Mutator).
 *
 *   1. Adapter-Wert = Buchung: derselbe Wurf, derselbe Faktor; die Eignung im Kader ist die der Aufschluesselung.
 *   2. Die Aufschluesselung summiert auf den Arena-Wert, und der Arena-Wert ist Kader-Eignung + Formkanal + Mutator der Adapter.
 *   3. Captain verletzt: Zuschlag aus der halben Eignung (Stempel `kapitaenRegel.verletzung: "halb"`), alter Stempel unveraendert.
 *   4. Vorstellungs-Tafel: „verletzt“ erst, wenn die Liste steht; Aufschluesselung fuers eigene Team aus derselben Rechnung.
 */
import { afterEach, describe, expect, it } from "vitest";

import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { INJURY_PERFORMANCE_MULTIPLIER } from "@/lib/fatigue/fatigue-calibration";
import {
  buildInjuryPerformanceMapForTeam,
  buildMatchdayInjuryRollMap,
  ermittleArenaVerletzungsstand,
  rollInjuryRisk,
  type ArenaVerletzungsstand,
} from "@/lib/fatigue/fatigue-injury-service";
import { buildArenaAufstellung } from "@/lib/foundation/battle-arena/arena-aufstellung-adapter";
import { buildArenaTeam } from "@/lib/foundation/battle-arena/arena-kader-adapter";
import {
  baueArenaWertJeSpieler,
  heuteVerletztSichtbar,
  sichtbarVerletzteNamen,
} from "@/lib/foundation/battle-arena/arena-wert-aufschluesselung";
import { ARENA_EINSATZ_PUNKTE, arenaMutatorTreffer, rechneArenaWert } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { baueVorstellungsTafel } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER } from "@/lib/battle/battle-mutator-organisch";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { loadLocalLegacyLineupContext } from "@/lib/lineups/legacy-lineup-local-service";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";
import { kapitaenRegelFuerNeueSaison, kapitaenZuschlag } from "@/lib/resolve/kapitaen-regel";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

const SAVE_ID = "test-save";

function createInMemoryPersistence(gameState: GameState): PersistenceService {
  let save: PersistedSaveGame = {
    saveId: SAVE_ID,
    name: "Test",
    status: "active",
    createdAt: "2026-11-29T00:00:00.000Z",
    updatedAt: "2026-11-29T00:00:00.000Z",
    gameState,
  } as PersistedSaveGame;
  return {
    getOrCreateActiveSave: () => ({ save, createdFromSeed: false }),
    getActiveSave: () => save,
    getSaveById: (saveId: string) => (save.saveId === saveId ? save : null),
    saveSingleplayerState(saveId: string, nextGameState: GameState) {
      if (save.saveId !== saveId) throw new Error(`Unknown save ${saveId}`);
      save = { ...save, gameState: structuredClone(nextGameState) };
      return save;
    },
    listSaves: () => [{ saveId: save.saveId, name: save.name, status: save.status, createdAt: save.createdAt, updatedAt: save.updatedAt }],
    activateSave: (saveId: string) => (save.saveId === saveId ? save : null),
  } as unknown as PersistenceService;
}

function fuelleKaderAuf(gameState: GameState) {
  const contextResult = loadLocalLegacyLineupContext(
    { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId, teamId: gameState.teams[0]!.teamId },
    createInMemoryPersistence(gameState),
  );
  if (!contextResult.ok) throw new Error(contextResult.errors.join(" | "));
  const benoetigt =
    (contextResult.context.matchdayContract?.discipline1?.requiredPlayers ?? 0) +
    (contextResult.context.matchdayContract?.discipline2?.requiredPlayers ?? 0) +
    2;
  const belegt = new Set(gameState.rosters.map((entry) => entry.playerId));
  const frei = gameState.players.filter((player) => !belegt.has(player.id));
  let index = 0;
  let zaehler = gameState.rosters.length;
  for (const team of gameState.teams) {
    const kader = gameState.rosters.filter((entry) => entry.teamId === team.teamId);
    for (let i = 0; i < Math.max(0, benoetigt - kader.length); i += 1) {
      const player = frei[index];
      if (!player) throw new Error("Zu wenige freie Spieler fuer den Testkader.");
      index += 1;
      zaehler += 1;
      gameState.rosters.push({
        id: `test-roster-${zaehler}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: Math.round(player.salaryDemand),
        upkeep: Math.round(player.salaryDemand),
        purchasePrice: Math.round(player.marketValue),
        currentValue: Math.round(player.marketValue),
        joinedSeasonId: gameState.season.id,
      });
    }
  }
}

function setzeKiSteuerung(gameState: GameState) {
  const vorhandene = gameState.seasonState.teamControlSettings ?? {};
  gameState.seasonState.teamControlSettings = Object.fromEntries(
    gameState.teams.map((team) => [
      team.teamId,
      {
        ...vorhandene[team.teamId],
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
}

function baueStand() {
  const gameState = createFreshSeasonOneGameState();
  fuelleKaderAuf(gameState);
  setzeKiSteuerung(gameState);
  const persistence = createInMemoryPersistence(gameState);
  const scope = { saveId: SAVE_ID, seasonId: gameState.season.id, matchdayId: gameState.matchdayState.matchdayId };
  applyAiLegacyLineupBatchLocally({ ...scope, dryRun: false, includeWarningTeams: true, overwriteExisting: true }, persistence);
  return { gameState: structuredClone(persistence.getSaveById(SAVE_ID)!.gameState), scope };
}

/** Wie in tests/verletzung-regel-18-11.test.ts: ein D1-Spieler, dessen echter Wurf bei Ausdauer 100 trifft, bekommt diese Ausdauer. */
function erzwingeVerletzungImWurf(gameState: GameState, scope: { saveId: string; seasonId: string; matchdayId: string }) {
  const fixtures = findeSpieltagsFixtures(gameState, scope.matchdayId);
  const mitFixture = new Set(fixtures.flatMap((fixture) => [fixture.homeTeamId, fixture.awayTeamId]));
  for (const draft of gameState.seasonState.lineupDrafts ?? []) {
    if (draft.matchdayId !== scope.matchdayId || !mitFixture.has(draft.teamId)) continue;
    for (const slot of draft.entries) {
      if (slot.disciplineSide !== "d1") continue;
      if (rollInjuryRisk({ ...scope, playerId: slot.playerId, fatigueBefore: 100 }).result !== "injured") continue;
      gameState.seasonState.playerAvailabilityState = [
        ...(gameState.seasonState.playerAvailabilityState ?? []).filter(
          (entry) => !(entry.playerId === slot.playerId && entry.teamId === draft.teamId),
        ),
        { playerId: slot.playerId, teamId: draft.teamId, fatigue: 100, injuryStatus: "healthy" },
      ];
      return { teamId: draft.teamId, playerId: slot.playerId, disciplineId: slot.disciplineId };
    }
  }
  throw new Error("Kein D1-Spieler, dessen Wurf bei Ausdauer 100 trifft — der Test liefe ins Leere.");
}

/** Gibt einem Spieler eine Form und Moral, damit die Aufschluesselung mehr als zwei Zeilen hat. */
function setzeFormMoral(gameState: GameState, teamId: string, playerId: string) {
  gameState.playerFormState = [...(gameState.playerFormState ?? []).filter((z) => z.playerId !== playerId), { playerId, form: 78 } as never];
  gameState.playerMoraleState = [
    ...((gameState.playerMoraleState ?? []) as Array<{ playerId: string }>).filter((z) => z.playerId !== playerId),
    { playerId, teamId, morale: 30 } as never,
  ] as GameState["playerMoraleState"];
}

const summe = (a: ReturnType<typeof rechneArenaWert>) => a.basis + a.schritte.reduce((s, x) => s + x.delta, 0);

describe("Verletzung in der Arena: Adapter-Wert = Buchung, Aufschluesselung = Arena-Wert", () => {
  const { gameState: ohneVerletzung, scope } = baueStand();
  const gameState = structuredClone(ohneVerletzung);
  const verletzt = erzwingeVerletzungImWurf(gameState, scope);
  setzeFormMoral(gameState, verletzt.teamId, verletzt.playerId);
  const stand = ermittleArenaVerletzungsstand({ gameState, ...scope });
  const mutatoren = ["Disciplined", "Cool"];
  const werte = baueArenaWertJeSpieler({
    gameState,
    teamId: verletzt.teamId,
    disciplineId: verletzt.disciplineId,
    matchdayId: scope.matchdayId,
    verletzungsstand: stand,
    mutatoren,
  });

  it("derselbe Wurf wie die Buchung: der Faktor im Kader ist der Faktor der Wertung (50 %)", () => {
    const rollMap = buildMatchdayInjuryRollMap({ gameState, ...scope });
    const buchung = buildInjuryPerformanceMapForTeam(verletzt.teamId, rollMap)?.[verletzt.playerId];
    expect(buchung).toEqual({ injuredThisMatchday: true, multiplier: INJURY_PERFORMANCE_MULTIPLIER });
    const a = werte.get(verletzt.playerId)!;
    expect(a.verletzt).toBe(true);
    const nachFormMoral = a.basis + a.schritte.filter((s) => s.art === "form" || s.art === "moral").reduce((s, x) => s + x.delta, 0);
    expect(a.eignungImKader).toBeCloseTo(nachFormMoral * buchung!.multiplier, 2);
    // Form und Moral wirken (Testaufbau), die Verletzung halbiert den Wert NACH Form und Moral.
    expect(a.schritte.find((s) => s.art === "form")!.delta).not.toBe(0);
    expect(a.schritte.find((s) => s.art === "verletzung")!.delta).toBeCloseTo(-nachFormMoral / 2, 2);
  });

  it("Kader-Adapter: die Eignung des Verletzten im Motor ist genau die der Aufschluesselung", () => {
    const kader = buildArenaTeam(gameState, verletzt.teamId, undefined, stand);
    for (const [playerId, a] of werte) {
      const spieler = kader.find((s) => s.id === playerId)!;
      expect(spieler.d[verletzt.disciplineId]).toBe(a.eignungImKader);
    }
  });

  it("Summe der Zeilen = Arena-Wert = Kader-Eignung + Formkanal + Mutator der Adapter, fuer jeden Spieler der Seite", () => {
    const kader = buildArenaTeam(gameState, verletzt.teamId, undefined, stand);
    const aufstellung = buildArenaAufstellung(gameState, verletzt.teamId, scope.matchdayId, stand);
    expect(werte.size).toBeGreaterThan(0);
    for (const [playerId, a] of werte) {
      const spieler = gameState.players.find((p) => p.id === playerId)!;
      expect(summe(a)).toBeCloseTo(a.arenaWert, 9);
      const motor =
        kader.find((s) => s.id === playerId)!.d[verletzt.disciplineId]! +
        (aufstellung[spieler.name]?.form ?? 0) +
        ARENA_EINSATZ_PUNKTE[aufstellung[spieler.name]?.intensitaet ?? "normal"] +
        arenaMutatorTreffer(spieler, mutatoren) * BATTLE_MUTATOR_ATTRIBUT_BONUS_JE_TREFFER;
      expect(a.arenaWert).toBeCloseTo(motor, 9);
      expect(a.schritte.map((s) => s.art).filter((art) => art !== "einsatz")).toEqual(["form", "moral", "formkarte", "kapitaen", "verletzung", "mutator"]);
    }
  });

  it("ohne Verletzungsstand ist die Aufstellung Zeichen fuer Zeichen die alte", () => {
    for (const team of gameState.teams) {
      expect(buildArenaAufstellung(gameState, team.teamId, scope.matchdayId, stand)).toEqual(
        buildArenaAufstellung(gameState, team.teamId, scope.matchdayId),
      );
    }
  });

  it("sichtbar erst, wenn die Liste steht: vorher keine Marke und keine Verletzungszeile, danach beides", () => {
    expect(heuteVerletztSichtbar(gameState, stand, verletzt.teamId, verletzt.playerId, scope.matchdayId)).toBe(false);
    expect(sichtbarVerletzteNamen(gameState, stand, scope.matchdayId)).toEqual([]);
    const tafelOffen = baueVorstellungsTafel({
      gameState,
      teamIds: [verletzt.teamId],
      ownTeamId: verletzt.teamId,
      disciplineId: verletzt.disciplineId,
      matchdayId: scope.matchdayId,
      art: "duell",
      verletzungsstand: stand,
      mutatoren,
    });
    const zelleOffen = tafelOffen.teams[0]!.zellen.find((z) => z?.playerId === verletzt.playerId)!;
    expect(zelleOffen.verletzt).toBe(false);
    expect(zelleOffen.aufschluesselung?.verletzt).toBe(false);

    const gesperrt = structuredClone(gameState);
    for (const draft of gesperrt.seasonState.lineupDrafts ?? []) if (draft.matchdayId === scope.matchdayId) draft.status = "locked";
    expect(heuteVerletztSichtbar(gesperrt, stand, verletzt.teamId, verletzt.playerId, scope.matchdayId)).toBe(true);
    const name = gesperrt.players.find((p) => p.id === verletzt.playerId)!.name;
    expect(sichtbarVerletzteNamen(gesperrt, stand, scope.matchdayId)).toEqual([name]);
    const tafel = baueVorstellungsTafel({
      gameState: gesperrt,
      teamIds: [verletzt.teamId],
      ownTeamId: verletzt.teamId,
      disciplineId: verletzt.disciplineId,
      matchdayId: scope.matchdayId,
      art: "duell",
      verletzungsstand: stand,
      mutatoren,
    });
    const zelle = tafel.teams[0]!.zellen.find((z) => z?.playerId === verletzt.playerId)!;
    expect(zelle.verletzt).toBe(true);
    // Die Tafel zeigt dieselbe Rechnung wie die Adapter.
    expect(zelle.aufschluesselung).toEqual(
      baueArenaWertJeSpieler({ gameState: gesperrt, teamId: verletzt.teamId, disciplineId: verletzt.disciplineId, matchdayId: scope.matchdayId, verletzungsstand: stand, mutatoren }).get(verletzt.playerId),
    );
    expect(zelle.aufschluesselung!.verletzt).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// Captain verletzt: halbe Eignung fuer den Zuschlag (Stempel-Feld), alter Stempel unveraendert
// ---------------------------------------------------------------------------------------------

function captainStand(stempel: { seasonId: string; regel: "an" | "aus"; verletzung?: "halb" }) {
  const disciplineId = "speed-schach";
  const spieler = ["a", "b"].map((id) => ({ id, name: `Name ${id}`, className: undefined, disciplineRatings: { [disciplineId]: id === "a" ? 86 : 32 } }));
  return {
    players: spieler,
    rosters: spieler.map((s) => ({ id: `roster-${s.id}`, teamId: "t1", playerId: s.id })),
    disciplines: [{ id: disciplineId, name: disciplineId, category: "mental" }],
    seasonState: {
      seasonId: "season-1",
      kapitaenRegel: stempel,
      formCards: [],
      formCardPlans: [],
      lineupDrafts: [
        {
          lineupId: "l1",
          saveId: "s1",
          seasonId: "season-1",
          matchdayId: "md-1",
          teamId: "t1",
          status: "draft",
          entries: spieler.map((s, i) => ({ disciplineId, disciplineSide: "d1", slotIndex: i, playerId: s.id, activePlayerId: null, isCaptain: s.id === "a" })),
          modifiers: { d1: { intensity: "normal" }, d2: { intensity: "normal" } },
        },
      ],
    },
    season: { id: "season-1" },
  } as unknown as GameState;
}

describe("Captain, der sich an diesem Spieltag verletzt", () => {
  const vorher = process.env.OLY_KAPITAEN_ARENA;
  afterEach(() => {
    if (vorher === undefined) delete process.env.OLY_KAPITAEN_ARENA;
    else process.env.OLY_KAPITAEN_ARENA = vorher;
  });
  const verletzt: ArenaVerletzungsstand = { heuteVerletzt: new Set(["t1::a" as const]), gesperrt: new Set() };

  it("neue Saison: Stempel traegt verletzung 'halb'", () => {
    delete process.env.OLY_KAPITAEN_ARENA;
    expect(kapitaenRegelFuerNeueSaison("season-2")).toEqual({ seasonId: "season-2", regel: "an", verletzung: "halb" });
    process.env.OLY_KAPITAEN_ARENA = "aus";
    expect(kapitaenRegelFuerNeueSaison("season-2")).toEqual({ seasonId: "season-2", regel: "aus" });
  });

  it("mit 'halb': Zuschlag aus der halben Eignung; ohne Verletzung der volle", () => {
    const gs = captainStand({ seasonId: "season-1", regel: "an", verletzung: "halb" });
    expect(buildArenaAufstellung(gs, "t1", "md-1", verletzt)["Name a"]!.form).toBe(kapitaenZuschlag(86 * INJURY_PERFORMANCE_MULTIPLIER, "speed-schach"));
    expect(buildArenaAufstellung(gs, "t1", "md-1")["Name a"]!.form).toBe(kapitaenZuschlag(86, "speed-schach"));
    const a = baueArenaWertJeSpieler({ gameState: gs, teamId: "t1", disciplineId: "speed-schach", matchdayId: "md-1", verletzungsstand: verletzt }).get("a")!;
    expect(a.schritte.find((s) => s.art === "kapitaen")!.delta).toBe(kapitaenZuschlag(43, "speed-schach"));
    expect(a.eignungImKader).toBe(43);
    expect(summe(a)).toBeCloseTo(a.arenaWert, 9);
  });

  it("Stempel 'an' ohne Feld (vor dem 29.11. angelegt): Zuschlag bleibt der volle – die Buchung dieser Saison aendert sich nicht", () => {
    const gs = captainStand({ seasonId: "season-1", regel: "an" });
    expect(buildArenaAufstellung(gs, "t1", "md-1", verletzt)["Name a"]!.form).toBe(kapitaenZuschlag(86, "speed-schach"));
  });
});
