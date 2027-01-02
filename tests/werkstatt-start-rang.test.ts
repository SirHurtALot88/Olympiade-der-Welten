import { describe, expect, it } from "vitest";

import { verteileWelt } from "@/lib/alter/attribut-verteilung";
import type { Player } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { computeLeagueMarketValueMapFromPlayers } from "@/lib/player-formulas/league-market-value-snapshot";
import { mitGemeinsamemRang } from "@/lib/werkstatt/start-rang";

// 02.01.: Figuren kamen mit eigenen Werten dazu, die Liste blieb nur unter sich gerankt; am 1. Spieltag fielen die Marktwerte.
const liste = createFreshSeasonOneGameState("start-rang").players;
const figuren: Player[] = liste.slice(0, 200).map((p, i) => ({
  ...p,
  id: `player-9${i}-figur`,
  name: `Figur ${i}`,
  attributeSheetStats: { ...p.attributeSheetStats!, power: 90, speed: 90, will: 90 },
}));

const abweichung = (welt: Player[]) => {
  const rang = computeLeagueMarketValueMapFromPlayers(welt);
  return welt.filter((p) => Math.abs((rang.get(p.id) ?? p.marketValue) - p.marketValue) > 0.05).length;
};

describe("Gemeinsamer Rang beim Anlegen", () => {
  it("jeder Marktwert ist der Rangwert über die ganze Welt, auch nach der Verteilung", () => {
    const welt = [...liste, ...figuren];
    expect(abweichung(welt)).toBeGreaterThan(1000);
    const gerankt = mitGemeinsamemRang(welt);
    expect(abweichung(gerankt)).toBe(0);
    expect(abweichung(verteileWelt(gerankt))).toBe(0);
  }, 120_000);

});
