/**
 * Cockpit-Knopf „Neues Spiel / Season 1 starten“ (22.12.): er muss dieselben Regel-Stempel setzen wie der
 * Assistent „Neues Spiel“. Vorher legte er den blanken Seed an, also ein Spiel mit lauter alten Regeln.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB = path.join(os.tmpdir(), `oly-schnellstart-${process.pid}-${Date.now()}.sqlite`);
const vorher = process.env.OLY_APP_SQLITE_PATH;

describe("Schnellstart aus dem Cockpit", () => {
  let dienst: typeof import("@/lib/game/new-game-setup-service");
  let persistence: import("@/lib/persistence/types").PersistenceService;

  beforeAll(async () => {
    process.env.OLY_APP_SQLITE_PATH = DB;
    dienst = await import("@/lib/game/new-game-setup-service");
    persistence = (await import("@/lib/persistence/persistence-service")).createPersistenceService();
  }, 120_000);

  afterAll(() => {
    if (vorher === undefined) delete process.env.OLY_APP_SQLITE_PATH;
    else process.env.OLY_APP_SQLITE_PATH = vorher;
    for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
  });

  it("traegt dieselben Stempel wie ein neues Spiel aus dem Assistenten und kein Menschen-Team", () => {
    const save = dienst.createSchnellstartSave({ name: "Schnellstart" }, persistence);
    const gespeichert = persistence.getSaveById(save.saveId)!.gameState;
    const assistent = dienst.buildNewGameStateFromBaseline({ presetId: "solo_1", gameMode: "battle", saveId: "vergleich" }).gameState;

    const stempel = (zustand: typeof assistent) =>
      Object.fromEntries(
        Object.entries(zustand.seasonState as unknown as Record<string, unknown>)
          .filter(([, wert]) => wert !== null && typeof wert === "object" && "ursprung" in (wert as object))
          .map(([schluessel, wert]) => [schluessel, (wert as { modus?: unknown }).modus ?? null]),
      );
    expect(Object.keys(stempel(assistent)).length).toBeGreaterThan(20);
    expect(stempel(gespeichert)).toEqual(stempel(assistent));
    const fehlend = Object.keys(assistent.seasonState).filter((k) => !(k in gespeichert.seasonState) && k !== "newGameFlow");
    expect(fehlend).toEqual([]);
    expect(gespeichert.scenarioMeta?.gameMode).toBe("battle");
    expect(gespeichert.teams.some((team) => team.humanControlled)).toBe(false);
    expect(persistence.getActiveSave(null)?.saveId).toBe(save.saveId);
  }, 180_000);
});
