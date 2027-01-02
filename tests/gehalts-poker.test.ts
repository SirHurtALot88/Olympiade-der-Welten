import { describe, expect, it } from "vitest";

import { GEHALTS_POKER, istReicherKlub, pokerWurf } from "@/lib/contracts/gehalts-poker";
import type { Team } from "@/lib/data/olyDataTypes";
import { gehaltsPokerFuer, stempleGehaltsPoker, stempleGehaltsPokerNeuesSpiel } from "@/lib/resolve/gehalts-poker";

const basis = () => ({ season: { id: "season-1", matchdayIds: [] }, seasonState: { seasonId: "season-1", matchdayResults: [] }, scenarioMeta: null }) as never;

describe("gehalts-poker", () => {
  it("gilt nur in neuen Spielen", () => {
    expect(gehaltsPokerFuer(stempleGehaltsPokerNeuesSpiel(basis()))).toBe("neu");
    expect(gehaltsPokerFuer(stempleGehaltsPoker(basis()))).toBe("alt");
  });

  it("Treue pokern viel seltener als Söldner", () => {
    expect(GEHALTS_POKER.chance.treu).toBeLessThan(GEHALTS_POKER.chance.soeldner / 10);
  });

  it("der Wurf ist fest und im Bereich", () => {
    expect(pokerWurf("a")).toBe(pokerWurf("a"));
    for (const k of ["a", "b", "poker:1:season-2:p7"]) {
      expect(pokerWurf(k)).toBeGreaterThanOrEqual(0);
      expect(pokerWurf(k)).toBeLessThan(1);
    }
  });

  it("reich ist das obere Viertel der Kassen", () => {
    const teams = [40, 30, 20, 10].map((cash, i) => ({ teamId: `t${i}`, cash })) as unknown as Team[];
    expect(istReicherKlub(teams, "t0")).toBe(true);
    expect(istReicherKlub(teams, "t1")).toBe(false);
  });
});
