import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { LegacyLineupLoadedContext } from "@/lib/lineups/legacy-lineup-types";
import { buildLegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-engine";
import { ARENA_RESOLVED_DISCIPLINE_IDS } from "@/lib/battle/arena-resolved-disciplines";
import { isViererPodDiscipline } from "@/lib/season/season-discipline-schedule";
import type { ArenaAusfall } from "@/lib/resolve/legacy-matchday-resolve-types";
import { chromiumVerfuegbar } from "@/tests/helpers/chromium-verfuegbar";

/**
 * SICHTBARE ARENA-AUSFÄLLE (Plan `docs/design/battle-arena-auto-run-anbindung-plan-16-10.md`
 * Abschnitt 3, PR 1): Typen, Engine-Strukturprüfung, Ledger-Feld -- KEINE Verhaltensänderung an
 * der Arena-Logik oder dem Auto-Run selbst (das ist PR 3).
 *
 * DER WERTVOLLSTE TEIL (laut Projektaufsicht): die Engine-Strukturprüfung weiter unten
 * ("K1-Simulation") stellt GENAU den heutigen Zustand nach, den der Smoke-Test vom 16.10. fand --
 * der Auto-Run liefert in einem Battle-Save NIE eine `arenaTeamPointsByDisciplineId`-Map (K1: die
 * Arena läuft nie im normalen Spielfluss, s. Plan Abschnitt 1.1) -- und zeigt, dass die neue
 * Markierung genau dafür anspringt, statt den Zustand (wie bisher) klaglos als PPS-Duell-Brücke
 * durchlaufen zu lassen.
 *
 * CI-FIX (25.10., dedizierte Root-Cause-Untersuchung der Mini-DM-CI-Flakiness): der untere
 * "K1-SIMULATION ueber den ECHTEN Spielfluss"-Block faehrt ECHTES Chromium (Service-Default
 * "inline", s. Kommentar dort) und hat bis hierhin GEFEHLT, dass er -- anders als
 * `tests/arena-vorlauf-parity.test.ts` (dasselbe Muster, 18.10.) -- OHNE
 * `describe.skipIf(!CHROMIUM_VERFUEGBAR)` lief. `full-test-suite`/`persistenz-suiten`
 * installieren laut `.github/workflows/ci.yml` bewusst KEIN Chromium; der Vorlauf-Service faengt
 * das fuer ARENA_RESOLVED_DISCIPLINE_IDS-Disziplinen zwar korrekt ab (`grund:"chromium_start"`,
 * von den Assertions unten toleriert) -- aber Mini-DM hat seit PR 5 ("Vorlauf-Verdrahtung
 * scharf geschaltet", 25.10., `MINI_DM_FFA_VORLAUF_AKTIV`) einen EIGENEN, ebenfalls Chromium-
 * abhaengigen Pod-Lauf (`lib/battle/arena-vorlauf-service.ts`, Mini-DM-Zweig), dessen Ausfall
 * trotzdem in `arenaAusfallByDisciplineId` landet und von der Resolve-Engine (`isBattleModeArenaEligible`,
 * NICHT nach `ARENA_RESOLVED_DISCIPLINE_IDS` gefiltert) auf die Mini-DM-Zeile geschrieben wird --
 * OBWOHL Mini-DM absichtlich NICHT in `ARENA_RESOLVED_DISCIPLINE_IDS` steht. Zieht der zufaellig
 * gesaete Spielplan Mini-DM in die hier geprueften Spieltage, schlaegt die "Gegenprobe" weiter
 * unten (`nichtArenaZeilen` muss `arenaAusfall === null` sein) mit genau diesem Fund fehl:
 * `AssertionError: expected { grund: 'chromium_start', ... } to be null` -- rein zufaellig je
 * Testlauf, ohne jede Codeaenderung (reproduziert u.a. in PR #1308/#1310/#1270-Re-Runs). Der Fix
 * hier ist NUR der fehlende Guard (identisches Muster wie `arena-vorlauf-parity.test.ts`) -- OB
 * Mini-DMs eigener Vorlauf ueberhaupt `arenaAusfall` auf einer Nicht-ARENA_RESOLVED-Zeile setzen
 * darf, ist eine offene, separate Designfrage (reicht in Resolve-/Mapper-/Ledger-Pfad, loest die
 * CLAUDE.md-Bit-Identitaetspruefung aus) und wird hier BEWUSST NICHT geloest.
 */
const CHROMIUM_VERFUEGBAR = chromiumVerfuegbar();
const CHROMIUM_PFLICHT = process.env.OLY_ARENA_CHROMIUM_PFLICHT === "1";
const UEBERSPRINGEN = !CHROMIUM_VERFUEGBAR && !CHROMIUM_PFLICHT;

const D1_ARENA = "gewichtheben"; // Mitglied von ARENA_RESOLVED_DISCIPLINE_IDS
const D2_NICHT_ARENA = "battlefield"; // NICHT arena-aufgelöst

function createContext(input: {
  teamId: string;
  d1Scores: number[];
  d2Scores: number[];
  gameState: GameState;
}): LegacyLineupLoadedContext {
  const entries = [
    ...input.d1Scores.map((_, index) => ({
      disciplineId: D1_ARENA,
      disciplineSide: "d1" as const,
      slotIndex: index,
      playerId: `${input.teamId}-d1-${index}`,
      activePlayerId: `active-${input.teamId}-d1-${index}`,
    })),
    ...input.d2Scores.map((_, index) => ({
      disciplineId: D2_NICHT_ARENA,
      disciplineSide: "d2" as const,
      slotIndex: index,
      playerId: `${input.teamId}-d2-${index}`,
      activePlayerId: `active-${input.teamId}-d2-${index}`,
    })),
  ];
  return {
    saveId: "save-1",
    seasonId: "season-1",
    matchdayId: "matchday-1",
    teamId: input.teamId,
    gameState: input.gameState,
    entries,
    disciplinePlayerCounts: { [D1_ARENA]: input.d1Scores.length, [D2_NICHT_ARENA]: input.d2Scores.length },
    activePlayers: entries.map((entry) => ({
      id: entry.activePlayerId,
      saveId: "save-1",
      seasonId: "season-1",
      teamId: input.teamId,
      playerId: entry.playerId,
    })),
    disciplineScores: [
      ...input.d1Scores.map((score, index) => ({ playerId: `${input.teamId}-d1-${index}`, disciplineId: D1_ARENA, score })),
      ...input.d2Scores.map((score, index) => ({ playerId: `${input.teamId}-d2-${index}`, disciplineId: D2_NICHT_ARENA, score })),
    ],
    save: { id: "save-1", name: "Save 1", status: "active" },
    season: { id: "season-1", saveId: "save-1", name: "Season 1", year: 1, currentMatchday: 1, status: "active" },
    matchday: { id: "matchday-1", seasonId: "season-1", index: 1, label: "Spieltag 1", status: "planning" },
    team: { id: input.teamId, shortCode: input.teamId, name: input.teamId },
    teamSeasonState: { id: `tss-${input.teamId}`, saveId: "save-1", seasonId: "season-1", teamId: input.teamId, cash: 100, budget: 100, rosterLimit: 10, playerOpt: 10 },
    teamIdentity: { pow: 10, spe: 10, men: 10, soc: 10 },
    rosterPlayers: entries.map((entry) => ({ id: entry.playerId, name: entry.playerId, coreStats: { pow: 1, spe: 1, men: 1, soc: 1 } })),
    disciplines: [
      { id: D1_ARENA, name: "Gewichtheben", category: "power" },
      { id: D2_NICHT_ARENA, name: "Battlefield", category: "tactics" },
    ],
    disciplineWeights: [],
    seasonDisciplineConfigs: [
      { disciplineId: D1_ARENA, originalOrder: 1, displayOrder: 1, playerCount: input.d1Scores.length, mutator1: null, mutator2: null },
      { disciplineId: D2_NICHT_ARENA, originalOrder: 2, displayOrder: 2, playerCount: input.d2Scores.length, mutator1: null, mutator2: null },
    ],
    existingDraft: {
      lineupId: `lineup-${input.teamId}`,
      saveId: "save-1",
      seasonId: "season-1",
      matchdayId: "matchday-1",
      teamId: input.teamId,
      status: "draft",
      entries,
      modifiers: {
        d1: { primaryFormCardId: null, secondaryFormCardId: null, mutatorTrait1: null, mutatorTrait2: null },
        d2: { primaryFormCardId: null, secondaryFormCardId: null, mutatorTrait1: null, mutatorTrait2: null },
      },
      createdAt: "2026-06-03T00:00:00.000Z",
      updatedAt: "2026-06-03T00:00:00.000Z",
    },
    contextMeta: { saveId: "save-1", seasonId: "season-1", matchdayId: "matchday-1", teamId: input.teamId, d1DisciplineId: D1_ARENA, d2DisciplineId: D2_NICHT_ARENA },
    fatigueByPlayerId: null,
    fatigueSourceStatus: "missing_source",
    injuryByPlayerId: null,
    injurySourceStatus: "not_applied",
    contextLoadMode: "sqlite_local",
    formCardSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    mutatorSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    teamPowerSource: { selectionStatus: "ready", effectStatus: "ready", sourceLabel: "test", warnings: [] },
    formCards: [],
  } as unknown as LegacyLineupLoadedContext;
}

const FIXTURES = [
  { id: "f1", homeTeamId: "A", awayTeamId: "B", matchdayId: "matchday-1", status: "scheduled", leagueTier: "liga1" },
  { id: "f2", homeTeamId: "C", awayTeamId: "D", matchdayId: "matchday-1", status: "scheduled", leagueTier: "liga2" },
];

function gameState(gameMode: "battle" | "manager"): GameState {
  return {
    scenarioMeta: { gameMode },
    rosters: [],
    players: [],
    teams: [],
    seasonState: { schedule: FIXTURES },
  } as unknown as GameState;
}

function vierTeams(gs: GameState) {
  return [
    createContext({ teamId: "A", d1Scores: [40, 30], d2Scores: [20, 10], gameState: gs }),
    createContext({ teamId: "B", d1Scores: [10, 5], d2Scores: [25, 20], gameState: gs }),
    createContext({ teamId: "C", d1Scores: [50, 45], d2Scores: [5, 5], gameState: gs }),
    createContext({ teamId: "D", d1Scores: [50, 45], d2Scores: [30, 30], gameState: gs }),
  ];
}

describe("Engine-Strukturprüfung · arena-aufgelöste Disziplin ohne Arena-Ergebnis → arenaAusfall", () => {
  it(
    "K1-SIMULATION: heutiger Auto-Run-Zustand (KEINE Arena-Maps überhaupt) markiert jede Zeile der " +
      "arena-aufgelösten Disziplin als nicht_ausgefuehrt — die nicht-arena-aufgelöste Disziplin bleibt unmarkiert",
    () => {
      const preview = buildLegacyMatchdayResolvePreview(vierTeams(gameState("battle")));
      expect(D1_ARENA in Object.fromEntries([[D1_ARENA, 1]]) && ARENA_RESOLVED_DISCIPLINE_IDS.has(D1_ARENA)).toBe(true);
      expect(ARENA_RESOLVED_DISCIPLINE_IDS.has(D2_NICHT_ARENA)).toBe(false);

      const gewichtheben = preview.disciplinePreviews.find((d) => d.disciplineId === D1_ARENA)!;
      for (const team of gewichtheben.teamResults) {
        expect(team.arenaAusfall).toMatchObject({ grund: "nicht_ausgefuehrt" });
        expect(typeof team.arenaAusfall!.zeitpunkt).toBe("string");
        expect(team.warnings).toContain("arena_ausgefallen:nicht_ausgefuehrt");
        // Die Brücke rechnet unveraendert weiter -- NUR die Markierung ist neu.
        expect(team.resolutionSource).toBe("pps_duell");
        expect(team.pointSource).toBe("battle_mode_pps_duell_win_draw_loss");
        expect([0, 1, 2]).toContain(team.teamPoints);
      }

      const battlefield = preview.disciplinePreviews.find((d) => d.disciplineId === D2_NICHT_ARENA)!;
      for (const team of battlefield.teamResults) {
        expect(team.arenaAusfall ?? null).toBeNull();
        expect(team.warnings.some((w) => w.startsWith("arena_ausgefallen"))).toBe(false);
      }
    },
  );

  it("ein echtes Arena-Ergebnis löscht die Markierung (die Arena lief ja)", () => {
    const arena = new Map([
      ["A", { teamPoints: 2, arenaMatchSeed: "s", opponentTeamId: "B", seiten: [10, 2] as const, outcome: "win" as const }],
      ["B", { teamPoints: 0, arenaMatchSeed: "s", opponentTeamId: "A", seiten: [2, 10] as const, outcome: "loss" as const }],
    ]);
    const preview = buildLegacyMatchdayResolvePreview(vierTeams(gameState("battle")), {
      arenaTeamPointsByDisciplineId: new Map([[D1_ARENA, arena]]),
    });
    const gewichtheben = preview.disciplinePreviews.find((d) => d.disciplineId === D1_ARENA)!;
    const a = gewichtheben.teamResults.find((t) => t.teamId === "A")!;
    const b = gewichtheben.teamResults.find((t) => t.teamId === "B")!;
    const c = gewichtheben.teamResults.find((t) => t.teamId === "C")!;
    expect(a.arenaAusfall ?? null).toBeNull();
    expect(b.arenaAusfall ?? null).toBeNull();
    expect(a.resolutionSource).toBe("arena");
    // Das andere Fixture ohne Arena-Ergebnis bleibt markiert.
    expect(c.arenaAusfall).toMatchObject({ grund: "nicht_ausgefuehrt" });
    expect(c.resolutionSource).toBe("pps_duell");
  });

  it("ein EXPLIZIT erklärter Ausfallgrund (künftig: Arena-Vorlauf-Service, PR 3) wird übernommen, nicht nicht_ausgefuehrt", () => {
    const erklaert: ArenaAusfall = { grund: "timeout", detail: "Liga 1 ueber Budget", zeitpunkt: "2026-10-16T00:00:00.000Z", versuch: 1 };
    const preview = buildLegacyMatchdayResolvePreview(vierTeams(gameState("battle")), {
      arenaAusfallByDisciplineId: new Map([[D1_ARENA, erklaert]]),
    });
    const gewichtheben = preview.disciplinePreviews.find((d) => d.disciplineId === D1_ARENA)!;
    for (const team of gewichtheben.teamResults) {
      expect(team.arenaAusfall).toEqual(erklaert);
      expect(team.warnings).toContain("arena_ausgefallen:timeout");
    }
  });

  it("Manager-Save bleibt byte-identisch: arenaAusfall taucht nie auf, auch nicht fuer dieselbe Disziplin", () => {
    const preview = buildLegacyMatchdayResolvePreview(vierTeams(gameState("manager")));
    for (const disziplin of preview.disciplinePreviews) {
      for (const team of disziplin.teamResults) {
        expect(Object.prototype.hasOwnProperty.call(team, "arenaAusfall")).toBe(false);
        expect(team.warnings.some((w) => w.startsWith("arena_ausgefallen"))).toBe(false);
      }
    }
  });
});

describe("Ledger-Feld · arenaAusfall kommt im DisciplineResultWritePayload an", () => {
  it("wird aus der Preview-Zeile additiv in den Schreib-Payload übernommen — NICHT als `null`-Schlüssel auf jeder Zeile", async () => {
    const { mapLegacyMatchdayResolvePreviewToResultPayload } = await import("@/lib/resolve/legacy-matchday-result-mapper");
    const preview = buildLegacyMatchdayResolvePreview(vierTeams(gameState("battle")));
    const bundle = mapLegacyMatchdayResolvePreviewToResultPayload({
      preview,
      sourceVersion: "test",
    });
    const gewichthebenZeilen = bundle.disciplineResultPayloads.filter((p) => p.disciplineId === D1_ARENA);
    expect(gewichthebenZeilen.length).toBeGreaterThan(0);
    for (const zeile of gewichthebenZeilen) {
      expect(zeile.arenaAusfall).toMatchObject({ grund: "nicht_ausgefuehrt" });
    }
    // REGRESSION (Opus-Review): `arenaAusfall: teamResult.arenaAusfall ?? null` hätte den
    // Schlüssel auch auf JEDER Battlefield-Zeile (nicht arena-aufgelöst) als `null` angelegt --
    // additiv heißt: der Schlüssel fehlt dort komplett, nicht nur sein Wert ist null.
    const battlefieldZeilen = bundle.disciplineResultPayloads.filter((p) => p.disciplineId === D2_NICHT_ARENA);
    expect(battlefieldZeilen.length).toBeGreaterThan(0);
    for (const zeile of battlefieldZeilen) {
      expect(Object.prototype.hasOwnProperty.call(zeile, "arenaAusfall")).toBe(false);
    }
  });

  it(
    "Manager-Save: der geschriebene Payload (nicht nur die Preview) bekommt den Schlüssel arenaAusfall nie — " +
      "deckt genau die Stelle ab, die der Bit-Identitäts-Hash (nur Preview/Ledger-Lesung/Nachbuchung) NICHT prüft",
    async () => {
      const { mapLegacyMatchdayResolvePreviewToResultPayload } = await import("@/lib/resolve/legacy-matchday-result-mapper");
      const preview = buildLegacyMatchdayResolvePreview(vierTeams(gameState("manager")));
      const bundle = mapLegacyMatchdayResolvePreviewToResultPayload({ preview, sourceVersion: "test" });
      expect(bundle.disciplineResultPayloads.length).toBeGreaterThan(0);
      for (const zeile of bundle.disciplineResultPayloads) {
        expect(Object.prototype.hasOwnProperty.call(zeile, "arenaAusfall")).toBe(false);
      }
    },
  );
});

describe.skipIf(UEBERSPRINGEN)(
  "K1-SIMULATION über den ECHTEN Spielfluss (Wizard + echter Auto-Run, kein konstruierter Context)",
  () => {
  // OPUS-REVIEW-MUSTER (18.10., uebernommen aus arena-vorlauf-parity.test.ts): laut statt leise,
  // wenn ein Job, der Chromium garantiert haben SOLLTE (OLY_ARENA_CHROMIUM_PFLICHT=1), trotzdem
  // keines findet -- sonst wuerde ein kaputter Install-Schritt nur zu einer leeren, gruenen Suite
  // fuehren, nie zu einem sichtbaren Fehler.
  if (CHROMIUM_PFLICHT && !CHROMIUM_VERFUEGBAR) {
    it("OLY_ARENA_CHROMIUM_PFLICHT=1, aber kein Chromium gefunden -- Install-Schritt dieses Jobs pruefen", () => {
      throw new Error(
        "Dieser CI-Job setzt OLY_ARENA_CHROMIUM_PFLICHT=1 (Chromium MUSS installiert sein), aber " +
          "chromiumVerfuegbar() fand keines. Vermutlich ist der \"npx playwright install chromium\"-" +
          "Schritt dieses Jobs fehlgeschlagen oder wurde entfernt.",
      );
    });
    return;
  }
  it(
    "PR 3 (K1 geschlossen): jede gebuchte Zeile einer arena-aufgelösten Disziplin trägt " +
      "ENTWEDER resolutionSource:\"arena\" ODER arenaAusfall — nie weder/noch " +
      "(vor PR 3 war hier IMMER nicht_ausgefuehrt; dieser Test lief ohne arenaModus-Option, nutzt " +
      "also den Service-Default \"inline\" und damit den ECHTEN Arena-Vorlauf mit echtem Chromium)",
    async () => {
      process.env.OLY_APP_SQLITE_PATH = `/tmp/oly-arena-ausfall-k1-${Math.random().toString(36).slice(2)}.sqlite`;
      const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
      const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
      const { fuehreLigaSetupDraftAus } = await import("@/lib/game/league-setup-draft-service");
      const { applyGameModeOwnership } = await import("@/lib/foundation/team-control-settings");
      const { runLocalMatchdayAutoRun, MATCHDAY_AUTO_RUN_CONFIRM_TOKEN } = await import("@/lib/season/matchday-auto-run-service");
      const { ADVANCE_MATCHDAY_CONFIRM_TOKEN, executeMatchdayAdvance } = await import("@/lib/season/matchday-progress-service");

      const persistence = createPersistenceService();
      persistence.bootstrapSingleplayerSave();
      const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
      const preview = previewNewGameSetup(input);
      const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
      const saveId = angelegt.save.saveId;
      await fuehreLigaSetupDraftAus({
        persistence,
        saveId,
        seasonId: persistence.getSaveById(saveId)!.gameState.season.id,
        callerWritableTeamIds: null,
        excludeTeamIds: [],
        logPrefix: "[arena-ausfall-k1]",
      });
      const nachDraft = persistence.getSaveById(saveId)!;
      persistence.saveSingleplayerState(
        saveId,
        applyGameModeOwnership(nachDraft.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }),
      );

      const seasonId = persistence.getSaveById(saveId)!.gameState.season.id;

      /**
       * NICHT-DETERMINISMUS DES SPIELPLANS, BEHOBEN STATT TOLERIERT (Opus-Root-Cause-Fund,
       * 17.10., blockierte vorher PR #1270/#1271 mit ~11% Fehlquote -- s. CI-Runs 39054721770 und
       * 39056390593: SELBER Testfile, SELBE Assertion, auf zwei voellig unabhaengigen PRs ohne
       * jede Beruehrung von Standings oder Disziplin-Scheduling rot, weil `saveId` (und damit der
       * Spielplan-Seed in `buildSeasonSeededDisciplineSchedule`) pro Testlauf zufaellig ist.
       * Spieltag 1 war deshalb NICHT garantiert eine arena-aufgeloeste Disziplin.
       *
       * BEWEIS, DASS 4 VERSUCHE GENUEGEN (kein Zufall, keine Wahrscheinlichkeit): von 20
       * Disziplinen sind STAND 16.11. NUR 2 nicht arena-aufgeloest (mini-dm, battlefield -- football
       * seit der NFL-Motorrunde 15.11. nicht mehr; die Zaehlung unten mit 3 bleibt als Obergrenze gueltig,
       * s. ARENA_RESOLVED_DISCIPLINE_IDS) -- diese Zahl ist seit mehreren seitherigen
       * Produktivierungsrunden (Basketball/I-Spy/TDM/Hockey) kleiner als die "7" einer frueheren
       * Fassung dieses Kommentars, was das Argument unten nur GROSSZUEGIGER macht, nicht knapper.
       * Jeder Spieltag zieht 2 Disziplinen. Aus 3 Nicht-Arena-Disziplinen laesst sich hoechstens 1
       * Spieltag bilden, der BEIDE Disziplinen nicht-arena zieht (1 Paar = 2 Stueck) -- die dritte,
       * uebrige Nicht-Arena-Disziplin MUSS mit einer Arena-Disziplin auf einem weiteren Spieltag
       * paaren. Unter den ersten 4 Versuchen (mit viel Luft gegenueber den tatsaechlich hoechstens
       * 2 noetigen) steckt also, egal wie der Shuffle-Seed faellt, IMMER mindestens eine
       * Arena-Disziplin -- ein Zaehlargument (Schubfachprinzip), keine Haeufigkeitsmessung. In
       * Battle Mode (Saison mit `repeat: 2`, zwei unabhaengige Halbserien-Shuffles von je allen 20
       * Disziplinen) gilt das Argument fuer die erste Halbserie, also fuer Spieltag 1 der Saison,
       * identisch.
       *
       * Findet die Schleife nach 4 Spieltagen trotzdem keine Arena-Zeile, ist NICHT Pech am Werk,
       * sondern entweder der Spielplan-Generator hat sich geaendert (eine neue Disziplin kam dazu/
       * eine Arena-Disziplin verschwand aus der Menge) oder etwas anderes ist strukturell kaputt
       * -- in jedem Fall soll der Test DANN laut scheitern, nicht lautlos bis zum Zeitlimit
       * weiterlaufen.
       */
      const MAX_SPIELTAGE_BIS_ARENA_DISZIPLIN = 4;
      let arenaDisziplinenZeilen: ReturnType<typeof filtereArenaZeilen> = [];
      let zeilen: ReturnType<typeof filtereArenaZeilen> = [];

      function filtereArenaZeilen(gameState: GameState) {
        return (gameState.seasonState.disciplineResults ?? []).filter((z) => z.matchdayResultId && z.disciplineId);
      }

      for (let versuch = 1; versuch <= MAX_SPIELTAGE_BIS_ARENA_DISZIPLIN; versuch += 1) {
        const aktuell = persistence.getSaveById(saveId)!;
        const matchdayId = aktuell.gameState.matchdayState.matchdayId;
        // GENAU der Pfad, den Bühne/Cockpit/Skripte nehmen -- OHNE arenaModus-Option. Vor PR 3
        // bedeutete das "kein Arena-Vorlauf existiert" (die K1-Lücke). Seit PR 3 greift der
        // Service-Default `"inline"` (Plan Abschnitt 2.4) -- derselbe Aufruf fährt jetzt einen
        // ECHTEN Arena-Vorlauf mit echtem Chromium.
        const lauf = await runLocalMatchdayAutoRun(
          {
            saveId,
            seasonId,
            matchdayId,
            source: "sqlite",
            execute: true,
            dryRun: false,
            confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
            options: { includeWarningLineups: true, overwriteExistingLineups: true, stopOnTie: false, advanceAfterCashApply: false },
          },
          persistence,
        );
        expect(lauf.ok, `Spieltag ${versuch} (${matchdayId}): ${lauf.blockingReasons.join(" | ")}`).toBe(true);

        zeilen = filtereArenaZeilen(persistence.getSaveById(saveId)!.gameState);
        // VIERER-POD-FUND (03.11., vierte Instanz derselben Fehlerklasse wie u.a. 623e6e8c9): eine
        // Vierer-Pod-Disziplin (Mini-DM/Battlefield/Staffel/Takeshi) ist zwar arena-aufgeloest,
        // bucht aber ueber ihren eigenen Pod-Pfad (resolutionSource "mini_dm_pod", "quelle":"bahn"
        // o.ae.), nie ueber "arena" oder arenaAusfall -- genau das wollte dieser Test gar nicht
        // pruefen (er prueft den Arena-Duell-Vorlauf), muss Pod-Disziplinen also ausschliessen.
        arenaDisziplinenZeilen = zeilen.filter(
          (z) => ARENA_RESOLVED_DISCIPLINE_IDS.has(z.disciplineId) && !isViererPodDiscipline(z.disciplineId),
        );
        if (arenaDisziplinenZeilen.length > 0) break;
        if (versuch === MAX_SPIELTAGE_BIS_ARENA_DISZIPLIN) break;

        const vorschub = await executeMatchdayAdvance(
          { saveId, seasonId, source: "sqlite", execute: true, confirm: ADVANCE_MATCHDAY_CONFIRM_TOKEN },
          persistence,
        );
        expect(vorschub.ok && vorschub.applied, `Spieltagswechsel nach ${matchdayId}: ${vorschub.blockingReasons?.join(" | ") ?? ""}`).toBe(
          true,
        );
      }

      expect(
        arenaDisziplinenZeilen.length,
        `keine Arena-Disziplin in den ersten ${MAX_SPIELTAGE_BIS_ARENA_DISZIPLIN} Spieltagen gefunden -- das widerspricht dem ` +
          "Schubfach-Beweis oben (7 Nicht-Arena-Disziplinen reichen nur fuer 3 reine Nicht-Arena-Spieltage). " +
          "Hat sich ARENA_RESOLVED_DISCIPLINE_IDS oder die Gesamtzahl der Disziplinen geaendert? Dann muss " +
          "MAX_SPIELTAGE_BIS_ARENA_DISZIPLIN hier neu hergeleitet werden, statt den Test nur laenger laufen zu lassen.",
      ).toBeGreaterThan(0);

      // ENTWEDER "arena" ODER arenaAusfall -- nie weder/noch (das waere wieder die K1-Luecke).
      const wederNoch = arenaDisziplinenZeilen.filter(
        (z) => z.resolutionSource !== "arena" && !(z.arenaAusfall as ArenaAusfall | null | undefined),
      );
      expect(wederNoch, JSON.stringify(wederNoch.slice(0, 3))).toHaveLength(0);
      const arenaZeilen = arenaDisziplinenZeilen.filter((z) => z.resolutionSource === "arena");
      const ausfallZeilen = arenaDisziplinenZeilen.filter((z) => z.arenaAusfall);
      console.log(`[arena-ausfall-k1-pr3] arena=${arenaZeilen.length} ausfall=${ausfallZeilen.length} gesamt=${arenaDisziplinenZeilen.length}`);
      // KEIN `nicht_ausgefuehrt` mehr unter echtem Chromium -- das waere wieder die K1-Luecke.
      const nichtAusgefuehrt = ausfallZeilen.filter((z) => (z.arenaAusfall as ArenaAusfall).grund === "nicht_ausgefuehrt");
      expect(nichtAusgefuehrt, JSON.stringify(nichtAusgefuehrt.slice(0, 3))).toHaveLength(0);
      for (const zeile of arenaDisziplinenZeilen) {
        // Ob ueber die Arena oder die Bruecke -- beide buchen gueltige 0/1/2 (3 = Sieg in 5er/6er-Disziplin, Drei-Punkte-Regel).
        expect([0, 1, 2, 3]).toContain(zeile.teamPoints);
      }

      // Gegenprobe: eine NICHT arena-aufgeloeste Disziplin (egal auf welchem der gelaufenen
      // Spieltage) bleibt unmarkiert.
      const nichtArenaZeilen = zeilen.filter((z) => !ARENA_RESOLVED_DISCIPLINE_IDS.has(z.disciplineId));
      for (const zeile of nichtArenaZeilen) {
        expect(zeile.arenaAusfall ?? null).toBeNull();
      }
    },
    // ZEITGRENZE, GEMESSEN STATT GERATEN (17.10.): der Worst Case (alle 4 Spieltage gebraucht, s.
    // Schubfach-Beweis oben) wurde lokal zweimal durch bewussten Zwang (Fruehausstieg kurzzeitig
    // abgeschaltet) nachgestellt -- 315s und 265s fuer Liga-Draft (32 Teams) + 4x Auto-Run + 3x
    // Spieltagswechsel. CI laeuft fuer denselben Wizard-/Draft-/Auto-Run-Pfad nachweislich ~1,4x
    // langsamer als lokal (Task #164, `tests/battle-mode-auto-run-invarianten.test.ts`-Kommentar:
    // 11m20s lokal / 16m13s CI fuer die volle Suite). 315s x 1,4 ≈ 440s -- 600s geben darauf noch
    // gut 35 % Reserve, statt eine Zahl zu raten.
    //
    // PR 3: dieser Lauf faehrt jetzt ECHTES Chromium inline (bis zu zwei Arena-Disziplinen je
    // Spieltag, WEG B) zusaetzlich zum oben bereits eingepreisten Worst-Case-Pfad -- die 600s
    // Grenze bleibt (keine neue, nur angenommene Zahl), die gemessenen Vollzeiten unten (Abnahme-
    // Check #1) bestaetigen, dass das Budget auch mit Arena-Vorlauf reicht.
    600_000,
  );
  },
);
