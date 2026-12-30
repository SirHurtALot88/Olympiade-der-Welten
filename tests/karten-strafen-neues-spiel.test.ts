/** Regel KARTEN_STRAFEN (30.12.): ein ueber den normalen Weg angelegtes neues Spiel traegt den Stempel auch nach Speichern und Laden. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { kartenStrafenFuer } from "@/lib/resolve/karten-strafen";

const DB = path.join(os.tmpdir(), `oly-karten-strafen-neu-${process.pid}-${Date.now()}.sqlite`);
const ENV = ["OLY_APP_SQLITE_PATH", "OLY_KARTEN_STRAFEN", "NEXT_PUBLIC_OLY_KARTEN_STRAFEN"] as const;
const vorher: Record<string, string | undefined> = {};

describe("Kartenstrafen im neuen Spiel", () => {
  let dienst: typeof import("@/lib/game/new-game-setup-service");
  let persistence: import("@/lib/persistence/types").PersistenceService;

  beforeAll(async () => {
    for (const n of ENV) {
      vorher[n] = process.env[n];
      delete process.env[n];
    }
    process.env.OLY_APP_SQLITE_PATH = DB;
    dienst = await import("@/lib/game/new-game-setup-service");
    persistence = (await import("@/lib/persistence/persistence-service")).createPersistenceService();
  }, 120_000);

  afterAll(() => {
    for (const n of ENV) {
      if (vorher[n] === undefined) delete process.env[n];
      else process.env[n] = vorher[n];
    }
    for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
  });

  it.each([
    ["Assistent Neues Spiel", () => {
      const eingabe = { presetId: "solo_1", gameMode: "battle" } as const;
      return dienst.applyNewGameSetup({ ...eingabe, confirmToken: dienst.previewNewGameSetup(eingabe).confirmToken }, persistence).save.saveId;
    }],
    ["Schnellstart im Cockpit", () => dienst.createSchnellstartSave({ name: "Strafen" }, persistence).saveId],
  ])("%s: Stempel steht", (_weg, anlegen) => {
    const gs = persistence.getSaveById(anlegen())!.gameState;
    expect(gs.seasonState.kartenStrafen?.ursprung).toBe("neu");
    expect(kartenStrafenFuer(gs, gs.season.matchdayIds[0])).toBe("neu");
  }, 180_000);
});
