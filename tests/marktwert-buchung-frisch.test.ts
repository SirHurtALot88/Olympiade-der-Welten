/** Die Spieltag-Buchung des Marktwerts rechnet mit dem Leistungswert aus den JETZIGEN Disziplinwerten, nicht mit dem vom letzten Laden (28.12.). */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheMarktwertSpieltag } from "@/lib/marktwert/marktwert-buchung";
import { schreibeMarktwertBuchFort } from "@/lib/marktwert/marktwert-spielstand";
import { computeLeagueMarketValueMapFromPlayers } from "@/lib/player-formulas/league-market-value-snapshot";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

function spielstand(neu: boolean): GameState {
  const players = Array.from({ length: 30 }, (_, i) => ({
    id: `p${i}`,
    name: `p${i}`,
    marketValue: 10,
    disciplineRatings: { tdm: 30 + i, climbing: 30 + i, staffel: 30 + i },
  }));
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", totalMatchdays: 10, matchdayIds: [] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    players,
    rosters: [],
  } as unknown as GameState;
  return neu ? (stempleMarktwertModellNeuesSpiel(gs as never) as unknown as GameState) : gs;
}

const zeile = (gs: GameState, id: string) => (gs.seasonState as unknown as { marktwertBuch: { werte: Record<string, number[]> } }).marktwertBuch.werte[id]!;

describe("bucheMarktwertSpieltag", () => {
  it("bucht wie ein frisch geladener Stand und laesst die Spieler unberuehrt", () => {
    const veraltet = spielstand(true);
    const werte = computeLeagueMarketValueMapFromPlayers(veraltet.players);
    const frisch = { ...veraltet, players: veraltet.players.map((p) => ({ ...p, marketValue: werte.get(p.id)! })) };
    const gebucht = bucheMarktwertSpieltag(veraltet, "season-1-md-1");
    expect(werte.get("p29")).not.toBe(10);
    expect(zeile(gebucht, "p29")).toEqual(zeile(schreibeMarktwertBuchFort(frisch, "season-1-md-1"), "p29"));
    expect(gebucht.players).toBe(veraltet.players);
    expect(bucheMarktwertSpieltag(gebucht, "season-1-md-1")).toBe(gebucht);
  });

  it("ohne Stempel passiert nichts", () => {
    const gs = spielstand(false);
    expect(bucheMarktwertSpieltag(gs, "season-1-md-1")).toBe(gs);
  });
});
