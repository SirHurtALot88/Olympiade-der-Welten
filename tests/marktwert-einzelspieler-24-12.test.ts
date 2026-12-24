import { describe, expect, it } from "vitest";

import { calculateMarketValueFromRankTable, calculateMarketValuesForPlayers } from "@/lib/player-formulas/market-value-engine";

// Chris 24.12.: „spielerprofil lädt momentan uach sehr langsam“. Das Profil rechnet jetzt nur den gezeigten Spieler;
// der muss genau dieselben Zahlen bekommen wie beim Rechnen der ganzen Liga.
const players = Array.from({ length: 120 }, (_, i) => ({
  playerId: `p${i}`,
  // Gleichstaende (ganze Zahlen mod 17) und fehlende Werte sind absichtlich dabei.
  scores: {
    a: (i * 7) % 17,
    b: i % 5 === 0 ? null : (i * 13) % 31,
    ...(i % 3 === 0 ? { c: i % 11 } : {}),
  },
  mwChangeFix: i % 9 === 0 ? -3 : undefined,
}));
const rankToDisciplineMarketValue = Array.from({ length: 120 }, (_, i) => ({ rank: i + 1, disciplineMarketValue: 40 / (i + 1) }));

describe("Marktwert für einen einzelnen Spieler", () => {
  it("ist für jeden Spieler gleich dem Wert aus der ganzen Liga", () => {
    const full = calculateMarketValueFromRankTable({ players, rankToDisciplineMarketValue });
    expect(full.status).toBe("ready");
    const all = new Set(players.map((player) => player.playerId));
    expect(calculateMarketValuesForPlayers({ players, playerIds: all, rankToDisciplineMarketValue })).toEqual(full.players);
    expect(calculateMarketValuesForPlayers({ players, playerIds: new Set(["p33"]), rankToDisciplineMarketValue })).toEqual([
      full.players[33],
    ]);
  });
});
