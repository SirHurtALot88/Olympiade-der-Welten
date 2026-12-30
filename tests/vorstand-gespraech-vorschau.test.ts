/**
 * Probelauf 30.12.: „Notrücklage anzapfen“ (0,5 C) zeigte „Freigabe 100 % unverändert“, gebucht waren es 90 % und rund 25 C weniger frei.
 * Die Vorschau ist die Zusage: nach dem Speichern (`gleicheVorstandsVertrauenAb`) gilt für jede Bitte, was der Tisch gezeigt hat.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { gleicheVorstandsVertrauenAb } from "@/lib/board/vertrauen-abgleich";
import { mitVertrauensVorschau } from "@/lib/board/vertrauen-vorschau";
import type { GameState } from "@/lib/data/olyDataTypes";
import { saisonTischLage, wendeSaisonTisch } from "@/lib/finance/verhandlungstisch-saison";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

const DB = path.join(os.tmpdir(), `oly-vorschau-${process.pid}-${Date.now()}.sqlite`);
const vorher = process.env.OLY_APP_SQLITE_PATH;
const TEAMS = ["S-C", "V-W", "A-A", "B-B"];

let start: GameState;

beforeAll(async () => {
  process.env.OLY_APP_SQLITE_PATH = DB;
  const dienst = await import("@/lib/game/new-game-setup-service");
  const persistence = (await import("@/lib/persistence/persistence-service")).createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: "battle", now: "2026-12-30T12:00:00.000Z" } as const;
  const { confirmToken } = dienst.previewNewGameSetup(eingabe);
  const { save } = dienst.applyNewGameSetup({ ...eingabe, confirmToken }, persistence);
  start = refreshTeamObjectiveState(persistence.getSaveById(save.saveId)!.gameState);
}, 180_000);

afterAll(() => {
  if (vorher === undefined) delete process.env.OLY_APP_SQLITE_PATH;
  else process.env.OLY_APP_SQLITE_PATH = vorher;
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
});

/** Stand nach dem Startdraft mit Vertrauen genau auf der 100-%-Schwelle. */
function anDerSchwelle(teamId: string): GameState {
  const alt = start.seasonState.boardConfidence![teamId]!;
  return {
    ...start,
    seasonState: {
      ...start.seasonState,
      ligaDraft: { ...(start.seasonState.ligaDraft ?? {}), status: "fertig" },
      boardConfidence: { ...start.seasonState.boardConfidence, [teamId]: { ...alt, value: 5, berechnet: alt.berechnet } },
    },
  } as GameState;
}

const zahlen = (gs: GameState, teamId: string) => {
  const s = berechneVorstandBudgetStand(gs, teamId);
  return { anteil: s.wirksamerAnteil, abloese: s.investition.frei, gehalt: s.gehalt.frei };
};

describe("Vorstandsgespräch: gezeigt = gebucht, auch nach dem Speichern", () => {
  it("Notrücklage anzapfen kostet in der laufenden Saison weder Vertrauen noch Freigabe", () => {
    let geprueft = 0;
    for (const teamId of TEAMS) {
      const gs = anDerSchwelle(teamId);
      if (saisonTischLage(gs, teamId).angebot.nimm.find((p) => p.id === "anzapf")?.zu !== null) continue;
      const r = wendeSaisonTisch(gs, teamId, saisonTischLage(gs, teamId), { anzapf: 0 });
      expect(r.ok, r.meldung).toBe(true);
      const gespeichert = gleicheVorstandsVertrauenAb(r.gameState);
      expect(gespeichert.seasonState.boardConfidence![teamId]!.value, teamId).toBe(gs.seasonState.boardConfidence![teamId]!.value);
      expect(zahlen(gespeichert, teamId), teamId).toEqual(zahlen(r.gameState, teamId));
      // Auch nach dem Neurechnen am Spieltag bleibt es dabei.
      expect(zahlen(refreshTeamObjectiveState(gespeichert), teamId).anteil, teamId).toBe(zahlen(r.gameState, teamId).anteil);
      geprueft += 1;
    }
    expect(geprueft).toBeGreaterThan(0);
  });

  it("jede Bitte und Gegenleistung: die Vorschau zeigt die Freigabe und Töpfe nach dem Speichern", () => {
    let verschoben = 0;
    for (const teamId of TEAMS) {
      const gs = anDerSchwelle(teamId);
      const lage = saisonTischLage(gs, teamId);
      for (const p of [...lage.angebot.nimm, ...lage.angebot.gib]) {
        if (p.zu || !p.stufen.length) continue;
        const r = wendeSaisonTisch(gs, teamId, lage, { [p.id]: 0 });
        if (!r.ok) continue;
        const gebucht = zahlen(gleicheVorstandsVertrauenAb(r.gameState), teamId);
        expect(zahlen(mitVertrauensVorschau(gs, r.gameState, teamId), teamId), `${teamId} ${p.id}`).toEqual(gebucht);
        if (JSON.stringify(zahlen(r.gameState, teamId)) !== JSON.stringify(gebucht)) verschoben += 1;
      }
    }
    // Ohne die Vorschau-Rechnung läge mindestens ein Fall daneben (höheres Ziel oder Zieltausch an der Schwelle).
    expect(verschoben).toBeGreaterThan(0);
  });
});
