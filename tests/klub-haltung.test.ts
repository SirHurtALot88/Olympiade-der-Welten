import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { haltungHaelt, haltungsEifer, kaderVorGebaeudeReserve, klubLage } from "@/lib/market/klub-haltung";

type Verkauf = { mw: number; typ?: "sell" | "buy"; spieler?: string };

/** Drei Klubs in Liga 1: A (Marktwerte ab `start`), B (ab 30), C (ab 40). */
function stand(o: { kasse: number; start: number; format?: "alt" | "neu"; laufzeit?: number; historie?: Verkauf[] }): GameState {
  const klubs = { A: o.start, B: 30, C: 40 };
  const rosters = Object.entries(klubs).flatMap(([teamId]) =>
    Array.from({ length: 10 }, (_, i) => ({ id: `${teamId}${i}`, teamId, playerId: `p-${teamId}${i}`, salary: 5, contractLength: o.laufzeit ?? 3 })),
  );
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-3", matchdayIds: ["season-3-matchday-1"] },
    seasonState: { seasonId: "season-3", leagueByTeamId: { A: "liga1", B: "liga1", C: "liga1" }, klubHaltung: { seasonId: "season-3", wechsel: [{ ab: null, format: o.format ?? "neu" }] } },
    teams: ["A", "B", "C"].map((teamId) => ({ teamId, cash: teamId === "A" ? o.kasse : 0, humanControlled: false })),
    rosters,
    players: rosters.map((r) => ({ id: r.playerId, marketValue: klubs[r.teamId as "A"] - Number(r.id.slice(1)) })),
    transferHistory: (o.historie ?? []).map((h, i) => ({
      seasonId: "season-3",
      transferType: h.typ ?? "sell",
      fromTeamId: h.typ === "buy" ? null : "A",
      toTeamId: h.typ === "buy" ? "A" : null,
      playerId: h.spieler ?? `weg-${i}`,
      marketValue: h.mw,
      fee: h.mw,
    })),
  } as unknown as GameState;
}

describe("Klub-Haltung", () => {
  it("ohne Geld oder ohne Regel bleibt alles wie bisher", () => {
    expect(klubLage(stand({ kasse: 10, start: 20 }), "A")).toBe("aufbau");
    expect(haltungHaelt(stand({ kasse: 500, start: 20, format: "alt" }), "A", "p-A0")).toBe(false);
  });

  it("Wendepunkt: unter der Liga-Mitte mit Geld geht kein Leistungstraeger", () => {
    const gs = stand({ kasse: 100, start: 20 });
    expect(klubLage(gs, "A")).toBe("wendepunkt");
    expect(haltungHaelt(gs, "A", "p-A0")).toBe(true);
    expect(haltungHaelt(gs, "A", "p-A7")).toBe(false);
    expect(haltungsEifer(gs, "A", () => 1)(50)).toBeGreaterThan(1);
  });

  it("Angriff: ein Verkauf geht, der zweite erst nach Ersatz", () => {
    expect(haltungHaelt(stand({ kasse: 100, start: 60 }), "A", "p-A0")).toBe(false);
    expect(haltungHaelt(stand({ kasse: 100, start: 60, historie: [{ mw: 70 }] }), "A", "p-A0")).toBe(true);
    const ersetzt = stand({ kasse: 100, start: 60, historie: [{ mw: 70 }, { typ: "buy", mw: 59, spieler: "p-A1" }] });
    expect(haltungHaelt(ersetzt, "A", "p-A0")).toBe(false);
  });

  it("auslaufende Vertraege gehen immer", () => {
    expect(haltungHaelt(stand({ kasse: 100, start: 20, laufzeit: 1 }), "A", "p-A0")).toBe(false);
  });

  it("Kader vor Gebaeuden: die Reserve waechst mit dem Rueckstand und sinkt mit Kaeufen", () => {
    const hinten = kaderVorGebaeudeReserve(stand({ kasse: 100, start: 20 }), "A");
    const vorn = kaderVorGebaeudeReserve(stand({ kasse: 100, start: 60 }), "A");
    expect(hinten).toBeGreaterThan(100);
    expect(vorn).toBe(58);
    expect(kaderVorGebaeudeReserve(stand({ kasse: 100, start: 60, historie: [{ typ: "buy", mw: 40, spieler: "p-A9" }] }), "A")).toBe(18);
  });
});
