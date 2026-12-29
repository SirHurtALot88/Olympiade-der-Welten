"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import type { SortimentRow, SortimentMarket } from "@/lib/dashboard/viewModel";
import type { ArticleClass } from "@/lib/pricing/classification";
import type { SaleWindowKey } from "@/lib/parsing/date";
import { LABELS_DE } from "@/lib/dashboard/viewModel";
import { normalizedNameKey } from "@/lib/parsing/name";
import {
  MARKET_FILTER_HINT,
  MARKET_FILTER_LABEL,
  MARKET_FILTER_ORDER,
  countMarketFilters,
  matchesMarketFilter,
  type MarketFilter,
} from "@/lib/dashboard/marketFilter";
import { formatEuro, formatEuroCents, formatPercent } from "@/lib/format";
import { AppShell } from "@/components/shell/AppShell";
import { PreisBoard } from "./PreisBoard";
import { TASKS, isTaskKey, matchesTask, type ReportHint, type TaskKey } from "@/lib/dashboard/tasks";
import { KapitalPanel } from "./KapitalPanel";
import type { SortimentCounts } from "@/lib/dashboard/sortimentSplit";
import { ArtikelDetail } from "./ArtikelDetail";
import { daysSince } from "./PreisBoard";
import { PreisUeberblick, type BandPoint, type ClassPick } from "./PreisUeberblick";
import { KARTENART_FARBE, ORDNER, type Kartenart } from "@/lib/market/kartenart";
import { BOARD_SORT_LABEL, DEFAULT_BOARD_SORT, sortBoard, type BoardSortKey } from "@/lib/dashboard/board";
import { useColumnWidths, type ColumnDef } from "@/components/table/useColumnWidths";
import { ResizableColgroup, ResizableThead, ResetColumnsButton } from "@/components/table/ResizableTable";
import { parseSpielParam, spielVonName, SPIELE, SPIEL_NAMEN, type Spiel } from "@/lib/parsing/cardFilter";
import type { LagerwertPunkt } from "@/lib/ebay/lagerwertVerlauf";
import { MicroVelocity, Corridor, STATUS_PILL, statusPill } from "@/components/sortiment/preisAnzeige";

const WINDOW_ORDER: { key: SaleWindowKey; label: string }[] = [
  { key: "30", label: "30 T" },
  { key: "90", label: "90 T" },
  { key: "365", label: "365 T" },
  { key: "all", label: "Lebenszeit" },
];

const CLASS_ORDER: ArticleClass[] = ["champion", "solide", "beobachten", "faellt_ab", "low_runner", "ladenhueter"];
/** SortimentRow.priceStatus statt costEngine.PriceStatus (FIX 1): enthaelt zusaetzlich
 * "kein_ek" fuer Artikel ohne jeden EK-Anhaltspunkt. */
type RowPriceStatus = SortimentRow["priceStatus"];
const STATUS_ORDER: RowPriceStatus[] = ["unter_min", "im_korridor", "ueber_gut", "kein_ek"];

const MARKET_PILL: Record<SortimentMarket["status"], { cls: string; label: string }> = {
  zu_guenstig: { cls: "p-warn", label: "zu günstig" },
  im_korridor: { cls: "p-good", label: "im Rahmen" },
  zu_teuer: { cls: "p-mkt", label: "zu teuer" },
};

function marketHow(m: SortimentMarket): string {
  if (m.range) return `${m.range.variants} Varianten im Set, die Seltenheit lässt sich nicht eindeutig zuordnen — Spanne statt Einzelwert`;
  if (m.how === "seltenheit") return "Mittelwert (Cardmarket-Trend, Ø 1/7/30 Tage, letzter EK) der Variante mit der Seltenheit aus deinem Titel";
  if (m.how === "einzige_variante") return "Mittelwert aus Cardmarket und deinem Ø EK (die Karte hat im Set nur eine Variante)";
  return "Mittelwert aus Cardmarket-Trend, Ø 1/7/30 Tage und deinem EK (doppelt)";
}

type ColId =
  | "artikel"
  | "verkaeufe"
  | "letzterverkauf"
  | "umsatz"
  | "avgpreis"
  | "listingvk"
  | "marktwert"
  | "zielspanne"
  | "marktampel"
  | "marktmarge"
  | "korridor"
  | "ek"
  | "dbI"
  | "dbII"
  | "dbIII"
  | "dbIIpct"
  | "dbIIIpct"
  | "klasse"
  | "kartenart"
  | "rarity"
  | "status"
  | "stock"
  | "potvk"
  | "stockcover";

const COLS: ColumnDef<ColId>[] = [
  { id: "artikel", label: "Artikel", def: 276, min: 170 },
  { id: "verkaeufe", label: "Verkäufe", def: 84, min: 60, align: "r" },
  { id: "letzterverkauf", label: "Letzter Verkauf", def: 120, min: 90, align: "r" },
  { id: "umsatz", label: "Umsatz", def: 96, min: 70, align: "r" },
  { id: "avgpreis", label: "Ø Preis (Fenster)", def: 84, min: 65, align: "r" },
  // Aktueller VK = Preis aus dem Billbee-Artikelstamm; der eBay-Shop-Preis ist nur Rückfall.
  { id: "listingvk", label: "Akt. VK", def: 104, min: 80, align: "r" },
  // Cardmarket-Block: was kostet die Karte heute (Marktwert), wo sollte der VK stehen (25-33 %
  // Deckungsbeitrag bei Nachkauf zum Marktwert), und stimmt dein VK damit ueberein.
  { id: "marktwert", label: "Marktwert", def: 112, min: 80, align: "r" },
  { id: "zielspanne", label: "Empf. VK 25–33 %", def: 140, min: 100, align: "r" },
  { id: "marktampel", label: "VK vs. Markt", def: 108, min: 85 },
  { id: "marktmarge", label: "Marge bei Nachkauf", def: 100, min: 80, align: "r" },
  // Direkt neben dem Listen-VK: der Marker IM Korridor IST dieser VK -- nebeneinander
  // liest man "Preis" und "wo steht er im Korridor" in einem Blick (PAGES_CONCEPT §3).
  { id: "korridor", label: "Preis-Korridor", def: 182, min: 120 },
  { id: "ek", label: "Preis EK", def: 82, min: 65, align: "r" },
  { id: "dbI", label: "DB I/Stk", def: 84, min: 65, align: "r" },
  { id: "dbII", label: "DB II/Stk", def: 88, min: 65, align: "r" },
  // DB III = DB II abzueglich Fixkostenanteil. DB II sagt "lohnt der einzelne
  // Verkauf", DB III sagt "traegt der Artikel seinen Anteil an Shop, Billbee,
  // Lexoffice, Raumkosten und Lizenzen". Bei Billigkarten liegen beide weit
  // auseinander -- genau dort faellt die Sortimentsentscheidung.
  { id: "dbIII", label: "DB III/Stk", def: 92, min: 65, align: "r" },
  { id: "dbIIpct", label: "DB II %", def: 76, min: 60, align: "r" },
  { id: "dbIIIpct", label: "DB III %", def: 80, min: 60, align: "r" },
  { id: "klasse", label: "Klasse", def: 100, min: 80 },
  // Chris' Ordnerstruktur: Kartenart (Synchro, Xyz, Zauber ...) und Seltenheit, damit man zum Auslisten schnell die Karten im Ordner findet
  { id: "kartenart", label: "Kategorie", def: 130, min: 90 },
  { id: "rarity", label: "Rarität", def: 130, min: 90 },
  { id: "status", label: "Status", def: 116, min: 90 },
  { id: "stock", label: "Stk", def: 62, min: 50, align: "r" },
  { id: "potvk", label: "pot. VK€", def: 90, min: 70, align: "r" },
  { id: "stockcover", label: "Stk > VK", def: 90, min: 70, align: "r" },
];

const SORTABLE_COLS: ColId[] = [
  "verkaeufe",
  "letzterverkauf",
  "umsatz",
  "avgpreis",
  "listingvk",
  "marktwert",
  "zielspanne",
  "marktampel",
  "marktmarge",
  "ek",
  "dbI",
  "dbII",
  "dbIII",
  "dbIIpct",
  "dbIIIpct",
  "stock",
  "potvk",
  "stockcover",
];

const STORAGE_KEY = "lec.sortimentPage.colWidths.v3";
const PAGE_SIZE = 100;
const PAGE_SIZE_PHONE = 25;

interface Props {
  /** Nur nicht ausgeblendete Zeilen; die ausgeblendeten holt die Seite bei Bedarf über /api/sortiment-hidden nach (U2). */
  rows: SortimentRow[];
  /** Zähler, die früher im Browser über ALLE Zeilen gebildet wurden (jetzt auf dem Server, damit sie gleich bleiben). */
  serverCounts: SortimentCounts;
  /** Doppelte und Aufgaben-Zähler über alle nicht ausgeblendeten Zeilen, auch die ruhenden, die erst bei Bedarf nachkommen. */
  serverDupGroups: Record<string, string>;
  serverTasks: Record<TaskKey, number>;
  /** Ausgelaufene ohne Bestand: kommen erst mit „Ausgelaufene“ oder per Direktlink (/api/sortiment-hidden?teil=ruhend). */
  ruhendCount: number;
  totalCount: number;
  activeCount: number;
  discontinuedCount: number;
  ladenhueterCount: number;
  /** articleId -> Bildkennung; fehlt ein Artikel, gibt es (noch) kein Bild. */
  imageVersions: Record<string, string>;
  /** Zielband (25–33 %) an log-verteilten Marktwerten, fuer die Grafik. */
  band: BandPoint[];
  /** Hinweis, wenn der Kampagnenbericht veraltet ist (ab 35 Tagen), sonst null. */
  reportHint?: ReportHint | null;
  /** Wöchentlich festgehaltener Wert der aktiven eBay-Angebote: neuester Punkt und der davor. */
  ebayLager?: { aktuell: LagerwertPunkt | null; davor: LagerwertPunkt | null };
}

function imageSrc(articleId: string, version: string): string {
  return `/api/article-image/${encodeURIComponent(articleId)}?v=${encodeURIComponent(version)}`;
}

function sortValue(row: SortimentRow, colId: ColId, window: SaleWindowKey): number {
  const w = row.windows[window];
  switch (colId) {
    case "verkaeufe":
      return w?.qty ?? 0;
    case "letzterverkauf":
      // jüngster Verkauf = größter Wert; ohne Verkauf ganz hinten
      return row.lastSoldAt ? Date.parse(row.lastSoldAt) : Number.NEGATIVE_INFINITY;
    case "umsatz":
      return w?.revenue ?? 0;
    case "avgpreis":
      return w?.avgPrice ?? 0;
    case "listingvk":
      return row.listingVk ?? -1;
    case "ek":
      return row.ek;
    case "dbI":
      return row.dbIPerUnit;
    case "dbII":
      return row.dbIIPerUnit;
    case "dbIII":
      return row.dbIIIPerUnit;
    case "dbIIpct":
      return row.dbIIPercent;
    case "dbIIIpct":
      return row.dbIIIPercent;
    case "stock":
      return row.stock;
    case "potvk":
      return row.potentialRevenue ?? -1;
    case "stockcover":
      return row.stockMonthsCover ?? -1;
    case "marktwert":
      return row.market?.value ?? row.market?.range?.max ?? -1;
    case "zielspanne":
      return row.market?.targetMin ?? -1;
    case "marktmarge":
      return row.market?.margin ?? -9;
    case "marktampel":
      // zu guenstig oben (liegengelassenes Geld), dann zu teuer, dann im Rahmen, ohne Urteil unten
      return !row.market || !row.market.rated ? -1 : row.market.status === "zu_guenstig" ? 3 : row.market.status === "zu_teuer" ? 2 : 1;
    default:
      return 0;
  }
}

export function SortimentPage({ rows: visibleRows, serverCounts, serverDupGroups, serverTasks, ruhendCount, totalCount, activeCount, discontinuedCount, ladenhueterCount, imageVersions, band, reportHint, ebayLager }: Props) {
  const [preview, setPreview] = useState<{ src: string; x: number; y: number } | null>(null);
  const searchParams0 = useSearchParams();
  // Weitere Filter stehen als kommagetrennte Flags in der Adresse, damit Neuladen und Zurueck sie behalten.
  const initialFlags = new Set((searchParams0.get("flags") ?? "").split(",").filter(Boolean));
  const [detailId, setDetailId] = useState<string | null>(searchParams0.get("artikel"));
  // Ausgeblendete Zeilen werden erst geladen, wenn sie gebraucht werden (Ausgeblendete, Bei eBay beendet, Direktlink auf einen ausgeblendeten Artikel).
  // Das Ergebnis gehört zu genau der sichtbaren Liste, zu der es geladen wurde: ändert sich diese (Ein-/Ausblenden, neuer Import), ist es veraltet.
  const [hiddenLoaded, setHiddenLoaded] = useState<{ base: SortimentRow[]; rows: SortimentRow[] | null; error: boolean } | null>(null);
  const hiddenCurrent = hiddenLoaded && hiddenLoaded.base === visibleRows ? hiddenLoaded : null;
  const hiddenRows = hiddenCurrent?.rows ?? null;
  const hiddenError = hiddenCurrent?.error ?? false;
  // Ruhende Zeilen (ausgelaufen, ohne Bestand) genauso: erst mit „Ausgelaufene“ oder per Direktlink (Chris 12.12.2026, schnelleres erstes Laden).
  const [ruhendLoaded, setRuhendLoaded] = useState<{ base: SortimentRow[]; rows: SortimentRow[] | null; error: boolean } | null>(null);
  const ruhendCurrent = ruhendLoaded && ruhendLoaded.base === visibleRows ? ruhendLoaded : null;
  const ruhendRows = ruhendCurrent?.rows ?? null;
  const ruhendError = ruhendCurrent?.error ?? false;
  const rows = useMemo(() => {
    if (!hiddenRows && !ruhendRows) return visibleRows;
    const have = new Set(visibleRows.map((r) => r.articleId));
    const extra = [...(ruhendRows ?? []), ...(hiddenRows ?? [])].filter((r) => {
      if (have.has(r.articleId)) return false;
      have.add(r.articleId);
      return true;
    });
    return [...visibleRows, ...extra];
  }, [visibleRows, hiddenRows, ruhendRows]);
  const detailRow = useMemo(() => (detailId ? rows.find((r) => r.articleId === detailId) ?? null : null), [detailId, rows]);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [selectedWindow, setSelectedWindow] = useState<SaleWindowKey>(
    (searchParams.get("fenster") as SaleWindowKey | null) ?? "90"
  );
  const [classFilter, setClassFilter] = useState<Set<ArticleClass>>(() => {
    const raw = searchParams.get("klasse");
    const set = new Set<ArticleClass>(raw ? raw.split(",").filter((c): c is ArticleClass => CLASS_ORDER.includes(c as ArticleClass)) : []);
    // Alter Link (?flags=ladenhueter): der Klassen-Filter "Ladenhüter" ist derselbe Filter.
    if (initialFlags.has("ladenhueter")) set.add("ladenhueter");
    return set;
  });
  const [spielFilter, setSpielFilter] = useState<Spiel | null>(() => parseSpielParam(searchParams.get("spiel")));
  const [ordnerFilter, setOrdnerFilter] = useState<string>(searchParams.get("ordner") ?? "");
  const [artFilter, setArtFilter] = useState<string>(searchParams.get("art") ?? "");
  const [statusFilter, setStatusFilter] = useState<Set<RowPriceStatus>>(new Set());
  const [marketFilter, setMarketFilter] = useState<Set<MarketFilter>>(() => {
    const raw = searchParams.get("markt");
    return raw ? new Set(raw.split(",").filter((m): m is MarketFilter => MARKET_FILTER_ORDER.includes(m as MarketFilter))) : new Set();
  });
  // Eingrenzung aus dem Balkendiagramm: Marktwert-Klasse.
  const [valueRange, setValueRange] = useState<{ lo: number; hi: number; label: string } | null>(null);
  const [onlySoldOut, setOnlySoldOut] = useState(initialFlags.has("ausverkauft"));
  const [onlyEnded, setOnlyEnded] = useState(initialFlags.has("ebaybeendet"));
  const endedCount = serverCounts.ended;
  const [onlyLife, setOnlyLife] = useState(initialFlags.has("lebenszyklus"));
  const lifeCount = serverCounts.life;
  const [onlyNoShop, setOnlyNoShop] = useState(initialFlags.has("nichtimshop"));
  // Nur sinnvoll, wenn der eBay-Shop-Abruf schon gelaufen ist (mindestens ein Artikel hat einen bestaetigten Shop-Preis)
  const shopSynced = serverCounts.shopSynced;
  // Nach einem Kampagnenbericht ist eBay die Wahrheit (Chris, 02.12.2026): „nicht aktiv bei eBay“ = Billbee führt den Artikel, der Bericht aber nicht als aktives Angebot
  const campaignSynced = serverCounts.campaignSynced;
  const notAtEbay = useMemo(
    () => (r: (typeof rows)[number]) => (campaignSynced ? r.active && !r.hidden && r.ebayActive !== true && !r.ebayEndedAt : shopSynced && r.active && !r.hidden && !r.ebayListed && !r.ebayEndedAt),
    [campaignSynced, shopSynced]
  );
  const noShopCount = useMemo(() => rows.filter(notAtEbay).length, [rows, notAtEbay]);
  const [onlyMarked, setOnlyMarked] = useState(initialFlags.has("auslistenmarkiert"));
  const markedCount = serverTasks.markiert;
  const [onlyDup, setOnlyDup] = useState(initialFlags.has("doppelt"));
  // Unstimmige Verkaufsfenster (S3): ein längeres Fenster war kleiner als ein kürzeres und wurde durch das kürzere ersetzt – Spur zu Zuordnungsfehlern.
  const [onlyWindowsFixed, setOnlyWindowsFixed] = useState(initialFlags.has("fensterfix"));
  const windowsFixedCount = useMemo(() => rows.filter((r) => r.windowsFixed === true && !r.hidden).length, [rows]);
  // Doppelte über ALLE nicht ausgeblendeten Zeilen (auch die ruhenden, die noch nicht geladen sind): vom Server.
  const dupGroups = useMemo(() => new Map(Object.entries(serverDupGroups)), [serverDupGroups]);
  // Aufgaben-Reiter (Tagesgeschaeft): fester Filter mit Zaehler, per ?aufgabe=... aufrufbar
  const [task, setTask] = useState<TaskKey>(() => {
    const v = searchParams0.get("aufgabe");
    // Alter Link (?flags=nachbestellen): die Aufgabe "Nachbestellen" zeigt dieselbe Menge.
    return isTaskKey(v) ? v : initialFlags.has("nachbestellen") ? "nachbestellen" : "alle";
  });
  const dupIds = useMemo(() => new Set(dupGroups.keys()), [dupGroups]);
  const counts = serverTasks;
  // Auswahl und Vormerkung (nur Markierung in LEC; bei eBay passiert nichts)
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [markedLocal, setMarkedLocal] = useState<Map<string, boolean>>(new Map());
  const [markBusy, setMarkBusy] = useState(false);
  const [bulkNote, setBulkNote] = useState<{ ids: string[] } | null>(null);
  useEffect(() => {
    setSelected(new Set());
    setBulkNote(null);
  }, [task]);
  useEffect(() => {
    if (!bulkNote) return;
    const t = window.setTimeout(() => setBulkNote(null), 10_000);
    return () => window.clearTimeout(t);
  }, [bulkNote]);
  async function markMany(ids: string[], on: boolean) {
    setMarkBusy(true);
    try {
      const done: string[] = [];
      for (const id of ids) {
        const r = await fetch(`/api/article-delist/${encodeURIComponent(id)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ marked: on }) });
        if (r.ok) done.push(id);
      }
      setMarkedLocal((prev) => {
        const next = new Map(prev);
        for (const id of done) next.set(id, on);
        return next;
      });
      if (done.length > 0) router.refresh();
      return done;
    } finally {
      setMarkBusy(false);
    }
  }
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = (ids: string[], on: boolean) => setSelected(on ? new Set(ids) : new Set());
  // Bestandsfilter: nur Artikel mit genau dieser Menge (zählt als "mit Bestand", auch ohne den Standardfilter)
  const [stockBand, setStockBand] = useState<"1" | "2-3" | "4-9" | "10+" | null>(() => {
    const v = searchParams0.get("bestand");
    return v === "1" || v === "2-3" || v === "4-9" || v === "10+" ? v : null;
  });
  const [boardReverse, setBoardReverse] = useState(searchParams0.get("rev") === "1");
  const [onlyMarketFalling, setOnlyMarketFalling] = useState(initialFlags.has("marktfaellt"));
  const [onlyNameCheck, setOnlyNameCheck] = useState(initialFlags.has("namecheck"));
  // Ansicht: "kompakt" = Preis-Board (eine Frage je Zeile), "alles" = alle Spalten wie bisher.
  const [view, setView] = useState<"kompakt" | "alles">(searchParams.get("ansicht") === "alles" ? "alles" : "kompakt");
  const [boardSort, setBoardSort] = useState<BoardSortKey>(((searchParams.get("sort") as BoardSortKey | null) && (searchParams.get("sort") as string) in BOARD_SORT_LABEL ? searchParams.get("sort") : DEFAULT_BOARD_SORT) as BoardSortKey);
  // Standardmaessig nur AKTIVE Artikel zeigen (Billbee-Artikelstamm-Katalog);
  // ausgelaufene (nur in der Verkaufshistorie bekannte) Artikel sind ein
  // expliziter Opt-in, sonst dominieren tote Alt-Artikel die Liste.
  const [showDiscontinued, setShowDiscontinued] = useState(initialFlags.has("ausgelaufen"));
  const [showHidden, setShowHidden] = useState(initialFlags.has("ausgeblendet"));
  const artCounts = useMemo(() => {
    const art = new Map<string, number>();
    const ordner = new Map<string, number>();
    for (const r of rows) {
      if (r.hidden || !r.active) continue;
      if (r.kartenart) art.set(r.kartenart, (art.get(r.kartenart) ?? 0) + 1);
      if (r.ordner) ordner.set(r.ordner, (ordner.get(r.ordner) ?? 0) + 1);
    }
    return { art, ordner };
  }, [rows]);
  const hiddenCount = serverCounts.hidden;
  const needHidden = showHidden || onlyEnded || (detailId !== null && !visibleRows.some((r) => r.articleId === detailId));
  useEffect(() => {
    if (!needHidden || hiddenRows !== null || hiddenError) return;
    let alive = true;
    fetch("/api/sortiment-hidden")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { rows: SortimentRow[] }) => alive && setHiddenLoaded({ base: visibleRows, rows: d.rows, error: false }))
      .catch(() => alive && setHiddenLoaded({ base: visibleRows, rows: null, error: true }));
    return () => {
      alive = false;
    };
  }, [needHidden, hiddenRows, hiddenError, visibleRows]);
  const hiddenLoading = needHidden && hiddenRows === null && !hiddenError;
  const needRuhend = ruhendCount > 0 && (showDiscontinued || onlyMarked || task === "markiert" || query.trim().length > 0 || (detailId !== null && !visibleRows.some((r) => r.articleId === detailId)));
  useEffect(() => {
    if (!needRuhend || ruhendRows !== null || ruhendError) return;
    let alive = true;
    fetch("/api/sortiment-hidden?teil=ruhend")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { rows: SortimentRow[] }) => alive && setRuhendLoaded({ base: visibleRows, rows: d.rows, error: false }))
      .catch(() => alive && setRuhendLoaded({ base: visibleRows, rows: null, error: true }));
    return () => {
      alive = false;
    };
  }, [needRuhend, ruhendRows, ruhendError, visibleRows]);
  const ruhendLoading = needRuhend && ruhendRows === null && !ruhendError;
  // Standard: nur Artikel mit Bestand (Chris, 14.10.). Ist im ganzen Sortiment gar kein Bestand bekannt
  // (Artikelstamm nicht importiert), wird nicht gefiltert, sonst bliebe die Liste leer.
  const [showNoStock, setShowNoStock] = useState(initialFlags.has("ohnebestand"));
  const stockKnown = serverCounts.stockKnown;
  const stockFilter = !showNoStock && stockKnown;
  // Handy (bis 760 px): 25 statt 100 Zeilen je Seite, sonst wird die Seite fast 50.000 px lang.
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const f = () => setPhone(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const pageSize = phone ? PAGE_SIZE_PHONE : PAGE_SIZE;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => setVisibleCount(pageSize), [pageSize]);
  const [sort, setSort] = useState<{ colId: ColId; dir: "asc" | "desc" }>({ colId: "verkaeufe", dir: "desc" });

  const columnWidths = useColumnWidths(COLS, STORAGE_KEY);

  // URL-Query-Sync (q/fenster/klasse), so dass Links von Top/Flop und
  // Empfehlungen (?q=…, ?klasse=ladenhueter) die Filter vorbelegen koennen.
  useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (selectedWindow !== "90") params.set("fenster", selectedWindow);
    if (classFilter.size > 0) params.set("klasse", Array.from(classFilter).join(","));
    if (spielFilter) params.set("spiel", spielFilter);
    if (ordnerFilter) params.set("ordner", ordnerFilter);
    if (artFilter) params.set("art", artFilter);
    if (marketFilter.size > 0) params.set("markt", Array.from(marketFilter).join(","));
    if (task !== "alle") params.set("aufgabe", task);
    if (view === "alles") params.set("ansicht", "alles");
    if (boardSort !== DEFAULT_BOARD_SORT) params.set("sort", boardSort);
    if (boardReverse) params.set("rev", "1");
    if (stockBand) params.set("bestand", stockBand);
    const flags = [
      onlySoldOut && "ausverkauft",
      onlyDup && "doppelt",
      onlyWindowsFixed && "fensterfix",
      onlyMarked && "auslistenmarkiert",
      onlyNoShop && "nichtimshop",
      onlyLife && "lebenszyklus",
      onlyEnded && "ebaybeendet",
      onlyMarketFalling && "marktfaellt",
      onlyNameCheck && "namecheck",
      showNoStock && "ohnebestand",
      showDiscontinued && "ausgelaufen",
      showHidden && "ausgeblendet",
    ].filter(Boolean);
    if (flags.length > 0) params.set("flags", flags.join(","));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, selectedWindow, classFilter, spielFilter, ordnerFilter, artFilter, marketFilter, task, view, boardSort, boardReverse, stockBand, onlySoldOut, onlyDup, onlyWindowsFixed, onlyLife, onlyMarked, onlyNoShop, onlyEnded, onlyMarketFalling, onlyNameCheck, showNoStock, showDiscontinued, showHidden]);

  function toggleClass(cls: ArticleClass) {
    setClassFilter((prev) => {
      const next = new Set(prev);
      if (next.has(cls)) next.delete(cls);
      else next.add(cls);
      return next;
    });
    setVisibleCount(pageSize);
  }

  function toggleStatus(status: RowPriceStatus) {
    setStatusFilter((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
    setVisibleCount(pageSize);
  }

  function toggleMarket(f: MarketFilter) {
    setMarketFilter((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
    setVisibleCount(pageSize);
  }

  function pickClass(p: ClassPick) {
    setValueRange({ lo: p.lo, hi: p.hi, label: p.label });
    setMarketFilter(new Set([p.verdict]));
    setVisibleCount(pageSize);
  }

  function handleSort(colId: ColId) {
    setSort((prev) =>
      prev.colId === colId ? { colId, dir: prev.dir === "desc" ? "asc" : "desc" } : { colId, dir: "desc" }
    );
  }

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().length > 0 ? normalizedNameKey(query) : "";
    const upperQuery = query.trim().toUpperCase();
    // Ausgeblendete nur in der eigenen Ansicht (zum Wieder-Einblenden), sonst nirgends.
    // Bei eBay beendet, in Billbee noch gefuehrt: alle (auch die automatisch ausgeblendeten), damit man sie in Billbee deaktivieren kann.
    let result = onlyEnded ? rows.filter((r) => !!r.ebayEndedAt && r.active) : rows.filter((r) => (showHidden ? r.hidden === true : r.hidden !== true));
    if (spielFilter) result = result.filter((r) => spielVonName(r.nameRaw) === spielFilter);

    if (normalizedQuery) {
      result = result.filter(
        (r) =>
          normalizedNameKey(r.nameRaw).includes(normalizedQuery) ||
          (r.setCode ? r.setCode.toUpperCase().includes(upperQuery) : false)
      );
    }
    if (classFilter.size > 0) {
      result = result.filter((r) => classFilter.has(r.articleClass));
    }
    if (statusFilter.size > 0) {
      result = result.filter((r) => statusFilter.has(r.priceStatus));
    }
    if (ordnerFilter) result = result.filter((r) => r.ordner === ordnerFilter);
    if (artFilter) result = result.filter((r) => r.kartenart === artFilter);
    if (marketFilter.size > 0) {
      result = result.filter((r) => matchesMarketFilter(r.market, marketFilter));
    }
    if (valueRange) {
      result = result.filter((r) => {
        const v = r.market?.value;
        return v != null && v >= valueRange.lo && v < valueRange.hi;
      });
    }
    if (onlyNameCheck) {
      result = result.filter((r) => r.codeName?.mismatch);
    }
    if (stockBand) {
      const [lo, hi] = stockBand === "10+" ? [10, Infinity] : stockBand.split("-").map(Number).concat(stockBand.includes("-") ? [] : [Number(stockBand)]);
      result = result.filter((r) => r.stock >= lo && r.stock <= (hi ?? lo));
    }
    if (onlyDup) {
      result = result.filter((r) => dupGroups.has(r.articleId));
    }
    if (onlyWindowsFixed) {
      result = result.filter((r) => r.windowsFixed === true);
    }
    if (onlyLife) {
      result = result.filter((r) => !!r.lifecycle);
    }
    if (onlyMarked) {
      result = result.filter((r) => !!r.delistMarkedAt);
    }
    if (onlyNoShop) {
      result = result.filter((r) => notAtEbay({ ...r, hidden: false }));
    }
    if (onlySoldOut) {
      result = result.filter((r) => r.stock <= 0 && r.active && r.velocity[1] > 0);
    }
    if (onlyMarketFalling) {
      result = result.filter((r) => r.stock > 0 && r.market?.trend7vs30 != null && r.market.trend7vs30 < -0.05);
    }
    if (!showDiscontinued && !showHidden && !onlyEnded) {
      // Zum Auslisten vorgemerkte (auch die nach 30 Tagen aus der Übersicht verschwundenen) bleiben über Suche und Filter auffindbar.
      const vorgemerktFinden = !!normalizedQuery || onlyMarked || task === "markiert";
      result = result.filter((r) => r.active || (vorgemerktFinden && !!r.delistMarkedAt));
    }
    // Mit Suchbegriff (z. B. Link aus den Empfehlungen) auch ausverkaufte Artikel zeigen.
    if (task !== "alle") {
      result = result.filter((r) => matchesTask(task, r, dupIds));
    }
    if (task === "alle" && stockFilter && !showHidden && !normalizedQuery && !onlySoldOut && !onlyDup && !onlyWindowsFixed && !onlyLife && !onlyMarked && !onlyNoShop && !onlyEnded && !stockBand) {
      // Ohne Bestand bleiben aktive Artikel sichtbar, die man nachbestellen will: fällig, zurückgestellt oder im letzten Jahr verkauft (Chris, 13.11.).
      const yearAgo = Date.now() - 365 * 86_400_000;
      result = result.filter((r) => r.stock > 0 || (r.active && (r.reorderDue || !!r.reorderSnoozedUntil || (!!r.lastSoldAt && new Date(r.lastSoldAt).getTime() >= yearAgo))));
    }
    return result;
  }, [rows, query, task, dupIds, classFilter, spielFilter, ordnerFilter, artFilter, statusFilter, marketFilter, valueRange, onlyNameCheck, onlySoldOut, onlyDup, onlyWindowsFixed, onlyLife, onlyMarked, onlyNoShop, onlyEnded, dupGroups, onlyMarketFalling, stockBand, showDiscontinued, showHidden, stockFilter]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      const diff = sortValue(a, sort.colId, selectedWindow) - sortValue(b, sort.colId, selectedWindow);
      return sort.dir === "asc" ? diff : -diff;
    });
    return copy;
  }, [filtered, sort, selectedWindow]);

  // Zaehler je Markt-Filter ueber die aktiven Artikel (ohne die anderen Filter), damit man sieht, wie viele es sind.
  const marketCounts = useMemo(() => countMarketFilters(rows.filter((r) => !r.hidden && r.active && (!stockFilter || r.stock > 0)).map((r) => r.market)), [rows, stockFilter]);

  const visible = sorted.slice(0, visibleCount);
  const boardRows = useMemo(() => {
    const sorted = sortBoard(filtered, boardSort, boardReverse);
    // Doppelte-Filter: Mitglieder einer Gruppe direkt untereinander
    if (onlyDup) sorted.sort((a, b) => (dupGroups.get(a.articleId) ?? "").localeCompare(dupGroups.get(b.articleId) ?? ""));
    return sorted.slice(0, visibleCount);
  }, [filtered, boardSort, boardReverse, visibleCount, onlyDup, dupGroups]);
  const activeChips: { key: string; label: string; off: () => void }[] = [];
  if (spielFilter) activeChips.push({ key: "spiel", label: `Spiel ${SPIEL_NAMEN[spielFilter]}`, off: () => setSpielFilter(null) });
  if (ordnerFilter) activeChips.push({ key: "ordner", label: `Ordner ${ordnerFilter}`, off: () => setOrdnerFilter("") });
  if (artFilter) activeChips.push({ key: "art", label: `Kartenart ${artFilter}`, off: () => setArtFilter("") });
  classFilter.forEach((cls) => activeChips.push({ key: `klasse-${cls}`, label: `Klasse ${LABELS_DE[cls]}`, off: () => toggleClass(cls) }));
  statusFilter.forEach((st) => activeChips.push({ key: `status-${st}`, label: `Marge am EK: ${STATUS_PILL[st].label}`, off: () => toggleStatus(st) }));
  marketFilter.forEach((f) => activeChips.push({ key: `markt-${f}`, label: MARKET_FILTER_LABEL[f], off: () => toggleMarket(f) }));
  if (stockBand) activeChips.push({ key: "bestand", label: `Bestand ${stockBand}`, off: () => setStockBand(null) });
  if (valueRange) activeChips.push({ key: "wert", label: `Marktwert ${valueRange.label}`, off: () => setValueRange(null) });
  if (showNoStock) activeChips.push({ key: "ohnebestand", label: "ohne Bestand", off: () => setShowNoStock(false) });
  if (showHidden) activeChips.push({ key: "hidden", label: "Ausgeblendete", off: () => setShowHidden(false) });
  if (showDiscontinued) activeChips.push({ key: "ausgelaufen", label: "Ausgelaufene", off: () => setShowDiscontinued(false) });
  if (query.trim()) activeChips.push({ key: "q", label: `Suche „${query.trim()}“`, off: () => setQuery("") });
  const extraFiltersActive = ordnerFilter !== "" || artFilter !== "" || showNoStock || onlyNameCheck || classFilter.size > 0 || statusFilter.size > 0 || onlySoldOut || onlyDup || onlyWindowsFixed || onlyLife || onlyMarked || onlyNoShop || onlyEnded || onlyMarketFalling || stockBand !== null || showDiscontinued || showHidden || marketFilter.has("ek_ueber");
  const maxVelocity = Math.max(1, ...visible.flatMap((r) => r.velocity));
  const { widths, total, startResize, resetWidths } = columnWidths;

  return (
    <AppShell
      title="Sortiment"
      subtitle={`${activeCount} aktiv · ${discontinuedCount} ausgelaufen · ${ladenhueterCount} Ladenhüter`}
      topbarRight={
        <>
          <div className="search">
            <span>⌕</span>
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(pageSize);
              }}
              placeholder="Name oder Set-Code …"
            />
          </div>
          <div className="seg" title="Spiel: standardmäßig alle, zum Vergleichen einzeln filtern.">
            <button type="button" className={spielFilter === null ? "on" : undefined} onClick={() => setSpielFilter(null)}>
              Alle Spiele
            </button>
            {SPIELE.map((sp) => (
              <button key={sp} type="button" className={spielFilter === sp ? "on" : undefined} onClick={() => setSpielFilter(sp)}>
                {SPIEL_NAMEN[sp]}
              </button>
            ))}
          </div>
          <div className="seg" title="Kompakt: nur der Preis-Vergleich. Alle Spalten: Verkäufe, Deckungsbeiträge, Klassen.">
            <button type="button" className={view === "kompakt" ? "on" : undefined} onClick={() => setView("kompakt")}>
              Kompakt
            </button>
            <button type="button" className={view === "alles" ? "on" : undefined} onClick={() => setView("alles")}>
              Alle Spalten
            </button>
          </div>
          {view === "alles" && (
            <div className="seg">
              {WINDOW_ORDER.map((w) => (
                <button key={w.key} type="button" className={selectedWindow === w.key ? "on" : undefined} onClick={() => setSelectedWindow(w.key)}>
                  {w.label}
                </button>
              ))}
            </div>
          )}
        </>
      }
      footer={<span>Alle Zahlen serverseitig berechnet · Filter/Sortierung laufen clientseitig.</span>}
    >
      <div className="bd-kopf">
      <div className="bd-tasks" role="tablist" aria-label="Aufgaben">
        {TASKS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={task === t.key}
            className={`bd-task${task === t.key ? " on" : ""}${t.key !== "alle" && counts[t.key] > 0 && task !== t.key ? " has" : ""}`}
            title={t.hint}
            onClick={() => {
              setTask(t.key);
              setVisibleCount(pageSize);
            }}
          >
            {t.label}
            <span className="bd-task-n">{counts[t.key].toLocaleString("de-DE")}</span>
          </button>
        ))}
        {/* Preisrunde und Abverkauf stehen seit 13.12.2026 als Unter-Tabs über der Seite. */}
        {reportHint && (
          <a className="bd-task has" href={reportHint.href} role="presentation" title="Der Kampagnenbericht soll einmal im Monat neu eingelesen werden: Aktionspreise, eBay-Status und Sterne im Sortiment kommen daraus." style={{ marginLeft: "auto", color: "var(--warn)", textDecoration: "none" }}>
            {reportHint.text} →
          </a>
        )}
      </div>
      <div className="bd-cards" role="group" aria-label="VK gegen Marktwert">
        {(
          [
            { f: "zu_guenstig", tone: "low", hint: "VK unter der Zielspanne — hier liegt Geld auf dem Tisch" },
            { f: "im_korridor", tone: "ok", hint: "VK in der Zielspanne (25–33 % Marge, teure Karten bis 1,5× Markt)" },
            { f: "zu_teuer", tone: "high", hint: "VK über der Zielspanne — verkauft sich vermutlich nicht" },
            { f: "offen", tone: "none", hint: "Kein Marktwert oder Seltenheit nicht eindeutig" },
          ] as const
        ).map(({ f, tone, hint }) => (
          <button
            key={f}
            type="button"
            className={`bd-card bd-card-${tone}${marketFilter.has(f) ? " on" : ""}`}
            title={MARKET_FILTER_HINT[f]}
            aria-pressed={marketFilter.has(f)}
            onClick={() => toggleMarket(f)}
          >
            <span className="bd-card-label">{MARKET_FILTER_LABEL[f]}</span>
            <span className="bd-card-n">{marketCounts[f].toLocaleString("de-DE")}</span>
            <span className="bd-card-hint">{hint}</span>
          </button>
        ))}
      </div>
      </div>
      {activeChips.length > 0 && (
        <div className="bd-active" role="group" aria-label="Aktive Filter">
          <span className="bd-active-l">Aktiv</span>
          {activeChips.map((c) => (
            <button key={c.key} type="button" className="chip on" title="Filter entfernen" onClick={c.off}>
              {c.label} ×
            </button>
          ))}
          <button
            type="button"
            className="chip"
            onClick={() => {
              activeChips.forEach((c) => c.off());
            }}
          >
            alle zurücksetzen
          </button>
        </div>
      )}
      <details className="bd-more" open={extraFiltersActive}>
        <summary>
          Weitere Filter{extraFiltersActive ? " · aktiv" : ""}
          <span className="count">
            {filtered.length.toLocaleString("de-DE")} von {totalCount.toLocaleString("de-DE")} Artikeln
          </span>
        </summary>
        <div className="filterrow" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`chip${marketFilter.has("ek_ueber") ? " on" : ""}`}
            title={MARKET_FILTER_HINT.ek_ueber}
            onClick={() => toggleMarket("ek_ueber")}
          >
            {MARKET_FILTER_LABEL.ek_ueber} <span className="chipn">{marketCounts.ek_ueber}</span>
          </button>
        </div>
      <div className="filterrow">
        <span className="flabel" title="Deine Ordner: 1 Starlight/Platinum/Ultimate/Collector's, 2 Secret-Monster, 3 farbige Monster, 4 Monster Ultra bis Common, 5 Zauber/Fallen">
          Ordner
        </span>
        <select value={ordnerFilter} onChange={(e) => { setOrdnerFilter(e.target.value); setVisibleCount(pageSize); }} aria-label="Ordner">
          <option value="">alle Ordner</option>
          {Object.values(ORDNER).map((o) => (
            <option key={o} value={o}>
              {o} ({artCounts.ordner.get(o) ?? 0})
            </option>
          ))}
        </select>
        <span className="flabel" title="Kartenart laut YGOPRODeck: Synchro (weiß), Xyz (schwarz), Fusion (lila), Link (blau), Ritual (hellblau), Pendel, Normal, Effekt, Zauber, Falle">
          Kartenart
        </span>
        <select value={artFilter} onChange={(e) => { setArtFilter(e.target.value); setVisibleCount(pageSize); }} aria-label="Kartenart">
          <option value="">alle Kartenarten</option>
          {(["Synchro", "Xyz", "Fusion", "Link", "Ritual", "Pendel", "Normal", "Effekt", "Zauber", "Falle"] as Kartenart[]).map((a) => (
            <option key={a} value={a}>
              {a}{KARTENART_FARBE[a] ? ` (${KARTENART_FARBE[a]})` : ""} ({artCounts.art.get(a) ?? 0})
            </option>
          ))}
        </select>
        {(ordnerFilter || artFilter) && (
          <button type="button" className="chip" onClick={() => { setOrdnerFilter(""); setArtFilter(""); }}>
            zurücksetzen
          </button>
        )}
        <span className="fsep" />
        <span className="flabel">Klasse</span>
        {CLASS_ORDER.map((cls) => (
          <button
            key={cls}
            type="button"
            className={`chip${classFilter.has(cls) ? " on" : ""}`}
            onClick={() => toggleClass(cls)}
          >
            {LABELS_DE[cls]}
          </button>
        ))}
        <span className="fsep" />
        <span className="flabel" title="Marge deines VK am eigenen EK (Billbee). „EK fehlt“ = ohne Einkaufspreis keine Rechnung möglich. „Noch nie eingekauft“ (nie verkauft, kein Bestand) hat schlicht keine Werte. Das Preis-Urteil oben (zu günstig / zu teuer) rechnet mit dem Marktwert.">
          Marge am eigenen EK
        </span>
        {STATUS_ORDER.map((status) => (
          <button
            key={status}
            type="button"
            className={`chip${statusFilter.has(status) ? " on" : ""}`}
            onClick={() => toggleStatus(status)}
          >
            {STATUS_PILL[status].label}
          </button>
        ))}
        <span className="fsep" />
        <span style={{ fontSize: 11, color: "var(--faint)", fontWeight: 700, letterSpacing: ".05em" }}>BESTAND</span>
        {(["1", "2-3", "4-9", "10+"] as const).map((b) => (
          <button
            key={b}
            type="button"
            className={`chip${stockBand === b ? " on" : ""}`}
            onClick={() => {
              setStockBand((cur) => (cur === b ? null : b));
              setVisibleCount(pageSize);
            }}
            title={`Nur Artikel mit ${b === "10+" ? "10 oder mehr" : b === "1" ? "genau 1" : b.replace("-", " bis ")} Stück im Lager`}
          >
            {b === "1" ? "1 Stk" : b === "10+" ? "10+ Stk" : `${b.replace("-", "–")} Stk`}
          </button>
        ))}
        <span className="fsep" />
        {noShopCount > 0 && (
          <button
            type="button"
            className={`chip${onlyNoShop ? " on" : ""}`}
            onClick={() => {
              setOnlyNoShop((v) => !v);
              setVisibleCount(pageSize);
            }}
            title={
              campaignSynced
                ? "Artikel, die Billbee als aktiv führt, die der eBay-Kampagnenbericht aber nicht als aktives Angebot kennt: Packs und andere Spiele, die nicht in der Kampagne laufen, oder Angebote, die du bei eBay beendet hast und Billbee noch führt. eBay ist die Wahrheit: prüfen und bei Bedarf zum Auslisten vormerken."
                : "Aktive Artikel, die der eBay-Shop-Abruf nicht findet: das Angebot ist beendet oder der Artikel nie eingestellt, oder der Titel passt nicht zum Billbee-Namen. Prüfen und bei Bedarf zum Auslisten vormerken."
            }
          >
            {campaignSynced ? "Nicht aktiv bei eBay" : "Nicht im eBay-Shop gefunden"} ({noShopCount})
          </button>
        )}
        {markedCount > 0 && (
          <button
            type="button"
            className={`chip${onlyMarked ? " on" : ""}`}
            onClick={() => {
              setOnlyMarked((v) => !v);
              setVisibleCount(pageSize);
            }}
            title="Karten, die du im Drawer zum Auslisten markiert hast. Kombiniere mit Ordner und Kartenart, um sie im Ordner schnell zu finden."
          >
            Zum Auslisten markiert ({markedCount})
          </button>
        )}
        {lifeCount > 0 && (
          <button
            type="button"
            className={`chip${onlyLife ? " on" : ""}`}
            onClick={() => {
              setOnlyLife((v) => !v);
              setVisibleCount(pageSize);
            }}
            title="Seit über 180 Tagen kein Verkauf, Bestand da: Preis senken (über 6 €), Auslaufen lassen (Mindestpreis) oder Auslisten (Mindestpreis und über ein Jahr)"
          >
            Preis senken / Auslaufen / Auslisten ({lifeCount})
          </button>
        )}
        {endedCount > 0 && (
          <button
            type="button"
            className={`chip${onlyEnded ? " on" : ""}`}
            onClick={() => {
              setOnlyEnded((v) => !v);
              setVisibleCount(pageSize);
            }}
            title="Bei eBay nicht mehr im Shop, in Billbee aber noch als aktiver Artikel geführt: dort deaktivieren. Diese Artikel sind im Sortiment automatisch ausgeblendet und tauchen nur hier auf."
          >
            Bei eBay beendet, Billbee führt noch ({endedCount})
          </button>
        )}
        {dupGroups.size > 0 && (
          <button
            type="button"
            className={`chip${onlyDup ? " on" : ""}`}
            onClick={() => {
              setOnlyDup((v) => !v);
              setVisibleCount(pageSize);
            }}
            title="Gleicher Set-Code, gleiche Seltenheit und Auflage, aber verschiedene Namen: meist derselbe Artikel doppelt angelegt. Bestand, eBay-Nummer und letzter Verkauf stehen nebeneinander."
          >
            Mögliche Doppelte ({dupGroups.size})
          </button>
        )}
        {(windowsFixedCount > 0 || onlyWindowsFixed) && (
          <button
            type="button"
            className={`chip${onlyWindowsFixed ? " on" : ""}`}
            onClick={() => {
              setOnlyWindowsFixed((v) => !v);
              setVisibleCount(pageSize);
            }}
            title="Ein längeres Verkaufsfenster (z. B. 365 Tage) zählte weniger als ein kürzeres (z. B. 30 Tage) und wurde durch das kürzere ersetzt. Meist wurden Verkäufe unter einem anderen Artikelnamen gezählt. Ø-VK und EK je Stück stammen dann nur aus dem kürzeren Fenster."
          >
            {windowsFixedCount.toLocaleString("de-DE")} Artikel mit unstimmigen Verkaufsfenstern
          </button>
        )}
        <button
          type="button"
          className={`chip${onlySoldOut ? " on" : ""}`}
          onClick={() => {
            setOnlySoldOut((v) => !v);
            setVisibleCount(pageSize);
          }}
          title="Bestand 0, aber in den letzten 90 Tagen verkauft: Nachkauf prüfen"
        >
          ausverkauft, lief gut
        </button>
        <button
          type="button"
          className={`chip${onlyMarketFalling ? " on" : ""}`}
          onClick={() => {
            setOnlyMarketFalling((v) => !v);
            setVisibleCount(pageSize);
          }}
          title="Marktpreis (Ø 7 Tage) mehr als 5 % unter Ø 30 Tage, Bestand liegt: Preis prüfen, nicht nachkaufen"
        >
          Markt fällt, Bestand liegt
        </button>
        <button
          type="button"
          className={`chip${onlyNameCheck ? " on" : ""}`}
          onClick={() => {
            setOnlyNameCheck((v) => !v);
            setVisibleCount(pageSize);
          }}
          title="Artikel, bei denen Name und Set-Code im Titel nicht zusammenpassen (eines von beiden ist falsch)"
        >
          Name ≠ Code
        </button>
        {stockKnown && (
          <button
            type="button"
            className={`chip${showNoStock ? " on" : ""}`}
            onClick={() => {
              setShowNoStock((v) => !v);
              setVisibleCount(pageSize);
            }}
            title="Standard: Artikel mit Bestand plus aktive Artikel ohne Bestand, die nachbestellt werden sollen oder sich im letzten Jahr verkauft haben. Einschalten, um wirklich alle ohne Bestand zu sehen."
          >
            auch ohne Bestand
          </button>
        )}
        <button
          type="button"
          className={`chip${showDiscontinued ? " on" : ""}`}
          onClick={() => {
            setShowDiscontinued((v) => !v);
            setVisibleCount(pageSize);
          }}
          title="Artikel zeigen, die nur in der Verkaufshistorie stehen (nicht im aktuellen Billbee-Artikelstamm)"
        >
          auch ausgelaufene zeigen
        </button>
        <button
          type="button"
          className={`chip${showHidden ? " on" : ""}`}
          onClick={() => {
            setShowHidden((v) => !v);
            setVisibleCount(pageSize);
          }}
          title="Manuell ausgeblendete Artikel zeigen – im Detailfenster lassen sie sich wieder einblenden"
        >
          Ausgeblendete ({hiddenCount})
        </button>
      </div>
      </details>

      {view === "kompakt" ? (
        <section className="bd-card-list">
          <details className="bd-over">
            <summary>Überblick: Grafiken zur Auswahl</summary>
            <PreisUeberblick rows={filtered} band={band} onOpen={setDetailId} onPick={pickClass} />
          </details>
          {valueRange && (
            <span className="bd-rangechip">
              Marktwert {valueRange.label}
              <button type="button" onClick={() => setValueRange(null)} aria-label="Eingrenzung aufheben">×</button>
            </span>
          )}
          <KapitalPanel rows={rows} ebayLager={ebayLager} />
          <div className="bd-toolbar">
            <label>
              Sortierung
              <select value={boardSort} onChange={(e) => { setBoardSort(e.target.value as BoardSortKey); setBoardReverse(false); }}>
                {(Object.keys(BOARD_SORT_LABEL) as BoardSortKey[]).map((k) => (
                  <option key={k} value={k}>
                    {BOARD_SORT_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
            <span className="bd-legend">
              <i className="bd-lg-band" /> Zielspanne<i className="bd-lg-me" /> dein VK<i className="bd-lg-mk" /> Marktwert
            </span>
          </div>
          {hiddenLoading && <p className="muted" role="status" style={{ margin: "0 0 8px", fontSize: 12.5 }}>Ausgeblendete Artikel werden geladen …</p>}
          {ruhendLoading && <p className="muted" role="status" style={{ margin: "0 0 8px", fontSize: 12.5 }}>Ausgelaufene Artikel werden geladen …</p>}
          {ruhendError && (
            <p className="muted" role="alert" style={{ margin: "0 0 8px", fontSize: 12.5, color: "var(--crit)" }}>
              Ausgelaufene Artikel konnten nicht geladen werden. Bitte die Seite neu laden.
            </p>
          )}
          {hiddenError && (
            <p className="muted" role="alert" style={{ margin: "0 0 8px", fontSize: 12.5, color: "var(--crit)" }}>
              Die ausgeblendeten Artikel konnten nicht geladen werden.{" "}
              <button type="button" className="chip" onClick={() => setHiddenLoaded(null)}>Erneut versuchen</button>
            </p>
          )}
          <PreisBoard dupGroups={onlyDup ? dupGroups : undefined} rows={boardRows} sortKey={boardSort} reversed={boardReverse} onSort={(k) => { if (k === boardSort) setBoardReverse((r) => !r); else { setBoardSort(k); setBoardReverse(false); } }} imageVersions={imageVersions} imageSrc={imageSrc} onPreview={setPreview} onOpen={setDetailId} task={task} selected={selected} onToggleSelect={toggleSelect} onToggleAll={toggleAll} marked={markedLocal} onMark={(id, on) => void markMany([id], on)} busyMark={markBusy} />
          {filtered.length > boardRows.length && (
            <div className="bd-more-rows">
              <button type="button" className="chip" onClick={() => setVisibleCount((c) => c + pageSize)}>
                Weitere {Math.min(pageSize, filtered.length - boardRows.length)} anzeigen · {(filtered.length - boardRows.length).toLocaleString("de-DE")} übrig
              </button>
            </div>
          )}
        </section>
      ) : (
      <section className="card">
        <h3>
          Alle Artikel <span className="r">Fenster: {WINDOW_ORDER.find((w) => w.key === selectedWindow)?.label}</span>
          <ResetColumnsButton onClick={resetWidths} />
        </h3>
        <div className="tablewrap">
          <table className="resizable" style={{ tableLayout: "fixed", width: total, minWidth: total }}>
            <ResizableColgroup cols={COLS} widths={widths} />
            <ResizableThead
              cols={COLS.map((c) => (c.id === "avgpreis" ? { ...c, label: `Ø Preis ${WINDOW_ORDER.find((x) => x.key === selectedWindow)?.label ?? ""}` } : c))}
              startResize={startResize}
              sort={{ colId: sort.colId, dir: sort.dir, onSort: (id) => handleSort(id) }}
              sortableCols={SORTABLE_COLS}
            />
            <tbody>
              {visible.map((row) => {
                const pill = statusPill(row);
                const w = row.windows[selectedWindow];
                // Gleiche Vergleichsbasis wie der Ampel-Status: aktueller Listen-VK,
                // Fallback realisierter Ø-VK, wenn kein Artikelstamm-Preis vorliegt.
                const vkForCorridor = row.listingVk ?? row.avgVkRealized;
                return (
                  <tr key={row.articleId} className="bd-row-click" onClick={() => setDetailId(row.articleId)}>
                    <td>
                      <div className="artcell">
                        {imageVersions[row.articleId] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            className="cardthumb"
                            src={imageSrc(row.articleId, imageVersions[row.articleId])}
                            alt=""
                            loading="lazy"
                            onMouseEnter={(e) => {
                              const r = e.currentTarget.getBoundingClientRect();
                              const y = Math.max(8, Math.min(r.top - 60, window.innerHeight - 390));
                              setPreview({ src: e.currentTarget.src, x: r.right + 12, y });
                            }}
                            onMouseLeave={() => setPreview(null)}
                          />
                        ) : (
                          <span className="cardthumb none" title="Kein Bild gefunden" />
                        )}
                        <div className="arttext">
                          <div className="artname" style={{ maxWidth: "100%" }} title={row.nameRaw}>
                            {row.nameRaw}
                            {!row.active && (
                              <span className="rank-badge" title="Nur in der Verkaufshistorie, nicht mehr im aktuellen Artikelstamm">
                                ausgelaufen
                              </span>
                            )}
                          </div>
                          {row.setCode && <div className="code">{row.setCode}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="r">
                      <MicroVelocity values={row.velocity} max={maxVelocity} />
                    </td>
                    <td className="r num">
                      {(() => {
                        const d = daysSince(row.lastSoldAt);
                        if (d === null) return <span className="p-muted">—</span>;
                        return <span style={{ color: d <= 90 ? "var(--good)" : d <= 365 ? "var(--warn)" : "var(--crit)" }}>{d === 0 ? "heute" : `vor ${d} Tagen`}</span>;
                      })()}
                    </td>
                    <td className="r num">€ {formatEuro(w?.revenue ?? 0)}</td>
                    <td className="r num">{w && w.qty > 0 ? `${formatEuroCents(w.avgPrice)} €` : "—"}</td>
                    <td
                      className="r num"
                      title={
                        row.listingVkSource === "ebay"
                          ? `Aktueller Angebotspreis aus deinem eBay-Shop${row.listingVkAt ? ` (Stand ${new Date(row.listingVkAt).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })})` : ""}`
                          : row.listingVkSource === "billbee"
                            ? "Aus dem Billbee-Artikelstamm (dort pflegen, beim nächsten Abgleich übernommen)"
                            : undefined
                      }
                    >
                      {row.listingVk !== null ? (
                        <>
                          {formatEuroCents(row.listingVk)} €
                          {row.listingVkSource === "ebay" && <span className="vksrc" />}
                        </>
                      ) : (
                        <span className="p-muted">—</span>
                      )}
                    </td>
                    <td className="r num" title={row.market ? marketHow(row.market) : "Kein Cardmarket-Marktwert (kein Set-Code oder Karte unbekannt)"}>
                      {row.market?.value != null ? (
                        `${formatEuroCents(row.market.value)} €`
                      ) : row.market?.range ? (
                        `${formatEuroCents(row.market.range.min)}–${formatEuroCents(row.market.range.max)} €`
                      ) : (
                        <span className="p-muted">—</span>
                      )}
                    </td>
                    <td className="r num" title="VK für 25 % (Minimum) bis 33 % (Optimum) Deckungsbeitrags-Marge bei Nachkauf zum Marktwert inkl. Einkaufs-Versand, mindestens 4,99 €">
                      {row.market?.targetMin != null && row.market.targetOpt != null ? (
                        row.market.targetMin === row.market.targetOpt ? (
                          `${formatEuroCents(row.market.targetMin)} €`
                        ) : (
                          `${formatEuroCents(row.market.targetMin)}–${formatEuroCents(row.market.targetOpt)} €`
                        )
                      ) : (
                        <span className="p-muted">—</span>
                      )}
                    </td>
                    <td>
                      {row.market && row.market.rated ? (
                        <span className={`pill ${MARKET_PILL[row.market.status].cls}`}>
                          <span className="dot" />
                          {MARKET_PILL[row.market.status].label}
                        </span>
                      ) : (
                        <span className="p-muted" style={{ fontSize: 11.5 }}>
                          {row.market?.range ? "Seltenheit offen" : "kein Marktwert"}
                        </span>
                      )}
                      {row.market?.ekAboveMarket && (
                        <div className="down" style={{ fontSize: 10.5 }} title={MARKET_FILTER_HINT.ek_ueber}>
                          EK über Markt
                        </div>
                      )}
                    </td>
                    <td
                      className="r num"
                      style={{ color: row.market?.margin == null ? undefined : row.market.margin < 0 ? "var(--crit)" : row.market.margin < 0.25 ? "var(--warn)" : "var(--good)" }}
                      title="Deckungsbeitrags-Marge (vor Fixkosten), die dein heutiger VK bringt, wenn du die Karte jetzt zum Marktwert nachkaufst"
                    >
                      {row.market?.margin != null ? `${formatPercent(row.market.margin)}%` : <span className="p-muted">—</span>}
                    </td>
                    <td>
                      <Corridor
                        min={row.corridor.min}
                        good={row.corridor.good}
                        contribution={row.corridor.contribution}
                        vk={vkForCorridor}
                        marketValue={row.market?.value ?? null}
                      />
                    </td>
                    <td className="r num">{row.ek > 0 ? `${formatEuroCents(row.ek)} €` : "—"}</td>
                    <td className="r num">{formatEuroCents(row.dbIPerUnit)} €</td>
                    <td className="r num">{formatEuroCents(row.dbIIPerUnit)} €</td>
                    <td className="r num" style={{ color: row.dbIIIPerUnit < 0 ? "var(--crit)" : undefined }}>
                      {formatEuroCents(row.dbIIIPerUnit)} €
                    </td>
                    <td className="r num">{formatPercent(row.dbIIPercent)}%</td>
                    <td className="r num" style={{ color: row.dbIIIPercent < 0 ? "var(--crit)" : undefined }}>
                      {formatPercent(row.dbIIIPercent)}%
                    </td>
                    <td style={{ fontSize: 11.5, color: "var(--muted)" }}>{row.classLabel}</td>
                    <td style={{ fontSize: 11.5 }} title={row.ordner ?? "Kartenart noch nicht bestimmt (YGOPRODeck-Abruf der Bilder holt sie)"}>
                      {row.kartenart ? `${row.kartenart}${KARTENART_FARBE[row.kartenart] ? ` · ${KARTENART_FARBE[row.kartenart]}` : ""}` : <span className="p-muted">—</span>}
                    </td>
                    <td style={{ fontSize: 11.5 }}>{row.rarity ?? <span className="p-muted">—</span>}</td>
                    <td>
                      <span className={`pill ${pill.cls}`}>
                        <span className="dot" />
                        {pill.label}
                      </span>
                    </td>
                    <td className="r num">{row.stock > 0 ? row.stock : <span className="p-muted" title="Bestand nicht importiert">—</span>}</td>
                    <td className="r num">
                      {row.potentialRevenue !== null ? `€ ${formatEuro(row.potentialRevenue)}` : <span className="p-muted">—</span>}
                    </td>
                    <td className="r num">
                      {row.stockMonthsCover !== null ? `${row.stockMonthsCover.toFixed(1)} Mon.` : <span className="p-muted">—</span>}
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={COLS.length} style={{ padding: "20px 12px", color: "var(--faint)", textAlign: "center" }}>
                    Keine Artikel für diesen Filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {visibleCount < sorted.length && (
          <div className="loadmore">
            <button type="button" className="chip" onClick={() => setVisibleCount((c) => c + pageSize)}>
              Mehr laden ({sorted.length - visibleCount} weitere)
            </button>
          </div>
        )}
      </section>
      )}
      {detailRow && (
        <ArtikelDetail
          row={detailRow}
          imageSrc={imageVersions[detailRow.articleId] ? imageSrc(detailRow.articleId, imageVersions[detailRow.articleId]) : null}
          onClose={() => setDetailId(null)}
        />
      )}
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="cardpreview" src={preview.src} alt="" style={{ left: preview.x, top: preview.y }} />
      )}
      {(selected.size > 0 || bulkNote) && (
        <div className="bd-bulk" role="region" aria-label="Sammelaktionen">
          {selected.size > 0 ? (
            <>
              <b>{selected.size} ausgewählt</b>
              <button
                type="button"
                className="chip"
                disabled={markBusy}
                title="Merkt die ausgewählten Karten zum Auslisten vor (nur eine Markierung in LEC, bei eBay passiert nichts)."
                onClick={async () => {
                  const ids = Array.from(selected);
                  const done = await markMany(ids, true);
                  setSelected(new Set());
                  if (done.length > 0) setBulkNote({ ids: done });
                }}
              >
                Zum Auslisten vormerken
              </button>
              <button
                type="button"
                className="chip"
                title="Kopiert die Set-Codes der ausgewählten Karten, einen je Zeile, in die Zwischenablage."
                onClick={() => {
                  const codes = rows.filter((r) => selected.has(r.articleId) && r.setCode).map((r) => r.setCode as string);
                  void navigator.clipboard?.writeText(codes.join("\n"));
                }}
              >
                Set-Codes kopieren
              </button>
              <button type="button" className="chip" onClick={() => setSelected(new Set())}>
                Auswahl aufheben
              </button>
            </>
          ) : (
            bulkNote && (
              <>
                <b>{bulkNote.ids.length} vorgemerkt</b>
                <button type="button" className="chip" disabled={markBusy} onClick={async () => { await markMany(bulkNote.ids, false); setBulkNote(null); }}>
                  Rückgängig
                </button>
              </>
            )
          )}
        </div>
      )}
    </AppShell>
  );
}
