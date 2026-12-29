/**
 * NACHFOLGER (Teil `nachfolger`): aus der Wiedergeburt wird ein eigener Spieler, der Alte bleibt als Akte.
 * Mit echten Spielerdaten und durch Speichern und Laden.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { nachfolgeVerweise, mitEhemaligen } from "@/lib/alter/ehemalige";
import { gebeWiedergeburtenMitNeuberechnung } from "@/lib/alter/karriere-ende-saisonwechsel";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { invalidateSaveSessionCache } from "@/lib/persistence/save-session-cache";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { nachfolgerKommt, ruesteMenschenTeileNach } from "@/lib/resolve/menschen-regel";

const SAVE_ID = "nachfolger-rundreise";
const gemerkt = process.env.OLY_APP_SQLITE_PATH;
let ordner = "";

beforeEach(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-nachfolger-"));
  process.env.OLY_APP_SQLITE_PATH = path.join(ordner, "data", "oly-app.sqlite");
  resetDatabaseForTests();
});

afterEach(() => {
  resetDatabaseForTests();
  if (gemerkt === undefined) delete process.env.OLY_APP_SQLITE_PATH;
  else process.env.OLY_APP_SQLITE_PATH = gemerkt;
  fs.rmSync(ordner, { recursive: true, force: true });
});

function folgesaison(gs: GameState, ids: string[], teile: string[] | null, nr = 2): GameState {
  return {
    ...gs,
    season: { ...gs.season, id: `season-${nr}`, name: `Season ${nr}` },
    seasonState: {
      ...gs.seasonState,
      seasonId: `season-${nr}`,
      karriereEnde: { seasonId: `season-${nr}`, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      ...(teile ? { menschenRegel: { seasonId: `season-${nr}`, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } : {}),
      karriereBuch: {
        seasonId: gs.season.id,
        saison: nr - 1,
        spieltag: 10,
        ausgefuehrt: true,
        wiedergeboren: false,
        entscheidungen: ids.map((playerId, i) => ({ playerId, teamId: i === 0 ? gs.teams[0]!.teamId : null, alter: 38, zusatzJahre: 2, chance: 0.16, ende: true })),
      },
    },
  } as GameState;
}

function geladen() {
  const repository = createSaveRepository();
  repository.saveGameState({ saveId: SAVE_ID, gameState: { ...createSingleplayerGameState(), scenarioMeta: { gameMode: "battle" } } as GameState });
  invalidateSaveSessionCache(SAVE_ID);
  const gs = repository.getSaveById(SAVE_ID)!.gameState;
  const ids = [...gs.players].sort((a, b) => b.rating - a.rating).slice(0, 3).map((p) => p.id);
  return { repository, gs, ids };
}

describe("Nachfolger statt Wiedergeburt", () => {
  it("ohne den Teil bleibt es bei derselben Person", () => {
    const { gs, ids } = geladen();
    const nach = gebeWiedergeburtenMitNeuberechnung(SAVE_ID, folgesaison(gs, ids, null));
    expect(nach.seasonState.ehemalige).toBeUndefined();
    for (const id of ids) expect(nach.players.some((p) => p.id === id)).toBe(true);
  });

  it("genau ein Nachfolger je Karriereende, der Alte wird Akte, alles ueberlebt Speichern und Laden", () => {
    const { repository, gs, ids } = geladen();
    const folge = folgesaison(gs, ids, ["nachfolger"]);
    const nach = gebeWiedergeburtenMitNeuberechnung(SAVE_ID, folge);
    expect(nach.players.length).toBe(folge.players.length);
    expect(Object.keys(nach.seasonState.ehemalige ?? {}).sort()).toEqual([...ids].sort());
    expect(gebeWiedergeburtenMitNeuberechnung(SAVE_ID, nach)).toBe(nach);
    // Zweiter Lauf mit offenem Buch (Abbruch nach dem Nachfolger): kein zweiter.
    const offen = { ...nach, seasonState: { ...nach.seasonState, karriereBuch: { ...nach.seasonState.karriereBuch!, wiedergeboren: false } } } as GameState;
    expect(gebeWiedergeburtenMitNeuberechnung(SAVE_ID, offen).players.map((p) => p.id)).toEqual(nach.players.map((p) => p.id));

    repository.saveGameState({ saveId: SAVE_ID, gameState: nach });
    invalidateSaveSessionCache(SAVE_ID);
    const wieder = repository.getSaveById(SAVE_ID)!.gameState;
    expect(new Set(wieder.players.map((p) => p.id)).size).toBe(wieder.players.length);
    for (const id of ids) {
      const alt = wieder.seasonState.ehemalige![id]!;
      expect(wieder.players.some((p) => p.id === id)).toBe(false);
      expect(mitEhemaligen(wieder).players.some((p) => p.id === id)).toBe(true);
      expect("potential" in alt.spieler).toBe(false);
      const neu = wieder.players.find((p) => p.id === alt.nachfolgerId)!;
      expect(neu.id.endsWith(id.replace(/^player-\d+-/, ""))).toBe(true);
      expect(neu.name).not.toBe(alt.spieler.name);
      expect(neu.portraitUrl).toBeTruthy();
      expect(neu.rating).toBeLessThan(alt.spieler.rating);
      expect(neu.marketValue).toBeGreaterThan(0);
      expect(wieder.playerBaselines!.some((b) => b.playerId === neu.id)).toBe(true);
      const lauf = wieder.playerLifecycle!.find((l) => l.playerId === neu.id)!;
      expect(lauf).toMatchObject({ leben: 1, alterBasis: 18 });
      expect(wieder.playerPotential!.filter((p) => p.playerId === neu.id)).toHaveLength(1);
      expect(wieder.playerPotential!.some((p) => p.playerId === id)).toBe(false);
      expect(nachfolgeVerweise(wieder, neu.id)?.vorgaenger?.playerId).toBe(id);
      expect(nachfolgeVerweise(wieder, id)?.nachfolger?.playerId).toBe(neu.id);
    }
  });

  it("dritte Generation haengt am Stammnamen", () => {
    const { gs, ids } = geladen();
    const eins = gebeWiedergeburtenMitNeuberechnung(SAVE_ID, folgesaison(gs, ids.slice(0, 1), ["nachfolger"]));
    const sohn = eins.seasonState.ehemalige![ids[0]!]!.nachfolgerId;
    const zwei = gebeWiedergeburtenMitNeuberechnung(SAVE_ID, folgesaison(eins, [sohn], ["nachfolger"], 3));
    const enkel = zwei.players.find((p) => p.id === zwei.seasonState.ehemalige![sohn]!.nachfolgerId)!;
    expect(enkel.nachfolge).toMatchObject({ generation: 3, stammId: ids[0] });
    expect(Object.keys(zwei.seasonState.ehemalige!)).toHaveLength(2);
  });

  it("kommt in markierte Spiele beim Saisonwechsel, in andere nicht", () => {
    const basis = folgesaison(createSingleplayerGameState(), [], []);
    const alt = { ...basis, seasonState: { ...basis.seasonState, menschenRegel: { ...basis.seasonState.menschenRegel!, seasonId: "season-1", nachruesten: true } } } as GameState;
    expect(nachfolgerKommt(alt)).toBe(true);
    expect(ruesteMenschenTeileNach(alt).neu).toContain("nachfolger");
    expect(nachfolgerKommt(basis)).toBe(false);
  });
});
