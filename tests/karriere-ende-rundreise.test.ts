/**
 * KARRIEREENDE (Stempel `karriereEnde`, Scheibe A4): Stempel und Buch ueberleben Speichern und Laden (Ketten in `save-repository.ts`), und die Wiedergeburt rechnet
 * Disziplinwerte und Marktwert mit echten Spielerdaten neu (Raenge ueber die ganze Liga).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { gebeWiedergeburtenMitNeuberechnung } from "@/lib/alter/karriere-ende-saisonwechsel";
import { karriereBuchVon } from "@/lib/alter/karriere-ende";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { karriereEndeFuer } from "@/lib/resolve/karriere-ende";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import type { GameState } from "@/lib/data/olyDataTypes";

const SAVE_ID = "karriere-ende-rundreise";
const gemerkt: Record<string, string | undefined> = {};
const ENV = ["OLY_APP_SQLITE_PATH", "OLY_ALTER", "OLY_KARRIERE_ENDE"] as const;
let tempDirectory = "";

beforeEach(() => {
  for (const n of ENV) gemerkt[n] = process.env[n];
  delete process.env.OLY_ALTER;
  delete process.env.OLY_KARRIERE_ENDE;
  tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "oly-karriere-ende-"));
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

function mitKarriereEnde(gs: GameState, buch?: GameState["seasonState"]["karriereBuch"]): GameState {
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      karriereEnde: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      ...(buch ? { karriereBuch: buch } : {}),
    },
  } as GameState;
}

describe("Karriereende ueberlebt Speichern und Laden", () => {
  it("Stempel mit Marke und Buch bleiben stehen, ein Spiel ohne Marke bleibt alt", () => {
    const repository = createSaveRepository();
    const basis = battleSpielstand();
    const buch = { seasonId: basis.season.id, saison: 1, spieltag: 10, ausgefuehrt: false, wiedergeboren: false, entscheidungen: [{ playerId: basis.players[0]!.id, teamId: null, alter: 37, zusatzJahre: 1, chance: 0.27, ende: true }] };
    repository.saveGameState({ saveId: SAVE_ID, gameState: mitKarriereEnde(basis, buch) });
    invalidateSaveSessionCache(SAVE_ID);
    const geladen = repository.getSaveById(SAVE_ID)!.gameState;
    expect(karriereEndeFuer(geladen)).toBe("neu");
    expect(geladen.seasonState.karriereEnde?.ursprung).toBe("neu");
    expect(karriereBuchVon(geladen)).toEqual(buch);

    repository.saveGameState({ saveId: `${SAVE_ID}-alt`, gameState: battleSpielstand() });
    invalidateSaveSessionCache(`${SAVE_ID}-alt`);
    expect(karriereEndeFuer(repository.getSaveById(`${SAVE_ID}-alt`)!.gameState)).toBe("alt");
  });
});

describe("Wiedergeburt mit echten Spielerdaten", () => {
  it("neue Attribute, Disziplinwerte und Marktwert werden neu gerechnet, das Veraenderungsfeld bleibt leer", () => {
    const repository = createSaveRepository();
    repository.saveGameState({ saveId: SAVE_ID, gameState: mitKarriereEnde(battleSpielstand()) });
    invalidateSaveSessionCache(SAVE_ID);
    const gs = repository.getSaveById(SAVE_ID)!.gameState;
    const sterne = [...gs.players].sort((a, b) => b.rating - a.rating).slice(0, 3);
    const ids = sterne.map((p) => p.id);
    const folge = {
      ...gs,
      season: { ...gs.season, id: "season-2", name: "Season 2" },
      seasonState: {
        ...gs.seasonState,
        seasonId: "season-2",
        karriereBuch: {
          seasonId: gs.season.id,
          saison: 1,
          spieltag: 10,
          ausgefuehrt: true,
          wiedergeboren: false,
          entscheidungen: ids.map((playerId) => ({ playerId, teamId: null, alter: 38, zusatzJahre: 2, chance: 0.16, ende: true })),
        },
      },
    } as GameState;
    const nach = gebeWiedergeburtenMitNeuberechnung(SAVE_ID, folge);
    expect(nach).not.toBe(folge);
    for (const id of ids) {
      const vorher = folge.players.find((p) => p.id === id)!;
      const neu = nach.players.find((p) => p.id === id)!;
      expect(neu.name).toBe(vorher.name);
      expect(neu.rating).toBeLessThan(vorher.rating);
      expect(gesamtwertAusAttributen(neu.attributeSheetStats as never)).toBeLessThan(gesamtwertAusAttributen(vorher.attributeSheetStats as never));
      expect(neu.disciplineRatings).not.toEqual(vorher.disciplineRatings);
      expect(neu.disciplineDelta).toEqual({});
      expect(neu.marketValue).toBeGreaterThan(0);
      expect(neu.marketValue).toBeLessThan(vorher.marketValue);
      const lauf = nach.playerLifecycle!.find((l) => l.playerId === id)!;
      expect(lauf.leben).toBe(2);
      expect(lauf.alterBasis).toBe(18);
    }
    expect(nach.seasonState.karriereBuch?.wiedergeboren).toBe(true);
    // Ohne Wiedergeburten kommt dieselbe Referenz zurueck.
    expect(gebeWiedergeburtenMitNeuberechnung(SAVE_ID, nach)).toBe(nach);
  });
});
