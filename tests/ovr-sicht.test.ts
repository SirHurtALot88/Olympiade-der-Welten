import { describe, expect, it } from "vitest";

import { baueOvrSicht } from "@/lib/foundation/ovr-sicht";
import { ppRaenge } from "@/lib/foundation/team-reiter-modell";

/** Zwei Ligen: Liga 1 (t1, t2) mit den Besten im Spiel, Liga 2 (t3) mit schwächeren Spielern. */
const spielstand = (geteilt = true) =>
  ({
    rosters: [
      { teamId: "t1", playerId: "a" },
      { teamId: "t2", playerId: "b" },
      { teamId: "t3", playerId: "c" },
      { teamId: "t3", playerId: "d" },
    ],
    seasonState: { leagueByTeamId: geteilt ? { t1: "league_1", t2: "league_1", t3: "league_2" } : {} },
  }) as never;

const zeilen = new Map([
  ["a", { ovrNormalized: 100, rawOvrScore: 100 }],
  ["b", { ovrNormalized: 50, rawOvrScore: 25 }],
  ["c", { ovrNormalized: 20, rawOvrScore: 4 }],
  ["d", { ovrNormalized: 0, rawOvrScore: 0 }],
]);

describe("OVR absolut und in der Liga", () => {
  it("Liga 2: gleiche Rechnung mit dem Maßstab der Liga, der Beste dort ist 100", () => {
    const s = baueOvrSicht(spielstand(), "t3", zeilen, "Liga 2");
    expect(s.liga.get("c")).toBe(100);
    expect(s.liga.get("d")).toBe(0);
    expect(s.absFeld).toEqual([100, 50, 20, 0]);
  });

  it("Liga 1: der Schwächste der Liga ist dort 0, auch wenn er im ganzen Spiel 50 hat (der Unterschied, den die Zahl mit * zeigt)", () => {
    const s = baueOvrSicht(spielstand(), "t1", zeilen, "Liga 1");
    expect(s.liga.get("a")).toBe(100);
    expect(s.liga.get("b")).toBe(0);
  });

  it("keine Kappung: nur der Schwächste der Liga steht bei 0, alle anderen darüber", () => {
    const gs = {
      rosters: [
        { teamId: "t1", playerId: "a" },
        { teamId: "t1", playerId: "b" },
        { teamId: "t1", playerId: "e" },
        { teamId: "t2", playerId: "f" },
      ],
      seasonState: { leagueByTeamId: { t1: "league_1", t2: "league_1" } },
    } as never;
    const z = new Map([
      ["a", { ovrNormalized: 100, rawOvrScore: 100 }],
      ["b", { ovrNormalized: 60, rawOvrScore: 36 }],
      ["e", { ovrNormalized: 20, rawOvrScore: 4 }],
      ["f", { ovrNormalized: 10, rawOvrScore: 1 }],
    ]);
    const s = baueOvrSicht(gs, "t1", z, "Liga 1");
    expect(s.liga.get("a")).toBe(100);
    expect(s.liga.get("f")).toBe(0);
    expect(s.liga.get("e")).toBeGreaterThan(0);
    expect(s.liga.get("b")).toBeGreaterThan(s.liga.get("e")!);
    expect([...s.liga.values()].filter((v) => v === 0)).toHaveLength(1);
  });

  it("ohne Ligatrennung gibt es nur die absolute Zahl", () => {
    const s = baueOvrSicht(spielstand(false), "t1", zeilen, null);
    expect(s.liga.size).toBe(0);
    expect(s.ligaFeld).toEqual([]);
    expect(s.absFeld.length).toBe(4);
  });
});

describe("Ligaplatz je Bereich", () => {
  const pp = (pow: number, spe: number, men: number, soc: number) => ({ gesamt: pow + spe + men + soc, pow, spe, men, soc });

  it("zählt die Teams mit mehr PP; gleiche Werte teilen den Platz", () => {
    const r = ppRaenge(pp(10, 5, 5, 5), [pp(12, 5, 4, 4), pp(8, 5, 6, 6), pp(10, 1, 1, 1)]);
    expect(r).toMatchObject({ pow: 2, spe: 1, men: 2, soc: 2, von: 4 });
  });

  it("ohne eigene PP im Bereich kein Platz", () => {
    expect(ppRaenge(pp(10, 0, 5, 5), [pp(12, 5, 4, 4)])).toMatchObject({ pow: 2, spe: null });
  });

  it("ohne Aufteilung oder ohne Vergleichsteams kein Platz", () => {
    expect(ppRaenge(null, [pp(1, 1, 1, 1)])).toBeNull();
    expect(ppRaenge(pp(1, 1, 1, 1), [])).toBeNull();
    expect(ppRaenge(pp(1, 1, 1, 1), [null])).toMatchObject({ gesamt: 1, von: 2 });
  });
});
