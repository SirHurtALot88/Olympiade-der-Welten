import { describe, expect, it } from "vitest";
import { addDays, buildWeekReview, isoWeek, lastCompleteWeekStart, meanRate, missingWeekStarts, rateAt, rateChangesInWeek, setRateStats, sumStats, weekLabel, weekRange, actualRate, clickRate, pctChange, type ChangeEffect, type WeekStats } from "./weeks";

const st = (o: Partial<WeekStats> = {}): WeekStats => ({ adImpressions: 1000, adClicks: 30, adSold: 5, organicSold: 3, organicImpressions: 2000, adRevenue: 100, adFees: 9, ...o });

describe("Wochengrenzen Berlin", () => {
  it("letzte abgeschlossene Woche: Montag der Vorwoche, auch am Montag selbst und am Sonntag", () => {
    expect(lastCompleteWeekStart(new Date("2026-12-14T01:30:00Z"))).toBe("2026-12-07"); // Montag 02:30 Berlin
    expect(lastCompleteWeekStart(new Date("2026-12-13T22:30:00Z"))).toBe("2026-11-30"); // Sonntag 23:30 Berlin: Woche läuft noch
    expect(lastCompleteWeekStart(new Date("2026-12-13T23:30:00Z"))).toBe("2026-12-07"); // schon Montag 00:30 Berlin (UTC+1) -> Vorwoche ist 07.12.
    expect(lastCompleteWeekStart(new Date("2026-12-12T10:00:00Z"))).toBe("2026-11-30");
  });
  it("Sommerzeit: Montag 01:30 Berlin (UTC+2) liegt noch am Sonntag UTC", () => {
    expect(lastCompleteWeekStart(new Date("2027-07-11T23:30:00Z"))).toBe("2027-07-05");
  });
  it("fehlende Wochen: höchstens 4 zurück, älteste zuerst, Vorhandene entfallen", () => {
    const now = new Date("2026-12-14T01:30:00Z");
    expect(missingWeekStarts(now, [])).toEqual(["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(missingWeekStarts(now, ["2026-11-30", "2026-12-07"])).toEqual(["2026-11-16", "2026-11-23"]);
    expect(missingWeekStarts(now, ["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"])).toEqual([]);
  });
  it("Bereich: Montag bis Sonntag, Berliner Mitternacht", () => {
    const r = weekRange("2026-12-07");
    expect(r.from.toISOString()).toBe("2026-12-07T12:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-12-13T12:00:00.000Z");
    expect(r.startsAt.toISOString()).toBe("2026-12-06T23:00:00.000Z");
    expect(r.endsAt.toISOString()).toBe("2026-12-13T23:00:00.000Z");
    expect(weekRange("2027-03-22").endsAt.toISOString()).toBe("2027-03-28T22:00:00.000Z"); // Zeitumstellung 28.03.2027
  });
  it("Kalenderwoche und Beschriftung", () => {
    expect(isoWeek("2026-12-07")).toBe(50);
    expect(isoWeek("2026-12-28")).toBe(53);
    expect(isoWeek("2027-01-04")).toBe(1);
    expect(weekLabel("2026-12-07")).toBe("KW 50 (07.12.–13.12.2026)");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("Satzverlauf", () => {
  const h = [
    { rate: 8, since: new Date("2026-12-02T10:00:00Z"), reason: "a" },
    { rate: 7, since: new Date("2026-12-09T10:00:00Z"), reason: "b" },
  ];
  it("Satz zu einem Zeitpunkt, sonst Startsatz 9", () => {
    expect(rateAt(undefined, new Date())).toBe(9);
    expect(rateAt(h, new Date("2026-12-01T00:00:00Z"))).toBe(9);
    expect(rateAt(h, new Date("2026-12-05T00:00:00Z"))).toBe(8);
    expect(rateAt(h, new Date("2026-12-31T00:00:00Z"))).toBe(7);
  });
  it("Wochenmittel des Satzes: zeitgewichtet, ohne Änderung der Satz selbst, Zeitraum ohne Dauer = Satz zum Beginn", () => {
    const von = new Date("2026-12-07T00:00:00Z");
    const bis = new Date("2026-12-14T00:00:00Z");
    // Änderung 8 -> 7 am Mittwoch 09.12. 10:00: 58 von 168 Stunden mit 8 %, 110 mit 7 %
    expect(meanRate(h, von, bis)).toBeCloseTo((8 * 58 + 7 * 110) / 168, 6);
    expect(meanRate(h, new Date("2026-12-10T00:00:00Z"), new Date("2026-12-13T00:00:00Z"))).toBe(7);
    expect(meanRate(undefined, von, bis)).toBe(9);
    expect(meanRate(h, von, von)).toBe(8);
  });
  it("Änderungen der Woche netto: Hin-und-zurück zählt nicht, Änderung vor/nach der Woche zählt nicht", () => {
    const map = new Map([
      ["a1", h],
      ["a2", [{ rate: 7, since: new Date("2026-12-08T10:00:00Z"), reason: "x" }, { rate: 9, since: new Date("2026-12-09T10:00:00Z"), reason: "zurück" }]],
    ]);
    const r = weekRange("2026-12-07");
    expect(rateChangesInWeek(map, r)).toEqual([{ articleId: "a1", from: 8, to: 7, reason: "b", day: "2026-12-09" }]);
    expect(rateChangesInWeek(map, weekRange("2026-12-14"))).toEqual([]);
  });
});

describe("Kennzahlen", () => {
  it("tatsächlicher Satz, Klickrate, Veränderung, eingestellte Sätze", () => {
    expect(actualRate(st())).toBe(9);
    expect(actualRate(st({ adRevenue: 0 }))).toBeNull();
    expect(clickRate(st())).toBe(3);
    expect(pctChange(110, 100)).toBeCloseTo(10);
    expect(pctChange(5, 0)).toBeNull();
    expect(setRateStats([{ rate: 8, adImpressions: 5 }, { rate: 5, adImpressions: 1 }, { rate: 12, adImpressions: 0 }, { rate: null, adImpressions: 9 }])).toEqual({ min: 5, max: 8, avg: 6.5 });
    expect(setRateStats([])).toEqual({ min: null, max: null, avg: null });
    expect(sumStats([st(), st({ adFees: 1 })]).adFees).toBe(10);
  });
});

describe("Wochenauswertung (regelbasiert)", () => {
  const change = (o: Partial<ChangeEffect> & { name: string }): ChangeEffect => ({ articleId: o.name, from: 9, to: 8, reason: "Sweetspot suchen", before: st(), after: st(), ...o });
  it("erste Woche ohne Vorwoche und ohne Änderungen", () => {
    const r = buildWeekReview({ week: st(), prev: null, weekStart: "2026-12-07", changes: [] });
    expect(r[0]).toMatch(/^Erste Woche im Tracking/);
    expect(r.some((l) => /Keine Satzänderung/.test(l))).toBe(true);
    expect(r.at(-1)).toBe("Keine Auffälligkeiten.");
    expect(r.length).toBeGreaterThanOrEqual(3);
  });
  it("Gesamtentwicklung gegen die Vorwoche in Prozent", () => {
    const r = buildWeekReview({ week: st({ adRevenue: 120, adFees: 10.8 }), prev: st({ adRevenue: 100, adFees: 9 }), weekStart: "2026-12-07", changes: [] });
    expect(r[0]).toContain("Umsatz über Anzeigen 120,00 € (+20 %)");
    expect(r[0]).toContain("Ø tatsächlicher Satz 9,0 % (Vorwoche 9,0 %)");
    expect(r[0]).toContain("Anzeigengebühr 10,80 € (+20 %)");
  });
  it("gesenkt und angehoben getrennt, Einbruch über 30 % nach Senkung warnt", () => {
    const r = buildWeekReview({
      week: st(),
      prev: st(),
      weekStart: "2026-12-07",
      changes: [
        change({ name: "Blauäugiger Weißer Drache", before: st({ adImpressions: 400 }), after: st({ adImpressions: 200 }) }),
        change({ name: "Dunkler Magier", from: 7, to: 8, before: st({ adImpressions: 300 }), after: st({ adImpressions: 450 }) }),
      ],
    });
    const text = r.join("\n");
    expect(text).toMatch(/Gesenkt \(1 Artikel, Ø −1,0 Punkte\)/);
    expect(text).toMatch(/Angehoben \(1 Artikel, Ø \+1,0 Punkte\)/);
    expect(text).toMatch(/Impressions-Einbruch über 30 % nach Senkung bei 1 Artikel: Blauäugiger Weißer Drache \(9,0 → 8,0 %, Impressions 400 → 200\)\. Sweetspot unterschritten\?/);
    expect(r.length).toBeLessThanOrEqual(6);
  });
  it("kleiner Rückgang unter 30 % warnt nicht; zu wenig Zahlen warnt nicht", () => {
    const small = buildWeekReview({ week: st(), prev: st(), weekStart: "x", changes: [change({ name: "A", before: st({ adImpressions: 1000 }), after: st({ adImpressions: 800 }) })] });
    expect(small.join(" ")).not.toMatch(/Sweetspot unterschritten/);
    const few = buildWeekReview({ week: st(), prev: st(), weekStart: "x", changes: [change({ name: "B", before: st({ adImpressions: 50 }), after: st({ adImpressions: 5 }) })] });
    expect(few.join(" ")).not.toMatch(/Sweetspot unterschritten/);
  });
  it("Artikel ohne Zahlen in der Vorwoche: kein Absturz", () => {
    const r = buildWeekReview({ week: st(), prev: st(), weekStart: "x", changes: [change({ name: "C", before: null })] });
    expect(r.join(" ")).toMatch(/keine Zahlen in beiden Wochen/);
  });
  it("Gesamteinbruch ohne Änderung wird gemeldet", () => {
    const r = buildWeekReview({ week: st({ adImpressions: 500 }), prev: st({ adImpressions: 1000 }), weekStart: "x", changes: [] });
    expect(r.join(" ")).toMatch(/−50 % ohne Satzänderung/);
  });
});
