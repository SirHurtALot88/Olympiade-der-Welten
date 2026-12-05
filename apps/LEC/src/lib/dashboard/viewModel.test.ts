import { registeredRateBelowThreshold } from "../pricing/costEngine";
import { describe, expect, it } from "vitest";
import {
  buildDashboardViewModel,
  buildFullSortiment,
  buildRecommendations,
  buildSortimentRow,
  shopVolumeFromAggregates,
  type ArticleAggregate,
  type WindowAggregate,
} from "./viewModel";
import { DEFAULT_COST_SETTINGS, withUmsatzsteuer } from "../pricing/costSettings";
import { REGEL_UST } from "../tax/regime";

function agg(overrides: Partial<WindowAggregate> = {}): WindowAggregate {
  return {
    qty: 1,
    revenue: 10,
    ek: 3,
    ebayFeeTotal: 1,
    shippingCost: 1,
    dbI: 7,
    dbII: 5,
    fixedCostShare: 0,
    avgPrice: 10,
    rank: null,
    ...overrides,
  };
}

function article(nameRaw: string, overrides: Partial<ArticleAggregate> = {}): ArticleAggregate {
  return {
    articleId: nameRaw,
    nameRaw,
    setCode: null,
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

describe("buildDashboardViewModel", () => {
  it("summiert Umsatz/Menge/DB je Fenster ueber alle Artikel", () => {
    const articles: ArticleAggregate[] = [
      article("A", { windows: { "30": agg({ revenue: 10, qty: 1, dbI: 7, dbII: 5 }) } }),
      article("B", { windows: { "30": agg({ revenue: 20, qty: 2, dbI: 14, dbII: 10 }) } }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.windows["30"].revenue).toBe(30);
    expect(vm.windows["30"].qty).toBe(3);
    expect(vm.windows["30"].dbIPercent).toBeCloseTo(21 / 30);
  });

  it("erkennt totes Kapital (Lebenszeit-Verkaeufe, aber 0 in 365T)", () => {
    const articles: ArticleAggregate[] = [
      article("Ladenhueter", {
        windows: { all: agg({ qty: 5, revenue: 50 }) }, // kein "365"-Eintrag -> 0 in 365T
      }),
      article("Aktiv", {
        windows: { all: agg({ qty: 5, revenue: 50 }), "365": agg({ qty: 5, revenue: 50 }) },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.deadCapital.count).toBe(1);
    expect(vm.deadCapital.totalArticles).toBe(2);
    expect(vm.deadCapital.percent).toBeCloseTo(0.5);
  });

  it("baut die 'Laeuft gut'-Liste aus den staerksten 30d-Umsaetzen mit positivem DB I", () => {
    const articles: ArticleAggregate[] = [
      article("Schwach", { windows: { "30": agg({ revenue: 5, dbI: 1 }) } }),
      article("Stark", { windows: { "30": agg({ revenue: 100, dbI: 70 }) } }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.moversGood[0].nameRaw).toBe("Stark");
  });

  it("baut die 'Laeuft schlecht'-Liste nach Euro-Verlust in 90 Tagen, nur mit bekanntem EK", () => {
    const articles: ArticleAggregate[] = [
      article("Verlust klein", { windows: { "90": agg({ revenue: 100, ek: 110, dbII: -10, qty: 5 }) } }),
      article("Verlust gross", { windows: { "90": agg({ revenue: 100, ek: 140, dbII: -50, qty: 5 }) } }),
      article("Gewinn", { windows: { "90": agg({ revenue: 100, ek: 40, dbII: 30, qty: 5 }) } }),
      article("Ohne EK", { windows: { "90": agg({ revenue: 100, ek: 0, dbII: -100, qty: 5 }) } }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.moversBad.map((m) => m.nameRaw)).toEqual(["Verlust gross", "Verlust klein"]);
    expect(vm.moversBad[0].dbIIEuro).toBe(-50);
  });

  it("sortiert die Sortiment-Tabelle nach AKTUELLER Velocity, nicht nach Lebenszeit-Umsatz", () => {
    // Regressionstest fuer KONZEPT §2: ein eingebrochener Alt-Renner mit hohem
    // Lebenszeit-/365T-Umsatz darf einen aktuell aktiven Artikel mit kleinerem
    // Umsatz NICHT verdraengen ("lief mal gut" vs. "läuft gut jetzt").
    const articles: ArticleAggregate[] = [
      article("Alter Bundle-Renner", {
        windows: {
          "365": agg({ qty: 0, revenue: 2000, ek: 600 }), // hoher Umsatz, aber 0 Verkaeufe in 365T? -> kein 30/90-Eintrag
        },
      }),
      article("Aktueller Renner", {
        windows: {
          "30": agg({ qty: 3, revenue: 90 }),
          "90": agg({ qty: 8, revenue: 240 }),
          "365": agg({ qty: 20, revenue: 400, ek: 120 }),
        },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment[0].nameRaw).toBe("Aktueller Renner");
  });

  it("berechnet die Sortiment-Tabelle inkl. Preis-Korridor und Status", () => {
    const articles: ArticleAggregate[] = [
      article("Karte", {
        packQty: 1,
        windows: { "365": agg({ qty: 10, revenue: 100, ek: 30, avgPrice: 10 }) },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment).toHaveLength(1);
    expect(vm.sortiment[0].avgVkRealized).toBeCloseTo(10);
    expect(vm.sortiment[0].corridor.good).toBeGreaterThan(vm.sortiment[0].corridor.min);
  });

  it("nutzt den aktuellen Listen-VK (nicht den realisierten Ø-VK) fuer den Preis-Korridor-Vergleich", () => {
    // Methodik-Klarstellung: DB I/II rechnen mit dem realisierten Ø-VK, aber
    // die "zu teuer/guenstig"-Ampel prueft den AKTUELLEN Listenpreis aus dem
    // Billbee-Artikelstamm-Export gegen den Korridor.
    const articles: ArticleAggregate[] = [
      article("Karte", {
        currentVk: 1, // deutlich unter dem MIN-Korridor -> "unter_min"
        windows: { "365": agg({ qty: 10, revenue: 100, ek: 30, avgPrice: 10 }) }, // realisierter Ø-VK 10 waere "im_korridor"
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment[0].avgVkRealized).toBeCloseTo(10);
    expect(vm.sortiment[0].listingVk).toBeCloseTo(1);
    expect(vm.sortiment[0].priceStatus).toBe("unter_min");
  });

  it("gibt `active` aus dem Billbee-Artikelstamm-Import durch (Ladenhueter-Klassifikation bleibt unabhaengig davon)", () => {
    const articles: ArticleAggregate[] = [
      article("Ausgelaufen", {
        active: false,
        windows: { all: agg({ qty: 5, revenue: 50 }) },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment[0].active).toBe(false);
  });

  it("berechnet Warenquote/Betriebsausgabenquote aus dem 365-Tage-Fenster", () => {
    const articles: ArticleAggregate[] = [
      article("A", {
        windows: {
          "365": agg({ revenue: 100, ek: 40, ebayFeeTotal: 10, shippingCost: 5 }),
        },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.quotas.warenquote).toBeCloseTo(0.4);
    expect(vm.quotas.betriebsausgabenquote).toBeCloseTo(0.15);
  });

  it("erzeugt eine Auslisten-Empfehlung fuer den staerksten Low-Runner", () => {
    const articles: ArticleAggregate[] = [
      article("Verlustbringer", {
        windows: {
          all: agg({ qty: 6, revenue: 60, dbII: -30 }),
          "365": agg({ qty: 6, revenue: 60, dbII: -30 }),
        },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.recommendations.some((r) => r.kind === "auslisten")).toBe(true);
  });

  it("empfiehlt bei einem Topseller (51 Verkaeufe) mit negativer DB II KEIN Auslisten", () => {
    const articles: ArticleAggregate[] = [
      article("Topseller", {
        windows: {
          all: agg({ qty: 51, revenue: 510, dbII: -100 }),
          "365": agg({ qty: 51, revenue: 510, dbII: -100 }),
        },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.recommendations.some((r) => r.kind === "auslisten")).toBe(false);
  });

  it("meldet 'Daten pruefen' bei Name/Code-Konflikt, Topseller mit Verlust und krummer Stueckzahl", () => {
    const articles: ArticleAggregate[] = [
      article("Falscher Code", {
        setCode: "RA04-DE094",
        codeNameEn: "Lightning Storm",
        codeNameDe: "Blitzsturm",
        codeHint: "ALIN-DE094",
        windows: { "90": agg({ qty: 4, revenue: 18 }), "365": agg({ qty: 4, revenue: 18 }) },
      }),
      article("Topseller", {
        windows: { all: agg({ qty: 51, revenue: 510, dbII: -100 }), "365": agg({ qty: 51, revenue: 510, dbII: -100 }) },
      }),
      article("Krumm", { windows: { "365": agg({ qty: 2.67, revenue: 20, dbII: 5 }) } }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    const ids = vm.recommendations.filter((r) => r.kind === "daten_pruefen").map((r) => r.id);
    expect(ids).toContain("daten_pruefen:code:Falscher Code");
    expect(ids).toContain("daten_pruefen:marge:Topseller");
    expect(ids).toContain("daten_pruefen:menge:Krumm");
    // Name/Code-Konflikt erzeugt keine Preis-Empfehlung auf einem falschen Marktwert
    expect(vm.recommendations.some((r) => r.id === "preis_anpassen:Falscher Code")).toBe(false);
    // Datenfehler stehen vor den €-Empfehlungen
    const firstEuro = vm.recommendations.findIndex((r) => r.kind !== "ek_pflegen" && r.kind !== "daten_pruefen");
    const lastData = vm.recommendations.map((r) => r.kind).lastIndexOf("daten_pruefen");
    if (firstEuro !== -1) expect(lastData).toBeLessThan(firstEuro);
  });

  it("erzeugt fuer JEDEN Low-Runner eine eigene Auslisten-Empfehlung (nicht nur den schlimmsten)", () => {
    const articles: ArticleAggregate[] = [
      article("Verlust A", {
        windows: { all: agg({ qty: 5, revenue: 50, dbII: -20 }), "365": agg({ qty: 5, revenue: 50, dbII: -20 }) },
      }),
      article("Verlust B", {
        windows: { all: agg({ qty: 5, revenue: 50, dbII: -80 }), "365": agg({ qty: 5, revenue: 50, dbII: -80 }) },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    const auslisten = vm.recommendations.filter((r) => r.kind === "auslisten");
    expect(auslisten).toHaveLength(2);
    // Sortierung nach |€-Effekt| absteigend -> der groessere Verlust zuerst.
    expect(auslisten[0].title).toContain("Verlust B");
  });

  it("buendelt Ladenhueter zu GENAU einem Sammel-Eintrag mit aufklappbarer Artikelliste", () => {
    const articles: ArticleAggregate[] = [
      // stock/currentEk gesetzt, weil das gebundene Kapital seit FIX 2 aus Bestand x EK/Stk
      // berechnet wird, nicht mehr aus der Lebenszeit-EK-Summe der verkauften Stuecke.
      article("Ladenhueter A", { stock: 1, currentEk: 10, windows: { all: agg({ qty: 3, revenue: 30, ek: 10 }) } }),
      article("Ladenhueter B", { stock: 1, currentEk: 15, windows: { all: agg({ qty: 2, revenue: 20, ek: 15 }) } }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    const lots = vm.recommendations.filter((r) => r.kind === "lot_bilden");
    expect(lots).toHaveLength(1);
    expect(lots[0].items).toHaveLength(2);
    expect(lots[0].effectValue).toBeCloseTo(25); // 10 + 15 gebundener EK
  });

  // --- FIX 1 Regressionstest -------------------------------------------------
  it("REGRESSION FIX 1: Artikel ohne jeden EK-Anhaltspunkt werden NIE Champion, erzeugen KEINE Nachkauf-Empfehlung, stattdessen 'EK pflegen' ganz oben", () => {
    const articles: ArticleAggregate[] = [
      article("Ohne EK", {
        active: true,
        currentEk: null,
        windows: {
          "30": agg({ qty: 3, revenue: 90, ek: 0, dbI: 90, dbII: 90 }),
          "90": agg({ qty: 9, revenue: 270, ek: 0, dbI: 270, dbII: 270 }),
          "365": agg({ qty: 35, revenue: 1000, ek: 0, dbI: 1000, dbII: 1000 }),
          all: agg({ qty: 35, revenue: 1000, ek: 0, dbI: 1000, dbII: 1000 }),
        },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    // Ohne den Fix waere dbIIPercent=1.0 (Phantom-Marge, weil ek=0 -> dbI=Umsatz) bei
    // qty30d=3>=2 ein klarer "champion" -> Nachkauf-Empfehlung fuer einen Artikel ohne
    // bekannten Einkaufspreis. Das darf nicht mehr passieren.
    expect(vm.sortiment[0].ekMissing).toBe(true);
    expect(vm.sortiment[0].articleClass).not.toBe("champion");
    expect(vm.recommendations.some((r) => r.kind === "nachkaufen")).toBe(false);
    expect(vm.recommendations).toHaveLength(1);
    expect(vm.recommendations[0].kind).toBe("ek_pflegen");
    expect(vm.recommendations[0].title).toContain("1 Artikel");
  });

  // --- FIX 2 Regressionstest -------------------------------------------------
  it("REGRESSION FIX 2: gebundenes Kapital ist Bestand x EK/Stk, nicht der Lebenszeit-EK bereits verkaufter Stuecke", () => {
    const articles: ArticleAggregate[] = [
      article("Alter Renner", {
        active: true,
        stock: 1,
        currentEk: 2,
        windows: { all: agg({ qty: 50, revenue: 500, ek: 500 }) }, // 50 verkaufte Stk, Lebenszeit-EK-Summe 500 €
      }),
      article("Ausgelaufen ohne Bestandsimport", {
        active: false,
        stock: 0,
        currentEk: null,
        windows: { all: agg({ qty: 10, revenue: 100, ek: 100 }) },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    const lot = vm.recommendations.find((r) => r.kind === "lot_bilden");
    expect(lot).toBeDefined();
    const known = lot!.items!.find((i) => i.nameRaw === "Alter Renner");
    // Bestand 1 Stk x EK/Stk 2 € = 2 € -- NICHT die Lebenszeit-EK-Summe von 500 €
    // (der alte Fehler haette hier windows.all.ek = 500 verwendet).
    expect(known!.boundCapital).toBeCloseTo(2);
    const unknown = lot!.items!.find((i) => i.nameRaw === "Ausgelaufen ohne Bestandsimport");
    // Kein Bestandsimport gelaufen -> Bestand unbekannt, NICHT erfunden als 0.
    expect(unknown!.boundCapital).toBeNull();
    // Gesamtsumme zaehlt den unbekannten Bestand nicht als 0 mit.
    expect(lot!.effectValue).toBeCloseTo(2);
  });

  // --- FIX 3 Regressionstest (Integrationsebene, Unit-Test siehe classification.test.ts) ---
  it("REGRESSION FIX 3: Bestandsartikel ohne JEDE Verkaufshistorie ist Ladenhueter, nicht Beobachten", () => {
    const articles: ArticleAggregate[] = [
      article("Nie verkauft", { active: true, stock: 4, windows: {} }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment[0].articleClass).toBe("ladenhueter");
  });

  // --- FIX 4 Regressionstests -------------------------------------------------
  it("REGRESSION FIX 4: preis_anpassen effectValue ist Luecke x Hebel (€ gesamt), nicht Luecke/Stk", () => {
    const articles: ArticleAggregate[] = [
      article("Karte", {
        currentVk: 1, // deutlich unter dem MIN-Korridor -> "unter_min"
        stock: 5,
        windows: {
          "365": agg({ qty: 10, revenue: 100, ek: 30, avgPrice: 10 }),
          "90": agg({ qty: 20, revenue: 200 }),
        },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment[0].priceStatus).toBe("unter_min");
    const gap = vm.sortiment[0].corridor.min - 1;
    const rec = vm.recommendations.find((r) => r.kind === "preis_anpassen");
    expect(rec).toBeDefined();
    // Hebel = max(Bestand 5, 90T-Velocity 20) = 20 -- effectValue MUSS die Gesamtsumme sein,
    // nicht nur die Luecke/Stk (das waere der alte, fehlerhafte Wert `gap`).
    expect(rec!.effectValue).toBeCloseTo(gap * 20, 2);
    expect(rec!.effectValue).not.toBeCloseTo(gap, 2);
  });

  it("REGRESSION FIX 4: nachkaufen effectValue ist der 90T-Erwartungswert, nicht die Lebenszeit-DB-II-Summe", () => {
    const articles: ArticleAggregate[] = [
      article("Renner", {
        windows: {
          "30": agg({ qty: 3, revenue: 90, ek: 9, dbI: 81, dbII: 70 }),
          "90": agg({ qty: 3, revenue: 90, ek: 9, dbI: 81, dbII: 70 }),
          "365": agg({ qty: 3, revenue: 90, ek: 9, dbI: 81, dbII: 70 }), // aktuell nur noch 3 Stk/Jahr
          all: agg({ qty: 200, revenue: 4000, ek: 400, dbI: 3600, dbII: 3200 }), // riesige Lebenszeit-Summe
        },
      }),
    ];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment[0].articleClass).toBe("champion");
    const rec = vm.recommendations.find((r) => r.kind === "nachkaufen");
    expect(rec).toBeDefined();
    // DB II/Stk (Referenz-Fenster) x 3 Stk/90T -- NICHT die Lebenszeit-DB-II-Summe von
    // 3200 € (der alte, fehlerhafte Wert).
    const expected = vm.sortiment[0].dbIIPerUnit * 3;
    expect(rec!.effectValue).toBeCloseTo(expected, 2);
    expect(rec!.effectValue).toBeLessThan(3200);
  });
});

describe("Kostenmodell im Sortiment (Fixkosten, Einschreiben, Korridor-Linien)", () => {
  /** Renner, der die shopweite Stueckzahl auf 3.400 hebt (Chris' Betriebszahl), Ø-VK 6,87. */
  const filler = () => article("Renner", { windows: { "365": agg({ qty: 3400, revenue: 3400 * 6.87, ek: 3400 * 2, avgPrice: 6.87 }) } });
  const cheapCard = () =>
    article("Billigkarte", {
      currentVk: 4.99,
      windows: { "365": agg({ qty: 20, revenue: 20 * 4.99, ek: 20 * 0.8, avgPrice: 4.99 }) },
    });

  it("shopVolumeFromAggregates: N und N_T aus dem 365-Fenster (Fallback all)", () => {
    const articles = [
      article("A", { windows: { "365": agg({ qty: 10, avgPrice: 5 }) } }),
      article("B", { windows: { "365": agg({ qty: 2, avgPrice: 35 }) } }),
      article("C", { windows: { "30": agg({ qty: 99, avgPrice: 50 }) } }),
    ];
    expect(shopVolumeFromAggregates(articles, DEFAULT_COST_SETTINGS)).toEqual({
      units365d: 12,
      unitsAtOrAboveThreshold: 2,
    });
    const onlyAll = [article("A", { windows: { all: agg({ qty: 7, avgPrice: 5 }) } })];
    expect(shopVolumeFromAggregates(onlyAll, DEFAULT_COST_SETTINGS)?.units365d).toBe(7);
    expect(shopVolumeFromAggregates([article("Leer")], DEFAULT_COST_SETTINGS)).toBeNull();
  });

  it("Shop-Volumen geht ueber das Einschreiben in den Korridor ein, Fixkosten nicht (Deckungsbeitrag)", () => {
    const card = article("Karte", {
      currentVk: 10,
      windows: { "365": agg({ qty: 10, revenue: 100, ek: 30, avgPrice: 10 }) },
    });
    const withShop = buildDashboardViewModel([card, filler()], DEFAULT_COST_SETTINGS).sortiment.find(
      (r) => r.nameRaw === "Karte"
    )!;
    const noShop = buildSortimentRow(card, "beobachten", DEFAULT_COST_SETTINGS, null);
    const shop = shopVolumeFromAggregates([card, filler()], DEFAULT_COST_SETTINGS)!;
    const mitShop = buildSortimentRow(card, "beobachten", DEFAULT_COST_SETTINGS, shop);
    expect(withShop.corridor.min).toBeCloseTo(mitShop.corridor.min, 8);
    // Einschreiben-Anteil je Stueck (100 Marken x 2,35 € auf 3.410 Stueck) / 0,50962 (25 % + Gebuehren inkl. 9,2 % Anzeigen)
    const einschreiben = registeredRateBelowThreshold(shop, DEFAULT_COST_SETTINGS);
    expect(mitShop.corridor.min - noShop.corridor.min).toBeCloseTo(einschreiben / 0.50962, 5);
    // Die 4.229 € Fixkosten stecken weder in der Spanne noch in der Deckungsbeitrags-Grenze.
    expect(mitShop.corridor.contribution - noShop.corridor.contribution).toBeLessThan(0.1);
  });

  it("EK 0,80 / VK 4,99 steht auf der Untergrenze und ist im Korridor (kein Dauer-Alarm mehr)", () => {
    const vm = buildDashboardViewModel([cheapCard(), filler()], DEFAULT_COST_SETTINGS);
    const row = vm.sortiment.find((r) => r.nameRaw === "Billigkarte")!;
    expect(row.priceStatus).toBe("im_korridor");
    expect(row.corridor.contribution).toBeLessThan(4.99);
  });

  it("Billigkarte auf der Untergrenze taucht NICHT als 'VK anheben'-Empfehlung auf, echter Verlust schon", () => {
    const verlust = article("Verlustkarte", {
      currentVk: 2.5,
      windows: { "365": agg({ qty: 20, revenue: 20 * 2.5, ek: 20 * 0.9, avgPrice: 2.5 }) },
    });
    const articles = [cheapCard(), verlust, filler()];
    const vm = buildDashboardViewModel(articles, DEFAULT_COST_SETTINGS);
    expect(vm.sortiment.find((r) => r.nameRaw === "Verlustkarte")!.priceStatus).toBe("unter_min");
    const ids = buildRecommendations(
      articles.map((a) => ({ article: a, articleClass: "solide" as const, reason: "" })),
      vm.sortiment
    )
      .filter((r) => r.kind === "preis_anpassen")
      .map((r) => r.id);
    expect(ids).toContain("preis_anpassen:Verlustkarte");
    expect(ids).not.toContain("preis_anpassen:Billigkarte");
  });
});

describe("DB III (Vollkosten-Ergebnis)", () => {
  it("DB III = DB II minus Fixkostenanteil; DB II bleibt der Deckungsbeitrag", () => {
    // Regression: zuvor steckte der Fixkostenanteil in DB II und es gab keine
    // dritte Stufe. Chris braucht alle drei getrennt -- DB I fuer den Einkauf,
    // DB II fuer "lohnt der einzelne Verkauf", DB III fuer "traegt der Artikel
    // seinen Anteil an Shop, Billbee, Lexoffice, Raumkosten und Lizenzen".
    const card = article("Yu-Gi-Oh! TST-DE900 Dreistufig", {
      windows: {
        "365": agg({ qty: 10, revenue: 100, ek: 40, dbI: 60, dbII: 30, fixedCostShare: 12 }),
      },
    });
    const row = buildSortimentRow(card, "beobachten", DEFAULT_COST_SETTINGS, null);
    expect(row.dbIPerUnit).toBeCloseTo(6, 5);
    expect(row.dbIIPerUnit).toBeCloseTo(3, 5);
    expect(row.dbIIIPerUnit).toBeCloseTo((30 - 12) / 10, 5);
    expect(row.dbIIIPercent).toBeCloseTo((30 - 12) / 100, 5);
    expect(row.dbIIIPerUnit).toBeLessThan(row.dbIIPerUnit);
  });

  it("DB III gleicht DB II, wenn kein Fixkostenanteil anfaellt", () => {
    const card = article("Yu-Gi-Oh! TST-DE901 Ohne Fixkosten", {
      windows: {
        "365": agg({ qty: 10, revenue: 100, ek: 40, dbI: 60, dbII: 30, fixedCostShare: 0 }),
      },
    });
    const row = buildSortimentRow(card, "beobachten", DEFAULT_COST_SETTINGS, null);
    expect(row.dbIIIPerUnit).toBeCloseTo(row.dbIIPerUnit, 5);
  });
});

describe("Plaetze im Vergleich zu den aktiven Artikeln", () => {
  it("zaehlt nur aktive Artikel, Platz 1 = bester, ohne Verkauf kein Platz", () => {
    const articles: ArticleAggregate[] = [
      article("A", { windows: { "90": agg({ qty: 5, revenue: 50 }) } }),
      article("B", { windows: { "90": agg({ qty: 9, revenue: 90 }) } }),
      article("Alt", { active: false, windows: { "90": agg({ qty: 99, revenue: 990 }) } }), // ausgelaufen zaehlt nicht
      article("C"),
    ];
    const classified = articles.map((a) => ({ article: a, articleClass: "beobachten" as const, reason: "", label: "Beobachten" }));
    const rows = buildFullSortiment(articles, classified, DEFAULT_COST_SETTINGS);
    const by = (n: string) => rows.find((r) => r.nameRaw === n)!;
    expect(by("B").ranks?.windows["90"]?.qty).toBe(1);
    expect(by("A").ranks?.windows["90"]?.qty).toBe(2);
    expect(by("A").ranks?.total).toBe(3);
    expect(by("C").ranks?.windows["90"]?.qty).toBeNull();
    expect(by("Alt").ranks).toBeUndefined();
  });
});

describe("Reichweite des Bestands", () => {
  const settings = DEFAULT_COST_SETTINGS;
  const row = (w90: number, w365: number, stock: number) =>
    buildSortimentRow(
      article("R", { stock, currentVk: 5, currentEk: 1, windows: { "90": agg({ qty: w90, revenue: w90 * 5 }), "365": agg({ qty: w365, revenue: w365 * 5 }) } }),
      "beobachten",
      settings,
      null
    );
  it("nimmt das hoehere aus 90- und 365-Tage-Tempo: 10 Verkaeufe im Jahr, 1 in 90 Tagen, Bestand 4 -> rund 4,8 Monate", () => {
    expect(row(1, 10, 4).stockMonthsCover).toBeCloseTo(4 / (10 / 12), 5);
  });
  it("zieht der Absatz an, gilt das 90-Tage-Tempo", () => {
    expect(row(6, 10, 4).stockMonthsCover).toBeCloseTo(4 / 2, 5);
  });
  it("ohne Verkauf in 90 Tagen gilt das Jahrestempo", () => {
    expect(row(0, 12, 6).stockMonthsCover).toBeCloseTo(6, 5);
  });
});

describe("Nachbestellen faellig (Mindestbestand aus Billbee)", () => {
  const r = (stock: number, minStock: number | null, desiredStock: number | null = null, active = true) =>
    buildSortimentRow(article("N", { stock, active, minStock, desiredStock, currentVk: 5, currentEk: 1, windows: { "365": agg({ qty: 6 }) } }), "beobachten", DEFAULT_COST_SETTINGS, null);
  it("auf oder unter dem Mindestbestand: faellig, mit Fehlmenge bis zum Soll", () => {
    expect(r(2, 2, 6)).toMatchObject({ reorderDue: true, reorderQty: 4 });
    // ohne Soll: Menge aus Tempo (3 Monate) bzw. mindestens Mindestbestand + 1
    expect(r(1, 2)).toMatchObject({ reorderDue: true, reorderQty: 2 });
  });
  it("ueber dem Mindestbestand, ohne Mindestbestand oder ausgelaufen: nicht faellig", () => {
    expect(r(3, 2).reorderDue).toBe(false);
    expect(r(20, null).reorderDue).toBe(false); // viel Bestand, kein Mindestbestand
    expect(r(0, 2, 6, false).reorderDue).toBe(false);
  });
  it("ohne Mindestbestand rechnerisch faellig: ausverkauft mit Verkaeufen im Jahr", () => {
    expect(r(0, null)).toMatchObject({ reorderDue: true, reorderReason: "ausverkauft" });
  });
});

describe("Gewinn bei Aktionspreis (S1)", () => {
  const base = { stock: 3, currentVk: 5.99, currentEk: 2, windows: { "365": agg({ qty: 6, revenue: 36 }) } };
  it("ohne Aktion gibt es keine Zeile atSale", () => {
    const row = buildSortimentRow(article("Ohne", base), "beobachten", DEFAULT_COST_SETTINGS, null);
    expect(row.today).toBeDefined();
    expect(row.today?.atSale ?? null).toBeNull();
  });

  it("mit Aktion rechnet atSale wie der Normalfall, aber mit dem Aktionspreis", () => {
    const normal = buildSortimentRow(article("Normal", base), "beobachten", DEFAULT_COST_SETTINGS, null).today!;
    const sale = buildSortimentRow(article("Aktion", { ...base, ebaySalePrice: 4.79 }), "beobachten", DEFAULT_COST_SETTINGS, null).today!;
    // der Normalpreis-Block bleibt unverändert
    expect(sale.profitPerUnit).toBeCloseTo(normal.profitPerUnit, 6);
    const at = sale.atSale!;
    expect(at.price).toBe(4.79);
    expect(at.profitPerUnit).toBeLessThan(normal.profitPerUnit);
    expect(at.profitPerUnit).toBeGreaterThan(normal.profitPerUnit - (5.99 - 4.79));
    expect(at.marginPct).toBeCloseTo(at.profitPerUnit / 4.79, 6);
  });

  it("belowMin: Marge unter 25 % oder Gewinn unter 0", () => {
    const hoch = buildSortimentRow(article("Hoch", { ...base, currentVk: 20, ebaySalePrice: 19 }), "beobachten", DEFAULT_COST_SETTINGS, null).today!;
    expect(hoch.atSale!.belowMin).toBe(false);
    const knapp = buildSortimentRow(article("Knapp", { ...base, ebaySalePrice: 4.79 }), "beobachten", DEFAULT_COST_SETTINGS, null).today!;
    expect(knapp.atSale!.belowMin).toBe(knapp.atSale!.profitPerUnit < 0 || knapp.atSale!.marginPct < 0.25);
    const verlust = buildSortimentRow(article("Verlust", { ...base, ebaySalePrice: 2.5 }), "beobachten", DEFAULT_COST_SETTINGS, null).today!;
    expect(verlust.atSale!.profitPerUnit).toBeLessThan(0);
    expect(verlust.atSale!.belowMin).toBe(true);
  });

  it("windowsFixed wandert aus dem Aggregat in die Zeile", () => {
    expect(buildSortimentRow(article("F", { ...base, windowsFixed: true }), "beobachten", DEFAULT_COST_SETTINGS, null).windowsFixed).toBe(true);
    expect(buildSortimentRow(article("G", base), "beobachten", DEFAULT_COST_SETTINGS, null).windowsFixed).toBe(false);
  });
});

describe("Gewinn heute mit Regelbesteuerung (ab 2027)", () => {
  const base = { stock: 3, currentVk: 9.99, currentEk: 3, windows: { "365": agg({ qty: 6, revenue: 60 }) } };
  const klein = () => buildSortimentRow(article("Klein", base), "beobachten", DEFAULT_COST_SETTINGS, null).today!;
  const regel = () => buildSortimentRow(article("Regel", base), "beobachten", withUmsatzsteuer(DEFAULT_COST_SETTINGS, REGEL_UST), null).today!;
  it("Gewinn nach USt, Marge auf den Nettoumsatz, Break-even hoeher", () => {
    const k = klein();
    const r = regel();
    expect(r.profitPerUnit).toBeLessThan(k.profitPerUnit);
    expect(r.marginPct).toBeCloseTo(r.profitPerUnit / (9.99 / 1.19), 8);
    expect(k.marginPct).toBeCloseTo(k.profitPerUnit / 9.99, 8);
    // Break-even: bei genau diesem VK ist der Gewinn ohne Fixkosten 0
    const be = Math.round(r.breakEvenVk! * 10000) / 10000;
    const atBe = buildSortimentRow(article("BE", { ...base, currentVk: be }), "beobachten", withUmsatzsteuer(DEFAULT_COST_SETTINGS, REGEL_UST), null).today!;
    expect(atBe.profitPerUnit).toBeCloseTo(0, 1);
  });
  it("hoechster EK fuer 25 % Marge: bei diesem EK ist die Marge genau 25 %", () => {
    const r = regel();
    const mit = buildSortimentRow(article("Max", { ...base, currentEk: r.maxEk25! }), "beobachten", withUmsatzsteuer(DEFAULT_COST_SETTINGS, REGEL_UST), null).today!;
    expect(mit.marginPct).toBeCloseTo(0.25, 2);
  });
  it("ohne Regel unveraendert (maxEk25 wie bisher)", () => {
    const k = klein();
    const mit = buildSortimentRow(article("MaxK", { ...base, currentEk: k.maxEk25! }), "beobachten", DEFAULT_COST_SETTINGS, null).today!;
    expect(mit.marginPct).toBeCloseTo(0.25, 2);
  });
});
