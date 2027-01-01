import { describe, expect, it } from "vitest";

import { buyUtility } from "@/lib/ai/organic-squad/utility";
import type { GameState } from "@/lib/data/olyDataTypes";
import { erloesEifer, kaufRechnungFuerKlub, offenerErloes, wiederverkaufNachAlter } from "@/lib/market/kauf-rechnung";

function stand(o: { kasse: number; format?: "alt" | "neu"; verkauf?: number; kauf?: number; saison?: string }): GameState {
  const rosters = Array.from({ length: 10 }, (_, i) => ({ id: `A${i}`, teamId: "A", playerId: `p-${i}`, salary: 5, contractLength: 3 }));
  const h = (transferType: "buy" | "sell", fee: number) => ({ seasonId: o.saison ?? "season-2", transferType, fromTeamId: "A", toTeamId: "A", playerId: "x", fee });
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-3", matchdayIds: ["season-3-matchday-1"] },
    seasonState: { seasonId: "season-3", leagueByTeamId: { A: "liga1" }, kaufRechnung: { seasonId: "season-3", wechsel: [{ ab: null, format: o.format ?? "neu" }] } },
    teams: [{ teamId: "A", cash: o.kasse, humanControlled: false }],
    rosters,
    players: rosters.map((r, i) => ({ id: r.playerId, marketValue: 30 - i })),
    transferHistory: [...(o.verkauf ? [h("sell", o.verkauf)] : []), ...(o.kauf ? [h("buy", o.kauf)] : [])],
  } as unknown as GameState;
}

describe("Kaufrechnung", () => {
  it("offener Erloes: 80 % minus Kaeufe, hoechstens die Kasse, nur mit Regel", () => {
    expect(offenerErloes(stand({ kasse: 200, verkauf: 100, kauf: 30 }), "A")).toBe(50);
    expect(offenerErloes(stand({ kasse: 20, verkauf: 100 }), "A")).toBe(20);
    expect(offenerErloes(stand({ kasse: 200, verkauf: 100, saison: "season-1" }), "A")).toBe(80);
    expect(offenerErloes(stand({ kasse: 200, verkauf: 100, format: "alt" }), "A")).toBe(0);
    expect(erloesEifer(stand({ kasse: 200, verkauf: 100 }), "A", () => 1)(60)).toBe(2);
    expect(erloesEifer(stand({ kasse: 200 }), "A", () => 1)(60)).toBe(1);
  });

  it("knapper Klub rechnet wie vorher, reicher zaehlt Wiederverkauf und sofortige Hilfe", () => {
    expect(kaufRechnungFuerKlub(stand({ kasse: 0 }), "A")!("fremd", 60)).toEqual({ wiederverkauf: 0, sofortFaktor: 1 });
    const reich = kaufRechnungFuerKlub(stand({ kasse: 100 }), "A")!("fremd", 60);
    expect(reich.wiederverkauf).toBeGreaterThan(0);
    expect(reich.sofortFaktor).toBeGreaterThan(1);
    expect(kaufRechnungFuerKlub(stand({ kasse: 100, format: "alt" }), "A")).toBeNull();
  });

  it("alte Spieler haben keinen Wiederverkaufswert", () => {
    expect(wiederverkaufNachAlter(22)).toBe(1);
    expect(wiederverkaufNachAlter(30)).toBe(0.5);
    expect(wiederverkaufNachAlter(34)).toBe(0);
  });

  it("der Wiederverkaufswert macht denselben Kauf guenstiger, ohne ihn gratis zu machen", () => {
    const zustand = { weights: { wWin: 0, wThrift: 1, wSustain: 0, wAsset: 0, optTarget: 14 }, rosterSize: 14, cash: 100, budget: 100, cashBuffer: 5, forecast: { sustainabilityMargin: 0 }, disciplineNeeds: [], needAxisWeights: {}, identityAxisWeights: {} } as never;
    const nutzen = (wiederverkauf?: number) =>
      buyUtility({ playerId: "x", marketValue: 60, preisAbloese: 60, salary: 5, disciplineRatings: {}, potential: 0, pow: 1, spe: 1, men: 1, soc: 1, ...(wiederverkauf == null ? {} : { wiederverkauf }) } as never, zustand);
    expect(nutzen(30)).toBeGreaterThan(nutzen());
    expect(nutzen(1000)).toBe(nutzen(45));
  });
});
