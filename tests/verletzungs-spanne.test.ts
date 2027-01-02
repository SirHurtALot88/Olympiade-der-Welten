import { describe, expect, it } from "vitest";

import { restSpanne, spanneText, SPANNE_GENAU_BIS } from "@/lib/verletzung/verletzungs-spanne";
import type { GameState } from "@/lib/data/olyDataTypes";
import { restNachSpieltag, verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";

const FAELLE = Array.from({ length: 40 }, (_, i) => `season-1::spieler-${i}::md-3`);

describe("Verletzungsdauer als Spanne", () => {
  it("enthält immer die echte Dauer und wird nur enger, nie weiter", () => {
    for (const schluessel of FAELLE) {
      for (let dauer = 1; dauer <= 30; dauer += 1) {
        for (const rehaStufe of [0, 2, 5]) {
          let frueher = { von: -Infinity, bis: Infinity };
          for (let vergangen = 0; vergangen < dauer; vergangen += 1) {
            const s = restSpanne({ dauer, vergangen, schluessel, rehaStufe });
            const rest = dauer - vergangen;
            expect(s.min).toBeLessThanOrEqual(rest);
            expect(s.max).toBeGreaterThanOrEqual(rest);
            // In Rückkehr-Spieltagen gerechnet: die Grenzen springen nie zurück.
            expect(s.min + vergangen).toBeGreaterThanOrEqual(frueher.von);
            expect(s.max + vergangen).toBeLessThanOrEqual(frueher.bis);
            frueher = { von: s.min + vergangen, bis: s.max + vergangen };
          }
        }
      }
    }
  });

  it("kurze Verletzungen und die letzten Spieltage sind genau", () => {
    for (const schluessel of FAELLE) {
      for (let dauer = 1; dauer <= SPANNE_GENAU_BIS; dauer += 1) expect(restSpanne({ dauer, vergangen: 0, schluessel })).toEqual({ min: dauer, max: dauer });
      expect(restSpanne({ dauer: 16, vergangen: 14, schluessel })).toEqual({ min: 2, max: 2 });
    }
  });

  it("verrät die Dauer nicht über die Mitte; mit Reha liegt sie am unteren Ende", () => {
    const lage = (rehaStufe: number) =>
      FAELLE.map((schluessel) => {
        const s = restSpanne({ dauer: 16, vergangen: 0, schluessel, rehaStufe });
        return (16 - s.min) / (s.max - s.min);
      });
    const ohne = lage(0);
    expect(new Set(ohne).size).toBeGreaterThan(4);
    expect(Math.max(...lage(5))).toBeLessThanOrEqual(0.5);
    const schnitt = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
    expect(schnitt(lage(5))).toBeLessThan(schnitt(ohne));
  });

  it("liest sich als Spanne oder genaue Zahl", () => {
    expect(spanneText({ min: 12, max: 20 })).toBe("12 bis 20 Spieltage");
    expect(spanneText({ min: 1, max: 1 })).toBe("1 Spieltag");
  });
});

describe("Arenabote „Am längsten raus“ und Postfach", () => {
  const stand = (nr: number, dauer: number): GameState => {
    const matchdayIds = Array.from({ length: 30 }, (_, i) => `md-${i + 1}`);
    return {
      season: { id: "season-1", matchdayIds },
      matchdayState: { matchdayId: `md-${nr}`, status: "resolved" },
      players: [],
      teams: [],
      seasonState: {
        playerAvailabilityState: [{ playerId: "p", injuryStatus: "injured", injuredAtMatchdayId: "md-3", injuredAtSeasonId: "season-1", injuryUntilMatchday: `md-${3 + dauer}` }],
        injuryEvents: [{ seasonId: "season-1", matchdayId: "md-3", playerId: "p", teamId: "t", result: "injured", unavailableForMatchdays: dauer, unavailableUntil: `md-${3 + dauer}`, diagnose: "Muskelfaserriss", schwere: "mittel", rehaStufe: 2 }],
      },
    } as unknown as GameState;
  };

  it("zeigen für dieselbe Verletzung dieselbe Spanne", () => {
    let echteSpannen = 0;
    for (const dauer of [2, 8, 16, 22]) {
      for (let nr = 3; nr < 3 + dauer; nr += 1) {
        const gs = stand(nr, dauer);
        const postfach = verletzungsAngabeFuer(gs, "p");
        const zeitung = restNachSpieltag(gs, gs.seasonState.injuryEvents![0]!, nr, 3 + dauer - nr);
        expect(postfach?.spanne).toEqual(zeitung.spanne);
        expect(postfach?.restText).toBe(`noch ${zeitung.text}`);
        if (zeitung.spanne.min !== zeitung.spanne.max) echteSpannen += 1;
      }
    }
    expect(echteSpannen).toBeGreaterThan(5);
  });
});
