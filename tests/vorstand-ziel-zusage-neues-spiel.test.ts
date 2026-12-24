/**
 * VORSTAND_ZIEL_ZUSAGE (24.12.): ein über den normalen Weg „Neues Spiel“ angelegtes und gespeichertes Spiel bekommt die Regel wirklich,
 * und vor dem Draft lässt sich beim Antreiber Stronghold Crusaders ein höheres Ziel anbieten (Chris' Fall).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { baueHebelSpalten } from "@/lib/finance/budget-hebel-zeilen";
import { BUDGET_VORSCHLAG, beurteileBudgetWahl } from "@/lib/finance/vorstand-budget-gespraech";
import { vorstandZielZusageFuer } from "@/lib/resolve/vorstand-ziel-zusage";

const DB = path.join(os.tmpdir(), `oly-zielzusage-${process.pid}-${Date.now()}.sqlite`);
const vorher = process.env.OLY_APP_SQLITE_PATH;

describe("Höheres Ziel im echten neuen Spiel", () => {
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

  it("Stempel gespeichert; „Ehrgeizig“ und „Angriff“ sind vor dem Draft wählbar", () => {
    const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-12-24T12:00:00.000Z" } as const;
    const { confirmToken } = dienst.previewNewGameSetup(eingabe);
    const { save } = dienst.applyNewGameSetup({ ...eingabe, confirmToken }, persistence);
    const gameState = persistence.getSaveById(save.saveId)!.gameState;

    expect(gameState.seasonState.vorstandZielZusage?.wechsel).toEqual([{ ab: null, format: "neu" }]);
    expect(vorstandZielZusageFuer(gameState)).toBe("neu");

    const vorschlag = beurteileBudgetWahl(gameState, "S-C", BUDGET_VORSCHLAG);
    const zeilen = baueHebelSpalten(gameState, "S-C", BUDGET_VORSCHLAG, vorschlag.quoteBasis, false).ambition;
    console.log(vorschlag.charakter, vorschlag.quoteBasis, vorschlag.gewicht, zeilen.map((z) => `${z.name} | ${z.gross} % | ${z.text} | +${z.zusage} −${z.bitte} | ${z.gesperrt ?? "frei"}`));
    for (const stufe of ["1", "2"]) expect(zeilen.find((z) => z.schluessel === stufe)?.gesperrt).toBeNull();
  }, 180_000);
});
