import type { PrismaClient } from "@prisma/client";
import { matchSaleBySetCode, packCountOf, type OrderMeta, type SaleRow } from "../billbee/map";
import { rarityFromTitle } from "../market/rarity";
import { laterOf, recordPurchases } from "../billbee/purchases";
import { archiviereBestellungen } from "./erstattungDb";
import { sortimentVeraltet } from "../dashboard/sortimentCache";
import { versandPlausibel } from "./rating";

/** Ein Verkauf, dem ein Artikel zugeordnet ist (oder nicht: articleId null). */
export interface ResolvedSale {
  articleId: string | null;
  nameRaw: string;
  soldAt: Date;
  qty: number;
  unitPrice: number;
  orderRef: string | null;
}

/**
 * Ordnet Verkaufszeilen einem Artikel zu: zuerst ueber den normalisierten Namen, bei einem ausgelaufenen oder fehlenden Namen ueber den
 * Set-Code (eindeutig, sonst keine Zuordnung). Gemeinsame Quelle fuer den vollen und den kompakten Billbee-Abruf.
 */
export async function resolveSalesToArticles(prisma: PrismaClient, sales: SaleRow[]): Promise<{ rows: ResolvedSale[]; matchedBySetCode: number }> {
  const articleRows = await prisma.article.findMany({ select: { id: true, nameNormalized: true, nameRaw: true, setCode: true, active: true } });
  const idByName = new Map(articleRows.map((a) => [a.nameNormalized, a.id]));
  const activeById = new Map(articleRows.map((a) => [a.id, a.active]));
  const activeRows = articleRows.filter((a) => a.active);
  const nameById = new Map(articleRows.map((a) => [a.id, a.nameRaw]));
  let matchedBySetCode = 0;
  const rows = sales.map((r): ResolvedSale => {
    let articleId = idByName.get(r.nameNormalized) ?? null;
    // Der Name der Bestellposition ergibt einen eigenen (ausgelaufenen) Artikel, obwohl es zur selben Karte einen aktiven Artikel gibt:
    // der Verkauf gehoert zum aktiven Artikel.
    if (!articleId || activeById.get(articleId) === false) {
      const viaCode = matchSaleBySetCode(r.nameRaw, activeRows, rarityFromTitle);
      // Nie ein 3er-Pack auf eine Einzelkarte buchen (oder umgekehrt): sonst trüge der Verkauf Lose und Topf des falschen Artikels.
      const passtPack = viaCode ? packCountOf(nameById.get(viaCode) ?? "") === packCountOf(r.nameRaw) : false;
      if (viaCode && viaCode !== articleId && passtPack) {
        articleId = viaCode;
        matchedBySetCode++;
      }
    }
    return { articleId, nameRaw: r.nameRaw, soldAt: r.soldAt, qty: r.qty, unitPrice: r.unitPrice, orderRef: r.orderRef };
  });
  return { rows, matchedBySetCode };
}

const berlinTag = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
const berlinUhr = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

/** Mitternacht (Berliner oder UTC-Zeit, ohne Sekundenbruchteil): Billbee liefert bei manchen Bestellungen nur das Datum. */
export function istNurDatum(d: Date): boolean {
  const utc = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
  return utc || berlinUhr.format(d) === "00:00:00";
}

/**
 * Bestellzeit beim erneuten Speichern: hat LEC schon eine echte Uhrzeit (zum Beispiel direkt von eBay) und Billbee liefert am selben
 * Berliner Tag nur Mitternacht, bleibt die echte Zeit. So verschiebt sich weder Tag noch Umsatz (Chris, 01.01.2027).
 */
export function bestellZeit(alt: Date | null, neu: Date): Date {
  if (!alt || alt.getTime() === neu.getTime()) return neu;
  if (istNurDatum(neu) && !istNurDatum(alt) && berlinTag.format(alt) === berlinTag.format(neu)) return alt;
  return neu;
}

/** So weit zurueck werden Bestellungen als Bestellseiten gespeichert (aeltere zaehlen nur in den Verkaufszahlen). */
export const ORDER_KEEP_DAYS = 400;

export interface PersistOrdersResult {
  /** Bestellungen, die es vorher nicht gab (Bestellnummer). */
  newRefs: string[];
  updated: number;
  removed: number;
}

/**
 * Speichert Bestellungen samt Positionen. `markNotified` = Altbestand (zum Beispiel beim ersten vollen Abruf): gilt sofort als gemeldet,
 * damit nicht alte Bestellungen aufs Handy kommen. `cancelledRefs` werden entfernt (nachtraeglich storniert, beim kompakten UND beim vollen Abruf);
 * `ShopOrder.excluded` bleibt deshalb immer false, gespeichert wird der Billbee-Status (`state`) der zaehlenden Bestellungen.
 */
export async function persistShopOrders(
  prisma: PrismaClient,
  sales: ResolvedSale[],
  opts: { markNotified: boolean; cancelledRefs?: string[]; now?: Date; meta?: Map<string, OrderMeta> } = { markNotified: false }
): Promise<PersistOrdersResult> {
  const now = opts.now ?? new Date();
  const cutoff = new Date(now.getTime() - ORDER_KEEP_DAYS * 86_400_000);
  const byRef = new Map<string, ResolvedSale[]>();
  for (const s of sales) {
    if (!s.orderRef || s.soldAt < cutoff) continue;
    const list = byRef.get(s.orderRef) ?? [];
    list.push(s);
    byRef.set(s.orderRef, list);
  }
  const existingRows = await prisma.shopOrder.findMany({ where: { ref: { in: [...byRef.keys()] } }, select: { ref: true, placedAt: true } });
  const existing = new Set(existingRows.map((o) => o.ref));
  const altZeit = new Map(existingRows.map((o) => [o.ref, o.placedAt]));
  // EK zum Verkaufszeitpunkt: beim ersten Speichern aus dem Artikel, danach nie mehr ueberschreiben.
  const articleIds = [...new Set([...byRef.values()].flatMap((l) => l.map((x) => x.articleId).filter((a): a is string => !!a)))];
  const ekByArticle = new Map((await prisma.article.findMany({ where: { id: { in: articleIds } }, select: { id: true, currentEk: true } })).map((a) => [a.id, a.currentEk != null && a.currentEk > 0 ? a.currentEk : null]));
  const newRefs: string[] = [];
  let updated = 0;
  for (const [ref, lines] of byRef) {
    const placedAt = bestellZeit(altZeit.get(ref) ?? null, new Date(Math.min(...lines.map((l) => l.soldAt.getTime()))));
    const frozen = new Map<string, number>();
    if (existing.has(ref)) {
      const old = await prisma.shopOrderItem.findMany({ where: { order: { ref }, ekAtSale: { not: null } }, select: { title: true, ekAtSale: true } });
      for (const o of old) if (!frozen.has(o.title)) frozen.set(o.title, o.ekAtSale as number);
    }
    const items = lines.map((l) => ({ articleId: l.articleId, title: l.nameRaw, qty: l.qty, unitPrice: l.unitPrice, ekAtSale: frozen.get(l.nameRaw) ?? (l.articleId ? ekByArticle.get(l.articleId) ?? null : null) }));
    const m = opts.meta?.get(ref);
    // Unglaubwürdiger Käuferversand (Billbee-Importfehler, z. B. 14 × 6,49 € für 14 Karten): nicht übernehmen, ein gespeicherter Wert bleibt.
    const stueck = items.reduce((s, i) => s + i.qty, 0);
    const versandOk = m ? versandPlausibel(m.shippingPaid, stueck) : true;
    const extra = m ? { country: m.country, ...(versandOk ? { shippingPaid: m.shippingPaid } : {}), state: m.state, shippedAt: m.shippedAt, ...(m.billbeeId ? { billbeeId: m.billbeeId } : {}), ...(m.lexware ? { invoiceNo: m.invoiceNo ?? null, invoiceDate: m.invoiceDate ?? null, lexware: m.lexware, invoiceChecked: now } : {}) } : {};
    if (existing.has(ref)) {
      const o = await prisma.shopOrder.update({ where: { ref }, data: { placedAt, ...extra }, select: { id: true } });
      await prisma.shopOrderItem.deleteMany({ where: { orderId: o.id } });
      await prisma.shopOrderItem.createMany({ data: items.map((i) => ({ ...i, orderId: o.id })) });
      updated++;
    } else {
      await prisma.shopOrder.create({ data: { ref, placedAt, ...extra, notifiedAt: opts.markNotified ? now : null, items: { create: items } } });
      newRefs.push(ref);
    }
  }
  if (opts.meta) await speichereKaeufer(prisma, opts.meta, [...byRef.keys()]);
  let removed = 0;
  if (opts.cancelledRefs && opts.cancelledRefs.length > 0) {
    // Erstattet nach dem Versand (29.12.2026): die Bestellung bleibt, die Erstattung mindert sie (Karte weg = Einkauf und Porto als Verlust).
    const erstattet = new Set((await prisma.erstattung.findMany({ where: { ref: { in: opts.cancelledRefs }, versandt: true }, select: { ref: true } })).map((e) => e.ref));
    const weg = opts.cancelledRefs.filter((r) => !erstattet.has(r));
    // Vor dem Entfernen festhalten: keine Daten gehen verloren, eine spätere Erstattung holt die Bestellung zurück.
    await archiviereBestellungen(prisma, weg, "storniert");
    removed = weg.length > 0 ? (await prisma.shopOrder.deleteMany({ where: { ref: { in: weg } } })).count : 0;
  }
  return { newRefs, updated, removed };
}

/**
 * Bestandsaenderung eines Artikels festhalten (Protokoll) und "gerade nachbestellt" zuruecksetzen, sobald der Bestand steigt.
 * Gemeinsam fuer den vollen Abruf und den kompakten Bestandsabruf.
 *
 * Steigt der Bestand und ist `purchase` gesetzt, wird der Zuwachs als Einkauf gebucht (R4): der kompakte Abruf hebt den Bestand eines kuerzlich
 * verkauften Artikels (genau die Renner) vor dem vollen Abruf an, der volle Abruf sieht dann keinen Zuwachs mehr und der Einkauf ginge verloren.
 */
export async function applyStockChange(prisma: PrismaClient, articleId: string, before: number, after: number, hadApiRun = true, purchase?: { ek: number | null; now: Date; ekChanged?: boolean }): Promise<void> {
  if (before === after) return;
  let schaetzung = false;
  let lieferung = false;
  if (purchase && after > before) {
    // Chris hat beim "Gerade nachbestellt" einen EK angegeben: er gilt für den Zugang, solange Billbee den EK nicht selbst geändert hat.
    const art = await prisma.article.findUnique({ where: { id: articleId }, select: { reorderedEk: true, currentEk: true } });
    const billbeeChanged = purchase.ekChanged ?? (art ? (art.currentEk === null ? purchase.ek !== null : purchase.ek === null || Math.abs(art.currentEk - purchase.ek) > 0.004) : false);
    lieferung = billbeeChanged;
    if (art?.reorderedEk && art.reorderedEk > 0) {
      if (!billbeeChanged) {
        purchase = { ...purchase, ek: art.reorderedEk };
        schaetzung = true;
      }
    }
  }
  if (purchase && after > before && purchase.ek !== null && purchase.ek > 0) {
    // Letzte Bewegung VOR dieser: bis dahin steckten verkaufte Stueck schon im Bestand, danach nicht.
    const lastMove = await prisma.stockMovement.findFirst({ where: { articleId }, orderBy: { at: "desc" }, select: { at: true } });
    const lastApiRun = await prisma.importBatch.findFirst({ where: { kind: "billbee_artikel", fileName: "Billbee-API" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    await recordPurchases(prisma, [{ articleId, before, after, ek: purchase.ek, since: laterOf(lastApiRun?.createdAt, lastMove?.at), schaetzung, lieferung }], null, purchase.now);
  }
  if (hadApiRun) await prisma.stockMovement.create({ data: { articleId, before, after, ek: after > before && purchase?.ek != null && purchase.ek > 0 ? purchase.ek : null } });
  await prisma.article.update({ where: { id: articleId }, data: { stock: after, ...(after > before ? { reorderedAt: null, reorderedQty: null, reorderedEk: null } : {}) } });
  // Bestand geändert (Verkauf, Zugang): Artikelansicht und Sortiment rechnen frisch, nicht den bis zu 15 Minuten alten Zwischenspeicher zeigen (Chris 30.12.2026).
  sortimentVeraltet();
}

export const KAEUFER_KEY = "bestellungen.kaeufer";
const KAEUFER_MAX = 6000;

/** Käufer-Fingerabdruck je Bestellnummer merken (AppSetting): auch nach dem Verschwinden einer Bestellung bleibt er für den Vergleich. */
export async function speichereKaeufer(prisma: PrismaClient, meta: Map<string, OrderMeta>, refs: string[]): Promise<void> {
  const neu = refs.flatMap((r) => {
    const b = meta.get(r)?.buyer;
    return b ? [[r, b] as const] : [];
  });
  if (neu.length === 0) return;
  const row = await prisma.appSetting.findUnique({ where: { key: KAEUFER_KEY } });
  let alt: Record<string, string> = {};
  try {
    alt = row ? (JSON.parse(row.value) as Record<string, string>) : {};
  } catch {
    alt = {};
  }
  for (const [r, b] of neu) {
    delete alt[r];
    alt[r] = b;
  }
  const keys = Object.keys(alt);
  if (keys.length > KAEUFER_MAX) for (const k of keys.slice(0, keys.length - KAEUFER_MAX)) delete alt[k];
  const value = JSON.stringify(alt);
  await prisma.appSetting.upsert({ where: { key: KAEUFER_KEY }, create: { key: KAEUFER_KEY, value }, update: { value } });
}

export async function ladeKaeufer(prisma: PrismaClient): Promise<Record<string, string>> {
  const row = await prisma.appSetting.findUnique({ where: { key: KAEUFER_KEY } });
  try {
    return row ? (JSON.parse(row.value) as Record<string, string>) : {};
  } catch {
    return {};
  }
}
