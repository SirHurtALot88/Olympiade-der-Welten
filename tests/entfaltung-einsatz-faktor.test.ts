import { describe, expect, it } from "vitest";
import { EINSATZ_QUOTE_MITTEL, einsatzFaktor, einsatzQuote } from "@/lib/training/entwicklung-alter";
import { einsatzQuoteFuer } from "@/lib/training/entwicklung-alter-tag";

function spielstand(wechsel: "alt" | "neu") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3", "md-4", "md-5"] },
    seasonState: { seasonId: "season-1", entfaltungEinsatz: { seasonId: "season-1", wechsel: [{ ab: null, format: wechsel }] } },
  } as never;
}

function spieler(tage: Array<{ m: string; spielt: boolean; extra?: object }>) {
  return {
    id: "p1",
    seasonTrainingAccumulator: {
      seasonId: "season-1",
      matchdaysCounted: tage.length,
      verlauf: tage.map((t) => ({ m: t.m, s: "t", ...(t.spielt ? { y: { "disc-1": 0.5 } } : {}), ...(t.extra ?? {}) })),
    },
  } as never;
}

describe("Entfaltung und Einsatz: 60 % fest, 40 % nach Quote", () => {
  it("beim Liga-Mittel ist der Faktor 1, ohne Einsatz etwa 0,72, immer im Einsatz etwa 1,2", () => {
    expect(einsatzFaktor(EINSATZ_QUOTE_MITTEL)).toBeCloseTo(1, 10);
    expect(einsatzFaktor(0)).toBeCloseTo(0.6 / (0.6 + 0.4 * EINSATZ_QUOTE_MITTEL), 10);
    expect(einsatzFaktor(0)).toBeGreaterThan(0.7);
    expect(einsatzFaktor(0)).toBeLessThan(0.75);
    expect(einsatzFaktor(1)).toBeGreaterThan(1.15);
    expect(einsatzFaktor(1)).toBeLessThan(1.25);
  });

  it("kein harter Deckel: ein Spieler ohne Einsatz waechst weiter (Faktor > 0), Faktor ist monoton", () => {
    expect(einsatzFaktor(0)).toBeGreaterThan(0.5);
    let vorher = -1;
    for (let q = 0; q <= 1.0001; q += 0.1) {
      const f = einsatzFaktor(q);
      expect(f).toBeGreaterThan(vorher);
      vorher = f;
    }
  });

  it("Quote: am Saisonbeginn das Liga-Mittel, mit vielen Tagen die eigene Quote, nie ausserhalb 0 bis 1", () => {
    expect(einsatzQuote(0, 0)).toBeCloseTo(EINSATZ_QUOTE_MITTEL, 10);
    expect(einsatzQuote(0, 40)).toBeLessThan(0.15);
    expect(einsatzQuote(40, 40)).toBeGreaterThan(0.95);
    expect(einsatzQuote(99, 5)).toBeLessThanOrEqual(1);
  });

  it("einsatzQuoteFuer liest den Verlauf (ohne den Tag, der gebucht wird, ohne halb gebuchte Tage)", () => {
    const sp = spieler([
      { m: "md-1", spielt: true },
      { m: "md-2", spielt: false },
      { m: "md-3", spielt: true },
      { m: "md-4", spielt: true, extra: { o: true } },
    ]);
    const mit = einsatzQuoteFuer(spielstand("neu"), sp, "md-5");
    expect(mit).toBeCloseTo(einsatzQuote(2, 3), 10);
    // der eigene Tag zaehlt nicht doppelt
    expect(einsatzQuoteFuer(spielstand("neu"), sp, "md-3")).toBeCloseTo(einsatzQuote(1, 2), 10);
  });

  it("Rueckweg: Stempel alt liefert null (alles wie bisher)", () => {
    expect(einsatzQuoteFuer(spielstand("alt"), spieler([{ m: "md-1", spielt: true }]), "md-2")).toBeNull();
  });
});
