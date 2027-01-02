import { describe, expect, it } from "vitest";
import { computeQuarter, ebayVstFaktor, dueDay, ebayVorsteuer, hochgerechneteZahllast, shopAboVstMonat, openFilings, parseQuarter, projectQuarter, quarterOfDay, quarterRange, regionOf } from "./quarter";

describe("Quartale", () => {
  it("Bereich, Zuordnung und Eingabe", () => {
    expect(quarterRange({ year: 2027, q: 1 })).toEqual({ from: "2027-01-01", to: "2027-03-31" });
    expect(quarterRange({ year: 2028, q: 1 }).to).toBe("2028-03-31");
    expect(quarterRange({ year: 2027, q: 4 })).toEqual({ from: "2027-10-01", to: "2027-12-31" });
    expect(quarterOfDay("2027-05-14")).toEqual({ year: 2027, q: 2 });
    expect(parseQuarter("2027-Q3")).toEqual({ year: 2027, q: 3 });
    expect(parseQuarter("murks")).toBeNull();
  });

  it("Fälligkeit: 10. nach Quartalsende, Wochenende und Feiertag verschieben", () => {
    expect(dueDay({ year: 2027, q: 1 })).toBe("2027-04-12"); // 10.04.2027 ist ein Samstag
    expect(dueDay({ year: 2027, q: 2 })).toBe("2027-07-12"); // 10.07.2027 ist ein Samstag
    expect(dueDay({ year: 2027, q: 3 })).toBe("2027-10-11"); // 10.10.2027 ist ein Sonntag
    expect(dueDay({ year: 2027, q: 4 })).toBe("2028-01-10"); // Montag
  });

  it("offene Voranmeldungen erst nach Quartalsende, abgegebene fallen raus", () => {
    expect(openFilings("2027-03-31", {})).toEqual([]);
    expect(openFilings("2027-04-01", {})).toMatchObject([{ id: { year: 2027, q: 1 }, due: "2027-04-12", overdue: false }]);
    expect(openFilings("2027-04-13", {})[0].overdue).toBe(true);
    expect(openFilings("2027-07-02", { "2027-Q1": "2027-04-08" })).toMatchObject([{ id: { year: 2027, q: 2 }, due: "2027-07-12", overdue: false }]);
    expect(openFilings("2026-12-05", {})).toEqual([]);
  });

  it("R5: monatliche Voranmeldung, Schlüssel je Monat, Frist 10. des Folgemonats", () => {
    const o = openFilings("2027-02-02", {}, { modus: "monat", dfv: false });
    expect(o).toMatchObject([{ key: "2027-M01", due: "2027-02-10", overdue: false }]);
    expect(openFilings("2027-02-02", { "2027-M01": "2027-02-01" }, { modus: "monat", dfv: false })).toEqual([]);
    expect(openFilings("2027-02-12", {}, { modus: "monat", dfv: true })).toMatchObject([{ key: "2027-M01", due: "2027-03-10", overdue: false }]);
  });

  it("Länder", () => {
    expect(regionOf(null)).toBe("de");
    expect(regionOf("DE")).toBe("de");
    expect(regionOf("AT")).toBe("eu");
    expect(regionOf("CH")).toBe("drittland");
  });
});

describe("computeQuarter", () => {
  const id = { year: 2027, q: 1 };
  it("Umsatzsteuer aus Brutto inkl. Versand, Vorsteuer aus Belegen, eBay geschätzt nur ohne Monatsrechnung", () => {
    const t = computeQuarter(
      id,
      [
        { day: "2027-01-05", revenue: 100, shipping: 19, ebayFees: 11.9, country: "DE" },
        { day: "2027-02-05", revenue: 238, shipping: 0, ebayFees: 23.8, country: "CH" },
        { day: "2026-12-31", revenue: 999, shipping: 0, ebayFees: 0, country: "DE" },
      ],
      [
        { day: "2027-01-20", kind: "display", amount: 119, rate: 19 },
        { day: "2027-02-28", kind: "ebay", amount: 59.5, rate: 19 },
        { day: "2027-03-01", kind: "entnahme", amount: 10, rate: 19 },
      ],
    );
    expect(t.gross).toBe(357);
    expect(t.orders).toBe(2);
    // 357 / 1,19 = 300 netto + 10 Entnahme
    expect(t.kz81).toBe(310);
    expect(t.ust).toBeCloseTo(57 + 1.9, 2);
    // Display 19 + eBay-Rechnung Februar 9,50 + Schätzung Januar 1,90 (Februar hat eine Rechnung)
    expect(t.kz66).toBeCloseTo(30.4, 2);
    expect(t.zahllast).toBeCloseTo(58.9 - 30.4, 2);
    expect(t.drittland).toEqual({ orders: 1, gross: 238 });
    expect(t.months.map((m) => m.ebayEstimated)).toEqual([true, false, false]);
    expect(t.regel).toBe(true);
  });

  it("Probelauf vor 2027 und Hochrechnung im laufenden Quartal", () => {
    const t = computeQuarter({ year: 2026, q: 4 }, [{ day: "2026-10-10", revenue: 119, shipping: 0, ebayFees: 0, country: null }], []);
    expect(t.regel).toBe(false);
    expect(t.zahllast).toBe(19);
    const p = projectQuarter(t, "2026-11-15");
    expect(p!.factor).toBeCloseTo(92 / 46, 5);
    expect(projectQuarter(t, "2027-01-02")).toBeNull();
  });
});

describe("R1: Vorsteuer auf eBay-Gebühren", () => {
  it("ab 2027 sind die Gebühren netto, Vorsteuer = netto × 19 % (nicht × 19/119)", () => {
    expect(ebayVorsteuer(100, true)).toBeCloseTo(19, 4);
    expect(ebayVorsteuer(119, false)).toBeCloseTo(19, 4);
    // 13,29-€-Bestellung: Gebühr netto 3,04 € → 0,58 € statt 0,49 €
    expect(ebayVorsteuer(3.04, true)).toBeCloseTo(0.5776, 4);
    expect(ebayVorsteuer(3.04, false)).toBeCloseTo(0.4854, 3);
  });
  it("Shop-Abo 1.140 € brutto im Jahr: rund 15,17 € Vorsteuer je Monat", () => {
    expect(shopAboVstMonat(1140)).toBeCloseTo(15.17, 2);
  });
  it("ohne eBay-Rechnung des Monats zählt die Abo-Schätzung, mit Rechnung nicht doppelt", () => {
    const id = { year: 2027, q: 1 };
    const ohne = computeQuarter(id, [], [], { shopAboJahr: 1140 });
    expect(ohne.aboVstQuartal).toBeCloseTo(45.5, 1);
    const mit = computeQuarter(id, [], [{ day: "2027-01-31", kind: "ebay", amount: 119, rate: 19 }], { shopAboJahr: 1140 });
    expect(mit.aboVstQuartal).toBeCloseTo(30.34, 1);
  });
});

describe("R2: einmalige Beleg-Vorsteuer wird nicht hochgerechnet", () => {
  it("Umsatz wächst mit dem Faktor, die Display-Vorsteuer bleibt einmal", () => {
    const id = { year: 2027, q: 1 };
    const t = computeQuarter(id, [{ day: "2027-01-05", revenue: 1190, shipping: 0, ebayFees: 0, country: "DE" }], [{ day: "2027-01-06", kind: "display", amount: 1190, rate: 19 }]);
    // Zahllast jetzt 190 − 190 = 0; auf das Quartal (Faktor 3) wächst die Umsatzsteuer auf 570, die Vorsteuer bleibt 190
    expect(hochgerechneteZahllast(t, 1)).toBeCloseTo(0, 2);
    expect(hochgerechneteZahllast(t, 3)).toBeCloseTo(380, 2);
  });
});

describe("Umsatzsteuer nach Töpfen", () => {
  const o = (day: string, revenue: number, diff?: { vk: number; ek: number; ohneEk?: number }) => ({ day, revenue, shipping: 0, ebayFees: 0, ebayVst: 0, country: "DE", diff: diff ? { ohneEk: 0, ...diff } : undefined });
  it("reine § 25a-Bestellungen: nur die Marge wird besteuert, nicht der ganze Preis", () => {
    const t = computeQuarter({ year: 2027, q: 1 }, [o("2027-01-05", 100, { vk: 100, ek: 40 }), o("2027-01-06", 50)], []);
    // 50 € Regel + 60 € Marge, je 19/119
    expect(t.ustUmsatz).toBeCloseTo((50 + 60) * 19 / 119, 2);
    expect(t.kz81).toBe(Math.floor((50 + 60) / 1.19));
    expect(t.toepfe).toMatchObject({ regelBrutto: 50, diffVk: 100, diffEk: 40, gesamtdifferenz: 60 });
    expect(t.months[0].ust).toBeCloseTo(t.ustUmsatz, 2);
  });
  it("negative Gesamtdifferenz wird 0, ohne EK zählt der volle Preis", () => {
    const t = computeQuarter({ year: 2027, q: 1 }, [o("2027-01-05", 10, { vk: 10, ek: 30 }), o("2027-01-06", 10, { vk: 10, ek: 0, ohneEk: 1 })], []);
    expect(t.ustUmsatz).toBeCloseTo(0, 2);
    expect(t.toepfe.ohneEk).toBe(1);
    const u = computeQuarter({ year: 2027, q: 1 }, [o("2027-01-06", 10, { vk: 10, ek: 0, ohneEk: 1 })], []);
    expect(u.ustUmsatz).toBeCloseTo(10 * 19 / 119, 2);
  });
  it("ohne Topf-Angabe bleibt es bei 19/119 auf alles", () => {
    expect(computeQuarter({ year: 2027, q: 1 }, [o("2027-01-05", 119)], []).ustUmsatz).toBeCloseTo(19, 2);
  });
});

describe("Aufschlag auf die geschätzte eBay-Vorsteuer", () => {
  it("vorsichtig: kleinster Monatswert, mindestens 1, höchstens 1,5, ohne Rechnung 1", () => {
    expect(ebayVstFaktor([])).toBe(1);
    expect(ebayVstFaktor([{ beleg: 130, schaetzung: 100 }, { beleg: 120, schaetzung: 100 }])).toBeCloseTo(1.2, 5);
    expect(ebayVstFaktor([{ beleg: 90, schaetzung: 100 }])).toBe(1);
    expect(ebayVstFaktor([{ beleg: 300, schaetzung: 100 }])).toBe(1.5);
  });
  it("Schätzung in Monaten ohne Rechnung wird aufgeschlagen, mit Rechnung zählt nur sie", () => {
    const o = (day: string) => ({ day, revenue: 100, shipping: 0, ebayFees: 0, ebayVst: 10, country: "DE" });
    const t = computeQuarter({ year: 2027, q: 1 }, [o("2027-01-05"), o("2027-02-05")], [{ day: "2027-02-28", kind: "ebay", amount: 11.9, rate: 19 }], { ebayVstFaktor: 1.2 });
    expect(t.ebayVst).toBeCloseTo(12, 5);
    expect(t.months[1].vorsteuer).toBeCloseTo(1.9, 2);
  });
});

describe("Belege ohne Rechnung", () => {
  it("Display ohne Rechnung: Vorsteuer steht nur als offen daneben, zählt nicht in Kz 66 und Zahllast", () => {
    const v = (rechnungFehlt: boolean) => [{ day: "2027-01-04", kind: "display", amount: 119, rate: 19, rechnungFehlt }];
    const ohne = computeQuarter({ year: 2027, q: 1 }, [], v(true));
    expect(ohne.kz66).toBe(0);
    expect(ohne.vorsteuerOffen).toBe(19);
    expect(ohne.belegeOhneRechnung).toBe(1);
    expect(ohne.months[0].vorsteuer).toBe(0);
    const mit = computeQuarter({ year: 2027, q: 1 }, [], v(false));
    expect(mit.kz66).toBe(19);
    expect(mit.vorsteuerOffen).toBe(0);
  });
});
