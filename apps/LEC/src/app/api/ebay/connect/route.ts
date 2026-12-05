import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadEbayCredentials } from "@/lib/ebay/credentials";
import { buildAuthUrl, newState, rememberState } from "@/lib/ebay/oauth";
import { publicBaseUrl } from "@/lib/billbee/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Leitet zur eBay-Anmeldung (Login-geschuetzt wie die ganze App). */
export async function GET(req: NextRequest) {
  const creds = await loadEbayCredentials(prisma);
  if (!creds) {
    const base = publicBaseUrl(req.headers) ?? req.nextUrl.origin;
    return NextResponse.redirect(`${base}/einstellungen?ebay=${encodeURIComponent("Erst App-ID, Cert-ID und RuName speichern.")}`);
  }
  const state = newState();
  await rememberState(prisma, state);
  return NextResponse.redirect(buildAuthUrl(creds.ruName, creds.appId, state));
}
