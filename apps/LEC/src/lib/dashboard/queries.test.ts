import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadActiveCostSettings, loadArticleAggregates, saveCostSettings } from "./queries";
import { buildSortimentRow } from "./viewModel";
import { DEFAULT_COST_SETTINGS, LIVE_COST_SETTINGS, withUmsatzsteuer } from "../pricing/costSettings";
import { PREISKALKULATION_UST } from "../tax/regime";

let db: TestDb;

beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

describe("loadActiveCostSettings", () => {
  it("faellt auf die Konzept-Defaults zurueck, wenn noch keine Version gespeichert ist", async () => {
    const settings = await loadActiveCostSettings(db.prisma);
    expect(settings).toEqual(LIVE_COST_SETTINGS);
  });
});

describe("CostSettings-Schema", () => {
  it("Spalten-Defaults der DB (Migration) stimmen mit LIVE_COST_SETTINGS ueberein", async () => {
    // Regression: Defaults in Schema/Migration und TypeScript duerfen nicht auseinanderlaufen
    // (Fixkosten 1140/840/360/50/1839, Einkaufs-Versand 50 %, Einschreiben 2,35/30/100, Kosten nach Volumen an).
    await db.prisma.costSettings.create({ data: {} });
    const loaded = await loadActiveCostSettings(db.prisma);
    expect(loaded).toEqual(LIVE_COST_SETTINGS);
  });

  it("speichert und laedt die neuen Felder (Anteil, Einschreiben, Lizenz, Sonstige)", async () => {
    const custom = {
      ...DEFAULT_COST_SETTINGS,
      buyShippingShareFactor: 0.4,
      registeredStampsPerYear: 120,
      fixedYearlyPackagingLicense: 60,
      fixedYearlyOther: 2000,
    };
    await saveCostSettings(db.prisma, { ...custom, registeredCostPerShipment: 9, registeredThreshold: 99 });
    const loaded = await loadActiveCostSettings(db.prisma);
    expect(loaded).toMatchObject(custom);
    // Porto: EINE Quelle (orderShipping in den Einstellungen), die Porto-Felder der Kostensaetze werden nicht mehr gelesen
    expect(loaded.registeredThreshold).toBe(30);
    expect(loaded.registeredCostPerShipment).toBe(2.35);
  });
});

describe("saveCostSettings", () => {
  it("schreibt die Umsatzsteuer-Regel nie in die Datenbank", async () => {
    const saved = await saveCostSettings(db.prisma, withUmsatzsteuer(DEFAULT_COST_SETTINGS, { satz: 0.19, ekMitRechnung: 0.5 }));
    expect("umsatzsteuer" in saved).toBe(false);
    expect((await loadActiveCostSettings(db.prisma)).umsatzsteuer).toBeUndefined();
  });

  it("legt eine neue Version an, statt zu ueberschreiben (alte Version wird inaktiv)", async () => {
    const first = await saveCostSettings(db.prisma, { ...DEFAULT_COST_SETTINGS, ebayCommissionRate: 0.12 });
    expect(first.version).toBe(1);
    expect(first.active).toBe(true);

    const second = await saveCostSettings(db.prisma, { ...DEFAULT_COST_SETTINGS, ebayCommissionRate: 0.15 });
    expect(second.version).toBe(2);
    expect(second.active).toBe(true);

    const allVersions = await db.prisma.costSettings.findMany({ orderBy: { version: "asc" } });
    expect(allVersions).toHaveLength(2);
    expect(allVersions[0].active).toBe(false);
    expect(allVersions[1].active).toBe(true);

    const active = await loadActiveCostSettings(db.prisma);
    expect(active.ebayCommissionRate).toBeCloseTo(0.15);
  });
});

describe("Sortiment-Zeile: eBay-Live-VK und Cardmarket-Marktwert kommen an", () => {
  async function seed(extra: { currentVk?: number | null; ebayPrice?: number | null; packQty?: number; setCode?: string } = {}) {
    // Handgerechnete Erwartungen gelten fuer die festen Stueckwerte (alter Modus), nicht fuer die Kalkulation nach Volumen.
    await saveCostSettings(db.prisma, DEFAULT_COST_SETTINGS);
    const article = await db.prisma.article.create({
      data: {
        nameNormalized: "yu-gi-oh! tst-de001 testkarte ultra rare nm 1st",
        nameRaw: "Yu-Gi-Oh! TST-DE001 Testkarte Ultra Rare NM 1st",
        setCode: extra.setCode ?? "TST-DE001",
        packQty: extra.packQty ?? 1,
        active: true,
        currentVk: extra.currentVk ?? null,
        ebayPrice: extra.ebayPrice ?? 8,
        ebayPriceAt: new Date("2026-10-13T12:00:00Z"),
      },
    });
    await db.prisma.marketPrice.create({
      data: {
        articleId: article.id,
        source: "cardmarket-priceguide",
        matchQuality: "eindeutig",
        priceAvg7: 2,
        priceTrend: 2,
        raw: JSON.stringify({ how: "seltenheit" }),
        fetchedAt: new Date("2026-10-12T00:00:00Z"),
      },
    });
    return article;
  }

  it("Aggregat: ohne Billbee-VK gilt der eBay-Preis, Marktwert ist der Mittelwert der Cardmarket-Werte", async () => {
    const a = await seed();
    const { aggregates } = await loadArticleAggregates(db.prisma);
    const agg = aggregates.find((x) => x.articleId === a.id)!;
    expect(agg.currentVk).toBe(8);
    expect(agg.vkSource).toBe("ebay");
    expect(agg.latestMarketTrend).toBeCloseTo(2);
    expect(agg.marketQuote?.how).toBe("seltenheit");
  });

  it("ein Verkauf nach dem Fenster-Stand (Einzelverkauf von heute) zählt in 30, 90, 365 und Gesamt mit", async () => {
    const a = await seed();
    const stand = new Date(Date.now() - 2 * 86_400_000);
    for (const w of ["365", "all"]) {
      await db.prisma.saleWindow.create({ data: { articleId: a.id, window: w, windowFrom: new Date("2025-01-01T00:00:00Z"), windowTo: stand, snapshotDate: stand, qty: 1, revenue: 14.99, ek: 0, margeBillbee: 0, dbI: 0, dbII: 0, avgPrice: 14.99 } });
    }
    await db.prisma.sale.create({ data: { articleId: a.id, soldAt: new Date(), qty: 1, unitPrice: 14.53, orderRef: "heute-1", source: "billbee-api" } });
    const { aggregates } = await loadArticleAggregates(db.prisma);
    const agg = aggregates.find((x) => x.articleId === a.id)!;
    expect(agg.windows["30"]?.qty).toBe(1);
    expect(agg.windows["90"]?.qty).toBe(1);
    expect(agg.windows["30"]?.revenue).toBeCloseTo(14.53);
    expect(agg.windows["365"]?.qty).toBe(2);
    expect(agg.windows["all"]?.qty).toBe(2);
    expect(agg.windows["365"]?.revenue).toBeCloseTo(29.52);
  });

  it("fehlt das 365-Tage-Fenster, gilt das kürzere (ein Verkauf der letzten 30 Tage ist auch einer des Jahres)", async () => {
    const a = await seed();
    const t = new Date("2026-12-02T00:00:00Z");
    for (const w of ["30", "90"]) {
      await db.prisma.saleWindow.create({ data: { articleId: a.id, window: w, windowFrom: new Date("2026-06-01T00:00:00Z"), windowTo: t, qty: 1, revenue: 25.99, ek: 0, margeBillbee: 0, dbI: 0, dbII: 0, avgPrice: 25.99 } });
    }
    const { aggregates } = await loadArticleAggregates(db.prisma);
    const agg = aggregates.find((x) => x.articleId === a.id)!;
    expect(agg.windows["365"]?.qty).toBe(1);
    expect(agg.windows["all"]?.qty).toBe(1);
    // …aber die Korrektur wird gemerkt, damit unstimmige Fenster auffallen
    expect(agg.windowsFixed).toBe(true);
  });

  it("stimmige Fenster bleiben unmarkiert (windowsFixed false)", async () => {
    const a = await seed();
    const t = new Date("2026-12-02T00:00:00Z");
    for (const w of ["30", "90", "365", "all"]) {
      await db.prisma.saleWindow.create({ data: { articleId: a.id, window: w, windowFrom: new Date("2026-06-01T00:00:00Z"), windowTo: t, qty: 2, revenue: 25.99, ek: 0, margeBillbee: 0, dbI: 0, dbII: 0, avgPrice: 12.99 } });
    }
    const { aggregates } = await loadArticleAggregates(db.prisma);
    expect(aggregates.find((x) => x.articleId === a.id)!.windowsFixed).toBe(false);
  });

  it("hat Billbee einen VK, gilt er vor dem (evtl. veralteten) eBay-Preis", async () => {
    const a = await seed({ currentVk: 5.99 });
    const { aggregates } = await loadArticleAggregates(db.prisma);
    const agg = aggregates.find((x) => x.articleId === a.id)!;
    expect(agg.currentVk).toBe(5.99);
    expect(agg.vkSource).toBe("billbee");
  });

  it("Zeile: VK-Quelle, Marktwert, Zielspanne (handgerechnet 7,06 € bis 8,37 €), Urteil und Marge bei Nachkauf", async () => {
    const a = await seed();
    const { aggregates, costSettings } = await loadArticleAggregates(db.prisma);
    // Handrechnung im Kleinunternehmer-Modell (Regel null); die Regelbesteuerung prueft der Test darunter.
    const row = buildSortimentRow(aggregates.find((x) => x.articleId === a.id)!, "beobachten", withUmsatzsteuer(costSettings, null), null);
    expect(row.listingVk).toBe(8);
    expect(row.listingVkSource).toBe("ebay");
    expect(row.listingVkAt).toBe("2026-10-13T12:00:00.000Z");
    expect(row.market).toMatchObject({ value: 2, quality: "eindeutig", how: "seltenheit", status: "im_korridor", rated: true });
    expect(row.market?.targetMin).toBeCloseTo(7.0602, 2);
    expect(row.market?.targetOpt).toBeCloseTo(8.3748, 2);
    // VK 8,00 bei Nachkauf zum Marktwert: (8 - 2,223 - 3,298) / 8, Festgebuehr 0,30 und 9,2 % Anzeigen
    expect(row.market?.margin).toBeCloseTo(0.3099, 3);
  });

  it("Artikel-Sicht rechnet vorausschauend mit der Regelbesteuerung (PREISKALKULATION_UST), gespeichert wird sie nicht", async () => {
    const a = await seed();
    const { aggregates, costSettings } = await loadArticleAggregates(db.prisma);
    expect(costSettings.umsatzsteuer).toEqual(PREISKALKULATION_UST);
    expect(PREISKALKULATION_UST).not.toBeNull();
    const alt = buildSortimentRow(aggregates.find((x) => x.articleId === a.id)!, "beobachten", withUmsatzsteuer(costSettings, null), null);
    const neu = buildSortimentRow(aggregates.find((x) => x.articleId === a.id)!, "beobachten", costSettings, null);
    // Netto-Rechnung: Mindestpreis fuer 25 % Marge liegt hoeher, weil die USt vom VK abgeht.
    expect(neu.market?.targetMin).toBeGreaterThan(alt.market!.targetMin!);
    // Die geladenen Kostensaetze aus der DB bleiben ohne Regel.
    expect((await loadActiveCostSettings(db.prisma)).umsatzsteuer).toBeUndefined();
  });

  it("zu guenstig und zu teuer kommen als Urteil an (Grundlage des Filters)", async () => {
    const cheap = await seed({ ebayPrice: 4.99 });
    const { aggregates, costSettings } = await loadArticleAggregates(db.prisma);
    const r1 = buildSortimentRow(aggregates.find((x) => x.articleId === cheap.id)!, "beobachten", costSettings, null);
    expect(r1.market?.status).toBe("zu_guenstig");
    await db.prisma.article.update({ where: { id: cheap.id }, data: { ebayPrice: 14.99 } });
    const again = await loadArticleAggregates(db.prisma);
    const r2 = buildSortimentRow(again.aggregates.find((x) => x.articleId === cheap.id)!, "beobachten", again.costSettings, null);
    expect(r2.market?.status).toBe("zu_teuer");
  });

  it("Pack: Marktwert = Preis je Karte x Pack-Menge", async () => {
    const a = await seed({ packQty: 3 });
    const { aggregates } = await loadArticleAggregates(db.prisma);
    expect(aggregates.find((x) => x.articleId === a.id)?.latestMarketTrend).toBeCloseTo(6);
  });

  it("Artikel ohne Marktwert: market = null, kein erfundenes Urteil", async () => {
    const lone = await db.prisma.article.create({
      data: { nameNormalized: "250 karten sammlung", nameRaw: "250 Karten Sammlung", active: true, currentVk: 9.99 },
    });
    const { aggregates, costSettings } = await loadArticleAggregates(db.prisma);
    const row = buildSortimentRow(aggregates.find((x) => x.articleId === lone.id)!, "beobachten", costSettings, null);
    expect(row.market).toBeNull();
    expect(row.listingVkSource).toBe("billbee");
  });
});

describe("VK von LEC bei eBay gesetzt (09.12.2026)", () => {
  it("der nächtliche Billbee-Abgleich überschreibt den gesetzten VK nicht, bis Billbee denselben Preis liefert", async () => {
    const { persistBillbeeArtikel } = await import("../pipeline/persist");
    const row = (vk: number) => ({ nameNormalized: "v", nameRaw: "V", setCode: null, packQty: 1, isCard: true, stock: 2, currentVk: vk, currentEk: 1, statusRaw: "" });
    await persistBillbeeArtikel(db.prisma, [row(5.99)]);
    await db.prisma.importBatch.create({ data: { kind: "billbee_artikel", fileName: "Billbee-API", rowCount: 1, matchedCount: 1, unmatchedCount: 0 } });
    // LEC setzt bei eBay 6,99 (wie setzeEbayPreis)
    await db.prisma.article.updateMany({ data: { currentVk: 6.99, ebayPrice: 6.99, vkGesetztAt: new Date() } });
    await persistBillbeeArtikel(db.prisma, [row(5.99)]);
    let a = await db.prisma.article.findFirst();
    expect(a).toMatchObject({ currentVk: 6.99 });
    expect(a?.vkGesetztAt).not.toBeNull();
    expect(await db.prisma.priceChange.count()).toBe(0);
    // Billbee hat den Preis aus eBay importiert: Merker erledigt, danach gilt wieder Billbee
    await persistBillbeeArtikel(db.prisma, [row(6.99)]);
    a = await db.prisma.article.findFirst();
    expect(a).toMatchObject({ currentVk: 6.99, vkGesetztAt: null });
    await persistBillbeeArtikel(db.prisma, [row(7.99)]);
    expect((await db.prisma.article.findFirst())?.currentVk).toBe(7.99);
  });
  it("nach 30 Tagen gilt wieder Billbee", async () => {
    const { persistBillbeeArtikel } = await import("../pipeline/persist");
    const row = (vk: number) => ({ nameNormalized: "w", nameRaw: "W", setCode: null, packQty: 1, isCard: true, stock: 2, currentVk: vk, currentEk: 1, statusRaw: "" });
    await persistBillbeeArtikel(db.prisma, [row(5.99)]);
    await db.prisma.article.updateMany({ data: { currentVk: 6.99, vkGesetztAt: new Date(Date.now() - 31 * 86_400_000) } });
    await persistBillbeeArtikel(db.prisma, [row(5.99)]);
    expect(await db.prisma.article.findFirst()).toMatchObject({ currentVk: 5.99, vkGesetztAt: null });
  });
});

describe("Artikel ausblenden und Bestandslog", () => {
  it("blendet ausgeblendete Artikel standardmaessig aus und liefert sie mit includeHidden", async () => {
    await db.prisma.article.create({ data: { nameNormalized: "a", nameRaw: "A", isCard: true } });
    await db.prisma.article.create({ data: { nameNormalized: "b", nameRaw: "B", isCard: true, hidden: true } });
    const normal = await loadArticleAggregates(db.prisma);
    expect(normal.aggregates.map((a) => a.nameRaw)).toEqual(["A"]);
    expect(normal.allAggregates.map((a) => a.nameRaw).sort()).toEqual(["A", "B"]); // Summen sehen auch Ausgeblendete
    const all = await loadArticleAggregates(db.prisma, { includeHidden: true });
    expect(all.aggregates.map((a) => a.nameRaw).sort()).toEqual(["A", "B"]);
    expect(all.aggregates.find((a) => a.nameRaw === "B")?.hidden).toBe(true);
  });

  it("schreibt Bestandsaenderungen beim Artikelstamm-Import mit, den ersten Stand nicht, und setzt hidden nicht zurueck", async () => {
    const { persistBillbeeArtikel } = await import("../pipeline/persist");
    const row = (stock: number) => ({ nameNormalized: "x", nameRaw: "X", setCode: null, packQty: 1, isCard: true, stock, currentVk: 5, currentEk: 2, statusRaw: "" });
    await persistBillbeeArtikel(db.prisma, [row(4)]);
    expect(await db.prisma.stockMovement.count()).toBe(0);
    // erster API-Abgleich = Startbestand: auch eine Aenderung wird noch nicht geschrieben
    await persistBillbeeArtikel(db.prisma, [row(6)]);
    expect(await db.prisma.stockMovement.count()).toBe(0);
    await db.prisma.importBatch.create({ data: { kind: "billbee_artikel", fileName: "Billbee-API", rowCount: 1, matchedCount: 1, unmatchedCount: 0 } });
    await persistBillbeeArtikel(db.prisma, [row(4)]);
    expect(await db.prisma.stockMovement.count()).toBe(1);
    await db.prisma.stockMovement.deleteMany();
    await db.prisma.article.updateMany({ data: { hidden: true } });
    await persistBillbeeArtikel(db.prisma, [row(4)]);
    await persistBillbeeArtikel(db.prisma, [row(3)]);
    const log = await db.prisma.stockMovement.findMany();
    expect(log.map((m) => [m.before, m.after])).toEqual([[4, 3]]);
    expect((await db.prisma.article.findFirst())?.hidden).toBe(true);
    // VK-Aenderung wird mitgeschrieben, der erste Stand nicht
    await persistBillbeeArtikel(db.prisma, [{ ...row(3), currentVk: 7.5 }]);
    const prices = await db.prisma.priceChange.findMany();
    expect(prices.map((c) => [c.before, c.after])).toEqual([[5, 7.5]]);
  });
});
