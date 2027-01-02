import { rarityFromTitle } from "../market/rarity";
import { spielVonName, type Spiel } from "../parsing/cardFilter";
import { ordnerOf } from "../market/kartenart";
import type { PrismaClient } from "@prisma/client";
import { loadActiveCostSettings } from "../dashboard/queries";
import { loadSortimentCached } from "../dashboard/sortimentCache";
import { reorderVerdict, type VerdictAnswer } from "../dashboard/reorderVerdict";
import type { SortimentRow } from "../dashboard/viewModel";
import { cardmarketKaufLink } from "../reorder/link";
import { computeShopVolume, type ShopVolume } from "../pricing/costEngine";
import { loadAdRate, loadEbayPromo, loadOrderShipping } from "./ebayPromo";
import { adLabel, itemAdRate, loadAdHistory, EMPTY_AD_HISTORY, type AdHistory } from "./adRateAt";
import { dayKey, startOfBerlinDay } from "./days";
import { REGELBESTEUERUNG_AB } from "../tax/regime";
import type { Zuteilung } from "../tax/lots";
import { rateOrder, type EbayPromo, type OrderLineRating, type OrderRating, type OrderShippingSettings } from "./rating";
import { fifoKey, loadFifoEk, type FifoErgebnis } from "./fifo";
import { istPrivateBestellung } from "../sonstiges/privat";
import { ladeErstattungen, wendeErstattungAn, type ErstattungInfo } from "./erstattung";

export interface OrderItemView {
  articleId: string | null;
  title: string;
  /** Kurzname fuer Zeilen und Meldungen (ohne Yu-Gi-Oh!, Code und Seltenheit). */
  shortTitle: string;
  qty: number;
  unitPrice: number;
  ek: number | null;
  /** Der EK ist nach dem Marktwert geschaetzt (in Billbee fehlt er). */
  ekEstimated: boolean;
  /** EK von Hand gesetzt (Anpassung auf der Bestellseite). */
  ekManual: boolean;
  /** EK nach FIFO aus den erfassten Einkäufen (echter Einkaufspreis, bei mehreren Zugängen der Durchschnitt). */
  ekFifo?: boolean;
  /** FIFO-EK beruht (teilweise) auf einem Schätz-EK aus „Gerade nachbestellt“, noch nicht von Billbee bestätigt. */
  ekFifoGeschaetzt?: boolean;
  /** Rohmarge (VK - EK) / VK, vor Gebuehren und Porto. Die echte Positionsrechnung steht in `line`. */
  marginPct: number | null;
  /** Umsatz, EK, anteilige Kosten und Gewinn dieser Position (Summe aller Positionen = Rechnung), null bei unvollstaendiger Bestellung. */
  line: OrderLineRating | null;
  stock: number | null;
  /** Der Artikel hat ein Bild (Adresse: /api/article-image/<id>). */
  hasImage: boolean;
  /** Bildkennung als Versionsparameter (?v=), damit ein geaendertes Bild nicht aus dem Browser-Cache kommt. */
  imageVersion: string;
  /** Direkter Cardmarket-Link (Seltenheit, wo bekannt, sonst Suche) zum Nachkaufen; null bei Sammlungen und Titeln mit mehreren Codes. */
  cmUrl: string | null;
  /** Was ist mit diesem Artikel zu tun? Nachbestellen, abwarten, nicht nachbestellen oder unklar. */
  verdict: { answer: VerdictAnswer; label: string; reason: string } | null;
  /** "Gerade nachbestellt" (ISO) und Menge, solange der Hinweis aus ist. */
  reorderedAt: string | null;
  reorderedQty: number | null;
  /** Ordner 1 bis 5 nach Chris' Einteilung (siehe kartenart.ts), null = unbekannt. */
  ordner?: string | null;
  /** Seltenheit aus dem Titel. */
  rarity?: string | null;
  /** Kartenart (Synchro, Xyz ...), null = unbekannt. */
  kartenart?: string | null;
  /** 3er-Pack (liegt nicht in den Ordnern, Chris 23.12.2026). */
  pack?: boolean;
}

/** Was der Haendler bei dieser Bestellung tun muss, auf einen Blick. */
export interface OrderTodo {
  kind: "nachbestellen" | "pruefen" | "nichts";
  text: string;
}

export interface OrderView {
  id: string;
  ref: string;
  placedAt: string;
  /** Versanddatum (ISO) laut Billbee, null = unbekannt. */
  shippedAt: string | null;
  items: OrderItemView[];
  rating: OrderRating;
  /** Beschriftung der Anzeigenzeile: Satz zum Verkaufszeitpunkt oder Hinweis auf Schaetzung. */
  adLabel: { label: string; title: string };
  todo: OrderTodo;
  /** Lieferland (ISO2) oder null. */
  country: string | null;
  /** Privatverkauf (kein Sammelkartenartikel, keine Rechnung): steht in der Liste, zählt aber in keine Summe, Statistik oder Steuer. */
  privat: boolean;
  /** eBay-Erstattung dieser Bestellung (29.12.2026); `rating` ist schon danach gerechnet. */
  erstattung?: ErstattungInfo | null;
}

export interface OrdersContext {
  shop: ShopVolume | null;
  promo: EbayPromo | null;
  /** Anzeigengebuehr (netto) als Satz auf den Verkaufspreis. */
  adRate: number;
  /** Satz-Verlauf je Artikel und Wochenanteile der Anzeigenverkaeufe (exakte Anzeigenkosten je Position). */
  adHistory?: AdHistory;
  /** Porto je Bestellung (Inland/Ausland). */
  shipping: OrderShippingSettings;
  settings: Awaited<ReturnType<typeof loadActiveCostSettings>>;
  /** Die Zeilen des Sortiments (dieselbe Rechnung wie die Sortiment-Seite), je Artikel: Marktwert, Reichweite, Nachbestell-Urteil. */
  rows: Map<string, SortimentRow>;
  /** EK je Position von Hand, Schluessel `ekKey(ref, title)`. */
  ekOverrides: Map<string, number>;
  /** EK je Position nach FIFO aus den erfassten Einkäufen, Schlüssel `fifoKey(ref, articleId)` (Chris 20.12.2026). */
  fifoEk?: Map<string, FifoErgebnis>;
  /** eBay-Erstattungen je Bestellnummer (29.12.2026): mindern Umsatz, Gebühr und je nach Grund den Einkauf. */
  erstattungen?: Map<string, ErstattungInfo>;
  /** Zuteilung der Stücke zu den Steuertöpfen je Bestellnummer (ab 2027, `OrderTax.lots`): Umsatzsteuer und Einkauf der Rechnung folgen dem Topf. */
  toepfe?: Map<string, (Zuteilung & { articleId: string | null })[]>;
}

/** Stücke je Artikel aus dem § 25a-Topf; Positionen ohne Artikel zählen als 19 %. */
function stk25aJeArtikel(lots: readonly (Zuteilung & { articleId: string | null })[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const z of lots) if (z.articleId && z.topf === "25a") m.set(z.articleId, (m.get(z.articleId) ?? 0) + z.qty);
  return m;
}

export const ekKey = (ref: string, title: string): string => `${ref}\u0001${title}`;

export async function loadOrdersContext(prisma: PrismaClient): Promise<OrdersContext> {
  const settings = await loadActiveCostSettings(prisma);
  const windows = await prisma.saleWindow.findMany({ where: { window: "365" }, select: { qty: true, avgPrice: true } });
  const volume = computeShopVolume(windows, settings);
  const { rows: allRows } = await loadSortimentCached(prisma);
  const rows = new Map(allRows.map((r) => [r.articleId, r]));
  return { shop: volume.units365d > 0 ? volume : null, promo: await loadEbayPromo(prisma), adRate: await loadAdRate(prisma), adHistory: await loadAdHistory(prisma), shipping: await loadOrderShipping(prisma), settings, rows, ekOverrides: new Map((await prisma.orderEk.findMany()).map((e) => [ekKey(e.orderRef, e.title), e.ek])), fifoEk: await loadFifoEk(prisma), erstattungen: await ladeErstattungen(prisma), toepfe: await ladeToepfe(prisma) };
}

async function ladeToepfe(prisma: PrismaClient): Promise<Map<string, (Zuteilung & { articleId: string | null })[]>> {
  const rows = await prisma.orderTax.findMany({ where: { placedAt: { gte: startOfBerlinDay(REGELBESTEUERUNG_AB) }, status: { not: "storniert" } }, select: { ref: true, lots: true } });
  const m = new Map<string, (Zuteilung & { articleId: string | null })[]>();
  for (const r of rows) {
    try {
      m.set(r.ref, JSON.parse(r.lots));
    } catch {
      /* unlesbare Zuteilung: Bestellung bleibt pauschal */
    }
  }
  return m;
}

type OrderRow = {
  id: string;
  ref: string;
  placedAt: Date;
  shippedAt?: Date | null;
  country?: string | null;
  shippingPaid?: number | null;
  items: { articleId: string | null; title: string; qty: number; unitPrice: number; ekAtSale?: number | null; article: { currentEk: number | null; stock: number; imageFile: string | null; imageGuid?: string | null; packQty?: number; isCard?: boolean } | null }[];
};

/** Kurzname: ohne "Yu-Gi-Oh!", Mengenvorsatz, Set-Code und alles ab Seltenheit/Zustand. */
export function shortTitle(title: string): string {
  let t = title.replace(/^\s*\d+\s*x\s+/i, "").replace(/^\s*yu-?gi-?oh!?\s*/i, "");
  t = t.replace(/^[A-Z0-9]{2,5}-(?:DE|EN)[A-Z]?\d{2,3}\s+/i, "");
  t = t.replace(/\s+(?:Ultra Rare|Super Rare|Secret Rare|Ultimate Rare|Quarter Century Secret Rare|Collector'?s Rare|Starlight Rare|Rare|Common|UR|SR|ScR|StR|QCSR|PScR|NM|LP|GD|EX|PL)\b.*$/i, "");
  return t.trim() || title;
}

/** "LEDD-DEA04 · Robe des Magiers · Common": Set-Code, Kurzname, Seltenheit (Chris, 30.11.). */
export function itemLabel(title: string): string {
  const code = title.match(/\b[A-Z0-9]{2,5}-(?:DE|EN)[A-Z]?\d{2,3}\b/i)?.[0]?.toUpperCase() ?? null;
  const rarity = rarityFromTitle(title);
  // "3x" vor dem Titel (Pack aus drei Karten) bleibt stehen (Chris, 02.12.2026).
  const mult = title.match(/^\s*(\d+)\s*x\s+/i)?.[1];
  const label = [code, shortTitle(title), rarity].filter(Boolean).join(" · ");
  return mult && Number(mult) > 1 ? `${mult}x ${label}` : label;
}

/** Hat die Bestellung genau eine Position, steht sie in der Liste mit Namen (mit Menge, wenn mehr als eins). */
export function singleItemLabel(items: Pick<OrderItemView, "title" | "qty">[]): string | null {
  if (items.length !== 1) return null;
  const l = itemLabel(items[0].title);
  return items[0].qty > 1 ? `${items[0].qty}× ${l}` : l;
}

const LABEL: Record<VerdictAnswer, string> = { ja: "Nachbestellen", abwarten: "Bestand reicht", nein: "Nicht nachbestellen", unklar: "EK fehlt", beendet: "Bei eBay beendet" };

/**
 * Ab diesem Berliner Tag wird nachgekauft, was erst unter der Regelbesteuerung verkauft wird (Lieferzeit und Lagerdauer): das Nachbestell-Urteil rechnet dann
 * mit der Regel 2027, wie Sortiment und Einkauf (`PREISKALKULATION_UST`). Die Rechnung der Bestellung selbst bleibt nach ihrem Bestelldatum.
 */
export const NACHKAUF_REGEL_AB = "2026-12-01";

/** Zeitpunkt, nach dessen Steuer-Regel das Urteil einer Bestellung gerechnet wird: spaetestens der erste Tag der Regelbesteuerung, sobald Nachkaeufe unter ihr verkauft werden. */
function verdictPlacedAt(placedAt: Date, now: Date): Date {
  if (dayKey(now.toISOString()) < NACHKAUF_REGEL_AB) return placedAt;
  const regel = startOfBerlinDay(REGELBESTEUERUNG_AB);
  return placedAt.getTime() >= regel.getTime() ? placedAt : regel;
}

/** Cardmarket-Link einer Position: über die Sortimentszeile (mit bekanntem Pfad), sonst nur aus dem Titel; nie ein Fehler. */
function safeKaufLink(row: SortimentRow | undefined, title: string): string | null {
  try {
    return cardmarketKaufLink(row ?? { setCode: null, nameRaw: title, codeName: null, cmPfad: null });
  } catch {
    return null;
  }
}

export function viewOrder(o: OrderRow, ctx: OrdersContext, now: Date = new Date()): OrderView {
  const placed = o.placedAt.getTime();
  const verdictInputs = new Map<number, Parameters<typeof reorderVerdict>[0]>();
  const items: OrderItemView[] = o.items.map((i, idx) => {
    const row = i.articleId ? ctx.rows.get(i.articleId) : undefined;
    const realEk = i.article?.currentEk != null && i.article.currentEk > 0 ? i.article.currentEk : null;
    // Fehlt der EK (neuer Artikel, erster Verkauf): Nachkauf zum Marktwert als Naeherung.
    const marketValue = row?.market?.value != null && row.market.value > 0 ? row.market.value : null;
    const manualEk = ctx.ekOverrides.get(ekKey(o.ref, i.title)) ?? null;
    // EK zum Verkaufszeitpunkt (festgeschrieben) vor dem heutigen EK; Hand-EK hat Vorrang vor beiden.
    const frozenEk = i.ekAtSale != null && i.ekAtSale > 0 ? i.ekAtSale : null;
    // FIFO-EK aus den erfassten Einkäufen (echter Einkaufspreis der verkauften Stücke) vor dem festgeschriebenen und dem heutigen EK.
    const fifo = i.articleId ? ctx.fifoEk?.get(fifoKey(o.ref, i.articleId)) ?? null : null;
    const fifoEk = manualEk === null && fifo ? fifo.ek : null;
    const ek = manualEk ?? fifoEk ?? frozenEk ?? realEk ?? marketValue;
    let verdict: OrderItemView["verdict"] = null;
    if (row) {
      // Der Verkauf dieser Bestellung zaehlt mit, auch wenn die Fenster erst beim naechsten vollen Abruf nachziehen.
      const ageDays = (now.getTime() - placed) / 86_400_000;
      const u90 = Math.max(row.windows["90"]?.qty ?? 0, ageDays <= 90 ? i.qty : 0);
      const u365 = Math.max(row.windows["365"]?.qty ?? 0, ageDays <= 365 ? i.qty : 0);
      const vIn = {
        active: row.active,
        ekMissing: row.ekMissing,
        stock: row.stock,
        units90: u90,
        units365: u365,
        coverMonths: row.stockMonthsCover,
        profitPerUnit: row.today?.profitPerUnit ?? null,
        marginPct: row.today?.marginPct ?? null,
        reorderDue: !!row.reorderDue,
        reorderedAt: row.reorderedAt ?? null,
        reorderedQty: row.reorderedQty ?? null,
        listedDays: row.listedDays ?? null,
        ebayActive: row.ebayActive ?? null,
      };
      const v = reorderVerdict(vIn);
      // Nur echte Urteile werden unten mit dem Gewinn der Bestellung neu gerechnet, nicht die Naeherung bei fehlendem EK.
      if (v.answer !== "unklar") verdictInputs.set(idx, vIn);
      verdict = { answer: v.answer, label: LABEL[v.answer], reason: v.reason };
      // Neuer Artikel ohne EK (erster Verkauf): mit dem Marktwert als Naeherung eine brauchbare Aussage statt nur "EK fehlt".
      if (v.answer === "unklar" && manualEk !== null && row.active && row.stock <= 0) {
        // Bestand 0 darf nie „Bestand reicht“ heißen, auch wenn der EK nur von Hand (oder 0,00 €) gesetzt ist.
        verdict = { answer: "ja", label: LABEL.ja, reason: `Bestand 0, ausverkauft. EK von Hand gesetzt (${eur(manualEk)}), darum kein genaues Nachbestell-Urteil. EK im Artikel prüfen.` };
      } else if (v.answer === "unklar" && manualEk !== null) {
        verdict = { answer: "abwarten", label: LABEL.abwarten, reason: `EK von Hand gesetzt (${eur(manualEk)}). Für ein Nachbestell-Urteil den EK im Artikel eintragen.` };
      } else if (v.answer === "unklar" && row.active && marketValue !== null && row.reorderedAt == null) {
        const marge = i.unitPrice > 0 ? (i.unitPrice - marketValue) / i.unitPrice : null;
        const margeText = marge !== null ? ` Marge nach Marktwert (${eur(marketValue)}) ca. ${pct(marge)}.` : "";
        verdict =
          row.stock <= 0
            ? { answer: "ja", label: LABEL.ja, reason: `Neuer Artikel, nach dem ersten Verkauf ausverkauft.${margeText} EK in Billbee eintragen.` }
            : { answer: "abwarten", label: LABEL.abwarten, reason: `Neuer Artikel (erster Verkauf), Bestand ${row.stock}.${margeText} EK in Billbee eintragen, dann rechnet LEC genau.` };
      }
    }
    return {
      articleId: i.articleId,
      title: i.title,
      shortTitle: shortTitle(i.title),
      qty: i.qty,
      unitPrice: i.unitPrice,
      ek,
      ekEstimated: manualEk === null && fifoEk === null && frozenEk === null && realEk === null && marketValue !== null,
      ekFifo: fifoEk !== null,
      ekFifoGeschaetzt: fifoEk !== null && !!fifo?.geschaetzt,
      ekManual: manualEk !== null,
      marginPct: ek !== null && i.unitPrice > 0 ? (i.unitPrice - ek) / i.unitPrice : null,
      line: null,
      stock: i.article?.stock ?? null,
      hasImage: !!i.article?.imageFile,
      imageVersion: i.article?.imageGuid ?? "1",
      cmUrl: safeKaufLink(row, i.title),
      verdict,
      reorderedAt: row?.reorderedAt ? new Date(row.reorderedAt).toISOString() : null,
      reorderedQty: row?.reorderedQty ?? null,
      ordner: row?.ordner ?? ordnerOf(rarityFromTitle(i.title), null, i.title),
      kartenart: row?.kartenart ?? null,
      rarity: rarityFromTitle(i.title),
      pack: (i.article?.packQty ?? 1) > 1 || /^\s*[2-9]\s*x\s/i.test(i.title),
    };
  });
  const adItems = items.map((i) => itemAdRate(ctx.adHistory ?? EMPTY_AD_HISTORY, i.articleId, o.placedAt));
  const lots = ctx.toepfe?.get(o.ref);
  const stk25a = lots ? stk25aJeArtikel(lots) : null;
  const ratingInput = {
    items: items.map((i, idx) => ({ qty: i.qty, unitPrice: i.unitPrice, ek: i.ekEstimated ? null : i.ek, ekEstimate: i.ekEstimated ? i.ek : null, manual: i.ekManual, adRate: adItems[idx].rate, ...(stk25a ? { stk25a: i.articleId ? stk25a.get(i.articleId) ?? 0 : 0 } : {}) })),
    settings: ctx.settings,
    shop: ctx.shop,
    placedAt: o.placedAt,
    promo: ctx.promo,
    adRate: ctx.adRate,
    shipping: ctx.shipping,
    country: o.country ?? null,
    shippingPaid: o.shippingPaid ?? null,
  };
  const erstattung = ctx.erstattungen?.get(o.ref) ?? null;
  const rating = erstattung ? wendeErstattungAn(rateOrder(ratingInput), items, erstattung, o.placedAt) : rateOrder(ratingInput);
  // Positionsrechnung: Gebuehren, Porto und Verpackung nach Umsatzanteil verteilt (Summe der Positionen = Rechnung).
  if (rating.lines) rating.lines.forEach((l, idx) => (items[idx].line = l));
  // Das Urteil mit dem Gewinn dieser Position aus der Bestellung neu rechnen (Aktionsgebuehr, echtes Porto, anteilig) und uebernehmen, auch wenn es kippt.
  // Gerechnet wird mit der Steuer-Regel, unter der der Nachkauf verkauft wird (R8), nicht mit der des Bestelldatums.
  const vPlaced = verdictPlacedAt(o.placedAt, now);
  const vLines = vPlaced.getTime() === o.placedAt.getTime() ? rating.lines : rateOrder({ ...ratingInput, placedAt: vPlaced }).lines;
  items.forEach((it, idx) => {
    const vIn = verdictInputs.get(idx);
    const v0 = it.verdict;
    const l = vLines?.[idx] ?? null;
    if (!vIn || !v0 || !l || it.qty <= 0 || l.revenue <= 0) return;
    const v = reorderVerdict({ ...vIn, profitPerUnit: l.profit / it.qty, marginPct: l.profit / l.revenue });
    it.verdict = { answer: v.answer, label: LABEL[v.answer], reason: v.reason };
  });
  return { id: o.id, ref: o.ref, placedAt: o.placedAt.toISOString(), shippedAt: o.shippedAt ? o.shippedAt.toISOString() : null, items, rating, adLabel: adLabel(adItems, ctx.adRate), todo: todoFor(items), country: o.country ?? null, privat: istPrivateBestellung(o.items.map((i) => ({ title: i.title, articleIsCard: i.article?.isCard ?? null }))), erstattung };
}

function names(list: OrderItemView[]): string {
  const n = list.map((i) => i.shortTitle);
  return n.length <= 2 ? n.join(" und ") : `${n.slice(0, 2).join(", ")} und ${n.length - 2} weitere`;
}

/** Auf einen Blick: nachbestellen, pruefen oder nichts zu tun. */
export function todoFor(items: OrderItemView[]): OrderTodo {
  const ja = items.filter((i) => i.verdict?.answer === "ja");
  if (ja.length > 0) return { kind: "nachbestellen", text: `Einkauf: ${names(ja)}` };
  const unklar = items.filter((i) => i.verdict?.answer === "unklar");
  if (unklar.length > 0) return { kind: "pruefen", text: `EK eintragen: ${names(unklar)}` };
  const nein = items.filter((i) => i.verdict?.answer === "nein");
  const lager = items.filter((i) => i.verdict?.reason.startsWith("Ladenhüter"));
  if (lager.length > 0) return { kind: "nichts", text: `Ladenhüter verkauft (${names(lager)}), nicht nachbestellen` };
  if (nein.length > 0 && nein.length === items.length) return { kind: "nichts", text: "Nichts zu tun, kein Nachbestellen nötig" };
  return { kind: "nichts", text: "Nichts zu tun, Bestand reicht" };
}

export const ORDER_INCLUDE = { items: { include: { article: { select: { currentEk: true, stock: true, imageFile: true, imageGuid: true, packQty: true, isCard: true } } } } } as const;

/**
 * Die Bestellliste der letzten `days` Tage (ab Beginn des Berliner Kalendertags, damit der aelteste Tag vollstaendig ist), neueste zuerst.
 * `older` = Anzahl noch aelterer Bestellungen, `since` der Fensteranfang (davor: Monatssummen, `archive.ts`).
 */
/** Spielfilter der Bestellseiten (Chris, 29.12.2026): eine Bestellung zaehlt zu einem Spiel, wenn mindestens eine Position dazu gehoert (gemischte Bestellungen sind selten). */
export function bestellungHatSpiel(items: readonly { title: string }[], spiel: Spiel | null): boolean {
  return spiel === null || items.some((i) => spielVonName(i.title) === spiel);
}

/**
 * Bestellzeile nur mit den Positionen eines Spiels (null = unveraendert). So ergibt die Summe der Spiele den Gesamtumsatz: Umsatz und Stueck zaehlen nur
 * die Positionen des Spiels, der vom Kaeufer gezahlte Versand wird nach Umsatzanteil verteilt. Ohne Position des Spiels faellt die Bestellung weg (null).
 * Je Bestellung faellige Fixgebuehren zaehlen in jedem Spiel mit (gemischte Bestellungen sind selten).
 */
export function bestellungFuerSpiel<T extends { items: readonly { title: string; qty: number; unitPrice: number }[]; shippingPaid?: number | null }>(row: T, spiel: Spiel | null): T | null {
  if (spiel === null) return row;
  const items = row.items.filter((i) => spielVonName(i.title) === spiel);
  if (items.length === 0) return null;
  if (items.length === row.items.length) return row;
  const umsatz = (xs: readonly { qty: number; unitPrice: number }[]) => xs.reduce((a, i) => a + i.qty * i.unitPrice, 0);
  const gesamt = umsatz(row.items);
  const anteil = gesamt > 0 ? umsatz(items) / gesamt : items.length / row.items.length;
  return { ...row, items, shippingPaid: row.shippingPaid != null ? row.shippingPaid * anteil : row.shippingPaid };
}

export async function loadOrderList(prisma: PrismaClient, days = 31, now: Date = new Date(), spiel: Spiel | null = null): Promise<{ orders: OrderView[]; privat: OrderView[]; ctx: OrdersContext; older: number; since: Date }> {
  const ctx = await loadOrdersContext(prisma);
  const since = startOfBerlinDay(dayKey(new Date(now.getTime() - days * 86_400_000).toISOString()));
  const rows = (await prisma.shopOrder.findMany({ where: { placedAt: { gte: since } }, orderBy: { placedAt: "desc" }, include: ORDER_INCLUDE })).flatMap((r) => bestellungFuerSpiel(r, spiel) ?? []);
  const older = await prisma.shopOrder.count({ where: { placedAt: { lt: since } } });
  // Privatverkäufe (Chris, 23.12.2026) stehen getrennt: `orders` speist alle Summen und Statistiken, `privat` nur die eigene Liste.
  const alle = rows.map((r) => viewOrder(r, ctx, now));
  return { orders: alle.filter((o) => !o.privat), privat: alle.filter((o) => o.privat), ctx, older, since };
}

/**
 * Die Bestellungen eines Zeitraums [von, bis) (Berliner Tagesgrenzen, `bis` ausgeschlossen), neueste zuerst. Anders als `loadOrderList` wird nur dieser
 * Zeitraum gelesen und gerechnet (Monatsansicht, Pickliste für ältere Tage), nicht alles seit `von` bis heute.
 */
export async function loadOrderRange(prisma: PrismaClient, von: Date, bis: Date, now: Date = new Date(), spiel: Spiel | null = null): Promise<{ orders: OrderView[]; privat: OrderView[]; ctx: OrdersContext }> {
  const ctx = await loadOrdersContext(prisma);
  const rows = (await prisma.shopOrder.findMany({ where: { placedAt: { gte: von, lt: bis } }, orderBy: { placedAt: "desc" }, include: ORDER_INCLUDE })).flatMap((r) => bestellungFuerSpiel(r, spiel) ?? []);
  const alle = rows.map((r) => viewOrder(r, ctx, now));
  return { orders: alle.filter((o) => !o.privat), privat: alle.filter((o) => o.privat), ctx };
}

export async function loadOrder(prisma: PrismaClient, id: string): Promise<{ order: OrderView; ctx: OrdersContext } | null> {
  const row = await prisma.shopOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
  if (!row) return null;
  const ctx = await loadOrdersContext(prisma);
  return { order: viewOrder(row, ctx), ctx };
}

/** Betrag mit Cent und Euro-Zeichen ("6,99 €"), fuer die Bestellseiten. */
export const eur = (n: number): string => `${n.toFixed(2).replace(".", ",")} €`;
/** Prozent ohne Nachkomma ("70 %"). */
export const pct = (v: number): string => `${Math.round(v * 100)} %`;
