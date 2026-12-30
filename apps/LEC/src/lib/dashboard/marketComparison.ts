import type { ArticleAggregate } from "./viewModel";
import { conditionFactor, conditionOf, type CardCondition } from "../market/condition";
import { dynamicMargin, roundToStep99 } from "../pricing/dynamicVk";
import { applyStaleDiscount, staleBasisTage, staleDiscountPct } from "../pricing/staleDecay";
import type { CostSettingsValues } from "../pricing/costSettings";
import {
  computeHk,
  computePriceCorridor,
  computeMarketTargetRange,
  marketCapFactor,
  targetPriceForMargin,
  type MarketTargetRange,
  contributionMarginForPrice,
  ekBasis,
  fixedCostPerUnit,
  verlustgrenzeVk,
  type ShopVolume,
  type TargetRange,
} from "../pricing/costEngine";
import { activeOverride } from "../market/marketCheck";
import { classifyAgainstRange, type MarketStatus } from "../pricing/marketPrice";

/**
 * EINE Verlustgrenze je Artikel (F8): der VK, bei dem der Gewinn vor Fixkosten 0 ist, mit dem EK "current vor realisiert" und dem einen Anzeigensatz.
 * Sortiment-Korridor, "Niedrigster Preis ohne Verlust", Ladenhueter-Untergrenze und dynamischer VK lesen alle diese Funktion. `null` ohne EK.
 */
export function verlustgrenzeOf(a: Pick<ArticleAggregate, "currentEk" | "packQty" | "windows">, costSettings: CostSettingsValues, shop: ShopVolume | null): number | null {
  const ref = a.windows["365"] ?? a.windows.all;
  const realisedEk = ref && ref.qty > 0 ? ref.ek / ref.qty : 0;
  return verlustgrenzeVk({ currentEk: a.currentEk, realisedEk, kind: a.packQty > 1 ? "pack" : "single", packSize: a.packQty, shop }, costSettings);
}

/** Minimaler Auszug eines MarketPrice-Datensatzes, den die Vergleichs-Zeile braucht. */
export interface LatestQuote {
  priceFrom: number | null;
  priceTrend: number | null;
  priceAvg30: number | null;
  priceAvg7: number | null;
  priceAvg1: number | null;
  available: number | null;
  fetchedAt: Date;
  /** "eindeutig" | "mehrdeutig" bei automatischen Werten, null bei alten manuellen. */
  matchQuality?: string | null;
  /** Mehrdeutig: Trend der billigsten/teuersten Variante (je Karte). */
  priceMin?: number | null;
  priceMax?: number | null;
  variants?: number | null;
  /** Wie der Marktwert zugeordnet wurde: "seltenheit" | "einzige_variante" (eindeutig). */
  how?: string | null;
  /** Set-Code, nach dem der Marktwert gesucht wurde, wenn er vom Code im Titel abweicht (Name gilt). */
  usedCode?: string | null;
  /** Cardmarket-Direktpfad der zugeordneten Version (aus dem Marktabgleich). */
  cmPfad?: string | null;
  /** Zuordnung nicht eindeutig belegt (Mittelwert mehrerer Drucke, v-Nummer, Rang-Rückfall): kein Preisvorschlag darauf. */
  unsicher?: boolean;
}

/**
 * Marktwert des ARTIKELS aus dem Datensatz: Cardmarket-Preise gelten je Karte, der VK je Artikel (3er-Pack = 3 Karten).
 * Mittelwert aus Trend, Ø 1, Ø 7, Ø 30 Tage und deinem EK, der DOPPELT zählt: Ø EK aus den Verkäufen, sonst der letzte EK.
 * Das günstigste Angebot („ab“) zählt NICHT mehr (Chris 09.12.2026: „lass den ab-Preis mal weg, dafür EK doppelt gewichtet“): Die Preisliste
 * kennt nur das günstigste Angebot über alle Länder, Sprachen und Zustände (Ra: 8,99 € gegen 17,50 € ab in Deutsch/NM) und zog den MW zu tief.
 * Fehlen Werte, zählen die vorhandenen. Null bei mehrdeutiger Seltenheit (dann gibt es nur `marketRangeOf`) oder ohne Preis.
 */
/** Der EK (Ø EK aus den Verkäufen, sonst der letzte EK) zählt doppelt im Marktwert (Chris 23.11., ohne „ab“ seit 09.12.2026). */
export const EK_WEIGHT = 2;

export function marketValueOf(quote: LatestQuote, packQty: number, lastEk?: number | null, factor = 1, avgEk?: number | null): number | null {
  if (quote.matchQuality === "mehrdeutig") return null;
  const pack = Math.max(1, packQty);
  const cardParts = [quote.priceTrend, quote.priceAvg1, quote.priceAvg7, quote.priceAvg30].filter((v): v is number => v != null && v > 0);
  if (cardParts.length === 0) return null;
  // Je Artikel (Karte x Pack-Menge); Zustandsabschlag (EX/GD/LP/PL/Poor) nur auf die Cardmarket-Preise: sie gelten fuer NM, der EK ist ein echter Betrag.
  const parts = cardParts.map((v) => v * pack * factor);
  const ek = avgEk != null && avgEk > 0 ? avgEk : lastEk != null && lastEk > 0 ? lastEk : null;
  if (ek != null) for (let i = 0; i < EK_WEIGHT; i++) parts.push(ek);
  return parts.reduce((s, v) => s + v, 0) / parts.length;
}

/** Zeitraum des frischen Nachfrage-Beweises: ein Verkauf in so vielen Tagen zu (fast) dem heutigen VK reicht. */
export const RECENT_PROOF_DAYS = 14 as const;

export function marketRangeOf(quote: LatestQuote, packQty: number, factor = 1): { min: number; max: number; variants: number } | null {
  if (quote.matchQuality !== "mehrdeutig" || quote.priceMin == null || quote.priceMax == null) return null;
  const pack = Math.max(1, packQty);
  return { min: quote.priceMin * pack * factor, max: quote.priceMax * pack * factor, variants: quote.variants ?? 0 };
}

export interface MarketComparisonRow {
  articleId: string;
  nameRaw: string;
  setCode: string | null;
  packQty: number;
  /** Eigener VK -- aktueller Listen-VK, sonst realisierter Ø-VK (KONZEPT-Methodik). */
  ownVk: number;
  /** Realisierter EK/Stk (Referenz-Periode). */
  ek: number;
  corridor: { min: number; good: number; contribution: number };
  /** Cardmarket-Werte JE KARTE, wie in der Preisliste. */
  marketFrom: number | null;
  marketTrend: number | null;
  /** Marktwert des ARTIKELS = Mittelwert aus Trend, Ø 1, 7, 30 Tage (x Pack-Menge) und letztem EK. Null wenn mehrdeutig. */
  marketValue: number | null;
  /** Marktwert allein aus der Preisliste (auch wenn ein Handwert gilt). */
  listValue: number | null;
  /** Mehrdeutig: Spanne des Artikel-Marktwerts (billigste..teuerste Variante, x Pack). */
  marketRange: { min: number; max: number; variants: number } | null;
  /**
   * Zielspanne des VK bei heutigem Marktwert als EK + Einkaufs-Versand: 25 % (min) bis
   * 33 % (opt) Deckungsbeitrags-Marge, mindestens 4,99 €. Bei mehrdeutiger Seltenheit
   * spannt sie alle Varianten auf (billigste min .. teuerste opt).
   */
  targetMin: number | null;
  targetOpt: number | null;
  /** Dynamischer empfohlener VK (siehe dynamicVk.ts) und seine Begruendung; null ohne Marktwert. Laeuft parallel zur festen Spanne. */
  dynamicVk: number | null;
  dynamicNote: string | null;
  /** Zustand aus dem Titel und Anteil vom NM-Preis, mit dem der Marktwert gerechnet ist (NM = 1). */
  condition: CardCondition;
  conditionFactor: number;
  /** Ladenhüter-Abschlag auf targetMin/targetOpt (0..0,3), 0 = keiner; daysSinceSale = Tage seit dem letzten Verkauf. */
  staleDiscount: number;
  /** Tage, nach denen der Abschlag gerechnet ist: seit dem letzten Verkauf, bei nie verkauften Karten seit dem Einstellen (`staleSeitEinstellen`). */
  staleTage?: number | null;
  staleSeitEinstellen?: boolean;
  daysSinceSale: number | null;
  /** Der Marktdeckel (teure Karten: selten mehr als 1,5-fach) hat die Spanne begrenzt. */
  capped: boolean;
  /** Nein = die 25-%-Marge ist bei realistischem Preis nicht erreichbar; der Markt gibt nicht mehr her. */
  marginReachable: boolean;
  /** Deckungsbeitrags-Marge, die der heutige VK braeuchte, wenn die Karte zum Marktwert nachgekauft wird. */
  marginAtMarket: number | null;
  /** Deckungsbeitrags-Marge des heutigen VK mit dem tatsaechlichen EK (null ohne EK). */
  marginAtOwnEk: number | null;
  /** Letzter Einkaufspreis je Stueck (Billbee-Artikelstamm, sonst realisierter EK), null ohne EK. */
  lastEk: number | null;
  /** Deckungsbeitrags-Marge des heutigen VK mit dem letzten Einkaufspreis. */
  marginAtLastEk: number | null;
  /** Der Artikel hat sich zu (fast) diesem VK bereits mehrfach verkauft: der Markt nimmt den Preis. */
  provenByDemand: boolean;
  soldAtVk: { qty: number; avg: number; days: 14 | 90 | 365 } | null;
  /** Eigener EK deutlich (>50 %) ueber dem Marktwert: teuer eingekauft oder Markt gefallen. */
  ekAboveMarket: boolean;
  matchQuality: string | null;
  /** Zuordnung des Marktwerts: "seltenheit" (ueber die Seltenheit im Titel), "einzige_variante", sonst null. */
  how: string | null;
  /** Abstand zur naechsten Spannengrenze: unter min negativ, ueber opt positiv, in der Spanne 0. Null ohne Marktwert. */
  deltaPercent: number | null;
  status: MarketStatus;
  fetchedAt: Date;
  /** > 30 Tage alt. */
  stale: boolean;
  /** Ø EK aus den Verkäufen (Referenz-Fenster), null ohne Verkauf; zählt doppelt im Marktwert. */
  avgEk: number | null;
}

const STALE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Baut die Marktpreis-Vergleichszeile eines Artikels (PAGES_CONCEPT §3):
 * eigener VK/EK vs. Cardmarket-Angaben, EK-Ableitung, Ampel-Status.
 */
export function buildMarketComparisonRow(
  a: ArticleAggregate,
  quote: LatestQuote,
  costSettings: CostSettingsValues,
  shop: ShopVolume | null
): MarketComparisonRow {
  const referenceAgg = a.windows["365"] ?? a.windows.all;
  const avgVkRealized = referenceAgg && referenceAgg.qty > 0 ? referenceAgg.avgPrice : 0;
  const realizedEk = referenceAgg && referenceAgg.qty > 0 ? referenceAgg.ek / referenceAgg.qty : 0;
  // EINE EK-Basis fuer jede Verlustrechnung (F1): der aktuelle Stamm-EK vor dem realisierten Durchschnitts-EK.
  const ek = ekBasis(a.currentEk, realizedEk) ?? 0;
  const ownVk = a.currentVk && a.currentVk > 0 ? a.currentVk : avgVkRealized;
  const pack = Math.max(1, a.packQty);

  // Gleiche Kostenbasis wie das Sortiment (buildSortimentRow): shopweite Fixkosten + VK-abhaengiges Einschreiben.
  const hk = computeHk(
    {
      ek,
      kind: a.packQty > 1 ? "pack" : "single",
      packSize: a.packQty,
      fixedCostPerUnit: fixedCostPerUnit(shop?.units365d ?? 0, costSettings),
      vk: ownVk > 0 ? ownVk : null,
      shop,
    },
    costSettings
  );
  const kind = a.packQty > 1 ? "pack" : "single";
  const corridor = computePriceCorridor(hk, ownVk || hk.total, costSettings, { kind, packSize: a.packQty, shop });
  // EINE Verlustgrenze (F8): dieselbe Funktion wie in der Sortiment-Zeile; ohne EK 0 (keine Grenze bekannt).
  const verlustgrenze = verlustgrenzeOf(a, costSettings, shop) ?? 0;

  // Cardmarket-Preise gelten je Karte, der VK je Artikel (3er-Pack = 3 Karten).
  const condition = conditionOf(a.nameRaw);
  const condFactor = conditionFactor(a.nameRaw);
  // Marktwert von Hand (90 Tage) geht vor der Preisliste (Chris, 30.11., Dauer 02.12.).
  const override = activeOverride(a.marketOverride, a.marketOverrideAt);
  const listValue = marketValueOf(quote, pack, a.currentEk, condFactor, realizedEk > 0 ? realizedEk : null);
  const marketValue = override ? override.value : listValue;
  const marketRange = marketRangeOf(quote, pack, condFactor);

  const rangeFor = (marketPerUnit: number): MarketTargetRange =>
    computeMarketTargetRange(marketPerUnit, { kind, packSize: a.packQty, shop }, costSettings);

  let target: TargetRange | null = null;
  let capped = false;
  let marginReachable = true;
  let status: MarketStatus = "im_korridor";
  if (marketValue !== null) {
    const r = rangeFor(marketValue);
    target = r;
    capped = r.capped;
    marginReachable = r.marginReachable;
    status = classifyAgainstRange(ownVk, target);
  } else if (marketRange) {
    // Mehrdeutig: nur werten, wenn das Urteil fuer JEDE Variante gilt — zu guenstig
    // selbst gegen die billigste, zu teuer selbst gegen die teuerste. Sonst keine Ampel.
    const lo = rangeFor(marketRange.min);
    const hi = rangeFor(marketRange.max);
    target = { min: lo.min, opt: hi.opt };
    capped = lo.capped || hi.capped;
    marginReachable = lo.marginReachable && hi.marginReachable;
    if (classifyAgainstRange(ownVk, lo) === "zu_guenstig") status = "zu_guenstig";
    else if (classifyAgainstRange(ownVk, hi) === "zu_teuer") status = "zu_teuer";
  }

  // Ladenhueter-Abschlag: lange ohne Verkauf (mit Bestand) -> empfohlener VK sinkt, nie unter Kostendeckung (Deckungsbeitrag 0).
  const daysSinceSale = a.lastSoldAt ? Math.max(0, Math.floor((Date.now() - a.lastSoldAt.getTime()) / 86_400_000)) : null;
  const staleBasis = staleBasisTage({ lastSoldDays: daysSinceSale, qtyAll: a.windows.all?.qty ?? a.windows["365"]?.qty ?? 0, listedDays: a.listedDays ?? null });
  const staleDiscount = staleDiscountPct(staleBasis.tage, a.stock);
  if (target !== null && staleDiscount > 0) {
    target = applyStaleDiscount({ min: target.min, opt: target.opt }, staleDiscount, verlustgrenze);
    if (marketValue !== null) status = classifyAgainstRange(ownVk, target);
  }

  // Nachfrage-Beweis (Chris, 14.10.): Ein Preis, zu dem sich der Artikel schon mehrfach verkauft hat,
  // ist nicht "zu teuer", egal was der Marktwert rechnerisch hergibt. Nur "zu teuer" wird so entkraeftet;
  // "zu guenstig" bleibt (dort liegt Geld auf dem Tisch).
  const w90 = a.windows["90"];
  const w365 = a.windows["365"];
  // Frischer Beweis (Chris, 24.11.): Hat sich der Artikel in den letzten RECENT_PROOF_DAYS Tagen schon zu (fast) diesem VK verkauft
  // (auch nur einmal, auch nach einer Preiserhoehung), nimmt der Markt den Preis, obwohl der Ø-VK der Fenster noch niedriger liegt.
  const recentAtVk = ownVk > 0
    ? (a.recentSales ?? []).filter((x) => Date.now() - x.soldAt.getTime() <= RECENT_PROOF_DAYS * 86_400_000 && x.unitPrice >= ownVk * 0.95 && x.qty > 0)
    : [];
  const recentQty = recentAtVk.reduce((n, x) => n + x.qty, 0);
  const soldAtVk: MarketComparisonRow["soldAtVk"] =
    ownVk > 0
      ? recentQty > 0
        ? { qty: recentQty, avg: recentAtVk.reduce((s, x) => s + x.unitPrice * x.qty, 0) / recentQty, days: RECENT_PROOF_DAYS }
        : w90 && w90.qty >= 2 && w90.avgPrice >= ownVk * 0.95
          ? { qty: w90.qty, avg: w90.avgPrice, days: 90 }
          : w365 && w365.qty >= 5 && w365.avgPrice >= ownVk * 0.95
            ? { qty: w365.qty, avg: w365.avgPrice, days: 365 }
            : null
      : null;
  let provenByDemand = false;
  if (status === "zu_teuer" && soldAtVk) {
    status = "im_korridor";
    provenByDemand = true;
  }

  // Dynamischer VK (parallel zur festen Spanne): Zielmarge aus Tempo, Reichweite, Markt und Preisbeweis, dann dieselben Grenzen
  // wie die feste Spanne (Marktdeckel, Ladenhueter-Abschlag, Nachfrage-Beweis, Mindestpreis, Deckungsbeitrag 0), Preisstufen auf .99.
  let dynamicVk: number | null = null;
  let dynamicNote: string | null = null;
  if (marketValue !== null && marketValue > 0) {
    const trend7vs30 = quote.priceAvg7 != null && quote.priceAvg30 != null && quote.priceAvg30 > 0 ? quote.priceAvg7 / quote.priceAvg30 - 1 : null;
    const dyn = dynamicMargin({
      paceMonth: a.paceMonth ?? null,
      stock: a.stock,
      marketValue,
      trend7vs30,
      fromVsTrend: quote.priceFrom != null && quote.priceTrend != null && quote.priceTrend > 0 ? quote.priceFrom / quote.priceTrend : null,
      salesSincePriceChange: a.salesSincePriceChange ?? null,
      daysSincePriceChange: a.lastPriceChangeAt ? Math.floor((Date.now() - a.lastPriceChangeAt.getTime()) / 86_400_000) : null,
    });
    const raw = targetPriceForMargin({ ek: marketValue, kind, packSize: a.packQty, shop }, dyn.margin, costSettings.adFeeRateGood, costSettings);
    if (raw !== null) {
      let p = raw;
      const capFactor = marketCapFactor(marketValue);
      if (capFactor !== null) p = Math.min(p, capFactor * marketValue);
      if (staleDiscount > 0 && target) p = Math.min(p, target.opt);
      if (soldAtVk && (trend7vs30 ?? 0) > -0.15 && ownVk > 0) p = Math.max(p, ownVk);
      p = Math.max(p, verlustgrenze);
      // Abrunden auf die naechste ,99 darf die Verlustgrenze (Deckungsbeitrag) nie unterschreiten: dann die ,99 darueber.
      dynamicVk = roundToStep99(p);
      if (dynamicVk < verlustgrenze) dynamicVk = roundToStep99(p, "up");
      dynamicNote = dyn.note;
    }
  }

  let deltaPercent: number | null = provenByDemand ? 0 : null;
  if (target !== null && ownVk > 0 && !provenByDemand) {
    deltaPercent = ownVk < target.min ? (ownVk - target.min) / target.min : ownVk > target.opt ? (ownVk - target.opt) / target.opt : 0;
  }
  const marginAtMarket =
    marketValue !== null && ownVk > 0
      ? contributionMarginForPrice(ownVk, { ek: marketValue, kind, packSize: a.packQty, shop }, costSettings.adFeeRateGood, costSettings)
      : null;
  const marginAtOwnEk =
    ek > 0 && ownVk > 0
      ? contributionMarginForPrice(ownVk, { ek, kind, packSize: a.packQty, shop }, costSettings.adFeeRateGood, costSettings)
      : null;
  const lastEk = (a.currentEk ?? 0) > 0 ? (a.currentEk as number) : realizedEk > 0 ? realizedEk : null;
  const marginAtLastEk =
    lastEk !== null && ownVk > 0
      ? contributionMarginForPrice(ownVk, { ek: lastEk, kind, packSize: a.packQty, shop }, costSettings.adFeeRateGood, costSettings)
      : null;
  // Gegen den reinen Cardmarket-Wert pruefen (ohne den eigenen EK), sonst zoege der EK die Messlatte selbst mit hoch.
  const cardOnlyValue = marketValueOf(quote, pack, null, condFactor);
  const ekAboveMarket = cardOnlyValue !== null && cardOnlyValue > 0 && ek > cardOnlyValue * 1.5;

  const stale = Date.now() - quote.fetchedAt.getTime() > STALE_MS;

  return {
    articleId: a.articleId,
    nameRaw: a.nameRaw,
    setCode: a.setCode,
    packQty: a.packQty,
    ownVk,
    ek,
    corridor: { min: corridor.vkMin, good: corridor.vkGood, contribution: verlustgrenze },
    marketFrom: quote.priceFrom,
    marketTrend: quote.priceTrend,
    marketValue,
    listValue,
    marketRange,
    targetMin: target ? target.min : null,
    targetOpt: target ? target.opt : null,
    dynamicVk,
    dynamicNote,
    condition,
    conditionFactor: condFactor,
    staleDiscount,
    staleTage: staleBasis.tage,
    staleSeitEinstellen: staleBasis.seitEinstellen,
    daysSinceSale,
    capped,
    marginReachable,
    marginAtMarket,
    marginAtOwnEk,
    lastEk,
    avgEk: realizedEk > 0 ? realizedEk : null,
    marginAtLastEk,
    provenByDemand,
    soldAtVk,
    ekAboveMarket,
    matchQuality: quote.matchQuality ?? null,
    how: quote.how ?? null,
    deltaPercent,
    status,
    fetchedAt: quote.fetchedAt,
    stale,
  };
}
