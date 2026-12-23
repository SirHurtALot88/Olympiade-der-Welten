/**
 * KAMPF-ROLLEN (23.12.): ein über den normalen Weg „Neues Spiel“ angelegtes und gespeichertes Spiel bekommt die Regel wirklich, auf dem
 * Stand nach dem Laden und im Format-Umschlag, den Arena und Buchung lesen (Lücke wie bei #3193: eigene Tests grün, echtes Spiel ohne Regel).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { kampfRollenFuer } from "@/lib/resolve/kampf-rollen";

const DB = path.join(os.tmpdir(), `oly-kampfrollen-${process.pid}-${Date.now()}.sqlite`);
const vorher = process.env.OLY_APP_SQLITE_PATH;

describe("Kampf-Rollen im echten neuen Spiel", () => {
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

  it("der Assistent „Neues Spiel“ speichert den Stempel, und er kommt bei Arena und Buchung an", () => {
    const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-12-23T12:00:00.000Z" } as const;
    const { confirmToken } = dienst.previewNewGameSetup(eingabe);
    const { save } = dienst.applyNewGameSetup({ ...eingabe, confirmToken }, persistence);
    const gameState = persistence.getSaveById(save.saveId)!.gameState;
    const spieltag = gameState.season.matchdayIds[0]!;

    expect(gameState.seasonState.kampfRollen?.ursprung).toBe("neu");
    expect(kampfRollenFuer(gameState, spieltag)).toBe("neu");
    for (const disziplin of ["mini-dm", "battlefield"]) {
      expect(arenaFormatByDisciplineId(gameState, spieltag, disziplin)).toMatchObject({ kampfRollen: "an" });
    }
  }, 180_000);
});
