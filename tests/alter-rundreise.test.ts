/**
 * ALTER (Regel `alterRegel`, Scheibe A0): Lebenslauf eines Spielers ueberlebt die Runde durch SQLite und wird beim Laden nur
 * nachgeholt, nie ueberschrieben. Ohne die drei Stellen in `save-repository.ts` (Typ, Schreib- und Lesezweig) waere jeder Kalt-Load
 * ein stilles Neuwuerfeln (die Werte sind deterministisch, ein bearbeiteter Eintrag wuerde verschwinden).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";

const SAVE_ID = "alter-rundreise";
const previousSqlitePath = process.env.OLY_APP_SQLITE_PATH;
const previousAlter = process.env.OLY_ALTER;
let tempDirectory = "";

beforeEach(() => {
  delete process.env.OLY_ALTER;
  tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "oly-alter-rundreise-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(tempDirectory, "data", "oly-app.sqlite");
  resetDatabaseForTests();
});

afterEach(() => {
  resetDatabaseForTests();
  process.env.OLY_APP_SQLITE_PATH = previousSqlitePath;
  if (previousAlter === undefined) delete process.env.OLY_ALTER;
  else process.env.OLY_ALTER = previousAlter;
  if (tempDirectory && fs.existsSync(tempDirectory)) fs.rmSync(tempDirectory, { recursive: true, force: true });
});

function battleSpielstand() {
  const frisch = createSingleplayerGameState();
  return { ...frisch, scenarioMeta: { ...(frisch.scenarioMeta as object), gameMode: "battle" } } as typeof frisch;
}

describe("Alter ueberlebt Speichern und Laden", () => {
  it("jeder Spieler hat nach dem Laden einen Lebenslauf, ein bearbeiteter Eintrag bleibt stehen", () => {
    const repository = createSaveRepository();
    repository.saveGameState({ saveId: SAVE_ID, gameState: battleSpielstand() });
    invalidateSaveSessionCache(SAVE_ID);

    const erstes = repository.getSaveById(SAVE_ID)!.gameState;
    expect(erstes.playerLifecycle?.length).toBe(erstes.players.length);
    const id = erstes.players[0]!.id;
    expect(alterVonSpieler(erstes, id)).toBeGreaterThanOrEqual(18);

    // Marker: wird der Lebenslauf nicht mitgeschrieben, wuerfelt der naechste Kalt-Load ihn neu (deterministisch) und der Marker waere weg.
    const bearbeitet = {
      ...erstes,
      playerLifecycle: erstes.playerLifecycle!.map((e) => (e.playerId === id ? { ...e, alterBasis: 39, leben: 2 } : e)),
    };
    repository.saveGameState({ saveId: SAVE_ID, gameState: bearbeitet });
    invalidateSaveSessionCache(SAVE_ID);

    const zweites = repository.getSaveById(SAVE_ID)!.gameState;
    const eintrag = zweites.playerLifecycle!.find((e) => e.playerId === id)!;
    expect(eintrag.alterBasis).toBe(39);
    expect(eintrag.leben).toBe(2);
    expect(zweites.playerLifecycle).toHaveLength(zweites.players.length);
  });

  it("Rueckweg OLY_ALTER=aus: kein neuer Lebenslauf beim Laden", () => {
    process.env.OLY_ALTER = "aus";
    const repository = createSaveRepository();
    repository.saveGameState({ saveId: SAVE_ID, gameState: battleSpielstand() });
    invalidateSaveSessionCache(SAVE_ID);
    const geladen = repository.getSaveById(SAVE_ID)!.gameState;
    expect(geladen.playerLifecycle ?? []).toHaveLength(0);
    expect(alterVonSpieler(geladen, geladen.players[0]!.id)).toBeNull();
  });
});
