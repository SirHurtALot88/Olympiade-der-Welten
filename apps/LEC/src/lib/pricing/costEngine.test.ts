import { describe, expect, it } from "vitest";
import { DEFAULT_COST_SETTINGS, withUmsatzsteuer } from "./costSettings";
import { REGEL_UST, ustAnteil } from "../tax/regime";
import {
  buyShippingShare,
  classifyPriceStatus,
  computeEbayFees,
  computeHk,
  computeMargin,
  computeMarketTargetRange,
  marketCapFactor,
  contributionMarginForPrice,
  computePriceCorridor,
  computeShopVolume,
  contributionMarginAt,
  ekBasis,
  ekNetto,
  fixedFeeShare,
  linearFeeModel,
  targetPriceForMargin,
  fixedCostPerUnit,
  fullCostMarginAt,
  registeredCostPerUnit,
  shippingPerUnit,
  packagingPerUnit,
  registeredRateBelowThreshold,
  totalFixedYearly,
  verlustgrenzeVk,
  type HkInput,
  type ShopVolume,
} from "./costEngine";

const S = DEFAULT_COST_SETTINGS;
/** Wie S, aber jede Bestellung hat nur EIN Stueck: der eBay-Festbetrag 0,45 € trifft dann ganz das Stueck (fuer die Handrechnungen mit 0,45 €). */
const S1 = { ...S, itemsPerOrder: 1 };

/** Chris' bestaetigte Betriebszahlen: ca. 3.400 Stueck/Jahr, davon (Annahme) 60 mit VK >= 30 EUR. */
const SHOP: ShopVolume = { units365d: 3400, unitsAtOrAboveThreshold: 60 };

/** Pflichtfelder der Eingabe, neutral (kein Shop, VK unbekannt). */
const NEUTRAL = { fixedCostPerUnit: 0, vk: null, shop: null } satisfies Pick<HkInput, "fixedCostPerUnit" | "vk" | "shop">;

describe("Defaults = Chris' bestaetigte Echtzahlen", () => {
  it("Fixkosten stehen als JAHRESwerte (Monatspreise x 12), nicht als Monatspreise", () => {
    expect(S.fixedYearlyEbayShop).toBe(95 * 12);
    expect(S.fixedYearlyBillbee).toBe(70 * 12);
    expect(S.fixedYearlyLexoffice).toBe(30 * 12);
    expect(S.fixedYearlyPackagingLicense).toBe(50);
    // Sammelfeld = Telekom 540 + AfA 199 + Beitraege 141 + Steuerberatung 16 + Zinsen 24 + Raumkosten 919
    expect(S.fixedYearlyOther).toBe(540 + 199 + 141 + 16 + 24 + 919);
  });

  it("Einkaufs-Versand wird zu 50 % einkalkuliert, Einschreiben ab 30 EUR mit 2,35 EUR und 100 Marken/Jahr", () => {
    expect(S.buyShippingShareFactor).toBe(0.5);
    expect(S.registeredCostPerShipment).toBe(2.35);
    expect(S.registeredThreshold).toBe(30);
    expect(S.registeredStampsPerYear).toBe(100);
  });
});

describe("buyShippingShare (Einkaufs-Versand je verkaufter Einheit)", () => {
  it("ohne Verkaufsvolumen: Rueckfall 1,15 EUR x 50 %", () => {
    expect(buyShippingShare({ shop: null }, S)).toBeCloseTo(1.15 * 0.5);
  });

  it("mit Kalkulation nach Volumen: 904 Einkaufsbestellungen x 1,15 EUR / 2.850 Stueck = 0,365 EUR (BETRIEBSZAHLEN.md)", () => {
    const V = { ...S, volumeBasedCosts: true };
    expect(buyShippingShare({ shop: { units365d: 2850, unitsAtOrAboveThreshold: 60 } }, V)).toBeCloseTo((904 * 1.15) / 2850, 8);
  });

  it("folgt dem Faktor: 100 % ergibt das volle Porto, 0 % nichts", () => {
    // Regression: vorher wurde das volle Bestellporto je verkaufter Einheit angesetzt.
    expect(buyShippingShare({ shop: null }, { ...S, buyShippingShareFactor: 1 })).toBeCloseTo(1.15);
    expect(buyShippingShare({ shop: null }, { ...S, buyShippingShareFactor: 0 })).toBe(0);
  });

  it("ein 3er-Pack zaehlt als EINE Einheit: computeHk setzt den Einkaufs-Versand fuer Pack und Einzelkarte gleich an", () => {
    const pack = computeHk({ ek: 1, kind: "pack", packSize: 3, ...NEUTRAL }, S);
    const single = computeHk({ ek: 1, kind: "single", ...NEUTRAL }, S);
    expect(pack.buyShipping).toBe(single.buyShipping);
  });
});

describe("fixedCostPerUnit (shopweit)", () => {
  it("summiert ALLE Fixkostenfelder (Abos + Verpackungslizenz + Sonstige) zu 4.229 EUR/Jahr", () => {
    expect(totalFixedYearly(S)).toBe(1140 + 840 + 360 + 50 + 1839);
    expect(totalFixedYearly(S)).toBe(4229);
  });

  it("teilt die Jahresfixkosten durch die SHOPWEITE verkaufte Stueckzahl/365T", () => {
    expect(fixedCostPerUnit(4229, S)).toBeCloseTo(1.0);
    expect(fixedCostPerUnit(2 * 4229, S)).toBeCloseTo(0.5);
    // Chris' Betriebszahl: ca. 3.400 Stueck -> ca. 1,24 EUR je Stueck (Abos allein: 2.390/3.400 = 0,70).
    expect(fixedCostPerUnit(3400, S)).toBeCloseTo(4229 / 3400, 5);
  });

  it("nimmt Verpackungslizenz und Sonstige mit auf (Regression: vierte Zeile fehlte)", () => {
    const nurAbos = { ...S, fixedYearlyPackagingLicense: 0, fixedYearlyOther: 0 };
    expect(fixedCostPerUnit(1000, S) - fixedCostPerUnit(1000, nurAbos)).toBeCloseTo((50 + 1839) / 1000, 6);
  });

  it("gibt 0 zurueck ohne verkaufte Stueck (Division durch 0 vermeiden)", () => {
    expect(fixedCostPerUnit(0, S)).toBe(0);
  });
});

describe("Einschreiben: Schwellenlogik", () => {
  it("r = max(0, S - N_T) x C / (N - N_T) fuer VK unter der Schwelle", () => {
    const r = registeredRateBelowThreshold(SHOP, S);
    expect(r).toBeCloseTo(((100 - 60) * 2.35) / (3400 - 60), 8);
    expect(registeredCostPerUnit(4.99, SHOP, S)).toBeCloseTo(r, 8);
  });

  it("eine Karte ab 30 EUR traegt die vollen 2,35 EUR (Schwelle inklusive)", () => {
    expect(registeredCostPerUnit(35, SHOP, S)).toBe(2.35);
    expect(registeredCostPerUnit(30, SHOP, S)).toBe(2.35);
    expect(registeredCostPerUnit(29.99, SHOP, S)).toBeLessThan(0.1);
  });

  it("die Marken werden vollstaendig verteilt: N_T x C + (N - N_T) x r = Marken x C", () => {
    const r = registeredRateBelowThreshold(SHOP, S);
    expect(60 * 2.35 + (3400 - 60) * r).toBeCloseTo(100 * 2.35, 6);
  });

  it("verbrauchen die Karten ab Schwelle schon alle Marken, bleibt unter der Schwelle 0", () => {
    expect(registeredRateBelowThreshold({ units365d: 3400, unitsAtOrAboveThreshold: 150 }, S)).toBe(0);
  });

  it("faellt ohne N_T auf den flachen Satz S x C / N zurueck", () => {
    const flat = (100 * 2.35) / 3400;
    expect(registeredRateBelowThreshold({ units365d: 3400, unitsAtOrAboveThreshold: null }, S)).toBeCloseTo(flat, 8);
    expect(registeredCostPerUnit(4.99, { units365d: 3400, unitsAtOrAboveThreshold: null }, S)).toBeCloseTo(flat, 8);
    // VK unbekannt -> ebenfalls der flache Durchschnitt
    expect(registeredCostPerUnit(null, SHOP, S)).toBeCloseTo(flat, 8);
  });

  it("ohne Shop-Daten gibt es unter der Schwelle nichts umzulegen, ab Schwelle gilt trotzdem 2,35", () => {
    expect(registeredCostPerUnit(4.99, null, S)).toBe(0);
    expect(registeredCostPerUnit(35, null, S)).toBe(2.35);
  });

  it("computeShopVolume zaehlt N und N_T aus Stueckzahl und Ø-VK", () => {
    const v = computeShopVolume(
      [
        { qty: 10, avgPrice: 5 },
        { qty: 2, avgPrice: 30 },
        { qty: 1, avgPrice: 45 },
        { qty: 0, avgPrice: 99 },
      ],
      S
    );
    expect(v).toEqual({ units365d: 13, unitsAtOrAboveThreshold: 3 });
  });
});

describe("computeHk", () => {
  it("baut die Selbstkosten HK fuer eine Einzelkarte unter der Schwelle auf", () => {
    const shopFixed = fixedCostPerUnit(3400, S);
    const hk = computeHk(
      { ek: 3.4, kind: "single", purchaseQty: 3, fixedCostPerUnit: shopFixed, vk: 4.99, shop: SHOP },
      S
    );
    const r = registeredRateBelowThreshold(SHOP, S);
    // 3.40 + 0.575 (Einkaufs-Versand 1,15 x 50 %) + 0.67 (Versand) + r (Einschreiben) + 0.053 + Fixkosten
    expect(hk.total).toBeCloseTo(3.4 + 0.575 + 0.67 + r + 0.053 + shopFixed, 5);
    expect(hk.registeredMail).toBeCloseTo(r, 8);
  });

  it("belastet eine 35-EUR-Karte mit dem vollen Einschreiben, eine 4,99er nicht (je Artikel, nicht pauschal)", () => {
    const base = { ek: 10, kind: "single" as const, purchaseQty: 3, fixedCostPerUnit: 0, shop: SHOP };
    const teuer = computeHk({ ...base, vk: 35 }, S);
    const guenstig = computeHk({ ...base, vk: 4.99 }, S);
    expect(teuer.registeredMail).toBe(2.35);
    expect(guenstig.registeredMail).toBeLessThan(0.1);
    // Regression: die alte Pauschale lieferte fuer beide dieselben 0,15.
    expect(teuer.registeredMail).not.toBeCloseTo(0.15, 2);
    expect(guenstig.registeredMail).not.toBeCloseTo(0.15, 2);
  });

  it("baut die Selbstkosten HK fuer einen 3er-Pack auf (Pack = eine Versandeinheit)", () => {
    const shopFixed = fixedCostPerUnit(4229 * 2, S); // 0.5 EUR/Stk, shopweit
    const hk = computeHk(
      { ek: 1.77, kind: "pack", packSize: 3, fixedCostPerUnit: shopFixed, vk: 4.5, shop: SHOP },
      S
    );
    const r = registeredRateBelowThreshold(SHOP, S);
    expect(hk.total).toBeCloseTo(1.77 + 1.15 * 0.5 + 0.5 + r + 0.062 + 0.5, 5);
  });

  it("belastet einen Nischen-Artikel mit wenigen eigenen Verkaeufen NICHT mit der vollen Shop-Fixkostenlast", () => {
    // Fixkosten duerfen nicht durch die eigene (kleine) Artikel-Stueckzahl geteilt werden, sondern durch die shopweite.
    const shopFixed = fixedCostPerUnit(3400, S);
    const nicheArticleSoldOnce = computeHk(
      { ek: 3.4, kind: "single", purchaseQty: 1, fixedCostPerUnit: shopFixed, vk: 6, shop: SHOP },
      S
    );
    expect(nicheArticleSoldOnce.fixedCostShare).toBeLessThan(1.3);
  });
});

describe("computeEbayFees: Festbetrag je BESTELLUNG (Sortiment F2), Anzeigen mit EINEM Satz", () => {
  it("Provision = (0,45 EUR / 1,5 Artikel je Bestellung) + VK x 11% x 1,19", () => {
    const fees = computeEbayFees(20, 0.09, S);
    expect(fees.commission).toBeCloseTo(0.45 / 1.5 + 20 * 0.11 * 1.19, 5);
  });

  it("mit einem Stueck je Bestellung trifft der ganze Festbetrag das Stueck", () => {
    expect(computeEbayFees(20, 0.09, S, { itemsPerOrder: 1 }).commission).toBeCloseTo(0.45 + 20 * 0.11 * 1.19, 5);
    expect(computeEbayFees(20, 0.09, S1).commission).toBeCloseTo(0.45 + 20 * 0.11 * 1.19, 5);
  });

  it("Karte 4,99 EUR, 10 % Anzeigen, Kleinunternehmer: 1,547 EUR statt 1,697 EUR je Stueck (0,15 EUR weniger, ca. 3 Margenpunkte)", () => {
    const neu = computeEbayFees(4.99, 0.1, S).total;
    const alt = computeEbayFees(4.99, 0.1, S1).total;
    expect(alt).toBeCloseTo(0.45 + 4.99 * 0.21 * 1.19, 8);
    expect(neu).toBeCloseTo(0.3 + 4.99 * 0.21 * 1.19, 8);
    expect(alt - neu).toBeCloseTo(0.15, 8);
    expect((alt - neu) / 4.99).toBeCloseTo(0.03, 2);
  });

  it("berechnet die Anzeigen-Gebuehr = VK x Ad-Rate x 1,19", () => {
    const fees = computeEbayFees(20, 0.1, S);
    expect(fees.adFee).toBeCloseTo(20 * 0.1 * 1.19, 5);
  });

  it("fixedFeeShare: 1 / Artikel je Bestellung, nie ueber 1", () => {
    expect(fixedFeeShare(S)).toBeCloseTo(1 / 1.5, 10);
    expect(fixedFeeShare({ ...S, itemsPerOrder: 0.4 })).toBe(1);
  });

  it("Aktion (4,9 % + 0,10 EUR je Bestellung) nur mit Zeitpunkt und nur bis zum Ende (31.03.2027 23:59:59 Berlin)", () => {
    const promo = { rate: 0.049, fixedPerOrder: 0.1, until: "2027-03-31" };
    const mit = computeEbayFees(4.99, 0.1, S, { promo, at: new Date("2026-12-05T10:00:00Z") });
    expect(mit.commission).toBeCloseTo((0.1 / 1.5 + 4.99 * 0.049) * 1.19, 8);
    expect(computeEbayFees(4.99, 0.1, S, { promo, at: new Date("2027-03-31T21:59:59Z") }).commission).toBeCloseTo(mit.commission, 8);
    const danach = computeEbayFees(4.99, 0.1, S, { promo, at: new Date("2027-03-31T22:00:00Z") });
    expect(danach.commission).toBeCloseTo(0.3 + 4.99 * 0.11 * 1.19, 8);
    // ohne Zeitpunkt oder ohne Aktion: normale Provision
    expect(computeEbayFees(4.99, 0.1, S, { promo }).commission).toBeCloseTo(0.3 + 4.99 * 0.11 * 1.19, 8);
  });
});

describe("computeMargin", () => {
  it("Gewinn = VK - VK-Kosten - HK, Gewinnmarge = Gewinn / VK", () => {
    const vk = 10;
    const hk = 4;
    const result = computeMargin(vk, hk, 0.09, S);
    const expectedFees = computeEbayFees(vk, 0.09, S).total;
    expect(result.profit).toBeCloseTo(vk - expectedFees - hk, 5);
    expect(result.marginPct).toBeCloseTo(result.profit / vk, 5);
  });
});

function corridorFor(ek: number, vk: number, shop: ShopVolume | null = SHOP) {
  const hk = computeHk(
    { ek, kind: "single", fixedCostPerUnit: fixedCostPerUnit(shop?.units365d ?? 0, S), vk, shop },
    S
  );
  return { hk, corridor: computePriceCorridor(hk, vk, S, { kind: "single", shop }) };
}

// Handrechnung (unabhaengig vom Code), Einzelkarte, EK 2,50, Shop 3.400 Stk/Jahr, 60 davon ab 30 €:
//   Einschreiben unter der Schwelle r = (100 - 60) x 2,35 / (3.400 - 60) = 0,02814
//   HK ohne Fixkosten = 2,50 + 0,575 (Einkaufs-Versand 1,15 x 50 %) + 0,67 + 0,053 + 0,02814 = 3,82614
//   Festgebuehr je Stueck = 0,45 / 1,5 Artikel je Bestellung = 0,30; EIN Anzeigensatz 9,2 %: Gebuehrensatz (0,11 + 0,092) x 1,19 = 0,24038
//   VK-MIN (25 %): (0,30 + 3,82614) / (1 - 0,24038 - 0,25) = 8,0965
//   VK-GUT (33 %): (0,30 + 3,82614) / (1 - 0,24038 - 0,33) = 9,6042
describe("computePriceCorridor: Zielspanne 25 % bis 33 % Deckungsbeitrag", () => {
  it("VK-MIN / VK-GUT = VK fuer 25 % / 33 % Marge vor Fixkosten (handgerechnet)", () => {
    const { corridor } = corridorFor(2.5, 10);
    expect(corridor.vkMin).toBeCloseTo(8.0965, 3);
    expect(corridor.vkGood).toBeCloseTo(9.6042, 3);
    expect(corridor.targetMargin).toBe(0.25);
  });

  it("die Marge an den Grenzen ist exakt 25 % bzw. 33 % (Gebuehren am Zielpreis, nicht am heutigen VK)", () => {
    const { corridor } = corridorFor(2.5, 10);
    const input = { ek: 2.5, kind: "single" as const, shop: SHOP };
    expect(contributionMarginForPrice(corridor.vkMin, input, S.adFeeRate, S)).toBeCloseTo(0.25, 6);
    expect(contributionMarginForPrice(corridor.vkGood, input, S.adFeeRate, S)).toBeCloseTo(0.33, 6);
  });

  it("haengt NICHT vom heutigen VK ab (frueher: Gebuehren zum aktuellen VK, ein zu niedriger Preis senkte sein eigenes MIN)", () => {
    expect(corridorFor(2.5, 3).corridor.vkMin).toBeCloseTo(corridorFor(2.5, 30).corridor.vkMin, 6);
  });

  it("enthaelt keine Fixkosten (Deckungsbeitrag): mit und ohne Fixkostenanteil dieselbe Spanne", () => {
    const hk = computeHk({ ek: 2.5, kind: "single", fixedCostPerUnit: 0, vk: 10, shop: SHOP }, S);
    const ohne = computePriceCorridor(hk, 10, S, { kind: "single", shop: SHOP });
    expect(ohne.vkMin).toBeCloseTo(corridorFor(2.5, 10).corridor.vkMin, 8);
  });

  it("Untergrenze 4,99 €: bei sehr niedrigem EK ist die Spanne die Untergrenze (Warenkorb-Fueller)", () => {
    const { corridor } = corridorFor(0.2, 4.99);
    expect(corridor.vkMin).toBe(4.99);
    expect(corridor.vkGood).toBe(4.99);
  });

  it("Einschreiben: ab Zielpreis 30 € traegt der Preis die vollen 2,35 € (iteriert bis konsistent)", () => {
    // EK 20: HK = 20 + 0,575 + 0,67 + 0,053 + 2,35 = 23,648 -> VK-MIN = (0,30 + 23,648) / 0,50962 = 46,99
    const { corridor } = corridorFor(20, 50);
    expect(corridor.vkMin).toBeCloseTo(46.992, 2);
  });

  it("Pack: eigener Versand/Verpackung, Einkaufs-Versand nur einmal", () => {
    const hk = computeHk({ ek: 1.5, kind: "pack", packSize: 3, fixedCostPerUnit: 0, vk: null, shop: null }, S);
    const c = computePriceCorridor(hk, 5.99, S, { kind: "pack", packSize: 3, shop: null });
    // HK = 1,50 + 0,575 + 0,50 + 0,062 = 2,637 -> (0,30 + 2,637) / 0,50962 = 5,763
    expect(c.vkMin).toBeCloseTo(5.763, 2);
  });
});

describe("Deckungsbeitrags-Grenze", () => {
  it("liegt unter VK-MIN und genau dort, wo der Gewinn VOR Fixkosten 0 ist", () => {
    const { corridor } = corridorFor(2.5, 10);
    expect(corridor.vkContribution).toBeLessThan(corridor.vkMin);
    const atLine = computeMargin(corridor.vkContribution, corridor.hkContribution, S.adFeeRate, S);
    expect(atLine.profit).toBeCloseTo(0, 6);
  });

  it("hkContribution ist HK minus Fixkostenanteil", () => {
    const { hk, corridor } = corridorFor(2.5, 10);
    expect(corridor.hkContribution).toBeCloseTo(hk.total - hk.fixedCostShare, 8);
  });

  it("Vollkosten-Marge liegt um den Fixkostenanteil/VK unter der Marge vor Fixkosten", () => {
    const { hk, corridor } = corridorFor(2.5, 10);
    expect(contributionMarginAt(10, corridor) - fullCostMarginAt(10, corridor)).toBeCloseTo(hk.fixedCostShare / 10, 8);
  });
});

describe("classifyPriceStatus", () => {
  it("in der Spanne = im Korridor, darueber = ueber_gut, darunter = unter_min", () => {
    const { corridor } = corridorFor(2.5, 10);
    expect(classifyPriceStatus((corridor.vkMin + corridor.vkGood) / 2, corridor)).toBe("im_korridor");
    expect(classifyPriceStatus(corridor.vkGood + 2, corridor)).toBe("ueber_gut");
    expect(classifyPriceStatus(corridor.vkMin - 2, corridor)).toBe("unter_min");
  });

  it("3 % Toleranz an beiden Grenzen (x,99-Rundung)", () => {
    const { corridor } = corridorFor(2.5, 10);
    expect(classifyPriceStatus(corridor.vkMin * 0.98, corridor)).toBe("im_korridor");
    expect(classifyPriceStatus(corridor.vkMin * 0.95, corridor)).toBe("unter_min");
    expect(classifyPriceStatus(corridor.vkGood * 1.02, corridor)).toBe("im_korridor");
    expect(classifyPriceStatus(corridor.vkGood * 1.05, corridor)).toBe("ueber_gut");
  });

  it("EK 0,95 / VK 4,99: knapp unter VK-MIN (5,06 €), aber innerhalb der Toleranz -> im Korridor (frueher Dauer-Alarm 'Ziel unerreichbar')", () => {
    // (0,30 + 0,95 + 0,575 + 0,67 + 0,053 + 0,02814) / 0,50962 = 5,0550
    const { corridor } = corridorFor(0.95, 4.99);
    expect(corridor.vkMin).toBeCloseTo(5.055, 3);
    expect(classifyPriceStatus(4.99, corridor)).toBe("im_korridor");
  });

  it("unter der Deckungsbeitrags-Grenze (echter Verlust) bleibt unter_min", () => {
    const { corridor } = corridorFor(8, 6);
    expect(6).toBeLessThan(corridor.vkContribution);
    expect(classifyPriceStatus(6, corridor)).toBe("unter_min");
  });
});

// Marktdeckel (Chris, 13.10.): teure Karten gehen selten ueber das 1,5-fache vom Marktwert.
// Handrechnung, Einzelkarte, kein Shop-Volumen (Einschreiben nur ab VK 30 €):
//   Basiskosten ohne EK = 0,575 + 0,67 + 0,053 = 1,298, Festgebuehr je Stueck 0,45 / 1,5 = 0,30, Gebuehrensatz 0,24038 (Anzeigen 9,2 %)
describe("Marktdeckel fuer teure Karten", () => {
  const ctx = { kind: "single" as const, shop: null };

  it("Faktor: bis 5 € kein Deckel, ab 40 € 1,5-fach, dazwischen linear von 3,2 auf 1,5", () => {
    expect(marketCapFactor(5)).toBeNull();
    expect(marketCapFactor(40)).toBe(1.5);
    expect(marketCapFactor(200)).toBe(1.5);
    expect(marketCapFactor(22.5)).toBeCloseTo(2.35, 6); // Mitte: 3,2 - 1,7 x 0,5
  });

  it("billige Karte (Marktwert 2 €): unveraendert 25-33 %-Regel, kein Deckel", () => {
    const r = computeMarketTargetRange(2, ctx, S);
    expect(r.min).toBeCloseTo(7.0602, 3);
    expect(r.opt).toBeCloseTo(8.3748, 3);
    expect(r.capped).toBe(false);
    expect(r.marginReachable).toBe(true);
  });

  it("Marktwert 10 €: Deckel 29,57 € liegt ueber beiden Marge-Preisen (22,76 € / 27,00 €) -> keine Begrenzung", () => {
    const r = computeMarketTargetRange(10, ctx, S);
    expect(r.min).toBeCloseTo((0.3 + 10 + 1.298) / 0.50962, 3);
    expect(r.opt).toBeCloseTo((0.3 + 10 + 1.298) / 0.42962, 2);
    expect(r.capped).toBe(false);
  });

  it("Marktwert 20 €: 25 % erreichbar (46,99 € inkl. Einschreiben 2,35 € ab 30 €), 33 % liegt ueber dem Deckel 49,43 € -> begrenzt", () => {
    // (0,30 + 20 + 1,298 + 2,35) / 0,50962 = 46,992
    const r = computeMarketTargetRange(20, ctx, S);
    expect(r.min).toBeCloseTo(46.992, 2);
    // Deckel 49,43 € waere nur 5,2 % ueber dem 25-%-Preis -> Mindestbreite 6 %: 46,992 x 1,06 = 49,811
    expect(r.opt).toBeCloseTo(49.811, 2);
    expect(r.capped).toBe(true);
    expect(r.marginReachable).toBe(true);
  });

  it("Dominus-Funke (Marktwert 47,83 €): 25 % ist nicht erreichbar, Verkaufszone 59,79-71,75 € — 69,99 € ist ein guter Preis", () => {
    const r = computeMarketTargetRange(47.83, ctx, S);
    expect(r.opt).toBeCloseTo(71.745, 3);
    expect(r.min).toBeCloseTo(59.7875, 3);
    expect(r.marginReachable).toBe(false);
    expect(69.99).toBeGreaterThanOrEqual(r.min);
    expect(69.99).toBeLessThanOrEqual(r.opt);
  });

  it("Phara (Marktwert 121,47 €): Verkaufszone 151,84-182,21 €; 229,99 € liegt klar darueber", () => {
    const r = computeMarketTargetRange(121.47, ctx, S);
    expect(r.opt).toBeCloseTo(182.205, 3);
    expect(r.min).toBeCloseTo(151.8375, 3);
    expect(229.99).toBeGreaterThan(r.opt * 1.03);
  });

  it("die Spanne bricht am Uebergang nicht zusammen (mindestens 6 % Breite)", () => {
    for (const m of [26, 27, 27.67, 28, 29]) {
      const r = computeMarketTargetRange(m, ctx, S);
      expect(r.opt).toBeGreaterThanOrEqual(r.min * 1.0599);
    }
  });
});

describe("Kosten nach Volumen (volumeBasedCosts, 14.11.2026)", () => {
  const V = { ...S, volumeBasedCosts: true };
  const shop = { units365d: 2850, unitsAtOrAboveThreshold: 60 };
  it("Versand: Ø Porto je Sendung / Artikel je Bestellung, Pack bleibt fest", () => {
    const avg = 0.95 * 0.85 + 1.1 * 0.15;
    expect(shippingPerUnit("single", V)).toBeCloseTo(avg / 1.5, 8);
    expect(shippingPerUnit("pack", V)).toBe(S.shippingPack);
    expect(shippingPerUnit("single", S)).toBe(S.shippingSingle); // alter Modus
  });
  it("Verpackung: Jahreskosten / verkaufte Stueck; ohne Volumen der alte Wert", () => {
    expect(packagingPerUnit("single", shop, V)).toBeCloseTo(217 / 2850, 8);
    expect(packagingPerUnit("pack", shop, V)).toBeCloseTo((217 / 2850) * (S.packagingPack / S.packagingSingle), 8);
    expect(packagingPerUnit("single", null, V)).toBe(S.packagingSingle);
    expect(packagingPerUnit("single", shop, S)).toBe(S.packagingSingle);
  });
  it("Einkaufs-Versand: Porto aller Einkaufsbestellungen / verkaufte Stueck", () => {
    expect(buyShippingShare({ shop }, V)).toBeCloseTo((904 * 1.15) / 2850, 8);
    expect(buyShippingShare({ shop: null }, V)).toBeCloseTo(1.15 * 0.5, 8); // ohne Volumen alte Regel
  });
  it("HK nutzt die neuen Saetze", () => {
    const hk = computeHk({ ek: 2, kind: "single", fixedCostPerUnit: 0, vk: 5, shop }, V);
    expect(hk.shipping).toBeCloseTo(shippingPerUnit("single", V), 8);
    expect(hk.packaging).toBeCloseTo(217 / 2850, 8);
    expect(hk.buyShipping).toBeCloseTo((904 * 1.15) / 2850, 8);
  });
});

describe("Regelbesteuerung ab 2027 (settings.umsatzsteuer gesetzt)", () => {
  // Handrechnungen mit einem Stueck je Bestellung (Festbetrag 0,45 € ganz am Stueck): S1.
  const U = withUmsatzsteuer(S1, REGEL_UST);
  const A = ustAnteil(REGEL_UST); // 19/119
  const NF = 1 / 1.19;

  /*
   * Beispielrechnung (Karte 4,99 EUR, EK 1,00 EUR, Anzeigen 10 %, alte Festwerte, ohne Shop-Volumen):
   *   USt            = 4,99 x 19/119                        = 0,7967
   *   Provision      = 0,45 / 1,19 + 4,99 x 11 %            = 0,3782 + 0,5489 = 0,9271
   *   Anzeigen       = 4,99 x 10 %                          = 0,4990   (Gebuehren netto = 1,4261)
   *   EK netto       = 1,00 x (1 - 50 % x 19/119)           = 0,9202
   *   Einkaufs-Porto = 1,15 x 50 %                          = 0,5750   (keine USt)
   *   Versand        = 0,67 (Briefmarke, keine USt)
   *   Verpackung     = 0,053 / 1,19                         = 0,0445
   *   HK netto       = 2,2097
   *   Gewinn         = 4,99 - 1,4261 - 0,7967 - 2,2097      = 0,5575
   *   Marge          = 0,5575 / (4,99 / 1,19 = 4,1933)      = 13,3 %
   * Zum Vergleich Kleinunternehmer (brutto): Gebuehren 1,6969, HK 2,2980, Gewinn 0,9951, Marge 19,9 %.
   */
  it("ohne Regel bleibt alles wie bisher (Gegenprobe, Brutto-Modell)", () => {
    const hk = computeHk({ ek: 1, kind: "single", fixedCostPerUnit: 0, vk: 4.99, shop: null }, S1);
    const m = computeMargin(4.99, hk.total, 0.1, S1);
    expect(m.ust).toBe(0);
    expect(hk.ekVorsteuer).toBeUndefined();
    expect(m.ebayFees.total).toBeCloseTo(0.45 + 4.99 * 0.11 * 1.19 + 4.99 * 0.1 * 1.19, 8);
    expect(m.marginPct).toBeCloseTo(m.profit / 4.99, 10);
    expect(m.marginPct).toBeCloseTo(0.199, 2);
  });

  it("computeHk: EK ohne Vorsteuer des Rechnungsanteils, Verpackung netto, Porto unveraendert", () => {
    const hk = computeHk({ ek: 1, kind: "single", fixedCostPerUnit: 0, vk: 4.99, shop: null }, U);
    expect(hk.ek).toBeCloseTo(1 - 0.5 * A, 10);
    expect(hk.ekVorsteuer).toBeCloseTo(0.5 * A, 10);
    expect(hk.ek + hk.ekVorsteuer!).toBeCloseTo(1, 10);
    expect(hk.buyShipping).toBeCloseTo(0.575, 10);
    expect(hk.shipping).toBeCloseTo(0.67, 10);
    expect(hk.registeredMail).toBe(0);
    expect(hk.packaging).toBeCloseTo(0.053 / 1.19, 10);
    expect(hk.total).toBeCloseTo(2.2097, 3);
    expect(ekNetto(10, U)).toBeCloseTo(10 - 5 * A, 10);
    expect(ekNetto(10, S)).toBe(10);
  });

  it("computeEbayFees: netto, ohne USt-Aufschlag; USt steht NICHT in total", () => {
    const f = computeEbayFees(4.99, 0.1, U);
    expect(f.commission).toBeCloseTo(0.45 / 1.19 + 4.99 * 0.11, 10);
    expect(f.adFee).toBeCloseTo(0.499, 10);
    expect(f.total).toBeCloseTo(1.4261, 3);
  });

  it("computeMargin: eigener Posten ust, Gewinn nach USt, Marge auf den Nettoumsatz", () => {
    const hk = computeHk({ ek: 1, kind: "single", fixedCostPerUnit: 0, vk: 4.99, shop: null }, U);
    const m = computeMargin(4.99, hk.total, 0.1, U);
    expect(m.ust).toBeCloseTo(4.99 * A, 10);
    expect(m.ust).toBeCloseTo(0.7967, 3);
    expect(m.profit).toBeCloseTo(4.99 - m.ebayFees.total - m.ust - hk.total, 10);
    expect(m.profit).toBeCloseTo(0.5575, 3);
    expect(m.marginPct).toBeCloseTo(m.profit / (4.99 * NF), 10);
    expect(m.marginPct).toBeCloseTo(0.133, 3);
  });

  it("fixedCostPerUnit / totalFixedYearly: Abos und Lizenz netto, Sonstige unveraendert", () => {
    const abos = 1140 + 840 + 360 + 50;
    expect(totalFixedYearly(U)).toBeCloseTo(abos / 1.19 + 1839, 8);
    expect(totalFixedYearly(S)).toBe(abos + 1839);
    expect(fixedCostPerUnit(3000, U)).toBeCloseTo((abos / 1.19 + 1839) / 3000, 10);
    expect(fixedCostPerUnit(3000, U)).toBeLessThan(fixedCostPerUnit(3000, S));
  });

  it("linearFeeModel: feeRate enthaelt den USt-Anteil, feeFixed ist netto", () => {
    const k = linearFeeModel(S1, 0.1);
    expect(k.feeFixed).toBe(0.45);
    expect(k.feeRate).toBeCloseTo(0.21 * 1.19, 10);
    expect(linearFeeModel(S, 0.1).feeFixed).toBeCloseTo(0.45 / 1.5, 10); // Festbetrag je Bestellung / Artikel je Bestellung
    const r = linearFeeModel(U, 0.1);
    expect(r.feeFixed).toBeCloseTo(0.45 / 1.19, 10);
    expect(r.feeRate).toBeCloseTo(0.21 + A, 10);
  });

  it("targetPriceForMargin: Gegenprobe, die Marge am Zielpreis ist genau m (Marge vor Fixkosten, auf Nettoumsatz)", () => {
    const input = { ek: 3, kind: "single" as const, shop: null };
    for (const m of [0.25, 0.33]) {
      const vk = targetPriceForMargin(input, m, 0.1, U)!;
      expect(vk).toBeGreaterThan(0);
      expect(contributionMarginForPrice(vk, input, 0.1, U)).toBeCloseTo(m, 3);
      // Gegenprobe ueber computeMargin (ohne Fixkosten im HK)
      const hk = computeHk({ ...input, fixedCostPerUnit: 0, vk }, U);
      expect(computeMargin(vk, hk.total, 0.1, U).marginPct).toBeCloseTo(m, 3);
    }
    // Netto-Marge verlangt einen hoeheren VK als dieselbe Marge im Brutto-Modell
    expect(targetPriceForMargin(input, 0.25, 0.1, U)!).toBeGreaterThan(targetPriceForMargin(input, 0.25, 0.1, S1)!);
  });

  it("targetPriceForMargin: null, wenn Gebuehren + USt + Marge den VK uebersteigen", () => {
    expect(targetPriceForMargin({ ek: 1, kind: "single", shop: null }, 0.9, 0.1, U)).toBeNull();
  });

  it("Preis-Korridor: contributionMarginAt/fullCostMarginAt passen zu computeMargin und zum Zielpreis", () => {
    const shop: ShopVolume = { units365d: 3000, unitsAtOrAboveThreshold: 50 };
    const ctx = { kind: "single" as const, shop };
    const hk = computeHk({ ek: 3, kind: "single", fixedCostPerUnit: fixedCostPerUnit(3000, U), vk: 9.99, shop }, U);
    const c = computePriceCorridor(hk, 9.99, U, ctx);
    expect(c.netFactor).toBeCloseTo(NF, 12);
    expect(c.feeRate).toBeCloseTo(0.11 + U.adFeeRate + A, 10);
    // Vollkosten-Marge des Korridors = computeMargin im selben Modell
    const m = computeMargin(9.99, hk.total, U.adFeeRate, U);
    expect(fullCostMarginAt(9.99, c)).toBeCloseTo(m.marginPct, 10);
    // Deckungsbeitrag: genau 25 % am VK-MIN bzw. 33 % am VK-GUT (gleicher Anzeigen-Satz, VK unter der Einschreiben-Schwelle, nicht auf 4,99 gedeckelt)
    const G = withUmsatzsteuer({ ...S, adFeeRate: 0.1 }, REGEL_UST);
    const hk3 = computeHk({ ek: 3, kind: "single", fixedCostPerUnit: 0, vk: 10, shop }, G);
    const wide = computePriceCorridor(hk3, 10, G, ctx);
    expect(wide.vkMin).toBeGreaterThan(5);
    expect(wide.vkGood).toBeLessThan(30);
    expect(contributionMarginAt(wide.vkMin, wide)).toBeCloseTo(0.25, 3);
    expect(contributionMarginAt(wide.vkGood, wide)).toBeCloseTo(0.33, 3);
    // vkContribution: Gewinn vor Fixkosten = 0
    expect(contributionMarginAt(wide.vkContribution, wide)).toBeCloseTo(0, 8);
    // EK im Korridor ist der Brutto-EK (nicht doppelt netto gerechnet)
    expect(wide.vkMin).toBeCloseTo(targetPriceForMargin({ ek: 3, kind: "single", shop }, 0.25, 0.1, G)!, 8);
  });

  it("Ohne Regel liefert der Korridor netFactor 1 und die alten Werte", () => {
    const hk = computeHk({ ek: 3, kind: "single", fixedCostPerUnit: 0, vk: 9.99, shop: null }, S);
    const c = computePriceCorridor(hk, 9.99, S, { kind: "single", shop: null });
    expect(c.netFactor).toBe(1);
    expect(c.feeFixed).toBeCloseTo(0.45 / 1.5, 12);
    expect(c.feeRate).toBeCloseTo((0.11 + S.adFeeRate) * 1.19, 12);
  });
});

describe("verlustgrenzeVk: EINE Verlustgrenze (Sortiment F8)", () => {
  it("ekBasis: aktueller EK vor realisiertem, ohne EK null", () => {
    expect(ekBasis(1.2, 2)).toBe(1.2);
    expect(ekBasis(null, 2)).toBe(2);
    expect(ekBasis(0, 0)).toBeNull();
    expect(ekBasis(undefined, undefined)).toBeNull();
  });

  it("der Gewinn vor Fixkosten ist an der Grenze genau 0 (Kleinunternehmer und Regelbesteuerung)", () => {
    for (const set of [S, withUmsatzsteuer(S, REGEL_UST)]) {
      const vk = verlustgrenzeVk({ currentEk: 2.5, realisedEk: 9, kind: "single", shop: SHOP }, set)!;
      const hk = computeHk({ ek: 2.5, kind: "single", fixedCostPerUnit: 0, vk, shop: SHOP }, set);
      expect(computeMargin(vk, hk.total, set.adFeeRate, set).profit).toBeCloseTo(0, 6);
    }
  });

  it("Handrechnung Kleinunternehmer, EK 2,50: (0,30 + 3,82614) / (1 - 0,24038) = 5,432", () => {
    expect(verlustgrenzeVk({ currentEk: 2.5, kind: "single", shop: SHOP }, S)).toBeCloseTo(5.4321, 3);
  });

  it("nimmt den aktuellen EK, nur ohne ihn den realisierten; ohne EK null", () => {
    const mitCurrent = verlustgrenzeVk({ currentEk: 2.5, realisedEk: 1, kind: "single", shop: SHOP }, S)!;
    expect(mitCurrent).toBeCloseTo(verlustgrenzeVk({ currentEk: 2.5, kind: "single", shop: SHOP }, S)!, 10);
    expect(verlustgrenzeVk({ realisedEk: 2.5, kind: "single", shop: SHOP }, S)).toBeCloseTo(mitCurrent, 10);
    expect(verlustgrenzeVk({ kind: "single", shop: SHOP }, S)).toBeNull();
  });

  it("Anzeigensatz je Angebot geht vor dem globalen Satz; Fixkosten machen die Grenze hoeher", () => {
    const base = verlustgrenzeVk({ currentEk: 2.5, kind: "single", shop: SHOP }, S)!;
    expect(verlustgrenzeVk({ currentEk: 2.5, kind: "single", shop: SHOP, adRate: 0.05 }, S)!).toBeLessThan(base);
    expect(verlustgrenzeVk({ currentEk: 2.5, kind: "single", shop: SHOP, fixedCostPerUnit: 1.24 }, S)!).toBeGreaterThan(base);
  });
});
