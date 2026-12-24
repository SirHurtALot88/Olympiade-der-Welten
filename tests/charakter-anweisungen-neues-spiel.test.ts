/**
 * Charakter und Anweisungen (23.12.): ein ueber den normalen Weg angelegtes neues Spiel hat die Regel wirklich, und sie kommt auf allen Wegen am Motor an.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { charakterAnweisungenFuer } from "@/lib/resolve/charakter-anweisungen";

const DB = path.join(os.tmpdir(), `oly-charakter-neu-${process.pid}-${Date.now()}.sqlite`);
const ENV = ["OLY_APP_SQLITE_PATH", "OLY_CHARAKTER", "NEXT_PUBLIC_OLY_CHARAKTER"] as const;
const vorher: Record<string, string | undefined> = {};

describe("Charakter und Anweisungen im neuen Spiel", () => {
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
    ["Schnellstart im Cockpit", () => dienst.createSchnellstartSave({ name: "Charakter" }, persistence).saveId],
  ])("%s, gespeichert und neu geladen: Stempel und Umschlag stehen", (_weg, anlegen) => {
    const gs = persistence.getSaveById(anlegen())!.gameState;
    const md = gs.matchdayState?.matchdayId ?? gs.season.matchdayIds[0]!;
    expect(charakterAnweisungenFuer(gs, md)).toBe("neu");
    for (const disziplin of ["tdm", "time-trial", "alle"]) {
      expect(arenaFormatByDisciplineId(gs, md, disziplin)?.charakter, disziplin).toBe("neu");
    }
    expect(arenaFormatByDisciplineId(gs, md, "hockey")?.charakter).toBeUndefined();
  }, 180_000);
});
