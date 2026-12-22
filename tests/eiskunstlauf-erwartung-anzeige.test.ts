import { describe, expect, it } from "vitest";

import anzeige from "@/data/generated/eiskunstlauf-anzeige-quantile.json";
import { arenaErwartungsQuantile, arenaPpsQuantile } from "@/lib/resolve/arena-pp-referenz";
import { dauerWertFaktor } from "@/lib/resolve/dauer-nach-kadergroesse";

// N17 (22.12.): Die Erwartung beim Eiskunstlauf liest neu gemessene Werte, die Buchung (`arenaPpsQuantile` und
// `ppFuerArenaBoxscoreEintrag`) bleibt unberührt.
describe("Eiskunstlauf: angezeigte Erwartung", () => {
  it("nimmt in der heutigen Blockzahl die neu gemessenen Quantile", () => {
    for (const k of [2, 4, 6]) {
      const q = arenaErwartungsQuantile("eiskunstlauf", k, "feld", "neu", dauerWertFaktor("eiskunstlauf", k))!;
      const p50 = q.find(([p]) => p === 0.5)![1];
      expect(p50).toBe((anzeige.feldgroessen as Record<string, { quantile: { p50: number } }>)[String(k)]!.quantile.p50);
    }
  });

  it("laesst ohne Dauer-Regel und in anderen Disziplinen alles wie bisher", () => {
    expect(arenaErwartungsQuantile("eiskunstlauf", 5)).toEqual(arenaPpsQuantile("eiskunstlauf", 5));
    const f = dauerWertFaktor("showcase", 4);
    expect(arenaErwartungsQuantile("showcase", 4, "feld", "neu", f)).toEqual(arenaPpsQuantile("showcase", 4, "feld", "neu", f));
  });
});
