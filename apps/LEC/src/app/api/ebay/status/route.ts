import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/db/client";
import { loadEbayCredentials, statusOf } from "@/lib/ebay/credentials";
import { loadT1Result } from "@/lib/ebay/t1";
import { EBAY_TESTS, loadTestStatus } from "@/lib/ebay/testplan";
import { adsSyncRunningSince, loadAdsSync, loadCsvComparison } from "@/lib/ebay/adsSync";
import { publicBaseUrl } from "@/lib/billbee/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stand der eBay-Schnittstelle fuer die Einstellungen. Nie mit den Schluesselwerten, nur maskiert. */
export async function GET() {
  const creds = await loadEbayCredentials(prisma);
  const base = publicBaseUrl(await headers());
  const adsSync = await loadAdsSync(prisma);
  return NextResponse.json({
    adsSync,
    adsSyncRunningSince: adsSyncRunningSince(),
    csvComparison: await loadCsvComparison(prisma, adsSync),
    secretConfigured: !!process.env.LEC_AUTH_SECRET,
    status: statusOf(creds),
    callbackUrl: base ? `${base}/api/ebay/callback` : null,
    t1: await loadT1Result(prisma),
    tests: EBAY_TESTS,
    testStatus: await loadTestStatus(prisma),
  });
}
