import { describe, expect, it } from "vitest";
import { buildMarketComparisonRow, type LatestQuote } from "./marketComparison";
import type { ArticleAggregate } from "./viewModel";
import { DEFAULT_COST_SETTINGS } from "../pricing/costSettings";
import { registeredRateBelowThreshold } from "../pricing/costEngine";

function article(overrides: Partial<ArticleAggregate> = {}): ArticleAggregate {
  return {
    articleId: "a1",
    nameRaw: "Yu-Gi-Oh! TEST-DE001 Testkarte",
    setCode: "TEST-DE001",
    packQty: 1,
    stock: 0,
    active: true,
    currentVk: null,
    currentEk: null,
    latestMarketTrend: null,
    windows: {},
    ...overrides,
  };
}

function quote(overrides: Partial<LatestQuote> = {}): LatestQuote {
  return {
    priceFrom: null,
    priceTrend: null,
    priceAvg30: null,
    priceAvg7: null,
    priceAvg1: null,
    available: null,
    fetchedAt: new Date(),
    ...overrides,
  };
}

describe("buildMarketComparisonRow", () => {
  it("nutzt den aktuellen Listen-VK, wenn vorhanden (sonst realisierten Ø-VK)", () => {
    const a = article({
      currentVk: 9.99,
      windows: {
        "365": { qty: 5, revenue: 25, ek: 10, ebayFeeTotal: 0, shippingCost: 0, dbI: 15, dbII: 10, fixedCostShare: 0, avgPrice: 5, rank: null },
      },
    });
    const row = buildMarketComparisonRow(a, quote(), DEFAULT_COST_SETTINGS, null);
    expect(row.ownVk).toBeCloseTo(9.99);
  });

  it("faellt auf den realisierten Ø-VK zurueck, wenn kein Listen-VK gepflegt ist", () => {
    const a = article({
      windows: {
        "365": { qty: 5, revenue: 25, ek: 10, ebayFeeTotal: 0, shippingCost: 0, dbI: 15, dbII: 10, fixedCostShare: 0, avgPrice: 5, rank: null },
      },
    });
    const row = buildMarketComparisonRow(a, quote(), DEFAULT_COST_SETTINGS, null);
    expect(row.ownVk).toBeCloseTo(5);
  });

  // Handgerechnet (unabhaengig vom Code), Einzelkarte, Markt-EK 2,00 €, kein Shop-Volumen:
  // HK = 2,00 + 0,575 (Einkaufs-Versand 1,15 x 50 %) + 0,67 + 0,053 = 3,298
  // Festgebuehr je Stueck 0,45 / 1,5 Artikel je Bestellung = 0,30, EIN Anzeigensatz 9,2 %: Gebuehrensatz (0,11 + 0,092) x 1,19 = 0,24038
  // 25 %: (0,30 + 3,298) / (1 - 0,24038 - 0,25) = 7,0602
  // 33 %: (0,30 + 3,298) / (1 - 0,24038 - 0,33) = 8,3748
  it("Zielspanne = 25 % bis 33 % Deckungsbeitrags-Marge auf Marktwert-EK plus Einkaufs-Versand", () => {
    const row = buildMarketComparisonRow(article({ currentVk: 8 }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(row.marketValue).toBeCloseTo(2);
    expect(row.targetMin).toBeCloseTo(7.0602, 2);
    expect(row.targetOpt).toBeCloseTo(8.3748, 2);
    expect(row.status).toBe("im_korridor");
    expect(row.deltaPercent).toBe(0);
  });

  it("zu guenstig unter, zu teuer ueber der Spanne (je 3 % Toleranz)", () => {
    const guenstig = buildMarketComparisonRow(article({ currentVk: 4.99 }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(guenstig.status).toBe("zu_guenstig");
    expect(guenstig.deltaPercent).toBeCloseTo((4.99 - 7.0602) / 7.0602, 3);
    const teuer = buildMarketComparisonRow(article({ currentVk: 11.99 }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(teuer.status).toBe("zu_teuer");
    expect(teuer.deltaPercent).toBeCloseTo((11.99 - 8.3748) / 8.3748, 3);
    // knapp unter 7,06 (Rundung) ist noch keine Abweichung
    expect(buildMarketComparisonRow(article({ currentVk: 6.99 }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null).status).toBe("im_korridor");
  });

  // Nachfrage-Beweis: 12,99 € bei Marktwert 2,00 € (Zielspanne 7,125 bis 8,684) waere "zu teuer" - hat sich der
  // Artikel in 90 Tagen aber 3-mal im Schnitt fuer 12,99 € verkauft, nimmt der Markt den Preis.
  it("Preis mit Verkaeufen zu genau diesem VK ist nicht 'zu teuer' (Nachfrage-Beweis)", () => {
    const w = (qty: number, avgPrice: number) => ({ qty, revenue: qty * avgPrice, ek: qty * 4, ebayFeeTotal: 0, shippingCost: 0, dbI: 0, dbII: 0, fixedCostShare: 0, avgPrice, rank: null });
    const ohne = buildMarketComparisonRow(article({ currentVk: 12.99 }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(ohne.status).toBe("zu_teuer");
    const mit = buildMarketComparisonRow(article({ currentVk: 12.99, currentEk: 4, windows: { "90": w(3, 12.99), "365": w(3, 12.99) } }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(mit.status).toBe("im_korridor");
    expect(mit.provenByDemand).toBe(true);
    expect(mit.soldAtVk).toEqual({ qty: 3, avg: 12.99, days: 90 });
    expect(mit.deltaPercent).toBe(0);
    // zwei Gegenproben: zu wenige Verkaeufe / im Schnitt deutlich unter dem heutigen VK
    expect(buildMarketComparisonRow(article({ currentVk: 12.99, windows: { "90": w(1, 12.99) } }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null).status).toBe("zu_teuer");
    expect(buildMarketComparisonRow(article({ currentVk: 12.99, windows: { "90": w(5, 8) } }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null).status).toBe("zu_teuer");
    // zu guenstig bleibt zu guenstig, auch bei guten Verkaeufen (dort liegt Geld auf dem Tisch)
    expect(buildMarketComparisonRow(article({ currentVk: 4.99, windows: { "90": w(9, 4.99) } }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null).status).toBe("zu_guenstig");
  });

  // Frischer Nachfrage-Beweis (Chris, 24.11.): Preis erst erhoeht, Ø-VK der Fenster liegt noch darunter, der Artikel hat sich aber
  // gestern/heute zum neuen Preis verkauft. Das ist nicht "zu teuer".
  it("ein Verkauf in den letzten 14 Tagen zum heutigen VK entkraeftet 'zu teuer', auch wenn der Ø-VK darunter liegt", () => {
    const w = (qty: number, avgPrice: number) => ({ qty, revenue: qty * avgPrice, ek: qty * 4, ebayFeeTotal: 0, shippingCost: 0, dbI: 0, dbII: 0, fixedCostShare: 0, avgPrice, rank: null });
    const day = 86_400_000;
    const sale = (daysAgo: number, unitPrice: number) => ({ soldAt: new Date(Date.now() - daysAgo * day), qty: 1, unitPrice });
    const windows = { "90": w(13, 5.69), "365": w(13, 5.69) };
    const ohne = buildMarketComparisonRow(article({ currentVk: 12.99, windows }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(ohne.status).toBe("zu_teuer");
    const frisch = buildMarketComparisonRow(article({ currentVk: 12.99, windows, recentSales: [sale(0, 12.99)] }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(frisch.status).toBe("im_korridor");
    expect(frisch.provenByDemand).toBe(true);
    expect(frisch.soldAtVk).toEqual({ qty: 1, avg: 12.99, days: 14 });
    expect(frisch.deltaPercent).toBe(0);
    // Gegenproben: Verkauf liegt 20 Tage zurueck, oder er ging deutlich unter dem heutigen VK weg
    expect(buildMarketComparisonRow(article({ currentVk: 12.99, windows, recentSales: [sale(20, 12.99)] }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null).status).toBe("zu_teuer");
    expect(buildMarketComparisonRow(article({ currentVk: 12.99, windows, recentSales: [sale(1, 8.99)] }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null).status).toBe("zu_teuer");
    // "zu guenstig" bleibt zu guenstig
    expect(buildMarketComparisonRow(article({ currentVk: 4.99, recentSales: [sale(0, 4.99)] }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null).status).toBe("zu_guenstig");
  });

  it("zwei Kostenbasen: Marge zum Marktwert (Wiederbeschaffung) und zum letzten EK", () => {
    // Zuletzt guenstig gekauft (EK 1,00 €), heute Marktwert 4,00 €: gegen den letzten EK ist die Marge hoeher.
    const row = buildMarketComparisonRow(article({ currentVk: 12.99, currentEk: 1 }), quote({ priceAvg7: 4 }), DEFAULT_COST_SETTINGS, null);
    expect(row.lastEk).toBe(1);
    expect(row.marginAtLastEk!).toBeGreaterThan(row.marginAtMarket!);
    expect(row.marginAtMarket!).toBeGreaterThan(0);
  });

  it("teure Karte: Marktdeckel 1,5-fach, 69,99 € bei Marktwert 47,83 € ist im Rahmen, 229,99 € bei 121,47 € ist zu teuer", () => {
    const dominus = buildMarketComparisonRow(article({ currentVk: 69.99 }), quote({ priceAvg7: 47.83 }), DEFAULT_COST_SETTINGS, null);
    expect(dominus.status).toBe("im_korridor");
    expect(dominus.marginReachable).toBe(false);
    expect(dominus.capped).toBe(true);
    const phara = buildMarketComparisonRow(article({ currentVk: 229.99 }), quote({ priceAvg7: 121.47 }), DEFAULT_COST_SETTINGS, null);
    expect(phara.status).toBe("zu_teuer");
    expect(phara.targetOpt).toBeCloseTo(182.205, 2);
    const tiefstapler = buildMarketComparisonRow(article({ currentVk: 4.49 }), quote({ priceAvg7: 27.67 }), DEFAULT_COST_SETTINGS, null);
    expect(tiefstapler.status).toBe("zu_guenstig");
  });

  it("die Untergrenze 4,99 € zaehlt als im Rahmen (Billigkarten sind Warenkorb-Fueller)", () => {
    const row = buildMarketComparisonRow(article({ currentVk: 4.99 }), quote({ priceAvg7: 0.3 }), DEFAULT_COST_SETTINGS, null);
    expect(row.targetMin).toBeCloseTo(4.99);
    expect(row.targetOpt).toBeCloseTo(4.99);
    expect(row.status).toBe("im_korridor");
  });

  it("Pack-Artikel: Preis je Karte x Pack-Menge, Pack-Versand und -Verpackung", () => {
    // Markt 3 x 0,50 = 1,50; HK = 1,50 + 0,575 + 0,50 + 0,062 = 2,637 -> 25 %: (0,30 + 2,637) / 0,50962 = 5,763
    const row = buildMarketComparisonRow(article({ packQty: 3, currentVk: 5.99 }), quote({ priceAvg7: 0.5 }), DEFAULT_COST_SETTINGS, null);
    expect(row.marketValue).toBeCloseTo(1.5);
    expect(row.targetMin).toBeCloseTo(5.763, 2);
  });

  it("Marktwert = Mittelwert aus Trend, Ø 1, Ø 7 und Ø 30 Tage (vorhandene Werte)", () => {
    const v = (q: Partial<LatestQuote>) => buildMarketComparisonRow(article({ currentVk: 8 }), quote(q), DEFAULT_COST_SETTINGS, null).marketValue;
    // Magier des Glaubens (Cardmarket, 11.11.): Trend 5,94, Ø 1 5,99, Ø 7 5,90, Ø 30 5,35 -> 5,795
    expect(v({ priceTrend: 5.94, priceAvg1: 5.99, priceAvg7: 5.9, priceAvg30: 5.35 })).toBeCloseTo(5.795, 3);
    expect(v({ priceAvg7: 2, priceAvg30: 4 })).toBe(3);
    expect(v({ priceTrend: 4 })).toBe(4);
    // mit letztem EK (7,00) als weiterer Wert: (5,94 + 5,99 + 5,90 + 5,35 + 7) / 5 = 6,036
    const withEk = buildMarketComparisonRow(article({ currentVk: 8, currentEk: 7 }), quote({ priceTrend: 5.94, priceAvg1: 5.99, priceAvg7: 5.9, priceAvg30: 5.35 }), DEFAULT_COST_SETTINGS, null).marketValue;
    expect(withEk).toBeCloseTo(6.036, 3);
  });

  it("Marge des heutigen VK bei Nachkauf zum Marktwert (Deckungsbeitrag, vor Fixkosten)", () => {
    // VK 8,00, Gebuehren 0,30 + 8 x (0,11 + 0,092) x 1,19 = 2,223, HK 3,298 -> (8 - 2,223 - 3,298) / 8 = 0,3099
    const row = buildMarketComparisonRow(article({ currentVk: 8 }), quote({ priceAvg7: 2 }), DEFAULT_COST_SETTINGS, null);
    expect(row.marginAtMarket).toBeCloseTo(0.3099, 3);
  });

  it("rechnet Pack-Artikel mit Trend x Pack-Menge", () => {
    const row = buildMarketComparisonRow(article({ packQty: 3, currentVk: 5.99 }), quote({ priceTrend: 0.5 }), DEFAULT_COST_SETTINGS, null);
    expect(row.marketValue).toBeCloseTo(1.5);
  });

  it("mehrdeutig: Spanne statt Wert, Ampel nur bei klarer Lage", () => {
    const q = quote({ matchQuality: "mehrdeutig", priceMin: 0.3, priceMax: 30, variants: 3 });
    const row = buildMarketComparisonRow(article({ currentVk: 6.99 }), q, DEFAULT_COST_SETTINGS, null);
    expect(row.marketValue).toBeNull();
    expect(row.marketRange).toEqual({ min: 0.3, max: 30, variants: 3 });
    // 6,99 € liegt zwischen den Zielspannen der Varianten (ab 4,99 .. ueber 38 €): kein Urteil.
    expect(row.status).toBe("im_korridor");
    // Selbst gegen die billigste Variante (Markt 4 € -> Ziel-Min ~11,03 €) zu billig: eindeutig zu guenstig.
    const billig = buildMarketComparisonRow(
      article({ currentVk: 4.99 }),
      quote({ matchQuality: "mehrdeutig", priceMin: 4, priceMax: 30, variants: 2 }),
      DEFAULT_COST_SETTINGS,
      null
    );
    expect(billig.status).toBe("zu_guenstig");
  });

  it("markiert einen EK deutlich ueber Marktwert", () => {
    const a = article({ currentVk: 9.99, currentEk: 3 });
    expect(buildMarketComparisonRow(a, quote({ priceAvg7: 1 }), DEFAULT_COST_SETTINGS, null).ekAboveMarket).toBe(true);
    expect(buildMarketComparisonRow(a, quote({ priceAvg7: 2.5 }), DEFAULT_COST_SETTINGS, null).ekAboveMarket).toBe(false);
  });

  it("bleibt neutral ('im_korridor') ohne Markt-Trend (kein erfundener Vergleich)", () => {
    const a = article({ currentVk: 5 });
    const row = buildMarketComparisonRow(a, quote(), DEFAULT_COST_SETTINGS, null);
    expect(row.status).toBe("im_korridor");
    expect(row.deltaPercent).toBeNull();
  });

  it("leitet den Markt-EK aus 'ab' x Packgroesse + Einkaufs-Versand ab (KONZEPT §7.2)", () => {
    const a = article({ packQty: 3 });
    const row = buildMarketComparisonRow(a, quote({ priceFrom: 0.59 }), DEFAULT_COST_SETTINGS, null);
    // Pack-Einkaufs-Versand faellt EINMALIG an (3er-Pack = 1 Versandeinheit,
    // Chris' Vorgabe) -> 1.15 (Staffel <5 Stk) x 50 % Anteil, NICHT x Packgroesse.
    expect(row.marketEk).toBeCloseTo(0.59 * 3 + 1.15 * 0.5);
  });

  it("Shop-Volumen geht ueber das Einschreiben in die Spanne ein, Fixkosten nicht (Deckungsbeitrag)", () => {
    const a = article({
      currentVk: 9.99,
      windows: {
        "365": { qty: 5, revenue: 50, ek: 10, ebayFeeTotal: 0, shippingCost: 0, dbI: 40, dbII: 30, fixedCostShare: 0, avgPrice: 10, rank: null },
      },
    });
    const shop = { units365d: 3400, unitsAtOrAboveThreshold: 60 };
    const ohne = buildMarketComparisonRow(a, quote(), DEFAULT_COST_SETTINGS, null);
    const mit = buildMarketComparisonRow(a, quote(), DEFAULT_COST_SETTINGS, shop);
    const einschreiben = registeredRateBelowThreshold(shop, DEFAULT_COST_SETTINGS); // VK-MIN liegt unter der Schwelle
    // VK-MIN = (0,30 + HK ohne Fixkosten) / (1 - (0,11 + 0,092) x 1,19 - 0,25) = ... / 0,50962
    expect(mit.corridor.min - ohne.corridor.min).toBeCloseTo(einschreiben / 0.50962, 5);
    // Fixkosten (4.229 € -> hier verdoppelt) aendern die Spanne nicht.
    const teurerShop = { ...DEFAULT_COST_SETTINGS, fixedYearlyOther: DEFAULT_COST_SETTINGS.fixedYearlyOther * 2 };
    expect(buildMarketComparisonRow(a, quote(), teurerShop, shop).corridor.min).toBeCloseTo(mit.corridor.min, 8);
  });

  it("markiert einen Datensatz aelter als 30 Tage als veraltet", () => {
    const a = article();
    const oldDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
    const row = buildMarketComparisonRow(a, quote({ fetchedAt: oldDate }), DEFAULT_COST_SETTINGS, null);
    expect(row.stale).toBe(true);
  });

  it("markiert einen frischen Datensatz nicht als veraltet", () => {
    const a = article();
    const row = buildMarketComparisonRow(a, quote({ fetchedAt: new Date() }), DEFAULT_COST_SETTINGS, null);
    expect(row.stale).toBe(false);
  });
});

describe("marketValueOf mit guenstigstem Angebot (ab)", () => {
  const q = (extra: Record<string, unknown>) => ({ priceFrom: null, priceTrend: 8, priceAvg1: 8, priceAvg7: 8, priceAvg30: 8, available: 5, fetchedAt: new Date(), matchQuality: "eindeutig", ...extra }) as never;
  it("ab zieht den Marktwert doppelt gewichtet mit herunter, wenn plausibel", async () => {
    const { marketValueOf } = await import("./marketComparison");
    expect(marketValueOf(q({ priceFrom: 6 }), 1)).toBeCloseTo((32 + 12) / 6);
  });
  it("auch ein sehr billiges Angebot zaehlt (doppelt), sonst ist der Marktwert zu hoch", async () => {
    const { marketValueOf } = await import("./marketComparison");
    expect(marketValueOf(q({ priceFrom: 0.5 }), 1)).toBeCloseTo((32 + 1) / 6);
  });
});

describe("Zustandsabschlag im Marktwert", () => {
  const q = { priceFrom: null, priceTrend: 10, priceAvg1: 10, priceAvg7: 10, priceAvg30: 10, available: 5, fetchedAt: new Date(), matchQuality: "eindeutig" } as never;
  it("rechnet NM-Preise mit dem Zustandsfaktor herunter, den letzten EK nicht", async () => {
    const { marketValueOf } = await import("./marketComparison");
    expect(marketValueOf(q, 1, null, 0.5)).toBeCloseTo(5);
    expect(marketValueOf(q, 1, 4, 0.5)).toBeCloseTo((4 * 5 + 4) / 5);
    expect(marketValueOf(q, 1)).toBeCloseTo(10);
  });
});

describe("marketValueOf mit Ø EK (doppelt)", () => {
  const q = { priceFrom: null, priceTrend: 10, priceAvg30: 10, priceAvg7: 10, priceAvg1: 10, available: 5, fetchedAt: new Date("2026-10-12"), matchQuality: "eindeutig" } as never;
  it("Ø EK zaehlt doppelt und ersetzt den einfachen letzten EK", async () => {
    const { marketValueOf } = await import("./marketComparison");
    expect(marketValueOf(q, 1, 8, 1, 4)).toBeCloseTo((40 + 4 * 2) / 6);
  });
  it("ohne Ø EK zaehlt der letzte EK einfach wie bisher", async () => {
    const { marketValueOf } = await import("./marketComparison");
    expect(marketValueOf(q, 1, 8, 1, null)).toBeCloseTo((40 + 8) / 5);
    expect(marketValueOf(q, 1, 8, 1, 0)).toBeCloseTo((40 + 8) / 5);
  });
  it("Zustandsfaktor und Pack wirken nur auf die Cardmarket-Preise, nicht auf den Ø EK", async () => {
    const { marketValueOf } = await import("./marketComparison");
    expect(marketValueOf(q, 3, null, 0.5, 6)).toBeCloseTo((10 * 3 * 0.5 * 4 + 6 * 2) / 6);
  });
});
