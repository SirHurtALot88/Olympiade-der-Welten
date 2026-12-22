/**
 * VERLETZUNGS_FOLGEN (Stempel `verletzungsFolgen`, V1): der Stempel mit Marke ueberlebt Speichern und Laden (Ketten in `save-repository.ts`); ein Spiel ohne Marke bleibt `alt`.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { verletzungsFolgenFuer } from "@/lib/resolve/verletzungs-folgen";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import type { GameState } from "@/lib/data/olyDataTypes";

const SAVE_ID = "verletzungs-folgen-rundreise";
const gemerkt: Record<string, string | undefined> = {};
const ENV = ["OLY_APP_SQLITE_PATH", "OLY_VERLETZUNG_FOLGEN"] as const;
let tempDirectory = "";

beforeEach(() => {
  for (const n of ENV) gemerkt[n] = process.env[n];
  delete process.env.OLY_VERLETZUNG_FOLGEN;
  tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "oly-verletzungs-folgen-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(tempDirectory, "data", "oly-app.sqlite");
  resetDatabaseForTests();
});

afterEach(() => {
  resetDatabaseForTests();
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
  if (tempDirectory && fs.existsSync(tempDirectory)) fs.rmSync(tempDirectory, { recursive: true, force: true });
});

function battleSpielstand(): GameState {
  const frisch = createSingleplayerGameState();
  return { ...frisch, scenarioMeta: { ...(frisch.scenarioMeta as object), gameMode: "battle" } } as GameState;
}

describe("Verletzungsfolgen ueberleben Speichern und Laden", () => {
  it("Stempel mit Marke bleibt stehen, ein Spiel ohne Marke bleibt alt", () => {
    const repository = createSaveRepository();
    const basis = battleSpielstand();
    const mitStempel = { ...basis, seasonState: { ...basis.seasonState, verletzungsFolgen: { seasonId: basis.season.id, wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const } } } as GameState;
    repository.saveGameState({ saveId: SAVE_ID, gameState: mitStempel });
    invalidateSaveSessionCache(SAVE_ID);
    const geladen = repository.getSaveById(SAVE_ID)!.gameState;
    expect(verletzungsFolgenFuer(geladen)).toBe("neu");
    expect(geladen.seasonState.verletzungsFolgen?.ursprung).toBe("neu");

    repository.saveGameState({ saveId: `${SAVE_ID}-alt`, gameState: battleSpielstand() });
    invalidateSaveSessionCache(`${SAVE_ID}-alt`);
    expect(verletzungsFolgenFuer(repository.getSaveById(`${SAVE_ID}-alt`)!.gameState)).toBe("alt");
  });
});
