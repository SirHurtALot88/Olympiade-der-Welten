import { describe, expect, it } from "vitest";
import { aufnahmeGrenzeVon, kaderMaxVon, kaderZielVon, mitLohnKurve, nimmtDazu } from "@/lib/schatten/schatten-kern";

/** Kern-Aufruf mit Zielkader je Gebiet (`auslandKader`) und wahlweise `kaderNachBedarf` (letzter Parameter). */
const mit = <T>(nachBedarf: boolean, arbeit: () => T): T => mitLohnKurve(null, arbeit, false, false, false, false, true, false, false, false, false, null, nachBedarf);

const liga = (l: number) => ({ id: "klub-a", liga: l });

describe("kaderNachBedarf: Zielkader und Aufnahme", () => {
  it("ohne Regel: Aufnahme bis zum Hoechstkader, Liga 2 reich 14,5", () => {
    mit(false, () => {
      expect(aufnahmeGrenzeVon("BRU", "neu", liga(1))).toBe(kaderMaxVon("BRU", "neu"));
      expect([14, 15]).toContain(kaderZielVon("AUR", "neu", liga(2)));
    });
  });

  it("mit Regel: Aufnahme nur bei Bedarf, Liga 1 reich bleibt bei 16 und mehr, Liga 2 reich 13", () => {
    mit(true, () => {
      for (const k of ["AUR", "SOL"] as const) {
        expect(kaderZielVon(k, "neu", liga(1))).toBeGreaterThanOrEqual(16);
        expect(kaderZielVon(k, "neu", liga(2))).toBe(13);
      }
      for (const k of ["AUR", "SOL", "BRU", "VES"] as const)
        for (const l of [1, 2]) {
          expect(aufnahmeGrenzeVon(k, "neu", liga(l))).toBe(kaderZielVon(k, "neu", liga(l)));
          expect(kaderZielVon(k, "neu", liga(l))).toBeGreaterThanOrEqual(12);
        }
      expect(kaderMaxVon("BRU", "neu")).toBe(18);
    });
  });

  it("der Zielkader ist keine Obergrenze: darueber nimmt ein Klub bis 18 noch dazu, wen er als Stammspieler braucht", () => {
    const team = (n: number) => ({ id: "klub-a", k: "BRU" as const, liga: 1 as const, kasse: 100, spieler: Array.from({ length: n }, (_, i) => ({ p: `p${i}`, g: 1, e: 9 })) });
    const mw = () => 10;
    mit(true, () => {
      expect(nimmtDazu(team(12), 5, mw, "neu")).toBe(true);
      expect(nimmtDazu(team(14), 5, mw, "neu")).toBe(false);
      expect(nimmtDazu(team(14), 11, mw, "neu")).toBe(true);
      expect(nimmtDazu(team(17), 11, mw, "neu")).toBe(true);
      expect(nimmtDazu(team(18), 11, mw, "neu")).toBe(false);
    });
  });

  it("die Regel wirkt nur innerhalb des Aufrufs", () => {
    mit(true, () => undefined);
    mit(false, () => expect(aufnahmeGrenzeVon("BRU", "neu", liga(1))).toBe(18));
  });
});
