import { prisma } from "@/lib/db/client";
import { loadAdsPage } from "@/lib/ads/load";
import { ratesCsv } from "@/lib/ads/rates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** CSV `Artikelnummer;Anzeigensatz` aller aktiven Angebote mit ihrem Sollsatz, für die Sammelbearbeitung im Seller Hub. */
export async function GET() {
  const page = await loadAdsPage(prisma);
  const csv = ratesCsv(page.rows.map((r) => ({ itemId: r.itemId, rate: r.rate })));
  return new Response("﻿" + csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="anzeigensaetze-${page.today}.csv"` },
  });
}
