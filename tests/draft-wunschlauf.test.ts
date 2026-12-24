/**
 * DRAFT AM STÜCK MIT WUNSCHLISTE (Chris 24.12.): am eigenen Zug wird von oben genommen, ohne Liste oder ohne Bezahlbares hält der Lauf
 * an und der Mensch wählt selbst.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { verschiebe } from "@/app/foundation/draft-modern/wunsch-zeilen";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";

const DB = path.join(os.tmpdir(), `oly-draft-wunsch-${process.pid}-${Date.now()}.sqlite`);
const RUNDEN = 3;

let persistence: PersistenceService;
let dienst: typeof import("@/lib/draft/liga-draft-dienst");
let wunschlauf: typeof import("@/lib/draft/draft-wunschlauf");
let ansicht: typeof import("@/lib/draft/liga-draft-ansicht");
let preis: typeof import("@/lib/marktwert/marktwert-spielstand");

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  dienst = await import("@/lib/draft/liga-draft-dienst");
  wunschlauf = await import("@/lib/draft/draft-wunschlauf");
  ansicht = await import("@/lib/draft/liga-draft-ansicht");
  preis = await import("@/lib/marktwert/marktwert-spielstand");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  delete process.env.OLY_LIGA_DRAFT_MODUS;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

/** Neuer Draft mit einem Menschen; `kasse` überschreibt seine Kasse. */
function neuerDraft(name: string) {
  const frisch = persistence.createFreshSeasonOneSave({ name });
  const saveId = frisch.saveId;
  const teamId = [...frisch.gameState.teams].sort((a, b) => (b.cash ?? 0) - (a.cash ?? 0))[0]!.teamId;
  const settings = { ...(frisch.gameState.seasonState.teamControlSettings ?? {}) };
  settings[teamId] = { ...settings[teamId]!, controlMode: "manual", ownerId: "user_local" };
  persistence.saveSingleplayerState(saveId, { ...frisch.gameState, seasonState: { ...frisch.gameState.seasonState, teamControlSettings: settings } });
  dienst.starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: [teamId], regeln: { maxRunden: RUNDEN, maxPicksJeTeam: RUNDEN }, wahlOffen: true });
  dienst.setzeMenschStartWahl({ persistence, saveId, teamId, wahl: "spielen" });
  const lade = (): GameState => persistence.getSaveById(saveId)!.gameState;
  return { saveId, teamId, lade };
}

/** Die billigsten freien Spieler: die nimmt die KI in drei Runden nicht weg. */
function billige(gameState: GameState, anzahl: number): string[] {
  const vergeben = new Set(gameState.rosters.map((r) => r.playerId));
  return gameState.players
    .filter((p) => !vergeben.has(p.id) && preis.preisWertFuer(gameState, p) > 0)
    .sort((a, b) => preis.preisWertFuer(gameState, a) - preis.preisWertFuer(gameState, b))
    .slice(0, anzahl)
    .map((p) => p.id);
}

function merke(saveId: string, teamId: string, ids: string[]) {
  for (const playerId of ids) dienst.setzeDraftWunschliste({ persistence, saveId, teamId, playerId, an: true, eintrag: { playerName: playerId } });
}

const lauf = (saveId: string) =>
  dienst.laufeKiImHintergrund({ persistence, saveId, logPrefix: "[test]", jeHappen: 1000, ...wunschlauf.wunschHaken({ persistence, saveId, logPrefix: "[test]" }) });

const meine = (gameState: GameState, teamId: string) =>
  gameState.seasonState.ligaDraft!.verlauf.filter((e) => e.art === "pick" && e.teamId === teamId);

describe("Draft am Stück mit Wunschliste", () => {
  it("nimmt am eigenen Zug in der eigenen Reihenfolge und läuft bis zum Ende durch", async () => {
    const { saveId, teamId, lade } = neuerDraft("wunsch-reihenfolge");
    const [a, b, c] = billige(lade(), 3) as [string, string, string];
    merke(saveId, teamId, [a, b, c]);
    dienst.setzeWunschReihenfolge({ persistence, saveId, teamId, reihenfolge: [c, a, b] });
    const sicht = () => ansicht.baueLigaDraftAnsicht({ gameState: lade(), saveId, betrachterTeamId: teamId, vorschau: 0, verlaufLimit: 0 })!;
    expect(sicht().mein!.wunschliste.reihenfolge).toEqual([c, a, b]);
    expect(Object.keys(sicht().mein!.wunschliste.werte).sort()).toEqual([a, b, c].sort());
    expect(sicht().mein!.wunschliste.werte[c]!.staerke).toBeTruthy();

    dienst.starteWunschLaufZustand({ persistence, saveId, teamId });
    await lauf(saveId);

    expect(meine(lade(), teamId).map((e) => [e.playerId, e.grund])).toEqual([[c, "wunschliste"], [a, "wunschliste"], [b, "wunschliste"]]);
    const ende = sicht().mein!.wunschliste.lauf!;
    expect(ende.an).toBe(false);
    expect(ende.halt).toBe("draft_ende");
    expect(ende.picks.map((p) => p.playerId)).toEqual([c, a, b]);
  }, 900_000);

  it("hält mit leerer Liste am eigenen Zug an, ohne zu picken", async () => {
    const { saveId, teamId, lade } = neuerDraft("wunsch-leer");
    dienst.starteWunschLaufZustand({ persistence, saveId, teamId });
    await lauf(saveId);
    expect(lade().seasonState.ligaDraft!.teams[teamId]!.wunschLauf).toMatchObject({ an: false, halt: "liste_leer" });
    expect(meine(lade(), teamId)).toHaveLength(0);
    expect(dienst.laufeKiZuege({ persistence, saveId, maxPicks: 1000 }).halt).toBe("mensch_am_zug");
  }, 900_000);

  it("überspringt Unbezahlbare und hält an, wenn nichts geht", async () => {
    const { saveId, teamId, lade } = neuerDraft("wunsch-teuer");
    const start = lade();
    const teuer = [...start.players].sort((a, b) => preis.preisWertFuer(start, b) - preis.preisWertFuer(start, a))[0]!.id;
    const [billig] = billige(start, 1) as [string];
    // Kasse reicht für den Billigen, nicht für den Teuren.
    persistence.saveSingleplayerState(saveId, {
      ...start,
      teams: start.teams.map((t) => (t.teamId === teamId ? { ...t, cash: preis.preisWertFuer(start, start.players.find((p) => p.id === teuer)!) - 1 } : t)),
    });
    merke(saveId, teamId, [teuer, billig]);
    dienst.starteWunschLaufZustand({ persistence, saveId, teamId });
    await lauf(saveId);

    expect(meine(lade(), teamId).map((e) => e.playerId)).toEqual([billig]);
    const ende = lade().seasonState.ligaDraft!.teams[teamId]!.wunschLauf!;
    expect(ende.an).toBe(false);
    // Entweder hat die KI den Teuren genommen (dann ist die Liste leer), oder er bleibt als zu teuer stehen.
    if (ende.halt === "nichts_bezahlbar") expect(ende.uebersprungen.map((u) => u.playerId)).toEqual([teuer]);
    else expect(ende.halt).toBe("liste_leer");
  }, 900_000);

  it("Anhalten beendet den Lauf, der nächste eigene Zug bleibt beim Menschen", async () => {
    const { saveId, teamId, lade } = neuerDraft("wunsch-stopp");
    merke(saveId, teamId, billige(lade(), 2));
    dienst.starteWunschLaufZustand({ persistence, saveId, teamId });
    dienst.beendeWunschLauf({ persistence, saveId, teamId, halt: "angehalten" });
    await lauf(saveId);
    expect(meine(lade(), teamId)).toHaveLength(0);
    expect(lade().seasonState.ligaDraft!.teams[teamId]!.wunschLauf).toMatchObject({ an: false, halt: "angehalten" });
  }, 900_000);
});

describe("Reihenfolge ändern", () => {
  it("setzt den Gezogenen davor bzw. dahinter", () => {
    expect(verschiebe(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
    expect(verschiebe(["a", "b", "c"], "a", "c")).toEqual(["b", "c", "a"]);
    expect(verschiebe(["a", "b", "c"], "b", "b")).toEqual(["a", "b", "c"]);
  });
});
