/**
 * LESEN NUR FUER DEN BESITZER (22.12.): Angebote, Wunsch und Vormerkungen verraten Kasse und Angebote eines Teams.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DB = path.join(os.tmpdir(), `oly-angebote-besitz-${process.pid}-${Date.now()}.sqlite`);
const vorher = process.env.OLY_APP_SQLITE_PATH;

describe("Transfer-Routen: Lesen prueft den Besitz", () => {
  let saveId = "";
  let meins = "";
  let fremd = "";
  const routen: Record<string, (request: Request) => Promise<Response>> = {};

  beforeAll(async () => {
    process.env.OLY_APP_SQLITE_PATH = DB;
    const persistence = (await import("@/lib/persistence/persistence-service")).createPersistenceService();
    const save = persistence.createFreshSeasonOneSave({ name: "besitz" });
    saveId = save.saveId;
    const teams = save.gameState.teams;
    meins = teams[0]!.teamId;
    fremd = teams[1]!.teamId;
    persistence.saveSingleplayerState(saveId, {
      ...save.gameState,
      seasonState: {
        ...save.gameState.seasonState,
        teamControlSettings: {
          ...save.gameState.seasonState.teamControlSettings,
          [meins]: { ...save.gameState.seasonState.teamControlSettings?.[meins]!, teamId: meins, controlMode: "manual", ownerId: "user_local" },
          [fremd]: { ...save.gameState.seasonState.teamControlSettings?.[fremd]!, teamId: fremd, controlMode: "manual", ownerId: "franky" },
        },
      },
    });
    routen.angebote = (await import("@/app/api/transfermarkt/angebote/route")).POST;
    routen.verkauf = (await import("@/app/api/transfermarkt/sell-vormerken/route")).POST;
    routen.kauf = (await import("@/app/api/transfermarkt/buy-vormerken/route")).POST;
    routen.liste = (await import("@/app/api/transfermarkt/vormerkungen/route")).POST;
  }, 120_000);

  afterAll(() => {
    if (vorher === undefined) delete process.env.OLY_APP_SQLITE_PATH;
    else process.env.OLY_APP_SQLITE_PATH = vorher;
    for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
  });

  const frage = (route: string, teamId: string, rest: Record<string, unknown> = {}) =>
    routen[route]!(new Request("http://x/api", { method: "POST", body: JSON.stringify({ saveId, teamId, aktion: "lesen", ...rest }) }));

  it.each(["angebote", "verkauf", "kauf", "liste"])("%s: eigenes Team lesbar, fremdes 403", async (route) => {
    expect((await frage(route, meins)).status).toBe(200);
    expect((await frage(route, fremd)).status).toBe(403);
  });

  it("auch Wunsch und Spielergespraech nur fuer den Besitzer", async () => {
    expect((await frage("angebote", fremd, { aktion: "wunsch", playerId: "p" })).status).toBe(403);
    expect((await frage("angebote", fremd, { aktion: "spieler_lesen", angebotId: "a" })).status).toBe(403);
  });
});
