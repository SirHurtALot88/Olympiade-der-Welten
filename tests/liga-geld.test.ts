/** Geld in der Liga (Chris 24.12.): Apron-Prognose im Draft, empfohlenes Gehalt und geschätztes Saison-Ergebnis. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { anzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import { BUDGET_VORSCHLAG, beurteileBudgetWahl, unterschreibeBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { apronKostenJeC, draftGeldLageFuer, empfohlenesGehalt, geldLageFuer, saisonErgebnisGeschaetzt, stufenWert } from "@/lib/finance/liga-geld";
import { apronPrognoseFuer, gehaltAmDraftEnde } from "@/lib/market/apron-prognose";
import { apronKontext } from "@/lib/market/apron-warnung";

const TEAMS = ["a", "b", "c", "d"];

/** Laufender Startdraft, vier Klubs, je `picks` gezogene Spieler zu 2 C Gehalt und 10 C Ablöse. */
function draftStand(picks: number, status: "laeuft" | "fertig" = "laeuft", cash = 0): GameState {
  const verlauf = TEAMS.flatMap((teamId) => Array.from({ length: picks }, () => ({ art: "pick", teamId, abloese: 10, gehalt: 2 })));
  return {
    season: { id: "season-1" },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "matchday-1" },
    players: [],
    teams: TEAMS.map((teamId) => ({ teamId, humanControlled: false, cash })),
    rosters: TEAMS.flatMap((teamId) =>
      Array.from({ length: picks }, (_, i) => ({ id: `${teamId}-${i}`, teamId, playerId: `${teamId}-p${i}`, salary: 2, negotiatedAnnualSalary: 2 })),
    ),
    seasonState: {
      standings: {},
      ligaDraft: {
        saisonId: "season-1",
        status,
        regeln: { maxRunden: 18, maxPicksJeTeam: 16, minKader: 12 },
        teams: Object.fromEntries(TEAMS.map((teamId) => [teamId, { startKasse: 300, status: "aktiv", picks }])),
        verlauf,
      },
    },
  } as unknown as GameState;
}

describe("Apron-Prognose im Startdraft", () => {
  it("rechnet offene Plätze aus der Restkasse je Platz, mit Boden", () => {
    expect(gehaltAmDraftEnde({ gehalt: 10, offen: 0, kasse: 500 })).toBe(10);
    expect(gehaltAmDraftEnde({ gehalt: 0, offen: 10, kasse: 0 })).toBeCloseTo(12, 5);
    expect(gehaltAmDraftEnde({ gehalt: 0, offen: 10, kasse: 135 })).toBeCloseTo(10 * 0.024 * 10 ** 1.7, 5);
  });

  it("wird mit jedem Pick enger und braucht keine Kasse aus dem Spielstand (Nebel)", () => {
    const frueh = apronPrognoseFuer(draftStand(1), "a")!;
    const spaet = apronPrognoseFuer(draftStand(12), "a")!;
    expect(spaet.offenAnteil).toBeLessThan(frueh.offenAnteil);
    expect((spaet.line1Bis - spaet.line1Von) / spaet.line1).toBeLessThan((frueh.line1Bis - frueh.line1Von) / frueh.line1);
    expect(frueh.line2).toBeGreaterThan(frueh.line1);
    expect(frueh.line1Von).toBeLessThanOrEqual(frueh.line1);
    // Startkasse minus Ablösen, nicht `team.cash`: fremde Kassen kommen im Browser nur als Stufe an.
    expect(apronPrognoseFuer(draftStand(1, "laeuft", 999), "a")).toEqual(frueh);
  });

  it("gilt nur im laufenden Draft und steht auch in der Apron-Warnung", () => {
    expect(apronPrognoseFuer(draftStand(16, "fertig"), "a")).toBeNull();
    const stand = draftStand(3);
    const prognose = apronPrognoseFuer(stand, "a")!;
    expect(apronKontext(stand, "a")).toMatchObject({ linie1: prognose.line1, linie2: prognose.line2, vorlaeufig: true });
  });
});

describe("Geld in der Liga", () => {
  it("empfiehlt den kleinsten Wert aus tragbar, 1. Apron-Linie und Vorstand", () => {
    expect(empfohlenesGehalt(49.1, 45, 80.4)).toBe(45);
    expect(empfohlenesGehalt(49.1, 97, 80.4)).toBe(49.1);
    expect(empfohlenesGehalt(120, 130, 80.4)).toBe(80.4);
  });

  it("zieht Gehalt, gedeckelte Apron-Abgabe und laufende Kosten von den sicheren Einnahmen ab", () => {
    const g = { einnahmen: 50, line1: 45, line2: 53, faktor: 1.2, deckel: 28, kosten: 1 };
    expect(saisonErgebnisGeschaetzt(g, 40)).toBe(9);
    const k = apronKostenJeC(1.2);
    expect(saisonErgebnisGeschaetzt(g, 50)).toBeCloseTo(50 - 50 - 5 * k.jeC1 - 1, 1);
    expect(saisonErgebnisGeschaetzt(g, 200)).toBe(50 - 200 - 28 - 1);
  });

  it("zeigt fremde Werte nur als Stufe", () => {
    expect(stufenWert(39.8, true)).toMatchObject({ exakt: true, von: 39.8, bis: 39.8 });
    expect(stufenWert(39.8, false)).toEqual({ exakt: false, von: 30, bis: 40, sortWert: 35 });
  });
});

/**
 * EINE ZAHL AUF ALLEN SEITEN (24.12.): „Geld in der Liga“, Vorstandsgespräch und Draft-Zeile zeigen für denselben Spielstand dasselbe
 * empfohlene Gehalt, vor und nach der Unterschrift. Echtes neues Spiel mit 40 Teams (2 x 20).
 */
describe("Eine Zahl auf allen drei Seiten", () => {
  const DB = path.join(os.tmpdir(), `oly-liga-geld-${process.pid}-${Date.now()}.sqlite`);

  afterAll(() => {
    delete process.env.OLY_APP_SQLITE_PATH;
    delete process.env.OLY_LIGA_DRAFT_MODUS;
    delete process.env.OLY_LIGA_FORMAT;
    for (const endung of ["", "-wal", "-shm"]) fs.rmSync(`${DB}${endung}`, { force: true });
  });

  it("Geld in der Liga, Vorstandsgespräch und Draft rechnen gleich", async () => {
    process.env.OLY_APP_SQLITE_PATH = DB;
    process.env.OLY_LIGA_DRAFT_MODUS = "einzelschritt";
    process.env.OLY_LIGA_FORMAT = "40";
    const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
    const { starteLigaDraft } = await import("@/lib/draft/liga-draft-dienst");
    const { baueLigaDraftAnsicht } = await import("@/lib/draft/liga-draft-ansicht");
    const persistence = createPersistenceService();
    // Wie im Spiel über „Neues Spiel“, damit die Regel-Stempel eines neuen Spielstands gesetzt sind.
    const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
    const eingabe = { presetId: "solo_1", gameMode: "battle" } as const;
    const saveId = applyNewGameSetup({ ...eingabe, confirmToken: previewNewGameSetup(eingabe).confirmToken }, persistence).save.saveId;
    starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds: ["M-M", "S-C"], wahlOffen: true });
    const start = persistence.getSaveById(saveId)!.gameState;
    expect(start.teams).toHaveLength(40);

    for (const teamId of ["M-M", "S-C"]) {
      const seiten = (gs: GameState) => {
        // Vorstandsgespräch: Vorschlag des Vorstands als angezeigter Stand (wie BudgetGespraech.tsx).
        const v0 = anzeigeBudgetStand(gs, beurteileBudgetWahl(gs, teamId, BUDGET_VORSCHLAG).stand);
        const draft = baueLigaDraftAnsicht({ gameState: gs, saveId, betrachterTeamId: teamId, vorschau: 0, verlaufLimit: 0 })!.mein!.geld!;
        return { geld: geldLageFuer(gs, teamId), vorstand: draftGeldLageFuer(gs, teamId, v0)!, draft };
      };
      const vorher = seiten(start);
      const unterschrift = unterschreibeBudgetVereinbarung(start, teamId, BUDGET_VORSCHLAG, null);
      expect(unterschrift.ok, unterschrift.meldung ?? "").toBe(true);
      const nachher = seiten(unterschrift.gameState);
      for (const s of [vorher, nachher]) {
        expect(s.vorstand.empfohlen).toBe(s.geld.empfohlen);
        expect(s.vorstand.festeEinnahmen).toBe(s.geld.festeEinnahmen);
        expect(s.vorstand.einnahmen).toBe(s.geld.einnahmen);
        expect(s.draft.empfohlen).toBe(s.geld.empfohlen);
        expect(s.draft.einnahmen).toBe(s.geld.einnahmen);
        expect(s.geld.empfohlen).toBeGreaterThan(0);
      }
      expect(nachher.geld.empfohlen).toBe(vorher.geld.empfohlen);
    }
  }, 300_000);
});
