/**
 * EINE GEHALTSSPANNE (Chris 23.12.): Scout-Mappe, Draft-Brett und Profil zeigen vor und im Startdraft dieselbe Spanne.
 * Zwei verschiedene Spannen für dieselbe Zahl verrieten zusammen den wahren Wert genauer.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";

const DB = path.join(os.tmpdir(), `oly-eine-gehaltsspanne-${process.pid}-${Date.now()}.sqlite`);
let gameState: GameState;
let team = "";
let freie: Player[] = [];
let module: {
  brett: typeof import("@/lib/draft/draft-gehalt-anzeige").draftGehaltSpanneVon;
  grund: typeof import("@/lib/contracts/grund-gehalt").grundGehaltFuer;
  mappe: typeof import("@/lib/scouting/scout-plan-ansicht").baueScoutPlanAnsicht;
  profil: typeof import("@/lib/foundation/player-detail-drawer").buildPlayerDrawerDataFromGameState;
  nachPick: typeof import("@/lib/draft/draft-gehalt-anzeige").draftGehaltSpanneNachPick;
};

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { freieSpieler } = await import("@/lib/draft/liga-draft-ki");
  module = {
    brett: (await import("@/lib/draft/draft-gehalt-anzeige")).draftGehaltSpanneVon,
    grund: (await import("@/lib/contracts/grund-gehalt")).grundGehaltFuer,
    mappe: (await import("@/lib/scouting/scout-plan-ansicht")).baueScoutPlanAnsicht,
    profil: (await import("@/lib/foundation/player-detail-drawer")).buildPlayerDrawerDataFromGameState,
    nachPick: (await import("@/lib/draft/draft-gehalt-anzeige")).draftGehaltSpanneNachPick,
  };
  const frisch = createPersistenceService().createFreshSeasonOneSave({ name: "eine-gehaltsspanne" }).gameState;
  // Neues Spiel mit offenem Startdraft (Stempel `draftGehaltSpanne`).
  gameState = {
    ...frisch,
    seasonState: {
      ...frisch.seasonState,
      draftGehaltSpanne: { seasonId: frisch.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      ligaDraft: { saisonId: frisch.season.id, status: "laeuft" } as never,
    },
  };
  team = gameState.teams[0]!.teamId;
  freie = freieSpieler(gameState).slice(0, 6);
}, 120_000);

afterAll(() => {
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Startdraft: eine Gehaltsspanne je Spieler", () => {
  it("Scout-Mappe und Profil zeigen dieselbe Spanne wie das Draft-Brett, nie die genaue Zahl", () => {
    expect(freie.length).toBeGreaterThan(0);
    for (const spieler of freie) {
      const brett = module.brett(gameState, team, spieler, module.grund(gameState, spieler) ?? 0);
      expect(brett).not.toBeNull();
      const mappe = module.mappe(gameState, team, { profile: [], mappe: false, bericht: spieler.id }).bericht!.spieler;
      expect(mappe.gehalt).toEqual(brett);
      const profil = module.profil({ gameState, playerId: spieler.id, source: "sqlite", manageableTeamIds: [team] })!;
      expect(profil.gehaltSpanne).toEqual(brett);
      expect(profil.salary).toBeNull();
      expect(profil.normalSalary).toBeNull();
    }
  });

  it("nach dem Pick: fremde Kader behalten dieselbe Spanne wie davor, der eigene Kader steht genau da", () => {
    const fremd = gameState.teams[1]!.teamId;
    for (const spieler of freie) {
      const gehalt = module.grund(gameState, spieler) ?? 0;
      expect(module.nachPick(gameState, team, fremd, spieler, gehalt)).toEqual(module.brett(gameState, team, spieler, gehalt));
      expect(module.nachPick(gameState, team, team, spieler, gehalt)).toBeNull();
    }
  });
});
