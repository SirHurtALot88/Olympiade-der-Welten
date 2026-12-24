/**
 * SCHNELLER PICK (24.12.): die sofortige Draft-Sicht (`vorschauSpaeter`) rechnet nur das Team am Zug; die übrigen Top 3 werden
 * nachgeholt. Gepinnt: nach dem Nachholen ist die Sicht dieselbe wie ohne den Schalter, außer den Top 3 ist auch vorher alles
 * gleich, und ein weitergegangener Stand bricht das Nachholen ab.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

const DB = path.join(os.tmpdir(), `oly-draft-vorschau-${process.pid}-${Date.now()}.sqlite`);

let gameState: GameState;
let saveId = "";
let team = "";
let modul: typeof import("@/lib/draft/liga-draft-ansicht");

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const dienst = await import("@/lib/draft/liga-draft-dienst");
  modul = await import("@/lib/draft/liga-draft-ansicht");
  const persistence = createPersistenceService();
  const frisch = persistence.createFreshSeasonOneSave({ name: "vorschau" });
  saveId = frisch.saveId;
  team = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[team] = { ...settings[team]!, controlMode: "manual", ownerId: "user_local" };
  persistence.saveSingleplayerState(saveId, { ...frisch.gameState, seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings } });
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [team], regeln: { maxRunden: 2, maxPicksJeTeam: 2 } });
  expect(dienst.laufeKiZuege({ persistence, saveId, maxPicks: 200 }).halt).toBe("mensch_am_zug");
  gameState = persistence.getSaveById(saveId)!.gameState;
}, 240_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Draft-Sicht mit nachgeholter Vorschau", () => {
  /** Derselbe Stand mit anderer Änderungszeit: rechnet am Merker vorbei (die Save-Kennung selbst ist die Saat der KI). */
  const als = (marke: string): GameState => ({
    ...gameState,
    seasonState: { ...gameState.seasonState, ligaDraft: { ...gameState.seasonState.ligaDraft!, aktualisiertAm: marke } },
  });
  const sicht = (stand: GameState, vorschauSpaeter = false) =>
    modul.baueLigaDraftAnsicht({ gameState: stand, saveId, betrachterTeamId: team, vorschau: 12, verlaufLimit: 0, ...(vorschauSpaeter ? { vorschauSpaeter: true } : {}) })!;

  it("sofort: eigener Vorschlag wie voll, spätere Züge offen; nach dem Nachholen gleich der vollen Sicht", async () => {
    const sofort = sicht(als("sofort"), true);
    expect(sofort.mein!.vorschlag.length).toBeGreaterThan(0);
    expect(sofort.vorschauOffen).toBe(true);
    expect(sofort.naechste.slice(1).some((zug) => zug.automatisch && zug.top3 == null)).toBe(true);

    expect(await modul.fuelleDraftVorschau({ gameState: als("sofort"), saveId, betrachterTeamId: team, vorschau: 12, vorbei: () => false })).toBe(true);
    const danach = sicht(als("sofort"), true);
    const voll = sicht(als("voll"));
    expect(danach.vorschauOffen).toBeUndefined();
    expect(danach.naechste).toEqual(voll.naechste);
    expect(danach.mein).toEqual(voll.mein);
    expect(danach.gefragt).toEqual(voll.gefragt);
    expect(sofort.mein!.vorschlag).toEqual(voll.mein!.vorschlag);
    expect(sofort.teams).toEqual(voll.teams);
    expect(sofort.verlauf).toEqual(voll.verlauf);
  }, 240_000);

  it("ist der Stand weitergegangen, bricht das Nachholen ab", async () => {
    expect(await modul.fuelleDraftVorschau({ gameState: als("abbruch"), saveId, betrachterTeamId: team, vorschau: 12, vorbei: () => true })).toBe(false);
  });
});
