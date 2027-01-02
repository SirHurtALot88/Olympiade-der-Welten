import type { PrismaClient } from "@prisma/client";
import type { ImportPlan } from "./importPlan";
import type { SaleWindowKey } from "../parsing/date";
import type { BillbeeArtikelRow } from "./rows";
import { laterOf, nachbuchenOhneEk } from "../billbee/purchases";
import { artikelMitOffenerEbayBestellung, wirksamerBillbeeStand } from "../orders/ebayOffen";

export interface PersistResult {
  articlesUpserted: number;
  saleWindowsWritten: number;
  windowsReplaced: SaleWindowKey[];
}

/**
 * Schreibt einen ImportPlan (siehe importPlan.ts) in die Datenbank. Duennes
 * Prisma-Adapter — die eigentliche Berechnungslogik ist DB-unabhaengig und in
 * importPlan.ts getestet.
 *
 * Idempotenz: Ein Re-Import DESSELBEN Fensters (30/90/365/all) ersetzt dessen
 * Snapshot vollstaendig. Dazu werden vor dem Schreiben alle vorhandenen
 * SaleWindows der im Plan enthaltenen Fenster-Keys geloescht und frisch
 * angelegt. So bleibt pro (Artikel, Fenster) genau ein aktueller Snapshot
 * (das Dashboard aggregiert je Fenster-Key -- mehrere Snapshots wuerden sonst
 * doppelt zaehlen).
 */
/** So lange gilt ein von LEC bei eBay gesetzter VK, auch wenn Billbee noch den alten Preis liefert. */
export const VK_GESETZT_SCHUTZ_TAGE = 30;

export async function persistImportPlan(
  prisma: PrismaClient,
  plan: ImportPlan
): Promise<PersistResult> {
  const articleIdByName = new Map<string, string>();

  for (const article of plan.articles) {
    const record = await prisma.article.upsert({
      where: { nameNormalized: article.nameNormalized },
      create: {
        nameNormalized: article.nameNormalized,
        nameRaw: article.nameRaw,
        setCode: article.setCode,
        packQty: article.packQty,
        isCard: article.isCard,
      },
      update: {
        nameRaw: article.nameRaw,
        setCode: article.setCode,
        packQty: article.packQty,
        isCard: article.isCard,
      },
    });
    articleIdByName.set(article.nameNormalized, record.id);
  }

  // Fenster-Keys, die dieser Import mitbringt -> vor dem Neuschreiben leeren.
  const windowsReplaced = Array.from(
    new Set(plan.saleWindows.map((sw) => sw.window))
  ) as SaleWindowKey[];
  if (windowsReplaced.length > 0) {
    await prisma.saleWindow.deleteMany({ where: { window: { in: windowsReplaced } } });
  }

  let saleWindowsWritten = 0;
  const writtenKeys = new Set<string>();
  for (const sw of plan.saleWindows) {
    const articleId = articleIdByName.get(sw.nameNormalized);
    if (!articleId) continue;

    // Defensiv gegen die Unique-Constraint (articleId, window, from, to):
    // sollte derselbe Artikel im selben Fenster doppelt vorkommen (z. B. zwei
    // Zeilen mit identischem normalisiertem Namen in einer Datei), nur einmal
    // schreiben.
    const key = `${articleId}::${sw.window}::${sw.windowFrom.getTime()}::${sw.windowTo.getTime()}`;
    if (writtenKeys.has(key)) continue;
    writtenKeys.add(key);

    await prisma.saleWindow.create({
      data: {
        articleId,
        window: sw.window,
        windowFrom: sw.windowFrom,
        windowTo: sw.windowTo,
        qty: sw.qty,
        revenue: sw.revenue,
        revenueNetto: sw.revenueNetto,
        versand: sw.versand,
        ek: sw.ek,
        margeBillbee: sw.margeBillbee,
        ebayFeeTotal: sw.ebayFeeTotal,
        shippingCost: sw.shippingCost,
        fixedCostShare: sw.fixedCostShare,
        dbI: sw.dbI,
        dbII: sw.dbII,
        avgPrice: sw.avgPrice,
      },
    });
    saleWindowsWritten++;
  }

  return { articlesUpserted: plan.articles.length, saleWindowsWritten, windowsReplaced };
}

export interface PersistBillbeeArtikelResult {
  upserted: number;
  activeCount: number;
  /** Bestandszuwaechse seit dem vorigen API-Abgleich (Grundlage fuer erkannte Einkaeufe, siehe billbee/purchases.ts). */
  stockIncreases: { articleId: string; before: number; after: number; ek: number; since: Date | null; schaetzung?: boolean; lieferung?: boolean }[];
  /** Zeitpunkt des vorigen API-Abgleichs; null beim ersten Lauf. */
  previousApiRunAt: Date | null;
}

/**
 * Persistiert einen Billbee-Artikelstamm-Import (Chris' Ergaenzung, siehe
 * billbeeArtikel.ts): matcht ueber denselben Namens-Normalisierer wie die
 * Verkaufsdaten (nameNormalized) und aktualisiert/erzeugt Article-Datensaetze
 * mit Bestand, aktuellem VK/EK und `active=true`. ALLE Zeilen dieses Exports
 * gelten als aktiv (Chris' Vorgabe) -- Artikel, die nur in der reinen
 * Verkaufshistorie stehen (nicht in diesem Export), bleiben `active=false`
 * ("ausgelaufen") und werden hier bewusst NICHT zurueckgesetzt.
 */
export async function persistBillbeeArtikel(
  prisma: PrismaClient,
  rows: BillbeeArtikelRow[]
): Promise<PersistBillbeeArtikelResult> {
  let upserted = 0;
  // Bestand VOR dem Import merken: jede Abweichung wird als Warenbewegung mitgeschrieben
  // (Billbee liefert keine Lagerhistorie; der erste Stand eines Artikels ist nur Ausgangswert).
  const before = new Map<string, { id: string; stock: number; active: boolean; vk: number | null; ek: number | null; vkGesetztAt: Date | null; reorderedEk: number | null }>();
  for (const a of await prisma.article.findMany({ select: { id: true, nameNormalized: true, stock: true, active: true, currentVk: true, currentEk: true, vkGesetztAt: true, reorderedEk: true } })) {
    before.set(a.nameNormalized, { id: a.id, stock: a.stock, active: a.active, vk: a.currentVk, ek: a.currentEk, vkGesetztAt: a.vkGesetztAt, reorderedEk: a.reorderedEk });
  }
  const now = new Date();
  // Erster Abgleich ueber die API = Startbestand: der alte Stand stammt aus einem Datei-Import und waere
  // kein verlaesslicher Vergleich. Bewegungen werden erst ab dem zweiten API-Abgleich mitgeschrieben.
  const lastApiRun = await prisma.importBatch.findFirst({ where: { kind: "billbee_artikel", fileName: "Billbee-API" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  const hadApiRun = lastApiRun !== null;
  const offeneEbay = await artikelMitOffenerEbayBestellung(prisma, now);
  const stockIncreases: PersistBillbeeArtikelResult["stockIncreases"] = [];
  // Gleicher Name nach Normalisierung (z. B. "3x Foo" und "Foo") ist ein Artikel: nur die erste Zeile zaehlt,
  // sonst entstuende bei jedem Lauf eine Phantom-Bewegung.
  const seen = new Set<string>();
  for (let row of rows) {
    if (seen.has(row.nameNormalized)) continue;
    seen.add(row.nameNormalized);
    const prev = before.get(row.nameNormalized);
    // eBay-Bestellung, die Billbee noch nicht gebucht hat: der schon abgezogene Bestand wird nicht wieder angehoben.
    if (prev && offeneEbay.has(prev.id) && row.stock > prev.stock) row = { ...row, stock: prev.stock };
    // In LEC abgezogen, Billbee noch nicht gebucht (Abzug gehalten): wie im Bestellabruf nur den echten Zugang übernehmen.
    if (prev) {
      const wirksam = wirksamerBillbeeStand(prev.id, row.stock, prev.stock, now);
      if (wirksam !== row.stock) row = { ...row, stock: wirksam };
    }
    // Erster EK nach einem Zugang ohne EK aus einem früheren Lauf: nachbuchen (Chris 29.12.2026), bevor die Bewegung dieses Laufs entsteht.
    if (hadApiRun && prev && prev.ek === null && row.currentEk !== null && row.currentEk > 0) await nachbuchenOhneEk(prisma, prev.id, row.currentEk, now);
    if (hadApiRun && prev && prev.active && prev.stock !== row.stock) {
      // Letzte Bewegung VOR der neuen merken: ab dort fehlen verkaufte Stueck noch im Bestand (der kompakte Abruf zieht Verkaeufe schon nach).
      const ekUnveraendert = prev.ek === null ? row.currentEk === null : row.currentEk !== null && Math.abs(prev.ek - row.currentEk) <= 0.004;
      const nachbestelltEk = prev.reorderedEk && prev.reorderedEk > 0 && ekUnveraendert ? prev.reorderedEk : null;
      const increase = row.stock > prev.stock && ((row.currentEk !== null && row.currentEk > 0) || nachbestelltEk !== null);
      const lastMove = increase ? await prisma.stockMovement.findFirst({ where: { articleId: prev.id }, orderBy: { at: "desc" }, select: { at: true } }) : null;
      await prisma.stockMovement.create({ data: { articleId: prev.id, before: prev.stock, after: row.stock, ek: row.stock > prev.stock ? nachbestelltEk ?? row.currentEk ?? null : null } });
      if (increase) {
        stockIncreases.push({ articleId: prev.id, before: prev.stock, after: row.stock, ek: nachbestelltEk ?? (row.currentEk as number), since: laterOf(lastApiRun?.createdAt, lastMove?.at), schaetzung: nachbestelltEk !== null, lieferung: !ekUnveraendert });
      }
    }
    // VK von LEC direkt bei eBay gesetzt (09.12.2026): Billbee kennt den neuen Preis erst nach seinem Artikelimport aus eBay. Bis dahin
    // (höchstens 30 Tage) bleibt der gesetzte VK; liefert Billbee denselben Preis, ist der Merker erledigt.
    const gesetzt = prev?.vkGesetztAt && now.getTime() - prev.vkGesetztAt.getTime() < VK_GESETZT_SCHUTZ_TAGE * 86_400_000 ? prev : null;
    const billbeeGleich = gesetzt && gesetzt.vk !== null && row.currentVk !== null && Math.abs(gesetzt.vk - row.currentVk) <= 0.004;
    const vkSchutz = gesetzt && !billbeeGleich && gesetzt.vk !== null;
    if (vkSchutz) row = { ...row, currentVk: gesetzt.vk };
    // VK-Aenderung mitschreiben (nur wenn beide Staende bekannt sind; der erste Stand ist nur Ausgangswert).
    if (hadApiRun && prev && prev.vk !== null && row.currentVk !== null && Math.abs(prev.vk - row.currentVk) > 0.004) {
      await prisma.priceChange.create({ data: { articleId: prev.id, before: prev.vk, after: row.currentVk } });
    }
    // EK-Aenderung mitschreiben (Chris, 13.11.): zeigt, wie aktuell der Einkaufspreis ist.
    if (hadApiRun && prev && prev.ek !== null && row.currentEk !== null && Math.abs(prev.ek - row.currentEk) > 0.004) {
      await prisma.ekChange.create({ data: { articleId: prev.id, before: prev.ek, after: row.currentEk } });
      // Keine Nachbewertung früherer Zugänge (Chris 24.12.2026): erst EK ändern, dann Menge. Ein EK ohne Bestandsänderung gilt für den NÄCHSTEN Zugang und darf
      // nie einen schon richtig gebuchten Zugang umschreiben (zwei Lieferungen zu zwei Preisen). Korrektur von Hand im Artikel (PATCH /api/purchase/[id]).
    }
    await prisma.article.upsert({
      where: { nameNormalized: row.nameNormalized },
      create: {
        nameNormalized: row.nameNormalized,
        nameRaw: row.nameRaw,
        setCode: row.setCode,
        packQty: row.packQty,
        isCard: row.isCard,
        stock: row.stock,
        active: true,
        currentVk: row.currentVk,
        currentEk: row.currentEk,
      },
      update: {
        nameRaw: row.nameRaw,
        setCode: row.setCode,
        packQty: row.packQty,
        isCard: row.isCard,
        stock: row.stock,
        active: true,
        currentVk: row.currentVk,
        currentEk: row.currentEk,
        ...(prev?.vkGesetztAt && !vkSchutz ? { vkGesetztAt: null } : {}),
        // "Gerade nachbestellt" ist erledigt, sobald der Bestand steigt.
        ...(prev && row.stock > prev.stock ? { reorderedAt: null, reorderedQty: null, reorderedEk: null } : {}),
      },
    });
    upserted++;
  }
  return { upserted, activeCount: rows.length, stockIncreases, previousApiRunAt: lastApiRun?.createdAt ?? null };
}
