import { assessTraffic, soldWithOwnSales, type TrafficInfo } from "@/lib/traffic/assess";
import { attachTrafficRanks } from "@/lib/traffic/percentile";
import { assessAngebot, type AngebotErledigtEintrag, type AngebotInfo } from "@/lib/traffic/angebotCheck";
import { activeOverride, assessVolatility, overrideHint, priceMove } from "@/lib/market/marketCheck";
import type { SaleWindowKey } from "../parsing/date";
import { cleanTitle } from "./board";
import { kartenartOf, ordnerOf, type Kartenart, type Ordner } from "../market/kartenart";
import { rarityFromTitle } from "../market/rarity";
import { assessLifecycle, assessSortiment, daysAtPrice, type Lifecycle, type SortimentStatus } from "./lifecycle";
import { assessReorder } from "./reorder";
import { HIGH_SELLER_QTY_365 } from "../pricing/classification";
import { titleNameMismatch } from "../market/names";
import { buildMarketComparisonRow, type LatestQuote } from "./marketComparison";
import { classifyArticle, type ArticleClass } from "../pricing/classification";
import {
  computeEbayFees,
  computeHk,
  DB_MARGIN_MIN,
  computePriceCorridor,
  classifyPriceStatus,
  computeShopVolume,
  ekNetto,
  fixedCostPerUnit,
  linearFeeModel,
  nettoFaktor,
  type ItemKind,
  type ShopVolume,
} from "../pricing/costEngine";
import type { CostSettingsValues } from "../pricing/costSettings";
import { ustAnteil } from "../tax/regime";

/**
 * Prozent-Kennzahlen auf Umsatzbasis (DB I %, DB II %, DB III %: Dashboard, Sortiment, Klassifikation, Artikelansicht, Cockpit)
 * teilen durch den NETTOumsatz, denn DB I/II/III sind ab 2027 netto gerechnet (Umsatz nach Umsatzsteuer). Mischt ein Fenster Verkaeufe
 * beider Regime, steht `revenueNetto` je Verkauf (vor 2027 = brutto) schon in der Summe. Alte Staende ohne Feld: gleich `revenue`.
 * NICHT betroffen: Umsatz-Anzeigen und Schwellen auf Bruttoumsatz (Kleinunternehmergrenze, Ø-VK, Umsatz je Monat), da sie den
 * tatsaechlichen Kundenpreis zeigen.
 */
export function umsatzNetto(w: { revenue: number; revenueNetto?: number | null }): number {
  return w.revenueNetto ?? w.revenue;
}

export interface WindowAggregate {
  qty: number;
  revenue: number;
  /** Nettoumsatz (siehe `umsatzNetto`); fehlt bei alten Staenden. */
  revenueNetto?: number;
  ek: number;
  ebayFeeTotal: number;
  shippingCost: number;
  dbI: number;
  dbII: number;
  /** Anteil der SHOPWEITEN Jahresfixkosten, der auf dieses Fenster entfaellt.
   * NICHT in dbII enthalten -- DB II ist ein Deckungsbeitrag. DB III = dbII - fixedCostShare. */
  fixedCostShare: number;
  avgPrice: number;
  rank: number | null;
}

export interface ArticleAggregate {
  articleId: string;
  /** true = ein längeres Verkaufsfenster war kleiner als ein kürzeres und wurde durch das kürzere ersetzt (unstimmige Fenster, siehe queries.ts). */
  windowsFixed?: boolean;
  nameRaw: string;
  setCode: string | null;
  packQty: number;
  /** Lagerbestand (Stk), aus dem Billbee-Artikelstamm-Import ("Stock current Standard"). 0, solange
   * der Artikel dort (noch) nicht vorkommt -- siehe `active`. */
  stock: number;
  /** true = im juengsten Billbee-Artikelstamm-Export vorhanden (aktueller Katalog). false = nur aus
   * der Verkaufshistorie bekannt -> ausgelaufen/nicht mehr im Sortiment. */
  active: boolean;
  /** Von Chris manuell ausgeblendet. */
  hidden?: boolean;
  /** Seit wann der Artikel laut eBay-Shopseite nicht mehr gelistet ist (Festpreis-Angebote bleiben sonst stehen). */
  ebayEndedAt?: Date | null;
  /** Kartentyp laut YGOPRODeck ("Synchro Monster" ...), null = noch nicht bestimmt. */
  cardType?: string | null;
  /** Der eBay-Shop-Abruf hat dieses Angebot zuletzt gesehen (eBay-Preis gesetzt). */
  ebayListed?: boolean;
  /** Laut Kampagnenbericht bei eBay aktiv (true), beendet (false) oder unbekannt (null). */
  ebayActive?: boolean | null;
  /** Aktionspreis bei eBay (der Normalpreis steht im VK), null ohne Aktion. */
  ebaySalePrice?: number | null;
  /** Von Chris zum Auslisten markiert. */
  delistMarkedAt?: Date | null;
  /** Zeitpunkt des letzten Einzelverkaufs (Billbee), null ohne Verkauf. */
  lastSoldAt?: Date | null;
  /** Zeitpunkt der letzten aufgezeichneten VK-Aenderung, null = keine bekannt. */
  lastPriceChangeAt?: Date | null;
  /** Verkaeufe seit der letzten Preisaenderung; null = keine Aenderung bekannt. */
  salesSincePriceChange?: number | null;
  /** Einzelverkaeufe der letzten 30 Tage mit Stueckpreis (Nachfrage-Beweis: sich frisch zum heutigen VK verkauft). */
  recentSales?: { soldAt: Date; qty: number; unitPrice: number }[] | null;
  /** Letzte EK-Aenderung oder letzter Einkauf, das Spaetere; null = unbekannt. */
  lastEkAt?: Date | null;
  /** Geschaetztes Mindestalter des eBay-Angebots in Tagen (aus der Artikelnummer, siehe listedAge.ts); null = unbekannt. */
  listedDays?: number | null;
  /** Verkaufstempo je Monat aus den Einzelverkaeufen (gewichtet, siehe pace.ts); null/fehlt = Rueckfall auf die Fenster. */
  paceMonth?: number | null;
  /** Mindest-/Meldebestand und Soll-Bestand aus Billbee; null = nicht gepflegt. */
  minStock?: number | null;
  desiredStock?: number | null;
  /** "Erstmal nicht nachbestellen": bis dahin nicht faellig. */
  reorderSnoozeUntil?: Date | null;
  /** "Gerade nachbestellt" (Datum und Menge). */
  reorderedAt?: Date | null;
  reorderedQty?: number | null;
  /** eBay-Traffic-Bericht (90 Tage), siehe src/lib/traffic. */
  trafficViews?: number | null;
  trafficImpressions?: number | null;
  trafficSold?: number | null;
  trafficAt?: Date | null;
  /** Beginn des Berichtszeitraums; null = unbekannt (gilt als 90 Tage). */
  trafficFrom?: Date | null;
  /** Organische Zahlen laut Kampagnenbericht. */
  organicClicks?: number | null;
  organicImpressions?: number | null;
  organicSold?: number | null;
  /** Eigene Verkäufe (Sale-Tabelle) seit Berichtsbeginn; null ohne bekannten Beginn. */
  ownSoldInReport?: number | null;
  adImpressions?: number | null;
  adClicks?: number | null;
  adSold?: number | null;
  adRevenue?: number | null;
  adFees?: number | null;
  /** Marktwert von Hand (je Artikel) und Zeitpunkt, siehe src/lib/market/marketCheck.ts. */
  marketOverride?: number | null;
  marketOverrideAt?: Date | null;
  /** Aktueller Listen-VK/EK aus dem Artikelstamm-Export (Price gross / CostPrice gross). Getrennt vom
   * REALISIERTEN Ø-VK/EK der Verkaufsfenster (`WindowAggregate.avgPrice`/`ek`) zu halten ist wichtig:
   * die historische Marge (DB I/II) rechnet IMMER mit dem realisierten Fenster-Wert, waehrend der
   * Preis-Korridor-/Markt-Vergleich ("zu teuer/guenstig") den aktuellen Listenpreis gegenprueft
   * (Repricing-Frage), nicht den historischen Durchschnitt.
   */
  currentVk: number | null;
  /** Woher `currentVk` stammt: eBay-Shop (live, Vorrang) oder Billbee-Artikelstamm. */
  vkSource?: "ebay" | "billbee" | null;
  /** Stand des eBay-Preises, nur bei vkSource "ebay". */
  vkAt?: Date | null;
  /** eBay-Artikelnummer des Angebots (Shop-Abruf, sonst Verkaufsbericht), fuer den Link zum Angebot. */
  ebayItemId?: string | null;
  /** Jüngster eBay-Titel aus den Verkaufsberichten (Angebots-Check); null = keiner bekannt, dann gilt der Artikelname. */
  ebayTitle?: string | null;
  /** Erledigt-Haken des Angebots-Checks (AppSetting), null = nicht abgehakt. */
  angebotErledigt?: AngebotErledigtEintrag | null;
  /** Kartenname laut Set-Code (YGOPRODeck), zum Pruefen des Titels. */
  codeNameEn?: string | null;
  codeNameDe?: string | null;
  codeHint?: string | null;
  currentEk: number | null;
  /** Marktwert des Artikels (Cardmarket-7-Tage-Schnitt x Pack-Menge) aus dem juengsten MarketPrice-Datensatz,
   * sonst null ("—"), auch bei mehrdeutiger Seltenheit. */
  latestMarketTrend: number | null;
  /** Juengster Cardmarket-Datensatz, fuer Zielspanne und Urteil vs. Markt (marketComparison.ts). */
  marketQuote?: LatestQuote | null;
  windows: Partial<Record<SaleWindowKey, WindowAggregate>>;
}

const WINDOW_LABELS: Record<SaleWindowKey, string> = {
  "30": "30 Tage",
  "90": "90 Tage",
  "365": "365 Tage",
  all: "Lebenszeit",
};

export interface WindowKpis {
  window: SaleWindowKey;
  label: string;
  revenue: number;
  qty: number;
  avgPrice: number;
  dbIPercent: number;
  dbIIPercent: number;
}

export interface DeadCapital {
  count: number;
  totalArticles: number;
  percent: number;
  /** Gebundenes Kapital (Bestand x EK) der Ladenhueter in Euro; null, wenn kein Bestand bekannt. */
  euro?: number | null;
}

export interface MoverItem {
  articleId: string;
  nameRaw: string;
  setCode: string | null;
  revenue: number;
  qty: number;
  ek: number;
  dbIPercent: number;
  dbIIPercent: number;
  /** DB II in Euro im betrachteten Fenster (negativ = Verlust). */
  dbIIEuro: number;
}

/** Kennzahlen je Zeitfenster fuer Chris' Dashboard-Spalten (PAGES_CONCEPT §B). */
export interface SortimentWindowMetrics {
  qty: number;
  revenue: number;
  avgPrice: number;
  rank: number | null;
}

export interface SortimentRow {
  articleId: string;
  nameRaw: string;
  setCode: string | null;
  velocity: [number, number, number]; // 30 / 90 / 365
  revenue365: number;
  /** REALISIERTER, gewichteter Ø-VK der Referenz-Periode (SaleWindow.avgPrice) -- Basis der Marge/DB,
   * NICHT fuer den Preis-Korridor-Vergleich (dafuer `listingVk`). */
  avgVkRealized: number;
  /** Aktueller Listen-VK aus dem Billbee-Artikelstamm-Export, null wenn der Artikel dort (noch) nicht
   * gepflegt ist. Basis fuer den Preis-Korridor-/Markt-Vergleich ("zu teuer/guenstig"). */
  listingVk: number | null;
  /** Realisierter EK je Stk (Referenz-Periode) -- Basis der Marge/DB (HK-Grundlage). */
  ek: number;
  /** Aktueller Listen-EK aus dem Artikelstamm-Export, rein informativ (Repricing), null falls unbekannt. */
  currentEk: number | null;
  /** Vollkosten-Korridor MIN/GUT plus Deckungsbeitrags-Grenze `contribution` (VK, ab dem der Verkauf
   * vor Fixkosten kein Geld mehr verliert). */
  corridor: { min: number; good: number; contribution: number };
  /** Ampel-Status: vergleicht den AKTUELLEN Listen-VK (Fallback: realisierter Ø-VK, wenn kein
   * Artikelstamm-Preis vorliegt) gegen den Korridor. `"kein_ek"` (FIX 1) statt einem der drei
   * Korridor-Status, wenn `ekMissing` true ist -- der Korridor waere sonst auf Basis EK=0
   * winzig und wuerde "im Korridor"/"unter MIN" vortaeuschen, obwohl der EK schlicht unbekannt
   * ist. Bewusst als Erweiterung des Rueckgabetyps (nicht `| null`), um den bestehenden
   * Korridor-/Ampel-Code (SortimentTable, /sortiment) nicht mit Null-Checks zu durchziehen. */
  priceStatus: ReturnType<typeof classifyPriceStatus> | "kein_ek";
  articleClass: ArticleClass;
  classLabel: string;
  /** DB I / DB II je verkauftem Stueck (Referenz-Periode, REALISIERT), DB II % gleiche Basis wie Klassifikation. */
  dbIPerUnit: number;
  dbIIPerUnit: number;
  dbIIPercent: number;
  /** DB III = DB II abzueglich Fixkostenanteil (Vollkosten-Ergebnis) je Stueck. */
  dbIIIPerUnit: number;
  dbIIIPercent: number;
  /** true = weder realisierter EK (Referenz-Fenster) noch aktueller Listen-EK bekannt
   * (FIX 1, KONZEPT §7.3/§8) -- betrifft laut Chris 747 aktive Artikel. Ohne diesen Flag
   * wuerde die App Phantom-Margen (dbI = Umsatz − 0) als echte Marge behandeln. */
  ekMissing: boolean;
  /** Noch nie eingekauft (kein EK, nie verkauft, kein Bestand): keine Werte vorhanden, nicht "EK fehlt" (Chris, 01.12.). */
  neverBought: boolean;
  /** Rank/Verkaeufe/Umsatz/Ø-Preis je Fenster (30/90/365/all) fuer die Dashboard-Spalten. */
  windows: Partial<Record<SaleWindowKey, SortimentWindowMetrics>>;
  /** true = im aktuellen Billbee-Artikelstamm-Katalog (nicht ausgelaufen). */
  active: boolean;
  /** Manuell ausgeblendet (nur in der Sortiment-Liste mit "Ausgeblendete" sichtbar). */
  hidden?: boolean;
  /** ISO: bei eBay beendet seit (null = gelistet/unbekannt). */
  ebayEndedAt?: string | null;
  /** Seltenheit aus dem Titel, Kartenart (Synchro, Xyz, Zauber ...) und Ordner nach Chris' Ordnerstruktur. */
  /** ISO: zum Auslisten markiert (Drawer-Knopf), null = nicht markiert. */
  delistMarkedAt?: string | null;
  ebayListed?: boolean;
  /** Laut Kampagnenbericht bei eBay aktiv (true), beendet (false) oder unbekannt (null). */
  ebayActive?: boolean | null;
  /** Aktionspreis bei eBay, null ohne Aktion: der VK bleibt der Normalpreis. */
  salePrice?: number | null;
  /** Unstimmige Verkaufsfenster: ein längeres Fenster wurde durch das kürzere ersetzt (Zuordnungsfehler möglich). */
  windowsFixed?: boolean;
  /** Stand der Aktionspreis-Angabe (ISO-Tag des Berichtsendes), null = unbekannt. */
  salePriceAt?: string | null;
  rarity?: string | null;
  kartenart?: Kartenart | null;
  ordner?: Ordner | null;
  /** ISO-Zeitpunkt des letzten Einzelverkaufs, null ohne Verkauf. */
  lastSoldAt?: string | null;
  /** ISO: letzte aufgezeichnete VK-Aenderung, null = keine bekannt. */
  lastPriceChangeAt?: string | null;
  /** ISO: letzte EK-Aenderung oder letzter Einkauf; null = unbekannt. */
  lastEkAt?: string | null;
  /** Mindestens so viele Tage ist der Artikel bei eBay eingestellt (Schaetzung), null = unbekannt. */
  listedDays?: number | null;
  minStock?: number | null;
  desiredStock?: number | null;
  /** Bestand liegt auf oder unter dem Mindestbestand aus Billbee: nachbestellen. */
  reorderDue?: boolean;
  /** Fehlmenge bis zum Soll-Bestand (nur wenn nachbestellen faellig und Soll gepflegt). */
  reorderQty?: number | null;
  /** Warum faellig: Mindestbestand aus Billbee, ausverkauft oder knappe Reichweite. */
  reorderReason?: "mindestbestand" | "ausverkauft" | "reichweite" | null;
  /** Zurueckgestellt bis (ISO), solange in der Zukunft. */
  reorderSnoozedUntil?: string | null;
  /** "Gerade nachbestellt" seit (ISO) und Menge: der Hinweis "Nachbestellen" ist dann aus. */
  reorderedAt?: string | null;
  reorderedQty?: number | null;
  /** Was der eBay-Traffic-Bericht fuer das Angebot sagt (null = kein frischer Bericht). */
  traffic?: TrafficInfo | null;
  /** Angebots-Check (Gründe, Titelprüfung, Erledigt-Haken); null = nichts zu zeigen. */
  angebot?: AngebotInfo | null;
  /** Warum ein knapper Artikel nicht zum Nachbestellen vorgeschlagen wird (zu wenig Verkaeufe/Gewinn). */
  reorderSkipReason?: string | null;
  /** Lange nicht verkauft: Preis senken, Auslaufen lassen oder Auslisten (null = unauffaellig). */
  lifecycle?: Lifecycle | null;
  /** Sortiment-Status mit Begruendung (Behalten, Beobachten, Preis prüfen oder eine der Massnahmen). */
  sortiment?: { status: SortimentStatus; reason: string } | null;
  /** Tage am aktuellen Preis ohne Verkauf (seit dem spaeteren aus letztem Verkauf und letzter Preisaenderung). */
  daysAtPrice?: number | null;
  /** Was ein Verkauf HEUTE bringt (heutiger VK, heutiger EK, variable Kosten): Gewinn (DB II) je Stueck, je Monat und im Regal. */
  /** Platz im Vergleich zu allen AKTIVEN Artikeln (1 = bester): je Fenster nach Stueck und Umsatz, dazu Marge bei Nachkauf und Gewinn je Monat. */
  ranks?: {
    total: number;
    windows: Partial<Record<SaleWindowKey, { qty: number | null; revenue: number | null }>>;
    marge: number | null;
    gewinnMonat: number | null;
  };
  today?: { atSale?: { price: number; profitPerUnit: number; marginPct: number; belowMin: boolean } | null; profitPerUnit: number; marginPct: number; perMonth: number | null; inStock: number | null; maxEk25: number | null; capitalBound: number | null; breakEvenVk: number | null };
  /** Verkaeufe je Monat (aus 90 Tagen) -- Basis fuer Gewinn je Monat. */
  perMonth?: number;
  /** Lagerbestand -- 0 solange kein Bestandsimport lief (PAGES_CONCEPT §B). */
  stock: number;
  /** Stk x aktueller Listen-VK, nur wenn Bestand importiert ist (sonst null -> "Bestand nicht importiert"). */
  potentialRevenue: number | null;
  /** Bestandsreichweite in Monaten (Stk / Verkaeufe pro Monat aus 90T), null ohne Bestand/Velocity. */
  stockMonthsCover: number | null;
  /** Marktwert des Artikels (Cardmarket-7-Tage-Schnitt x Pack), null wenn nicht zugeordnet oder mehrdeutig -> "—". */
  priceTrend: number | null;
  /** Woher `listingVk` stammt und wie frisch er ist: eBay-Shop (live) oder Billbee-Artikelstamm. */
  listingVkSource: "ebay" | "billbee" | null;
  listingVkAt: string | null;
  /** eBay-Artikelnummer fuer den Link zum Angebot, null wenn unbekannt. */
  ebayItemId: string | null;
  /** Kartenname laut Set-Code; `mismatch` = der Titel nennt einen anderen Namen (Titel pruefen). */
  codeName: { en: string | null; de: string | null; mismatch: boolean; hint: string | null; usedCode: string | null } | null;
  /** Cardmarket-Marktwert, Zielspanne (25-33 % Deckungsbeitrag) und Urteil. Null ohne Datensatz. */
  market: SortimentMarket | null;
}

/** "Markt prüfen": Preisliste unsicher, Preis bewegt sich oder Marktwert von Hand gesetzt. */
export interface MarketCheck {
  volatileText: string | null;
  move: { pct: number; dir: "up" | "down" } | null;
  override: { value: number; at: string; until: string; hint: string | null } | null;
}

export interface SortimentMarket {
  check?: MarketCheck | null;
  /** Marktwert des Artikels; null, wenn mehrdeutig (dann `range`). */
  value: number | null;
  range: { min: number; max: number; variants: number } | null;
  /** VK fuer 25 % (min) bis 33 % (opt) Deckungsbeitrags-Marge bei Marktwert-EK, mindestens 4,99 €. */
  targetMin: number | null;
  targetOpt: number | null;
  /** Der Marktdeckel (teure Karten: selten mehr als 1,5-fach) hat die Spanne begrenzt. */
  capped: boolean;
  /** Ladenhüter-Abschlag (0..0,3) auf die Zielspanne und Tage seit dem letzten Verkauf. */
  /** Zustand und Abschlagsfaktor auf den NM-Preis (NM = 1). */
  condition?: string;
  conditionFactor?: number;
  /** Dynamischer empfohlener VK und Begruendung (parallel zur festen Spanne). */
  dynamicVk?: number | null;
  dynamicNote?: string | null;
  staleDiscount?: number;
  daysSinceSale?: number | null;
  /** Nein = die 25-%-Marge ist bei realistischem Preis nicht erreichbar; der Markt gibt nicht mehr her. */
  marginReachable: boolean;
  /** Deckungsbeitrags-Marge des heutigen VK bei Nachkauf zum Marktwert. */
  margin: number | null;
  status: "zu_guenstig" | "im_korridor" | "zu_teuer";
  /** Nur ein Urteil, wenn Marktwert (oder bei Spanne: fuer alle Varianten gleiches Urteil) vorliegt. */
  rated: boolean;
  quality: string | null;
  how: string | null;
  ekAboveMarket: boolean;
  /** Letzter Einkaufspreis je Stueck und die Marge des heutigen VK damit (Gegenstueck zu `margin` = Wiederbeschaffung zum Marktwert). */
  lastEk: number | null;
  marginLastEk: number | null;
  /** Hat sich zu (fast) diesem VK schon mehrfach verkauft: Urteil "zu teuer" entfaellt. */
  provenByDemand: boolean;
  soldAt: { qty: number; avg: number; days: 14 | 90 | 365 } | null;
  fetchedAt: string;
  /** Ø 7 Tage gegen Ø 30 Tage am Markt (z. B. -0,12 = 12 % darunter); null ohne beide Werte. */
  trend7vs30?: number | null;
}

export interface OperatingQuotas {
  warenquote: number;
  betriebsausgabenquote: number;
  targetWarenquote: number;
  targetBetriebsausgabenquote: number;
}

export interface RecommendationLotItem {
  articleId: string;
  nameRaw: string;
  setCode: string | null;
  /** Bestand x EK/Stk (FIX 2, siehe `boundCapitalOf`) -- NICHT der Lebenszeit-EK bereits
   * verkaufter Stuecke. `null`, wenn fuer diesen Artikel nie ein Bestandsimport lief
   * (`active === false`): dann ist der Bestand per Definition unbekannt, nicht 0 --
   * eine erfundene 0 waere hier schlimmer als eine ehrliche Luecke. */
  boundCapital: number | null;
  /** Marktwert (Cardmarket) je Stueck, falls bekannt: was ein Abverkauf zum Marktpreis braucht. */
  marketValue?: number | null;
  /** Warum der Artikel in der Liste steht (Ladenhueter, langsam, kein Verkauf in 90 T). */
  why?: string;
}

export interface Recommendation {
  /** Stabile ID fuer clientseitiges "Ausblenden" (localStorage, /empfehlungen). */
  id: string;
  kind: "ek_pflegen" | "daten_pruefen" | "auslisten" | "preis_anpassen" | "nachkaufen" | "lot_bilden";
  title: string;
  detail: string;
  effect: string;
  /** Numerischer Betrag hinter `effect` -- Basis fuer "Sortierung nach €-Effekt" (PAGES_CONCEPT §4).
   * FIX 4 (KONZEPT §7.3/§8): durchgaengig "€ gesamt", NIE €/Stk -- siehe Formel-Kommentare je
   * Empfehlungsart in `buildRecommendations`. Ausnahme `ek_pflegen`: kein €-Betrag (der Punkt ist ja
   * gerade, dass der EK fehlt), traegt die Anzahl betroffener Artikel und steht immer ganz oben. */
  effectValue: number;
  /** Suchbegriff fuer den Link zu /sortiment?q=… (nicht bei kind === "lot_bilden"/"ek_pflegen", das verlinkt nicht 1:1). */
  linkQuery?: string;
  /** Nur bei kind === "lot_bilden": aufklappbare Ladenhüter-Artikelliste (nicht 900 Einzelzeilen). */
  items?: RecommendationLotItem[];
}

export interface DashboardViewModel {
  windows: Record<SaleWindowKey, WindowKpis>;
  deadCapital: DeadCapital;
  moversGood: MoverItem[];
  moversBad: MoverItem[];
  sortiment: SortimentRow[];
  quotas: OperatingQuotas;
  recommendations: Recommendation[];
  totals: { articleCount: number; cardArticleCount: number; marketPriceCount: number };
}

function pct(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

/**
 * Shopweite 365-Tage-Stueckzahl (N) und Stueck ab Einschreiben-Schwelle (N_T) aus den
 * Artikel-Aggregaten — dieselbe Quelle wie im Import (`importPlan.ts`): das "365"-Fenster,
 * sonst "all" als Naeherung. EINE Zahl fuer den ganzen Shop; sie speist die Fixkosten-
 * Umlage UND den Einschreiben-Satz in JEDEM Korridor (Dashboard, Sortiment, Marktpreise,
 * Einstellungen), damit die App sich nicht selbst widerspricht.
 * `null`, wenn kein Fenster mit Verkaeufen vorliegt (dann ist nichts umzulegen).
 */
export function shopVolumeFromAggregates(
  articles: ArticleAggregate[],
  costSettings: CostSettingsValues
): ShopVolume | null {
  const windowKey: SaleWindowKey | null = articles.some((a) => a.windows["365"])
    ? "365"
    : articles.some((a) => a.windows.all)
      ? "all"
      : null;
  if (windowKey === null) return null;
  const rows = articles
    .map((a) => a.windows[windowKey])
    .filter((w): w is WindowAggregate => !!w)
    .map((w) => ({ qty: w.qty, avgPrice: w.avgPrice }));
  const volume = computeShopVolume(rows, costSettings);
  return volume.units365d > 0 ? volume : null;
}

export function buildDashboardViewModel(
  articles: ArticleAggregate[],
  costSettings: CostSettingsValues,
  /** Alle Artikel inkl. ausgeblendeter: Basis fuer shopweite Mengen (Fixkosten je Stueck). */
  shopArticles?: ArticleAggregate[]
): DashboardViewModel {
  const windowKeys: SaleWindowKey[] = ["30", "90", "365", "all"];

  const windows = {} as Record<SaleWindowKey, WindowKpis>;
  for (const w of windowKeys) {
    let revenue = 0;
    let revenueNetto = 0;
    let qty = 0;
    let dbI = 0;
    let dbII = 0;
    for (const article of articles) {
      const agg = article.windows[w];
      if (!agg) continue;
      revenue += agg.revenue;
      revenueNetto += umsatzNetto(agg);
      qty += agg.qty;
      dbI += agg.dbI;
      dbII += agg.dbII;
    }
    windows[w] = {
      window: w,
      label: WINDOW_LABELS[w],
      revenue,
      qty,
      avgPrice: qty > 0 ? revenue / qty : 0,
      dbIPercent: pct(dbI, revenueNetto),
      dbIIPercent: pct(dbII, revenueNetto),
    };
  }

  // Totes Kapital / Ladenhueter-Proxy: Artikel mit Lebenszeit-Verkaeufen, aber
  // 0 Verkaeufen in 365 Tagen. (Echter Bestand (Stk) liegt noch nicht vor --
  // die Billbee "Verkaeufe nach Artikel"-Exporte enthalten keinen Lagerbestand,
  // siehe README "Status/offene Punkte". Diese Kennzahl ist daher eine
  // Naeherung ueber die Verkaufshistorie, kein echter Lager-Bestandswert.)
  const withHistory = articles.filter((a) => (a.windows.all?.qty ?? 0) > 0);
  const deadArticles = withHistory.filter((a) => (a.windows["365"]?.qty ?? 0) === 0);
  const deadCapital: DeadCapital = {
    count: deadArticles.length,
    totalArticles: withHistory.length,
    percent: pct(deadArticles.length, withHistory.length),
    euro: (() => {
      const caps = deadArticles.map((a) => boundCapitalOf(a)).filter((v): v is number => v !== null);
      return caps.length > 0 ? caps.reduce((s, v) => s + v, 0) : null;
    })(),
  };

  // Klassifikation je Artikel (regelbasiert, KONZEPT §8 Stufe 1).
  const classified = classifyArticles(articles);

  // Laeuft gerade gut: Top-Bewegung 30 Tage unter den Artikeln mit positivem DB I.
  const moversGood: MoverItem[] = articles
    .filter((a) => (a.windows["30"]?.qty ?? 0) > 0 && (a.windows["30"]?.dbI ?? 0) > 0)
    .sort((a, b) => (b.windows["30"]?.revenue ?? 0) - (a.windows["30"]?.revenue ?? 0))
    .slice(0, 4)
    .map((a) => toMoverItem(a, "30"));

  // Laeuft schlecht: die Artikel, die in den letzten 90 Tagen in Euro am meisten verloren haben (DB II negativ).
  // Nur mit bekanntem EK: ohne EK waere der "Verlust" eine Datenluecke (UX_KONZEPT_GESAMT.md, Aufgabe 5).
  const moversBad: MoverItem[] = articles
    .filter((a) => (a.windows["90"]?.qty ?? 0) > 0 && (a.windows["90"]?.dbII ?? 0) < 0 && !hasNoEkData(a))
    .sort((a, b) => (a.windows["90"]?.dbII ?? 0) - (b.windows["90"]?.dbII ?? 0))
    .slice(0, 4)
    .map((a) => toMoverItem(a, "90"));

  // Vollstaendige Sortiment-Liste (PAGES_CONCEPT Vorarbeit: kein slice(0,20)/
  // revenue>0-Filter mehr -- Ladenhueter mit 0 € muessen auf /sortiment
  // sichtbar sein). Die Dashboard-Vorschau schneidet clientseitig auf die
  // ersten N Zeilen (siehe SortimentTable `limit`-Prop).
  const sortiment: SortimentRow[] = buildFullSortiment(articles, classified, costSettings, shopArticles);

  const quotaWindow = windows["365"].revenue > 0 ? windows["365"] : windows.all;
  const quotaAgg = articles.reduce(
    (sum, a) => {
      const agg = a.windows["365"] ?? a.windows.all;
      if (!agg) return sum;
      return {
        ek: sum.ek + agg.ek,
        variableCosts: sum.variableCosts + agg.ebayFeeTotal + agg.shippingCost,
        revenue: sum.revenue + agg.revenue,
      };
    },
    { ek: 0, variableCosts: 0, revenue: 0 }
  );
  const quotas: OperatingQuotas = {
    warenquote: pct(quotaAgg.ek, quotaAgg.revenue || quotaWindow.revenue),
    betriebsausgabenquote: pct(quotaAgg.variableCosts, quotaAgg.revenue || quotaWindow.revenue),
    targetWarenquote: 0.43,
    targetBetriebsausgabenquote: 0.4,
  };

  const recommendations = buildRecommendations(classified, sortiment);

  return {
    windows,
    deadCapital,
    moversGood,
    moversBad,
    sortiment,
    quotas,
    recommendations,
    totals: {
      articleCount: articles.length,
      cardArticleCount: articles.length,
      marketPriceCount: articles.filter((a) => a.latestMarketTrend !== null).length,
    },
  };
}

function toMoverItem(a: ArticleAggregate, window: SaleWindowKey): MoverItem {
  const agg = a.windows[window] ?? {
    qty: 0,
    revenue: 0,
    ek: 0,
    dbI: 0,
    dbII: 0,
    fixedCostShare: 0,
    ebayFeeTotal: 0,
    shippingCost: 0,
    avgPrice: 0,
    rank: null,
  };
  return {
    articleId: a.articleId,
    nameRaw: a.nameRaw,
    setCode: a.setCode,
    revenue: agg.revenue,
    qty: agg.qty,
    ek: agg.ek,
    dbIPercent: pct(agg.dbI, umsatzNetto(agg)),
    dbIIPercent: pct(agg.dbII, umsatzNetto(agg)),
    dbIIEuro: agg.dbII,
  };
}

export interface ClassifiedArticle {
  article: ArticleAggregate;
  articleClass: ArticleClass;
  label: string;
  reason: string;
}

/**
 * FIX 1 (KONZEPT §7.3/§8): true, wenn WEDER ein realisierter EK (irgendein Fenster mit
 * qty>0 und ek>0) NOCH ein aktueller Listen-EK (Artikelstamm) bekannt ist. Ohne jeden
 * EK-Anhaltspunkt ist dbI = Umsatz − 0 eine Phantom-Marge von ~100 % -- genau die Kette,
 * die laut Chris Klassifikation ("Champion") und Empfehlungen ("nachkaufen") vergiftet.
 * Zentrale Stelle, wiederverwendet von Klassifikation, Preis-Korridor-Status UND der
 * "EK pflegen"-Empfehlung, damit alle drei denselben Begriff von "EK fehlt" nutzen.
 */
export function hasNoEkData(a: ArticleAggregate): boolean {
  const hasRealizedEk = (Object.keys(a.windows) as SaleWindowKey[]).some((key) => {
    const w = a.windows[key];
    return !!w && w.qty > 0 && w.ek > 0;
  });
  const hasCurrentEk = a.currentEk !== null && a.currentEk > 0;
  return !hasRealizedEk && !hasCurrentEk;
}

/**
 * Noch nie eingekauft (Chris, 01.12.): kein EK-Anhaltspunkt, nie verkauft und kein Bestand. Dort liegen schlicht keine
 * Werte vor, das ist etwas anderes als ein nicht eingetragener EK und darf nicht als "EK fehlt" gelten.
 * Mit Bestand oder Verkauf bleibt es "EK fehlt": die Ware war da, der Preis wurde nicht gepflegt.
 */
export function isNeverBought(a: ArticleAggregate): boolean {
  if (!hasNoEkData(a)) return false;
  const sold = (Object.keys(a.windows) as SaleWindowKey[]).some((key) => (a.windows[key]?.qty ?? 0) > 0);
  return !sold && a.lastSoldAt == null && (a.active ? a.stock : 0) <= 0;
}

/**
 * FIX 2 (KONZEPT §5.4/§8): gebundenes Kapital eines Artikels = Bestand (Stk) x EK/Stk --
 * NICHT der Lebenszeit-EK bereits VERKAUFTER Stuecke (das zaehlt Wareneinsatz von Stuecken,
 * die nicht mehr im Regal liegen, siehe Bug in topFlop.ts/viewModel.ts vor diesem Fix).
 * EK/Stk-Basis: aktueller Listen-EK (Artikelstamm), sonst realisierter EK/Stk der
 * Referenz-Periode. `null`, wenn fuer diesen Artikel nie ein Bestandsimport lief
 * (`active === false` -> `stock` ist dann per Definition 0/unbekannt, nicht "0 Stk im
 * Regal", siehe ArticleAggregate.stock) -- eine erfundene 0 waere schlimmer als eine
 * ehrliche Luecke ("Bestand unbekannt").
 */
export function boundCapitalOf(a: ArticleAggregate): number | null {
  if (!a.active) return null;
  const referenceAgg = a.windows["365"] ?? a.windows.all;
  const ekPerUnit =
    a.currentEk !== null && a.currentEk > 0
      ? a.currentEk
      : referenceAgg && referenceAgg.qty > 0
        ? referenceAgg.ek / referenceAgg.qty
        : 0;
  return a.stock * ekPerUnit;
}

/** Klassifikation je Artikel (regelbasiert, KONZEPT §8 Stufe 1) -- wiederverwendbarer Baustein. */
export function classifyArticles(articles: ArticleAggregate[]): ClassifiedArticle[] {
  return articles.map((a) => {
    const c = classifyArticle({
      qty30d: a.windows["30"]?.qty ?? 0,
      qty90d: a.windows["90"]?.qty ?? 0,
      qty365d: a.windows["365"]?.qty ?? 0,
      qtyAllTime: a.windows.all?.qty ?? 0,
      dbIIPercent: pct(a.windows.all?.dbII ?? 0, a.windows.all ? umsatzNetto(a.windows.all) : 1),
      // Defensiv: `stock` ist nur bei aktiven (importierten) Artikeln ein echter Wert (siehe
      // ArticleAggregate.stock) -- auch wenn das aktuelle Datenmodell das schon garantiert,
      // schuetzt das FIX 3 davor, dass ein kuenftiger Importer-Bug ausgelaufene Artikel
      // faelschlich zu Ladenhuetern macht.
      stock: a.active ? a.stock : 0,
      ekMissing: hasNoEkData(a),
    });
    return { article: a, ...c };
  });
}

/** Monatliche Verkaufsgeschwindigkeit aus dem 90-Tage-Fenster (90 T ≈ 3 Monate). */
function monthlyVelocity(a: ArticleAggregate): number {
  return (a.windows["90"]?.qty ?? 0) / 3;
}

/**
 * Baut die Sortiment-Zeile eines Artikels -- wiederverwendbarer Baustein
 * (PAGES_CONCEPT Vorarbeit), genutzt von Dashboard-Vorschau UND `/sortiment`.
 */
export function buildSortimentRow(
  a: ArticleAggregate,
  articleClass: ArticleClass,
  costSettings: CostSettingsValues,
  shop: ShopVolume | null
): SortimentRow {
  const referenceAgg = a.windows["365"] ?? a.windows.all;
  // REALISIERTER Ø-VK/EK der Referenz-Periode -- Basis der Marge/DB, siehe
  // Methodik-Hinweis an SortimentRow.avgVkRealized.
  const avgVkRealized = referenceAgg && referenceAgg.qty > 0 ? referenceAgg.avgPrice : 0;
  const ekPerUnit = referenceAgg && referenceAgg.qty > 0 ? referenceAgg.ek / referenceAgg.qty : 0;
  const kind: ItemKind = a.packQty > 1 ? "pack" : "single";

  // Aktueller Listen-VK (Billbee-Artikelstamm) ist die Basis fuer den
  // Preis-Korridor-/Markt-Vergleich ("zu teuer/guenstig ggue. MIN/GUT bzw.
  // Markt"); ohne Artikelstamm-Datensatz faellt das auf den realisierten
  // Ø-VK zurueck (bisheriges Verhalten fuer Artikel ohne Bestandsimport).
  const listingVk = a.currentVk !== null && a.currentVk > 0 ? a.currentVk : null;
  const vkForCorridor = listingVk ?? avgVkRealized;

  // Shopweiter Fixkostenanteil (KONZEPT §7.3: HK-Bestandteil) -- NICHT 0: sonst enthielte der
  // Korridor keine Fixkosten. Einschreiben haengt am VK (Schwelle), daher VK mit durchreichen.
  const hk = computeHk(
    {
      ek: ekPerUnit,
      kind,
      packSize: a.packQty,
      fixedCostPerUnit: fixedCostPerUnit(shop?.units365d ?? 0, costSettings),
      vk: vkForCorridor > 0 ? vkForCorridor : null,
      shop,
    },
    costSettings
  );
  const corridor = computePriceCorridor(hk, vkForCorridor || hk.total, costSettings, { kind, packSize: a.packQty, shop });
  const ekMissing = hasNoEkData(a);
  // FIX 1: Ohne EK ist der Korridor auf Basis EK=0 winzig (HK enthaelt praktisch nur
  // Versand/Gebuehren) -- der reale VK liegt dann fast immer "im Korridor" oder "ueber
  // Markt", obwohl das nichts mit einem tatsaechlich guten Preis zu tun hat. Statt dieser
  // falschen Sicherheit: expliziter "kein_ek"-Status, der die Ampel/Preis-Korridor-UI NICHT
  // gruen/rot lackiert, sondern als "wir wissen es nicht" kennzeichnet.
  const priceStatus = ekMissing
    ? "kein_ek"
    : vkForCorridor > 0
      ? classifyPriceStatus(vkForCorridor, corridor)
      : "im_korridor";

  const dbIPerUnit = referenceAgg && referenceAgg.qty > 0 ? referenceAgg.dbI / referenceAgg.qty : 0;
  const dbIIPerUnit = referenceAgg && referenceAgg.qty > 0 ? referenceAgg.dbII / referenceAgg.qty : 0;
  const dbIIPercent = referenceAgg && umsatzNetto(referenceAgg) > 0 ? referenceAgg.dbII / umsatzNetto(referenceAgg) : 0;
  // DB III = DB II - Fixkostenanteil (Vollkosten). DB II traegt bewusst KEINE
  // Fixkosten, siehe importPlan.ts; erst DB III sagt, ob der Artikel seinen
  // Anteil an Shop, Billbee, Lexoffice, Raumkosten und Lizenzen traegt.
  const dbIII = referenceAgg ? referenceAgg.dbII - referenceAgg.fixedCostShare : 0;
  const dbIIIPerUnit = referenceAgg && referenceAgg.qty > 0 ? dbIII / referenceAgg.qty : 0;
  const dbIIIPercent = referenceAgg && umsatzNetto(referenceAgg) > 0 ? dbIII / umsatzNetto(referenceAgg) : 0;

  const windowMetrics: SortimentRow["windows"] = {};
  for (const key of ["30", "90", "365", "all"] as SaleWindowKey[]) {
    const agg = a.windows[key];
    if (!agg) continue;
    windowMetrics[key] = { qty: agg.qty, revenue: agg.revenue, avgPrice: agg.avgPrice, rank: agg.rank };
  }

  const velocityPerMonth = monthlyVelocity(a);
  // Tempo je Monat: das HOEHERE aus 90-Tage- und 365-Tage-Tempo. 90 Tage allein schwanken zu stark (ein einziger Verkauf
  // ergab bei 10 Verkaeufen im Jahr "12 Monate Reichweite", Chris 12.11.); das Jahr allein uebersieht einen anziehenden
  // Absatz. Ohne Verkauf in 90 Tagen gilt das Jahrestempo, damit auch der schlechteste Fall eine Reichweite bekommt.
  // Bevorzugt aus den Einzelverkaeufen (Datum und Menge, gewichtet); ohne diese Daten das hoehere aus 90- und 365-Tage-Fenster.
  const paceMonth = a.paceMonth != null && a.paceMonth > 0 ? a.paceMonth : Math.max(velocityPerMonth, (a.windows["365"]?.qty ?? 0) / 12);
  const stockMonthsCover = a.stock > 0 && paceMonth > 0 ? a.stock / paceMonth : null;

  // "Was bringt ein Verkauf heute": heutiger VK und heutiger EK, nur variable Kosten (DB II, ohne Fixkosten).
  let today: SortimentRow["today"];
  if (vkForCorridor > 0 && !ekMissing && (a.currentEk ?? 0) + ekPerUnit > 0) {
    const ekNow = a.currentEk !== null && a.currentEk > 0 ? a.currentEk : ekPerUnit;
    // Regelbesteuerung (ab 2027): Gewinn nach USt, EK ohne Vorsteuer, Marge relativ zum Nettoumsatz (costEngine.ts); sonst alles wie bisher.
    const u = costSettings.umsatzsteuer;
    const ustA = u ? ustAnteil(u) : 0;
    const nf = nettoFaktor(costSettings);
    const ekNowNet = ekNetto(ekNow, costSettings);
    const varNonEk = Math.max(0, hk.total - hk.ek - hk.fixedCostShare);
    // Werbesatz MIN wie die 25-%-Linie des Korridors, damit Block und Board dieselbe Grenze meinen.
    const fees = computeEbayFees(vkForCorridor, costSettings.adFeeRateMin, costSettings).total;
    const profit = vkForCorridor - fees - vkForCorridor * ustA - varNonEk - ekNowNet;
    // Läuft eine Aktion, verkauft Chris zum Aktionspreis: dieselbe Rechnung noch einmal mit diesem Preis (nur Gebühr und Gewinn ändern sich).
    const salePrice = a.ebaySalePrice != null && a.ebaySalePrice > 0 && a.ebaySalePrice < vkForCorridor ? a.ebaySalePrice : null;
    let atSale: NonNullable<SortimentRow["today"]>["atSale"] = null;
    if (salePrice !== null) {
      const feesSale = computeEbayFees(salePrice, costSettings.adFeeRateMin, costSettings).total;
      const profitSale = salePrice - feesSale - salePrice * ustA - varNonEk - ekNowNet;
      const marginSale = profitSale / (salePrice * nf);
      atSale = { price: salePrice, profitPerUnit: profitSale, marginPct: marginSale, belowMin: profitSale < 0 || marginSale < DB_MARGIN_MIN };
    }
    today = {
      atSale,
      profitPerUnit: profit,
      marginPct: profit / (vkForCorridor * nf),
      perMonth: paceMonth > 0 ? profit * paceMonth : null,
      inStock: a.stock > 0 ? profit * a.stock : null,
      // Mit Regel: hoechster NETTO-EK, dann zurueck auf den gezahlten Brutto-EK (nur der Rechnungsanteil hat Vorsteuer).
      maxEk25: Math.max(0, (vkForCorridor * (1 - ustA - DB_MARGIN_MIN * nf) - fees - varNonEk) / (u ? 1 - u.ekMitRechnung * ustA : 1)),
      capitalBound: a.active && a.stock > 0 ? a.stock * ekNow : null,
      // Niedrigster Preis ohne Verlust (nach Gebuehr, Porto, Verpackung und EK, ohne Fixkosten): vk - fix - vk*share - var - ek = 0.
      // Kleinunternehmer: share = (rate+ad)*(1+ust-auf-Gebuehren); Regelbesteuerung: netto plus eigene USt (linearFeeModel).
      breakEvenVk: (() => {
        const { feeFixed, feeRate: share } = linearFeeModel(costSettings, costSettings.adFeeRateMin);
        return share < 1 ? (feeFixed + varNonEk + ekNowNet) / (1 - share) : null;
      })(),
    };
  }

  // Cardmarket-Marktwert und Zielspanne: dieselbe Zeile wie auf /marktpreise (eine Rechnung, keine zweite).
  let marketInfo: SortimentMarket | null = null;
  if (a.marketQuote) {
    const m = buildMarketComparisonRow(a, a.marketQuote, costSettings, shop);
    marketInfo = {
      value: m.marketValue,
      range: m.marketRange,
      targetMin: m.targetMin,
      targetOpt: m.targetOpt,
      capped: m.capped,
      condition: m.condition,
      conditionFactor: m.conditionFactor,
      staleDiscount: m.staleDiscount,
      daysSinceSale: m.daysSinceSale,
      marginReachable: m.marginReachable,
      margin: m.marginAtMarket,
      status: m.status,
      // Urteil nur mit Marktwert; bei Spanne nur, wenn die Ampel fuer JEDE Variante anschlaegt.
      rated: m.marketValue !== null || (m.marketRange !== null && m.status !== "im_korridor"),
      quality: m.matchQuality,
      how: m.how,
      ekAboveMarket: m.ekAboveMarket,
      lastEk: m.lastEk,
      marginLastEk: m.marginAtLastEk,
      provenByDemand: m.provenByDemand,
      soldAt: m.soldAtVk,
      check: (() => {
        const vol = assessVolatility(a.marketQuote, a.packQty);
        const move = priceMove(a.marketQuote, a.packQty);
        const ov = activeOverride(a.marketOverride, a.marketOverrideAt);
        return vol || move || ov ? { volatileText: vol?.text ?? null, move, override: ov ? { value: ov.value, at: ov.at.toISOString(), until: ov.until.toISOString(), hint: overrideHint(ov.value, ov.at, m.listValue) } : null } : null;
      })(),
      fetchedAt: m.fetchedAt.toISOString(),
      trend7vs30: a.marketQuote.priceAvg7 != null && a.marketQuote.priceAvg30 != null && a.marketQuote.priceAvg30 > 0 ? a.marketQuote.priceAvg7 / a.marketQuote.priceAvg30 - 1 : null,
    };
  }

  return {
    today,
    perMonth: paceMonth,
    articleId: a.articleId,
    nameRaw: a.nameRaw,
    setCode: a.setCode,
    velocity: [a.windows["30"]?.qty ?? 0, a.windows["90"]?.qty ?? 0, a.windows["365"]?.qty ?? 0],
    revenue365: a.windows["365"]?.revenue ?? a.windows.all?.revenue ?? 0,
    avgVkRealized,
    listingVk,
    ek: ekPerUnit,
    currentEk: a.currentEk,
    corridor: { min: corridor.vkMin, good: corridor.vkGood, contribution: corridor.vkContribution },
    priceStatus,
    articleClass,
    classLabel: LABELS_DE[articleClass],
    dbIPerUnit,
    dbIIPerUnit,
    dbIIPercent,
    dbIIIPerUnit,
    dbIIIPercent,
    ekMissing,
    neverBought: isNeverBought(a),
    windows: windowMetrics,
    active: a.active,
    hidden: a.hidden === true,
    ebayEndedAt: a.ebayEndedAt ? a.ebayEndedAt.toISOString() : null,
    lastSoldAt: a.lastSoldAt ? a.lastSoldAt.toISOString() : null,
    lastPriceChangeAt: a.lastPriceChangeAt ? a.lastPriceChangeAt.toISOString() : null,
    lastEkAt: a.lastEkAt ? a.lastEkAt.toISOString() : null,
    listedDays: a.listedDays ?? null,
    minStock: a.minStock ?? null,
    desiredStock: a.desiredStock ?? null,
    delistMarkedAt: a.delistMarkedAt ? a.delistMarkedAt.toISOString() : null,
    traffic: assessTraffic({ views: a.trafficViews ?? null, impressions: a.trafficImpressions ?? null, sold: soldWithOwnSales(a.trafficSold, a.ownSoldInReport ?? a.windows["90"]?.qty), at: a.trafficAt ?? null, from: a.trafficFrom ?? null, days: a.trafficFrom && a.trafficAt ? Math.max(1, Math.round((a.trafficAt.getTime() - a.trafficFrom.getTime()) / 86_400_000) + 1) : null, organic: a.organicClicks != null ? { clicks: a.organicClicks, impressions: a.organicImpressions ?? 0, sold: a.organicSold ?? 0 } : null, now: new Date(), active: a.active, stock: a.stock, listedDays: a.listedDays ?? null, vk: vkForCorridor ?? null, marketValue: marketInfo?.value ?? null, ads: a.adClicks != null ? { impressions: a.adImpressions ?? 0, clicks: a.adClicks, sold: a.adSold ?? 0, revenue: a.adRevenue ?? 0, fees: a.adFees ?? 0 } : null }),
    ebayListed: a.ebayListed === true,
    ebayActive: a.ebayActive ?? null,
    windowsFixed: a.windowsFixed === true,
    // Aktion nur, solange der Aktionspreis unter dem heutigen VK liegt (Review 02.12., T4): ein später gesenkter VK macht daraus keine „negative“ Aktion.
    salePrice: a.ebaySalePrice != null && a.ebaySalePrice > 0 && vkForCorridor > 0 && a.ebaySalePrice < vkForCorridor ? a.ebaySalePrice : null,
    salePriceAt: a.trafficAt ? a.trafficAt.toISOString().slice(0, 10) : null,
    ...kartenFelder(a.nameRaw, a.cardType),
    ...lebenszyklusFelder(a, vkForCorridor, today?.profitPerUnit ?? (referenceAgg && referenceAgg.qty > 0 ? dbIIPerUnit : null)),
    ...reorderFields(a, stockMonthsCover, today?.profitPerUnit ?? (referenceAgg && referenceAgg.qty > 0 ? dbIIPerUnit : null), paceMonth),
    stock: a.stock,
    potentialRevenue: a.stock > 0 ? a.stock * vkForCorridor : null,
    stockMonthsCover,
    priceTrend: a.latestMarketTrend,
    listingVkSource: a.currentVk !== null && a.currentVk > 0 ? (a.vkSource ?? null) : null,
    listingVkAt: a.vkAt ? a.vkAt.toISOString() : null,
    ebayItemId: a.ebayItemId ?? null,
    codeName:
      a.codeNameEn || a.codeNameDe
        ? {
            en: a.codeNameEn ?? null,
            de: a.codeNameDe ?? null,
            hint: a.codeHint ?? null,
            usedCode: a.marketQuote?.usedCode ?? null,
            mismatch: titleNameMismatch(cleanTitle(a.nameRaw).name, { en: a.codeNameEn ?? null, de: a.codeNameDe ?? null }),
          }
        : null,
    market: marketInfo,
  };
}

/**
 * Vollstaendige Sortiment-Liste, KEIN Filter/Slice (PAGES_CONCEPT Vorarbeit) --
 * Ladenhüter mit 0 € Umsatz muessen auf `/sortiment` sichtbar sein. Default-
 * Sortierung: aktuelle Velocity (90d, dann 30d) vor Lebenszeit-/365T-Umsatz,
 * siehe Kommentar in `buildDashboardViewModel` (Bundle-Falle KONZEPT §2).
 */
export function buildFullSortiment(
  articles: ArticleAggregate[],
  classified: ClassifiedArticle[],
  costSettings: CostSettingsValues,
  shopArticles?: ArticleAggregate[]
): SortimentRow[] {
  const classByArticle = new Map(classified.map((c) => [c.article, c.articleClass]));
  const shop = shopVolumeFromAggregates(shopArticles ?? articles, costSettings);
  const rows = [...articles]
    .sort((a, b) => {
      const qty90Diff = (b.windows["90"]?.qty ?? 0) - (a.windows["90"]?.qty ?? 0);
      if (qty90Diff !== 0) return qty90Diff;
      const qty30Diff = (b.windows["30"]?.qty ?? 0) - (a.windows["30"]?.qty ?? 0);
      if (qty30Diff !== 0) return qty30Diff;
      return (
        (b.windows["365"]?.revenue ?? b.windows.all?.revenue ?? 0) -
        (a.windows["365"]?.revenue ?? a.windows.all?.revenue ?? 0)
      );
    })
    .map((a) => buildSortimentRow(a, classByArticle.get(a) ?? "beobachten", costSettings, shop))
    .map(withRanks);
  attachTrafficRanks(rows);
  // Angebots-Check nach den Rängen: erst dann steht fest, ob die Traffic-Zahlen aus dem jüngsten Bericht stammen (`stale`).
  const aggById = new Map(articles.map((a) => [a.articleId, a]));
  const now = new Date();
  for (const r of rows) {
    const a = aggById.get(r.articleId);
    if (!a) continue;
    r.angebot = assessAngebot({
      active: r.active,
      stock: r.stock,
      ebayActive: r.ebayActive ?? null,
      ebayEnded: !!r.ebayEndedAt,
      traffic: r.traffic ?? null,
      vk: r.listingVk,
      marketValue: r.market?.value ?? null,
      title: a.ebayTitle ?? a.nameRaw,
      titleSource: a.ebayTitle ? "ebay" : "billbee",
      erledigt: a.angebotErledigt ?? null,
      now,
    });
  }
  return rows;
}

/** Tage seit einem Zeitpunkt (null ohne Zeitpunkt). */
const daysSinceDate = (d: Date | null | undefined): number | null => (d ? Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000)) : null);

function lebenszyklusFelder(a: ArticleAggregate, vk: number, unitProfit: number | null) {
  const input = {
    active: a.active,
    hidden: a.hidden === true,
    stock: a.stock,
    vk,
    units365: a.windows["365"]?.qty ?? 0,
    unitProfit,
    lastSoldDays: daysSinceDate(a.lastSoldAt),
    lastPriceChangeDays: daysSinceDate(a.lastPriceChangeAt),
    listedDays: a.listedDays ?? null,
  };
  const days = daysAtPrice(input);
  const sortiment = assessSortiment(input);
  const massnahme = sortiment && (sortiment.status === "preis_senken" || sortiment.status === "auslaufen" || sortiment.status === "auslisten") ? sortiment.status : null;
  return { lifecycle: massnahme as Lifecycle | null, sortiment, daysAtPrice: days };
}

function kartenFelder(nameRaw: string, cardType: string | null | undefined) {
  const rarity = rarityFromTitle(nameRaw);
  const kartenart = kartenartOf(cardType);
  return { rarity, kartenart, ordner: ordnerOf(rarity, kartenart) };
}

function reorderFields(a: ArticleAggregate, coverMonths: number | null, unitProfit: number | null, paceMonth: number | null) {
  const r = assessReorder({
    active: a.active,
    stock: a.stock,
    minStock: a.minStock ?? null,
    desiredStock: a.desiredStock ?? null,
    units365: a.windows["365"]?.qty ?? 0,
    unitsAll: a.windows.all?.qty ?? 0,
    coverMonths,
    paceMonth,
    unitProfit,
    snoozeUntil: a.reorderSnoozeUntil ?? null,
    reordered: a.reorderedAt ? { at: a.reorderedAt, qty: a.reorderedQty ?? null } : null,
    now: new Date(),
  });
  return { reorderDue: r.due, reorderQty: r.qty, reorderReason: r.reason, reorderSnoozedUntil: r.snoozedUntil, reorderedAt: r.reorderedAt, reorderedQty: r.reorderedQty, reorderSkipReason: r.skipReason };
}

/** Setzt auf jede Zeile den Platz unter den AKTIVEN Artikeln (Chris, 11.11.: ausgelaufene zaehlen nicht mit). */
function withRanks(row: SortimentRow, _i: number, all: SortimentRow[]): SortimentRow {
  const rank = (value: number | null, get: (r: SortimentRow) => number | null, pool: SortimentRow[]): number | null => {
    if (value === null || !(value > 0)) return null;
    let better = 0;
    for (const r of pool) {
      const v = get(r);
      if (v !== null && v > value) better++;
    }
    return better + 1;
  };
  if (!row.active) return row;
  const pool = rankPoolCache.get(all) ?? all.filter((r) => r.active);
  rankPoolCache.set(all, pool);
  const windows: NonNullable<SortimentRow["ranks"]>["windows"] = {};
  for (const key of ["30", "90", "365", "all"] as SaleWindowKey[]) {
    windows[key] = {
      qty: rank(row.windows[key]?.qty ?? null, (r) => r.windows[key]?.qty ?? null, pool),
      revenue: rank(row.windows[key]?.revenue ?? null, (r) => r.windows[key]?.revenue ?? null, pool),
    };
  }
  return {
    ...row,
    ranks: {
      total: pool.length,
      windows,
      marge: rank(row.market?.margin ?? null, (r) => r.market?.margin ?? null, pool),
      gewinnMonat: rank(row.today?.perMonth ?? null, (r) => r.today?.perMonth ?? null, pool),
    },
  };
}

const rankPoolCache = new WeakMap<SortimentRow[], SortimentRow[]>();

/** Deutsche Klassen-Labels fuer die Sortiment-Klasse -- wiederverwendbar fuer Filter-Chips etc. */
export const LABELS_DE: Record<ArticleClass, string> = {
  champion: "Champion",
  solide: "Solide",
  beobachten: "Beobachten",
  faellt_ab: "Fällt ab",
  low_runner: "Streichkandidat",
  ladenhueter: "Ladenhüter",
};

const RECOMMENDATION_KIND_PRIORITY: Record<Recommendation["kind"], number> = {
  ek_pflegen: -1,
  daten_pruefen: -1,
  auslisten: 0,
  preis_anpassen: 1,
  nachkaufen: 2,
  lot_bilden: 3,
};

/**
 * Baut ALLE Handlungsempfehlungen (nicht nur ein Beispiel je Typ) --
 * PAGES_CONCEPT §4: vollstaendige Liste fuer `/empfehlungen`, priorisiert nach
 * €-Effekt. Das Dashboard zeigt davon nur die ersten 4 (Top-4 + "Alle
 * ansehen"-Teaser, siehe DashboardShell/Recommendations).
 *
 * FIX 4 (KONZEPT §7.3/§8): `effectValue` ist durchgaengig "€ gesamt" normiert, damit die
 * Sortierung ueber verschiedene Empfehlungsarten hinweg und die KPI-Summen auf
 * /empfehlungen ueberhaupt vergleichbar sind (vorher mischte preis_anpassen €/Stk mit
 * Lebenszeit-Summen bei nachkaufen/auslisten/lot_bilden). Formel je Art -- siehe
 * Kommentare an den jeweiligen Schleifen unten.
 */
export function buildRecommendations(
  classified: Array<{ article: ArticleAggregate; articleClass: ArticleClass; reason: string }>,
  sortiment: SortimentRow[]
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  const sortimentByArticleId = new Map(sortiment.map((s) => [s.articleId, s]));

  // EK pflegen (FIX 1, KONZEPT §7.3/§8): EIN Sammel-Eintrag, ganz oben (siehe Sortierung
  // unten) -- aktive Artikel ohne jeden EK-Anhaltspunkt vergiften Klassifikation
  // ("Champion" trotz Phantom-Marge) UND Nachkauf-Empfehlungen. Nur AKTIVE Artikel zaehlen
  // (ausgelaufene ohne EK sind kein akutes Problem, siehe KONZEPT §7.3), sortiert nach
  // 90-Tage-Velocity: dort verzerrt der fehlende EK am meisten (die Karte VERKAUFT sich
  // gerade auf Basis eines unbekannten Einkaufspreises).
  const ekMissingActive = classified
    .filter((c) => c.article.active && hasNoEkData(c.article) && !isNeverBought(c.article))
    .sort((a, b) => (b.article.windows["90"]?.qty ?? 0) - (a.article.windows["90"]?.qty ?? 0));
  if (ekMissingActive.length > 0) {
    const top = ekMissingActive[0].article;
    const topQty90 = top.windows["90"]?.qty ?? 0;
    recommendations.push({
      id: "ek_pflegen",
      kind: "ek_pflegen",
      title: `EK pflegen (${ekMissingActive.length} Artikel).`,
      detail:
        `Kein Einkaufspreis hinterlegt (weder realisiert noch im Artikelstamm) -- ` +
        `Klassifikation und Nachkauf-Empfehlung sind ohne EK nicht belastbar. ` +
        `Staerkster Fall: ${shortName(top.nameRaw)}${topQty90 > 0 ? ` (90 T: ${topQty90} Verk.)` : ""}.`,
      effect: `${ekMissingActive.length} aktive Artikel ohne EK`,
      effectValue: ekMissingActive.length,
    });
  }

  // Daten pruefen: Auffaelligkeiten, die eher ein Eingabefehler sind als ein echtes Preisproblem.
  // Sie stehen vor den €-Empfehlungen, weil sie deren Urteil verfaelschen (Chris: ein falscher Code
  // macht aus einer 0,32-€-Karte eine 27-€-Karte und damit eine "krass zu guenstige" Abweichung).
  for (const s of sortiment) {
    if (!s.active) continue;
    const revenue90 = s.windows["90"]?.revenue ?? 0;
    const qty365 = s.windows["365"]?.qty ?? 0;
    if (s.codeName?.mismatch) {
      const was = s.codeName.de ?? s.codeName.en ?? "eine andere Karte";
      recommendations.push({
        id: `daten_pruefen:code:${s.articleId}`,
        kind: "daten_pruefen",
        title: `${shortName(s.nameRaw)}: Name und Code passen nicht zusammen.`,
        detail:
          `Der Code ${s.setCode ?? "?"} gehört zu „${was}“.` +
          (s.codeName.hint ? ` Zum Namen im Titel passt: ${s.codeName.hint}.` : "") +
          (s.codeName.usedCode ? ` Marktwert gilt für ${s.codeName.usedCode} (Name wird als richtig angenommen).` : " Ohne eindeutigen Code gibt es keinen Marktwert und kein Preisurteil."),
        effect: "Code in Billbee und bei eBay korrigieren",
        effectValue: Math.max(1, revenue90),
        linkQuery: s.setCode ?? s.nameRaw,
      });
      continue;
    }
    // Topseller mit negativer Marge: nicht auslisten, sondern EK/Preis pruefen.
    if (qty365 >= HIGH_SELLER_QTY_365 && s.dbIIPercent < 0) {
      recommendations.push({
        id: `daten_pruefen:marge:${s.articleId}`,
        kind: "daten_pruefen",
        title: `${shortName(s.nameRaw)}: ${qty365} Verkäufe im Jahr, aber negative Marge.`,
        detail: `DB II ${(s.dbIIPercent * 100).toFixed(0)} % bei Ø-VK ${s.avgVkRealized.toFixed(2)} € und EK ${(s.ek).toFixed(2)} €. Ein Bestseller macht selten Verlust: EK im Artikelstamm und Preis prüfen, nicht auslisten.`,
        effect: `DB II ≈ ${(s.dbIIPerUnit * qty365).toFixed(0)} € in 365 T`,
        effectValue: Math.max(1, Math.abs(s.dbIIPerUnit * qty365)),
        linkQuery: s.setCode ?? s.nameRaw,
      });
      continue;
    }
    // Stueckzahlen, die keine ganzen Zahlen sind, kommen bei Einzelkarten nicht vor.
    const fractional = (["30", "90", "365"] as const).some((w) => {
      const q = s.windows[w]?.qty;
      return q !== undefined && Math.abs(q - Math.round(q)) > 1e-9;
    });
    if (fractional) {
      recommendations.push({
        id: `daten_pruefen:menge:${s.articleId}`,
        kind: "daten_pruefen",
        title: `${shortName(s.nameRaw)}: krumme Stückzahl in den Verkäufen.`,
        detail: "Eine Karte wird nicht in Bruchteilen verkauft. Bestellungen oder Pack-Zuordnung in Billbee prüfen.",
        effect: "Verkaufszahlen unsicher",
        effectValue: Math.max(1, revenue90),
        linkQuery: s.setCode ?? s.nameRaw,
      });
    }
  }

  // Auslisten: JEDER Low-Runner (nicht nur der schlechteste einzelne Fall).
  // effectValue = |Lebenszeit-DB II| -- bereits eine "€ gesamt"-Groesse (Fix 4 unveraendert).
  for (const c of classified.filter((c) => c.articleClass === "low_runner")) {
    // Deckt der AKTUELLE Preis die Kosten (VK ueber der Deckungsbeitrags-Grenze), war der Verlust
    // historisch (alter Preis oder alter EK): kein Auslisten empfehlen.
    const row = sortimentByArticleId.get(c.article.articleId);
    if (row && row.listingVk !== null && row.listingVk >= row.corridor.contribution) continue;
    const dbIILifetime = c.article.windows.all?.dbII ?? 0;
    recommendations.push({
      id: `auslisten:${c.article.articleId}`,
      kind: "auslisten",
      title: `${shortName(c.article.nameRaw)} auslisten.`,
      detail: c.reason,
      effect: `Verlust bisher € ${Math.abs(dbIILifetime).toFixed(0)}`,
      effectValue: Math.abs(dbIILifetime),
      linkQuery: c.article.setCode ?? c.article.nameRaw,
    });
  }

  // Preis anpassen: JEDER Artikel unter dem MIN-Korridor (kein_ek-Artikel fallen hier
  // automatisch raus, siehe SortimentRow.priceStatus/FIX 1). "ziel_unerreichbar" ist bewusst
  // NICHT dabei: dort liegt die Marge schon vor Fixkosten unter dem Ziel, "VK anheben" bis MIN
  // waere kein sinnvoller Handlungsvorschlag, sondern Dauerrauschen (Signal ohne Aussage).
  // FIX 4: effectValue = Preis-Luecke/Stk x Hebel (max. aus Bestand ODER 90T-Velocity) --
  // "€ gesamt", NICHT mehr €/Stk. Der Hebel ist bewusst das Maximum aus Bestand (koennte man
  // sofort umpreisen) und 90T-Absatz (wird ohnehin in den naechsten ~3 Monaten verkauft),
  // weil beide Wege real Geld bewegen, unabhaengig davon, welcher Wert gerade groesser ist.
  for (const s of sortiment.filter((s) => s.priceStatus === "unter_min")) {
    const alertVk = s.listingVk ?? s.avgVkRealized;
    const gap = s.corridor.min - alertVk;
    const qty90 = s.windows["90"]?.qty ?? 0;
    const lever = Math.max(s.stock, qty90);
    // Nur wo es Nachfrage (mind. 3 Verkaeufe im Jahr oder 1 im Quartal) oder Bestand gibt: bei hunderten
    // "zu guenstig"-Karten ohne Verkaeufe und ohne Bestand waere das reines Rauschen.
    const qty365 = s.windows["365"]?.qty ?? 0;
    if (!(qty365 >= 3 || s.stock >= 1 || qty90 >= 1) || s.codeName?.mismatch) continue;
    const effectValue = gap * lever;
    recommendations.push({
      id: `preis_anpassen:${s.articleId}`,
      kind: "preis_anpassen",
      title: `${shortName(s.nameRaw)} VK anheben.`,
      detail: `Aktueller VK ${alertVk.toFixed(2)} € liegt unter dem MIN-Korridor ${s.corridor.min.toFixed(2)} €.`,
      effect:
        lever > 0
          ? `+ € ${effectValue.toFixed(0)} gesamt (${lever} Stk × ${gap.toFixed(2)} €/Stk)`
          : `+ € ${gap.toFixed(2)} / Stk (kein Bestand/Absatz zur Hochrechnung)`,
      effectValue,
      linkQuery: s.setCode ?? s.nameRaw,
    });
  }

  // Nachkaufen: JEDER Champion (Artikel mit ekMissing koennen laut Klassifikation nie
  // Champion sein, siehe FIX 1 -- kein zusaetzlicher Filter hier noetig).
  // FIX 4: effectValue = Erwartungswert der naechsten ~3 Monate (DB II/Stk x 90T-Velocity),
  // NICHT mehr die Lebenszeit-DB-II-Summe -- die sagt nichts darueber aus, was ein Nachkauf
  // heute noch bringt (siehe KONZEPT §2 Bundle-Falle: Lebenszeit-Zahlen taeuschen).
  // Alle faelligen Artikel (siehe reorder.ts: Mindestbestand aus Billbee oder rechnerisch knapp UND es lohnt sich;
  // zurueckgestellte erscheinen nicht), nicht mehr nur Champions.
  for (const c of classified) {
    const row = sortimentByArticleId.get(c.article.articleId);
    // Ohne bekannten EK keine Kaufempfehlung (dort steht stattdessen "EK pflegen", siehe FIX 1).
    if (!row?.reorderDue || row.ekMissing) continue;
    const cover = row.stockMonthsCover ?? null;
    const dbIIPerUnit = row?.dbIIPerUnit ?? 0;
    const dbIIPercentLifetime = row?.dbIIPercent ?? 0;
    const qty90 = c.article.windows["90"]?.qty ?? 0;
    const expectedDbII = dbIIPerUnit * qty90;
    recommendations.push({
      id: `nachkaufen:${c.article.articleId}`,
      kind: "nachkaufen",
      title: `${shortName(c.article.nameRaw)} nachkaufen.`,
      detail:
        (row.reorderReason === "mindestbestand" ? `Bestand ${c.article.stock} liegt auf oder unter dem Mindestbestand ${row.minStock}. ` : row.reorderReason === "ausverkauft" ? "Ausverkauft bei laufendem Absatz. " : "Bestand wird knapp. ") +
        `Empfehlung: ${row.reorderQty ?? 1} Stk nachbestellen. ` +
        c.reason +
        (row?.today ? ` Bestand ${c.article.stock} Stk${cover !== null ? ` (reicht ca. ${cover.toFixed(1).replace(".", ",")} Monate)` : ""}. Nachkauf höchstens zu ${row.today.maxEk25 !== null ? row.today.maxEk25.toFixed(2) : "–"} € EK${row.market?.value != null ? `, Marktwert ${row.market.value.toFixed(2)} €` : ""}.` : ""),
      effect: `≈ € ${expectedDbII.toFixed(0)} / 90 T erwartet (DB II ${(dbIIPercentLifetime * 100).toFixed(0)}% · ${dbIIPerUnit.toFixed(2)} €/Stk × ${qty90} Stk)`,
      effectValue: expectedDbII,
      linkQuery: c.article.setCode ?? c.article.nameRaw,
    });
  }

  // Ladenhüter: EIN Sammel-Eintrag mit aufklappbarer Artikelliste (nicht
  // hunderte Einzelzeilen) -- Liste auf die groessten Kapitalbinder gedeckelt,
  // vollstaendige Aufschluesselung ueber /sortiment?klasse=ladenhueter.
  // FIX 2: boundCapital = Bestand x EK/Stk (siehe `boundCapitalOf`), NICHT mehr der
  // Lebenszeit-EK bereits verkaufter Stuecke. Artikel ohne Bestandsimport (`null`) werden
  // NICHT als 0 mitsummiert (siehe Filter unten), sondern separat ausgewiesen.
  // Dazu die langsamen Kapitalbinder: Bestand reicht ueber 12 Monate oder seit 90 Tagen nichts verkauft.
  const ladenhueter = classified.filter((c) => c.articleClass === "ladenhueter");
  const slow = classified.filter((c) => {
    if (c.articleClass === "ladenhueter" || !c.article.active || c.article.stock <= 0) return false;
    const r = sortimentByArticleId.get(c.article.articleId);
    const noSale90 = (c.article.windows["90"]?.qty ?? 0) === 0 && (c.article.windows["365"]?.qty ?? 0) > 0;
    return noSale90 || (r?.stockMonthsCover ?? 0) > 12;
  });
  if (ladenhueter.length + slow.length > 0) {
    const lotRows = [...ladenhueter.map((c) => ({ c, why: "Ladenhüter" })), ...slow.map((c) => ({ c, why: (sortimentByArticleId.get(c.article.articleId)?.stockMonthsCover ?? 0) > 12 ? "Bestand reicht über 12 Monate" : "kein Verkauf in 90 Tagen" }))];
    const items: RecommendationLotItem[] = lotRows
      .map(({ c, why }) => ({
        articleId: c.article.articleId,
        nameRaw: c.article.nameRaw,
        setCode: c.article.setCode,
        boundCapital: boundCapitalOf(c.article),
        marketValue: sortimentByArticleId.get(c.article.articleId)?.market?.value ?? null,
        why,
      }))
      .sort((a, b) => (b.boundCapital ?? -1) - (a.boundCapital ?? -1));
    const knownItems = items.filter((i): i is RecommendationLotItem & { boundCapital: number } => i.boundCapital !== null);
    const unknownStockCount = items.length - knownItems.length;
    const boundCapital = knownItems.reduce((sum, i) => sum + i.boundCapital, 0);
    const unknownNote =
      unknownStockCount > 0
        ? ` ${unknownStockCount} davon ohne Bestandsimport -- Bestand unbekannt, nicht mitgerechnet.`
        : "";
    recommendations.push({
      id: "lot_bilden",
      kind: "lot_bilden",
      title: "Kapitalbinder abverkaufen.",
      detail: `${ladenhueter.length} Ladenhüter (0 Verk. in 365 T, zusammen € ${knownItems.filter((i) => i.why === "Ladenhüter").reduce((n, i) => n + i.boundCapital, 0).toFixed(0)} gebunden) und ${slow.length} langsame Kapitalbinder (Bestand reicht über 12 Monate oder seit 90 Tagen kein Verkauf) — abverkaufen oder als Lot bündeln.${unknownNote}`,
      effect: `≈ € ${boundCapital.toFixed(0)} gebunden`,
      effectValue: boundCapital,
      items: items.slice(0, 50),
    });
  }

  recommendations.sort((a, b) => {
    // FIX 1: "EK pflegen" ist eine Datenqualitaets-Warnung, kein €-Effekt-Ranking-Kandidat
    // -- sie steht IMMER ganz oben, unabhaengig von effectValue.
    const aIsEkPflegen = a.kind === "ek_pflegen";
    const bIsEkPflegen = b.kind === "ek_pflegen";
    if (aIsEkPflegen !== bIsEkPflegen) return aIsEkPflegen ? -1 : 1;
    // Daten pruefen (Eingabefehler) vor den €-Empfehlungen, untereinander nach Umsatz-Gewicht.
    const aIsData = a.kind === "daten_pruefen";
    const bIsData = b.kind === "daten_pruefen";
    if (aIsData !== bIsData) return aIsData ? -1 : 1;
    const diff = Math.abs(b.effectValue) - Math.abs(a.effectValue);
    if (diff !== 0) return diff;
    return RECOMMENDATION_KIND_PRIORITY[a.kind] - RECOMMENDATION_KIND_PRIORITY[b.kind];
  });

  return recommendations;
}

function shortName(name: string): string {
  return name.replace(/^Yu-Gi-Oh!\s*/i, "").replace(/^\d+x\s*/i, "").slice(0, 60);
}
