import { describe, expect, it, vi } from "vitest";

/**
 * VERALTETE VORSCHAU WIRD NEU GERECHNET, DER SPIELTAG HAENGT NIE (20.12., Fund aus der Live-Messung am Abbild "CF new",
 * Spieltag 11 = erster Spieltag nach Oeffnung des Saisonmitte-Fensters).
 *
 * LAGE: waehrend der Arena-Vorlauf rechnet, laeuft im Hintergrund der KI-Fensterlauf und tauscht Spieler zwischen den Kadern. Beim Buchen
 * passt der Eingabe-Fingerabdruck nicht mehr (Divergenz), der erzwungene zweite Vorlauf sieht die neuen Kader -- die KI-Aufstellungen nennen
 * aber noch Spieler, die gegangen sind. Vorher endete der Auto-Run dann OHNE Buchung und OHNE Sperrgrund (`ok`), der Spieltag blieb stehen
 * (`result_apply_missing_for_current_matchday`).
 *
 * NACHGESTELLT: der gefaelschte Arena-Runner (kein Chromium) tauscht beim ersten Aufruf einen aufgestellten Spieler eines KI-Teams zu einem
 * anderen Team -- genau das, was der Fensterlauf mitten im Vorlauf tut. Erwartet: der Auto-Run setzt sich neu auf, ersetzt die veralteten
 * Aufstellungen, rechnet den Vorlauf neu und BUCHT den Spieltag mit Arena-Zeilen.
 */

const hebel = { arenaAufrufe: 0, beimErstenAufruf: null as null | (() => void) };

vi.mock("@/lib/battle/arena-headless-runner", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/battle/arena-headless-runner")>();
  const helfer = await import("@/tests/helpers/mini-dm-ffa-battle-save");
  return {
    ...original,
    runArenaFixtures: async (_gameState: unknown, fixtures: { homeTeamId: string; awayTeamId: string }[]) => {
      hebel.arenaAufrufe += 1;
      if (hebel.arenaAufrufe === 1) hebel.beimErstenAufruf?.();
      return fixtures.map((fixture) => ({
        homeTeamId: fixture.homeTeamId,
        awayTeamId: fixture.awayTeamId,
        seiten: [1, 0] as [number, number],
        boxscore: [],
      }));
    },
    runMiniDmFfaPodFixtures: helfer.buildHarmlosenMiniDmFfaFakeRunner(),
    runBattlefieldPodFixtures: helfer.buildHarmlosenBattlefieldPodFakeRunner(),
    runBahnPodFixtures: helfer.buildHarmlosenBahnPodFakeRunner(),
  };
});

const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
const { applyGameModeOwnership } = await import("@/lib/foundation/team-control-settings");
const { fuehreLigaSetupDraftAus } = await import("@/lib/game/league-setup-draft-service");
const { applyAiLegacyLineupBatchLocally } = await import("@/lib/ai/ai-legacy-lineup-batch-apply-service");
const { MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, runLocalMatchdayAutoRun } = await import("@/lib/season/matchday-auto-run-service");
const { ARENA_RESOLVED_DISCIPLINE_IDS } = await import("@/lib/battle/arena-resolved-disciplines");
const { isViererPodDiscipline } = await import("@/lib/season/season-discipline-schedule");
const { invalidateLocalTransfermarktCachesForSave } = await import("@/lib/market/transfermarkt-local-service");

async function bauSaveMitDuellDisziplin() {
  for (let versuch = 1; versuch <= 3; versuch += 1) {
    process.env.OLY_APP_SQLITE_PATH = `/tmp/oly-vorschau-veraltet-${Math.random().toString(36).slice(2)}.sqlite`;
    const persistence = createPersistenceService();
    persistence.bootstrapSingleplayerSave();
    const input = { presetId: "solo_1" as const, gameMode: "battle" as const };
    const preview = previewNewGameSetup(input);
    const angelegt = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence, { ownerId: null });
    const saveId = angelegt.save.saveId;
    // Die Disziplinen stehen schon vor dem Draft fest: ein unpassender Save kostet so Sekunden statt eines ganzen
    // Drafts. Der zweite Draft sprengte sonst die Zeitgrenze (22.12.; wie tests/arena-quick-sim-vorlauf.test.ts, 16.11.).
    const frisch = persistence.getSaveById(saveId)!.gameState;
    const vorab = (frisch.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === frisch.matchdayState.matchdayId);
    const passt = [vorab?.discipline1?.disciplineId, vorab?.discipline2?.disciplineId].some(
      (id) => id != null && ARENA_RESOLVED_DISCIPLINE_IDS.has(id) && !isViererPodDiscipline(id),
    );
    if (!passt) {
      invalidateLocalTransfermarktCachesForSave(saveId);
      continue;
    }
    await fuehreLigaSetupDraftAus({
      persistence,
      saveId,
      seasonId: persistence.getSaveById(saveId)!.gameState.season.id,
      callerWritableTeamIds: null,
      excludeTeamIds: [],
      logPrefix: "[vorschau-veraltet-test]",
    });
    const nachDraft = persistence.getSaveById(saveId)!;
    persistence.saveSingleplayerState(
      saveId,
      applyGameModeOwnership(nachDraft.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] }),
    );
    // Wie im Saisonlauf: alle Teams KI, Aufstellungs-Anwendung an -- nur dann ersetzt der Auto-Run veraltete Entwuerfe selbst.
    const eingestellt = persistence.getSaveById(saveId)!;
    const bisherigeEinstellungen = eingestellt.gameState.seasonState.teamControlSettings ?? {};
    persistence.saveSingleplayerState(saveId, {
      ...eingestellt.gameState,
      seasonState: {
        ...eingestellt.gameState.seasonState,
        teamControlSettings: Object.fromEntries(
          eingestellt.gameState.teams.map((team) => [
            team.teamId,
            {
              ...bisherigeEinstellungen[team.teamId],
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
        ),
      },
    });
    const aktuell = persistence.getSaveById(saveId)!;
    const matchdayId = aktuell.gameState.matchdayState.matchdayId;
    const spieltag = (aktuell.gameState.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
    const arenaIds = [spieltag?.discipline1?.disciplineId, spieltag?.discipline2?.disciplineId].filter(
      (id): id is string => id != null && ARENA_RESOLVED_DISCIPLINE_IDS.has(id) && !isViererPodDiscipline(id),
    );
    if (arenaIds.length === 0) {
      invalidateLocalTransfermarktCachesForSave(saveId);
      continue;
    }
    return { persistence, saveId, seasonId: aktuell.gameState.season.id, matchdayId, arenaIds };
  }
  throw new Error("bauSaveMitDuellDisziplin: drei Saves ohne Duell-Disziplin an Spieltag 1.");
}

describe("Arena-Vorschau veraltet · Auto-Run setzt neu auf statt zu haengen", () => {
  it(
    "ein Spieler wechselt waehrend des Vorlaufs das Team: der Spieltag wird trotzdem mit Arena-Zeilen gebucht",
    async () => {
      const { persistence, saveId, seasonId, matchdayId, arenaIds } = await bauSaveMitDuellDisziplin();
      const scope = { saveId, seasonId, matchdayId };

      // KI-Aufstellungen wie im echten Lauf (der Auto-Run erzeugt sie selbst, hier vorab, um einen aufgestellten Spieler zu finden).
      applyAiLegacyLineupBatchLocally({ ...scope, dryRun: false, includeWarningTeams: true, overwriteExisting: true }, persistence);
      const vorher = persistence.getSaveById(saveId)!.gameState;
      const entwurf = (vorher.seasonState.lineupDrafts ?? []).find(
        (d) => d.matchdayId === matchdayId && d.entries.some((e) => (e as { playerId?: string }).playerId),
      )!;
      const wechsler = (entwurf.entries.find((e) => (e as { playerId?: string }).playerId) as { playerId: string }).playerId;
      const zielTeamId = vorher.teams.find((team) => team.teamId !== entwurf.teamId)!.teamId;

      // Der Fensterlauf: mitten im ersten Arena-Lauf wechselt der aufgestellte Spieler das Team.
      hebel.arenaAufrufe = 0;
      hebel.beimErstenAufruf = () => {
        const stand = persistence.getSaveById(saveId)!.gameState;
        persistence.saveSingleplayerState(saveId, {
          ...stand,
          rosters: stand.rosters.map((eintrag) =>
            eintrag.playerId === wechsler && eintrag.teamId === entwurf.teamId ? { ...eintrag, teamId: zielTeamId } : eintrag,
          ),
        });
      };

      const warnungen = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      let lauf;
      try {
        lauf = await runLocalMatchdayAutoRun(
          {
            ...scope,
            source: "sqlite",
            execute: true,
            dryRun: false,
            confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN,
            options: {
              includeWarningLineups: true,
              overwriteExistingLineups: true,
              stopOnTie: false,
              advanceAfterCashApply: false,
              arenaModus: "inline",
            },
          },
          persistence,
        );
      } finally {
        hebel.beimErstenAufruf = null;
      }
      const neuAufgesetzt = warnungen.mock.calls.some((aufruf) => String(aufruf[0]).includes("wird neu aufgesetzt"));
      vi.restoreAllMocks();
      expect(lauf.blockingReasons).toEqual([]);
      expect(lauf.ok).toBe(true);
      expect(neuAufgesetzt, "der Lauf haette sich neu aufsetzen muessen").toBe(true);
      expect(lauf.steps.find((schritt) => schritt.key === "result_apply")?.status).toBe("applied");

      const nachher = persistence.getSaveById(saveId)!.gameState;
      // Gebucht, und zwar aus dem Arena-Vorlauf (kein stilles Zurueckfallen auf die Bruecke).
      const zeilen = (nachher.seasonState.disciplineResults ?? []).filter(
        (zeile) => arenaIds.includes(zeile.disciplineId) && zeile.matchdayResultId?.includes(matchdayId),
      );
      expect(zeilen.length).toBeGreaterThan(0);
      for (const zeile of zeilen) expect(zeile.resolutionSource).toBe("arena");
      // Die veraltete Aufstellung ist ersetzt: der Wechsler steht nicht mehr im Entwurf seines alten Teams.
      const neuerEntwurf = (nachher.seasonState.lineupDrafts ?? []).find((d) => d.matchdayId === matchdayId && d.teamId === entwurf.teamId);
      expect(neuerEntwurf?.entries.some((e) => (e as { playerId?: string }).playerId === wechsler)).toBe(false);
      invalidateLocalTransfermarktCachesForSave(saveId);
    },
    600_000,
  );
});
