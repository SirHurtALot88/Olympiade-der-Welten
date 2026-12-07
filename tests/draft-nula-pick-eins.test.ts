/**
 * Sonderregel „Maskottchen“ (Chris 07.12.): In Runde 1 ist Pick #1 IMMER Nula fuer P-S (sie wird schon vor dem Draft gekauft),
 * danach geht es normal weiter. Nur Anzeige: `sonderPick` + `anzeigeVersatz` in der Sicht; Verlauf, `stand` (= `erwarteteNr`)
 * und Draft-Logik bleiben unberuehrt.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { picksMitSonder, pickHerkunft } from "@/app/foundation/draft-modern/draft-format";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-draft-nula-pick-eins-${process.pid}-${Date.now()}.sqlite`);
const NULA = "player-2311-nula";

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let ansicht: typeof import("@/lib/draft/liga-draft-ansicht");

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  ansicht = await import("@/lib/draft/liga-draft-ansicht");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Nula ist Pick #1 der Anzeige", () => {
  it("Sicht: sonderPick vorn, echte Picks um eins versetzt, stand unveraendert", () => {
    const frisch = persistence.createFreshSeasonOneSave({ name: "nula-pick-eins" });
    const saveId = frisch.saveId;
    dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [], regeln: { maxRunden: 2, maxPicksJeTeam: 2 }, wahlOffen: false });
    const lade = (): GameState => persistence.getSaveById(saveId)!.gameState;

    const vorher = ansicht.baueLigaDraftAnsicht({ gameState: lade(), saveId, vorschau: 0 })!;
    expect(vorher.sonderPick).toMatchObject({ teamId: "P-S", playerId: NULA, pickNr: 1, runde: 1, quelle: "sonderregel" });
    expect(vorher.anzeigeVersatz).toBe(1);
    expect(vorher.stand).toBe(0);
    expect(vorher.picks).toBe(0);
    expect(picksMitSonder(vorher).map((e) => e.pickNr)).toEqual([1]);

    dienst.laufeKiZuege({ persistence, saveId, maxPicks: 3, erwarteteNr: 0 });
    const sicht = ansicht.baueLigaDraftAnsicht({ gameState: lade(), saveId, vorschau: 0, verlaufLimit: 0 })!;
    const gespeichert = lade().seasonState.ligaDraft!;
    // Protokoll-Nummer unveraendert: stand == Laenge des gespeicherten Verlaufs, `nr` ab 1.
    expect(sicht.stand).toBe(gespeichert.verlauf.length);
    expect(sicht.stand).toBe(3);
    expect(sicht.verlauf.map((e) => e.nr)).toEqual([1, 2, 3]);
    // Anzeige: #1 Nula (P-S, Sonderregel), erster echter Pick ist #2.
    const anzeige = picksMitSonder(sicht);
    expect(anzeige.map((e) => e.pickNr)).toEqual([1, 2, 3, 4]);
    expect(anzeige[0]).toMatchObject({ teamId: "P-S", playerId: NULA, quelle: "sonderregel" });
    expect(anzeige[1]!.playerId).toBe(gespeichert.verlauf[0]!.playerId);
    expect(pickHerkunft(anzeige[0]!)).toBe("Maskottchen · Sonderregel");
    expect(sicht.spieler[NULA]?.name).toBeTruthy();
    // Gespeicherter Verlauf enthaelt Nula nicht.
    expect(gespeichert.verlauf.some((e) => e.playerId === NULA)).toBe(false);
  }, 180_000);

  it("keine Zeile ohne Nula bei P-S aus dieser Saison", () => {
    const frisch = persistence.createFreshSeasonOneSave({ name: "nula-pick-eins-ohne" });
    const saveId = frisch.saveId;
    dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [], regeln: { maxRunden: 2, maxPicksJeTeam: 2 }, wahlOffen: false });
    const gs = persistence.getSaveById(saveId)!.gameState;
    const ohneNula: GameState = { ...gs, rosters: gs.rosters.filter((r) => r.playerId !== NULA) };
    const a1 = ansicht.baueLigaDraftAnsicht({ gameState: ohneNula, saveId, vorschau: 0 })!;
    expect(a1.sonderPick).toBeNull();
    expect(a1.anzeigeVersatz).toBe(0);
    const alt: GameState = { ...gs, rosters: gs.rosters.map((r) => (r.playerId === NULA ? { ...r, joinedSeasonId: "season-0" } : r)) };
    expect(ansicht.baueLigaDraftAnsicht({ gameState: alt, saveId, vorschau: 0 })!.sonderPick).toBeNull();
    const andereTeam: GameState = { ...gs, rosters: gs.rosters.map((r) => (r.playerId === NULA ? { ...r, teamId: "R-R" } : r)) };
    expect(ansicht.baueLigaDraftAnsicht({ gameState: andereTeam, saveId, vorschau: 0 })!.sonderPick).toBeNull();
  }, 180_000);
});
