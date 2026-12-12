import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { loadPurchaseSheetUrl, normalizeDropboxUrl, savePurchaseSheetUrl, sheetPurchaseForMonth } from "@/lib/orders/purchaseSheet";
import { dayKey } from "@/lib/orders/days";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const url = await loadPurchaseSheetUrl(prisma);
  const month = dayKey(new Date().toISOString()).slice(0, 7);
  return NextResponse.json({ url, month, purchase: url ? await sheetPurchaseForMonth(prisma, month) : null });
}

/** { url } speichert den Dropbox-Link (null oder "" löscht ihn). */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { url?: unknown } | null;
  const raw = typeof b?.url === "string" ? b.url : "";
  if (!raw.trim()) {
    await savePurchaseSheetUrl(prisma, null);
    revalidatePath("/bestellungen");
    return NextResponse.json({ ok: true, url: null });
  }
  const url = normalizeDropboxUrl(raw);
  if (!url) return NextResponse.json({ error: "Bitte einen öffentlichen Dropbox-Link (https://www.dropbox.com/…) einfügen." }, { status: 400 });
  await savePurchaseSheetUrl(prisma, url);
  const month = dayKey(new Date().toISOString()).slice(0, 7);
  const purchase = await sheetPurchaseForMonth(prisma, month);
  revalidatePath("/bestellungen");
  if (purchase === null) return NextResponse.json({ ok: true, url, warning: `Gespeichert, aber in der Tabelle steht für ${month} noch kein Wert in „EK Cardmarket“ (oder die Datei war nicht lesbar).` });
  return NextResponse.json({ ok: true, url, month, purchase });
}
