import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import {
  createSaveRepository,
  upsertPlayerBaselineCatalogEntries,
  upsertPlayerCatalogEntries,
} from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { getDatabase, resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { createPlayerBaselineFromPlayer } from "@/lib/players/player-baseline-service";
import { SPIELER_AUSGABE_AKTUELL, spielerAusgabeFuer } from "@/lib/players/spieler-ausgabe";

// Schritt 1 der Spieler-Werkstatt (26.12.): ein laufendes Spiel behaelt seine Spieler, auch wenn sich der gemeinsame Katalog aendert.
const vorher = { pfad: process.env.OLY_APP_SQLITE_PATH, ablage: process.env.OLY_BLOB_ABLAGE };
let ordner = "";

beforeEach(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-spieler-ausgabe-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "data", "oly-app.sqlite");
  resetDatabaseForTests();
});

afterEach(() => {
  resetDatabaseForTests();
  process.env.OLY_APP_SQLITE_PATH = vorher.pfad;
  if (vorher.ablage === undefined) delete process.env.OLY_BLOB_ABLAGE;
  else process.env.OLY_BLOB_ABLAGE = vorher.ablage;
  fs.rmSync(ordner, { recursive: true, force: true });
});

function lade(saveId: string) {
  invalidateSaveSessionCache(saveId);
  return createSaveRepository().getSaveById(saveId)!.gameState;
}

/** Alles, was aus Spielerliste und Katalog kommt, als vergleichbarer Text. */
function abbild(gameState: GameState) {
  return JSON.stringify({
    spieler: gameState.players,
    baselines: (gameState.playerBaselines ?? []).map((b) => [b.playerId, b.checksum]),
  });
}

/** Eine "neue Ausgabe" im gemeinsamen Katalog: ein neuer Spieler und ein geaenderter alter. */
function neueAusgabeImKatalog(alt: Player) {
  const neu: Player = { ...alt, id: "player-9999-moosbert", name: "Moosbert", marketValue: 42 };
  const geaendert: Player = { ...alt, name: `${alt.name} II`, race: "Orc", marketValue: alt.marketValue + 10 };
  upsertPlayerCatalogEntries([neu, geaendert]);
  upsertPlayerBaselineCatalogEntries([createPlayerBaselineFromPlayer(neu), createPlayerBaselineFromPlayer(geaendert)]);
}

describe("Ausgaben der Spielerliste", () => {
  it("ein neues Spiel traegt die aktuelle Ausgabe", () => {
    expect(spielerAusgabeFuer(createSingleplayerGameState())).toBe(SPIELER_AUSGABE_AKTUELL);
  });

  it.each(["text", "gz"])("ein laufendes Spiel zeigt nach einer neuen Ausgabe exakt dasselbe (Ablage %s)", (ablage) => {
    process.env.OLY_BLOB_ABLAGE = ablage;
    const repository = createSaveRepository();
    repository.saveGameState({ saveId: "alt", gameState: createSingleplayerGameState() });
    const erstes = lade("alt");
    repository.saveGameState({ saveId: "alt", gameState: erstes });
    const davor = abbild(lade("alt"));

    neueAusgabeImKatalog(erstes.players[0]!);
    expect(abbild(lade("alt"))).toBe(davor);

    repository.saveGameState({ saveId: "alt", gameState: lade("alt") });
    expect(abbild(lade("alt"))).toBe(davor);
    expect(spielerAusgabeFuer(lade("alt"))).toBe(SPIELER_AUSGABE_AKTUELL);
  }, 120_000);

  it("auch ein Stand ohne Marke (vor diesem Umbau gespeichert) bekommt keine neuen Spieler", () => {
    const repository = createSaveRepository();
    repository.saveGameState({ saveId: "alt", gameState: createSingleplayerGameState() });
    getDatabase()
      .prepare("UPDATE game_metadata SET payload_json = json_remove(payload_json, '$.spielerListeImStand') WHERE save_id = ?")
      .run("alt");
    const davor = abbild(lade("alt"));

    neueAusgabeImKatalog(lade("alt").players[0]!);
    expect(abbild(lade("alt"))).toBe(davor);
  }, 90_000);

  it("ein neues Spiel behaelt die neuen Werte, auch wenn der Baseline-Katalog noch die alten hat", () => {
    const repository = createSaveRepository();
    const basis = createSingleplayerGameState();
    repository.saveGameState({ saveId: "alt", gameState: basis });
    const davor = abbild(lade("alt"));

    const id = basis.players[0]!.id;
    const players = basis.players.map((p) => (p.id === id ? { ...p, race: "Orc" } : p));
    const playerBaselines = basis.playerBaselines!.map((b) =>
      b.playerId === id ? createPlayerBaselineFromPlayer(players.find((p) => p.id === id)!) : b,
    );
    repository.saveGameState({ saveId: "neu", gameState: { ...basis, players, playerBaselines } });

    expect(lade("neu").playerBaselines!.find((b) => b.playerId === id)!.race).toBe("Orc");
    expect(abbild(lade("alt"))).toBe(davor);
  }, 120_000);
});
