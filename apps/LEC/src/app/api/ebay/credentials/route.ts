import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { MissingSecretError } from "@/lib/billbee/credentials";
import { deleteEbayCredentials, saveEbayKeys } from "@/lib/ebay/credentials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** App-ID, Cert-ID und RuName speichern (verschluesselt). Antwortet nie mit den Werten. */
export async function POST(req: NextRequest) {
  let body: { appId?: unknown; certId?: unknown; ruName?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const appId = typeof body.appId === "string" ? body.appId.trim() : "";
  const certId = typeof body.certId === "string" ? body.certId.trim() : "";
  const ruName = typeof body.ruName === "string" ? body.ruName.trim() : "";
  if (!appId || !certId || !ruName) return NextResponse.json({ error: "missing_fields", message: "App-ID, Cert-ID und RuName ausfüllen." }, { status: 400 });
  try {
    await saveEbayKeys(prisma, { appId, certId, ruName });
  } catch (e) {
    if (e instanceof MissingSecretError) return NextResponse.json({ error: "no_secret", message: e.message }, { status: 500 });
    throw e;
  }
  return NextResponse.json({ ok: true });
}

/** eBay-Zugang aus der App entfernen. */
export async function DELETE() {
  await deleteEbayCredentials(prisma);
  return NextResponse.json({ ok: true });
}
