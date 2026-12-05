import type { PrismaClient } from "@prisma/client";
import type { ImportPlan } from "./importPlan";
import type { SaleWindowKey } from "../parsing/date";
import type { BillbeeArtikelRow } from "../importers/billbeeArtikel";

export interface PersistResult {
  articlesUpserted: number;
  saleWindowsWritten: number;
  windowsReplaced: SaleWindowKey[];
  reviewItemsCreated: number;
  reviewItemsOpen: number;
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

  // Review-Liste nur neu aufbauen, wenn dieser Import einen eBay-Report
  // enthielt (nur dann liegt Match-Information vor). Ein reiner Billbee-Import
  // wuerde sonst die bestehenden offenen Reviews grundlos loeschen.
  if (!plan.reviewListEvaluated) {
    const reviewItemsOpenCount = await prisma.reviewItem.count({ where: { status: "open" } });
    return {
      articlesUpserted: plan.articles.length,
      saleWindowsWritten,
      windowsReplaced,
      reviewItemsCreated: 0,
      reviewItemsOpen: reviewItemsOpenCount,
    };
  }

  // Bereits per Alias gelernte oder manuell erledigte/ignorierte Namen NICHT
  // erneut vorschlagen. Offene (noch unbearbeitete) Review-Items werden vor
  // dem Neuaufbau geleert, damit keine veralteten Vorschlaege stehen bleiben.
  await prisma.reviewItem.deleteMany({ where: { status: "open" } });

  const knownAliases = new Set(
    (await prisma.articleAlias.findMany({ select: { nameVariant: true } })).map((a) => a.nameVariant)
  );
  const handledReviews = new Set(
    (
      await prisma.reviewItem.findMany({
        where: { status: { in: ["resolved", "ignored"] } },
        select: { nameNormalized: true },
      })
    ).map((r) => r.nameNormalized)
  );

  let reviewItemsCreated = 0;
  const seen = new Set<string>();
  for (const item of plan.reviewItems) {
    const dedupeKey = `${item.source}::${item.nameNormalized}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    if (knownAliases.has(item.nameNormalized) || handledReviews.has(item.nameNormalized)) continue;

    await prisma.reviewItem.create({
      data: {
        source: item.source,
        nameRaw: item.nameRaw,
        nameNormalized: item.nameNormalized,
        setCode: item.setCode,
        qty: item.qty,
        revenue: item.revenue,
      },
    });
    reviewItemsCreated++;
  }

  const reviewItemsOpen = await prisma.reviewItem.count({ where: { status: "open" } });
  return {
    articlesUpserted: plan.articles.length,
    saleWindowsWritten,
    windowsReplaced,
    reviewItemsCreated,
    reviewItemsOpen,
  };
}

export interface PersistBillbeeArtikelResult {
  upserted: number;
  activeCount: number;
  /** Bestandszuwaechse seit dem vorigen API-Abgleich (Grundlage fuer erkannte Einkaeufe, siehe billbee/purchases.ts). */
  stockIncreases: { articleId: string; before: number; after: number; ek: number }[];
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
  const before = new Map<string, { id: string; stock: number; active: boolean; vk: number | null; ek: number | null }>();
  for (const a of await prisma.article.findMany({ select: { id: true, nameNormalized: true, stock: true, active: true, currentVk: true, currentEk: true } })) {
    before.set(a.nameNormalized, { id: a.id, stock: a.stock, active: a.active, vk: a.currentVk, ek: a.currentEk });
  }
  // Erster Abgleich ueber die API = Startbestand: der alte Stand stammt aus einem Datei-Import und waere
  // kein verlaesslicher Vergleich. Bewegungen werden erst ab dem zweiten API-Abgleich mitgeschrieben.
  const lastApiRun = await prisma.importBatch.findFirst({ where: { kind: "billbee_artikel", fileName: "Billbee-API" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  const hadApiRun = lastApiRun !== null;
  const stockIncreases: PersistBillbeeArtikelResult["stockIncreases"] = [];
  // Gleicher Name nach Normalisierung (z. B. "3x Foo" und "Foo") ist ein Artikel: nur die erste Zeile zaehlt,
  // sonst entstuende bei jedem Lauf eine Phantom-Bewegung.
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.nameNormalized)) continue;
    seen.add(row.nameNormalized);
    const prev = before.get(row.nameNormalized);
    if (hadApiRun && prev && prev.active && prev.stock !== row.stock) {
      await prisma.stockMovement.create({ data: { articleId: prev.id, before: prev.stock, after: row.stock } });
      if (row.stock > prev.stock && row.currentEk !== null && row.currentEk > 0) {
        stockIncreases.push({ articleId: prev.id, before: prev.stock, after: row.stock, ek: row.currentEk });
      }
    }
    // VK-Aenderung mitschreiben (nur wenn beide Staende bekannt sind; der erste Stand ist nur Ausgangswert).
    if (hadApiRun && prev && prev.vk !== null && row.currentVk !== null && Math.abs(prev.vk - row.currentVk) > 0.004) {
      await prisma.priceChange.create({ data: { articleId: prev.id, before: prev.vk, after: row.currentVk } });
    }
    // EK-Aenderung mitschreiben (Chris, 13.11.): zeigt, wie aktuell der Einkaufspreis ist.
    if (hadApiRun && prev && prev.ek !== null && row.currentEk !== null && Math.abs(prev.ek - row.currentEk) > 0.004) {
      await prisma.ekChange.create({ data: { articleId: prev.id, before: prev.ek, after: row.currentEk } });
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
        // "Gerade nachbestellt" ist erledigt, sobald der Bestand steigt.
        ...(prev && row.stock > prev.stock ? { reorderedAt: null, reorderedQty: null } : {}),
      },
    });
    upserted++;
  }
  return { upserted, activeCount: rows.length, stockIncreases, previousApiRunAt: lastApiRun?.createdAt ?? null };
}
