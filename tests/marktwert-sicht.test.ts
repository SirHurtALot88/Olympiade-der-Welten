/**
 * MARKTWERT FUER DEN BROWSER (M3, Chris 21.12.: Fremde sehen eine Spanne, Eigene den exakten Wert). Integration gegen einen echten Wegwerf-Spielstand mit Stempel `neu`.
 * Geprueft: Eigene exakt, Fremde Spanne mit wahrem Wert darin (nie in der Mitte), das Buch (verdeckte Staerken) geht nicht in den Browser, alter Stempel aendert nichts.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";
import { marktwertFuerBrowser } from "@/lib/marktwert/marktwert-sicht";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const DB = path.join(os.tmpdir(), `oly-marktwert-sicht-${process.pid}-${Date.now()}.sqlite`);
let persistence: PersistenceService;

function spielstand(neu: boolean): GameState {
  const frisch = persistence.createFreshSeasonOneSave({ name: neu ? "mw-sicht-neu" : "mw-sicht-alt" });
  const basis = frisch.gameState;
  const lebenslauf = basis.players.map((p, i) => ({ playerId: p.id, alterBasis: 19 + (i % 19), basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 33, abbauTempo: 0.045, karriereEnde: 38, leben: 1 }));
  const mitAlter = {
    ...basis,
    scenarioMeta: { ...(basis.scenarioMeta ?? {}), gameMode: "battle" },
    seasonState: { ...basis.seasonState, alterRegel: { seasonId: basis.season.id, wechsel: [{ ab: null, format: "neu" }] } },
    playerLifecycle: lebenslauf,
  } as never as GameState;
  const { marktwertModell: _weg, ...rest } = mitAlter.seasonState as GameState["seasonState"] & { marktwertModell?: unknown };
  const ohne = { ...mitAlter, seasonState: rest } as never as GameState;
  return neu ? stempleMarktwertModellNeuesSpiel(ohne) : mitAlter;
}

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  delete process.env.OLY_MARKTWERT;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  persistence = createPersistenceService();
}, 120_000);

afterAll(() => {
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

describe("Marktwert im Browser (M3)", () => {
  it("Eigene exakt, Fremde als Spanne, Buch bleibt draussen", () => {
    const gs = spielstand(true);
    const eigenesTeam = gs.teams[0]!.teamId;
    const gestempelt = {
      ...gs,
      seasonState: { ...gs.seasonState, teamControlSettings: { ...(gs.seasonState.teamControlSettings ?? {}), [eigenesTeam]: { ...(gs.seasonState.teamControlSettings?.[eigenesTeam] ?? {}), controlMode: "manual", ownerId: "user_local" } } },
    } as never as GameState;
    // Das Buch fuellen, damit sein Wegfall sichtbar wird.
    const kader = gestempelt.players.slice(0, 12).map((p, i) => ({ id: `r-${i}`, teamId: eigenesTeam, playerId: p.id, contractLength: 2 }));
    const mitKader = { ...gestempelt, rosters: [...(gestempelt.rosters ?? []).filter((r) => r.teamId !== eigenesTeam), ...kader] } as never as GameState;
    const mitBuch = { ...mitKader, seasonState: { ...mitKader.seasonState, marktwertBuch: { saison: 1, tag: 0, werte: { x: [1, 1, 0.5, null] } } } } as never as GameState;
    const aus = marktwertFuerBrowser(mitBuch, mitBuch, "user_local");
    expect(aus.seasonState.marktwertBuch).toBeUndefined();
    const eigene = new Set(aus.rosters.filter((r) => r.teamId === eigenesTeam).map((r) => r.playerId));
    expect(eigene.size).toBeGreaterThan(0);
    let fremdeMitSpanne = 0;
    for (const p of aus.players) {
      const a = p.marktwertAnzeige!;
      expect(a).toBeTruthy();
      const wahr = marktwertFuer(mitBuch, mitBuch.players.find((q) => q.id === p.id)!);
      if (eigene.has(p.id)) {
        expect(a.exakt).toBe(true);
        expect(a.von).toBeCloseTo(wahr, 1);
      } else if (!a.exakt) {
        fremdeMitSpanne += 1;
        expect(a.von).toBeLessThanOrEqual(wahr + 0.01);
        expect(a.bis).toBeGreaterThanOrEqual(wahr - 0.01);
        if (a.bis - a.von > 1e-6) expect(Math.abs(wahr - (a.von + a.bis) / 2)).toBeGreaterThan(1e-6);
      }
    }
    expect(fremdeMitSpanne).toBeGreaterThan(100);
  });

  it("alter Stempel: unveraendert, Buch und Spieler bleiben wie sie sind", () => {
    const gs = spielstand(false);
    expect(marktwertFuerBrowser(gs, gs, "user_local")).toBe(gs);
  });
});
