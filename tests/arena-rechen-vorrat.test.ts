import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { ArenaFixtureInput, BahnPodFixtureInput } from "@/lib/battle/arena-headless-runner";
import { rechneAbgabeImVoraus } from "@/lib/battle/arena-abgabe-vorrechnen";
import { leereVorrat, vorratSchluessel, vorratStand } from "@/lib/battle/arena-rechen-vorrat";
import { runArenaFixturesNode, runBahnPodFixturesNode } from "@/lib/battle/arena-node-runner";
import { buildArenaMatchSeed } from "@/lib/battle/arena-seed";
import { getManualControlTeamIds } from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { invalidateLocalTransfermarktCachesForSave } from "@/lib/market/transfermarkt-local-service";
import { findLeagueFixturesForMatchday } from "@/lib/resolve/battle-mode-arena-team-points";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildBattleModeLeagueSplitSave } from "@/tests/helpers/build-battle-mode-league-split-save";

/**
 * RECHEN-VORRAT (`lib/battle/arena-rechen-vorrat.ts`): eine Partie, die allein bzw. im Voraus gerechnet wurde, muss dasselbe liefern wie im
 * Sammellauf der ganzen Liga. Sonst würde das Vorrechnen beim Aufstellen Ergebnisse ändern.
 */

let kontext: { gameState: GameState; saveId: string; seasonId: string; matchdayId: string };

beforeAll(async () => {
  const built = await buildBattleModeLeagueSplitSave({
    sqlitePath: path.join(os.tmpdir(), `oly-arena-rechen-vorrat-${randomUUID()}.sqlite`),
    logPrefix: "[arena-rechen-vorrat]",
  });
  const matchdayId = built.persistence.getSaveById(built.saveId)!.gameState.matchdayState.matchdayId;
  applyAiLegacyLineupBatchLocally(
    { saveId: built.saveId, seasonId: built.seasonId, matchdayId, dryRun: false, includeWarningTeams: true, overwriteExisting: true },
    built.persistence,
  );
  kontext = { gameState: built.persistence.getSaveById(built.saveId)!.gameState, saveId: built.saveId, seasonId: built.seasonId, matchdayId };
}, 600_000);

afterEach(() => {
  vi.unstubAllEnvs();
  leereVorrat();
});

afterAll(() => {
  if (kontext) invalidateLocalTransfermarktCachesForSave(kontext.saveId);
});

function duelle(disziplin: string): ArenaFixtureInput[] {
  const { gameState, saveId, seasonId, matchdayId } = kontext;
  return findLeagueFixturesForMatchday(gameState, "liga1", matchdayId)
    .slice(0, 4)
    .map((f) => ({
      homeTeamId: f.homeTeamId,
      awayTeamId: f.awayTeamId,
      seed: buildArenaMatchSeed({ saveId, seasonId, matchdayId, disciplineId: disziplin, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId }),
    }));
}

/** Alles aus einem Sammellauf ohne Vorrat: so hat die Arena bisher gerechnet. */
async function ohneVorrat<T>(rechne: () => Promise<T>): Promise<T> {
  vi.stubEnv("OLY_ARENA_RECHEN_VORRAT", "aus");
  const ergebnis = await rechne();
  vi.unstubAllEnvs();
  return ergebnis;
}

describe("arena-rechen-vorrat", () => {
  it.each(["basketball", "climbing", "tdm", "speed-schach"])(
    "%s: vorgerechnet (ohne ein Team) plus Rest ergibt dasselbe wie der Sammellauf",
    async (disziplin) => {
      const fixtures = duelle(disziplin);
      const sammel = await ohneVorrat(() => runArenaFixturesNode(kontext.gameState, fixtures, disziplin));

      const nurVorrechnen = { stand: vorratStand(), ohneTeamIds: new Set([fixtures[1]!.homeTeamId]) };
      expect(await runArenaFixturesNode(kontext.gameState, fixtures, disziplin, { nurVorrechnen })).toEqual([]);

      expect(await runArenaFixturesNode(kontext.gameState, fixtures, disziplin)).toEqual(sammel);
      // Und noch einmal, jetzt komplett aus dem Vorrat.
      expect(await runArenaFixturesNode(kontext.gameState, fixtures, disziplin)).toEqual(sammel);
    },
    600_000,
  );

  it.each(["staffel", "takeshis-castle"])(
    "%s: Vierergruppen einzeln gerechnet wie im Sammellauf",
    async (disziplin) => {
      const { gameState, saveId, matchdayId } = kontext;
      const teamIds = [...new Set(findLeagueFixturesForMatchday(gameState, "liga1", matchdayId).flatMap((f) => [f.homeTeamId, f.awayTeamId]))];
      const pods: BahnPodFixtureInput[] = [0, 4].map((start) => ({
        podId: `pod-${start / 4}`,
        teamIds: teamIds.slice(start, start + 4),
        seed: `${saveId}:${matchdayId}:${disziplin}:${start}`,
      }));
      const sammel = await ohneVorrat(() => runBahnPodFixturesNode(gameState, disziplin, pods, { k: 4 }));

      // Erst nur die zweite Gruppe in den Vorrat, dann beide abrufen: die erste läuft allein.
      const nurVorrechnen = { stand: vorratStand(), ohneTeamIds: new Set([teamIds[0]!]) };
      await runBahnPodFixturesNode(gameState, disziplin, pods, { k: 4, nurVorrechnen });
      expect(await runBahnPodFixturesNode(gameState, disziplin, pods, { k: 4 })).toEqual(sammel);
    },
    600_000,
  );

  it("der Schlüssel ändert sich mit allem, was in den Motor geht, nicht mit dem Lade-Kader", () => {
    const auftrag = { art: "bahnPod", disziplin: "staffel", bootstrap: { heim: [1] }, pods: [{ seed: 1, teams: [[{ n: "a", wert: 50 }]] }] };
    const [vorher] = vorratSchluessel(auftrag);
    expect(vorratSchluessel({ ...auftrag, bootstrap: { heim: [2] } })[0]).toBe(vorher);
    expect(vorratSchluessel({ ...auftrag, disziplin: "takeshis-castle" })[0]).not.toBe(vorher);
    expect(vorratSchluessel({ ...auftrag, pods: [{ seed: 1, teams: [[{ n: "a", wert: 51 }]] }] })[0]).not.toBe(vorher);
  });

  it("Vorrechnen beim Bestätigen schreibt nichts in den Spielstand", async () => {
    const { gameState, saveId, seasonId, matchdayId } = kontext;
    const persistence = createPersistenceService();
    const teamId = [...getManualControlTeamIds(gameState)][0] ?? gameState.teams[0]!.teamId;
    const draft = gameState.seasonState.lineupDrafts!.find((d) => d.teamId === teamId && d.matchdayId === matchdayId)!;
    const vorher = persistence.getSaveById(saveId)!;
    const versionVorher = persistence.getSaveVersionMetadata(saveId);

    await rechneAbgabeImVoraus({ params: { saveId, seasonId, matchdayId, teamId }, entries: draft.entries, modifiers: draft.modifiers, arenaDirekt: true });

    expect(persistence.getSaveVersionMetadata(saveId)).toEqual(versionVorher);
    expect(persistence.getSaveById(saveId)!.gameState.seasonState.lineupDrafts).toEqual(vorher.gameState.seasonState.lineupDrafts);
  }, 600_000);
});
