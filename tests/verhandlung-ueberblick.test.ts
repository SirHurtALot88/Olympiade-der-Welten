import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueKaderBlick, einsatzBlick } from "@/lib/market/verhandlung-ueberblick";

const spielstand = (): GameState =>
  ({
    season: { id: "s1", matchdayIds: Array.from({ length: 20 }, (_, i) => `m${i + 1}`) },
    matchdayState: { matchdayId: "m5", status: "resolved" },
    teams: [],
    rosters: Array.from({ length: 8 }, (_, i) => ({ teamId: "T", playerId: `e${i}` })).concat([{ teamId: "X", playerId: "f" }]),
    players: [...Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, currentDisciplineValues: { a: 50 + i * 2, b: 40 } })), { id: "f", currentDisciplineValues: { a: 70, b: 52 } }],
  }) as unknown as GameState;

describe("Verhandlungsfenster, linke Spalte", () => {
  const disz = [{ id: "a", label: "A", wert: 70 }, { id: "b", label: "B", wert: 52 }];
  it("rechnet Kaderstärke und Ränge genau", () => {
    const blick = baueKaderBlick(spielstand(), "T", "f", disz, 0);
    expect(blick.kaderGroesse).toBe(8);
    expect(blick.disziplinen[0]).toMatchObject({ rangVon: 1, rangBis: 1, inBesten6: true });
    expect(blick.disziplinen[1]).toMatchObject({ rangVon: 1, inBesten6: true });
    expect(blick.gewinn).toBeGreaterThan(0);
    expect(blick.fit).toBe("ergänzt wenig");
  });
  it("zeigt im Nebel eine Spanne und rechnet mit der Untergrenze", () => {
    const genau = baueKaderBlick(spielstand(), "T", "f", disz, 0);
    const nebel = baueKaderBlick(spielstand(), "T", "f", disz, 10);
    expect(nebel.nebel).toBe(true);
    expect(nebel.disziplinen[0].rangVon).toBeLessThanOrEqual(nebel.disziplinen[0].rangBis ?? 99);
    expect(nebel.gewinn ?? 0).toBeLessThanOrEqual(genau.gewinn ?? 0);
  });
  it("zählt Einsätze gegen zwei Disziplinen je gespieltem Spieltag", () => {
    const blick = einsatzBlick(spielstand(), 7, [{ matchdayId: "m4", nummer: 4, eintraege: [{ disziplinId: "a", seite: "d1", pp: 4, rangAmSpieltag: 1 }, { disziplinId: "b", seite: "d2", pp: 2, rangAmSpieltag: 2 }], summe: 6 }]);
    expect(blick.gespielt).toBe(5);
    expect(blick.moeglich).toBe(10);
    expect(blick.quote).toBeCloseTo(0.7);
    expect(blick.letzte.map((tag) => tag.nummer)).toEqual([1, 2, 3, 4, 5]);
    expect(blick.letzte[3].pp).toBe(3);
    expect(blick.letzte[4].pp).toBeNull();
  });
});
