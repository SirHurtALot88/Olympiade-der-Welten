import { describe, expect, it } from "vitest";
import type { ArticleAggregate, WindowAggregate } from "../dashboard/viewModel";
import { buildDashboardViewModel, isNeverBought } from "../dashboard/viewModel";
import { DEFAULT_COST_SETTINGS } from "../pricing/costSettings";
import { computeRunRateBands } from "./bands";
import { buildBridge } from "./bridge";
import { computeCapital, purchaseFacts, NO_PURCHASES } from "./capital";
import { computeEkGap } from "./ekGap";
import { buildGuardrails } from "./guardrails";
import { euerEinkaufSchnitt, euerQuoten } from "../forecast/ampel";
import { SEED_EUER } from "../forecast/defaults";
import type { EuerMonat } from "../forecast/model";
import { buildCockpitViewModel, parseWindowParam } from "./viewModel";
import { sumAllWindows, sumWindow } from "./windowSums";

function win(qty: number, revenue: number, ek: number, fees = 0, ship = 0, fix = 0): WindowAggregate {
  const dbI = revenue - ek;
  const dbII = dbI - fees - ship;
  return { qty, revenue, ek, ebayFeeTotal: fees, shippingCost: ship, dbI, dbII, fixedCostShare: fix, avgPrice: qty > 0 ? revenue / qty : 0, rank: null };
}

function article(id: string, windows: ArticleAggregate["windows"], extra: Partial<ArticleAggregate> = {}): ArticleAggregate {
  return {
    articleId: id,
    nameRaw: `Yu-Gi-Oh! TEST-DE0${id} Karte ${id}`,
    setCode: `TEST-DE0${id}`,
    packQty: 1,
    stock: 0,
    active: false,
    currentVk: null,
    currentEk: null,
    latestMarketTrend: null,
    windows,
    ...extra,
  };
}

// Vier erfundene Artikel, verschachtelte Fenster (30 ⊂ 90 ⊂ 365 ⊂ all).
const ARTICLES: ArticleAggregate[] = [
  // Renner mit EK, aktiv, Bestand.
  article(
    "1",
    { "30": win(4, 40, 12, 10, 3, 4), "90": win(10, 100, 30, 25, 7, 10), "365": win(30, 300, 90, 75, 21, 30), all: win(40, 400, 120, 100, 28, 40) },
    { active: true, stock: 10, currentVk: 10, currentEk: 3 }
  ),
  // Aktiv ohne jeden EK (EK-Luecke), verkauft sich in 90 T.
  article(
    "2",
    { "30": win(1, 5, 0, 1.5, 0.7, 1), "90": win(3, 15, 0, 4.5, 2.1, 3), "365": win(6, 30, 0, 9, 4.2, 6), all: win(6, 30, 0, 9, 4.2, 6) },
    { active: true, stock: 5, currentVk: 5, currentEk: null }
  ),
  // Verlustbringer (DB II negativ), inaktiv.
  article("3", { "90": win(2, 6, 8, 2, 1.4, 2), "365": win(5, 15, 20, 5, 3.5, 5), all: win(5, 15, 20, 5, 3.5, 5) }),
  // Ladenhueter: Historie, aber 0 in 365 T.
  article("4", { all: win(3, 30, 9, 8, 2, 3) }, { active: true, stock: 4, currentVk: 9, currentEk: 3 }),
];

describe("windowSums", () => {
  it("summiert die Fenster-Snapshots und bildet DB III = DB II − Fixkostenanteil", () => {
    const s = sumWindow(ARTICLES, "90");
    expect(s.qty).toBe(15);
    expect(s.revenue).toBeCloseTo(121);
    expect(s.ek).toBeCloseTo(38);
    expect(s.dbI).toBeCloseTo(121 - 38);
    expect(s.dbII).toBeCloseTo(s.dbI - (25 + 4.5 + 2) - (7 + 2.1 + 1.4));
    expect(s.dbIII).toBeCloseTo(s.dbII - 15);
    expect(s.articlesWithSales).toBe(3);
  });

  it("liefert dieselben Fensterzahlen wie das bestehende Dashboard-View-Model", () => {
    const vm = buildDashboardViewModel(ARTICLES, DEFAULT_COST_SETTINGS);
    const sums = sumAllWindows(ARTICLES);
    for (const w of ["30", "90", "365", "all"] as const) {
      expect(sums[w].revenue).toBeCloseTo(vm.windows[w].revenue);
      expect(sums[w].qty).toBe(vm.windows[w].qty);
      expect(sums[w].revenue > 0 ? sums[w].dbII / sums[w].revenue : 0).toBeCloseTo(vm.windows[w].dbIIPercent);
    }
  });
});

describe("bands", () => {
  it("bildet drei disjunkte Run-Rate-Baender aus den verschachtelten Fenstern", () => {
    const b = computeRunRateBands(sumAllWindows(ARTICLES));
    expect(b.available).toBe(true);
    expect(b.anyClamped).toBe(false);
    const [a, bb, c] = b.bands;
    expect(a.revenuePerMonth).toBeCloseTo(45); // W30 = 40 + 5
    expect(bb.revenuePerMonth).toBeCloseTo((121 - 45) / 2);
    expect(c.revenuePerMonth).toBeCloseTo((345 - 121) / (275 / 30));
  });

  it("klemmt negative Fensterdifferenzen auf 0 und meldet das", () => {
    const inconsistent = [article("x", { "30": win(5, 50, 10), "90": win(3, 30, 6), "365": win(3, 30, 6), all: win(3, 30, 6) })];
    const b = computeRunRateBands(sumAllWindows(inconsistent));
    expect(b.anyClamped).toBe(true);
    expect(b.bands[1].revenuePerMonth).toBe(0);
  });
});

describe("bridge", () => {
  it("laeuft von Umsatz ueber DB I und DB II zu DB III ohne Rest-Schritt bei konsistenten Daten", () => {
    const br = buildBridge(sumWindow(ARTICLES, "365"));
    const keys = br.steps.map((s) => s.key);
    expect(keys).toEqual(["umsatz", "ware", "dbI", "ebay", "versand", "dbII", "fix", "dbIII"]);
    const ware = br.steps.find((s) => s.key === "ware")!;
    expect(ware.runningAfter).toBeCloseTo(br.steps.find((s) => s.key === "dbI")!.value);
    expect(br.steps[br.steps.length - 1].value).toBeCloseTo(sumWindow(ARTICLES, "365").dbIII);
    expect(br.max).toBeCloseTo(345);
  });

  it("weist Umsatz ohne gebuchte Kosten (neue Verkaeufe seit dem Abruf) als eigene Zeile aus", () => {
    const sums = { ...sumWindow([article("n", { "90": win(1, 10, 2, 1, 1) })], "90") };
    // 4 Euro Umsatz stehen schon im Umsatz, ihr EK/DB I aber noch nicht.
    sums.revenue += 4;
    sums.revenueNetto += 4;
    const br = buildBridge(sums);
    const offen = br.steps.find((s) => s.key === "offen")!;
    expect(offen.value).toBeCloseTo(4);
    const ware = br.steps.find((s) => s.key === "ware")!;
    expect(ware.runningAfter - offen.value).toBeCloseTo(sums.dbI);
  });

  it("zeigt eine Rest-Differenz, wenn DB II nicht zu den Kostenbloecken passt", () => {
    const odd = article("o", { "90": { ...win(1, 10, 2, 1, 1), dbII: 3 } });
    const br = buildBridge(sumWindow([odd], "90"));
    expect(br.steps.some((s) => s.key === "rest")).toBe(true);
    expect(br.steps.find((s) => s.key === "rest")!.value).toBeCloseTo(3);
  });
});

describe("ekGap", () => {
  it("zaehlt aktive Artikel ohne EK und ihren 90-T-Umsatzanteil", () => {
    const g = computeEkGap(ARTICLES);
    expect(g.activeTotal).toBe(3);
    expect(g.missingActive).toBe(1);
    expect(g.shareOfActive).toBeCloseTo(1 / 3);
    expect(g.revenue90Missing).toBeCloseTo(15);
    expect(g.shareOfRevenue90).toBeCloseTo(15 / 121);
    expect(g.missingActiveWithSales90).toBe(1);
  });
});

describe("noch nie eingekauft", () => {
  const never = article("9", { all: win(0, 0, 0) }, { active: true, stock: 0 });
  it("ist keine EK-Luecke: kein EK, nie verkauft, kein Bestand", () => {
    expect(isNeverBought(never)).toBe(true);
    const g = computeEkGap([...ARTICLES, never]);
    expect(g.neverBoughtActive).toBe(1);
    expect(g.missingActive).toBe(1);
  });
  it("bleibt EK fehlt, sobald Bestand da ist oder verkauft wurde", () => {
    expect(isNeverBought({ ...never, stock: 2 })).toBe(false);
    expect(isNeverBought(ARTICLES[1])).toBe(false);
  });
});

describe("Controlling-Ampel aus der EÜR (ersetzt die Planwert-Leitplanken)", () => {
  const m = (jahr: number, monat: number, umsatz: number, we: number, z: number, status = "ist"): EuerMonat => ({ jahr, monat, umsatz, wareneinkauf: we, gebuehren: z, betriebskosten: 0, status });
  const jetzt = new Date(Date.UTC(2026, 11, 5, 12));

  it("Quoten über die letzten drei abgeschlossenen Monate zusammen, nicht je Monat; der laufende Monat und abgeleitete Monate zählen nicht", () => {
    const euer = [m(2026, 6, 1000, 400, 300), m(2026, 7, 1000, 300, 400), m(2026, 8, 2000, 700, 700), m(2026, 9, 1000, 400, 350), m(2026, 11, 500, 400, 0, "vorlaeufig"), m(2025, 11, 9999, 1, 1, "abgeleitet")];
    const q = euerQuoten(euer, jetzt)!;
    // Aug, Sep, Okt: Umsatz 4.000, Einkauf 1.400 = 35 %, Gebühren 1.450 = 36,25 %
    expect(q.weMonate).toBe("Aug, Sep, Okt");
    expect(q.weQuote).toBeCloseTo(35, 6);
    expect(q.zQuote).toBeCloseTo(36.25, 6);
  });

  it("Gebühren-Quote ohne die Angebotsmonate Dezember bis März", () => {
    const euer = [m(2026, 9, 1000, 300, 350), m(2026, 10, 1000, 300, 350), m(2026, 11, 1000, 300, 100), m(2027, 0, 1000, 300, 100)];
    const q = euerQuoten(euer, new Date(Date.UTC(2027, 1, 10, 12)))!;
    expect(q.weMonate).toBe("Nov, Dez, Jan");
    expect(q.zMonate).toBe("Okt, Nov");
    expect(q.zQuote).toBeCloseTo(35, 6);
  });

  it("Ø Wareneinkauf je Monat laut EÜR ersetzt den festen Planwert 782 €: Jan–Nov 2026 = 793 €", () => {
    const e = euerEinkaufSchnitt(SEED_EUER, jetzt)!;
    expect(e.label).toBe("Jan–Nov 2026");
    expect(e.proMonat).toBeCloseTo(8726.6 / 11, 1);
  });

  it("Ampel: Wareneinkauf 35 % grün, 37 % gelb, 39 % rot; Gebühren 36,25 % gelb", () => {
    const quoten = (we: number) => ({ weMonate: "Aug, Sep, Okt", weQuote: we, zMonate: "Aug, Sep, Okt", zQuote: 36.25 });
    const g = (we: number) => buildGuardrails({ quoten: quoten(we), einkaufMonat: null });
    expect(g(35)[0].tone).toBe("good");
    expect(g(37)[0].tone).toBe("warn");
    expect(g(39)[0].tone).toBe("crit");
    expect(g(35)[1].tone).toBe("warn");
  });

  it("Einkauf des Monats gegen den anteiligen Forecast-Plan; ohne Einkaufsdaten ein leerer Zustand, nie eine erfundene Zahl", () => {
    const plan = { source: "forecast" as const, revenue: 3100, purchase: 1000, profit: 0, share: 0.5, day: 15, daysInMonth: 30 };
    const leer = buildGuardrails({ quoten: null, einkaufMonat: { spent: 0, plan, recordCount: 0 } })[2];
    expect(leer.value).toBeNull();
    expect(leer.tone).toBe("neutral");
    // Plan bis heute 500 €: 600 € sind 120 % und damit rot, 480 € sind 96 % und damit gelb.
    expect(buildGuardrails({ quoten: null, einkaufMonat: { spent: 600, plan, recordCount: 4 } })[2].tone).toBe("crit");
    expect(buildGuardrails({ quoten: null, einkaufMonat: { spent: 480, plan, recordCount: 4 } })[2].tone).toBe("warn");
    expect(buildGuardrails({ quoten: null, einkaufMonat: { spent: 300, plan, recordCount: 4 } })[2].tone).toBe("good");
  });
});

describe("capital", () => {
  const sortiment = () => buildDashboardViewModel(ARTICLES, DEFAULT_COST_SETTINGS).sortiment;
  const tag = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 12));

  it("gebundenes Kapital über capitalByGroup mit EK-oder-Marktwert-Regel, Lücke separat ausgewiesen", () => {
    const c = computeCapital(ARTICLES, sortiment(), NO_PURCHASES);
    expect(c.boundCapitalEk).toBeCloseTo(10 * 3 + 4 * 3);
    expect(c.articlesWithKnownCapital).toBe(2);
    expect(c.articlesStockWithoutEk).toBe(1);
    expect(c.stockUnitsWithoutEk).toBe(5);
    expect(c.capitalEstimatedByMarket).toBe(0);
    expect(c.potentialRevenueVk).toBeCloseTo(100 + 25 + 36);
    expect(c.reachMonths).not.toBeNull();
    expect(c.gmroi === null || Number.isFinite(c.gmroi)).toBe(true);
  });

  it("fehlt der EK, zählt der Cardmarket-Marktwert (Chris, 03.12.) und wird als geschätzt ausgewiesen", () => {
    const rows = sortiment().map((r) => (r.articleId === "2" ? { ...r, market: { ...(r.market ?? {}), value: 2 } as NonNullable<typeof r.market> } : r));
    const c = computeCapital(ARTICLES, rows, NO_PURCHASES);
    expect(c.boundCapitalEk).toBeCloseTo(42 + 5 * 2);
    expect(c.capitalEstimatedByMarket).toBeCloseTo(10);
    expect(c.articlesStockWithoutEk).toBe(0);
  });

  it("F5: Einkaufstempo teilt nur durch den erfassten Zeitraum: 400 € in 14 Tagen = 869 € je Monat, nicht 133 €", () => {
    const now = tag(2026, 11, 5);
    const f = purchaseFacts([{ date: tag(2026, 10, 21), qty: 1, unitEk: 400, buyShipping: 0 }], now);
    expect(f.spentLast90d).toBe(400);
    expect(f.coverageDays).toBe(14);
    const c = computeCapital(ARTICLES, sortiment(), f);
    expect(c.purchasePerMonth).toBeCloseTo((400 / 14) * 30.4, 6);
    expect(c.purchaseCoverageDays).toBe(14);
  });

  it("F5: nach 90 Tagen Erfassung gilt das volle Fenster, unter sieben Tagen gibt es keine Monatsrate", () => {
    const now = tag(2027, 2, 1);
    const alt = purchaseFacts([{ date: tag(2026, 10, 21), qty: 2, unitEk: 450, buyShipping: 0 }, { date: tag(2027, 1, 10), qty: 1, unitEk: 300, buyShipping: 0 }], now);
    expect(alt.coverageDays).toBe(90);
    expect(alt.spentLast90d).toBe(300);
    const kurz = purchaseFacts([{ date: tag(2027, 1, 27), qty: 1, unitEk: 100, buyShipping: 0 }], now);
    expect(computeCapital(ARTICLES, sortiment(), kurz).purchasePerMonth).toBeNull();
    expect(computeCapital(ARTICLES, sortiment(), purchaseFacts([], now)).purchasePerMonth).toBeNull();
  });
});

describe("viewModel", () => {
  it("parseWindowParam faellt auf 90 zurueck", () => {
    expect(parseWindowParam(undefined)).toBe("90");
    expect(parseWindowParam("foo")).toBe("90");
    expect(parseWindowParam("30")).toBe("30");
    expect(parseWindowParam(["all"])).toBe("all");
  });

  it("baut das Cockpit auf dem Dashboard-View-Model auf -- gleiche Zahlen", () => {
    const vm = buildCockpitViewModel({ aggregates: ARTICLES, costSettings: DEFAULT_COST_SETTINGS, window: "30" });
    expect(vm.current.revenue).toBeCloseTo(buildDashboardViewModel(ARTICLES, DEFAULT_COST_SETTINGS).windows["30"].revenue);
    expect(vm.bridge.revenue).toBeCloseTo(45);
    expect(vm.totals).toEqual({ articles: 4, active: 3 });
    expect(vm.guardrails).toHaveLength(3);
    expect(vm.fixedYearly).toBeCloseTo(4229);
    expect(vm.unterMindestmarge).toBeGreaterThanOrEqual(0);
  });
});
