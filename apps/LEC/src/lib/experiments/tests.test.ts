import { describe, expect, it } from "vitest";
import { buildMorningReport, testEntries, EMPTY_STATE, type MorningInput } from "../report/morning";
import {
  BELASTBAR_MIN_TAGE,
  addDays,
  belastbarkeit,
  deutschVorschlag,
  naechsterStatus,
  neuePruefpunkte,
  planDeutsch,
  portoLand,
  setzePruefpunkt,
  vergleichAuslandsporto,
  zeitraum,
  type PortoOrder,
} from "./tests";

describe("Belastbarkeit", () => {
  it("unter 4 Wochen nicht belastbar", () => {
    const b = belastbarkeit(BELASTBAR_MIN_TAGE - 1, 50, 50);
    expect(b.belastbar).toBe(false);
    expect(b.text).toContain("Noch nicht belastbar");
  });
  it("zu wenige Verkäufe in einer Gruppe nicht belastbar", () => {
    expect(belastbarkeit(40, 19, 80).belastbar).toBe(false);
    expect(belastbarkeit(40, 80, 5).belastbar).toBe(false);
  });
  it("genau an der Grenze belastbar", () => {
    expect(belastbarkeit(28, 20, 20).belastbar).toBe(true);
  });
});

describe("Lebenslauf eines Tests", () => {
  it("angelegt → umgestellt → läuft → beendet", () => {
    const l = naechsterStatus("angelegt", "umgestellt");
    expect(l).toBe("laufend");
    expect(naechsterStatus(l, "beenden")).toBe("beendet");
  });
  it("verwerfen geht aus angelegt und laufend, danach nichts mehr", () => {
    expect(naechsterStatus("angelegt", "verwerfen")).toBe("verworfen");
    expect(naechsterStatus("laufend", "verwerfen")).toBe("verworfen");
    expect(() => naechsterStatus("beendet", "verwerfen")).toThrow();
    expect(() => naechsterStatus("verworfen", "beenden")).toThrow();
  });
  it("beenden ohne Umstellung und doppeltes Umstellen sind Fehler", () => {
    expect(() => naechsterStatus("angelegt", "beenden")).toThrow(/läuft noch nicht/);
    expect(() => naechsterStatus("laufend", "umgestellt")).toThrow(/läuft schon/);
  });
  it("Zeitraum ab Umstelltag mit der Laufzeit in Wochen", () => {
    const z = zeitraum("2027-02-01", 6);
    expect(z.startedAt.toISOString()).toBe("2027-01-31T23:00:00.000Z"); // 0 Uhr Berliner Zeit (R9)
    expect(z.endsAt.toISOString()).toBe("2027-03-14T23:00:00.000Z");
  });
});

describe("Titel-Vorschlag „Deutsch“", () => {
  it("hängt Deutsch an, wenn es passt", () => {
    expect(deutschVorschlag("Yu-Gi-Oh! RA04-DE050 Name Ultra Rare NM 1st")).toBe("Yu-Gi-Oh! RA04-DE050 Name Ultra Rare NM 1st Deutsch");
  });
  it("genau 80 Zeichen sind erlaubt, 81 nicht", () => {
    const t72 = "x".repeat(72);
    expect(deutschVorschlag(t72)).toHaveLength(80);
    expect(deutschVorschlag("x".repeat(73))).toBeNull();
  });
  it("kein Vorschlag, wenn schon Deutsch im Titel steht", () => {
    expect(deutschVorschlag("Karte Deutsch NM")).toBeNull();
    expect(deutschVorschlag("   ")).toBeNull();
  });
  it("Los: 50 Angebote, 25/25, überschneidungsfrei und reproduzierbar, alle Titel höchstens 80 Zeichen", () => {
    const kand = Array.from({ length: 120 }, (_, i) => ({ articleId: `a${String(i).padStart(3, "0")}`, title: `Karte ${i} ${"y".repeat(i % 80)}` }));
    const p1 = planDeutsch(kand, 7);
    const p2 = planDeutsch([...kand].reverse(), 7);
    expect(p1.a).toEqual(p2.a);
    expect(p1.a.length + p1.b.length).toBeLessThanOrEqual(50);
    expect(p1.a.length).toBe(p1.b.length);
    expect(p1.a.some((x) => p1.b.includes(x))).toBe(false);
    for (const t of Object.values(p1.titles)) expect(t.neu.length).toBeLessThanOrEqual(80);
  });
});

describe("Auslandsporto-Vergleich", () => {
  const mk = (day: string, country: string | null, revenue = 10): PortoOrder => ({ day, country, revenue });

  it("erkennt nur Österreich und Schweiz", () => {
    expect(portoLand("AT")).toBe("AT");
    expect(portoLand("ch")).toBe("CH");
    expect(portoLand("Österreich")).toBe("AT");
    expect(portoLand("Schweiz")).toBe("CH");
    expect(portoLand("DE")).toBeNull();
    expect(portoLand("FR")).toBeNull();
    expect(portoLand(null)).toBeNull();
  });

  it("noch keine ganze Woche: keine Wochen, kein Delta", () => {
    const v = vergleichAuslandsporto([mk("2027-03-02", "AT")], "2027-03-01", 8, "2027-03-05");
    expect(v.weeks).toBe(0);
    expect(v.deltaOrders).toBeNull();
    expect(v.belastbarkeit.belastbar).toBe(false);
  });

  it("vergleicht ganze Wochen nachher gegen gleich viele Wochen vorher, je Land", () => {
    const orders: PortoOrder[] = [
      // vorher: 2 Wochen vor dem Stichtag 2027-03-01 (15.02. bis 28.02.)
      mk("2027-02-16", "AT", 20),
      mk("2027-02-27", "CH", 30),
      mk("2027-02-28", "DE", 99), // Deutschland zählt nicht
      mk("2027-02-10", "AT", 500), // zu früh, zählt nicht
      // nachher: 01.03. bis 14.03.
      mk("2027-03-01", "AT", 10),
      mk("2027-03-03", "CH", 15),
      mk("2027-03-09", "AT", 25),
      mk("2027-03-14", "CH", 5),
      mk("2027-03-15", "AT", 1000), // dritte Woche, nicht gezählt (nur ganze Wochen bis heute)
    ];
    const v = vergleichAuslandsporto(orders, "2027-03-01", 8, "2027-03-16");
    expect(v.weeks).toBe(2);
    expect(v.before.from).toBe("2027-02-15");
    expect(v.before.orders).toBe(2);
    expect(v.before.revenue).toBe(50);
    expect(v.after.orders).toBe(4);
    expect(v.after.revenue).toBe(55);
    expect(v.after.byCountry.AT).toEqual({ orders: 2, revenue: 35 });
    expect(v.after.byCountry.CH).toEqual({ orders: 2, revenue: 20 });
    expect(v.after.perWeek.map((w) => w.orders)).toEqual([2, 2]);
    expect(v.before.perWeek.map((w) => w.orders)).toEqual([1, 1]);
    expect(v.before.perWeek.map((w) => w.week)).toEqual([2, 1]);
    expect(v.deltaOrders).toBeCloseTo(1, 5);
    expect(v.deltaRevenue).toBeCloseTo(0.1, 5);
  });

  it("endet nach der Laufzeit (8 Wochen) und ohne Basis kein Delta", () => {
    const v = vergleichAuslandsporto([mk("2027-03-02", "AT")], "2027-03-01", 8, "2027-12-01");
    expect(v.weeks).toBe(8);
    expect(v.before.orders).toBe(0);
    expect(v.deltaOrders).toBeNull();
    expect(addDays(v.after.from, 56)).toBe(v.after.to);
  });
});

describe("Prüfpunkte", () => {
  it("haken ab mit Datum, Notiz bleibt, abwählen löscht das Datum", () => {
    const l0 = neuePruefpunkte();
    expect(l0).toHaveLength(3);
    const l1 = setzePruefpunkt(l0, "schweiz-steuer", true, "ja, 8,1 %", "2027-01-10T08:00:00.000Z");
    const p = l1.find((x) => x.key === "schweiz-steuer")!;
    expect(p.done).toBe(true);
    expect(p.doneAt).toBe("2027-01-10T08:00:00.000Z");
    // Notiz ändern, Datum bleibt
    const l2 = setzePruefpunkt(l1, "schweiz-steuer", true, "neu", "2027-02-01T08:00:00.000Z");
    expect(l2.find((x) => x.key === "schweiz-steuer")!.doneAt).toBe("2027-01-10T08:00:00.000Z");
    const l3 = setzePruefpunkt(l2, "schweiz-steuer", false, "neu", "2027-02-02T08:00:00.000Z");
    expect(l3.find((x) => x.key === "schweiz-steuer")!.doneAt).toBeNull();
    expect(() => setzePruefpunkt(l0, "gibt-es-nicht", true, "", "x")).toThrow();
  });
});

describe("Morgenbericht: Test ist fertig", () => {
  const test = { id: "t1", name: "Kleinpreis 4,99 → 5,99", kind: "kleinpreis", status: "laufend", endDay: "2027-03-15" };
  it("am Tag nach dem Ende ein Eintrag, davor und danach nicht", () => {
    expect(testEntries([test], "2027-03-15")).toHaveLength(0);
    const e = testEntries([test], "2027-03-16");
    expect(e).toHaveLength(1);
    expect(e[0]!.detail).toBe("Test ist fertig – Ergebnis ansehen");
    expect(e[0]!.href).toBe("/tests#t1");
    expect(testEntries([test], "2027-03-17")).toHaveLength(0);
  });
  it("verworfene Tests und Prüfpunkte melden nichts", () => {
    expect(testEntries([{ ...test, status: "verworfen" }], "2027-03-16")).toHaveLength(0);
    expect(testEntries([{ ...test, kind: "pruefpunkte" }], "2027-03-16")).toHaveLength(0);
  });
  it("steht im Bericht und in der Zusammenfassung", () => {
    const input: MorningInput = { articles: [], priceMoves: [], tax: [], calendar: [], reportAt: null, state: EMPTY_STATE, tests: [test] };
    const r = buildMorningReport(input, "2027-03-16");
    expect(r.entries.some((e) => e.kind === "test")).toBe(true);
    expect(r.summary).toContain("1 Test fertig");
  });
});

describe("Auslandsporto: Artikelumsatz ohne Käuferporto (R10)", () => {
  it("gleiche 20 Bestellungen bei gleichem Warenkorb: Artikelumsatz bleibt, nur der Versand-Saldo sinkt", () => {
    const vorher: PortoOrder[] = Array.from({ length: 20 }, (_, i) => ({ day: addDays("2027-03-01", -1 - (i % 7)), country: "AT", revenue: 13.29, versand: 6.99 - 1.8 - 3.5 }));
    const nachher: PortoOrder[] = Array.from({ length: 20 }, (_, i) => ({ day: addDays("2027-03-01", i % 7), country: "AT", revenue: 13.29, versand: 3.99 - 1.8 - 3.5 }));
    const v = vergleichAuslandsporto([...vorher, ...nachher], "2027-03-01", 8, "2027-03-09");
    // vorher/nachher je 20 × 13,29 = 265,80 €; mit Käuferporto im Umsatz wären es 405,60 € gegen 345,60 € gewesen (−15 %)
    expect(v.before.revenue).toBe(265.8);
    expect(v.after.revenue).toBe(265.8);
    expect(v.deltaRevenue).toBeCloseTo(0, 10);
    expect(v.deltaOrders).toBe(0);
    // der Versand-Saldo zeigt die echte Wirkung des niedrigeren Portos: 20 × 1,69 € gegen 20 × −1,31 € → −60 €
    expect(v.before.versand).toBe(33.8);
    expect(v.after.versand).toBe(-26.2);
    expect(v.deltaGesamt).toBeCloseTo((265.8 - 26.2) / (265.8 + 33.8) - 1, 10);
  });
});
