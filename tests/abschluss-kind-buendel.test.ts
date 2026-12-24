/**
 * Der zusammengebaute Kindprozess des Spieltagsabschlusses (`scripts/baue-abschluss-kind.mjs`) rechnet Feld für Feld dasselbe wie der
 * bisherige über `tsx`. Beide laufen hier wirklich, auf demselben Stand.
 */
import { execFileSync, fork } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { deserialize, serialize } from "node:v8";
import { afterAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { kindEinstieg, type NachrichtVomKind } from "@/lib/season/abschluss-nebenlauf";
import { previewMatchdayAdvance } from "@/lib/season/matchday-progress-service";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

const wurzel = process.cwd();
mkdirSync(path.join(wurzel, ".next"), { recursive: true });
const ordner = mkdtempSync(path.join(wurzel, ".next", "test-abschluss-kind-"));
const buendel = path.join(ordner, "abschluss-kind.cjs");
afterAll(() => rmSync(ordner, { recursive: true, force: true }));

/** Ein Spielstand, dessen erster Spieltag gewertet und gebucht ist, also abgeschlossen werden kann. */
function fertigerSpieltag() {
  const persistence = createPersistenceService();
  const { save } = persistence.bootstrapSingleplayerSave();
  const { gameState } = save;
  const seasonId = gameState.season.id;
  const matchdayId = gameState.matchdayState.matchdayId;
  persistence.saveSingleplayerState(save.saveId, {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      matchdayResults: [{ id: "result-1", seasonId, matchdayId } as never],
      // Beide Disziplinen gelten als gebucht (sonst ist der Spieltag nur halb gewertet).
      disciplineResults: (["d1", "d2"] as const).map((disciplineSide) => {
        const slot = getSeasonDisciplineScheduleEntry(gameState, matchdayId)?.[disciplineSide === "d1" ? "discipline1" : "discipline2"];
        return { id: `disziplin-${disciplineSide}`, matchdayResultId: "result-1", disciplineId: slot?.disciplineId, disciplineSide } as never;
      }),
      standingsApplyLogs: [
        {
          id: "standings-audit-1",
          saveId: save.saveId,
          seasonId,
          matchdayId,
          action: "apply",
          payload: {
            idempotencyKey: `standings-apply:${save.saveId}:${seasonId}:${matchdayId}`,
            totalTeams: gameState.teams.length,
            appliedTeams: gameState.teams.length,
            tieGroupsCount: 0,
            previewWarningsCount: 0,
          },
          createdAt: "2026-06-04T00:00:00.000Z",
        },
      ],
    },
  });
  return { saveId: save.saveId, seasonId };
}

async function rechne(einstieg: string, auftrag: { saveId: string; seasonId: string; stand: Uint8Array }) {
  const flags = ["--max-old-space-size=2048"];
  const kind = fork(einstieg, [], {
    env: { ...process.env, NODE_OPTIONS: flags[0] },
    execArgv: flags,
    serialization: "advanced",
    stdio: ["ignore", "ignore", "inherit", "ipc"],
  });
  const ergebnis: { fertig?: GameState; aufstellungen?: GameState; fehler?: string } = {};
  await new Promise<void>((resolve, reject) => {
    kind.on("message", (nachricht: NachrichtVomKind) => {
      if (nachricht.art === "bereit") kind.send(auftrag);
      else if (nachricht.art === "fertig") ergebnis.fertig = deserialize(nachricht.daten) as GameState;
      else if (nachricht.art === "aufstellungen") ergebnis.aufstellungen = deserialize(nachricht.daten) as GameState;
      else if (nachricht.art === "fehler") ergebnis.fehler = nachricht.fehler;
    });
    kind.on("error", reject);
    kind.on("exit", () => resolve());
  });
  return ergebnis;
}

/** Zeiten, UUIDs, Millisekunden-Kennungen und Zufallsendungen der Protokolle gelten als gleich. */
function ohneZufall(wert: unknown): string {
  return JSON.stringify(wert, (schluessel, v) => (/^(dauerMs|durationMs|elapsedMs)$/.test(schluessel) ? 0 : v))
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, "<zeit>")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<uuid>")
    .replace(/\b1[6-9]\d{11}\b/g, "<ms>")
    .replace(/(log[-_:][^"]*?)[-_][a-z0-9]{5,9}"/gi, '$1-<r>"');
}

describe("zusammengebauter Kindprozess des Abschlusses", () => {
  it("wird nur im Server-Betrieb genommen und laesst sich abschalten", () => {
    const tsx = path.join(wurzel, "lib", "season", "abschluss-nebenlauf-worker.mjs");
    const gebaut = path.join(wurzel, ".next", "abschluss-kind.cjs");
    const erwartet = existsSync(gebaut) ? gebaut : tsx;
    expect(kindEinstieg({ NODE_ENV: "production" }, wurzel)).toBe(erwartet);
    expect(kindEinstieg({ NODE_ENV: "test" }, wurzel)).toBe(tsx);
    expect(kindEinstieg({ NODE_ENV: "production", OLY_ABSCHLUSS_KIND_BUENDEL: "aus" }, wurzel)).toBe(tsx);
  });

  it(
    "rechnet Abschluss und Aufstellungen Feld fuer Feld wie der Weg ueber tsx",
    async () => {
      execFileSync(process.execPath, [path.join(wurzel, "scripts", "baue-abschluss-kind.mjs"), buendel], { env: { ...process.env, NODE_OPTIONS: "" } });
      const spiel = fertigerSpieltag();
      expect((await previewMatchdayAdvance({ ...spiel, source: "sqlite" })).blockingReasons).toEqual([]);
      const save = createPersistenceService().getSaveById(spiel.saveId)!;
      const auftrag = { ...spiel, stand: serialize(save) };
      const bisher = await rechne(kindEinstieg({ NODE_ENV: "test" }, wurzel), auftrag);
      const gebaut = await rechne(buendel, auftrag);
      expect(bisher.fehler).toBeUndefined();
      expect(gebaut.fehler).toBeUndefined();
      expect(bisher.fertig!.matchdayState.matchdayId).not.toBe(save.gameState.matchdayState.matchdayId);
      expect(ohneZufall(gebaut.fertig)).toBe(ohneZufall(bisher.fertig));
      expect(gebaut.aufstellungen != null).toBe(bisher.aufstellungen != null);
      expect(ohneZufall(gebaut.aufstellungen ?? null)).toBe(ohneZufall(bisher.aufstellungen ?? null));
    },
    240_000,
  );
});
