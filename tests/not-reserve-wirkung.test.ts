import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { resolvePostOptUpgradeMandate } from "@/lib/ai/planner-post-opt-upgrade-policy";
import { resolveTeamLiquidityBufferTarget } from "@/lib/ai/planner-cash-buffer-policy";
import { konjunkturForderungFuer } from "@/lib/contracts/forderung-aufschlag";
import type { GameState } from "@/lib/data/olyDataTypes";
import { berechneKiRuecklage } from "@/lib/finance/ki-ruecklage";
import { berechneVorstandBudgetStand, stufeFuerVertrauen, vorstandStufenFuer, VORSTAND_STUFEN } from "@/lib/finance/vorstand-budgetfreigabe";
import { verkaufserloeseFreiAnteil } from "@/lib/market/transferfenster-gemeinsam";
import { stempleErloesNachFreigabe } from "@/lib/resolve/erloes-nach-freigabe";
import {
  NOT_RESERVE_ERLOES_FREI,
  NOT_RESERVE_RUECKLAGE_FAKTOR,
  notReserveRuecklageFaktorFuer,
  stempleNotReserve,
} from "@/lib/resolve/not-reserve";

// Chris, 20.12.: weniger Cash-Reserve abgesegnet. Notreserve klein, Rest frei, Abschlag nur auf Verkaufserlöse, KI investiert den Überhang.
const ENV = ["OLY_ERLOES_NACH_FREIGABE", "OLY_NOT_RESERVE", "NEXT_PUBLIC_OLY_NOT_RESERVE", "OLY_TRANSFER_FENSTER_GEMEINSAM"] as const;
const gemerkt: Record<string, string | undefined> = {};

function stand(cash: number, salary: number, roster: number, opt: number, neu: boolean): GameState {
  const teamId = "S-S";
  const players = Array.from({ length: roster }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    marketValue: 20,
    displayMarketValue: 20,
    salary: salary / roster,
    rating: 55,
  }));
  const gs = {
    season: { id: "season-2", matchdayIds: ["md-1", "md-2"] },
    scenarioMeta: { gameMode: "battle" },
    teams: [{ teamId, shortCode: teamId, cash, name: teamId }],
    teamIdentities: [{ teamId, playerMin: 7, playerOpt: opt, playerMax: 14, ambition: 8 }],
    rosters: players.map((p, i) => ({ id: `r${i}`, teamId, playerId: p.id, salary: p.salary, contractLength: 2 })),
    players,
    seasonState: { seasonId: "season-2", matchdayResults: [] },
    transferHistory: [],
  } as unknown as GameState;
  return neu ? stempleNotReserve(gs) : { ...gs, seasonState: { ...gs.seasonState, notReserve: { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] } } } as GameState;
}

describe("Notreserve: die neue Regel wirkt, die alte bleibt", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Rücklage nach Finanzwert: neu drei Viertel, alt voll (Saison 2: Quote × Zielgehalt)", () => {
    const alt = berechneKiRuecklage({ finances: 6, budget: 300, zielgehalt: 80, saison: 2 });
    const neu = berechneKiRuecklage({ finances: 6, budget: 300, zielgehalt: 80, saison: 2, faktor: notReserveRuecklageFaktorFuer(stand(60, 80, 12, 13, true)) });
    expect(neu.ruecklage).toBeCloseTo(alt.ruecklage * NOT_RESERVE_RUECKLAGE_FAKTOR, 1);
    expect(notReserveRuecklageFaktorFuer(stand(60, 80, 12, 13, false))).toBe(1);
  });

  it("Quote nach Vertrauen: neu 100/90/80/70 (die 50 % entfallen), alt unverändert", () => {
    const neu = vorstandStufenFuer(stand(60, 80, 12, 13, true));
    expect(vorstandStufenFuer(stand(60, 80, 12, 13, false))).toBe(VORSTAND_STUFEN);
    expect(stufeFuerVertrauen(5, neu).anteil).toBe(1);
    expect(stufeFuerVertrauen(4, neu).anteil).toBe(0.9);
    expect(stufeFuerVertrauen(2, neu).anteil).toBe(0.8);
    expect(stufeFuerVertrauen(1, neu).anteil).toBe(0.7);
    expect(stufeFuerVertrauen(4).anteil).toBe(0.8);
  });

  it("Verkaufserlöse: ohne notReserve 100 %, mit Rückweg OLY_ERLOES_NACH_FREIGABE=alt fest 90 %", () => {
    expect(verkaufserloeseFreiAnteil(0.7, stand(60, 80, 12, 13, false))).toBe(1);
    process.env.OLY_ERLOES_NACH_FREIGABE = "alt";
    const mitRueckweg = stempleErloesNachFreigabe(stand(60, 80, 12, 13, true));
    expect(verkaufserloeseFreiAnteil(1, mitRueckweg)).toBe(NOT_RESERVE_ERLOES_FREI);
    delete process.env.OLY_ERLOES_NACH_FREIGABE;
  });

  it("Verkaufserlöse folgen der Freigabe (Chris 24.12.): 100 % Vorstand heißt 100 % vom Verkauf, nie mehr", () => {
    const gs = stand(60, 80, 12, 13, true);
    for (const q of [0.7, 0.8, 0.9, 1]) expect(verkaufserloeseFreiAnteil(q, gs)).toBe(q);
    expect(verkaufserloeseFreiAnteil(1.1, gs)).toBe(1);
  });

  it("Budget-Stand: ein Verkauf bringt genau den freigegebenen Anteil ins Transferbudget", () => {
    for (const [vertrauen, anteil] of [[6, 1], [4, 0.9], [2, 0.8], [1, 0.7]] as const) {
      const basis = stand(60, 80, 12, 13, true);
      const mitVertrauen = { ...basis, seasonState: { ...basis.seasonState, boardConfidence: { "S-S": { value: vertrauen } } } } as GameState;
      // 20 C verkauft: die Kasse steigt von 40 auf 60, die Kasse zu Fensterbeginn war 40.
      const nachVerkauf = {
        ...mitVertrauen,
        transferHistory: [{ seasonId: "season-2", transferType: "sell", fromTeamId: "S-S", playerId: "x", fee: 20, netCashImpact: 20, matchdayId: "md-1" }],
      } as unknown as GameState;
      const vorVerkauf = { ...mitVertrauen, teams: [{ ...mitVertrauen.teams[0]!, cash: 40 }] } as GameState;
      const ohne = berechneVorstandBudgetStand(vorVerkauf, "S-S");
      const mit = berechneVorstandBudgetStand(nachVerkauf, "S-S");
      expect(mit.erloesFrei).toBe(anteil);
      expect(mit.investition.gesamt - ohne.investition.gesamt).toBeCloseTo(20 * anteil, 1);
    }
  });

  it("KI-Liquiditätspuffer ist neu kleiner als alt", () => {
    const alt = resolveTeamLiquidityBufferTarget(stand(60, 80, 12, 13, false), "S-S");
    const neu = resolveTeamLiquidityBufferTarget(stand(60, 80, 12, 13, true), "S-S");
    expect(neu).toBeLessThan(alt);
  });

  it("KI investiert früher: knappe Kasse löst neu den Zukauf aus, alt nicht", () => {
    expect(resolvePostOptUpgradeMandate(stand(33, 42, 10, 10, false), "S-S").active).toBe(false);
    expect(resolvePostOptUpgradeMandate(stand(33, 42, 10, 10, true), "S-S").active).toBe(true);
  });

  it("Forderung folgt der Konjunktur nur mit Stempel; sonst 1", () => {
    expect(konjunkturForderungFuer(stand(60, 80, 12, 13, false))).toBe(1);
    const k = konjunkturForderungFuer(stand(60, 80, 12, 13, true));
    expect(k).toBeGreaterThan(0.8);
    expect(k).toBeLessThan(1.3);
  });
});
