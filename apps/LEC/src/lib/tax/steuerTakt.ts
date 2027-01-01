import type { PrismaClient } from "@prisma/client";
import { BillbeeClient } from "../billbee/client";
import { loadBillbeeConfig } from "../billbee/credentials";
import { applyStichtag } from "./lotsDb";
import { stichtagEkNachtragen } from "./stichtagEkNachtrag";
import { runOrderTax, type OrderTaxRun } from "./orderTax";
import { abgleichLose } from "./lotsSync";
import { protokolliere } from "../protokoll/lauf";
import { syncEbayVat, type EbayVatRun } from "./ebayVat";
import { refreshSetDates } from "./setDates";

/**
 * Steuer-Takt (nach jedem Bestellabruf und alle 5 Minuten): ab 01.01.2027 einmal den Stichtag festschreiben, dann neue Bestellungen den
 * Töpfen zuteilen und den Steuermodus in Billbee setzen. Vorher tut er nichts. Höchstens ein Lauf gleichzeitig je Prozess.
 */
declare global {
  var __lecSteuerTakt: boolean | undefined;
}

export async function steuerTakt(prisma: PrismaClient, now: Date = new Date()): Promise<(OrderTaxRun & { ebay?: EbayVatRun | null }) | null> {
  if (globalThis.__lecSteuerTakt) return null;
  globalThis.__lecSteuerTakt = true;
  try {
    // Set-Erscheinungsdaten für die Stichtag-Regel „ältere Editionen“ (wöchentlich, auch schon vor dem Stichtag für die Vorschau).
    await refreshSetDates(prisma, fetch, now);
    await applyStichtag(prisma, now);
    // Einmaliger EK-Nachtrag für die drei Dreireich-Riss-Stichtag-Lose (Chris 01.01.2027); danach ohne Wirkung.
    await stichtagEkNachtragen(prisma, now);
    const { config } = await loadBillbeeConfig(prisma);
    // Reihenfolge: zuerst Bestellungen zuteilen (auch Stornos zurückbuchen), dann neue Zugänge als Lose, dann eBay-Steuer nach dem neuen Topfstand.
    const run = await runOrderTax(prisma, config ? new BillbeeClient(config, { maxRetries: 1 }) : null, now);
    if (run.skipped === "vor dem 01.01.2027" || run.skipped === "Stichtag noch nicht festgeschrieben") return run;
    await abgleichLose(prisma);
    const ebay = (await protokolliere(prisma, "steuer-ebay", () => syncEbayVat(prisma, fetch, now), { ergebnis: () => "eBay-Umsatzsteuer abgeglichen" })) ?? null;
    return { ...run, ebay };
  } finally {
    globalThis.__lecSteuerTakt = false;
  }
}
